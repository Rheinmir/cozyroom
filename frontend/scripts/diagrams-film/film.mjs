// The film of /system/diagrams, drawn from src/diagrams/model.ts, so it can only show what the page shows.
//   node film.mjs voice            the sentences, read by the local voice (TTS=<python of VieNeu>)
//   node film.mjs look 3,20,41     single pictures into $TMP/look.jpg, and what does not fit
//   node film.mjs make             public/diagrams/film.{mp4,webp,vi.vtt,en.vtt} and src/diagrams/film.gen.ts
// PW_DIR: where playwright is, CHROME: its browser, FILM_TMP: working folder.
import { execFileSync, spawn } from 'node:child_process'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { MODEL, copies, isBack, lanesOf, printOf, wires } from '../../src/diagrams/model.ts'
import { layout, road } from '../../src/diagrams/draw.ts'
import { WORDS } from './words.mjs'

const HERE = import.meta.dirname, FE = path.join(HERE, '../..'), TMP = process.env.FILM_TMP || '/tmp/diagrams-film', FPS = 30, W = 1920, H = 1080
const vi = JSON.parse(fs.readFileSync(path.join(FE, 'src/i18n/vi.json'), 'utf8')).dia, ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a])
const secs = f => +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f])
fs.mkdirSync(TMP, { recursive: true })
const [job, arg] = process.argv.slice(2)

if (job === 'voice') {
  fs.writeFileSync(`${TMP}/in.json`, JSON.stringify(WORDS.map(w => ({ text: w.vi, say: w.say }))))
  execFileSync(process.env.TTS, ['-I', path.join(HERE, 'tts.py'), `${TMP}/in.json`, `${TMP}/raw`], { stdio: ['ignore', 'inherit', 'ignore'], env: { ...process.env, HF_HUB_OFFLINE: '1' } })
  // the silence around a sentence goes away; the pauses are ours
  const quiet = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03'
  let at = .7
  const lines = WORDS.map((w, i) => {
    const n = String(i).padStart(3, '0'), f = `${TMP}/raw/${n}.wav`, o = `${TMP}/raw/${n}s.wav`; ff('-i', f, '-af', `${quiet},areverse,${quiet},areverse,atempo=${process.env.TEMPO || 1.2}`, '-ar', '48000', '-ac', '1', o)
    if (i && w.part !== WORDS[i - 1].part) at += .75
    const l = { at: +at.toFixed(3), sec: +secs(o).toFixed(3), wav: o }; at += l.sec + .38; return l
  })
  const total = +(at + 1.4).toFixed(2); fs.writeFileSync(`${TMP}/time.json`, JSON.stringify({ total, lines }))
  ff(...lines.flatMap(l => ['-i', l.wav]), '-filter_complex', `${lines.map((l, i) => `[${i}]adelay=${Math.round(l.at * 1000)}[a${i}]`).join(';')};${lines.map((_, i) => `[a${i}]`).join('')}amix=inputs=${lines.length}:normalize=0,loudnorm=I=-16:TP=-1.5,apad=whole_dur=${total}[o]`, '-map', '[o]', '-ar', '48000', '-t', String(total), `${TMP}/voice.wav`)
  console.log(`${lines.length} sentences, ${total} s`)
}
else {
const { total, lines } = JSON.parse(fs.readFileSync(`${TMP}/time.json`, 'utf8')), said = WORDS.map((w, i) => ({ ...w, ...lines[i] })), at = p => said.find(w => w.part === p).at

// ── where everything stands ──
const S = 1.6, bl = layout(1080, 80), put = ([x, y]) => [96 + x * S, 226 + y * S]
const scene = MODEL.scenes[0], lanes = lanesOf(scene), LX = i => 250 + i * 236, SY = i => 384 + i * 44
const M = { you: [72, 390, 284, 250], main: [520, 216, 830, 450], side: [1524, 300, 320, 336], net: [520, 776, 830, 128] }
const places = {}
for (const [m, [x, y, w]] of Object.entries(M)) MODEL.parts.filter(p => p.home === m).forEach((p, i) => { const cols = m === 'main' ? 4 : 1, bw = m === 'main' ? 185 : m === 'net' ? 300 : w - 48; places[p.id] = m === 'net' ? [x + w - bw - 24, y + 20, bw, 88] : [x + 24 + (i % cols) * (bw + 14), y + 104 + Math.floor(i / cols) * 112, bw, 98] })
const boxes = MODEL.parts.map(p => { const b = bl.box(p), [x, y] = put([b.left, b.top]), l = lanes.findIndex(q => q.id === p.id); return { id: p.id, name: vi[`p_${p.id}`], n: copies(p), block: [x, y, b.width * S, b.height * S], seq: l < 0 ? null : [LX(l) - 96, 226, 192, 92], dep: places[p.id] } })
const links = bl.lines.map(l => ({ a: l.a, b: l.b, d: road(l.pts.map(put)), mid: put(l.mid), flat: l.pts.length === 2 && l.pts[0][1] === l.pts[1][1], word: vi[`l_${l.a}_${l.b}`] }))
const steps = scene.steps.map(([a, b], i) => ({ a: lanes.findIndex(p => p.id === a), b: lanes.findIndex(p => p.id === b), back: isBack(MODEL.links, a, b), word: vi[`s_${scene.id}_${i + 1}`] }))
const w = wires(), roads = []   // the lines between two machines: straight, one under the other
const across = (k, x1, x2, y0, home) => (w.get(k) ?? []).forEach(([a, b], i) => { const away = MODEL.parts.find(p => p.id === a).home === home; roads.push({ a, b, x1: away ? x1 : x2, x2: away ? x2 : x1, y1: y0 + i * 72, y2: y0 + i * 72, word: vi[`l_${a}_${b}`] }) })
across('main-you', 356, 510, 470, 'you'); across('main-side', 1360, 1514, 392, 'main')
const down = [...(w.get('main-net') ?? []), ...(w.get('net-side') ?? [])]
down.forEach(([a, b], i) => { const side = MODEL.parts.find(p => p.id === a).home === 'side', x = side ? 1674 : 560 + i * 256; roads.push(side ? { a, b, d: `M${x} 646V832Q${x} 840 ${x - 8} 840H1360`, x1: x, x2: x, y1: 730, y2: 750, word: vi[`l_${a}_${b}`] } : { a, b, x1: x, x2: x, y1: 676, y2: 766, word: vi[`l_${a}_${b}`] }) })
const [bx, by, bX, bY] = fs.readFileSync(path.join(FE, 'src/pages/hub/things.gen.ts'), 'utf8').match(/diagrams: \{"box":\[([\d,]+)\],"d":"([^"]+)/)[1].split(',').map(Number)
const D = { total, said: said.map(({ part, lit, lines, all, steps, stranger, pick, at, sec }) => ({ part, lit, lines, all, steps, stranger, pick, at, sec })), at: Object.fromEntries(['room', 'block', 'sequence', 'deploy', 'end'].map(p => [p, at(p)])), boxes, links, steps, lanes: lanes.map((p, i) => LX(i)), roads, M, SY0: SY(0), spot: [(bx + bX) / 2000, (by + bY) / 2000], cast: MODEL.film.map(c => c.parts) }
const url = f => 'file://' + path.join(FE, f), face = (name, file, w) => ['latin', 'vietnamese'].map(s => `@font-face{font-family:${name};font-weight:${w};src:url(${url(`src/fonts/${file}-${s}.woff2`)});${s === 'vietnamese' ? 'unicode-range:U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB' : ''}}`).join('')
const heads = { block: vi.block, sequence: vi.sequence, deploy: vi.deploy }
const html = `<!doctype html><meta charset="utf-8"><style>
${face('Be', 'BeVietnamPro-400', 400)}${face('Be', 'BeVietnamPro-500', 500)}${face('News', 'Newsreader-normal-500', 500)}
*{box-sizing:border-box;margin:0}body{width:${W}px;height:${H}px;overflow:hidden;background:#fbf6e9;color:#22302f;font:500 26px/1.2 Be;position:relative}
body>*{position:absolute}
.h{left:96px;top:70px;font:500 64px/1.1 News;letter-spacing:-.01em}.tabs{right:96px;top:92px;display:flex;gap:36px;font-size:28px;color:#8b8d80}.tabs span{padding-bottom:8px;border-bottom:4px solid transparent}
.box{display:grid;place-content:center;text-align:center;background:#f7ded2;border-radius:6px;padding:6px 8px;text-wrap:balance;left:0;top:0;transform-origin:0 0}.box small{display:block;font:400 22px/1.2 Be}
svg{inset:0;width:${W}px;height:${H}px;overflow:visible}svg path{fill:none;stroke:#7c847b;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
.w{transform:translate(-50%,-50%);background:#fbf6e9;padding:2px 6px;font:400 22px/1.15 Be;text-align:center;max-width:124px}.s{font:400 25px/1 Be;white-space:nowrap}
.m{border:3px solid #b9b7a4;border-radius:10px}.m b{white-space:nowrap;position:absolute;left:24px;top:20px;font-weight:500;font-size:30px}.m small{position:absolute;left:24px;top:58px;font:400 22px/1 Be;color:#5e655d}
#room{inset:0;background:#23312f;overflow:hidden}#room>div{position:absolute;width:1500px;height:1500px;left:210px;top:-210px;background:url(${url('public/looks/room/g-wada.webp')}) center/100%}
#card{transform-origin:0 0;width:640px;background:#fffdf7;border-radius:10px;padding:14px;box-shadow:0 40px 80px -20px #0009}#card i{display:block;height:394px;border-radius:4px;background:url(${url('src/pages/hub/diagrams.svg')}) center/cover}#card b{display:block;padding:16px 8px 6px;font:500 48px/1.1 News}
.mini{top:300px;width:512px}.mini b{display:block;margin-top:26px;font:500 40px/1.2 News}.mini p{margin-top:8px;font:400 26px/1.4 Be;color:#4c554e}.mini div{position:relative;height:300px;background:#fffdf7;border-radius:10px;box-shadow:0 0 0 3px #e2dcc8}.mini u{position:absolute;border-radius:4px;background:#f7ded2}
#no{background:#fbf6e9;border:4px dashed #b4472f;color:#b4472f}#cross path{stroke:#b4472f;stroke-width:10}
</style><div id="stage" style="inset:0"></div><script>const D=${JSON.stringify(D)},HEADS=${JSON.stringify(heads)},ON='${vi.at_you}|${vi.at_main}|${vi.at_side}|${vi.at_net}'.split('|'),ONL='${vi.at_you_line}|${vi.at_main_line}|${vi.at_side_line}|${vi.at_net_line}'.split('|'),CARD=${JSON.stringify(vi.title)};
const $=(h,p=document.body)=>{const t=document.createElement('template');t.innerHTML=h;const e=t.content.firstElementChild;p.append(e);return e},NS='http://www.w3.org/2000/svg'
const c01=x=>x<0?0:x>1?1:x,out=x=>1-(1-c01(x))**3,io=x=>{x=c01(x);return x<.5?4*x**3:1-(-2*x+2)**3/2},mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k),pop=x=>{x=c01(x);const c=1.4;return 1+(c+1)*(x-1)**3+c*(x-1)**2}
const head=$('<div class="h"></div>'),tabs=$('<div class="tabs"><span>Khối</span><span>Trình tự</span><span>Triển khai</span></div>')
const machines=Object.entries(D.M).map(([k,[x,y,w,h]],i)=>$('<div class="m" style="left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px"><b>'+ON[i]+'</b><small>'+ONL[i]+'</small></div>'))
const svg=document.createElementNS(NS,'svg');document.body.append(svg);svg.innerHTML='<defs><marker id="t" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="15" markerHeight="15" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M1 1 9 5 1 9" style="stroke:context-stroke;stroke-width:2"/></marker></defs>'
const P=d=>{const p=document.createElementNS(NS,'path');p.setAttribute('d',d);svg.append(p);p.L=p.getTotalLength();return p}
// a line is drawn by its own length, its head comes when it has arrived; dashed ones are uncovered
const draw=(p,k,o=1,dash)=>{const on=k>0&&o>0;p.style.opacity=on?o:0;if(!on)return;const l=p.L*c01(k);p.style.strokeDasharray=dash?Array.from({length:Math.floor(l/18)},()=>'8 10').join(' ')+' 0 '+p.L*2:l+' '+p.L*2;p.setAttribute('marker-end',k>=1?'url(#t)':'')}
const links=D.links.map(l=>({...l,p:P(l.d),w:$('<div class="w" style="left:'+l.mid[0]+'px;top:'+l.mid[1]+'px'+(l.flat?';transform:translate(-50%,calc(-100% - 9px))':'')+'">'+l.word+'</div>')}))
const laneP=D.lanes.map(x=>P('M'+x+' 322V'+(D.SY0+12*44-14)))
const steps=D.steps.map((s,i)=>{const y=D.SY0+i*44,x1=D.lanes[s.a],x2=D.lanes[s.b],r=Math.min(s.a,s.b)>=5;return{...s,p:P('M'+x1+' '+y+'H'+x2),w:$('<div class="s" style="'+(r?'right:'+(${W}-Math.max(x1,x2)+12):'left:'+(Math.min(x1,x2)+12))+'px;top:'+(y-29)+'px">'+s.word+'</div>')}})
const roads=D.roads.map(r=>({...r,p:P(r.d||'M'+r.x1+' '+r.y1+(r.x1===r.x2?'V'+r.y2:'H'+r.x2)),w:$('<div class="w" style="'+(r.x1===r.x2?'left:'+(r.x1+14)+'px;top:'+(r.y1+r.y2)/2+'px;transform:translate(0,-50%);max-width:200px;white-space:nowrap':'left:'+(r.x1+r.x2)/2+'px;top:'+(r.y1-20)+'px;white-space:nowrap;max-width:none;background:none')+'">'+r.word+'</div>')}))
const boxes=D.boxes.map(b=>({...b,e:$('<div class="box"><span>'+b.name+'</span>'+(b.n?'<small>'+b.n+' bản</small>':'')+'</div>')}))
const no=$('<div class="box" id="no"><span>Ô lạ</span></div>'),cross=$('<svg id="cross"><path d="M0 0L70 70M70 0L0 70"/></svg>')
const keys=['block','seq','dep'],minis=keys.map((k,i)=>{const m=$('<div class="mini" style="left:'+(96+i*608)+'px"><div></div><b>'+[HEADS.block,HEADS.sequence,HEADS.deploy][i]+'</b><p>'+['Vẽ trước. Đặt tên cho mọi ô.','Cũng những ô ấy, theo thứ tự việc.','Cũng những ô ấy, theo từng máy.'][i]+'</p></div>');const g=document.createElementNS(NS,'svg');g.style.cssText='position:absolute;inset:0;width:100%;height:100%';g.innerHTML='<g transform="translate('+(31-96*.258)+' '+((k==='seq'?30:56)-226*.258)+') scale(.258)">'+(k==='block'?D.links.map(l=>l.d):k==='seq'?D.steps.map((s,j)=>'M'+D.lanes[s.a]+' '+(D.SY0+j*44)+'H'+D.lanes[s.b]):D.roads.map(r=>r.d||'M'+r.x1+' '+r.y1+(r.x1===r.x2?'V'+r.y2:'H'+r.x2))).map(d=>'<path style="stroke-width:7;stroke:#a9ab9b" d="'+d+'"/>').join('')+'</g>';m.firstChild.append(g);m.u=D.boxes.map(b=>{const r=b[k];if(!r)return null;const u=$('<u></u>',m.firstChild),q=.258;Object.assign(u.style,{left:(r[0]-96)*q+31+'px',top:(r[1]-226)*q+(k==='seq'?30:56)+'px',width:r[2]*q-4+'px',height:r[3]*q-4+'px'});return u});if(k==='seq')D.lanes.forEach(x=>{const u=$('<u></u>',m.firstChild);Object.assign(u.style,{left:(x-96)*.258+29+'px',top:'54px',width:'3px',height:'210px',background:'#d8cfb8'})});return m})
const room=$('<div id="room"><div></div></div>'),rp=room.firstChild,card=$('<div id="card"><i></i><b>'+CARD+'</b></div>')
const T=D.at,L=D.said,line=f=>L.find(f),mark=(f)=>{const l=line(f);return l?[l.at,l.at+l.sec]:[1e9,1e9]}
const [ln0]=mark(l=>l.lines),stranger=mark(l=>l.stranger),picked=line(l=>l.pick),all=L.filter(l=>l.all)
window.seek=t=>{
  // the room: a slow step towards the thing, the card rises out of it and becomes the first sheet
  const z=1+.55*io((t-1)/3.6),sx=D.spot[0]*1500,sy=D.spot[1]*1500,go=io((t-1)/3.6),gone=c01((t-(T.block-.75))/.5)
  room.style.opacity=1-gone;rp.style.transformOrigin=sx+'px '+sy+'px';rp.style.transform='translate('+(-160*go)+'px,'+(-90*go)+'px) scale('+z+')'
  const ck=out((t-1.9)/.8),cx=210+sx-160*go,cy=-210+sy-90*go;card.style.opacity=c01((t-1.9)/.25)*(1-gone);card.style.transform='translate('+(cx+(110-cx)*ck)+'px,'+(cy+(290-cy)*ck)+'px) scale('+(.12+.88*ck)*(1+.12*gone)+')'
  const cur=t<T.sequence-.5?0:t<T.deploy-.5?1:t<T.end-.5?2:3,name=[HEADS.block,HEADS.sequence,HEADS.deploy,'Ba hình, một bộ khối'][cur],since=t-([T.block,T.sequence,T.deploy,T.end][cur]-.5)
  head.textContent=name;head.style.opacity=gone*c01(since/.4);head.style.transform='translateX('+(1-out(since/.6))*-30+'px)'
  tabs.style.opacity=gone;[...tabs.children].forEach((e,i)=>{const on=i===cur||cur===3;e.style.color=on?'#0b6067':'#8b8d80';e.style.borderColor=on&&cur<3?'#0b6067':'transparent'})
  // which blocks are lit
  const lit=id=>{let k=0;for(const l of L)if(l.lit){const i=l.lit.indexOf(id);if(i>=0){const a=l.at+(i+.1)*l.sec/l.lit.length;k=Math.max(k,c01((t-a)/.25)*(1-c01((t-l.at-l.sec-.15)/.35)))}}for(const l of all)if((l.part==='block')===(t<T.sequence)){const i=D.boxes.findIndex(b=>b.id===id),a=l.at+i*l.sec*.7/14;k=Math.max(k,c01((t-a)/.2)*(1-c01((t-a-.45)/.4)))}return k}
  const toS=T.sequence-.55,toD=T.deploy-.55,toE=T.end-.55
  boxes.forEach((b,i)=>{const inn=pop((t-(T.block-.1)-i*.16)/.45),ks=io((t-toS-i*.03)/.95),kd=io((t-toD-i*.03)/.95);let r=b.seq?mix(b.block,b.seq,ks):b.block;r=mix(kd>0&&!b.seq?b.dep:r,b.dep,kd);let o=c01((t-(T.block-.1)-i*.16)/.2)
    if(!b.seq)o*=1-c01((t-toS)/.35)+c01((t-toD-.45)/.4);o*=1-c01((t-toE)/.35);const s=b.seq||t<toD?Math.max(.01,inn):.9+.1*c01((t-toD-.45)/.4)
    const k=lit(b.id);Object.assign(b.e.style,{opacity:c01(o),width:r[2]+'px',height:r[3]+'px',transform:'translate('+(r[0]+r[2]*(1-s*(1+.015*k))/2)+'px,'+(r[1]+r[3]*(1-s*(1+.015*k))/2)+'px) scale('+s*(1+.015*k)+')',background:'color-mix(in srgb,#0b6067 '+k*100+'%,#f7ded2)',color:k>.5?'#fff':'#22302f',zIndex:k>0?3:1})
    if(b.n)b.e.lastChild.style.cssText='opacity:'+kd+';height:'+26*kd+'px;overflow:hidden'})
  // the lines of the block diagram: those of the story first, the others when lines are spoken of
  const told=L.filter(l=>l.lit&&l.part==='block'),path=[['user','tunnel',told[0],.35],['tunnel','web',told[0],.68],['web','music',told[1],.02],['music','gate',told[1],.3],['gate','store',told[1],.42],['music','disk',told[1],.68]]
  const rest=links.filter(l=>!path.some(p=>p[0]===l.a&&p[1]===l.b)),bo=1-c01((t-toS)/.35)
  links.forEach(l=>{const q=path.find(p=>p[0]===l.a&&p[1]===l.b),a=q?q[2].at+q[3]*q[2].sec:ln0+rest.indexOf(l)*.12;draw(l.p,(t-a)/.5,bo);const hot=q?c01((t-a)/.2)*(1-c01((t-q[2].at-q[2].sec-.2)/.4)):0;l.p.style.stroke=hot>.02?'color-mix(in srgb,#0b6067 '+hot*100+'%,#7c847b)':'';l.p.style.strokeWidth=3+2*hot;l.w.style.opacity=c01((t-Math.max(a+.3,q?ln0+.2:0))/.3)*bo})
  // the sequence
  const so=1-c01((t-toD)/.35);laneP.forEach((p,i)=>{p.style.opacity=t>toS+.6?so*.7:0;const k=out((t-toS-.7-i*.05)/.7);p.style.strokeDasharray=p.L*k+' '+p.L*2;p.style.strokeWidth=2.5})
  steps.forEach((s,i)=>{const l=L.find(l=>l.steps&&i+1>=l.steps[0]&&i+1<=l.steps[1]),n=l.steps[1]-l.steps[0]+1,a=l.at+.25+(i+1-l.steps[0])*(l.sec-.5)/n,k=(t-a)/.42;draw(s.p,k,so,s.back);const hot=c01(k)*(1-c01((t-a-.75)/.4));s.p.style.stroke=hot>.02?'color-mix(in srgb,#0b6067 '+hot*100+'%,#5a635b)':'#5a635b';s.w.style.opacity=c01((t-a-.1)/.25)*so})
  // a block that is in no block diagram: it is sent away
  const nk=pop((t-stranger[0]-.9)/.45),nx=c01((t-stranger[0]-2)/.25),ng=c01((t-stranger[1]+1.6)/.5),NX=1548,NY=780+120*ng**2;Object.assign(no.style,{opacity:c01((t-stranger[0]-.9)/.2)*(1-ng),width:'176px',height:'92px',transform:'translate('+(NX-88*nk)+'px,'+(NY-46*nk)+'px) scale('+Math.max(.01,nk)+')'});cross.style.cssText='opacity:'+nx*(1-ng)+';transform:translate('+(NX+84-35*(1.4-.6*nx))+'px,'+(NY-46-35*(1.4-.6*nx))+'px) scale('+(1.4-.6*nx)+');transform-origin:0 0'
  // the machines
  const mo=c01((t-toD-.3)/.5)*(1-c01((t-toE)/.35));machines.forEach(m=>m.style.opacity=mo);roads.forEach((r,i)=>{const a=T.deploy+1.1+i*.13;draw(r.p,(t-a)/.4,1-c01((t-toE)/.35));r.w.style.opacity=c01((t-a-.2)/.3)*mo})
  // the three sheets side by side
  minis.forEach((m,i)=>{const k=out((t-T.end+.1-i*.55)/.6);m.style.opacity=c01((t-T.end+.1-i*.55)/.3);m.style.transform='translateY('+(1-k)*50+'px)';m.u.forEach((u,j)=>{if(u){const on=D.boxes[j].id===picked.pick?c01((t-picked.at-.55-i*.35)/.25):0;u.style.background='color-mix(in srgb,#0b6067 '+on*100+'%,#f3cdbc)';u.style.boxShadow='0 0 0 '+5*on+'px #0b606733'}})})
}
seek(0)</script>`
fs.writeFileSync(`${TMP}/film.html`, html)
const { chromium } = createRequire(`${process.env.PW_DIR || '.'}/x.js`)('playwright'), open = async () => { const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--allow-file-access-from-files'] }), p = await b.newPage({ viewport: { width: W, height: H } }); p.on('pageerror', e => { console.error('film.html:', e.message); process.exitCode = 1 }); await p.goto(`file://${TMP}/film.html`); await p.evaluate(() => document.fonts.ready); return [b, p] }

if (job === 'look') {
  const [b, p] = await open(), ts = arg === 'ends' ? said.map(w => w.at + w.sec * .97) : arg.split(',').map(Number)
  for (const [i, t] of ts.entries()) {
    const bad = await p.evaluate(t => { seek(t); const on = e => { for (let x = e; x && x !== document.body; x = x.parentElement) if (+getComputedStyle(x).opacity < .9) return false; return true }, R = e => e.getBoundingClientRect(), o = [], all = [...document.querySelectorAll('.box,.w,.s')].filter(on); for (const e of document.querySelectorAll('.box span')) if (on(e) && (R(e).width > R(e.parentElement).width - 4 || R(e).height > R(e.parentElement).height - 4)) o.push(e.textContent + ' too big for its box'); all.forEach((a, i) => { const x = R(a); if (x.left < 0 || x.right > 1920 || x.bottom > 950) o.push(a.textContent + ' off the sheet'); all.slice(i + 1).forEach(b => { const y = R(b); if (x.left < y.right - 2 && y.left < x.right - 2 && x.top < y.bottom - 2 && y.top < x.bottom - 2) o.push(a.textContent + ' over ' + b.textContent) }) }); return o }, t)
    if (bad.length) console.log(t.toFixed(1), bad.join('; ')); await p.screenshot({ path: `${TMP}/l${String(i).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 85 })
  }
  await b.close(); const c = Math.min(3, ts.length); ff('-i', `${TMP}/l%02d.jpg`, '-frames:v', '1', '-vf', `scale=960:-1,tile=${c}x${Math.ceil(ts.length / c)}`, `${TMP}/look.jpg`); for (let i = 0; i < ts.length; i++) fs.rmSync(`${TMP}/l${String(i).padStart(2, '0')}.jpg`)
}
if (job === 'make') {
  const n = Math.ceil(total * FPS), dir = `${TMP}/frames`, OUT = path.join(FE, 'public/diagrams'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir); fs.mkdirSync(OUT, { recursive: true }); let next = 0
  await Promise.all(Array.from({ length: +(process.env.JOBS || 8) }, async () => { const [b, p] = await open(); while (next < n) { const from = next; next += 20; for (let f = from; f < Math.min(from + 20, n); f++) { await p.evaluate(t => seek(t), f / FPS); await p.screenshot({ path: `${dir}/${String(f).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 93 }) } } await b.close() }))
  ff('-framerate', String(FPS), '-i', `${dir}/%05d.jpg`, '-i', `${TMP}/voice.wav`, '-vf', 'scale=1600:-2:flags=lanczos', '-c:v', 'libx264', '-crf', '25', '-preset', 'slow', '-tune', 'animation', '-g', '90', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-ac', '1', '-b:a', '80k', '-movflags', '+faststart', '-t', String(total), `${OUT}/film.mp4`)
  const all = said.find(l => l.lines); ff('-i', `${dir}/${String(Math.floor((all.at + all.sec) * FPS)).padStart(5, '0')}.jpg`, '-vf', 'scale=1280:-2', '-quality', '82', `${OUT}/film.webp`)
  const ts = s => `00:${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(3).padStart(6, '0')}`; for (const l of ['vi', 'en']) fs.writeFileSync(`${OUT}/film.${l}.vtt`, 'WEBVTT\n\n' + said.map(w => `${ts(w.at)} --> ${ts(w.at + w.sec + .3)}\n${w[l]}\n`).join('\n'))
  fs.writeFileSync(path.join(FE, 'src/diagrams/film.gen.ts'), `// made by scripts/diagrams-film/film.mjs, do not edit\nexport const FILM_MADE = { print: '${printOf(MODEL)}', seconds: ${Math.ceil(total)}, lines: ${said.length} }\n`); fs.rmSync(dir, { recursive: true, force: true })
  console.log(`${n} pictures, ${total} s, ${(fs.statSync(`${OUT}/film.mp4`).size / 1e6).toFixed(1)} MB`)
}
}
