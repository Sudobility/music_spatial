import { describe, expect, it } from 'vitest';
import { useKeyMovement, useKeyboardMovement } from './index';
import {
  KEY_TURN_DEG,
  KEY_WALK_METERS,
  listenerForArrowKey,
} from './keyMovement';

const START = { x: 0, z: 0, facingDeg: 0 };

describe('listenerForArrowKey', () => {
  it('turns by a fixed angle once for each left or right event', () => {
    const left = listenerForArrowKey(START, 'ArrowLeft');
    expect(left).toEqual({ ...START, facingDeg: -KEY_TURN_DEG });
    expect(listenerForArrowKey(left, 'ArrowLeft').facingDeg).toBe(
      -2 * KEY_TURN_DEG
    );
    expect(listenerForArrowKey(START, 'ArrowRight').facingDeg).toBe(
      KEY_TURN_DEG
    );
  });

  it('walks forward or backward along the current facing', () => {
    expect(listenerForArrowKey(START, 'ArrowUp').z).toBe(KEY_WALK_METERS);
    expect(listenerForArrowKey(START, 'ArrowDown').z).toBe(-KEY_WALK_METERS);
    const turned = listenerForArrowKey(START, 'ArrowRight');
    const moved = listenerForArrowKey(turned, 'ArrowUp');
    expect(moved.x).toBeGreaterThan(0);
    expect(moved.facingDeg).toBe(KEY_TURN_DEG);
  });

  it('ignores unrelated keys', () => {
    expect(listenerForArrowKey(START, 'a')).toBe(START);
  });
});

describe('useKeyboardMovement', () => {
  it('is the key hook under both names the two packages exported', () => {
    expect(useKeyboardMovement).toBe(useKeyMovement);
  });
});
