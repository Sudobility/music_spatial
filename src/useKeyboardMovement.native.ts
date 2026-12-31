/**
 * Arrow-key movement on React Native: one discrete navigation step per
 * arrow-key event. There is no `window` to listen on, so this returns the
 * key props to spread on a focusable view (react-native-macos and -windows
 * supply them; iOS and Android have no keys to deliver). Dragging has its
 * own pointer gesture; keyboard input never drives a frame loop.
 */
import { useMemo, useRef } from 'react';
import type { UnpluggedListener } from '@sudobility/music_types';
import {
  KEY_TO_AXIS,
  listenerForArrowKey,
  type KeyMovementProps,
  type UseKeyboardMovementOptions,
} from './keyMovement';

const KEYS = Object.keys(KEY_TO_AXIS).map(key => ({ key }));
const NO_PROPS: KeyMovementProps = Object.freeze({});

type KeyEvent = { nativeEvent: { key: string } };

export function useKeyboardMovement(
  listener: UnpluggedListener,
  onMove: (next: UnpluggedListener) => void,
  options?: UseKeyboardMovementOptions
): KeyMovementProps {
  const enabled = options?.enabled ?? true;
  const listenerRef = useRef(listener);
  listenerRef.current = listener;
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  return useMemo(() => {
    if (!enabled) return NO_PROPS;
    return {
      focusable: true,
      enableFocusRing: false,
      keyDownEvents: KEYS,
      onKeyDown: (event: KeyEvent) => {
        const next = listenerForArrowKey(
          listenerRef.current,
          event.nativeEvent.key
        );
        if (next === listenerRef.current) return;
        listenerRef.current = next;
        onMoveRef.current(next);
      },
    };
  }, [enabled]);
}
