/** Arrow-key movement on web: a `keydown` listener on `window`. */
import { useEffect, useRef } from 'react';
import type { UnpluggedListener } from '@sudobility/music_types';
import {
  listenerForArrowKey,
  type KeyMovementProps,
  type UseKeyboardMovementOptions,
} from './keyMovement';

/** Nothing to spread on web: the listener is the window's. */
const NO_PROPS: KeyMovementProps = Object.freeze({});

export function useKeyboardMovement(
  listener: UnpluggedListener,
  onMove: (next: UnpluggedListener) => void,
  options?: UseKeyboardMovementOptions
): KeyMovementProps {
  const listenerRef = useRef(listener);
  listenerRef.current = listener;
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  useEffect(() => {
    if (options?.enabled === false) return;
    function onKeyDown(event: KeyboardEvent) {
      const next = listenerForArrowKey(listenerRef.current, event.key);
      if (next === listenerRef.current) return;
      event.preventDefault();
      listenerRef.current = next;
      onMoveRef.current(next);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [options?.enabled]);

  return NO_PROPS;
}
