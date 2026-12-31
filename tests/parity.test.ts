import { describe, expect, it } from 'vitest';
import * as entry from '../src/index';
import { PUBLIC_NAMES } from './public-names';

declare const __SPATIAL_PLATFORM__: 'web' | 'native' | 'windows';

// Run once per project (vitest.config.ts): the same entry, resolved as a web
// bundler, Metro, and Metro on Windows resolve it. Each must export exactly
// the one list, so the three agree with one another.
describe(`one interface (${__SPATIAL_PLATFORM__})`, () => {
  it('exports the public names and nothing else', () => {
    expect(Object.keys(entry).sort()).toEqual([...PUBLIC_NAMES]);
  });

  it('exports components and hooks, never undefined', () => {
    for (const name of PUBLIC_NAMES) {
      expect(typeof entry[name], name).toBe('function');
    }
  });

  it('keeps both names of the key hook', () => {
    expect(entry.useKeyMovement).toBe(entry.useKeyboardMovement);
  });

  it('returns key props to spread: none on web, the view key props on React Native', () => {
    // Called outside React on purpose: only the shape is read, and a hook
    // that fails outside a render says which platform file was resolved.
    const source = entry.useKeyboardMovement.toString();
    expect(source.includes('keyDownEvents')).toBe(
      __SPATIAL_PLATFORM__ !== 'web'
    );
  });
});
