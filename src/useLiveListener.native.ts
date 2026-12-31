/**
 * Follows a stage drag written from the UI thread (iOS, Android, macOS):
 * `WebGPURenderer.render()` runs on the JS thread, so the shared value
 * reaches the camera through `useAnimatedReaction` → `runOnJS`, without a
 * React render per move. Null means the drag ended; `apply` then falls back
 * to the listener from the props. `useLiveListener.windows.ts` is the
 * Windows one, which has no Reanimated.
 */
import {
  runOnJS,
  useAnimatedReaction,
  useSharedValue,
} from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import type { UnpluggedListener } from '@sudobility/music_types';
import type { LiveListener } from './SpatialCanvas.types';

export function useLiveListener(
  liveListener: LiveListener | undefined,
  apply: (listener: UnpluggedListener | null) => void
): void {
  const noLive = useSharedValue<UnpluggedListener | null>(null);
  const live =
    (liveListener as SharedValue<UnpluggedListener | null> | undefined) ??
    noLive;
  useAnimatedReaction(
    () => live.value,
    current => {
      runOnJS(apply)(current);
    }
  );
}
