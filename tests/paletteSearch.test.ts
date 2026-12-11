import { describe, expect, it } from 'vitest';
import { filterPaletteEntries, scorePaletteMatch, type PaletteEntry } from '../src/commandPalette';

const entries: PaletteEntry[] = [
  { id: 'connect', label: 'اتصال', section: 'actions' },
  { id: 'disconnect', label: 'قطع اتصال', section: 'actions' },
  { id: 'latency', label: 'Lowest latency', section: 'actions' },
  { id: 'settings', label: 'Go to Settings', section: 'actions' },
  { id: 'srv-1', label: 'Frankfurt 01', section: 'servers' },
  { id: 'srv-2', label: 'Helsinki Edge', section: 'servers' },
];

describe('command palette fuzzy search', () => {
  it('scores matches by quality', () => {
    expect(scorePaletteMatch('Helsinki Edge', 'helsinki')).toBe(80); // prefix
    expect(scorePaletteMatch('Helsinki Edge', 'edge')).toBe(70); // word-start
    expect(scorePaletteMatch('Helsinki Edge', 'sink')).toBe(50); // substring
    expect(scorePaletteMatch('Helsinki Edge', 'hle')).toBeGreaterThan(30); // subsequence
    expect(scorePaletteMatch('Helsinki Edge', 'zzz')).toBe(0);
    expect(scorePaletteMatch('anything', '')).toBe(60);
  });

  it('ranks exact/prefix matches first', () => {
    const result = filterPaletteEntries(
      [
        { id: 're', label: 'Reconnect later', section: 'a' },
        { id: 'co', label: 'Connect', section: 'a' },
      ],
      'connect',
    ).map((e) => e.id);
    expect(result).toEqual(['co', 're']);
  });

  it('matches Persian labels', () => {
    const result = filterPaletteEntries(entries, 'اتصال');
    expect(result.map((e) => e.id)).toContain('connect');
  });

  it('matches server names case-insensitively', () => {
    const result = filterPaletteEntries(entries, 'frank');
    expect(result.map((e) => e.id)).toEqual(['srv-1']);
  });

  it('returns everything for an empty query', () => {
    expect(filterPaletteEntries(entries, '  ')).toHaveLength(entries.length);
  });

  it('returns empty for gibberish', () => {
    expect(filterPaletteEntries(entries, 'qqqzzz')).toEqual([]);
  });
});
