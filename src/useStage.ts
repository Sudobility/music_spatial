/**
 * The stage scene kept up to date from `SpatialCanvas`'s props, shared by
 * the web and the React Native canvas (Windows draws with `LineScene`
 * instead; see `SpatialCanvas.windows.tsx`).
 *
 * ## When it draws
 *
 * On change only — never a frame loop — so an idle stage costs nothing. The
 * default `always` loop of the first web canvas rendered an unchanged stage
 * on every frame, and that work sat on the main thread ahead of the piano
 * keyboard's lit-keys ticker, which is how the keys came to light visibly
 * after the notes sounded whenever this view was open. Each change below
 * asks the surface for one frame (`invalidate`), and any number of changes
 * before the display's next frame draw once:
 * - instruments: rebuilt when the tracks or the arrangement change;
 * - lit colours: a note starting/stopping only recolours materials, no
 *   geometry rebuild (the lit set is kept apart from the geometry);
 * - background;
 * - camera: on a listener change. Wander and keyboard walking still
 *   animate: each step is a new listener, and each listener draws a frame.
 */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';
import { buildInstruments, cameraFor } from '@sudobility/music_spatial_core';
import type { UnpluggedListener } from '@sudobility/music_types';
import type { SpatialCanvasProps } from './SpatialCanvas.types';
import {
  createStage,
  disposeStage,
  setStageBackground,
  setStageCamera,
  setStageInstruments,
  setStageLit,
  type Stage,
} from './stage';
import { useEffectiveArrangement } from './useSpatialScene';

const NOTHING_SOUNDING: ReadonlySet<string> = new Set();

export function useStage(
  {
    score,
    soundingTrackIds,
    listenerOverride,
    background,
  }: Pick<
    SpatialCanvasProps,
    'score' | 'soundingTrackIds' | 'listenerOverride' | 'background'
  >,
  /** Asks the surface for a frame: `Scene3D`'s `ref.invalidate()`. */
  invalidate: () => void
): {
  readonly stage: Stage;
  /**
   * Stands the camera at a listener outside React's render — a drag written
   * from the UI thread — or, given null, back at the one from the props.
   */
  readonly applyListener: (listener: UnpluggedListener | null) => void;
} {
  // One scene for the life of the canvas; everything below mutates it.
  const stage = useMemo(() => createStage(), []);
  const invalidateRef = useRef(invalidate);
  invalidateRef.current = invalidate;

  const arrangement = useEffectiveArrangement(score);
  // Built with nothing sounding — lit is applied apart, so a note starting
  // recolours rather than rebuilds.
  const instruments = useMemo(
    () => buildInstruments(score.tracks, arrangement.tracks, NOTHING_SOUNDING),
    [score.tracks, arrangement.tracks]
  );

  // The listener actually shown, when no live drag is in flight.
  const listener = listenerOverride ?? arrangement.listener;
  const listenerRef = useRef(listener);
  listenerRef.current = listener;
  const soundingRef = useRef(soundingTrackIds);
  soundingRef.current = soundingTrackIds;

  // Layout effects: the scene is current before the browser or the native
  // side paints this commit, and before any parent's passive effect runs
  // (`useStageDrag` lets go of its live value in one, once the committed
  // listener has reached the camera here).
  useLayoutEffect(() => {
    setStageInstruments(stage, instruments, soundingRef.current);
    invalidateRef.current();
  }, [stage, instruments]);

  useLayoutEffect(() => {
    setStageLit(stage, soundingTrackIds);
    invalidateRef.current();
  }, [stage, soundingTrackIds]);

  useLayoutEffect(() => {
    if (background === undefined) return;
    setStageBackground(stage, background);
    invalidateRef.current();
  }, [stage, background]);

  useLayoutEffect(() => {
    setStageCamera(stage, cameraFor(listener));
    invalidateRef.current();
  }, [stage, listener]);

  useEffect(() => () => disposeStage(stage), [stage]);

  // Reads only refs, so it behaves the same whichever render's closure a
  // UI-thread reaction happens to have captured.
  const applyListener = useCallback(
    (next: UnpluggedListener | null) => {
      setStageCamera(stage, cameraFor(next ?? listenerRef.current));
      invalidateRef.current();
    },
    [stage]
  );

  return { stage, applyListener };
}
