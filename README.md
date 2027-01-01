# @sudobility/music_spatial

First-person 3D "Spatial" stage view for Moosiac scores, on **web and React
Native** from one package. It renders one wireframe instrument model per track
on a stage, lit up while the track is sounding, with a 2D top-down map overlay
for rearranging the players and the listener. The listener walks the stage:
drag the canvas to turn, arrow keys to turn and step, or let it wander on its
own.

The 3D surface is [`@sudobility/ui/threed`](https://github.com/Sudobility/ui)'s
`Scene3D` drawing a three.js scene: WebGL on web, WebGPU
(`react-native-webgpu`) on iOS, Android and macOS. Windows draws the same
stage with `@sudobility/windows_canvas_rn`'s Direct3D `LineScene` for now.

It is a thin rendering/input layer over its own **core** (`src/core`,
exported as `@sudobility/music_spatial/core`), which holds all the
platform-agnostic logic (scene composition, geometry, movement, map math) and
imports neither React Native, the DOM nor a renderer. The core was the
separate package `@sudobility/music_spatial_core`, which this one replaces, as
it replaces `@sudobility/music_spatial_rn`.

## What it does

- **3D stage (`SpatialCanvas`)** — one `LineSegments` per track (one draw call
  each) plus a floor grid, a half-circle stage ring and fog. A frame is only
  drawn when something actually changed (a listener move, a lit-set change, a
  dragged instrument).
- **Map overlay (`MapOverlay`)** — a standalone, store-free 2D arrangement
  view. Drag instruments and the listener, turn the listener with its handle,
  reset the arrangement, toggle wander.
- **Movement** — `useStageDrag` (dragging turns the view horizontally),
  `useKeyboardMovement` (arrow keys: Left/Right turn 15°, Up/Down step 0.5 m),
  and `useWander` (automatic random walk).

## Public API

The top-level export is `SpatialView`, which composes the canvas, overlay and
input hooks:

```tsx
import { SpatialView } from '@sudobility/music_spatial';

<SpatialView
  score={score}
  soundingTrackIds={soundingTrackIds}        // ReadonlySet<string>, recomputed each tick
  locked={false}                             // disables drag-to-rearrange only
  showMap={true}
  onMoveListener={patch => setListener(patch)}
  onMoveTrack={(trackId, point) => setTrackPosition(trackId, point)}
  onResetArrangement={() => reset()}
  onFacingTrackChange={id => setActiveTrack(id)}
  mapLabels={{ wander: 'Wander' /* … */ }}
  stageBackground="#12161d"
  color="#e6e9ee"                            // the map's ink; web inherits the page's when left out
  className="spatial-view"                   // React Native: through NativeWind
/>
```

Key contract: this package **reads the score and reports intents** — it never
dispatches commands or reads audio state. The host supplies `soundingTrackIds`
every render and wires `onMoveListener` / `onMoveTrack` / `onResetArrangement`
to its own command layer.

Also exported for direct use, on both platforms: `SpatialCanvas`,
`MapOverlay`, `InstrumentGlyph`, `useStageDrag`, `useKeyboardMovement`
(`useKeyMovement` is the same hook), `listenerForArrowKey`, `useWander`, and
their prop/option types. See `src/index.ts`.

### The core: `@sudobility/music_spatial/core`

```ts
import { buildScene, stepListener, trackColors } from '@sudobility/music_spatial/core';
```

Everything `@sudobility/music_spatial_core` exported, under the same names
with the same types: `buildScene` / `buildInstruments` / `cameraFor`,
`buildInstrumentGeometry`, `projectScene` / `projectWorld`, `stepListener`,
`stepWander` / `pickWanderTarget`, `facingTrackId`, `pixelFromPoint` /
`pointFromPixel`, `listenerForStageDrag`, `trackColors`, `STAGE_PALETTE`,
`performerForTrack`, `useThrottledCommit`, and their types. See
`src/core/index.ts`. It needs only `@sudobility/music_types`, `react` and
`three`, so it loads in Node (tests, a server) as well as in a browser or
under Metro. The root entry does not re-export it: import the core from
`/core`.

Coming from `@sudobility/music_spatial_core`: change the import to
`@sudobility/music_spatial/core` and drop the old dependency.

### One interface, two implementations

The names and props are the same on web and React Native. What each platform
does with them follows its own conventions:

| | Web | React Native |
| --- | --- | --- |
| Stage drag | commits the heading on every move | previews locally, commits on release |
| Wander | commits every step | local preview, commits nothing |
| Map drag | commits as it moves | `onDragPreview` while dragging, commits on release |
| Arrow keys | `window` listener | the focused root view (macOS, Windows) |
| `className` | DOM class | NativeWind |
| `color` | optional; inherits `currentColor` | defaults to a light grey |

Coming from `@sudobility/music_spatial_rn`: `style` on `SpatialView` and
`SpatialCanvas` is now `className`; `SpatialCanvas`'s
`onSize(width, height)` is `onResize({ width, height })`; `InstrumentGlyph`'s
`color` is optional; `useWander`'s `onStop` is optional.

## Install

Packages under `@sudobility` are published to **GitHub Packages**, not the
public npm registry. `.npmrc` already points the scope there; installing
requires a GitHub token with `read:packages` exported as `GH_PACKAGES_READ_TOKEN`
(or otherwise configured for `npm.pkg.github.com`).

```bash
bun install
```

### Peer dependencies

Consumers must provide these (ranges from `package.json`):

| Peer | Range | Needed on |
| --- | --- | --- |
| `react` | `>=18` (dev/tested on 19) | both |
| `three` | `>=0.170` | both |
| `@sudobility/ui` | `>=0.0.8` (`/threed`) | both |
| `@sudobility/music_types`, `@sudobility/types` | see `package.json` | both |
| `react-dom` | `>=18` | web |
| `react-native`, `react-native-gesture-handler`, `react-native-reanimated`, `react-native-worklets`, `react-native-svg`, `react-native-webgpu` | see `package.json` | React Native |
| `@sudobility/windows_canvas_rn` | `^0.2.16` | Windows |

The platform peers are optional, so a web app installs no React Native
package. A React Native app lists the native ones as its own dependencies
(autolinking), resolves `three` and `three/webgpu` to one build in Metro, and
on macOS supplies the native `SpatialMouseDragView` for mouse dragging.

## Build, test, run

[Bun](https://bun.sh) is the package manager and script runner. There is no app
to "run" — this is a library consumed by a host app; verify changes via tests.

```bash
bun run build          # tsc -p tsconfig.esm.json, then scripts/fix-esm-imports.mjs
bun run test:unit      # vitest run (web, native and windows projects, jsdom)
bun run test:watch     # vitest in watch mode
bun run typecheck      # tsc --noEmit for the web, core, native, windows and test programs
bun run lint           # eslint src tests
bun run format         # prettier --write src
bun run format:check   # prettier --check src
bun run verify         # format:check + typecheck + lint + test:unit + build
bun run clean          # rimraf dist
bun run generate:voices     # src/core/voice-models.generated.ts from assets/*.glb
bun run export:instruments  # assets/instruments/*.glb from the music_types models
```

`bun run verify` is the full gate and runs as `prepublishOnly`.

### The ESM import fixer

`build` compiles with `tsc` under `moduleResolution: "bundler"`, which emits
extensionless relative imports (`from './foo'`). Node's native ESM loader
rejects those, so `scripts/fix-esm-imports.mjs` rewrites every relative
specifier in `dist` to a fully-qualified path (`./foo` → `./foo/index.js` or
`./foo.js`). It is idempotent and never fails the build on an unresolved
specifier.

## Testing

Vitest, three projects in `jsdom`: **web** (what a web bundler resolves),
**native** (`X.native.ts(x)` first, as Metro on iOS/Android/macOS) and
**windows** (`X.windows.ts(x)` first). The native projects run against
stand-ins for the native modules (`tests/stubs`). Tests cover the stage scene
(one `LineSegments` per instrument, lit colours), the input hooks, each
platform's `SpatialView` mounted whole, and that all three export the same
names. Nothing is drawn: jsdom has no WebGL, and there is no device here. The
heavy scene/geometry/math logic is tested in `src/core/*.test.ts` (web
project), and `tests/core.test.ts` holds the core to its export list and to
importing nothing but its own files, `music_types`, `react` and `three`.

## Layout

```
src/
  index.ts                    # public exports, the same on every platform
  core/                       # the engine (`./core`): scene, geometry, project,
                              # movement, wander, facing, map-math, stage-drag,
                              # colors, voice-models, use-throttled-commit
  *.types.ts                  # the one props interface of each component
  SpatialView(.native).tsx    # top-level composition (canvas + overlay + input)
  SpatialCanvas(.native).tsx  # the stage on Scene3D
  SpatialCanvas.windows.tsx   # the stage on LineScene (Windows, for now)
  stage.ts, useStage.ts       # the three.js scene and what keeps it current
  MapOverlay(.native).tsx     # 2D top-down arrangement overlay
  InstrumentGlyph(.native).tsx
  useSpatialScene.ts          # memo boundaries over core
  keyMovement.ts, useKeyboardMovement(.native).ts
  stageDragOptions.ts, useStageDrag(.native|.windows).ts
  useLiveListener.(native|windows).ts, usePointerDrag.native.ts,
  StagePointerSurface.native.tsx   # React Native only
  useWander.ts
  *.test.ts
tests/                        # parity, per-platform mounts, native stubs
docs/SPEC.md                  # original design spec (historical)
docs/CORE-SPEC.md             # the core's original design spec (historical)
assets/                       # singer meshes and the instrument GLBs (not published)
scripts/fix-esm-imports.mjs
scripts/generate-voice-models.ts, export-instrument-models.ts, glb-*.ts,
silhouette-icon.ts            # codegen for the core (run with bun)
```

## License

BUSL-1.1.
