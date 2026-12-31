/** `SpatialCanvas`'s props: one interface for web and React Native. */
import type { Score, UnpluggedListener } from '@sudobility/music_types';

/**
 * A listener written outside React while a drag is in flight: on React
 * Native, the Reanimated shared value `useStageDrag` writes from the UI
 * thread (a `SharedValue<UnpluggedListener | null>` fits). Declared by shape
 * so that this file needs no native import.
 */
export interface LiveListener {
  value: UnpluggedListener | null;
}

export interface SpatialCanvasProps {
  readonly score: Pick<Score, 'tracks' | 'unplugged'>;
  readonly soundingTrackIds: ReadonlySet<string>;
  /** The listener actually shown — a wander's or a map drag's preview —
   *  ahead of the one stored in the score. */
  readonly listenerOverride?: UnpluggedListener;
  /**
   * A stage drag in progress, ahead of everything else while it is not
   * null. Read on iOS, Android and macOS. The web and Windows drags have no
   * such value (they arrive as `listenerOverride`), and ignore this.
   */
  readonly liveListener?: LiveListener;
  /** Stage background colour. Default: the shared dark blue-grey. */
  readonly background?: string;
  /** Reports the drawn size — the stage drag measures against it. */
  readonly onResize?: (size: {
    readonly width: number;
    readonly height: number;
  }) => void;
  readonly className?: string;
}
