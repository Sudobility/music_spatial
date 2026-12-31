/**
 * The 3D wireframe stage on web: the shared stage scene (`stage.ts`, kept
 * current by `useStage`) drawn by `@sudobility/ui/threed`'s `Scene3D`, which
 * on web is three.js's `WebGLRenderer`. `SpatialCanvas.native.tsx` is the
 * same scene on React Native's WebGPU surface.
 *
 * It was `@react-three/fiber`'s `<Canvas>` with `frameloop="demand"`. What
 * that gave is kept: a frame only when something changed, the pixel ratio
 * capped at 2, and fiber's default ACES filmic tone mapping (set in
 * `onReady`), so the line colours are the ones the web stage has always
 * shown. The two lights it mounted are gone: every material here is an
 * unlit `LineBasicMaterial`, which they never reached.
 */
import { useCallback, useRef } from 'react';
import { ACESFilmicToneMapping } from 'three';
import { Scene3D } from '@sudobility/ui/threed';
import type { Scene3DHandle, Scene3DRenderer } from '@sudobility/ui/threed';
import { STAGE_PALETTE } from '@sudobility/music_spatial_core';
import type { SpatialCanvasProps } from './SpatialCanvas.types';
import { useStage } from './useStage';

const toneMapped = (renderer: Scene3DRenderer) => {
  renderer.toneMapping = ACESFilmicToneMapping;
};

export function SpatialCanvas({
  score,
  soundingTrackIds,
  listenerOverride,
  background = STAGE_PALETTE.background,
  onResize,
  className,
}: SpatialCanvasProps) {
  const surface = useRef<Scene3DHandle>(null);
  const invalidate = useCallback(() => surface.current?.invalidate(), []);
  const { stage } = useStage(
    { score, soundingTrackIds, listenerOverride, background },
    invalidate
  );

  return (
    // The background sits on the wrapper too, so the frame before the first
    // draw is the stage's dark rather than the page behind it.
    <div
      className={className}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        background,
      }}
    >
      <Scene3D
        ref={surface}
        scene={stage.scene}
        camera={stage.camera}
        onReady={toneMapped}
        onResize={onResize}
      />
    </div>
  );
}
