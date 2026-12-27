import { LINKS, part, type Part } from './model.ts'

/* Where the blocks and their lines stand. The page and the film (scripts/diagrams-film) both ask here, so the film shows the picture of the page. */
export type P = [number, number]
const NEXT_TO = 1
/** The lines and the boxes for a sheet this wide: the way in runs from left to right, or from the top down where that is too narrow. */
export function layout(wide: number, gap?: number) {
  const across = wide >= 720, bw = across ? 0 : 1
  const words = wide >= 1080, gapU = gap ?? (across ? (words ? 88 : 44) : 34), gapV = across ? 58 : 12, edge = 16, far = words ? 64 : edge   // far: room for the words on the line round the outside
  const U = across ? (wide - edge - far - 5 * gapU) / 6 : 62, V = across ? 78 : (wide - 2 * edge - 2 * gapV) / 3
  const xy = ([u, v]: P): P => bw ? [v, u] : [u, v]
  const u0 = (p: Part) => edge + p.at[0] * (U + gapU), v0 = (p: Part) => edge + p.at[1] * (V + gapV)
  const lines = LINKS.map(([a, b]) => {
    const A = part(a), B = part(b), du = B.at[0] - A.at[0], dv = B.at[1] - A.at[1], cu = (p: Part) => u0(p) + U / 2, cv = (p: Part) => v0(p) + V / 2
    let pts: P[], mid: P
    if (!dv && Math.abs(du) === NEXT_TO) { const [s, e] = du > 0 ? [u0(A) + U, u0(B)] : [u0(A), u0(B) + U]; pts = [[s, cv(A)], [e, cv(A)]]; mid = [(s + e) / 2, cv(A)] }
    else if (!du && Math.abs(dv) === NEXT_TO) { const [s, e] = dv > 0 ? [v0(A) + V, v0(B)] : [v0(A), v0(B) + V]; pts = [[cu(A), s], [cu(A), e]]; mid = [cu(A), (s + e) / 2] }
    else if (Math.abs(du) === NEXT_TO && Math.abs(dv) === NEXT_TO) {   // out of one side, along the gap, into the next
      const g = Math.sign(dv), [s, e] = du > 0 ? [u0(A) + U, u0(B)] : [u0(A), u0(B) + U], m = (s + e) / 2, off = V * .27
      pts = [[s, cv(A) + g * off], [m, cv(A) + g * off], [m, cv(B) - g * off], [e, cv(B) - g * off]]; mid = [m, (cv(A) + cv(B)) / 2]
    } else if (!du) { const o = u0(A) + U + far * .5; pts = [[u0(A) + U, cv(A)], [o, cv(A)], [o, cv(B)], [u0(B) + U, cv(B)]]; mid = [o, (cv(A) + cv(B)) / 2] }   // round the outside
    else { const o = edge * .4; pts = [[cu(A), v0(A)], [cu(A), o], [cu(B), o], [cu(B), v0(B)]]; mid = [cu(A) - 1.5 * (U + gapU), o] }
    return { a, b, pts: pts.map(xy), mid: xy(mid) }
  })
  const [w, h] = xy([edge + far + 6 * U + 5 * gapU, 2 * edge + 3 * V + 2 * gapV])
  return { across, words, w, h, lines, box: (p: Part) => { const [left, top] = xy([u0(p), v0(p)]), [width, height] = xy([U, V]); return { left, top, width, height } } }
}
export const road = (pts: P[]) => pts.map(([x, y], i) => {
  if (!i) return `M${x} ${y}`
  const n = pts[i + 1]; if (!n) return `L${x} ${y}`
  const [px, py] = pts[i - 1], r = Math.min(8, Math.hypot(x - px, y - py) / 2, Math.hypot(n[0] - x, n[1] - y) / 2), to = ([a, b]: P): P => { const l = Math.hypot(a - x, b - y) || 1; return [x + (a - x) / l * r, y + (b - y) / l * r] }
  return `L${to([px, py]).join(' ')}Q${x} ${y} ${to(n).join(' ')}`
}).join('')
