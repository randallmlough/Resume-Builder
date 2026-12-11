import { describe, expect, it } from 'vitest';
import {
  moveItem,
  remapIndexedFlags,
  removeIndexedFlag,
} from '../client/lib/reorder';

describe('moveItem', () => {
  it('moves an item downward without mutating the input array', () => {
    const input = ['a', 'b', 'c', 'd'];
    const result = moveItem(input, 0, 2);
    expect(result).toEqual(['b', 'c', 'a', 'd']);
    expect(input).toEqual(['a', 'b', 'c', 'd']);
  });

  it('moves an item upward', () => {
    expect(moveItem(['a', 'b', 'c', 'd'], 2, 0)).toEqual(['c', 'a', 'b', 'd']);
  });

  it('returns the original reference when from === to or indices are out of bounds', () => {
    const input = ['a', 'b', 'c'];
    expect(moveItem(input, 1, 1)).toBe(input);
    expect(moveItem(input, -1, 1)).toBe(input);
    expect(moveItem(input, 0, -1)).toBe(input);
    expect(moveItem(input, 0, 3)).toBe(input);
  });
});

describe('remapIndexedFlags', () => {
  it('keeps expanded card flags attached to their moved items', () => {
    const flags = { 0: true, 2: true };
    expect(remapIndexedFlags(flags, 4, 0, 2)).toEqual({ 1: true, 2: true });
    expect(remapIndexedFlags({ 2: true }, 4, 2, 0)).toEqual({ 0: true });
  });

  it('returns unchanged flags when indices are out of bounds or equal', () => {
    const flags = { 1: true };
    expect(remapIndexedFlags(flags, 3, 1, 1)).toBe(flags);
    expect(remapIndexedFlags(flags, 3, 0, 5)).toBe(flags);
  });
});

describe('removeIndexedFlag', () => {
  it('shifts expanded indices down when an earlier item is removed', () => {
    expect(removeIndexedFlag({ 0: true, 2: true, 3: true }, 4, 1)).toEqual({
      0: true,
      1: true,
      2: true,
    });
    expect(removeIndexedFlag({ 1: true, 2: true }, 3, 1)).toEqual({
      1: true,
    });
  });
});
