import { CUT, boxOf, cells, flat, labs, legsOf, pick, plain, soften, type Block, type Cells } from './cut'
import { SIDE, chosen, colorsOf, type Found, type Part } from './photo'

/** One photo, and the garment in it. Everything here is kept in the memory of the page and nowhere else. */
export type Piece = {
  id: number; url: string; px: Uint8ClampedArray; w: number; h: number; lab: Float32Array
  /** the thing on an even ground, found without help */ base: Uint8Array | null
  marks: Uint8Array; cells?: Cells
  /** the garment alone, the size of the photo, with a clean edge; none until somebody shows it on a busy photo */ cut: Uint8ClampedArray | null
  own: Float32Array; box: [number, number, number, number]; who: Uint8Array; blocks: Block[]
  found: Found[]; on: string[]; part: Part
  /** where it was put on the figure: middle and width, 0..1; null = where such a piece belongs */ place: [x: number, y: number, size: number] | null
  /** the colour of the combination it wears, by its place in it */ dye: number | null
}
let ids = 0
const breath = () => new Promise(r => setTimeout(r, 0))

/** The dots of a picture made smaller, for the colours: they need no more. */
function small(px: Uint8ClampedArray, w: number, h: number) {
  const k = Math.max(1, Math.max(w, h) / SIDE), W = Math.max(1, Math.round(w / k)), H = Math.max(1, Math.round(h / k)), out = new Uint8ClampedArray(W * H * 4)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const x0 = Math.floor(x * w / W), x1 = Math.max(x0 + 1, Math.floor((x + 1) * w / W)), y0 = Math.floor(y * h / H), y1 = Math.max(y0 + 1, Math.floor((y + 1) * h / H)), s = [0, 0, 0]; let n = 0, all = 0
    for (let v = y0; v < y1; v++) for (let u = x0; u < x1; u++) { const i = (v * w + u) * 4; all++; if (px[i + 3] > 127) { n++; for (let c = 0; c < 3; c++) s[c] += px[i + c] } }
    if (n * 2 >= all) { for (let c = 0; c < 3; c++) out[(y * W + x) * 4 + c] = s[c] / n; out[(y * W + x) * 4 + 3] = 255 } }
  return [out, W, H] as const
}
/** What follows from a cut: the clean edge, the colours, the blocks. */
function dress(p: Piece, on: Uint8Array | null, shown: boolean): Piece {
  const { w, h } = p, cut = on && soften(p.px, p.lab, on, w, h), box = cut && boxOf(cut, w, h)
  if (!cut || !box) { const found = colorsOf(...small(p.px, w, h)); return { ...p, cut: null, blocks: [], found, on: chosen(found).map(f => f.hex) } }
  const own = labs(cut, w * h), seen = colorsOf(...small(cut, w, h)), { who, blocks } = flat(own, cut, w, h, seen)
  const found = blocks.map(b => { const f = seen.find(f => f.hex === b.hex)!; return { ...f, share: b.share, core: shown ? 1 : f.core } }), pick = chosen(found)
  return { ...p, cut, own, box, who, blocks, found, on: (pick.length ? pick : found.slice(0, 1)).map(f => f.hex) }
}
/** Trousers by their legs; what is much wider than tall is neither above nor below: glasses, a belt, shoes. */
const guess = (p: Piece): Part => !p.cut ? p.part : legsOf(p.cut, p.w, p.box) ? 'legs' : (p.box[2] - p.box[0]) > 1.7 * (p.box[3] - p.box[1]) ? 'other' : 'top'
export async function read(file: Blob): Promise<Piece> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image(); img.src = url; await img.decode()   // an <img> turns a photo of a phone upright by itself
    const k = Math.min(1, CUT / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k))
    const c = document.createElement('canvas'); c.width = w; c.height = h
    const g = c.getContext('2d', { willReadFrequently: true })!; g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h)
    const px = g.getImageData(0, 0, w, h).data; await breath()
    const lab = labs(px, w * h), clear = px.some((v, i) => i % 4 === 3 && v < 128), base = clear ? Uint8Array.from({ length: w * h }, (_, i) => px[i * 4 + 3] > 127 ? 1 : 0) : plain(lab, w, h)   // a picture without a ground is cut already
    await breath()
    const p = dress({ id: ++ids, url, px, w, h, lab, base, marks: new Uint8Array(w * h), cut: null, own: lab, box: [0, 0, w, h], who: new Uint8Array(0), blocks: [], found: [], on: [], part: 'top', place: null, dye: null }, base, false)
    if (!p.found.length) throw new Error('empty')
    return { ...p, part: guess(p) }
  } catch (e) { URL.revokeObjectURL(url); throw e }
}
/** After a stroke: `marks` holds all of them. Nothing there any more = the garment as it was found at first. */
export function recut(p: Piece, marks: Uint8Array): Piece {
  const told = marks.some(Boolean), c = p.cells ?? (told ? cells(p.lab, p.w, p.h) : undefined), first = !p.cut
  const next = dress({ ...p, marks, cells: c }, told ? pick(p.lab, p.w, p.h, c!, marks, p.base) : p.base, marks.includes(1))
  return first ? { ...next, part: guess(next) } : next
}
