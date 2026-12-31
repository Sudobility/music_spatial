/// <reference types="nativewind/types" />
/**
 * The public entry point on React Native: the first-person 3D stage plus its
 * map overlay, with the props of `SpatialView.types.ts` — the web
 * `SpatialView.tsx`'s. No audio dependency, no command-layer dependency —
 * `onMoveListener`/`onMoveTrack`/`onResetArrangement` are called, never
 * dispatched to directly, and the host wires them to the Unplugged store
 * actions exactly as the original `UnpluggedTab` did.
 *
 * Mouse and touch dragging turn the view while keeping the grabbed point
 * under the pointer horizontally. Arrow keys turn or walk in fixed steps;
 * the map's Wander toggle can also move the listener.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, View, requireNativeComponent } from 'react-native';
import type { NativeSyntheticEvent, ViewProps } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import {
  effectiveUnpluggedArrangement,
  facingTrackId,
  trackColors,
} from '@sudobility/music_spatial_core';
import type { UnpluggedListener } from '@sudobility/music_types';
import { SpatialCanvas } from './SpatialCanvas';
import { MapOverlay, MAP_BUTTONS_WIDTH } from './MapOverlay';
import type { MapDragPreview } from './MapOverlay.types';
import type { SpatialViewProps } from './SpatialView.types';
import { StagePointerSurface } from './StagePointerSurface';
import { useKeyboardMovement } from './useKeyboardMovement';
import { useStageDrag } from './useStageDrag';
import { useWander } from './useWander';

type SpatialDragEvent = NativeSyntheticEvent<{ x: number }>;
type SpatialMouseDragProps = ViewProps & {
  onSpatialDragStart?: (event: SpatialDragEvent) => void;
  onSpatialDragMove?: (event: SpatialDragEvent) => void;
  onSpatialDragEnd?: (event: SpatialDragEvent) => void;
};

const SpatialMouseDragSurface =
  Platform.OS === 'macos'
    ? requireNativeComponent<SpatialMouseDragProps>('SpatialMouseDragView')
    : null;

const MAP_WIDTH = 200;
const MAP_INSET = 12;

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
  // Memoised on what it reads: `effectiveUnpluggedArrangement` allocates a
  // fresh `tracks` record on every call, and that record is a dependency of
  // the wander list and the facing effect below — unmemoised, both re-ran on
  // every render of this view, which while walking is every frame.
  const unplugged = score.unplugged;
  const tracks = score.tracks;
  const arrangement = useMemo(
    () => effectiveUnpluggedArrangement({ tracks, unplugged }),
    [tracks, unplugged]
  );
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
  const [wanderListener, setWanderListener] =
    useState<UnpluggedListener | null>(null);

  // Stage navigation remains available while arrangement editing is locked.
  const rootRef = useRef<View>(null);
  const drag = useStageDrag(arrangement.listener, onMoveListener, {
    onStart: () => {
      rootRef.current?.focus?.();
      setWandering(false);
    },
  });
  const keys = useKeyboardMovement(arrangement.listener, onMoveListener);
  useWander(
    wandering,
    arrangement.listener,
    wanderInstruments,
    setWanderListener,
    () => setWanderListener(null)
  );
  // A map drag reaches the store only when it ends. Until then its preview is
  // what the stage shows — one update a frame, as the stage drag's — and the
  // preview goes the moment the drag ends, together with the commit.
  const [mapPreview, setMapPreview] = useState<MapDragPreview | null>(null);
  const mapPreviewRef = useRef<MapDragPreview | null>(null);
  const mapFrameRef = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (mapFrameRef.current !== null)
        cancelAnimationFrame(mapFrameRef.current);
    },
    []
  );
  const showMapPreview = (preview: MapDragPreview | null) => {
    mapPreviewRef.current = preview;
    if (preview === null) {
      if (mapFrameRef.current !== null) {
        cancelAnimationFrame(mapFrameRef.current);
        mapFrameRef.current = null;
      }
      setMapPreview(null);
      return;
    }
    if (mapFrameRef.current !== null) return;
    mapFrameRef.current = requestAnimationFrame(() => {
      mapFrameRef.current = null;
      setMapPreview(mapPreviewRef.current);
    });
  };

  // The map draws its own drag, so it is handed the listener without it.
  const mapListener = wanderListener ?? drag.preview ?? arrangement.listener;
  const displayedListener =
    wanderListener ??
    drag.preview ??
    (mapPreview?.kind === 'listener' ? mapPreview.listener : null) ??
    arrangement.listener;
  // What the canvas is handed as a prop. A stage drag reaches it through
  // `drag.live` on the UI thread instead, so its preview is left out here —
  // passing it would re-render the stage on the JavaScript thread for every
  // frame of the drag, which is the cost `live` exists to avoid. Windows has
  // no `live` and takes the preview as a prop.
  const canvasListener =
    wanderListener ??
    (drag.live ? null : drag.preview) ??
    (mapPreview?.kind === 'listener' ? mapPreview.listener : null) ??
    arrangement.listener;
  // The stage with an instrument the map is moving drawn where it is now.
  const stagedScore = useMemo(
    () =>
      mapPreview?.kind === 'track'
        ? {
            tracks,
            unplugged: {
              listener: arrangement.listener,
              tracks: {
                ...arrangement.tracks,
                [mapPreview.id]: mapPreview.point,
              },
            },
          }
        : score,
    [mapPreview, tracks, arrangement, score]
  );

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
    // The keys are taken by this outer view, never the gesture's own: a
    // focusable view on macOS keeps the mouse to itself, and with the key
    // props on the stage the drag received nothing at all. A drag focuses
    // it instead, so clicking the stage is still what turns the keys on.
    <View ref={rootRef} className={className} style={{ flex: 1 }} {...keys}>
      {/* A desktop drags through a surface over the stage: a native one on
          macOS, where the Skia canvas keeps mouse drags from Gesture.Pan,
          and the responder system on Windows, where gesture-handler runs
          nothing at all. */}
      {Platform.OS === 'macos' || Platform.OS === 'windows' ? (
        <View style={{ flex: 1 }}>
          <SpatialCanvas
            score={stagedScore}
            listenerOverride={canvasListener}
            {...(drag.live ? { liveListener: drag.live } : {})}
            soundingTrackIds={soundingTrackIds}
            {...(stageBackground ? { background: stageBackground } : {})}
            onResize={drag.setSize}
          />
          {Platform.OS === 'windows' && (
            <StagePointerSurface
              style={{
                position: 'absolute',
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
              }}
              onDragStart={x => drag.mouseDragStart(x)}
              onDragMove={x => drag.mouseDragMove(x)}
              onDragEnd={x => drag.mouseDragEnd(x)}
            />
          )}
          {SpatialMouseDragSurface && (
            <SpatialMouseDragSurface
              style={{
                position: 'absolute',
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
              }}
              onSpatialDragStart={event =>
                drag.mouseDragStart(event.nativeEvent.x)
              }
              onSpatialDragMove={event =>
                drag.mouseDragMove(event.nativeEvent.x)
              }
              onSpatialDragEnd={event => drag.mouseDragEnd(event.nativeEvent.x)}
            />
          )}
        </View>
      ) : (
        <GestureDetector gesture={drag.gesture}>
          <View style={{ flex: 1 }}>
            <SpatialCanvas
              score={stagedScore}
              listenerOverride={canvasListener}
              {...(drag.live ? { liveListener: drag.live } : {})}
              soundingTrackIds={soundingTrackIds}
              {...(stageBackground ? { background: stageBackground } : {})}
              onResize={drag.setSize}
            />
          </View>
        </GestureDetector>
      )}
      {showMap && (
        <View
          style={{
            position: 'absolute',
            bottom: MAP_INSET,
            right: MAP_INSET,
            // The map plus the button column to its left: the Wander
            // button is always offered here, so the column always is.
            width: MAP_WIDTH + MAP_BUTTONS_WIDTH,
          }}
        >
          <MapOverlay
            tracks={score.tracks}
            colors={colors}
            listener={mapListener}
            trackPositions={arrangement.tracks}
            soundingTrackIds={soundingTrackIds}
            locked={locked}
            onMoveListener={moveListenerFromMap}
            onMoveTrack={onMoveTrack}
            {...(onResetArrangement ? { onResetArrangement } : {})}
            wandering={wandering}
            onWanderingChange={setWandering}
            onDragPreview={showMapPreview}
            {...(mapLabels ? { labels: mapLabels } : {})}
            {...(color ? { color } : {})}
          />
        </View>
      )}
    </View>
  );
}
