// One time of listening, laid out for the eye (Listen.tsx). Only the seconds a song was on count; a pause takes no room.
import type { Note, Row } from './listen'

export type Heard = { id: string; t: number; secs: number; cuts: number; lost: number; songs: number; kind?: string; dev?: string }
export type Whole = { heard: Heard; look: string; rows: Row[]; notes: Note[] }
export type Bar = { s: number; loud: number; ahead: number; cut: number }
export type Cut = { s: number; ms: number; cause: string; pos: number; song: string; at: number }

export const AHEAD_TOP = 30   // seconds of reserve that fill the lane: more is simply enough

/** The seconds in at most `most` bars: the loudest, the smallest reserve and the lost ms of each. `loud` is -1 where the browser did not let us hear. */
export function bars(v: Whole, most = 160): Bar[] {
  const { rows } = v, n = Math.min(most, rows.length), out: Bar[] = []
  for (let i = 0; i < n; i++) {
    const part = rows.slice(Math.floor(i * rows.length / n), Math.floor((i + 1) * rows.length / n))
    out.push({ s: part[0][0], loud: Math.max(...part.map(r => r[5])), ahead: Math.min(...part.map(r => r[2])), cut: 0 })
  }
  for (const c of v.notes) if (c.do === 'cut' && out.length) out[barAt(out, c.s)].cut += c.n ?? 0
  return out
}
const barAt = (l: { s: number }[], s: number) => { let i = l.length - 1; while (i > 0 && l[i].s > s) i--; return i }

/** Every hole with the song and the place in it, newest last. `at` = where it stands in the picture, 0–1. */
export function cuts(v: Whole): Cut[] {
  return v.notes.filter(c => c.do === 'cut').map(c => {
    const i = v.rows.length ? barAt(v.rows.map(r => ({ s: r[0] })), c.s) : 0
    return { s: c.s, ms: c.n ?? 0, cause: c.on ?? 'other', pos: v.rows[i]?.[1] ?? 0, song: songs(v).filter(x => x.s <= c.s + .5).pop()?.say ?? '', at: v.rows.length ? i / v.rows.length : 0 }
  })
}

/** The songs in order, each with its share of the picture. */
export function songs(v: Whole): { s: number; say: string; from: number; to: number }[] {
  const l = v.notes.filter(x => x.do === 'song'), n = v.rows.length || 1, place = (s: number) => { const i = v.rows.findIndex(r => r[0] >= Math.floor(s)); return (i < 0 ? n : i) / n }
  return l.map((x, i) => ({ s: x.s, say: x.say || '', from: i ? place(x.s) : 0, to: l[i + 1] ? place(l[i + 1].s) : 1 })).filter(x => x.to > x.from)
}
