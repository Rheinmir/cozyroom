// Pure lyrics maths for Now Playing (no DOM, no React; runs under plain Node in lyricsPairs.check.ts).
// FE-D06: a translation is matched to its line by the line's TEXT, never by index — the translation
// may come from another source or an older version of the lyrics, so indexes cannot be trusted.

export type Line = { time: number; text: string }
export type Pair = { orig: Line; tr: string | null }
export type Translation = { lines: string[]; orig?: string[] }

/** The file itself is bilingual: the translation repeats the original's timestamp. */
export const isBilingual = (synced: Line[]) => synced.some((l, i) => i > 0 && l.time === synced[i - 1].time)

/** One pair per sung line: the original plus its Vietnamese line (embedded, or fetched and matched by text). */
export function buildPairs(synced: Line[], tr: Translation | null): Pair[] {
  const pairs: Pair[] = []
  if (isBilingual(synced)) {
    for (let i = 0; i < synced.length; i++) {
      const next = synced[i + 1]
      if (next && next.time === synced[i].time) { pairs.push({ orig: synced[i], tr: next.text }); i++ }
      else pairs.push({ orig: synced[i], tr: null })
    }
    return pairs
  }
  const byText = new Map<string, string>()
  tr?.orig?.forEach((o, i) => { if (tr.lines[i]) byText.set(o.trim(), tr.lines[i]) })
  for (const l of synced) pairs.push({ orig: l, tr: byText.get(l.text.trim()) ?? null })
  return pairs
}

/** Index of the line being sung at `progress` seconds (-1 before the first line). */
export function activeIndex(pairs: Pair[], progress: number): number {
  for (let i = pairs.length - 1; i >= 0; i--) if (pairs[i].orig.time <= progress) return i
  return -1
}
