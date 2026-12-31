// A stand-in for `@sudobility/ui/threed` on React Native, whose real entry
// needs a GPU: it keeps what it was handed, so a test can read the scene.
import { createElement, forwardRef, useImperativeHandle } from 'react';
import type { Scene3DHandle, Scene3DProps } from '@sudobility/ui/threed';

export const surfaces: { props: Scene3DProps; invalidated: number }[] = [];

export const Scene3D = forwardRef<Scene3DHandle, Scene3DProps>(
  function Scene3D(props, ref) {
    let surface = surfaces.find(known => known.props.scene === props.scene);
    if (!surface) {
      surface = { props, invalidated: 0 };
      surfaces.push(surface);
    }
    surface.props = props;
    const record = surface;
    useImperativeHandle(ref, () => ({
      invalidate: () => {
        record.invalidated++;
      },
    }));
    return createElement('div', { 'data-testid': 'scene3d' });
  }
);
