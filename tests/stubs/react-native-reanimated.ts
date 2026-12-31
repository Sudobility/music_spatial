// A stand-in for `react-native-reanimated`: shared values are plain boxes
// and nothing reacts to them (the UI thread is not modelled).
import { useRef } from 'react';

export type SharedValue<T> = { value: T };

export function useSharedValue<T>(initial: T): SharedValue<T> {
  return useRef({ value: initial }).current;
}

export function useAnimatedReaction(): void {}

export const runOnJS =
  <A extends unknown[]>(fn: (...args: A) => void) =>
  (...args: A) =>
    fn(...args);
