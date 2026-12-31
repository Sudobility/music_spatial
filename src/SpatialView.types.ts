/** `SpatialView`'s props: one interface for web and React Native. */
import type {
  Score,
  UnpluggedListener,
  UnpluggedPoint,
} from '@sudobility/music_types';
import type { MapOverlayLabels } from './MapOverlay.types';

export interface SpatialViewProps {
  readonly score: Score;
  /** Track ids with an active note right now. Recomputed by the caller each
   *  tick/render from the player — this package never reads audio state. */
  readonly soundingTrackIds: ReadonlySet<string>;
  /** Disables drag-to-rearrange on the map overlay. Walking is never locked
   *  by this — it's a read of the score, not an edit to it. */
  readonly locked?: boolean;
  /** Map overlay visibility. Default true. */
  readonly showMap?: boolean;
  readonly onMoveListener: (patch: Partial<UnpluggedListener>) => void;
  readonly onMoveTrack: (trackId: string, point: UnpluggedPoint) => void;
  readonly onResetArrangement?: () => void;
  readonly mapLabels?: MapOverlayLabels;
  /** Stage background colour for the 3D view. Default: the shared dark blue-grey. */
  readonly stageBackground?: string;
  /**
   * The host's text colour, for the map overlay's listener and buttons. Web
   * inherits the page's when it is left out; React Native cannot, and
   * defaults to a light grey.
   */
  readonly color?: string;
  /**
   * Called when the instrument the listener is facing changes — the
   * nearest one within the field of view, with hysteresis so standing
   * between two does not flicker (see core's `facingTrackId`). A host
   * follows it with its active track. Called with null only when the
   * listener turns away from everything.
   */
  readonly onFacingTrackChange?: (trackId: string | null) => void;
  readonly className?: string;
}
