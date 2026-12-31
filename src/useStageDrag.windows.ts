/**
 * Windows' stage drag: the JavaScript-thread preview, since Reanimated has no
 * Windows build and the Direct3D canvas (`SpatialCanvas.windows.tsx`) takes
 * the listener as a prop rather than a shared value. `live` is undefined
 * here, which is how `SpatialView` knows to hand the canvas `preview`.
 * Mouse and touch dragging preview the horizontal camera locally, then
 * commit its final heading once the gesture ends.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Gesture } from 'react-native-gesture-handler';
import { listenerForStageDrag } from '@sudobility/music_spatial_core';
import type { UnpluggedListener } from '@sudobility/music_types';
import {
  resolveStageDragOptions,
  type StageDragOptions,
} from './stageDragOptions';

export function useStageDrag(
  listener: UnpluggedListener,
  onMove: (next: UnpluggedListener) => void,
  options?: StageDragOptions | (() => void)
) {
  const { enabled, onStart } = resolveStageDragOptions(options);
  const onStartRef = useRef(onStart);
  onStartRef.current = onStart;
  const listenerRef = useRef(listener);
  listenerRef.current = listener;
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;
  const sizeRef = useRef({ width: 0, height: 0 });
  const [preview, setPreview] = useState<UnpluggedListener | null>(null);
  const latestXRef = useRef(0);
  const frameRef = useRef<number | null>(null);
  const startRef = useRef<{ listener: UnpluggedListener; x: number } | null>(
    null
  );

  useEffect(
    () => () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    },
    []
  );

  const schedulePreview = (x: number) => {
    latestXRef.current = x;
    if (frameRef.current !== null) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      const start = startRef.current;
      if (!start) return;
      setPreview(
        listenerForStageDrag(
          start.listener,
          sizeRef.current,
          start.x,
          latestXRef.current
        )
      );
    });
  };

  const finishDrag = (x: number, commit: boolean) => {
    const start = startRef.current;
    startRef.current = null;
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    setPreview(null);
    if (!start || !commit) return;
    const final = listenerForStageDrag(
      start.listener,
      sizeRef.current,
      start.x,
      x
    );
    if (final.facingDeg !== start.listener.facingDeg) {
      onMoveRef.current(final);
    }
  };

  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .runOnJS(true)
        .enabled(enabled)
        .maxPointers(1)
        .minDistance(0)
        .onBegin(e => {
          startRef.current = { listener: listenerRef.current, x: e.x };
          onStartRef.current?.();
        })
        .onUpdate(e => schedulePreview(e.x))
        .onEnd(e => finishDrag(e.x, true))
        .onFinalize(() => finishDrag(latestXRef.current, false)),
    [enabled]
  );

  const mouseDragStart = (x: number) => {
    if (!enabled) return;
    startRef.current = { listener: listenerRef.current, x };
    onStartRef.current?.();
  };
  const mouseDragMove = (x: number) => schedulePreview(x);
  const mouseDragEnd = (x: number) => finishDrag(x, true);

  return {
    gesture,
    preview,
    live: undefined,
    mouseDragStart,
    mouseDragMove,
    mouseDragEnd,
    setSize: ({
      width,
      height,
    }: {
      readonly width: number;
      readonly height: number;
    }) => {
      sizeRef.current = { width, height };
    },
  };
}
