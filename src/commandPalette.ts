/**
 * Pure fuzzy-filter logic for the Ctrl+K command palette.
 * Kept framework-free so it can be unit-tested.
 */

export interface PaletteEntry {
  id: string;
  label: string;
  hint?: string;
  section: string;
}

export type PaletteMatch = { entry: PaletteEntry; score: number };

/**
 * Scores a single candidate against the query.
 * Higher is better: 100 exact, 80 prefix, 70 word-start, 50 substring,
 * 30+ fuzzy subsequence, 0 no match. Empty query matches everything (60).
 */
export function scorePaletteMatch(label: string, query: string): number {
  const l = label.toLowerCase();
  const q = query.trim().toLowerCase();
  if (!q) return 60;
  if (l === q) return 100;
  if (l.startsWith(q)) return 80;
  // word-start match (label words like "Lowest latency" for "la")
  if (l.split(/[\s\-_/]+/).some((w) => w.startsWith(q))) return 70;
  if (l.includes(q)) return 50;
  // fuzzy subsequence with a small bonus for compact matches
  let qi = 0;
  let firstIndex = -1;
  for (let i = 0; i < l.length && qi < q.length; i++) {
    if (l[i] === q[qi]) {
      if (firstIndex < 0) firstIndex = i;
      qi++;
    }
  }
  if (qi === q.length) {
    const compact = Math.max(0, 24 - (l.length - q.length));
    return 30 + compact - Math.min(firstIndex, 10);
  }
  return 0;
}

/** Filters and ranks entries; stable order for equal scores. Preserves entry subtype. */
export function filterPaletteEntries<T extends PaletteEntry>(entries: T[], query: string): T[] {
  const scored: Array<{ entry: T; score: number }> = [];
  for (const entry of entries) {
    const score = scorePaletteMatch(entry.label, query);
    if (score > 0) scored.push({ entry, score });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.map((m) => m.entry);
}
