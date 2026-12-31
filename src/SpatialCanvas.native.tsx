/// <reference types="nativewind/types" />
/**
 * The 3D wireframe stage on iOS, Android and macOS: the shared stage scene
 * (`stage.ts`, kept current by `useStage`) drawn by
 * `@sudobility/ui/threed`'s `Scene3D`, which on React Native is three.js's
 * `WebGPURenderer` on `react-native-webgpu` (Dawn — Metal on Apple, Vulkan
 * on Android). Windows keeps its own Direct3D canvas
 * (`SpatialCanvas.windows.tsx`), which Metro selects by extension.
 * `SpatialView` — the map overlay, drag-to-walk, arrow keys, Wander,
 * facing-track follow — runs over it.
 *
 * ## The one thing only this platform has
 *
 * `WebGPURenderer.render()` runs on the **JS thread** — there is no worklet
 * GPU path — so a `liveListener` stage drag (written from the UI thread)
 * reaches the camera through `useLiveListener`, without a React render per
 * move. Fine for a wireframe on an otherwise-idle stage; watch it under
 * busy playback.
 *
 * Nothing native is imported here but the view: when Windows moves to this
 * file (see `SpatialCanvas.windows.tsx`), `useLiveListener.windows.ts` keeps
 * Reanimated out of it.
 */
import { useCallback, useRef } from 'react';
import { View } from 'react-native';
import { Scene3D } from '@sudobility/ui/threed';
import type { Scene3DHandle } from '@sudobility/ui/threed';
import { STAGE_PALETTE } from '@sudobility/music_spatial_core';
import type { SpatialCanvasProps } from './SpatialCanvas.types';
import { useLiveListener } from './useLiveListener';
import { useStage } from './useStage';

export function SpatialCanvas({
  score,
  soundingTrackIds,
  listenerOverride,
  liveListener,
  background = STAGE_PALETTE.background,
  onResize,
  className,
}: SpatialCanvasProps) {
  const surface = useRef<Scene3DHandle>(null);
  const invalidate = useCallback(() => surface.current?.invalidate(), []);
  const { stage, applyListener } = useStage(
    { score, soundingTrackIds, listenerOverride, background },
    invalidate
  );

  // A stage drag in progress, written from the UI thread.
  useLiveListener(liveListener, applyListener);

  // The background sits on the wrapper too, so the frame before the first
  // draw is the stage's dark rather than a flash of white.
  return (
    <View
      className={className}
      style={{ flex: 1, backgroundColor: background }}
    >
      <Scene3D
        ref={surface}
        scene={stage.scene}
        camera={stage.camera}
        onResize={onResize}
      />
    </View>
  );
}
