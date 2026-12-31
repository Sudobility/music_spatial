/**
 * Random walking, the same on web and React Native. Each step is reported
 * through `onStep`; the walk keeps no position of its own beyond the frame
 * it is computing. What the caller does with a step is the platform's:
 * the web view commits each one to the listener position
 * (`score.unplugged.listener`), the React Native view shows it as a local
 * preview and drops it in `onStop`.
 */
import { useEffect, useRef } from 'react';
import {
  IDLE_WANDER,
  stepWander,
  type WanderInstrument,
  type WanderState,
} from '@sudobility/music_spatial_core';
import type { UnpluggedListener } from '@sudobility/music_types';

const MAX_DELTA_SECONDS = 0.1;

export function useWander(
  enabled: boolean,
  listener: UnpluggedListener,
  instruments: readonly WanderInstrument[],
  onStep: (next: UnpluggedListener) => void,
  /** Called when the walk ends: it is turned off, or the view unmounts. */
  onStop?: () => void
): void {
  const listenerRef = useRef(listener);
  listenerRef.current = listener;
  const instrumentsRef = useRef(instruments);
  instrumentsRef.current = instruments;
  const onStepRef = useRef(onStep);
  onStepRef.current = onStep;
  const onStopRef = useRef(onStop);
  onStopRef.current = onStop;

  useEffect(() => {
    if (!enabled) return;
    let currentListener = listenerRef.current;
    let frame: number | null = null;
    let lastTime: number | null = null;
    let state: WanderState = IDLE_WANDER;
    function tick(time: number) {
      const deltaSeconds =
        lastTime === null
          ? 0
          : Math.min((time - lastTime) / 1000, MAX_DELTA_SECONDS);
      lastTime = time;
      if (deltaSeconds > 0) {
        const step = stepWander(
          currentListener,
          state,
          instrumentsRef.current,
          deltaSeconds
        );
        state = step.state;
        if (step.listener !== currentListener) {
          currentListener = step.listener;
          onStepRef.current(currentListener);
        }
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
      onStopRef.current?.();
    };
  }, [enabled]);
}
