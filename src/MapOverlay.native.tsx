/// <reference types="nativewind/types" />
/**
 * The 2D top-down arrangement view, ported from `music_app_rn`'s original
 * "Unplugged" tab (`src/features/inspector/UnpluggedTab.tsx`), with the math
 * and the drag throttle taken from `@sudobility/music_spatial_core`
 * (`pixelFromPoint`/`pointFromPixel`/`bearingFromCenter`/
 * `useThrottledCommit`) instead of re-derived here. Plain props, no store,
 * no i18n, no theme: the host passes labels and its text colour.
 *
 * ## One gesture, on the map itself
 *
 * A single `Gesture.Pan` is attached to the square the markers are drawn
 * in. On touch-down it hit-tests which marker was grabbed — the turn handle,
 * the listener, or the nearest instrument — and from then on positions that
 * marker from `e.x`/`e.y`, which gesture-handler reports **relative to the
 * view the detector is attached to**, on every platform, with no window
 * arithmetic in between.
 *
 * It was one detector per marker first, positioned from `absoluteX/Y` minus
 * the canvas's `measureInWindow` origin (the old tab's turn-handle scheme).
 * That is exact on iOS and off by a constant on Android, where the two do
 * not account for the status bar the same way, so a dragged instrument sat
 * a fixed distance from the finger. Marker-relative coordinates were no
 * better: the marker moves under the finger as it is dragged, so its own
 * frame is a moving origin. The map square is the one view that does not
 * move, so it is the one to measure against.
 *
 * Every drag is *absolute*: the marker's centre, or the facing, is derived
 * fresh from where the finger is on each event, never from an accumulated
 * delta — an accumulation depends on every event's delta being applied, and
 * gesture-handler delivers several per frame while React renders once. The
 * point you grabbed is not preserved under the finger; the centre is, which
 * on a 200-point map with 44-point targets is what reads as "tracking".
 */
import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Platform, Pressable, View } from 'react-native';
import type { LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, { Circle, Ellipse, G, Line, Path } from 'react-native-svg';
import {
  bearingFromCenter,
  pixelFromPoint,
  pointFromPixel,
  UNPLUGGED_RADIUS,
  useThrottledCommit,
  type OverlayGeometry,
} from '@sudobility/music_spatial_core';
import type {
  UnpluggedListener,
  UnpluggedPoint,
} from '@sudobility/music_types';
import { InstrumentGlyph } from './InstrumentGlyph';
import type { MapOverlayLabels, MapOverlayProps } from './MapOverlay.types';
import { usePointerDrag } from './usePointerDrag';

const DEFAULT_LABELS: Required<MapOverlayLabels> = {
  stage: 'Stage arrangement',
  listener: 'Listener',
  turnHandle: 'Turn',
  reset: 'Reset arrangement',
  wander: 'Wander',
};

/** How far past the default half-circle's own radius the visible stage
 *  extends, and the max distance a drag can reach. */
const STAGE_EXTENT = UNPLUGGED_RADIUS * 1.6;
const HANDLE_DISTANCE = UNPLUGGED_RADIUS * 0.34;
/** Touch targets: the platform minimum, so a glyph 30 points wide is still grabbable. */
const TRACK_TARGET = 44;
const LISTENER_TARGET = 44;
const HANDLE_TARGET = 36;
const WEDGE = 44;

const SURFACE = 'rgba(127, 127, 127, 0.18)';
const EDGE = 'rgba(127, 127, 127, 0.4)';
const DEFAULT_COLOR = '#e6e9ee';

const BUTTON_WIDTH = 40;
const GAP = 8;
/**
 * What the button column adds to the overlay's width, its gap included. The
 * map takes whatever width the column leaves, so a host that wants a map of
 * a given size makes its wrapper this much wider than that.
 */
export const MAP_BUTTONS_WIDTH = BUTTON_WIDTH + GAP;

function geometryFor(canvasSize: number): OverlayGeometry {
  return {
    centerX: canvasSize / 2,
    centerY: canvasSize / 2,
    radiusPx: canvasSize / 2,
    radiusUnits: STAGE_EXTENT,
  };
}

/** What a touch landed on. Decided once, on touch-down. */
type Grab =
  | { readonly kind: 'turn' }
  | { readonly kind: 'listener' }
  | { readonly kind: 'track'; readonly id: string };

/**
 * A rounded icon button for the column beside the map. Line icons on a
 * 24-unit box in the host's colour; a pressed toggle fills with that colour
 * and draws its icon in the stage's dark, since this package has no second
 * theme colour to invert into.
 */
function IconButton({
  label,
  color,
  pressed,
  disabled = false,
  onPress,
  children,
}: {
  label: string;
  color: string;
  pressed?: boolean;
  disabled?: boolean;
  onPress: () => void;
  children: (stroke: string) => ReactNode;
}) {
  const on = pressed === true;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{
        backgroundColor: on ? color : SURFACE,
        borderColor: on ? color : EDGE,
        borderWidth: 1,
        borderRadius: 8,
        width: BUTTON_WIDTH,
        height: 34,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <Svg
        width={18}
        height={18}
        viewBox="0 0 24 24"
        fill="none"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {children(on ? '#12161d' : color)}
      </Svg>
    </Pressable>
  );
}

/**
 * The map's gesture: gesture-handler's detector everywhere but Windows,
 * where it runs nothing and the square carries responder handlers instead.
 */
function MapGesture({
  gesture,
  children,
}: {
  gesture: ReturnType<typeof Gesture.Pan>;
  children: ReactNode;
}) {
  if (Platform.OS === 'windows') return <>{children}</>;
  return <GestureDetector gesture={gesture}>{children}</GestureDetector>;
}

export function MapOverlay({
  tracks,
  colors,
  listener,
  trackPositions,
  soundingTrackIds,
  locked = false,
  onMoveListener,
  onMoveTrack,
  onResetArrangement,
  wandering = false,
  onWanderingChange,
  labels,
  color = DEFAULT_COLOR,
  onDragPreview,
  className,
}: MapOverlayProps) {
  const t = { ...DEFAULT_LABELS, ...labels };
  const [canvasSize, setCanvasSize] = useState(0);
  const geometry = geometryFor(canvasSize);

  const onLayout = (event: LayoutChangeEvent) => {
    setCanvasSize(Math.max(1, event.nativeEvent.layout.width));
  };

  // The in-progress values, one per thing that can be dragged; each goes
  // back to null once its commit has landed (see core's hook), so the map
  // follows the store again the moment a drag ends.
  const trackDrag = useThrottledCommit<{
    id: string;
    point: UnpluggedPoint;
  } | null>(null, next => {
    if (next) onMoveTrack(next.id, next.point);
  });
  const bodyDrag = useThrottledCommit<UnpluggedPoint | null>(null, next => {
    if (next) onMoveListener(next);
  });
  const turnDrag = useThrottledCommit<number | null>(null, facingDeg => {
    if (facingDeg !== null) onMoveListener({ facingDeg });
  });

  // Read inside the gesture callbacks, which outlive any one render.
  const latest = useRef({ listener, trackPositions, tracks, geometry });
  latest.current = { listener, trackPositions, tracks, geometry };
  const bodyLive = useRef<UnpluggedPoint | null>(null);
  bodyLive.current = bodyDrag.value;
  const onDragPreviewRef = useRef(onDragPreview);
  onDragPreviewRef.current = onDragPreview;
  const grabRef = useRef<Grab | null>(null);

  /** The rendered listener: the store's, under any drag in progress. */
  const rendered: UnpluggedListener = {
    ...listener,
    ...(bodyDrag.value ?? {}),
    facingDeg: turnDrag.value ?? listener.facingDeg,
  };
  const listenerPixels = pixelFromPoint(geometry, rendered);
  const facingRad = (rendered.facingDeg * Math.PI) / 180;
  const handlePixels = pixelFromPoint(geometry, {
    x: rendered.x + HANDLE_DISTANCE * Math.sin(facingRad),
    z: rendered.z + HANDLE_DISTANCE * Math.cos(facingRad),
  });

  /**
   * What is under a touch at canvas pixel `(x, y)`: the turn handle first
   * (smallest, and it overlaps the listener), then the listener, then the
   * nearest instrument within its target — none, and the touch is a miss.
   */
  const hitTest = (x: number, y: number): Grab | null => {
    const {
      listener: l,
      trackPositions: positions,
      tracks: list,
      geometry: g,
    } = latest.current;
    const body = { ...l, ...(bodyLive.current ?? {}) };
    const bodyPx = pixelFromPoint(g, body);
    const rad = (body.facingDeg * Math.PI) / 180;
    const handlePx = pixelFromPoint(g, {
      x: body.x + HANDLE_DISTANCE * Math.sin(rad),
      z: body.z + HANDLE_DISTANCE * Math.cos(rad),
    });
    if (Math.hypot(x - handlePx.x, y - handlePx.y) <= HANDLE_TARGET / 2) {
      return { kind: 'turn' };
    }
    if (Math.hypot(x - bodyPx.x, y - bodyPx.y) <= LISTENER_TARGET / 2) {
      return { kind: 'listener' };
    }
    let best: { id: string; d: number } | null = null;
    for (const track of list) {
      const point = positions[track.id];
      if (!point) continue;
      const px = pixelFromPoint(g, point);
      const d = Math.hypot(x - px.x, y - px.y);
      if (d <= TRACK_TARGET / 2 && (!best || d < best.d)) {
        best = { id: track.id, d };
      }
    }
    return best ? { kind: 'track', id: best.id } : null;
  };

  const moveGrab = (grab: Grab, x: number, y: number) => {
    const g = latest.current.geometry;
    const body = { ...latest.current.listener, ...(bodyLive.current ?? {}) };
    switch (grab.kind) {
      case 'track': {
        const point = pointFromPixel(g, x, y);
        trackDrag.setValue({ id: grab.id, point });
        onDragPreviewRef.current?.({ kind: 'track', id: grab.id, point });
        return;
      }
      case 'listener': {
        const point = pointFromPixel(g, x, y);
        bodyDrag.setValue(point);
        onDragPreviewRef.current?.({
          kind: 'listener',
          listener: { ...body, ...point },
        });
        return;
      }
      case 'turn': {
        // The facing from the finger's position relative to the listener's
        // centre — where the centre is right now, mid-drag included.
        const centre = pixelFromPoint(g, body);
        if (x === centre.x && y === centre.y) return;
        const facingDeg = bearingFromCenter(
          { ...g, centerX: centre.x, centerY: centre.y },
          x,
          y
        );
        turnDrag.setValue(facingDeg);
        onDragPreviewRef.current?.({
          kind: 'listener',
          listener: { ...body, facingDeg },
        });
        return;
      }
    }
  };

  const beginDrag = (x: number, y: number) => {
    grabRef.current = hitTest(x, y);
  };
  const updateDrag = (x: number, y: number) => {
    const grab = grabRef.current;
    if (grab) moveGrab(grab, x, y);
  };
  const endDrag = () => {
    const grab = grabRef.current;
    grabRef.current = null;
    if (!grab) return;
    if (grab.kind === 'track') trackDrag.commitNow();
    else if (grab.kind === 'listener') bodyDrag.commitNow();
    else turnDrag.commitNow();
    // After the commit, so the host's own copy is already the final one
    // when it stops showing the preview.
    onDragPreviewRef.current?.(null);
  };

  // JS-thread callbacks: this package has no Reanimated worklets, and in a
  // host that has Reanimated the default would try to treat these as such.
  const pan = Gesture.Pan()
    .runOnJS(true)
    .enabled(!locked)
    .maxPointers(1)
    .onBegin(e => beginDrag(e.x, e.y))
    .onUpdate(e => updateDrag(e.x, e.y))
    .onFinalize(endDrag);

  // Windows runs no gesture-handler gestures (see `usePointerDrag`), so there
  // the same three steps go through the responder system, in the same
  // square's coordinates: every marker inside it is `pointerEvents="none"`,
  // so a press always lands on the square itself.
  const pointer = usePointerDrag(
    { onStart: beginDrag, onMove: updateDrag, onEnd: endDrag },
    !locked
  );

  const halfWedge = Math.PI * 0.194;

  const hasButtons = Boolean(onWanderingChange || onResetArrangement);

  // The buttons stand beside the map, not under it: a row under it cost its
  // own height over the stage, where height is what the view is shortest
  // of. The column is first and bottom-aligned, so the map keeps the
  // overlay's bottom-right corner and does not move when the buttons come
  // or go.
  return (
    <View
      className={className}
      style={{ flexDirection: 'row', alignItems: 'flex-end', gap: GAP }}
    >
      {hasButtons && (
        <View style={{ gap: GAP }}>
          {onWanderingChange && (
            <IconButton
              label={t.wander}
              color={color}
              pressed={wandering}
              onPress={() => onWanderingChange(!wandering)}
            >
              {stroke => (
                // A walking figure: head, torso, one arm out, legs striding.
                <G stroke={stroke}>
                  <Circle cx={13} cy={4} r={2.2} />
                  <Path d="M11.5 8.5 L9 12.5 L11 15 L9.5 20" />
                  <Path d="M11.5 8.5 L14.5 9.5 L17 12.5" />
                  <Path d="M11 15 L14 17 L15.5 20.5" />
                  <Path d="M9 12.5 L6.5 13" />
                </G>
              )}
            </IconButton>
          )}
          {onResetArrangement && (
            <IconButton
              label={t.reset}
              color={color}
              disabled={locked}
              onPress={onResetArrangement}
            >
              {stroke => (
                // A reset arrow: three-quarter circle with an arrowhead.
                <G stroke={stroke}>
                  <Path d="M18.5 12 A6.5 6.5 0 1 1 15 6.4" />
                  <Path d="M15 3.5 L15.2 7 L11.8 7.2" />
                </G>
              )}
            </IconButton>
          )}
        </View>
      )}
      {/* Takes the width the column leaves, so the square inside keeps the
          explicit width its onLayout measurement has always read. */}
      <View style={{ flex: 1 }}>
        <View
          accessibilityLabel={t.stage}
          onLayout={onLayout}
          style={{
            width: '100%',
            aspectRatio: 1,
            overflow: 'hidden',
            borderRadius: 12,
            backgroundColor: SURFACE,
            borderWidth: 1,
            borderColor: EDGE,
          }}
        >
          {canvasSize > 0 && (
            <MapGesture gesture={pan}>
              <View
                style={{ width: canvasSize, height: canvasSize }}
                {...(Platform.OS === 'windows' ? pointer : {})}
              >
                {tracks.map(track => {
                  const point = trackPositions[track.id];
                  if (!point) return null;
                  const live =
                    trackDrag.value?.id === track.id
                      ? trackDrag.value.point
                      : point;
                  const px = pixelFromPoint(geometry, live);
                  const glyphColor =
                    (soundingTrackIds?.has(track.id)
                      ? colors[track.id]?.lit
                      : colors[track.id]?.base) ?? color;
                  return (
                    <View
                      key={track.id}
                      accessibilityLabel={track.name}
                      pointerEvents="none"
                      style={{
                        position: 'absolute',
                        left: px.x - TRACK_TARGET / 2,
                        top: px.y - TRACK_TARGET / 2,
                        width: TRACK_TARGET,
                        height: TRACK_TARGET,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <InstrumentGlyph
                        track={track}
                        size={30}
                        color={glyphColor}
                      />
                    </View>
                  );
                })}

                {/* Field of view: a 70° wedge in front of the listener, turning
                    with it. SVG rotation is clockwise-positive in screen space,
                    the same sense as facingDeg (0 = up = +z). */}
                <View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    left: listenerPixels.x - WEDGE,
                    top: listenerPixels.y - WEDGE,
                  }}
                >
                  <Svg
                    width={WEDGE * 2}
                    height={WEDGE * 2}
                    viewBox={`${-WEDGE} ${-WEDGE} ${WEDGE * 2} ${WEDGE * 2}`}
                  >
                    <G rotation={rendered.facingDeg}>
                      <Path
                        d={`M0 0 L${(-WEDGE * Math.sin(halfWedge)).toFixed(1)} ${(-WEDGE * Math.cos(halfWedge)).toFixed(1)} A${WEDGE} ${WEDGE} 0 0 1 ${(WEDGE * Math.sin(halfWedge)).toFixed(1)} ${(-WEDGE * Math.cos(halfWedge)).toFixed(1)} Z`}
                        fill={color}
                        opacity={0.16}
                      />
                      <Line
                        x1={0}
                        y1={0}
                        x2={0}
                        y2={-WEDGE}
                        stroke={color}
                        strokeOpacity={0.35}
                        strokeWidth={1}
                        strokeDasharray="3 3"
                      />
                    </G>
                  </Svg>
                </View>

                {/* The listener seen from above: shoulders, the head on them,
                    a hint of the nose so the facing reads without the wedge. */}
                <View
                  accessibilityLabel={t.listener}
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    zIndex: 10,
                    left: listenerPixels.x - LISTENER_TARGET / 2,
                    top: listenerPixels.y - LISTENER_TARGET / 2,
                    width: LISTENER_TARGET,
                    height: LISTENER_TARGET,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Svg width={34} height={34} viewBox="-17 -17 34 34">
                    <G rotation={rendered.facingDeg}>
                      <Ellipse
                        cx={0}
                        cy={1}
                        rx={13}
                        ry={6.5}
                        fill={color}
                        stroke="rgba(255, 255, 255, 0.85)"
                        strokeWidth={0.75}
                      />
                      <Circle
                        cx={0}
                        cy={-1}
                        r={6}
                        fill={color}
                        stroke="rgba(255, 255, 255, 0.85)"
                        strokeWidth={0.75}
                      />
                      <Path
                        d="M-2.2 -6.2 L0 -9.2 L2.2 -6.2"
                        fill={color}
                        stroke="rgba(255, 255, 255, 0.85)"
                        strokeWidth={0.6}
                        strokeLinejoin="round"
                      />
                    </G>
                  </Svg>
                </View>

                {/* The turn handle: an arrow on the facing, a little ahead. */}
                <View
                  accessibilityLabel={t.turnHandle}
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    zIndex: 10,
                    left: handlePixels.x - HANDLE_TARGET / 2,
                    top: handlePixels.y - HANDLE_TARGET / 2,
                    width: HANDLE_TARGET,
                    height: HANDLE_TARGET,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Svg width={20} height={20} viewBox="-10 -10 20 20">
                    <G rotation={rendered.facingDeg}>
                      <Path
                        d="M0 -8 L7 6 L0 3 L-7 6 Z"
                        fill={color}
                        stroke="rgba(255, 255, 255, 0.85)"
                        strokeWidth={0.9}
                        strokeLinejoin="round"
                      />
                    </G>
                  </Svg>
                </View>
              </View>
            </MapGesture>
          )}
        </View>
      </View>
    </View>
  );
}
