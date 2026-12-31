/**
 * The package's public names: the same list on web, React Native and
 * Windows. Types are not here (they are erased); `bun run typecheck` holds
 * each platform's files to the one set of `*.types.ts`.
 */
export const PUBLIC_NAMES = [
  'InstrumentGlyph',
  'MapOverlay',
  'SpatialCanvas',
  'SpatialView',
  'listenerForArrowKey',
  'useKeyMovement',
  'useKeyboardMovement',
  'useStageDrag',
  'useWander',
] as const;
