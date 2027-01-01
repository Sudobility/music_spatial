/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import * as core from '../src/core/index';
import { CORE_NAMES } from './core-names';

// Every non-test file of src/core, as text: the test reads what the files
// import, which no bundler alias or stub can hide.
const sources = import.meta.glob<string>(
  ['../src/core/**/*.ts', '!../src/core/**/*.test.ts'],
  { query: '?raw', import: 'default', eager: true }
);

/** What src/core may import besides its own files. */
const ALLOWED = ['@sudobility/music_types', 'react', 'three'];

const SPECIFIER =
  /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\brequire\s*\(\s*)(['"])([^'"]+)\1/g;

function specifiersOf(text: string): string[] {
  return [...text.matchAll(SPECIFIER)].map(match => match[2]!);
}

describe('the core (`@sudobility/music_spatial/core`)', () => {
  it('exports the names music_spatial_core exported, and nothing else', () => {
    expect(Object.keys(core).sort()).toEqual([...CORE_NAMES]);
  });

  it('exports nothing undefined', () => {
    for (const name of CORE_NAMES) {
      expect(core[name], name).toBeDefined();
    }
  });

  // The core loads in Node (the apps' tests, a server), in a browser and
  // under Metro alike, so it may reach for none of: React Native, the DOM,
  // a renderer, or the rest of this package (which does all three).
  it('imports only its own files, music_types, react and three', () => {
    const files = Object.keys(sources);
    expect(files.length).toBeGreaterThan(10);
    for (const file of files) {
      for (const specifier of specifiersOf(sources[file]!)) {
        if (specifier.startsWith('.')) {
          // Its own files only: `../` would leave src/core. Every file sits
          // directly in src/core, so one check covers them all.
          expect(specifier.startsWith('./'), `${file}: ${specifier}`).toBe(
            true
          );
        } else {
          expect(ALLOWED, `${file}: ${specifier}`).toContain(specifier);
        }
      }
    }
  });

  it('reads no DOM global', () => {
    for (const [file, text] of Object.entries<string>(sources)) {
      const code = text
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');
      expect(
        /\b(?:window|document|navigator|localStorage)\s*[.[]/.test(code),
        file
      ).toBe(false);
    }
  });
});
