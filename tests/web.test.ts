import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { twoTrackScore } from '@sudobility/music_types/test';
import { SpatialCanvas, SpatialView } from '../src/index';

// The web view mounted whole, through the real `@sudobility/ui/threed`.
// jsdom has no WebGL, so `Scene3D` mounts its canvas and draws nothing:
// this covers the composition, not a pixel.
describe('SpatialView on web', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      }
    );
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('mounts the stage canvas inside the drag surface, with the map over it', () => {
    const { container } = render(
      createElement(SpatialView, {
        score: twoTrackScore(),
        soundingTrackIds: new Set<string>(),
        onMoveListener: () => {},
        onMoveTrack: () => {},
        className: 'host-class',
        color: 'rgb(1, 2, 3)',
      })
    );
    const root = container.firstElementChild as HTMLElement;
    expect(root.className).toBe('host-class');
    const drag = screen.getByTestId('spatial-stage-drag');
    expect(drag.querySelectorAll('canvas')).toHaveLength(1);
    expect(drag.querySelector('.spatial-canvas')).not.toBeNull();
    // The map and its Wander button, drawn in the host's colour.
    const wander = screen.getByRole('button', { name: 'Wander' });
    expect(drag.contains(wander)).toBe(false);
    const coloured = container.querySelector('[style*="rgb(1, 2, 3)"]');
    expect(coloured?.contains(wander)).toBe(true);
  });

  it('leaves the map out when asked', () => {
    render(
      createElement(SpatialView, {
        score: twoTrackScore(),
        soundingTrackIds: new Set<string>(),
        showMap: false,
        onMoveListener: () => {},
        onMoveTrack: () => {},
      })
    );
    expect(screen.queryByRole('button', { name: 'Wander' })).toBeNull();
  });

  it('paints the wrapper in the stage background before the first frame', () => {
    const { container } = render(
      createElement(SpatialCanvas, {
        score: twoTrackScore(),
        soundingTrackIds: new Set<string>(),
        background: '#204060',
        className: 'stage',
      })
    );
    const root = container.firstElementChild as HTMLElement;
    expect(root.className).toBe('stage');
    expect(root.style.background).toBe('rgb(32, 64, 96)');
  });
});
