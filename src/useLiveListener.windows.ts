/**
 * Windows has no Reanimated, so there is no live value to follow: its stage
 * drag (`useStageDrag.windows.ts`) previews on the JavaScript thread and
 * reaches the canvas as `listenerOverride`. Not reached while
 * `SpatialCanvas.windows.tsx` exists; it is what lets that file be deleted.
 */
import type { UnpluggedListener } from '@sudobility/music_types';
import type { LiveListener } from './SpatialCanvas.types';

export function useLiveListener(
  _liveListener: LiveListener | undefined,
  _apply: (listener: UnpluggedListener | null) => void
): void {}
