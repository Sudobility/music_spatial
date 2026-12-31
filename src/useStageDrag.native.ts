/**
 * Mouse and touch dragging preview the horizontal camera locally, then
 * commit its final heading once the gesture ends.
 *
 * **A touch drag never waits for the JavaScript thread.** The pan gesture's
 * callbacks are worklets: each move works out the heading with core's
 * `listenerForStageDrag` on the UI thread and writes it to `live`, which
 * `SpatialCanvas` draws from on the same thread. The JavaScript thread is
 * told afterwards, through `preview`, coalesced to one update a frame — the
 * map and the facing-track follow it, and both are allowed to lag a busy
 * frame where the stage is not. A mouse drag (macOS, through a native
 * surface whose events arrive in JavaScript) writes the same `live` from
 * there: still no re-render of the stage per move.
 *
 * On release `live` keeps the final heading until the store's own listener
 * has reached the canvas, and only then lets go — clearing it at once would
 * draw the old heading for the frames the commit takes to come back.
 * Windows has no Reanimated: `useStageDrag.windows.ts` is the JavaScript
 * version. The web hook (`useStageDrag.ts`) commits every move instead.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Gesture } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { listenerForStageDrag } from '@sudobility/music_spatial_core';
import type { UnpluggedListener } from '@sudobility/music_types';
import {
  resolveStageDragOptions,
  type StageDragOptions,
} from './stageDragOptions';

type StageSize = { readonly width: number; readonly height: number };

interface DragStart {
  readonly listener: UnpluggedListener;
  readonly x: number;
}

export function useStageDrag(
  listener: UnpluggedListener,
  onMove: (next: UnpluggedListener) => void,
  options?: StageDragOptions | (() => void)
): {
  readonly gesture: ReturnType<typeof Gesture.Pan>;
  readonly preview: UnpluggedListener | null;
  readonly live: SharedValue<UnpluggedListener | null>;
  readonly mouseDragStart: (x: number) => void;
  readonly mouseDragMove: (x: number) => void;
  readonly mouseDragEnd: (x: number) => void;
  readonly setSize: (size: StageSize) => void;
} {
  const { enabled, onStart } = resolveStageDragOptions(options);
  const onStartRef = useRef(onStart);
  onStartRef.current = onStart;
  const listenerRef = useRef(listener);
  listenerRef.current = listener;
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  const live = useSharedValue<UnpluggedListener | null>(null);
  const size = useSharedValue({ width: 0, height: 0 });
  const start = useSharedValue<DragStart | null>(null);
  const base = useSharedValue(listener);
  useEffect(() => {
    base.value = listener;
  }, [listener, base]);

  const [preview, setPreview] = useState<UnpluggedListener | null>(null);
  const frameRef = useRef<number | null>(null);
  const latestRef = useRef<UnpluggedListener | null>(null);
  const mouseStartRef = useRef<DragStart | null>(null);
  const sizeRef = useRef({ width: 0, height: 0 });
  /** A commit has been sent and `live` is holding its heading until it lands. */
  const awaitingCommitRef = useRef(false);

  // The store's listener has arrived — and with it, in this same commit, the
  // canvas's own copy (a child's effects run before its parent's), so `live`
  // can let go without a frame of the old heading between.
  useEffect(() => {
    if (!awaitingCommitRef.current) return;
    awaitingCommitRef.current = false;
    live.value = null;
  }, [listener, live]);

  useEffect(
    () => () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    },
    []
  );

  // Stable for the gesture's lifetime: the worklets below capture these once
  // and reach everything that changes through refs.
  const js = useMemo(() => {
    const cancelFrame = () => {
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
    };
    return {
      begin: () => {
        awaitingCommitRef.current = false;
        onStartRef.current?.();
      },
      preview: (next: UnpluggedListener) => {
        latestRef.current = next;
        if (frameRef.current !== null) return;
        frameRef.current = requestAnimationFrame(() => {
          frameRef.current = null;
          setPreview(latestRef.current);
        });
      },
      commit: (from: UnpluggedListener, final: UnpluggedListener) => {
        cancelFrame();
        setPreview(null);
        if (final.facingDeg === from.facingDeg) {
          live.value = null;
          return;
        }
        awaitingCommitRef.current = true;
        onMoveRef.current(final);
      },
      cancel: () => {
        cancelFrame();
        setPreview(null);
        awaitingCommitRef.current = false;
        live.value = null;
      },
    };
  }, [live]);

  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(enabled)
        .maxPointers(1)
        .minDistance(0)
        .onBegin(e => {
          'worklet';
          start.value = { listener: base.value, x: e.x };
          scheduleOnRN(js.begin);
        })
        .onUpdate(e => {
          'worklet';
          const from = start.value;
          if (!from) return;
          const next = listenerForStageDrag(
            from.listener,
            size.value,
            from.x,
            e.x
          );
          live.value = next;
          scheduleOnRN(js.preview, next);
        })
        .onEnd(e => {
          'worklet';
          const from = start.value;
          start.value = null;
          if (!from) return;
          const final = listenerForStageDrag(
            from.listener,
            size.value,
            from.x,
            e.x
          );
          live.value = final;
          scheduleOnRN(js.commit, from.listener, final);
        })
        .onFinalize(() => {
          'worklet';
          // Reached without onEnd: the gesture was cancelled or failed.
          if (!start.value) return;
          start.value = null;
          scheduleOnRN(js.cancel);
        }),
    [enabled, start, base, size, live, js]
  );

  const mouseDragStart = (x: number) => {
    if (!enabled) return;
    mouseStartRef.current = { listener: listenerRef.current, x };
    js.begin();
  };
  const mouseDragMove = (x: number) => {
    const from = mouseStartRef.current;
    if (!from) return;
    const next = listenerForStageDrag(
      from.listener,
      sizeRef.current,
      from.x,
      x
    );
    live.value = next;
    js.preview(next);
  };
  const mouseDragEnd = (x: number) => {
    const from = mouseStartRef.current;
    mouseStartRef.current = null;
    if (!from) return;
    const final = listenerForStageDrag(
      from.listener,
      sizeRef.current,
      from.x,
      x
    );
    live.value = final;
    js.commit(from.listener, final);
  };

  const setSize = useCallback(
    ({ width, height }: StageSize) => {
      sizeRef.current = { width, height };
      size.value = { width, height };
    },
    [size]
  );

  return {
    gesture,
    preview,
    live,
    mouseDragStart,
    mouseDragMove,
    mouseDragEnd,
    setSize,
  };
}
