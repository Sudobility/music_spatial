/// <reference types="nativewind/types" />
/**
 * TEMPORARY. Windows is meant to draw the shared stage through
 * `@sudobility/ui/threed`'s `Scene3D` like every other platform, on
 * `@sudobility/threejs_windows` (WebGPU on Direct3D 12). That package's
 * native code has never been compiled or run, so Windows stays on the
 * renderer that works today. **To switch Windows to the shared path, delete
 * this file**: Metro then resolves `./SpatialCanvas` to
 * `SpatialCanvas.native.tsx`. (`useStageDrag.windows.ts` is a separate
 * matter and stays: Windows has no Reanimated.)
 *
 * `SpatialCanvas` for Windows: the stage drawn on the GPU, in 3D, by
 * `@sudobility/windows_canvas_rn`'s `LineScene` — Direct3D 11 on the device
 * the app's Composition surfaces already use, with a depth buffer, 4×
 * multisampling and linear fog. Metro selects this file by its `.windows`
 * extension; the props are `SpatialCanvas.types.ts`'s (`liveListener` is
 * not read: the Windows drag arrives as `listenerOverride`).
 *
 * Unlike the Skia canvas this projects nothing in JavaScript. It hands over
 * what the web canvas hands three.js — each instrument's model-space
 * geometry with its world transform, the camera's view matrix — and the GPU
 * does the rest. So the floor, the ring and the models clip at the near plane
 * and occlude one another per pixel, and the fog fades each line along its
 * length rather than per instrument.
 *
 * The props are split by how often they change. The geometry and the
 * transforms are built with nothing sounding and memoised on the score and
 * the arrangement, so a note starting changes only the colours and a step
 * changes only the camera; `LineScene` keeps an unchanged prop the same
 * array, so neither sends the vertices again.
 *
 * Lines are one pixel wide, as in the web's WebGL canvas — Direct3D has no
 * line width — so a sounding instrument is told by its colour alone.
 *
 * The previous Windows canvas drew the CPU projection with
 * `react-native-svg`, whose Windows renderer redraws its whole document once
 * per element changed; the app turned the view off rather than ship that.
 */
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import type { LayoutChangeEvent } from 'react-native';
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { LineScene } from '@sudobility/windows_canvas_rn';
import type { LineBatch, LineSceneCamera } from '@sudobility/windows_canvas_rn';
import {
  buildInstruments,
  cameraFor,
  DEFAULT_FOV_DEG,
  FOG_FAR,
  FOG_NEAR,
  STAGE_PALETTE,
  type Vec3Tuple,
} from '@sudobility/music_spatial_core';
import type { SpatialCanvasProps } from './SpatialCanvas.types';
import {
  FAR_PLANE,
  GRID_DIVISIONS,
  GRID_SIZE,
  NEAR_PLANE,
  stageRing,
} from './stage';
import { useEffectiveArrangement } from './useSpatialScene';

const NOTHING_SOUNDING: ReadonlySet<string> = new Set();

const FOG = { near: FOG_NEAR, far: FOG_FAR } as const;

/** The grid's lines: the minor ones, or the two through the centre. */
function floorLines(axes: boolean): Float32Array {
  const half = GRID_SIZE / 2;
  const step = GRID_SIZE / GRID_DIVISIONS;
  const points: number[] = [];
  for (let i = 0; i <= GRID_DIVISIONS; i++) {
    const k = -half + i * step;
    if ((k === 0) !== axes) continue;
    // Along z at x = k, then along x at z = k.
    points.push(k, 0, -half, k, 0, half);
    points.push(-half, 0, k, half, 0, k);
  }
  return new Float32Array(points);
}

const STAGE: readonly LineBatch[] = [
  { vertices: floorLines(false), color: STAGE_PALETTE.gridMinor },
  { vertices: floorLines(true), color: STAGE_PALETTE.gridMajor },
  { vertices: stageRing(), color: STAGE_PALETTE.ring },
];

function compose(
  position: Vec3Tuple,
  rotation: Vec3Tuple,
  scale: number
): Matrix4 {
  return new Matrix4().compose(
    new Vector3(...position),
    new Quaternion().setFromEuler(new Euler(...rotation, 'XYZ')),
    new Vector3(scale, scale, scale)
  );
}

export function SpatialCanvas({
  score,
  soundingTrackIds,
  listenerOverride,
  background = STAGE_PALETTE.background,
  onResize,
  className,
}: SpatialCanvasProps) {
  const [size, setSize] = useState({ width: 0, height: 0 });

  const tracks = score.tracks;
  const arrangement = useEffectiveArrangement(score);
  // Built with nothing sounding: the geometry and the transforms do not
  // depend on what is playing, and rebuilding them on every note would
  // hand `LineScene` new vertex arrays to compare each time.
  const instruments = useMemo(
    () => buildInstruments(tracks, arrangement.tracks, NOTHING_SOUNDING),
    [tracks, arrangement.tracks]
  );
  const models = useMemo(
    () =>
      instruments.map(instrument => ({
        trackId: instrument.trackId,
        vertices: instrument.geometry.getAttribute('position')
          .array as ArrayLike<number>,
        matrix: compose(
          instrument.position,
          instrument.rotation,
          instrument.scale
        ).elements,
        color: instrument.color,
        litColor: instrument.litColor,
      })),
    [instruments]
  );
  const batches = useMemo<readonly LineBatch[]>(
    () => [
      ...STAGE,
      ...models.map(model => ({
        vertices: model.vertices,
        matrix: model.matrix,
        color: soundingTrackIds.has(model.trackId)
          ? model.litColor
          : model.color,
      })),
    ],
    [models, soundingTrackIds]
  );

  const listener = listenerOverride ?? arrangement.listener;
  const camera = useMemo<LineSceneCamera>(() => {
    const { position, rotation } = cameraFor(listener);
    return {
      view: compose(position, rotation, 1).invert().elements,
      fovDeg: DEFAULT_FOV_DEG,
      near: NEAR_PLANE,
      far: FAR_PLANE,
    };
  }, [listener]);

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize(prev =>
      prev.width === width && prev.height === height ? prev : { width, height }
    );
    onResize?.({ width, height });
  };

  // The background sits on the wrapper too, so the frame before the first
  // draw is the stage's dark rather than a flash of the window behind it.
  return (
    <View
      className={className}
      style={{ flex: 1, backgroundColor: background }}
      onLayout={onLayout}
    >
      {size.width > 0 && size.height > 0 && (
        <LineScene
          batches={batches}
          camera={camera}
          fog={FOG}
          background={background}
          style={{ width: size.width, height: size.height }}
        />
      )}
    </View>
  );
}
