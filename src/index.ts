/**
 * @sudobility/music_spatial — the Spatial view on web and React Native: a
 * first-person wireframe stage built from `music_spatial_core`'s scene and
 * drawn through `@sudobility/ui/threed` (WebGL on web, WebGPU on iOS,
 * Android and macOS; Direct3D `LineScene` on Windows for now), with the
 * arrangement map overlay, stage dragging, arrow keys and Wander.
 *
 * One interface: every name here exists on both platforms with the same
 * props. Where the implementation differs it is a platform file
 * (`Name.tsx` web, `Name.native.tsx` React Native, `Name.windows.tsx`
 * Windows) behind one `Name.types.ts`; bundlers pick the file, so this entry
 * is the same for all of them.
 */
import { useKeyboardMovement as platformKeyboardMovement } from './useKeyboardMovement';
import { useStageDrag as platformStageDrag } from './useStageDrag';
import type { UseKeyboardMovement } from './keyMovement';
import type { UseStageDrag } from './stageDragOptions';

export { SpatialView } from './SpatialView';
export type { SpatialViewProps } from './SpatialView.types';
export { SpatialCanvas } from './SpatialCanvas';
export type { LiveListener, SpatialCanvasProps } from './SpatialCanvas.types';
export { MapOverlay } from './MapOverlay';
export type {
  MapDragPreview,
  MapOverlayLabels,
  MapOverlayProps,
} from './MapOverlay.types';
export { InstrumentGlyph } from './InstrumentGlyph';
export type { InstrumentGlyphProps } from './InstrumentGlyph.types';

/**
 * Turns the view by dragging the stage. Typed by the shared interface, not
 * by the platform file it comes from: see `StageDrag`.
 */
export const useStageDrag: UseStageDrag = platformStageDrag;
export type { StageDrag, StageDragOptions } from './stageDragOptions';

/** Arrow keys: Left/Right turn 15°, Up/Down step 0.5 m. See `KeyMovementProps`. */
export const useKeyboardMovement: UseKeyboardMovement =
  platformKeyboardMovement;
/** `useKeyboardMovement` under the name the React Native package had for it. */
export const useKeyMovement: UseKeyboardMovement = useKeyboardMovement;
export { listenerForArrowKey } from './keyMovement';
export type {
  KeyMovementProps,
  UseKeyboardMovementOptions,
} from './keyMovement';

export { useWander } from './useWander';
