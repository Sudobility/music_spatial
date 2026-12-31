/**
 * Stage dragging on Windows: a transparent view over the stage that reports
 * a drag's horizontal position through the responder system
 * (`usePointerDrag`), since gesture-handler runs no gestures there. The
 * positions go to the same `mouseDragStart`/`Move`/`End` the macOS surface
 * calls.
 */
import { View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { usePointerDrag } from './usePointerDrag';

export interface StagePointerSurfaceProps {
  readonly onDragStart: (x: number) => void;
  readonly onDragMove: (x: number) => void;
  readonly onDragEnd: (x: number) => void;
  readonly style?: StyleProp<ViewStyle>;
}

export function StagePointerSurface({
  onDragStart,
  onDragMove,
  onDragEnd,
  style,
}: StagePointerSurfaceProps) {
  const handlers = usePointerDrag({
    onStart: x => onDragStart(x),
    onMove: x => onDragMove(x),
    onEnd: x => onDragEnd(x),
  });
  return <View style={style} {...handlers} />;
}
