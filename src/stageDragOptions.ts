/**
 * `useStageDrag`'s one interface, shared by its platform files (web, React
 * Native, Windows). No React and no native import, so it can be tested in
 * Node.
 */

import type { UnpluggedListener } from '@sudobility/music_types';

/**
 * What `useStageDrag` returns on every platform. The rest of the object is
 * the platform's own wiring, which its `SpatialView` spreads or attaches:
 * pointer handlers on web, a gesture-handler gesture with a live shared
 * value and the mouse-drag entry points on React Native.
 */
export interface StageDrag {
  /**
   * The listener a drag in progress has turned to, before it is committed;
   * null between drags. React Native only: the web drag commits every move
   * through `onMove`, so there is nothing ahead of the store to show.
   */
  readonly preview?: UnpluggedListener | null;
  /** The platform's wiring, by whatever names its `SpatialView` reads. */
  readonly [binding: string]: unknown;
}

export type UseStageDrag = (
  listener: UnpluggedListener,
  onMove: (next: UnpluggedListener) => void,
  options?: StageDragOptions | (() => void)
) => StageDrag;

/** What `useStageDrag` takes after the listener and its commit. */
export interface StageDragOptions {
  /** False turns the drag off. Default true. */
  readonly enabled?: boolean;
  /** Called once when a drag begins. */
  readonly onStart?: () => void;
}

/**
 * Reads that argument in either form: the options object, or a bare
 * `onStart` callback in the same position — `useStageDrag(listener, onMove,
 * onStart)` — as the web hook first took it.
 */
export function resolveStageDragOptions(
  options: StageDragOptions | (() => void) | undefined
): {
  readonly enabled: boolean;
  readonly onStart: (() => void) | undefined;
} {
  if (typeof options === 'function') {
    return { enabled: true, onStart: options };
  }
  return { enabled: options?.enabled ?? true, onStart: options?.onStart };
}
