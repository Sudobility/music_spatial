# CLAUDE.md

## What this is

`@sudobility/music_spatial` — one React library for **web and React Native**:
a first-person 3D "Spatial" stage view of a Moosiac score (one wireframe
instrument per track, lit while sounding), with a 2D map overlay for
rearranging players/listener, stage dragging, arrow-key movement and Wander.
Published to **GitHub Packages** (not public npm). Consumed by a host app;
there is no runnable app here.

It is the merge of the web `music_spatial` (0.0.48) and
`@sudobility/music_spatial_rn` (0.0.52), which it replaces. Both platforms
export the same names with the same props. Since 0.2.0 it also holds what was
`@sudobility/music_spatial_core` (0.0.41) as `src/core`, exported as
`@sudobility/music_spatial/core`.

## Stack

- TypeScript, React 19. The 3D surface is `@sudobility/ui/threed`'s `Scene3D`
  (three.js: `WebGLRenderer` on web, `WebGPURenderer` on `react-native-webgpu`
  on iOS/Android/macOS). **Windows draws with `LineScene`
  (`@sudobility/windows_canvas_rn`, Direct3D 11) for now** — see below.
- React Native input: `react-native-gesture-handler` + `react-native-reanimated`
  + `react-native-worklets` (UI thread), `react-native-svg` for the map —
  except Windows (see gotchas). Web: pointer events and DOM SVG.
- **Bun** is the package manager and script runner.
- Build: `tsc` (ESM only, web files only) + a post-build import-rewrite
  script. React Native is shipped `src/` (`"react-native": "./src/index.ts"`).
- Tests: Vitest, three projects (web, native, windows), all in `jsdom`.
- All the real logic (scene composition, geometry, movement, map math) lives in
  `src/core` (the `./core` export); the rest of the package is a thin
  rendering + raw-input layer over it.

## Commands (verified against package.json)

```bash
bun install            # needs GH_PACKAGES_READ_TOKEN (read:packages) for @sudobility scope
bun run build          # tsc -p tsconfig.esm.json && node scripts/fix-esm-imports.mjs
bun run test:unit      # vitest run (three projects)
bun run typecheck      # tsc ×5: web, core (no DOM lib), native, windows, tests
bun run lint           # eslint src tests
bun run format:check   # prettier --check src tests
bun run verify         # format:check + typecheck + lint + test:unit + build (full gate; also prepublishOnly)
```

Until `@sudobility/ui` ≥ 0.0.8 (the first with `Scene3D`) is published, install
it from its working tree after every `bun install`:
`../ui/scripts/dev-sync.sh ../ui .` (build `ui` first). The devDependency
range is `>=0.0.7` only so that `bun install` resolves meanwhile; raise it to
`>=0.0.8` once that is published.

## The core: `src/core`, exported as `./core`

The platform-agnostic engine, moved here from `music_spatial_core` with its
file names and tests: `geometry` (model → merged `three` BufferGeometry),
`scene` (Score + arrangement → instruments + camera), `project` (scene → 2D
line segments), `movement`/`wander`/`facing` (listener behaviour),
`map-math`/`stage-drag` (input geometry), `use-throttled-commit` (drag hook),
`colors`, `voice-models`. Tests sit beside each module as `*.test.ts`.

- **Exports.** `./core` is `types` → `dist/core/index.d.ts`, `react-native` →
  `src/core/index.ts`, `import`/`default` → `dist/core/index.js`, the same
  shape as the root. Its names are listed in `tests/core-names.ts`;
  `tests/core.test.ts` fails on any other. **The root entry does not
  re-export the core** (`tests/parity.test.ts` pins the root's nine names);
  consumers import it from `@sudobility/music_spatial/core`.
- **The core imports only its own files, `@sudobility/music_types`, `react`
  and `three`.** Never `react-dom`, `react-native`, `@sudobility/ui`,
  `three/webgpu`, a DOM global, or a file outside `src/core` (`../`). It has
  to load in Node — the apps' tests and any server-side user import it.
  `tests/core.test.ts` reads the files and asserts this;
  `tsconfig.core.json` type-checks `src/core` with no DOM lib.
- **The rest of the package imports the core relatively** (`./core`), never
  by package name.
- **Handedness / x-mirror.** The arrangement frame (music_types, map, audio
  pan) is left-handed: +z ahead, **+x = listener's right**. three.js is
  right-handed. `core/scene.ts` is the ONE place the two meet and it
  **mirrors x** (positions, geometry, sign of every y/z rotation). Upstream
  stays arrangement-space; don't re-mirror elsewhere.
- **`core/project.ts` must agree with `core/scene.ts` to the last sign.** It
  composes the same transforms using three's own `Matrix4`/`Euler` so the 2D
  projection can't diverge from the GL view. Don't hand-roll rotation
  matrices (same reasoning in `geometry.ts` for not baking poses into
  vertices).
- **`src/core/voice-models.generated.ts` is generated** from `assets/*.glb` —
  regenerate with `bun run generate:voices`, never hand-edit.
  `bun run export:instruments` writes `assets/instruments/*.glb` from the
  music_types models; `core/instrument-models.test.ts` reads them back
  through `scripts/glb-lines.ts`. `assets/` and `scripts/` are not published.
- **`core/stage-drag.ts` uses `'worklet'` directives** so React Native can run
  drag math on the UI thread. Keep those functions worklet-safe.
- `movement`/`wander`/`facing` are pure and frame-rate-independent (take
  `deltaSeconds`, injectable `rng`). Core tests pin the encoding — exact
  expected transforms/segments; don't loosen assertions to pass.
- **The core's tests are type-checked with every other test**
  (`tsconfig.test.json`, the last program of `bun run typecheck`). That
  program alone has Node's types (`"types": ["node"]`, `@types/node` a
  devDependency): `instrument-models.test.ts` reads the models through
  `node:fs` and `scripts/glb-lines.ts`. Nothing shipped may name a Node
  global, so no other program lists them.

## Platform files — one interface

A thing whose implementation differs per platform is a **pair behind one
types file**; bundlers pick the file, `src/index.ts` is the same for all:

| Interface | Web | React Native | Windows only |
| --- | --- | --- | --- |
| `SpatialView.types.ts` | `SpatialView.tsx` (div, pointer handlers) | `SpatialView.native.tsx` (View, gesture detector, macOS/Windows drag surfaces, focus for keys) | |
| `SpatialCanvas.types.ts` | `SpatialCanvas.tsx` | `SpatialCanvas.native.tsx` | `SpatialCanvas.windows.tsx` (`LineScene`) |
| `MapOverlay.types.ts` | `MapOverlay.tsx` (DOM SVG, pointer capture, keyboard nudge) | `MapOverlay.native.tsx` (react-native-svg, one `Gesture.Pan`; responder drag on Windows) | |
| `InstrumentGlyph.types.ts` | `InstrumentGlyph.tsx` | `InstrumentGlyph.native.tsx` | |
| `stageDragOptions.ts` (`UseStageDrag`, `StageDrag`) | `useStageDrag.ts` (commits every move) | `useStageDrag.native.ts` (worklet preview, commit on release) | `useStageDrag.windows.ts` (JS-thread preview) |
| `keyMovement.ts` (`UseKeyboardMovement`) | `useKeyboardMovement.ts` (`window` keydown) | `useKeyboardMovement.native.ts` (key props for a focusable view) | |
| (internal) | | `useLiveListener.native.ts` (Reanimated reaction) | `useLiveListener.windows.ts` (no-op) |
| (internal, RN only) | | `usePointerDrag.native.ts`, `StagePointerSurface.native.tsx` | |

Shared by every platform: `stage.ts` (the three.js scene: grid, ring, fog,
one `LineSegments` per track), `useStage.ts` (keeps it current, asks the
surface for a frame per change), `useSpatialScene.ts` (memo boundaries),
`useWander.ts`, `keyMovement.ts`, `stageDragOptions.ts`.

Rules:

- **Resolution.** Web bundlers and `tsc` read `X.tsx`; Metro reads
  `X.native.tsx` (and `X.windows.tsx` first on Windows) from `src/`. Always
  import `./X`, never `./X.native`. `tsconfig.native.json` and
  `tsconfig.windows.json` type-check those two programs with `moduleSuffixes`;
  the web build excludes every `*.native.*` and `*.windows.*` file.
- **Props live in `*.types.ts` only.** A platform file never declares its own
  props. A prop one platform has no use for stays in the interface and is
  documented there as ignored (`liveListener`, `onDragPreview`, `className` on
  the native glyph).
- **Public hooks are re-typed in `index.ts`** to the shared signature
  (`UseStageDrag`, `UseKeyboardMovement`), so the published `.d.ts` (built
  from the web program) is true on React Native too. Internal code imports the
  platform file directly and sees its full return type.
- **Never import a native module from a shared or web file**, and never a
  DOM-only API from a shared or native one.
- A new public name goes in `src/index.ts` **and** `tests/public-names.ts`;
  `tests/parity.test.ts` runs in all three projects and fails when a platform
  exports anything else.
- **A platform-only feature stays that platform's**: it lives in that
  platform's file, and the other platform keeps what it has. Nothing is
  removed from one platform because the other lacks it.

## Windows: on `LineScene` for now

`@sudobility/ui/threed` reaches Windows through `@sudobility/threejs_windows`
(WebGPU on Direct3D 12), **whose native code has never been compiled or
run**. So the Windows stage stays on what works today:
`SpatialCanvas.windows.tsx`, the Direct3D 11 `LineScene` of
`@sudobility/windows_canvas_rn`, taking the same props.

**Switching Windows to the shared `Scene3D` path is deleting
`src/SpatialCanvas.windows.tsx`.** Metro then resolves `./SpatialCanvas` to
`SpatialCanvas.native.tsx` on Windows, which imports no Reanimated
(`useLiveListener.windows.ts` is already there for that). After deleting it:
drop `@sudobility/windows_canvas_rn` from the peers if `MapOverlay` no longer
needs it (it does not import it today), change the Windows expectations in
`tests/native.test.ts`, and remove the `windows-canvas` stub. Keep
`useStageDrag.windows.ts`: that one is about Reanimated, not the renderer.

## Behaviour that differs by platform, on purpose

Each platform does what it did before the merge:

- **Stage drag.** Web commits the heading through `onMoveListener` on every
  move (no preview). React Native previews locally (UI thread, `liveListener`)
  and commits once on release; Windows previews on the JS thread.
- **Wander.** Web commits every step through `onMoveListener`. React Native
  shows the walk as a local preview and commits nothing.
- **Map drag.** Web commits as it moves (throttled). React Native reports
  `onDragPreview` and commits on release.
- **Map size.** 220 wide on web, 200 on React Native; touch targets 36/34 vs 44.
- **Keys.** Web listens on `window`; the map also nudges with arrows when
  focused. React Native takes keys on the focused root view (macOS, Windows).
- **macOS mouse drag** needs the host app's native `SpatialMouseDragView`
  (`requireNativeComponent`); it is the app's, not this package's.
- **Tone mapping.** The web stage keeps `@react-three/fiber`'s default ACES
  filmic tone mapping (`SpatialCanvas.tsx`, `onReady`); React Native draws
  the palette's colours untouched, as before. Delete that `onReady` to make
  web match.

## Key conventions / contracts

- **No audio, no command layer, no store.** The package reads the `score` and
  reports intents via `onMoveListener` / `onMoveTrack` / `onResetArrangement`;
  the host wires those to its own commands. The host supplies `soundingTrackIds`
  (a `ReadonlySet<string>`) every render — this package never reads player state.
- `locked` disables drag-to-rearrange only; walking is never locked (it's a read
  of the score, not an edit).
- **Draw on change only.** `Scene3D` runs `frameloop="demand"`; `useStage`
  mutates the scene and calls `invalidate()`. Anything that should animate
  must arrive as a new prop (listener, lit set, dragged instrument). The old
  `always` loop starved the app's keyboard ticker.
- Keep the memo split of `useSpatialScene.ts`: a walking frame must not
  rebuild instrument geometry.
- `stage.ts` imports `three`, never `three/webgpu`.
- Formatting is Prettier's job (single quotes, `arrowParens: avoid`, 80 cols);
  ESLint's `prettier/prettier` enforces it. Many react-hooks and
  `no-non-null-assertion` rules are intentionally off (see `eslint.config.mjs`).

## Gotchas

- **Install needs the GitHub Packages token.** `.npmrc` routes `@sudobility` to
  `npm.pkg.github.com`; without `GH_PACKAGES_READ_TOKEN` configured, `bun
  install` fails to resolve the peer deps.
- **React Native reads `src/`, not `dist/`.** A compiled entry would carry
  explicit `./SpatialCanvas.js` specifiers (the ESM fixer adds them), and
  Metro resolves a specifier that names an existing file exactly, without
  trying `.windows`/`.native` variants. Source keeps the imports
  extensionless, so the platform files are chosen.
- **An RN host must resolve `three` and `three/webgpu` to one build**
  (`three/build/three.webgpu.js`, a Metro `resolveRequest`, as
  `music_app_rn/metro.config.js` has), so core's geometries and the WebGPU
  renderer share classes.
- **`scripts/fix-esm-imports.mjs` is required after every build.** tsc (bundler
  resolution) emits extensionless specifiers that Node's ESM loader rejects; the
  script rewrites them in `dist`. It's idempotent and never fails on an
  unresolved specifier.
- **Rendering is not unit-tested.** jsdom has no WebGL (the web `Scene3D`
  mounts an empty canvas and logs jsdom's "not implemented"); the native
  projects run against `tests/stubs`. Tests cover the scene objects
  (`stage.test.ts`), the hooks, the composition of each platform's
  `SpatialView`, and export parity.
- **Windows has no gesture-handler gestures and no Reanimated.** It drags
  through the responder system (`usePointerDrag`, `StagePointerSurface`); read
  the note in `usePointerDrag.native.ts` before touching it.

## Stale doc

`docs/SPEC.md` is the original web design spec and opens by calling itself
"draft, not implemented" — that is historical, and it predates the merge. Trust
the code and README over SPEC.md. `docs/CORE-SPEC.md` is the core's spec from
`music_spatial_core`, as historical: it predates the
`colors`/`wander`/`facing`/`stage-drag` modules and speaks of a separate
package.
