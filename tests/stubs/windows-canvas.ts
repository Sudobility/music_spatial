// A stand-in for `@sudobility/windows_canvas_rn`'s `LineScene`, which is
// Direct3D: it keeps the batches and the camera it was handed.
import { createElement } from 'react';

export type LineBatch = {
  vertices: ArrayLike<number>;
  matrix?: ArrayLike<number>;
  color: string;
};
export type LineSceneCamera = {
  view: ArrayLike<number>;
  fovDeg: number;
  near: number;
  far: number;
};

export const lineScenes: {
  batches: readonly LineBatch[];
  camera: LineSceneCamera;
}[] = [];

export function LineScene(props: {
  batches: readonly LineBatch[];
  camera: LineSceneCamera;
}) {
  lineScenes.push({ batches: props.batches, camera: props.camera });
  return createElement('div', { 'data-testid': 'line-scene' });
}
