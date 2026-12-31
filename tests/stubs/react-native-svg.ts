// A stand-in for `react-native-svg`: the same shapes as DOM SVG.
import { createElement } from 'react';
import type { ReactNode } from 'react';

type ShapeProps = { children?: ReactNode; [prop: string]: unknown };

const shape = (tag: string) =>
  function Shape({ children, ...props }: ShapeProps) {
    const kept: Record<string, unknown> = {};
    for (const [name, value] of Object.entries(props)) {
      if (typeof value === 'string' || typeof value === 'number') {
        kept[name] = value;
      }
    }
    return createElement(tag, kept, children);
  };

export default shape('svg');
export const Circle = shape('circle');
export const Ellipse = shape('ellipse');
export const G = shape('g');
export const Line = shape('line');
export const Path = shape('path');
