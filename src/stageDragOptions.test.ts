import { describe, expect, it } from 'vitest';
import { resolveStageDragOptions } from './stageDragOptions';

describe('resolveStageDragOptions', () => {
  it('is enabled with no start callback when nothing is passed', () => {
    expect(resolveStageDragOptions(undefined)).toEqual({
      enabled: true,
      onStart: undefined,
    });
    expect(resolveStageDragOptions({})).toEqual({
      enabled: true,
      onStart: undefined,
    });
  });

  it('reads the options object', () => {
    const onStart = () => undefined;
    expect(resolveStageDragOptions({ enabled: false, onStart })).toEqual({
      enabled: false,
      onStart,
    });
    expect(resolveStageDragOptions({ onStart }).enabled).toBe(true);
  });

  it('takes a bare callback as onStart, as the web hook does', () => {
    const onStart = () => undefined;
    expect(resolveStageDragOptions(onStart)).toEqual({
      enabled: true,
      onStart,
    });
  });
});
