import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Three projects, one per program this package is: the web one (what a web
// bundler resolves), the React Native one (what Metro resolves on iOS,
// Android and macOS: `./X` is `X.native.ts(x)` where there is one) and the
// Windows one (`X.windows.ts(x)` first). The native projects run in jsdom
// too, against stand-ins for the native modules (tests/stubs): they prove
// the React Native files compose and compute, not that anything is drawn.
//
// `music_spatial_core` is compiled by `tsc` with extensionless relative
// imports (`from './geometry'`), the house style these packages share. Bun's
// resolver accepts that; Node's ESM resolver, which vitest hands bare
// dependencies to, refuses it with "Cannot find module .../dist/geometry".
// Inlining routes it through Vite instead. `music_types` is bundled with
// extensions and needs nothing. Don't "fix" this upstream with `.js`
// extensions: that would make core the one package in the family built
// differently.
const inline = [/@sudobility\/music_spatial_core/];

const stub = (name: string) =>
  fileURLToPath(new URL(`./tests/stubs/${name}.ts`, import.meta.url));

const nativeAlias = {
  'react-native': stub('react-native'),
  'react-native-gesture-handler': stub('react-native-gesture-handler'),
  'react-native-reanimated': stub('react-native-reanimated'),
  'react-native-worklets': stub('react-native-worklets'),
  'react-native-svg': stub('react-native-svg'),
  '@sudobility/ui/threed': stub('ui-threed'),
  '@sudobility/windows_canvas_rn': stub('windows-canvas'),
};

const base = ['.tsx', '.ts', '.mjs', '.js', '.json'];
const withSuffixes = (...suffixes: string[]) => [
  ...suffixes.flatMap(suffix => [`${suffix}.tsx`, `${suffix}.ts`]),
  ...base,
];

const shared = {
  environment: 'jsdom',
  globals: false,
  server: { deps: { inline } },
} as const;

export default defineConfig({
  resolve: { dedupe: ['react', 'react-dom'] },
  test: {
    projects: [
      {
        extends: true,
        define: { __SPATIAL_PLATFORM__: '"web"' },
        test: {
          ...shared,
          name: 'web',
          include: ['src/**/*.test.ts', 'tests/*.test.ts'],
          exclude: ['tests/native.test.ts'],
        },
      },
      {
        extends: true,
        define: { __SPATIAL_PLATFORM__: '"native"' },
        resolve: { alias: nativeAlias, extensions: withSuffixes('.native') },
        test: {
          ...shared,
          name: 'native',
          include: ['tests/*.test.ts'],
          exclude: ['tests/web.test.ts'],
        },
      },
      {
        extends: true,
        define: { __SPATIAL_PLATFORM__: '"windows"' },
        resolve: {
          alias: nativeAlias,
          extensions: withSuffixes('.windows', '.native'),
        },
        test: {
          ...shared,
          name: 'windows',
          include: ['tests/*.test.ts'],
          exclude: ['tests/web.test.ts'],
        },
      },
    ],
  },
});
