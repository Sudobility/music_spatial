// A stand-in for `react-native-gesture-handler`: a pan gesture whose
// configuration chains and whose callbacks are kept, so a test can fire them.
import { createElement, Fragment } from 'react';
import type { ReactNode } from 'react';

type Handler = (event: { x: number; y: number }) => void;

export class PanGesture {
  handlers: Record<string, Handler> = {};
  isEnabled = true;
  enabled(value: boolean) {
    this.isEnabled = value;
    return this;
  }
  runOnJS() {
    return this;
  }
  maxPointers() {
    return this;
  }
  minDistance() {
    return this;
  }
  onBegin(handler: Handler) {
    this.handlers.begin = handler;
    return this;
  }
  onUpdate(handler: Handler) {
    this.handlers.update = handler;
    return this;
  }
  onEnd(handler: Handler) {
    this.handlers.end = handler;
    return this;
  }
  onFinalize(handler: Handler) {
    this.handlers.finalize = handler;
    return this;
  }
}

/** The gestures of the detectors mounted now, outermost first. */
export const mountedGestures: PanGesture[] = [];

export const Gesture = { Pan: () => new PanGesture() };

export function GestureDetector({
  gesture,
  children,
}: {
  gesture: PanGesture;
  children?: ReactNode;
}) {
  if (!mountedGestures.includes(gesture)) mountedGestures.push(gesture);
  return createElement(Fragment, null, children);
}
