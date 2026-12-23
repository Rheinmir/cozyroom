// Living pictures of Nhật Báo: a print photo moves a little, like a picture that is awake. The owner asked for the
// moving photos of a wizard's newspaper (23/12/2026). One still picture plus a few numbers, no video file.
//
// A movement (LiveOp), all in pixels of the original picture:
//   [kind, cx, cy, halfW, halfH, softX, softTop, softBottom, ampX, ampY, wave, period, phase, pivotX, pivotY]
//   move: shifts that patch · turn: rotates it round the pivot by ampX radians · glow: light, ampX strong · wink: an
//   eye or lens closes · drift: flows on (clouds; amp = px per second) · smoke: rises · gleam: light runs across
// A photo without movements still lives: slow camera and old-film light.
//
// One WebGL context for the whole page. A photo moves for a few seconds, then rests (AWAKE). Nothing is drawn when the photo is out of view, the tab is hidden, the reader
// pressed "Dừng ảnh động", or the system asks for less motion. No WebGL, or any error: the plain <img> stays.
import type { LiveOp } from './paper'
import { motion } from './motion'

const KIND: Record<string, number> = { move: 1, turn: 2, glow: 3, wink: 4, drift: 5, smoke: 6, gleam: 7 }
const MAX = 20, FRAME = 1 / 14
/** A photo is awake this long after it comes into view, is pointed at or tapped; then it rests. Without this the front
 *  page redrew 39 times a second for as long as it was open, 4.6 MB/s on a screen seen from afar (FE-P14). */
const AWAKE = 6000
const fract = (x: number) => x - Math.floor(x)
const rnd = (n: number) => fract(Math.sin(n * 127.1) * 43758.5453)
const bump = (x: number, w: number) => (x < w ? Math.sin(Math.PI * x / w) ** 2 : 0)
/** p = time in periods, P = the period in seconds. */
const WAVE: Record<string, (p: number, P: number) => number> = {
  none: () => 1,
  sin: p => Math.sin(2 * Math.PI * p),
  blink: (p, P) => Math.max(bump(fract(p), .24 / P), rnd(Math.floor(p)) > .6 ? bump(fract(p - .42 / P), .2 / P) : 0),
  hop: (p, P) => bump(fract(p), .9 / P),
  noise: p => { const i = Math.floor(p), f = p - i, s = f * f * (3 - 2 * f); return (rnd(i) * (1 - s) + rnd(i + 1) * s) * 2 - 1 },
  buzz: (p, P) => { const x = fract(p) * P; return x < .9 ? Math.sin(x * 44) * (1 - x / .9) : 0 },
}

const VERT = 'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x,1.-a.y);gl_Position=vec4(a*2.-1.,0.,1.);}'
const FRAG = `precision highp float;varying vec2 v;uniform sampler2D T;uniform vec2 S,O,cam;uniform float t,col,pitch,zoom;uniform vec3 dk,lt;uniform vec4 B[${MAX}],F[${MAX}],A[${MAX}];uniform vec2 V[${MAX}];
float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
float mk(vec2 p,vec4 b,vec4 f){vec2 d=p-b.xy;return (1.-smoothstep(b.z,b.z+f.x,abs(d.x)))*(1.-smoothstep(b.w,b.w+(d.y<0.?f.y:f.z),abs(d.y)));}
vec3 tx(vec2 p){return texture2D(T,clamp(p/S,.001,.999)).rgb;}
void main(){vec2 p=(v*S-S*.5)/zoom+S*.5+cam,q=p,fl=vec2(0.);float g=0.,sm=0.;
for(int i=0;i<${MAX};i++){float k=F[i].w;if(k<.5)break;vec4 b=B[i],f=F[i],a=A[i];float w=a.z;
 if(k<1.5)q-=a.xy*w*mk(q,b,f);
 else if(k<2.5){float r=-a.x*w*mk(q,b,f),c=cos(r),s=sin(r);vec2 d=q-V[i];q=V[i]+vec2(c*d.x-s*d.y,s*d.x+c*d.y);}
 else if(k<3.5)g+=a.x*w*mk(q,b,f);
 else if(k<4.5){float m=1.-smoothstep(1.,1.+f.x/b.z,length((q-b.xy)/b.zw)),z=mix(1.,.07,w);q.y=mix(q.y,b.y+clamp((q.y-b.y)/z,-1.2*b.w,1.2*b.w),m*step(.01,w));}
 else if(k<5.5)fl+=a.xy*mk(q,b,f);
 else if(k<6.5){float m=mk(p,b,f);vec2 u=(p-a.xy*t)/b.z*.62;float n=.6*ns(u)+.28*ns(u*2.1+7.)+.12*ns(u*4.3+3.);sm=max(sm,m*m*smoothstep(.36,.72,n));}
 else{float x=fract(t/a.w)*2.2*S.x-.6*S.x;g+=a.x*mk(q,b,f)*exp(-pow((p.x+p.y*.45-x)/70.,2.));}}
float P=9.,h=fract(t/P),h2=fract(t/P+.5);vec3 c=dot(fl,fl)>0.?mix(tx(q-fl*(h-.5)*P),tx(q-fl*(h2-.5)*P),abs(1.-2.*h)):tx(q);
c=mix(c,vec3(.97),sm*.8);c+=g*(.35+c);
float l=clamp((dot(c,vec3(.299,.587,.114))-.5)*1.22+.54,0.,1.);l*=1.+.028*(hs(vec2(floor(t*12.),1.))-.5)+.02*sin(t*2.3);
vec2 e=v-.5;l*=1.-.32*smoothstep(.18,.62,dot(e,e)*1.5);
vec2 z=v*O/pitch,r=vec2(z.x+z.y,z.x-z.y)*.7071;float s=.5+.25*(cos(6.2832*r.x)+cos(6.2832*r.y));
float ink=smoothstep(-.24,.24,l-(1.-s)*.86-.07+(l-.5)*.5);
gl_FragColor=vec4(mix(mix(dk,lt,mix(l,ink,.42)),clamp(c,0.,1.),col),1.);}`

type Live = { box: HTMLElement; canvas: HTMLCanvasElement; out: CanvasRenderingContext2D; tex: WebGLTexture; w: number; h: number; ops: LiveOp[]; seen: boolean; hot: number; want: number; phase: number }
type Inks = { dk: number[]; lt: number[] }
const lives = new Set<Live>()
let gl: WebGLRenderingContext | null | undefined, surface: HTMLCanvasElement
let at: Record<string, WebGLUniformLocation | null> = {}
let raf = 0, last = 0, clock = 0, until = 0

function boot(): boolean {
  if (gl !== undefined) return !!gl
  surface = document.createElement('canvas')
  const g = surface.getContext('webgl', { alpha: false, preserveDrawingBuffer: true })
  gl = null
  if (!g) return false
  const prog = g.createProgram()!
  for (const [type, src] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, FRAG]] as const) {
    const s = g.createShader(type)!
    g.shaderSource(s, src); g.compileShader(s); g.attachShader(prog, s)
  }
  g.linkProgram(prog)
  if (!g.getProgramParameter(prog, g.LINK_STATUS)) return false
  g.useProgram(prog)
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer())
  g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW)
  const a = g.getAttribLocation(prog, 'a')
  g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0)
  at = Object.fromEntries(['S', 'O', 'cam', 't', 'col', 'pitch', 'zoom', 'dk', 'lt', 'B', 'F', 'A', 'V'].map(n => [n, g.getUniformLocation(prog, n)]))
  // the phone took the context back: show the plain photos, start again on the next page
  surface.addEventListener('webglcontextlost', () => { for (const o of lives) o.box.classList.remove('is-live'); lives.clear(); gl = undefined }, { once: true })
  gl = g
  return true
}

/** Ink and paper of the box the photo sits in, as 0..1 colours; the photo is printed with them. */
function inksOf(box: HTMLElement): Inks {
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  const css = getComputedStyle(box)
  const [paper, ink] = ['--paper-bg', '--paper-ink'].map(v => { c.fillStyle = css.getPropertyValue(v).trim() || '#888'; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3).map(x => x / 255) })
  const sum = (x: number[]) => x[0] + x[1] + x[2]
  return sum(paper) < sum(ink) ? { dk: paper, lt: ink.map(x => x * .9) } : { dk: ink, lt: paper.map(x => Math.min(1, x * 1.025)) }
}
const inks = new WeakMap<Live, Inks>()

function draw(o: Live) {
  const g = gl, r = o.canvas.getBoundingClientRect()
  if (!g || !r.width) return
  const scale = Math.max(r.width / o.w, r.height / o.h)
  const W = Math.max(2, Math.min(1200, Math.round(o.w * scale * Math.min(devicePixelRatio || 1, 2)))), H = Math.round(W * o.h / o.w)
  if (o.canvas.width !== W || o.canvas.height !== H) { o.canvas.width = W; o.canvas.height = H }
  if (surface.width !== W || surface.height !== H) { surface.width = W; surface.height = H }
  g.viewport(0, 0, W, H); g.bindTexture(g.TEXTURE_2D, o.tex)
  const t = clock + o.phase, B: number[] = [], F: number[] = [], A: number[] = [], V: number[] = []
  for (let i = 0; i < MAX; i++) {
    const op = o.ops[i]
    if (!op || !KIND[op[0]]) { B.push(0, 0, 0, 0); F.push(0, 0, 0, 0); A.push(0, 0, 0, 0); V.push(0, 0); continue }
    const n = (k: number) => Number(op[k] ?? 0), period = n(11) || 1, wave = WAVE[String(op[10])] ?? WAVE.none
    B.push(n(1), n(2), n(3), n(4)); F.push(n(5), n(6), n(7), KIND[op[0]]); A.push(n(8), n(9), wave(t / period + n(12), period), period); V.push(n(13), n(14))
  }
  g.uniform4fv(at.B, B); g.uniform4fv(at.F, F); g.uniform4fv(at.A, A); g.uniform2fv(at.V, V)
  g.uniform2f(at.S, o.w, o.h); g.uniform2f(at.O, W, H); g.uniform1f(at.t, t); g.uniform1f(at.col, o.hot)
  g.uniform1f(at.pitch, Math.max(3, 3.4 * W / (o.w * scale)))
  const calm = o.ops.length === 0, step = Math.floor(t * 12)
  g.uniform1f(at.zoom, calm ? 1.05 : 1.012)
  g.uniform2f(at.cam, (calm ? Math.sin(t / 5) * o.w * .018 : 0) + (rnd(step) - .5) * o.w * .0011, (calm ? Math.cos(t / 6.3) * o.h * .014 : 0) + (rnd(step + 9) - .5) * o.h * .0016)
  let k = inks.get(o); if (!k) inks.set(o, k = inksOf(o.box))
  g.uniform3fv(at.dk, k.dk); g.uniform3fv(at.lt, k.lt)
  g.drawArrays(g.TRIANGLE_STRIP, 0, 4)
  o.out.drawImage(surface, 0, 0)
}

const moving = () => performance.now() < until && !motion.still() && !document.hidden && [...lives].some(o => o.seen)
function loop(now: number) {
  raf = 0
  if (!moving()) { last = 0; return }
  raf = requestAnimationFrame(loop)
  const dt = last ? Math.min(.1, (now - last) / 1000) : FRAME
  if (dt < FRAME * .9) return
  last = now; clock += dt
  for (const o of lives) if (o.seen) { o.hot += (o.want - o.hot) * Math.min(1, dt * 7); draw(o) }
}
function kick() { if (!raf && moving()) raf = requestAnimationFrame(loop) }
function rouse() { until = performance.now() + AWAKE; kick() }
document.addEventListener('visibilitychange', rouse)
motion.subscribe(rouse)
new MutationObserver(() => { for (const o of lives) { inks.delete(o); draw(o) } }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

/** Brings one loaded photo to life inside `box` (which gets .is-live). Returns the clean-up. */
export function wake(box: HTMLElement, img: HTMLImageElement, canvas: HTMLCanvasElement, ops: LiveOp[] = []): () => void {
  const out = canvas.getContext('2d')
  if (!out || !boot() || !gl) return () => {}
  const g = gl, tex = g.createTexture()!
  g.bindTexture(g.TEXTURE_2D, tex)
  g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, img)
  for (const [k, v] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, v)
  const o: Live = { box, canvas, out, tex, w: img.naturalWidth, h: img.naturalHeight, ops, seen: false, hot: 0, want: 0, phase: lives.size * 1.7 }
  lives.add(o); box.classList.add('is-live'); draw(o)
  // the mouse on the story brings the colours back
  const host = box.closest<HTMLElement>('a, button') ?? box
  const enter = () => { o.want = 1; rouse() }, leave = () => { o.want = 0; rouse() }
  host.addEventListener('pointerenter', enter); host.addEventListener('pointerleave', leave)
  const view = new IntersectionObserver(([e]) => { o.seen = e.isIntersecting; if (o.seen) rouse() }, { rootMargin: '80px' }); view.observe(box)
  const size = new ResizeObserver(() => draw(o)); size.observe(box)
  return () => {
    view.disconnect(); size.disconnect()
    host.removeEventListener('pointerenter', enter); host.removeEventListener('pointerleave', leave)
    lives.delete(o); box.classList.remove('is-live')
    if (gl === g) g.deleteTexture(tex)
  }
}
