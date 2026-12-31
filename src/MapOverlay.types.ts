/** `MapOverlay`'s props: one interface for web and React Native. */
import type { TrackColor } from '@sudobility/music_spatial_core';
import type {
  Track,
  UnpluggedListener,
  UnpluggedPoint,
} from '@sudobility/music_types';

export interface MapOverlayLabels {
  readonly stage?: string;
  readonly listener?: string;
  readonly turnHandle?: string;
  readonly reset?: string;
  readonly wander?: string;
}

export type MapTrack = Pick<
  Track,
  'id' | 'name' | 'instrumentName' | 'clef' | 'midiProgram'
>;

/** The listener or the instrument a map drag has moved so far. */
export type MapDragPreview =
  | { readonly kind: 'listener'; readonly listener: UnpluggedListener }
  | {
      readonly kind: 'track';
      readonly id: string;
      readonly point: UnpluggedPoint;
    };

export interface MapOverlayProps {
  readonly tracks: readonly MapTrack[];
  /** Per-track colours, keyed by id — `trackColors()` from core. */
  readonly colors: Readonly<Record<string, TrackColor>>;
  readonly listener: UnpluggedListener;
  readonly trackPositions: Readonly<Record<string, UnpluggedPoint>>;
  /** Tracks sounding right now — drawn in full colour; the rest in their grey tint. */
  readonly soundingTrackIds?: ReadonlySet<string>;
  readonly locked?: boolean;
  readonly onMoveListener: (patch: Partial<UnpluggedListener>) => void;
  readonly onMoveTrack: (trackId: string, point: UnpluggedPoint) => void;
  readonly onResetArrangement?: () => void;
  /** Random walking, when the host offers it. */
  readonly wandering?: boolean;
  readonly onWanderingChange?: (wandering: boolean) => void;
  readonly labels?: MapOverlayLabels;
  /**
   * The host's text colour: the listener, the buttons and their icons draw
   * in it. Web inherits the page's (`currentColor`) when it is left out;
   * React Native, which cannot inherit, defaults to a light grey that reads
   * on the dark stage.
   */
  readonly color?: string;
  /**
   * React Native: what a drag in progress has moved, on every move, and null
   * when it ends. There the store hears of a drag only when it ends, so this
   * is how a host shows the drag elsewhere — the 3D stage — while it
   * happens. Never called on web, where a drag commits to the host as it
   * moves and the host already has it.
   */
  readonly onDragPreview?: (preview: MapDragPreview | null) => void;
  readonly className?: string;
}
