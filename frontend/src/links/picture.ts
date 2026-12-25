// Makes any picture a browser can draw (SVG, ICO, a photo from the phone) into a small PNG or JPEG for a card, and says how to hang it.
import type { LinkCard } from './links'

export type CardPicture = { data: string; url: string; fit: NonNullable<LinkCard['fit']>; tone: string }

const hex = (c: number[]) => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
const mix = (a: number[], b: number[], k: number) => a.map((v, i) => v * (1 - k) + b[i] * k)

/** An icon with a colour of its own to its edges is hung on that colour, so it has no box; a loose shape gets a pale or a dark ground it shows on. */
export function readTone(px: Uint8ClampedArray, w: number, h: number) {
  const edge: number[][] = [], all: number[][] = []
  let clear = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, c = [px[i], px[i + 1], px[i + 2]], solid = px[i + 3] > 200
    if (solid) all.push(c); else clear++
    if ((x === 0 || y === 0 || x === w - 1 || y === h - 1) && solid) edge.push(c)
  }
  const mean = (l: number[][]) => [0, 1, 2].map(k => l.reduce((s, c) => s + c[k], 0) / (l.length || 1))
  const m = mean(edge), whole = edge.length >= (w + h) * 2 - 8, even = whole && edge.every(c => c.every((v, k) => Math.abs(v - m[k]) < 26))
  if (even) return { tone: hex(m), even, clear: clear > 0 }
  const a = mean(all), light = .299 * a[0] + .587 * a[1] + .114 * a[2]
  return { tone: hex(light > 165 ? mix(a, [22, 26, 32], .82) : mix(a, [255, 255, 255], .76)), even, clear: clear > w * h * .01 }
}

const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }

/** `own`: chosen from the device: a photo then fills the card. */
export async function cardPicture(blob: Blob, own: boolean): Promise<CardPicture> {
  const src = URL.createObjectURL(blob)
  try {
    const img = new Image()
    img.src = src
    await img.decode()
    const vector = blob.type.includes('svg'), w = img.naturalWidth || 256, h = img.naturalHeight || 256
    const probe = canvas(40, 40), pc = probe.getContext('2d', { willReadFrequently: true })!
    pc.drawImage(img, 0, 0, 40, 40)
    const { tone, even, clear } = readTone(pc.getImageData(0, 0, 40, 40).data, 40, 40)
    const cover = own && !clear && !even && Math.min(w, h) >= 200, most = cover ? 800 : 256
    const k = vector ? most / Math.max(w, h) : Math.min(1, most / Math.max(w, h)), c = canvas(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))), cc = c.getContext('2d')!
    cc.imageSmoothingQuality = 'high'
    cc.drawImage(img, 0, 0, c.width, c.height)
    const url = c.toDataURL(cover ? 'image/jpeg' : 'image/png', .84)
    return { url, data: url.slice(url.indexOf(',') + 1), fit: cover ? 'cover' : 'icon', tone }
  } finally { URL.revokeObjectURL(src) }
}

export function fromBase64(data: string, kind: string): Blob {
  return new Blob([Uint8Array.from(atob(data), c => c.charCodeAt(0))], { type: kind })
}
