import { describe, it, expect } from 'vitest';
import { extractMentions } from '../lib/mentions';

describe('mentions helper (§24)', () => {
  it('extracts latin @usernames the Espo mention hook understands', () => {
    expect(extractMentions('سلام @sales لطفاً بررسی کن @sales')).toEqual(['@sales']);
    expect(extractMentions('بدون منشن')).toEqual([]);
  });

  it('does not treat Persian words after @ as server mentions', () => {
    // Server regex is ASCII-only; Persian display names must be resolved to usernames client-side.
    expect(extractMentions('@سهراب بررسی کن')).toEqual([]);
  });
});
