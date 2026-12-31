/**
 * A one-pointer drag through the responder system, for Windows.
 *
 * react-native-gesture-handler has no Windows implementation — its Windows
 * module accepts every gesture and runs none — so a `Gesture.Pan` never fires
 * there. React Native Windows does deliver mouse and touch to the responder
 * system; the stage surface and the map both drag through this.
 *
 * The responder events are read directly, not through `PanResponder`.
 * `PanResponder` skips a move whose touch timestamp it has already accounted
 * for, and React Native Windows stamps touches with the epoch in milliseconds
 * stored as a 32-bit float — about 1.8e12, where a float steps in some 131
 * seconds — so every move of a drag carries the timestamp of the first, and
 * `PanResponder` reported that first move and nothing after it: the map
 * moved a few pixels and the stage not at all.
 *
 * The position is in the coordinates of the view the handlers are spread on,
 * measured from where the press landed plus the distance moved — never from
 * each move's `locationX`/`locationY`, which are relative to whichever view is
 * under the pointer at that moment. The press's own location is that view's
 * only while the press lands on it rather than on a child, so a child drawn
 * over it must be `pointerEvents="none"`.
 */
import { useMemo, useRef } from 'react';
import type { GestureResponderEvent, ViewProps } from 'react-native';

export interface PointerDragHandlers {
  readonly onStart: (x: number, y: number) => void;
  readonly onMove: (x: number, y: number) => void;
  readonly onEnd: (x: number, y: number) => void;
}

export type PointerDragProps = Pick<
  ViewProps,
  | 'onStartShouldSetResponder'
  | 'onMoveShouldSetResponder'
  | 'onResponderTerminationRequest'
  | 'onResponderGrant'
  | 'onResponderMove'
  | 'onResponderRelease'
  | 'onResponderTerminate'
>;

/** `enabled` false claims nothing, so a locked drag never starts. */
export function usePointerDrag(
  handlers: PointerDragHandlers,
  enabled = true
): PointerDragProps {
  // Read inside the responder's callbacks, which outlive any one render.
  const latest = useRef({ handlers, enabled });
  latest.current = { handlers, enabled };
  /** Where the press landed, in the view and on the page. */
  const origin = useRef({ x: 0, y: 0, pageX: 0, pageY: 0 });

  return useMemo(() => {
    const at = (event: GestureResponderEvent) => ({
      x: origin.current.x + (event.nativeEvent.pageX - origin.current.pageX),
      y: origin.current.y + (event.nativeEvent.pageY - origin.current.pageY),
    });
    const end = (event: GestureResponderEvent) => {
      const { x, y } = at(event);
      latest.current.handlers.onEnd(x, y);
    };
    return {
      onStartShouldSetResponder: () => latest.current.enabled,
      onMoveShouldSetResponder: () => latest.current.enabled,
      onResponderTerminationRequest: () => false,
      onResponderGrant: event => {
        const { locationX, locationY, pageX, pageY } = event.nativeEvent;
        origin.current = { x: locationX, y: locationY, pageX, pageY };
        latest.current.handlers.onStart(locationX, locationY);
      },
      onResponderMove: event => {
        const { x, y } = at(event);
        latest.current.handlers.onMove(x, y);
      },
      onResponderRelease: end,
      onResponderTerminate: end,
    };
  }, []);
}
