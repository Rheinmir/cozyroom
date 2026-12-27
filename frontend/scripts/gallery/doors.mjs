// What a door of Trang chủ is made of. Each function gives the css of one kind; S is the selector of the look, p its tuned colours.
// Rules every kind keeps: the picture stays inside, the words stand on --plate, nothing moves, the focus ring stays whole
// (no mask or clip on the door itself), decorations never take a click.
import fs from 'node:fs'
const T = 'S .home-tile', ART = 'S .home-tile:not(.hub-paper) .hub-art'
const drop = 'filter: drop-shadow(0 8px 12px rgba(0, 0, 0, .28));'
/** The cards with a picture of their own in Studio Mono. */
export const STILLS = 'music films books comics github arxiv top notes forms ai system'.split(' ')
const DOORS = ['music', 'paper', 'films', 'books', 'comics', 'notes', 'ai', 'system']
/** Something drawn over the door: a stitch, corners, screws. */
const over = css => `${T}::after { content: ""; position: absolute; z-index: 1; border: 0; border-image: none; pointer-events: none; ${css} }`
/** A little drawing as a background; COL stands for its colour. */
const svg = (d, w, h, c) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}'>${d.replaceAll('COL', c).replaceAll('"', "'")}</svg>`)}")`
// one short piece in another colour reads as a loading bar that got stuck: an edge is one line or one pattern, end to end
const barEdge = (css, h) => { if (/^linear-gradient\(90deg, [^,]+ 0 \d+px/.test(css)) throw Error(`bar edge: a short dash at one end: ${css}`); return `S { --bar-edge: ${css}; --bar-edge-h: ${h}px; }` }

const WADA = JSON.parse(fs.readFileSync(new URL('./wada.json', import.meta.url), 'utf8'))
/** One combination of the dictionary as it stands on its page: equal bands, one on top of the other. */
const stack = n => { const c = WADA[n]; return `linear-gradient(${c.map(([, h], i) => `${h} ${+(i * 100 / c.length).toFixed(2)}% ${+((i + 1) * 100 / c.length).toFixed(2)}%`).join(', ')})` }
/** Which combination each card carries, by its number in the book. */
const PLATES = { music: 264, films: 309, books: 343, comics: 284, github: 140, arxiv: 330, top: 325, notes: 254, forms: 227, ai: 175, system: 263, diagrams: 161, colors: 315, news: 264 }

export const KINDS = {
  panel: p => `${T} { box-shadow: 0 0 0 1px var(--c-line-2), 0 16px 26px -16px rgba(0, 0, 0, .55); }`,

  // the scene shows through a little: --plate names the colour that is really behind the words
  glass: p => `${T} { background: linear-gradient(150deg, ${p.a('s2', .9)}, ${p.a('s1', .86)}); box-shadow: inset 0 0 0 1px ${p.dark ? 'rgba(255, 255, 255, .24)' : 'rgba(255, 255, 255, .95)'}, inset 0 1.5px 0 rgba(255, 255, 255, ${p.dark ? .38 : 1}), 0 18px 34px -18px rgba(0, 0, 0, .6); }
${ART} { inset: 10px 10px calc(10px + var(--hub-text)); }`,

  slab: p => `S { --fine: inset 0 0 0 2px var(--c-ink); --frame-in: 0px; --paper-top: 12px; }
${T} { padding: 0 12px 10px; border: 3px solid var(--c-ink); box-shadow: 6px 6px 0 ${p.b}; }
${ART} { inset: 0 0 calc(var(--hub-text) + 6px); border-radius: max(0px, var(--door-r) - 3px) max(0px, var(--door-r) - 3px) 0 0; border-bottom: 3px solid var(--c-ink); }
S .place-doors { padding: 0 6px 6px 0; }
S :is(.ui-btn, .home-custom) { box-shadow: 3px 3px 0 ${p.b}, inset 0 0 0 2px var(--c-ink); }
${barEdge('linear-gradient(var(--c-ink), var(--c-ink))', 3)}`,

  // two half circles are punched out where the stub is torn off
  ticket: p => `${T} { --stub: calc(var(--hub-text) + var(--d-in) + 5px); box-shadow: none; ${drop} background:
  radial-gradient(circle 9px at 0 calc(100% - var(--stub)), transparent 97%, var(--plate)) 0 0 / 51% 100% no-repeat, radial-gradient(circle 9px at 100% calc(100% - var(--stub)), transparent 97%, var(--plate)) 100% 0 / 51% 100% no-repeat; }
S .home-tile.hub-paper { --stub: 34px; }
${over('left: 16px; right: 16px; bottom: calc(var(--stub) - 1px); height: 0; border-top: 2px dashed var(--c-line-3);')}
${ART} { inset: var(--d-in) var(--d-in) calc(var(--stub) + 10px); }
@media (max-width: 899px) { ${T} { --hub-text: calc(var(--name) * 1.3 + 9px); } }
${barEdge('repeating-linear-gradient(90deg, var(--c-line-3) 0 7px, transparent 7px 13px)', 2)}`,

  mail: p => `S { --stripe: repeating-linear-gradient(-45deg, ${p.mailA} 0 9px, ${p.plate} 9px 18px, ${p.mailB} 18px 27px, ${p.plate} 27px 36px); --bar-edge: var(--stripe); --bar-edge-h: 6px; --frame-in: 4px; }
${T} { border: 8px solid transparent; background: linear-gradient(var(--plate), var(--plate)) padding-box, var(--stripe) border-box; box-shadow: 0 14px 22px -14px rgba(0, 0, 0, .6); }
@media (max-width: 899px) { ${T} { border-width: 5px; } }
S :is(.ui-sheet:not(.ui-sheet--pop), .dlg) { box-shadow: var(--sh-2), inset 0 6px 0 ${p.mailA}; }`,

  stitch: p => `${T} { background: linear-gradient(165deg, rgba(255, 255, 255, .1), transparent 40%, rgba(0, 0, 0, .14)), var(--plate); box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .3), 0 3px 0 rgba(0, 0, 0, .34), 0 16px 22px -12px rgba(0, 0, 0, .6); }
${over('inset: 5px; border: 2px dashed var(--thread); border-radius: max(0px, var(--door-r) - 5px);')}
S { --thread: ${p.thread}; --frame-in: 15px; --paper-top: 6px; }
@media (max-width: 899px) { S { --frame-in: 11px; } }
${ART} { border-radius: max(2px, var(--door-r) - 14px); }
${barEdge('repeating-linear-gradient(90deg, var(--thread) 0 8px, transparent 8px 14px) 0 0 / 100% 2px no-repeat', 5)}`,

  deco: p => `S { --gilt: ${p.gilt}; --fine: inset 0 0 0 1px var(--gilt), inset 0 0 0 4px var(--c-surface-1), inset 0 0 0 5px var(--gilt); --frame-in: 12px; --paper-top: 8px; }
@media (max-width: 899px) { S { --frame-in: 9px; } }
${T} { box-shadow: inset 0 0 0 1.5px var(--gilt), inset 0 0 0 5px var(--plate), inset 0 0 0 6px var(--gilt), 0 18px 30px -18px rgba(0, 0, 0, .8); }
${over(`inset: 2px; background: ${[['0 0', '135deg'], ['100% 0', '225deg'], ['0 100%', '45deg'], ['100% 100%', '315deg']].map(([at, d]) => `linear-gradient(${d}, var(--gilt) 9px, transparent 9.6px) ${at} / 14px 14px no-repeat`).join(', ')};`)}
${barEdge('linear-gradient(var(--gilt) 1px, transparent 1px 4px, var(--gilt) 4px)', 5)}`,

  neon: p => `S { --tube: var(--c-accent); --fine: inset 0 0 0 1.5px var(--tube); }
${T} { box-shadow: inset 0 0 0 2px var(--tube), inset 0 0 16px -4px var(--tube), 0 0 22px -6px var(--tube); }
S .home-top h1 { text-shadow: 0 0 22px ${p.a('acc', .55)}; }
${barEdge('linear-gradient(var(--c-accent), var(--c-accent))', 2)}`,

  // a string of lamps: every door has the colour of its own
  multi: p => `${KINDS.neon(p)}
${DOORS.map((d, i) => `S .hub-${d} { --tube: ${p.pal[i]}; --c-hover: ${p.pal[i]}; }`).join('\n')}
${barEdge(`radial-gradient(circle, ${p.pal[0]} 2.6px, transparent 3.2px) 0 0 / 88px 7px, radial-gradient(circle, ${p.pal[1]} 2.6px, transparent 3.2px) 22px 0 / 88px 7px, radial-gradient(circle, ${p.pal[2]} 2.6px, transparent 3.2px) 44px 0 / 88px 7px, radial-gradient(circle, ${p.pal[3]} 2.6px, transparent 3.2px) 66px 0 / 88px 7px`, 7)}`,

  // an instrument: a fine line, bright corners, words from the left
  console: p => `${T} { align-items: flex-start; text-align: left; box-shadow: inset 0 0 0 1px var(--c-line-2); }
S { --fine: inset 0 0 0 1px var(--c-line-3); }
${over(`inset: 0; background: ${['0 0', '100% 0', '0 100%', '100% 100%'].flatMap(at => [`linear-gradient(var(--c-accent), var(--c-accent)) ${at} / 18px 2px no-repeat`, `linear-gradient(var(--c-accent), var(--c-accent)) ${at} / 2px 18px no-repeat`]).join(', ')};`)}`,

  pixel: p => `S { --px: var(--c-accent); --frame-in: 6px; --fine: inset 0 0 0 3px var(--c-line-3); }
${T} { margin: 5px; box-shadow: 0 -5px 0 var(--px), 0 5px 0 var(--px), -5px 0 0 var(--px), 5px 0 0 var(--px); }
S .hub-films, S .hub-comics, S .hub-ai { --px: ${p.b}; }
S .hub-pic { image-rendering: pixelated; }
${barEdge('repeating-linear-gradient(90deg, var(--c-accent) 0 10px, transparent 10px 20px)', 5)}`,

  metal: p => `${T} { background: linear-gradient(165deg, rgba(255, 255, 255, .16), transparent 34%, rgba(0, 0, 0, .2)), repeating-linear-gradient(90deg, rgba(255, 255, 255, .022) 0 1px, transparent 1px 3px), var(--plate); box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .6), inset 0 1.5px 0 1px rgba(255, 255, 255, .26), 0 14px 22px -12px rgba(0, 0, 0, .8); }
S { --frame-in: 15px; --paper-top: 8px; }
@media (max-width: 899px) { S { --frame-in: 11px; } }
${over(`inset: 5px; background: ${['0 0', '100% 0', '0 100%', '100% 100%'].map(at => `radial-gradient(circle, rgba(0, 0, 0, .75) 1.2px, ${p.screw} 1.7px 3.6px, rgba(0, 0, 0, .6) 4.1px 4.6px, transparent 5px) ${at} / 10px 10px no-repeat`).join(', ')};`)}
${ART} { box-shadow: 0 0 0 1px rgba(0, 0, 0, .7), 0 1.5px 0 1px rgba(255, 255, 255, .2); border-radius: 3px; }
${barEdge('linear-gradient(rgba(255, 255, 255, .34) 1px, rgba(0, 0, 0, .5) 1px 3px, rgba(255, 255, 255, .12) 3px)', 4)}`,

  poster: p => `S { --frame-in: 0px; --paper-top: 14px; }
${T} { box-shadow: none; }
${DOORS.map((d, i) => `S .hub-${d} { --plate: ${p.pal[i]}; --c-ink: ${p.palInk[i]}; --c-ink-2: ${p.palInk[i]}; --paper-bg: ${p.pal[i]}; --paper-ink: ${p.palInk[i]}; --c-hover: ${p.palInk[i]}; }`).join('\n')}
${ART} { border-radius: var(--door-r) var(--door-r) 0 0; }
${barEdge(`linear-gradient(90deg, ${p.pal.map((c, i) => `${c} ${i * 12.5}% ${(i + 1) * 12.5}%`).join(', ')})`, 5)}`,

  // two inks that do not quite meet
  riso: p => `S { --frame-in: 0px; --paper-top: 14px; }
${T} { background: radial-gradient(circle, ${p.a('acc', .16)} 1.1px, transparent 1.5px) 0 0 / 7px 7px, var(--plate); box-shadow: 0 0 0 2px var(--c-accent), 7px 6px 0 1px ${p.b}; }
S .place-doors { padding: 2px 9px 8px 2px; }
S .hub-name { text-shadow: 2px 1.5px 0 ${p.a('b', .55)}; }
S .home-top h1 { text-shadow: 3px 2px 0 ${p.a('b', .7)}; }
${barEdge(`linear-gradient(var(--c-accent) 3px, ${p.b} 3px)`, 6)}`,

  paper: p => `${T} { background: linear-gradient(150deg, rgba(255, 255, 255, .7), transparent 50%), var(--plate); box-shadow: 0 0 0 1px var(--c-line), 5px 6px 0 -2px ${p.leaf}, 5px 6px 0 -1px var(--c-line-2), 0 18px 24px -14px rgba(0, 0, 0, .5); }
S .home-tile::before { content: ""; position: absolute; z-index: 1; left: 50%; top: -9px; inset-inline-end: auto; bottom: auto; width: 74px; height: 19px; margin-left: -37px; border: 0; border-image: none; background: ${p.a('b', .5)}; transform: rotate(-2.5deg); pointer-events: none; }
S .home-tile:nth-child(even)::before { transform: rotate(3deg); margin-left: -20px; }
${ART} { inset: 12px 12px calc(10px + var(--hub-text)); }`,

  arch: p => `S { --arch: 50% 50% 0 0 / 30% 30% 0 0; --gilt: ${p.gilt}; --paper-top: 24px; }
${T} { border-radius: calc(var(--door-r) * 1.2) calc(var(--door-r) * 1.2) var(--door-r) var(--door-r); box-shadow: inset 0 0 0 1.5px var(--gilt), 0 16px 26px -16px rgba(0, 0, 0, .6); }
${ART} { inset: 12px 12px calc(10px + var(--hub-text)); border-radius: var(--arch); box-shadow: 0 0 0 1.5px var(--plate), 0 0 0 3px var(--gilt); }
S .home-tile.hub-music .hub-art { --arch: 50% 50% 0 0 / 22% 22% 0 0; }
S .home-tile.door-github .hub-art { --arch: 14px 14px 0 0; }
${barEdge('repeating-radial-gradient(circle at 12px 14px, transparent 0 9px, var(--gilt) 9.5px 10.5px, transparent 11px 40px) 0 0 / 24px 8px', 8)}`,

  bubble: p => `${T} { background: linear-gradient(rgba(255, 255, 255, ${p.dark ? .16 : .9}), transparent 42%), var(--plate); box-shadow: inset 0 0 0 1px ${p.dark ? 'rgba(255, 255, 255, .22)' : 'rgba(255, 255, 255, .9)'}, inset 0 2px 1px rgba(255, 255, 255, ${p.dark ? .4 : 1}), inset 0 -10px 16px -10px ${p.a('b', .55)}, 0 18px 28px -16px rgba(0, 0, 0, .6); }
${ART} { inset: 11px 11px calc(9px + var(--hub-text)); border-radius: max(4px, var(--door-r) - 10px); }
${over('left: 15%; right: 15%; top: 4px; height: 6px; border-radius: 999px; background: linear-gradient(90deg, transparent, rgba(255, 255, 255, .6), transparent);')}`,

  leaf: p => `S { --lf: var(--door-r) 5px var(--door-r) 5px; }
S .home-tile:not(.hub-paper) .hub-art { border-radius: max(4px, var(--door-r) - 8px) 2px max(4px, var(--door-r) - 8px) 2px; }
${T} { border-radius: var(--lf); box-shadow: inset 0 0 0 1px var(--c-line-2), 0 18px 26px -16px rgba(0, 0, 0, .6); }
S .home-tile:nth-child(even) { border-radius: 5px var(--door-r) 5px var(--door-r); }
S .home-tile:nth-child(even):not(.hub-paper) .hub-art { border-radius: 2px max(4px, var(--door-r) - 8px) 2px 2px; }
S :is(.home-custom, .ui-btn) { border-radius: 16px 4px 16px 4px; }`,

  // snow lies on the upper edge
  snow: p => `S { --snow: radial-gradient(ellipse 15px 11px at 50% 0, #fff 97%, transparent) 0 6px / 27px 12px repeat-x, linear-gradient(#fff, #fff) 0 0 / 100% 8px no-repeat; }
${T} { box-shadow: inset 0 0 0 1px var(--c-line-2), 0 18px 26px -16px rgba(0, 0, 0, .7); }
${over('left: -3px; right: -3px; top: -6px; height: 19px; border-radius: 10px 10px 0 0; background: var(--snow); filter: drop-shadow(0 2px 2px rgba(10, 50, 80, .4));')}
S { --paper-top: 15px; }
S .place-doors { row-gap: 18px; }
@media (max-width: 899px) { S .place-doors { row-gap: 15px; } }
${barEdge('radial-gradient(ellipse 15px 7px at 50% 0, #fff 97%, transparent) 0 0 / 27px 8px repeat-x', 8)}`,

  stone: p => `${T} { background: linear-gradient(170deg, rgba(255, 255, 255, .1), transparent 30%, rgba(0, 0, 0, .22)), var(--plate); box-shadow: inset 2px 2px 0 rgba(255, 255, 255, .17), inset -3px -3px 0 rgba(0, 0, 0, .36), 0 14px 20px -10px rgba(0, 0, 0, .8); }
S { --frame-in: 12px; }
@media (max-width: 899px) { S { --frame-in: 8px; } }
${ART} { border-radius: max(2px, var(--door-r) - 4px); box-shadow: 0 0 0 1px rgba(0, 0, 0, .5), inset 0 2px 6px rgba(0, 0, 0, .5), 1.5px 2px 0 rgba(255, 255, 255, .14); }
S :is(.home-top h1, .ui-h1, .ui-ph-title, .ui-h2, .room-name, .hub-name, .place-name) { text-shadow: 0 -1px 0 rgba(0, 0, 0, .6), 0 1px 0 rgba(255, 255, 255, .1); }
${barEdge('linear-gradient(rgba(0, 0, 0, .55) 2px, rgba(255, 255, 255, .2) 2px 3px, transparent 3px)', 4)}`,

  velvet: p => `S { --gilt: ${p.gilt}; --fine: inset 0 0 0 1px var(--gilt); --frame-in: 11px; }
@media (max-width: 899px) { S { --frame-in: 7px; } }
${T} { background: radial-gradient(120% 90% at 50% 0, ${p.a('b', .34)}, transparent 70%), var(--plate); box-shadow: 0 0 0 2px var(--gilt), 0 0 0 5px ${p.mix('plate', '#000000', .5)}, 0 0 0 6px var(--gilt), 0 22px 28px -12px rgba(0, 0, 0, .85); }
S .place-doors { gap: 24px; padding: 0 6px 6px; }
@media (max-width: 899px) { S .place-doors { gap: 16px; } ${T} { box-shadow: 0 0 0 1.5px var(--gilt), 0 0 0 4px ${p.mix('plate', '#000000', .5)}, 0 0 0 5px var(--gilt); } }
${barEdge('linear-gradient(var(--gilt) 1px, transparent 1px 3px, var(--gilt) 3px 5px)', 5)}`,

  // the leaf of a flip clock: a hinge on each side, a cut across the picture
  flip: p => `${T} { background: linear-gradient(rgba(255, 255, 255, .13), transparent 50%, rgba(0, 0, 0, .2) 50%, transparent), var(--plate); box-shadow: inset 0 1px 0 rgba(255, 255, 255, .2), 0 0 0 1px #000, 0 3px 0 1px ${p.mix('plate', '#000000', .45)}, 0 16px 22px -10px rgba(0, 0, 0, .8); }
${over(`left: -4px; right: -4px; top: 50%; height: 26px; margin-top: -13px; background: linear-gradient(90deg, #000, ${p.screw} 45%, #000) 0 0 / 8px 100% no-repeat, linear-gradient(90deg, #000, ${p.screw} 45%, #000) 100% 0 / 8px 100% no-repeat;`)}
S .hub-music .hub-art::after { content: ""; position: absolute; left: 0; right: 0; top: 50%; height: 2px; background: #000; }
${barEdge('repeating-linear-gradient(90deg, var(--c-line-3) 0 2px, transparent 2px 12px)', 5)}`,

  // ── the styles of graphic design ──
  // a window under a bent arch, gilt, with a curl in each lower corner
  nouveau: p => `S { --gilt: ${p.gilt}; --frame-in: 13px; --paper-top: 16px; --fine: inset 0 0 0 1.5px var(--gilt); }
@media (max-width: 899px) { S { --frame-in: 10px; } }
${T} { border-radius: 40px 40px 12px 12px / 30px 30px 12px 12px; box-shadow: inset 0 0 0 2px var(--gilt), inset 0 0 0 6px var(--plate), inset 0 0 0 7px ${p.a('acc', .8)}, 0 16px 24px -16px rgba(70, 50, 20, .7); }
${ART} { border-radius: 50% 50% 14px 14px / 38% 38% 12px 12px; box-shadow: 0 0 0 2px var(--plate), 0 0 0 4px var(--gilt); }
S .home-tile.hub-music .hub-art { border-radius: 50% 50% 14px 14px / 28% 28% 12px 12px; }
${over(`left: 11px; right: 11px; bottom: 11px; height: 22px; background: ${svg('<path d="M1 21C3 9 9 3 20 1M2 20C8 12 14 14 13 18S6 19 9 15" fill="none" stroke="COL" stroke-width="1.8" stroke-linecap="round"/>', 22, 22, p.gilt)} 0 0 / 22px 22px no-repeat, ${svg('<g transform="matrix(-1 0 0 1 22 0)"><path d="M1 21C3 9 9 3 20 1M2 20C8 12 14 14 13 18S6 19 9 15" fill="none" stroke="COL" stroke-width="1.8" stroke-linecap="round"/></g>', 22, 22, p.gilt)} 100% 0 / 22px 22px no-repeat;`)}
${barEdge('linear-gradient(var(--gilt) 1px, transparent 1px 3px, var(--gilt) 3px)', 4)}`,

  // a drop of it runs round the edge
  mercury: p => `S { --run: conic-gradient(from 200deg at 38% 30%, #ffffff, #aeb6c6 8%, #2c3140 13%, #f6f8fd 17%, #c3cad8 30%, #ffffff 38%, #6b7386 47%, #1f2430 50%, #ffffff 54%, #b9c1d0 70%, #4a5162 78%, #f2f4fa 82%, #ffffff); --frame-in: 7px; --paper-top: 6px; }
${T} { border: 6px solid transparent; background: linear-gradient(160deg, #ffffff, ${p.plate} 45%) padding-box, var(--run) border-box; box-shadow: 0 0 0 1px rgba(35, 40, 58, .28), 0 18px 26px -14px rgba(35, 40, 58, .7); }
@media (max-width: 899px) { ${T} { border-width: 4px; } }
${ART} { box-shadow: 0 0 0 1px rgba(35, 40, 58, .35), 0 1px 0 1px #ffffff; }
S :is(.ui-btn, .home-custom) { box-shadow: inset 0 1.5px 0 #ffffff, inset 0 -6px 8px -6px rgba(35, 40, 58, .5), 0 0 0 1px rgba(35, 40, 58, .3); }
${barEdge('linear-gradient(90deg, #ffffff, #8790a4 12%, #232838 18%, #f4f6fc 24%, #b4bccb 50%, #ffffff 62%, #2c3140 70%, #dfe4ee 78%, #8790a4)', 4)}`,

  // planes and black lines, no two doors alike
  stijl: p => `S { --k: #141414; --c1: #c9191e; --c2: #f3c71d; --c3: #1c3f94; --frame-in: 0px; --paper-top: 14px; --fine: inset 0 0 0 3px var(--k); }
${T} { border: 5px solid var(--k); padding: 0 8px 8px 8px; box-shadow: none; --one: var(--c1); --two: var(--c2); }
S .home-tile:nth-child(3n + 2) { --one: var(--c2); --two: var(--c3); } S .home-tile:nth-child(3n) { --one: var(--c3); --two: var(--c1); }
${ART} { inset: 0 0 calc(var(--hub-text) + 9px) 29px; border-radius: 0; box-shadow: 0 0 0 5px var(--k); }
${over('inset: 0; background: linear-gradient(var(--k), var(--k)) 0 38% / 24px 5px no-repeat, linear-gradient(var(--one), var(--one)) 0 0 / 24px 38% no-repeat, linear-gradient(var(--two), var(--two)) 100% 100% / 14px 14px no-repeat, linear-gradient(var(--k), var(--k)) 100% 100% / 19px 19px no-repeat;')}
S .home-tile.hub-paper { padding-left: 34px; }
@media (max-width: 899px) { ${T} { border-width: 4px; } ${ART} { left: 19px; bottom: calc(var(--hub-text) + 8px); box-shadow: 0 0 0 4px var(--k); } ${T}::after { background-size: 15px 4px, 15px 38%, 11px 11px, 15px 15px; } S .home-tile.hub-paper { padding-left: 22px; } S .home-tile.hub-paper .hub-name { font-size: min(10.6px, 2.7vw); } }
S :is(.ui-btn, .home-custom) { box-shadow: inset 0 0 0 3px var(--k); }
${barEdge('linear-gradient(90deg, #c9191e 0 18%, #141414 18% 18.6%, #f4f2ec 18.6% 52%, #141414 52% 52.6%, #f3c71d 52.6% 60%, #141414 60% 60.6%, #1c3f94 60.6% 84%, #141414 84%)', 6)}`,

  // a zigzag between the picture and the name, a shadow in the colour of the next one
  confetti: p => `S { --k: #1b1730; --frame-in: 0px; --paper-top: 14px; --fine: inset 0 0 0 2.5px var(--k); --zig: ${svg('<path d="M0 11L7 3L14 11" fill="none" stroke="COL" stroke-width="3"/>', 14, 14, '#1b1730')}; }
${T} { border: 3px solid var(--k); padding: 0 10px 9px; --off: ${p.pal[0]}; box-shadow: 7px 7px 0 var(--off), 7px 7px 0 2.5px var(--k); }
S .home-tile:nth-child(4n + 2) { --off: ${p.pal[1]}; } S .home-tile:nth-child(4n + 3) { --off: ${p.pal[2]}; } S .home-tile:nth-child(4n) { --off: ${p.pal[3]}; }
${ART} { inset: 0 0 calc(var(--hub-text) + 15px); border-radius: calc(var(--door-r) - 3px) calc(var(--door-r) - 3px) 0 0; border-bottom: 3px solid var(--k); }
S .home-tile:not(.hub-paper)::after { content: ""; position: absolute; z-index: 1; border: 0; border-image: none; pointer-events: none; left: 0; right: 0; bottom: calc(var(--hub-text) + 1px); height: 14px; background: var(--zig) 0 0 / 14px 14px repeat-x, linear-gradient(var(--off), var(--off)); }
S .place-doors { gap: 18px; padding: 2px 11px 11px 2px; }
@media (max-width: 899px) { S .place-doors { gap: 15px; } ${T} { box-shadow: 5px 5px 0 var(--off), 5px 5px 0 2px var(--k); } }
S :is(.ui-btn, .home-custom) { box-shadow: 3px 3px 0 ${p.pal[1]}, inset 0 0 0 2.5px var(--k); }
${barEdge(`var(--zig) 0 0 / 14px 12px repeat-x, linear-gradient(90deg, ${p.pal.map((c, i) => `${c} ${i * 25}% ${i * 25 + 25}%`).join(', ')})`, 12)}`,

  // rings that go on outward, as from a stone in water
  rings: p => `S { --g: 5px; --r1: #ff5a1f; --r2: #ffb52e; --r3: #e8357a; --frame-in: 9px; --paper-top: 8px; }
${T} { box-shadow: 0 0 0 var(--g) var(--r1), 0 0 0 calc(var(--g) * 2) var(--r2), 0 0 0 calc(var(--g) * 3) var(--r3); }
S .home-tile:nth-child(even) { --r1: #ff7fb5; --r2: #7a2a9c; --r3: #ffb52e; }
S .place-doors { gap: 40px 38px; padding: 15px; }
@media (max-width: 899px) { S { --g: 3px; } S .place-doors { gap: 24px; padding: 9px; } }
${ART} { border-radius: 58% 42% 46% 54% / 46% 52% 48% 54%; }
S .home-tile:nth-child(even):not(.hub-paper) .hub-art { border-radius: 44% 56% 56% 44% / 54% 44% 56% 46%; }
S :is(.home-top h1, .place-name) { font-weight: 900; }
${barEdge('linear-gradient(#ff5a1f 2px, #ffb52e 2px 4px, #e8357a 4px)', 6)}`,

  // a window of an old desktop
  window: p => `S { --up: inset 1.5px 1.5px 0 #ffffff, inset -1.5px -1.5px 0 #6b52a8, inset 3px 3px 0 #ece2ff, inset -3px -3px 0 #a48fd8; --frame-in: 8px; --paper-top: 26px; }
${T} { box-shadow: var(--up), 0 0 0 1px #24104a, 8px 10px 0 rgba(36, 16, 74, .55); }
${over(`left: 5px; right: 5px; top: 5px; height: 18px; background: ${svg('<g fill="#d6c6ff" stroke="#24104a" stroke-width="1"><path d="M.5 .5h12v12H.5zM14.5 .5h12v12h-12zM30.5 .5h12v12h-12z"/></g><path d="M3 10h6M17.5 3.5h6v6h-6zM33.5 3.5l6 6M39.5 3.5l-6 6" fill="none" stroke="#24104a" stroke-width="1.5"/>', 43, 13, '')} calc(100% - 3px) 50% / 43px 13px no-repeat, linear-gradient(90deg, #ff6ad5, #8a5cff 55%, #4fd8f0);`)}
${ART} { inset: 28px 8px calc(6px + var(--hub-text)); border-radius: 0; box-shadow: 0 0 0 1px #6b52a8, 0 0 0 2px #ffffff; }
@media (max-width: 899px) { ${T} { padding-bottom: calc(var(--d-in) + 4px); } ${T}::after { top: 4px; height: 15px; } ${ART} { inset: 22px 8px calc(4px + var(--hub-text)); } }
S .hub-pic { filter: saturate(1.1) hue-rotate(-8deg); }
S .home-top h1 { text-shadow: 2px 2px 0 rgba(255, 106, 213, .75), 4px 4px 0 rgba(79, 216, 240, .4); }
${barEdge('linear-gradient(90deg, #ff6ad5, #8a5cff, #4fd8f0)', 3)}`,

  // cast brass with a rivet in each corner
  brass: p => `S { --cast: linear-gradient(150deg, #f6d692, #b87c3a 22%, #7a4a20 38%, #dba85c 52%, #8f5a28 70%, #e8bd74 86%, #6e421c); --frame-in: 17px; --paper-top: 14px; --fine: inset 0 0 0 1px #6e421c, inset 0 0 0 3px #d9a45a, inset 0 0 0 4px #3a200e; }
@media (max-width: 899px) { S { --frame-in: 13px; } }
${T} { background: radial-gradient(120% 90% at 50% 0, rgba(255, 210, 140, .12), transparent 60%), var(--plate); box-shadow: 0 0 0 1px #1a0e06, 0 18px 24px -12px rgba(0, 0, 0, .9); }
${over(`inset: 0; border-radius: inherit; background: ${['4px 4px', 'calc(100% - 4px) 4px', '4px calc(100% - 4px)', 'calc(100% - 4px) calc(100% - 4px)'].map(at => `radial-gradient(circle at 38% 34%, #fff0c8 0 .8px, #d9a45a 2px, #6e421c 4.2px, #2a1408 4.6px 5.2px, transparent 5.7px) ${at} / 13px 13px no-repeat`).join(', ')}, linear-gradient(90deg, #8f5a28, #f0c878 40%, #8f5a28) 0 0 / 100% 9px no-repeat, linear-gradient(90deg, #6e421c, #d9a45a 60%, #6e421c) 0 100% / 100% 9px no-repeat, linear-gradient(#e0b066, #7a4a20) 0 0 / 9px 100% no-repeat, linear-gradient(#c08a48, #6e421c) 100% 0 / 9px 100% no-repeat;`)}
${ART} { border-radius: 6px; box-shadow: 0 0 0 1.5px #2a1408, 0 0 0 3.5px #c98f48, 0 0 0 4.5px #2a1408; }
S .hub-pic { filter: sepia(.32) saturate(.95); }
${barEdge('linear-gradient(#f0c878 1px, #b87c3a 1px 3px, #5e3414 3px)', 5)}`,

  // a page stuck to the wall, copied once too often
  taped: p => `S { --frame-in: 14px; --paper-top: 20px; }
@media (max-width: 899px) { S { --frame-in: 11px; } }
${T} { border-radius: 3px 1px 4px 2px; background: radial-gradient(60% 40% at 88% 96%, rgba(80, 58, 28, .26), transparent 70%), radial-gradient(40% 30% at 6% 8%, rgba(80, 58, 28, .2), transparent 70%), var(--plate); box-shadow: 0 0 0 1px rgba(0, 0, 0, .55), 3px 4px 0 -1px #a89c7e, 10px 14px 18px -4px rgba(0, 0, 0, .7); }
S .home-tile::before { content: ""; position: absolute; z-index: 1; left: 50%; top: -9px; inset-inline-end: auto; bottom: auto; width: 82px; height: 21px; margin-left: -41px; border: 0; border-image: none; background: repeating-linear-gradient(90deg, rgba(255, 255, 255, .16) 0 2px, transparent 2px 5px), ${p.a('acc', .86)}; transform: rotate(-3.5deg); pointer-events: none; }
S .home-tile:nth-child(even)::before { background: repeating-linear-gradient(90deg, rgba(255, 255, 255, .14) 0 2px, transparent 2px 5px), #17150f; transform: rotate(4deg); margin-left: -16px; }
${ART} { border-radius: 0; box-shadow: 0 0 0 4px #15130f; }
S .hub-pic { filter: grayscale(.5) contrast(1.25); }
S .hub-art::after { content: ""; position: absolute; inset: 0; background: radial-gradient(circle, rgba(21, 19, 15, .5) 1px, transparent 1.5px) 0 0 / 5px 5px; -webkit-mask: linear-gradient(200deg, transparent 55%, #000); mask: linear-gradient(200deg, transparent 55%, #000); }
${barEdge('repeating-linear-gradient(-45deg, #f0c93c 0 12px, #15130f 12px 24px)', 5)}`,

  // the picture lies at the bottom of a hole cut through three sheets
  layers: p => `S { --l1: #f7c09a; --l2: #e57f64; --l3: #b5434a; --frame-in: 20px; --paper-top: 12px; }
@media (max-width: 899px) { S { --frame-in: 15px; } }
${T} { padding-bottom: calc(var(--frame-in) - 2px); } ${T} { box-shadow: 0 3px 5px rgba(74, 16, 24, .26), 0 16px 26px -10px rgba(74, 16, 24, .5); }
S .home-tile:nth-child(even) { --l1: #b8d8c4; --l2: #6aa892; --l3: #2f6b63; }
${ART} { border-radius: 46% 54% 40% 60% / 24% 20% 26% 22%; box-shadow: 0 0 0 4px var(--l3), 0 0 0 9px var(--l2), 0 0 0 14px var(--l1), 0 2px 7px 14px rgba(74, 16, 24, .34); }
S .home-tile:nth-child(even):not(.hub-paper) .hub-art { border-radius: 54% 46% 58% 42% / 20% 26% 20% 28%; }
@media (max-width: 899px) { ${ART} { box-shadow: 0 0 0 3px var(--l3), 0 0 0 6px var(--l2), 0 0 0 9px var(--l1), 0 2px 6px 9px rgba(74, 16, 24, .34); } }
S .hub-art::after { content: ""; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 9px 13px -3px rgba(40, 6, 12, .6), inset 0 0 0 1px rgba(40, 6, 12, .3); }
${barEdge('linear-gradient(#b5434a 2px, #e57f64 2px 4px, #f7c09a 4px)', 6)}`,

  // red and blue have slipped away from the picture
  glitch: p => `S { --rd: #ff1f5a; --cy: #19f0ff; --fine: inset 0 0 0 1px var(--c-line-3); }
${T} { box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .26), -4px -3px 0 var(--rd), 4px 3px 0 var(--cy); }
${over('left: -9px; right: 5px; top: 27%; height: 9px; background: linear-gradient(90deg, var(--rd) 0 22%, transparent 22% 30%, #ffffff 30% 33%, transparent 33% 62%, var(--cy) 62% 88%, transparent 88%); opacity: .85;')}
S .home-tile:nth-child(even)::after { left: 5px; right: -9px; top: 48%; height: 6px; }
S .hub-art::after { content: ""; position: absolute; inset: 0; background: repeating-linear-gradient(rgba(0, 0, 0, .34) 0 1px, transparent 1px 4px); }
S .hub-pic { filter: saturate(1.25) contrast(1.1); }
S :is(.home-top h1, .hub-name, .place-name, .room-name, .ui-ph-title) { text-shadow: -1.5px 0 rgba(255, 31, 90, .85), 1.5px 0 rgba(25, 240, 255, .7); }
${barEdge('linear-gradient(90deg, #ff1f5a 0 12%, transparent 12% 15%, #19f0ff 15% 21%, var(--c-line-2) 21% 70%, #f5ff3a 70% 72%, var(--c-line-2) 72% 90%, #ff1f5a 90%)', 3)}`,

  // no two doors keep the same rule
  anti: p => `S { --frame-in: 8px; --paper-top: 14px; --fine: inset 0 0 0 3px #111111; }
${[0, 1, 2, 3, 4].map(i => `S .home-tile:nth-child(5n + ${i + 1}) { --plate: ${p.pal[i]}; --c-ink: #141414; --c-ink-2: #141414; --c-hover: #141414; --paper-bg: ${p.pal[i]}; --paper-ink: #141414; ${['border: 4px dashed #111111; border-radius: 0;', 'border: 7px solid #2b2bff; border-radius: 46px 0 46px 0;', 'border: 5px double #111111; border-radius: 0 34px 0 0; box-shadow: 9px -7px 0 #ff2d00;', 'border: 2px solid #111111; border-radius: 0; box-shadow: -8px 8px 0 #111111;', 'border: 9px groove #ff8be4; border-radius: 22px;'][i]} }`).join('\n')}
S .home-tile:nth-child(5n + 2) .hub-name, S .home-tile:nth-child(5n + 4) .hub-name { font-family: "Courier New", monospace; letter-spacing: -.06em; font-weight: 700; }
S .home-tile:nth-child(5n + 1):not(.hub-paper) .hub-name { background: #ff2d00; color: #ffffff; padding: 0 8px; }
S .home-tile:nth-child(5n + 3) .hub-pic { filter: contrast(1.3) saturate(1.6); } S .home-tile:nth-child(5n + 4) .hub-pic { filter: invert(1) hue-rotate(180deg); }
S .place-doors { gap: 20px; padding: 8px 10px 10px 8px; }
@media (max-width: 899px) { S .place-doors { gap: 16px; } }
S .home-top h1 { font-weight: 900; letter-spacing: -.06em; text-decoration: underline wavy #ff2d00 3px; text-underline-offset: 7px; }
S :is(.ui-btn, .home-custom) { box-shadow: 4px 4px 0 #ff2d00, inset 0 0 0 3px #111111; }
${barEdge('repeating-linear-gradient(90deg, #111111 0 16px, #ffffff 16px 32px)', 8)}`,

  // blown up until it shines
  puffy: p => `S { --frame-in: 13px; --paper-top: 10px; }
@media (max-width: 899px) { S { --frame-in: 10px; } }
${T} { background: radial-gradient(130% 70% at 30% 0, rgba(255, 255, 255, .75), transparent 62%), var(--plate); box-shadow: inset 0 3px 5px rgba(255, 255, 255, .95), inset 5px 0 9px -4px rgba(255, 255, 255, .8), inset 0 -12px 18px -7px color-mix(in oklab, var(--plate) 55%, #5a1a6a), inset -6px 0 12px -6px color-mix(in oklab, var(--plate) 62%, #5a1a6a), 0 18px 24px -10px rgba(140, 40, 110, .45); }
${p.pal.map((c, i) => `S .home-tile:nth-child(6n + ${i + 1}) { --plate: ${c}; --c-ink: #2a1026; --c-ink-2: #4a2844; --c-hover: #2a1026; --paper-bg: ${c}; --paper-ink: #2a1026; }`).join('\n')}
${ART} { border-radius: 22px; box-shadow: 0 0 0 3px rgba(255, 255, 255, .6), 0 4px 6px 1px rgba(90, 26, 106, .35); }
${over('left: 20px; top: 6px; width: 46px; height: 9px; border-radius: 999px; background: rgba(255, 255, 255, .95); filter: blur(1.5px); transform: rotate(-4deg);')}
S :is(.ui-btn, .home-custom, .ui-chip) { box-shadow: inset 0 2px 3px rgba(255, 255, 255, .95), inset 0 -5px 8px -3px rgba(168, 23, 95, .32), 0 4px 8px -3px rgba(140, 40, 110, .4); }
${barEdge('linear-gradient(#ffb3d4, #ff7ab8)', 4)}`,

  // a block one can walk round
  cube: p => `S { --frame-in: 7px; --paper-top: 10px; }
${T} { --side: ${p.pal[0]}; --deep: color-mix(in oklab, var(--side) 72%, #101040); background: linear-gradient(135deg, #ffffff, ${p.plate}); box-shadow: inset 0 0 0 1.5px var(--side), ${Array.from({ length: 11 }, (_, i) => `${i + 1}px ${((i + 1) * .58).toFixed(1)}px 0 ${i % 11 > 9 ? 'var(--deep)' : 'var(--side)'}`).join(', ')}, 22px 20px 16px -6px rgba(40, 44, 110, .32); }
S .home-tile:nth-child(4n + 2) { --side: ${p.pal[1]}; } S .home-tile:nth-child(4n + 3) { --side: ${p.pal[2]}; } S .home-tile:nth-child(4n) { --side: ${p.pal[3]}; }
S .place-doors { gap: 22px 24px; padding: 2px 14px 12px 2px; }
@media (max-width: 899px) { S .place-doors { gap: 17px 18px; padding: 0 10px 8px 0; } }
S :is(.ui-btn, .home-custom) { box-shadow: inset 0 0 0 1.5px ${p.pal[0]}, 1px .6px 0 ${p.pal[0]}, 2px 1.2px 0 ${p.pal[0]}, 3px 1.8px 0 ${p.pal[0]}, 4px 2.4px 0 ${p.pal[0]}; }
${barEdge(`repeating-linear-gradient(60deg, ${p.pal[0]} 0 10px, ${p.pal[2]} 10px 20px, ${p.pal[1]} 20px 30px)`, 4)}`,

  // a sheet from the block: a ruled edge, a sky that darkens at the top, the red mark of the maker
  woodblock: p => `S { --nv: ${p.acc}; --frame-in: 12px; --paper-top: 10px; --fine: inset 0 0 0 1.5px var(--nv); }
@media (max-width: 899px) { S { --frame-in: 9px; } }
${T} { background: repeating-linear-gradient(90deg, rgba(120, 90, 40, .05) 0 1px, transparent 1px 4px), var(--plate); box-shadow: inset 0 0 0 2px var(--nv), inset 0 0 0 5px var(--plate), inset 0 0 0 6px var(--nv), 4px 6px 0 -1px rgba(31, 63, 110, .28), 0 16px 20px -14px rgba(60, 40, 10, .7); }
${ART} { border-radius: 0; box-shadow: 0 0 0 1.5px var(--nv); }
S .hub-pic { filter: sepia(.24) saturate(.92) contrast(1.05); }
S .home-tile:not(.hub-paper) .hub-art::after { content: ""; position: absolute; inset: 0; background: linear-gradient(#c8452e, #c8452e) calc(100% - 8px) 8px / 13px 26px no-repeat, linear-gradient(#f6ecd2, #f6ecd2) calc(100% - 6.5px) 6.5px / 16px 29px no-repeat, linear-gradient(rgba(31, 63, 110, .5), transparent 34%); }
${barEdge('repeating-radial-gradient(circle at 12px 13px, transparent 0 4px, var(--nv) 4.5px 5.5px, transparent 6px 8px, var(--nv) 8.5px 9.5px, transparent 10px 40px) 0 0 / 24px 8px', 8)}`,

  // poured, with the marks of the boards and the holes of the ties
  concrete: p => `S { --frame-in: 14px; --paper-top: 14px; }
@media (max-width: 899px) { S { --frame-in: 11px; } }
${T} { background: repeating-linear-gradient(rgba(0, 0, 0, .13) 0 1px, rgba(255, 255, 255, .2) 1px 2px, transparent 2px 24px), linear-gradient(160deg, rgba(255, 255, 255, .22), transparent 40%, rgba(0, 0, 0, .06)), var(--plate); box-shadow: inset 4px 4px 0 rgba(255, 255, 255, .42), inset -5px -5px 0 rgba(0, 0, 0, .2), 11px 11px 0 rgba(30, 28, 24, .42); }
${over(`inset: 7px; background: ${['0 0', '100% 0', '0 100%', '100% 100%'].map(at => `radial-gradient(circle, #45423c 1.8px, rgba(255, 255, 255, .5) 2.2px 2.8px, transparent 3.3px) ${at} / 7px 7px no-repeat`).join(', ')};`)}
${ART} { border-radius: 0; }
S .hub-pic { filter: grayscale(.72) contrast(1.08); } @media (hover: hover) { S .home-tile:hover .hub-pic { filter: none; } }
S .home-tile:not(.hub-paper) .hub-art::after { content: ""; position: absolute; inset: 0; box-shadow: inset 9px 9px 0 rgba(20, 18, 15, .55), inset -2px -2px 0 rgba(255, 255, 255, .3); }
S .place-doors { gap: 22px; padding: 0 12px 12px 0; }
@media (max-width: 899px) { S .place-doors { gap: 17px; } ${T} { box-shadow: inset 3px 3px 0 rgba(255, 255, 255, .42), inset -3px -3px 0 rgba(0, 0, 0, .2), 7px 7px 0 rgba(30, 28, 24, .42); } }
S :is(.home-top h1, .place-name) { font-weight: 900; letter-spacing: -.045em; }
S :is(.ui-btn, .home-custom) { box-shadow: 4px 4px 0 rgba(30, 28, 24, .42), inset 0 0 0 1px rgba(0, 0, 0, .3); }
${barEdge('linear-gradient(rgba(255, 255, 255, .6) 2px, rgba(0, 0, 0, .34) 2px)', 5)}`,

  // the circle, the square, the triangle; each picture is cut by one of them
  shapes: p => `S { --k: #1b1a18; --frame-in: 0px; --paper-top: 14px; --fine: inset 0 0 0 2px var(--k); }
${T} { --hue: ${p.pal[0]}; box-shadow: inset 0 0 0 2px var(--k), inset 0 -9px 0 var(--hue); padding-bottom: 18px; --d-in: 0px; }
S .home-tile:nth-child(3n + 2) { --hue: ${p.pal[1]}; } S .home-tile:nth-child(3n) { --hue: ${p.pal[2]}; }
${ART} { inset: 2px 2px calc(var(--hub-text) + 17px); border-radius: 0 0 clamp(44px, 5vw, 92px) 0; background: var(--hue); }
S .home-tile:nth-child(3n + 2):not(.hub-paper) .hub-art { border-radius: clamp(44px, 5vw, 92px) 0 0 0; } S .home-tile:nth-child(3n):not(.hub-paper) .hub-art { border-radius: 0 clamp(44px, 5vw, 92px) 0 clamp(44px, 5vw, 92px); }
${over(`inset: auto auto 19px 10px; width: 15px; height: 15px; border-radius: 50%; background: var(--hue);`)}
S .home-tile:nth-child(3n + 2)::after { border-radius: 0; } S .home-tile:nth-child(3n)::after { border-radius: 0; background: linear-gradient(to top right, var(--hue) 50%, transparent 50.5%); }
S .home-tile.hub-paper::after { content: none; }
S :is(.home-top h1, .place-name) { font-weight: 800; }
${barEdge(`linear-gradient(90deg, ${p.pal[0]} 0 33.3%, ${p.pal[2]} 33.3% 66.6%, ${p.pal[1]} 66.6%)`, 6)}`,

  // a cabinet on two thin legs
  teak: p => `S { --wood: repeating-linear-gradient(92deg, rgba(60, 24, 6, .2) 0 1px, transparent 1px 5px, rgba(255, 200, 140, .12) 5px 7px, transparent 7px 11px), linear-gradient(100deg, #b8713a, #8f4f24 45%, #a8622e 70%, #7d421c); --leg: #6b3818; --frame-in: 8px; --paper-top: 10px; --fine: inset 0 0 0 1.5px #8f4f24; }
${T} { border: 9px solid transparent; background: linear-gradient(var(--plate), var(--plate)) padding-box, var(--wood) border-box; box-shadow: 0 1px 0 rgba(255, 255, 255, .3) inset, 0 20px 22px -14px rgba(74, 36, 10, .6); }
@media (max-width: 899px) { ${T} { border-width: 6px; } }
S .home-tile::after { content: ""; position: absolute; z-index: 1; border: 0; border-image: none; pointer-events: none; left: 9%; right: 9%; bottom: -24px; height: 15px; background: linear-gradient(105deg, transparent 5px, var(--leg) 5.5px 11px, transparent 11.5px) 0 0 / 18px 100% no-repeat, linear-gradient(-105deg, transparent 5px, var(--leg) 5.5px 11px, transparent 11.5px) 100% 0 / 18px 100% no-repeat; }
S .place-doors { row-gap: 30px; padding-bottom: 16px; }
@media (max-width: 899px) { S .home-tile::after { bottom: -18px; height: 12px; } S .place-doors { row-gap: 24px; padding-bottom: 13px; } }
${ART} { border-radius: 8px 8px 22px 22px / 8px 8px 14px 14px; }
S .hub-pic { filter: sepia(.18) saturate(.95); }
${barEdge('repeating-linear-gradient(92deg, rgba(60, 24, 6, .25) 0 1px, transparent 1px 6px), linear-gradient(90deg, #b8713a, #8f4f24, #a8622e)', 6)}`,

  // the coat of a tiger all round, on white leather
  tiger: p => `S { --coat: ${svg("<path fill='#f8b81c' d='M0 0H48V48H0z'/><path fill='COL' d='M-6 8Q10 -2 30 10Q12 14 -6 8zM22 30Q38 18 56 28Q40 38 22 30zM-2 42Q8 32 20 40Q8 50 -2 42zM34 6Q44 -4 54 2Q46 12 34 6z'/>", 48, 48, '#17130f')} 0 0 / 40px 40px; --frame-in: 6px; --paper-top: 10px; --fine: inset 0 0 0 2px #17130f; }
${T} { border: 9px solid transparent; background: linear-gradient(var(--plate), var(--plate)) padding-box, var(--coat) border-box; box-shadow: inset 0 0 0 2px #17130f, 0 0 0 2px #17130f, 6px 8px 0 1px rgba(23, 19, 15, .85); }
@media (max-width: 899px) { ${T} { border-width: 7px; box-shadow: inset 0 0 0 1.5px #17130f, 0 0 0 1.5px #17130f, 3px 4px 0 1px rgba(23, 19, 15, .85); } }
${ART} { border-radius: 4px; }
${barEdge('var(--coat)', 6)}`,

  // a product picture: one thing on seamless white ground, drawn by scripts/room-art/stills.sh; a second line in thin italics; no colour anywhere.
  // One sheet: the bars are the page itself, nothing drawn between them
  studio: p => `S { --frame-in: 0px; --paper-top: 14px; --fine: inset 0 0 0 1px rgba(20, 20, 24, .08); --bar-edge: none; --bar-edge-h: 0px; --c-line: #ededee; --c-line-2: #dfdfe1; --c-hover: #f3f3f4; }
${T} { --d-in: 0px; background: #fff; box-shadow: 0 0 0 1px rgba(20, 20, 24, .07), 0 1px 2px rgba(20, 20, 24, .05), 0 22px 34px -22px rgba(20, 20, 24, .28); }
${ART} { border-radius: calc(var(--door-r) - 1px) calc(var(--door-r) - 1px) 0 0; background: #e6e6e8 center 42% / cover no-repeat; }
${STILLS.map(k => `S .home-tile.door-${k}:not(.hub-paper) .hub-art, S .recent-art.door-${k} { background-image: url(/looks/studio/${k}.webp); }`).join('\n')}
S :is(${STILLS.map(k => `.door-${k}`).join(', ')}) .hub-art > *, S .recent-art:not(.door-news) > * { display: none; }
S .recent-art { background-size: cover; background-position: center; }
S :is(.link-tile .hub-art, .recent-art, .hub-photo, .hub-lead ~ .hub-pic) { filter: grayscale(1) contrast(1.04); }
S :is(.hub-line, .place-has) { font-family: "Newsreader Sign", var(--font-serif); font-style: italic; font-size: 1.04em; letter-spacing: 0; }
S .home-tile { transition: box-shadow var(--dur-base) var(--ease-out); }
@media (hover: hover) { S .home-tile:hover { transform: none; box-shadow: 0 0 0 1px #202020, 0 1px 2px rgba(20, 20, 24, .05), 0 26px 38px -20px rgba(20, 20, 24, .36); } }
S :is(.home-top h1, .ui-h1, .ui-ph-title, .ui-h2, .room-name, .place-name, .hub-name) { font-weight: 500; letter-spacing: -.03em; }
S :is(.room-bar, .home-top, .app-tabs, .pbar) { background: var(--c-bg); box-shadow: none; border: 0; } S :is(.room-bar, .pbar)::after { content: none; }
S .home-top { background: none; }
S .home-custom, S .room-sign { background: #fff; box-shadow: 0 0 0 1px rgba(20, 20, 24, .08), 0 10px 20px -14px rgba(20, 20, 24, .4); }
S .room-sign { border-radius: 14px; }
S .app-shell[data-home]::after { opacity: 0; }`,

  // a plate of the dictionary: the picture lies on its combination, one colour on top of the other, and the name stands on the paper under it
  swatch: () => `S { --frame-in: 16px; --under: 16px; --paper-top: 14px; --fine: inset 0 0 0 1px rgba(36, 40, 40, .1); --bar-edge: none; --bar-edge-h: 0px; --wada: ${stack(266)}; }
@media (max-width: 899px) { S { --frame-in: 8px; --under: 8px; } }
${Object.entries(PLATES).map(([k, n]) => `S .door-${k} { --wada: ${stack(n)}; }`).join('\n')}
${T} { background: var(--wada) 0 0 / 100% calc(100% - var(--hub-text) - var(--under)) no-repeat, #fffdf7; box-shadow: 0 1px 2px rgba(52, 46, 36, .18), 0 16px 26px -18px rgba(52, 46, 36, .5); }
S .home-tile.hub-paper { background: var(--wada) 0 0 / 100% 12px no-repeat, #fffdf7; padding-top: 24px; }
${ART} { inset: var(--frame-in) var(--frame-in) calc(var(--hub-text) + var(--under) + var(--frame-in)); border-radius: 1px; box-shadow: 0 0 0 3px #fffdf7; }
/* the plates of the scene keep their printed colours */
S .app-shell[data-home]::after { content: none; }`,

  // a printed blend: the strong colour comes down from the top and is gone where the words begin; a little grain, as on paper
  blend: p => `S { --g: ${p.g[0]}, ${p.g[1]} 26%, ${p.g[2]} 54%, ${p.g[3]}; --grain: url("data:image/svg+xml,${encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .9 0 0 0 -.36'/></filter><rect width='140' height='140' filter='url(#n)' opacity='.3'/></svg>")}"); --frame-in: 13px; --paper-top: 12px; }
@media (max-width: 899px) { S { --frame-in: 9px; } }
${T} { background: var(--grain), linear-gradient(180deg, ${p.g[0]}, ${p.g[1]} 30%, ${p.g[2]} 58%, var(--plate) calc(100% - var(--hub-text) - 6px)); box-shadow: inset 0 0 0 1px ${p.dark ? 'rgba(255, 255, 255, .18)' : 'rgba(255, 255, 255, .5)'}, 0 2px 3px rgba(0, 0, 0, .12), 0 18px 30px -16px ${p.dark ? 'rgba(0, 0, 0, .7)' : p.a('ink', .5)}; }
S .home-tile.hub-paper { background: var(--grain), linear-gradient(180deg, ${p.g[1]}, var(--plate) 46px); }
${ART} { border-radius: max(4px, calc(var(--door-r) - 8px)); box-shadow: 0 6px 14px -6px rgba(0, 0, 0, .45); }
/* nothing in the scene competes with the room, so the veil over it is thin */
S .app-shell[data-home]::after { opacity: .28; }
${barEdge('linear-gradient(90deg, var(--g))', 4)}`,
}
export { DOORS }
