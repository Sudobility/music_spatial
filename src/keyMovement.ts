/**
 * One fixed navigation step per arrow-key event, separate from dragging:
 * the part of key movement that is the same on web and React Native. The
 * hook that listens for the keys is `useKeyboardMovement`, per platform.
 */
import {
  stepListener,
  type MovementInput,
} from '@sudobility/music_spatial_core';
import type { UnpluggedListener } from '@sudobility/music_types';

export const KEY_TURN_DEG = 15;
export const KEY_WALK_METERS = 0.5;

export const KEY_TO_AXIS: Record<string, MovementInput> = {
  ArrowUp: { forward: 1, strafe: 0, turn: 0 },
  ArrowDown: { forward: -1, strafe: 0, turn: 0 },
  ArrowLeft: { forward: 0, strafe: 0, turn: -1 },
  ArrowRight: { forward: 0, strafe: 0, turn: 1 },
};
const KEY_STEP_SPEED = {
  metersPerSecond: KEY_WALK_METERS,
  degreesPerSecond: KEY_TURN_DEG,
};

export interface UseKeyboardMovementOptions {
  readonly enabled?: boolean;
}

/**
 * What `useKeyboardMovement` returns: props to spread on the view that takes
 * the keys. On React Native (macOS and Windows deliver keys to a focused
 * view) these are `focusable`, `keyDownEvents` and `onKeyDown`. On web the
 * hook listens on `window` itself and this is empty.
 */
export type KeyMovementProps = Readonly<Record<string, unknown>>;

export type UseKeyboardMovement = (
  listener: UnpluggedListener,
  onMove: (next: UnpluggedListener) => void,
  options?: UseKeyboardMovementOptions
) => KeyMovementProps;

export function listenerForArrowKey(
  listener: UnpluggedListener,
  key: string
): UnpluggedListener {
  const input = KEY_TO_AXIS[key];
  return input ? stepListener(listener, input, 1, KEY_STEP_SPEED) : listener;
}
