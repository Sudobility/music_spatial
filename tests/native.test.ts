import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import type { LineSegments } from 'three';
import type { Score, UnpluggedListener } from '@sudobility/music_types';
import { twoTrackScore } from '@sudobility/music_types/test';
import { SpatialView } from '../src/index';
import { mountedGestures } from './stubs/react-native-gesture-handler';
import { surfaces } from './stubs/ui-threed';
import { lineScenes } from './stubs/windows-canvas';

declare const __SPATIAL_PLATFORM__: 'native' | 'windows';
const WINDOWS = __SPATIAL_PLATFORM__ === 'windows';

// The React Native view mounted whole, against stand-ins for the native
// modules (tests/stubs), in the native and the Windows project. It proves
// the platform files compose and compute; nothing here is drawn.

const LISTENER: UnpluggedListener = { x: 0, z: 0, facingDeg: 0 };

function score(): Score {
  const base = twoTrackScore();
  return { ...base, unplugged: { listener: LISTENER, tracks: {} } };
}

function mount(props: Partial<Parameters<typeof SpatialView>[0]> = {}) {
  const onMoveListener = vi.fn();
  const view = render(
    createElement(SpatialView, {
      score: score(),
      soundingTrackIds: new Set<string>(),
      onMoveListener,
      onMoveTrack: () => {},
      ...props,
    })
  );
  return { ...view, onMoveListener };
}

describe(`SpatialView on React Native (${__SPATIAL_PLATFORM__})`, () => {
  beforeEach(() => {
    surfaces.length = 0;
    lineScenes.length = 0;
    mountedGestures.length = 0;
  });
  afterEach(cleanup);

  it.skipIf(WINDOWS)(
    'hands Scene3D the shared stage: one LineSegments per track',
    () => {
      const { rerender, onMoveListener } = mount();
      expect(screen.getAllByTestId('scene3d')).toHaveLength(1);
      expect(surfaces).toHaveLength(1);
      const { scene, camera } = surfaces[0].props;
      // The grid, the ring and the instruments' group.
      expect(scene.children).toHaveLength(3);
      const lines = scene.children[2].children as LineSegments[];
      expect(lines).toHaveLength(2);
      const asked = surfaces[0].invalidated;
      expect(asked).toBeGreaterThan(0);

      // A note starting recolours and asks for a frame; nothing is rebuilt.
      const [first] = score().tracks;
      rerender(
        createElement(SpatialView, {
          score: score(),
          soundingTrackIds: new Set([first.id]),
          onMoveListener,
          onMoveTrack: () => {},
        })
      );
      expect(surfaces).toHaveLength(1);
      expect(surfaces[0].props.scene).toBe(scene);
      expect(surfaces[0].props.camera).toBe(camera);
      expect(scene.children[2].children[0]).toBe(lines[0]);
      expect(surfaces[0].invalidated).toBeGreaterThan(asked);
    }
  );

  it.skipIf(!WINDOWS)(
    'draws through LineScene on Windows: the grid, the ring and a batch per track',
    () => {
      mount();
      // Not the shared surface: Windows stays on Direct3D for now.
      expect(screen.queryByTestId('scene3d')).toBeNull();
      expect(surfaces).toHaveLength(0);
      expect(screen.getAllByTestId('line-scene')).toHaveLength(1);
      const { batches, camera } = lineScenes[lineScenes.length - 1];
      // Minor grid, the grid's two axes, the ring, then the two tracks.
      expect(batches).toHaveLength(3 + 2);
      expect(batches[3].matrix).toHaveLength(16);
      expect(batches[2].vertices).toHaveLength(48 * 2 * 3);
      expect(camera.fovDeg).toBe(70);
      expect(camera.view).toHaveLength(16);
    }
  );

  it.skipIf(WINDOWS)(
    'previews a stage drag and commits the heading once, on release',
    () => {
      const { onMoveListener } = mount();
      act(() => surfaces[0].props.onResize?.({ width: 800, height: 600 }));
      // The stage's detector is the outermost; the map's follows it.
      const [stage] = mountedGestures;
      expect(mountedGestures.length).toBe(2);

      act(() => stage.handlers.begin({ x: 400, y: 300 }));
      act(() => stage.handlers.update({ x: 600, y: 300 }));
      // React Native shows the turn locally; the store hears nothing yet.
      expect(onMoveListener).not.toHaveBeenCalled();
      act(() => stage.handlers.end({ x: 600, y: 300 }));
      expect(onMoveListener).toHaveBeenCalledTimes(1);
      const committed = onMoveListener.mock.calls[0][0] as UnpluggedListener;
      expect(committed.x).toBe(LISTENER.x);
      expect(committed.z).toBe(LISTENER.z);
      expect(committed.facingDeg).toBeLessThan(LISTENER.facingDeg);
    }
  );

  it('shows the map with its Wander button, and leaves it out when asked', () => {
    const shown = mount();
    expect(screen.getByLabelText('Wander')).not.toBeNull();
    shown.unmount();
    mount({ showMap: false });
    expect(screen.queryByLabelText('Wander')).toBeNull();
  });
});
