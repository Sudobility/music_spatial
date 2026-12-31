/**
 * The public entry point: the first-person 3D stage plus its map overlay,
 * composed per the spec. No audio dependency, no command-layer dependency
 * — `onMoveListener`/`onMoveTrack`/`onResetArrangement` are called, never
 * dispatched to directly, and the host app wires them to
 * `setUnpluggedListenerCommand`/`setUnpluggedTrackPositionCommand`/
 * `resetUnpluggedArrangementCommand` exactly as the original `UnpluggedTab`
 * did.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { facingTrackId, trackColors } from '@sudobility/music_spatial_core';
import type { UnpluggedListener } from '@sudobility/music_types';
import { SpatialCanvas } from './SpatialCanvas';
import { MapOverlay, MAP_BUTTONS_WIDTH } from './MapOverlay';
import type { SpatialViewProps } from './SpatialView.types';
import { useKeyboardMovement } from './useKeyboardMovement';
import { useStageDrag } from './useStageDrag';
import { useWander } from './useWander';
import { useEffectiveArrangement } from './useSpatialScene';

const MAP_WIDTH = 220;

export function SpatialView({
  score,
  soundingTrackIds,
  locked = false,
  showMap = true,
  onMoveListener,
  onMoveTrack,
  onResetArrangement,
  mapLabels,
  stageBackground,
  color,
  onFacingTrackChange,
  className,
}: SpatialViewProps) {
  // Memoised per half (see `useEffectiveArrangement`): the bare call
  // allocated on every render, so the `wanderInstruments` memo below never
  // hit and the facing effect ran on every render, listener move or not.
  const arrangement = useEffectiveArrangement(score);
  const colors = useMemo(() => trackColors(score.tracks), [score.tracks]);
  const wanderInstruments = useMemo(
    () =>
      score.tracks.flatMap(track => {
        const point = arrangement.tracks[track.id];
        return point
          ? [{ id: track.id, point, sounding: soundingTrackIds.has(track.id) }]
          : [];
      }),
    [score.tracks, arrangement.tracks, soundingTrackIds]
  );
  const [wandering, setWandering] = useState(false);
  const moveListenerFromMap = (patch: Partial<UnpluggedListener>) => {
    if (!wandering) onMoveListener(patch);
  };

  // Navigation remains available while arrangement editing is locked.
  const stageDrag = useStageDrag(arrangement.listener, onMoveListener, () =>
    setWandering(false)
  );
  useKeyboardMovement(arrangement.listener, onMoveListener);
  // The auto-moving ("Wander") walk commits each step to the one source of
  // truth — `score.unplugged.listener`, through `onMoveListener`, exactly as a
  // drag does. There is no separate "wander position": the camera below and
  // the host's audio mixer both read that single committed value (via
  // `arrangement.listener`), so they can never diverge and the listener stays
  // where the walk ended instead of snapping back when auto mode turns off.
  // `setUnpluggedListener` carries a `coalesceKey`, so the whole walk folds
  // into one undo entry and a per-frame commit is cheap (and, being a `mix`
  // command, reaches the engine live while playing). Nothing to revert on stop.
  useWander(wandering, arrangement.listener, wanderInstruments, next =>
    onMoveListener(next)
  );
  // One source, one render path: the stage and the map always draw
  // `score.unplugged.listener` (via `arrangement.listener`), whether idle,
  // dragging, or auto-walking. Every gesture commits into that value, so there
  // is nothing else to read and no branch for "auto mode vs not".
  const displayedListener = arrangement.listener;

  // Follow the instrument in front of the listener. The last reported id is
  // the hysteresis reference, so the pick sticks until something is clearly
  // nearer or it leaves the field of view.
  const facingRef = useRef<string | null>(null);
  const onFacingRef = useRef(onFacingTrackChange);
  onFacingRef.current = onFacingTrackChange;
  const listener = displayedListener;
  useEffect(() => {
    if (!onFacingRef.current) return;
    const next = facingTrackId(
      listener,
      wanderInstruments.map(i => ({ id: i.id, point: i.point })),
      facingRef.current
    );
    if (next !== facingRef.current) {
      facingRef.current = next;
      onFacingRef.current(next);
    }
  }, [listener, wanderInstruments]);

  return (
    <div
      className={className}
      style={{ position: 'relative', width: '100%', height: '100%' }}
    >
      <div
        data-testid="spatial-stage-drag"
        style={{
          width: '100%',
          height: '100%',
          touchAction: 'none',
          cursor: 'grab',
        }}
        {...stageDrag}
      >
        <SpatialCanvas
          score={score}
          listenerOverride={displayedListener}
          soundingTrackIds={soundingTrackIds}
          background={stageBackground}
          className="spatial-canvas"
        />
      </div>
      {showMap && (
        <div
          style={{
            position: 'absolute',
            bottom: 12,
            right: 12,
            // The map plus the button column to its left: the Wander
            // button is always offered here, so the column always is.
            width: MAP_WIDTH + MAP_BUTTONS_WIDTH,
          }}
        >
          <MapOverlay
            tracks={score.tracks}
            colors={colors}
            listener={displayedListener}
            trackPositions={arrangement.tracks}
            soundingTrackIds={soundingTrackIds}
            locked={locked}
            onMoveListener={moveListenerFromMap}
            onMoveTrack={onMoveTrack}
            onResetArrangement={onResetArrangement}
            wandering={wandering}
            onWanderingChange={setWandering}
            labels={mapLabels}
            color={color}
          />
        </div>
      )}
    </div>
  );
}
