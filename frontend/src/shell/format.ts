/** 3:07 — seconds to m:ss (player times). */
export const fmtTime = (s: number) => {
  const v = Number.isFinite(s) && s > 0 ? s : 0
  return `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}`
}
