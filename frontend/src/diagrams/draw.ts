import { LINKS, PARTS, onWay, part, type Part } from './model.ts'

/* Where the blocks and their lines stand. The page and the film (scripts/diagrams-film) both ask here, so the film shows the picture of the page. */
export type P = [number, number]
const NEXT_TO = 1, COLS = 1 + Math.max(...PARTS.map(p => p.at[0]))
/** The lines and the boxes for a sheet this wide (and this high): the way in runs from left to right, or from the top down where that is too narrow. */
export function layout(wide: number, high = 0, gap?: number) {
  const across = wide >= 1100 || !!gap, bw = across ? 0 : 1, half = !across && wide >= 560, edge = 16, last = COLS - 1   // half: beside another picture, from the top down with room for the words
  const U = half ? 64 : !across ? 70 : gap ? (wide - 2 * edge - last * gap) / COLS : (wide - 2 * edge) / (COLS + last * .6), gapU = across ? gap ?? U * .6 : half ? 44 : 34, words = half || across && gapU >= 62
  const V = across ? Math.max(78, Math.min(104, high * .19))  : half ? Math.min(180, (wide - 2 * edge) * .24) : (wide - 2 * edge - 24) / 3, gapV = across ? Math.max(58, Math.min(124, (high - 2 * edge - 3 * V) / 2)) : half ? Math.min(150, (wide - 2 * edge - 3 * V) / 2) : 12
  const xy = ([u, v]: P): P => bw ? [v, u] : [u, v]
  const u0 = (p: Part) => edge + p.at[0] * (U + gapU), v0 = (p: Part) => edge + p.at[1] * (V + gapV)
  const lines = LINKS.map(([a, b]) => {
    const A = part(a), B = part(b), du = B.at[0] - A.at[0], dv = B.at[1] - A.at[1], cu = (p: Part) => u0(p) + U / 2, cv = (p: Part) => v0(p) + V / 2
    let pts: P[], mid: P
    if (!dv && Math.abs(du) === NEXT_TO) { const [s, e] = du > 0 ? [u0(A) + U, u0(B)] : [u0(A), u0(B) + U]; pts = [[s, cv(A)], [e, cv(A)]]; mid = [(s + e) / 2 + (half ? gapU * .24 : 0), cv(A)] }   // half: under the thin line that turns in the middle of the gap
    else if (!du && Math.abs(dv) === NEXT_TO) { const [s, e] = dv > 0 ? [v0(A) + V, v0(B)] : [v0(A), v0(B) + V]; pts = [[cu(A), s], [cu(A), e]]; mid = [cu(A), (s + e) / 2 - (half ? 0 : gapV * .2)] }   // words of neighbours stand at two heights, never side by side
    else if (Math.abs(du) === NEXT_TO && Math.abs(dv) === NEXT_TO) {   // out of one side, along the gap, into the next
      const g = Math.sign(dv), [s, e] = du > 0 ? [u0(A) + U, u0(B)] : [u0(A), u0(B) + U], m = (s + e) / 2, off = V * .42
      pts = [[s, cv(A) + g * off], [m, cv(A) + g * off], [m, cv(B) - g * off], [e, cv(B) - g * off]]; mid = [m, half ? (A.at[1] === 1 ? cv(B) - g * off : cv(A) + g * off) : (cv(A) + cv(B)) / 2 + gapV * .14]
    }
    else { const o = edge * .4; pts = [[cu(A), v0(A)], [cu(A), o], [cu(B), o], [cu(B), v0(B)]]; mid = [cu(A) - 1.5 * (U + gapU), o] }   // round the outside
    return { a, b, pts: pts.map(xy), mid: xy(mid), way: onWay(a, b), side: !dv || pts.length === 4 && Math.abs(du) > NEXT_TO ? (!bw ? 'over' : A.at[1] === 2 && !dv ? 'after' : 'beside') : !du ? (bw ? 'over' : 'beside') : 'on' as 'over' | 'beside' | 'after' | 'on' }
  })
  const [w, h] = xy([2 * edge + COLS * U + last * gapU, 2 * edge + 3 * V + 2 * gapV])
  return { across, words, gap: half ? gapV : gapU, w, h, lines, box: (p: Part) => { const [left, top] = xy([u0(p), v0(p)]), [width, height] = xy([U, V]); return { left, top, width, height } } }
}
export const road = (pts: P[]) => pts.map(([x, y], i) => {
  if (!i) return `M${x} ${y}`
  const n = pts[i + 1]; if (!n) return `L${x} ${y}`
  const [px, py] = pts[i - 1], r = Math.min(8, Math.hypot(x - px, y - py) / 2, Math.hypot(n[0] - x, n[1] - y) / 2), to = ([a, b]: P): P => { const l = Math.hypot(a - x, b - y) || 1; return [x + (a - x) / l * r, y + (b - y) / l * r] }
  return `L${to([px, py]).join(' ')}Q${x} ${y} ${to(n).join(' ')}`
}).join('')
