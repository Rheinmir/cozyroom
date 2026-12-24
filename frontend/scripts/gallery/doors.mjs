// What a door of Trang chủ is made of. Each function gives the css of one kind; S is the selector of the look, p its tuned colours.
// Rules every kind keeps: the picture stays inside, the words stand on --plate, nothing moves, the focus ring stays whole
// (no mask or clip on the door itself), decorations never take a click.
const T = 'S .home-tile', ART = 'S .home-tile:not(.hub-paper) .hub-art'
const drop = 'filter: drop-shadow(0 8px 12px rgba(0, 0, 0, .28));'
const DOORS = ['music', 'paper', 'films', 'books', 'comics', 'notes', 'ai', 'system']
/** Something drawn over the door: a stitch, corners, screws. */
const over = css => `${T}::after { content: ""; position: absolute; z-index: 1; border: 0; border-image: none; pointer-events: none; ${css} }`
const barEdge = (css, h) => `S { --bar-edge: ${css}; --bar-edge-h: ${h}px; }`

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
${over(`inset: 0; background: ${['0 0', '100% 0', '0 100%', '100% 100%'].flatMap(at => [`linear-gradient(var(--c-accent), var(--c-accent)) ${at} / 18px 2px no-repeat`, `linear-gradient(var(--c-accent), var(--c-accent)) ${at} / 2px 18px no-repeat`]).join(', ')};`)}
${barEdge('linear-gradient(90deg, var(--c-accent) 0 64px, var(--c-line-2) 64px)', 2)}`,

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
}
export { DOORS }
