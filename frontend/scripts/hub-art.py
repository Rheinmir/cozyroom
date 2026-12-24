# Draws the five door pictures (own drawings, no outside pictures). Out: src/pages/hub/*.svg
import math,random,sys
O=sys.argv[1]; random.seed(7)
f=lambda x:f'{x:.1f}'.rstrip('0').rstrip('.')
def svg(n,body,defs='',w=480,h=300): open(f'{O}/{n}.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" preserveAspectRatio="xMidYMid slice"><defs>{defs}</defs>{body}</svg>')
def rays(cx,cy,r0,r1,n,jit=.5,w=.5):
    d=''
    for i in range(n):
        a=2*math.pi*(i+random.uniform(-jit,jit)*.6)/n; s=math.pi/n*w*random.uniform(.5,1.2); q=r0*random.uniform(.85,1.35)
        d+=f'M{f(cx+q*math.cos(a))} {f(cy+q*math.sin(a))}L{f(cx+r1*math.cos(a-s))} {f(cy+r1*math.sin(a-s))}L{f(cx+r1*math.cos(a+s))} {f(cy+r1*math.sin(a+s))}z'
    return d
# ---- Truyện tranh: three slanted manga panels
I='#1b1700'
def eye(x,y,m=1):
    return f'''<g transform="translate({x} {y}) scale({m} 1)"><path d="M-36 4C-30-22 20-30 36-2 32 20 6 32-14 28-28 24-35 16-36 4z" fill="#fff"/><ellipse cx="2" cy="3" rx="18" ry="24" fill="#2c7da0"/><path d="M-16-6A18 24 0 0 1 20-6L20 0C8-6-6-6-16 0z" fill="#123c50"/><ellipse cx="2" cy="4" rx="8" ry="12" fill="{I}"/><ellipse cx="-5" cy="-7" rx="6" ry="8" fill="#fff"/><circle cx="10" cy="14" r="3.4" fill="#fff"/><path d="M-42 8C-36-26 18-40 44-6L38 0C20-24-20-20-34 6z" fill="{I}"/><path d="M-30 26C-14 36 14 34 30 18" fill="none" stroke="{I}" stroke-width="3" stroke-linecap="round"/><path d="M-40-34C-14-54 22-52 46-32L42-24C18-40-12-42-38-26z" fill="{I}"/></g>'''
city=''.join(f'M{x} 300V{y}h{w}V300z' for x,y,w in [(150,206,24),(176,182,20),(198,214,26),(226,170,16),(244,196,30),(276,176,22),(300,210,30)])
win=''.join(f'<rect x="{x}" y="{y}" width="3.6" height="5"/>' for x in range(154,326,9) for y in range(190,300,13) if random.random()<.34)
p1='M10 14H172L128 286H10z';p2='M186 14H352L308 286H142z';p3='M366 14H470V286H322z'
bx,by=404,146;pts=''.join(('L' if i else 'M')+f'{f(bx+(78 if i%2 else 46)*random.uniform(.92,1.12)*math.cos(i*math.pi/11)*.86)} {f(by+(98 if i%2 else 58)*random.uniform(.92,1.1)*math.sin(i*math.pi/11))}' for i in range(22))+'z'
hero='''<g transform="translate(250 128) rotate(-14)"><path d="M-6-24C-46-22-78-2-104 34-82 28-70 34-58 46-46 34-32 36-22 44-14 24-6 6 6-8z" fill="#e4572e" stroke="#1b1700" stroke-width="3.500" stroke-linejoin="round"/><path d="M-10-20C2-26 14-22 18-12L52-30 58-22 22 4 16 30 44 44 38 54 4 42-8 74-20 70-12 28z" fill="#1b1700"/><circle cx="16" cy="-34" r="14" fill="#1b1700"/><path d="M4-42C-4-56-14-54-20-60-8-64 2-62 8-58 14-68 24-68 32-64 26-58 28-52 30-44z" fill="#1b1700"/><path d="M14-36l14-4M18-30l11 0" stroke="#fff" stroke-width="3"/></g>'''
svg('comics',f'''<rect width="480" height="300" fill="#f2d34b"/>
<g clip-path="url(#a)"><rect width="200" height="300" fill="#fbe3cf"/><path d="M0 0H190L176 60C150 40 140 78 116 52 104 88 84 46 66 74 54 60 34 92 22 66 14 84 4 88 0 90z" fill="#e4572e" stroke="{I}" stroke-width="3.500"/>{eye(48,150)}{eye(124,146,-1)}<path d="M84 178l-5 14 8 2" fill="none" stroke="{I}" stroke-width="3" stroke-linecap="round"/><path d="M70 220c10 8 24 8 34-2" fill="none" stroke="{I}" stroke-width="4" stroke-linecap="round"/><path d="M12 182l12-10M20 188l12-10M28 193l10-9" stroke="#e4572e" stroke-width="3"/></g>
<g clip-path="url(#b)"><rect x="130" width="230" height="300" fill="#2c7da0"/><circle cx="290" cy="84" r="52" fill="#fff6cf"/><rect x="130" width="230" height="300" fill="url(#d)"/><path d="{city}" fill="#0e2f3f"/><g fill="#f2d34b">{win}</g>{hero}</g>
<g clip-path="url(#c)"><rect x="310" width="170" height="300" fill="#f0a202"/><path d="{rays(bx,by,60,260,26,.3,.9)}" fill="#fff"/><path d="{pts}" fill="#e4572e" stroke="{I}" stroke-width="4" stroke-linejoin="round"/><g transform="translate({bx} {by+15}) rotate(-12) scale(.86 1)" font-family="Impact,'Arial Black','Helvetica Neue',sans-serif" font-weight="900" font-size="46" text-anchor="middle" stroke-linejoin="round"><text stroke="{I}" stroke-width="10" fill="{I}">BÙM!</text><text fill="#fff">BÙM!</text></g></g>
<g fill="none" stroke="{I}" stroke-width="5" stroke-linejoin="round"><path d="{p1}"/><path d="{p2}"/><path d="{p3}"/></g>''',
f'<clipPath id="a"><path d="{p1}"/></clipPath><clipPath id="b"><path d="{p2}"/></clipPath><clipPath id="c"><path d="{p3}"/></clipPath><pattern id="p" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="4.500" cy="4.500" r="2.300" fill="#fff"/></pattern><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset=".2" stop-color="#fff" stop-opacity="0"/><stop offset=".85" stop-color="#fff"/></linearGradient><mask id="m"><rect width="480" height="300" fill="url(#g)"/></mask><pattern id="d" width="480" height="300" patternUnits="userSpaceOnUse"><rect width="480" height="300" fill="url(#p)" mask="url(#m)" opacity=".5"/></pattern>')
# ---- Ghi chú: a desk seen from above
def scr(x,y,w,s=1,c='#31456e'):
    d=f'M{x} {y}';q=x
    while q<x+w:
        k=random.uniform(5,9)*s
        if random.random()<.16: q+=6*s; d+=f'M{f(q)} {y}'; continue
        h=random.choice([5,5,6,13])*s; d+=f'q{f(k*.1)} {f(-h)} {f(k*.5)} {f(-h)}t{f(k*.12)} {f(h*.7)}q{f(k*.1)} {f(h*.4)} {f(k*.4)} {f(h*.3 if h<9 else h*.3)}'; q+=k*1.05
    return f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{2.2*s}" stroke-linecap="round" stroke-linejoin="round"/>'
def box(x,y,on): return f'<rect x="{x}" y="{y}" width="14" height="14" rx="3" fill="none" stroke="#31456e" stroke-width="2.200"/>'+(f'<path d="M{x+2} {y+6}l5 6 11-15" fill="none" stroke="#d1472f" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round"/>' if on else '')
rule=''.join(f'<path d="M0 {y}H210" stroke="#cbd9e8" stroke-width="1.200"/>' for y in range(34,270,25))
svg('notes',f'''<rect width="480" height="300" fill="#e9a491"/><rect width="480" height="300" fill="url(#l)"/>
<g transform="translate(62 18) rotate(-5)" filter="url(#s)"><path d="M0 0H210V268H0z" fill="#fffdf7"/>{rule}<path d="M30 0V268" stroke="#eba39a" stroke-width="1.500"/><g>{scr(44,54,96,1.25,"#1f2d4d")}<path d="M44 62c30 5 66 4 92-1" fill="none" stroke="#d1472f" stroke-width="2.500" stroke-linecap="round"/>{box(42,72,1)}{scr(66,84,112)}{box(42,97,1)}{scr(66,109,84)}{box(42,122,0)}{scr(66,134,126)}{box(42,147,0)}{scr(66,159,70)}{scr(44,196,140)}{scr(44,221,110)}</g></g>
<g transform="translate(292 34) rotate(8)" filter="url(#s)"><path d="M0 0H122V138H0z" fill="#fff"/><path d="M9 9H113V103H9z" fill="#8cc3d8"/><circle cx="84" cy="36" r="12" fill="#fff3c4"/><path d="M9 86l28-38 20 24 14-16 42 40V103H9z" fill="#3e6f63"/><path d="M37 48l10 12-7 4-6-5-7 6z" fill="#fff"/><path d="M9 94c24-10 60-6 104 0v9H9z" fill="#2c5148"/>{scr(26,124,62,.9)}<path d="M36-12h48v22H36z" fill="#f4d35e" opacity=".86" transform="rotate(-3 60 0)"/></g>
<g transform="translate(276 184) rotate(-7)" filter="url(#s)"><path d="M0 0H104V74L86 96H0z" fill="#ffe07a"/><path d="M104 74L86 96 84 76z" fill="#e0b941"/>{scr(14,30,70,1.05,"#4a3507")}{scr(14,52,58,1.05,"#4a3507")}</g>
<g transform="translate(398 292) rotate(-62)" filter="url(#s)"><path d="M0-8H150V8H0z" fill="#2f5d50"/><path d="M0-3H150V3H0z" fill="#3f7a69"/><path d="M150-8L176 0 150 8z" fill="#f0cfa2"/><path d="M168-2.500L176 0 168 2.500z" fill="#222"/><path d="M-8-8H0V8H-8z" fill="#c9c9c9"/><path d="M-24-8H-8V8H-24q-5-8 0-16z" fill="#d1472f"/></g>''',
'<filter id="s" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="2" dy="7" stdDeviation="6" flood-color="#5a1c0c" flood-opacity=".38"/></filter><radialGradient id="l" cx=".2" cy="0" r="1.100"><stop stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#b85f48" stop-opacity=".25"/></radialGradient>')
# ---- Trợ lý AI: a small robot listening to a record in a green room
gro=''.join(f'<circle r="{r}" fill="none" stroke="#2c5b4b" stroke-width="1"/>' for r in range(26,62,5))
svg('ai',f'''<rect width="480" height="300" fill="#8fc0ad"/><circle cx="318" cy="120" r="150" fill="#b9dccc"/><circle cx="318" cy="120" r="104" fill="#d9eee3"/>
<path d="M0 236H480V300H0z" fill="#3b7562"/><path d="M0 236H480V243H0z" fill="#28584a"/>
<g transform="translate(140 206)"><path d="M-66 14H66V34H-66z" fill="#7a4a26"/><path d="M-66 14H66V20H-66z" fill="#a0673a"/><g transform="scale(1 .3)"><circle r="62" fill="#122c24"/>{gro}<circle r="19" fill="#e9a43a"/><circle r="3.500" fill="#122c24"/></g><path d="M74 2V-16L30-6" fill="none" stroke="#e8efe9" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="74" cy="6" r="8" fill="#e8efe9"/></g>
<g transform="translate(318 0)"><path d="M0 52V26" stroke="#1d4538" stroke-width="6"/><circle cy="22" r="9" fill="#f0a13a"/><circle cx="-3" cy="19" r="3" fill="#fff" opacity=".7"/><rect x="-74" y="50" width="148" height="112" rx="42" fill="#f7fbf8"/><path d="M-74 104V92a42 42 0 0 1 42-42H32a42 42 0 0 1 42 42v12c-30-26-118-26-148 0z" fill="#fff"/><rect x="-54" y="72" width="108" height="64" rx="28" fill="#0f3a2d"/><g fill="none" stroke="#8ff0c6" stroke-width="7" stroke-linecap="round"><path d="M-32 104q9-14 18 0M14 104q9-14 18 0"/><path d="M-8 119q8 7 16 0" stroke-width="4.500"/></g><path d="M-78 98C-78 24 78 24 78 98" fill="none" stroke="#e4572e" stroke-width="11"/><rect x="-92" y="82" width="26" height="52" rx="12" fill="#e4572e"/><rect x="66" y="82" width="26" height="52" rx="12" fill="#e4572e"/><path d="M-14 160H14V176H-14z" fill="#1d4538"/><path d="M-52 236V206a34 34 0 0 1 34-34H18a34 34 0 0 1 34 34V236z" fill="#f7fbf8"/><circle cy="206" r="13" fill="#f0a13a"/><path d="M-4 199l11 7-11 7z" fill="#fff"/><path d="M-50 200C-84 206-92 184-100 172" fill="none" stroke="#e3efe8" stroke-width="15" stroke-linecap="round"/><path d="M50 200C76 210 84 222 76 236" fill="none" stroke="#e3efe8" stroke-width="15" stroke-linecap="round"/></g>
<g fill="#1d4538"><path d="M176 122v-34l24-6v32a9 7 0 1 1-5-6V94l-14 4v26a9 7 0 1 1-5-6z"/><path d="M226 74v-22h4c1 8 9 9 8 18-2-5-5-6-8-6v13a7 5.500 0 1 1-4-5z"/></g>''')
# ---- Hệ thống: a small server rack at night
leds=''
rack=''
for i,y in enumerate(range(34,250,44)):
    rack+=f'<rect x="150" y="{y}" width="190" height="38" rx="4" fill="#2a3038"/><rect x="150" y="{y}" width="190" height="2" fill="#4a535f"/>'
    for j in range(4): rack+=f'<rect x="{160+j*27}" y="{y+8}" width="23" height="22" rx="2" fill="#171b20"/>'+''.join(f'<path d="M{163+j*27} {y+13+k*5}h17" stroke="#343c46" stroke-width="1.600"/>' for k in range(3))
    for j in range(5):
        c=['#58e08a','#58e08a','#58e08a','#ffb03a','#4db4ff'][(i*3+j*2)%5]; leds+=f'<circle cx="{278+j*12}" cy="{y+13}" r="6" fill="{c}" opacity=".22"/><circle cx="{278+j*12}" cy="{y+13}" r="2.600" fill="{c}"/>'
    rack+=f'<rect x="273" y="{y+23}" width="56" height="5" rx="2.500" fill="#171b20"/><rect x="273" y="{y+23}" width="{[38,22,46,30,15][i]}" height="5" rx="2.500" fill="#4db4ff"/>'
graph='M362 118l12-8 11 5 12-24 12 12 13-20 12 9 14-26'
svg('system',f'''<rect width="480" height="300" fill="#14181d"/><rect width="480" height="300" fill="url(#g)"/>
<path d="M0 262H480V300H0z" fill="#0c0f12"/><rect x="138" y="20" width="214" height="246" rx="8" fill="#1b2026" stroke="#3b444f" stroke-width="3"/>{rack}{leds}<path d="M150 266v10M340 266v10" stroke="#3b444f" stroke-width="10"/>
<g fill="none" stroke-width="5" stroke-linecap="round"><path d="M352 212c40 4 30 52 74 54h60" stroke="#ff7a4d"/><path d="M352 226c26 4 22 48 60 50h70" stroke="#4db4ff"/><path d="M138 200c-34 4-24 62-70 66H-6" stroke="#58e08a"/></g>
<g transform="translate(-6 10)"><rect x="352" y="42" width="112" height="86" rx="7" fill="#0b1a22" stroke="#4a535f" stroke-width="4"/><path d="{graph}V118z" fill="#4db4ff" opacity=".2"/><path d="{graph}" fill="none" stroke="#7fd0ff" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><path d="M396 130h24v14h-24z" fill="#4a535f"/><path d="M360 144h130v8H360zM384 152l-12 26M452 152l-12 26" stroke="#4a535f" stroke-width="4" fill="#6b4a30"/></g>
<g transform="translate(66 226)"><path d="M-30 36C-40 6-26-18-2-20 22-20 38 4 30 36z" fill="#e8ddc8"/><path d="M-22-10L-26-40-8-26C-2-28 6-28 10-26L26-40 24-8C26 12-22 12-22-10z" fill="#e8ddc8"/><path d="M-22-32l2 14 8-7zM22-32l-2 14-8-7z" fill="#e59a86"/><path d="M-12-11q4 4 8 0M6-11q4 4 8 0" fill="none" stroke="#3a2f22" stroke-width="2.400" stroke-linecap="round"/><path d="M-2-4h5l-2.500 3z" fill="#c9675a"/><path d="M28 32c26 2 30-22 16-30" fill="none" stroke="#e8ddc8" stroke-width="9" stroke-linecap="round"/><path d="M-18 34v-12M0 34v-10M16 34v-12" stroke="#c9b998" stroke-width="2.500" stroke-linecap="round"/></g>''',
'<radialGradient id="g" cx=".52" cy=".35" r=".7"><stop stop-color="#31506b"/><stop offset="1" stop-color="#14181d" stop-opacity="0"/></radialGradient>')
# ---- Nhật Báo: an engraving, everything is lines of ink
K='#1a1814'
def hatch(cx,cy,rx,ry,n,shade):  # curved lines inside an ellipse, thicker where it is darker
    d=''
    for i in range(1,n):
        u=-1+2*i/n; hw=math.sqrt(1-u*u)
        x0,x1=cx-rx*hw,cx+rx*hw; y=cy+ry*u; seg=16
        up=[];dn=[]
        for s in range(seg+1):
            v=s/seg; x=x0+(x1-x0)*v; yy=y+6*math.sin(math.pi*v)*(1 if u>0 else -.2); t=shade((x-cx)/rx,u)*ry/n*1.7
            up.append((x,yy-t/2)); dn.append((x,yy+t/2))
        d+='M'+'L'.join(f'{f(a)} {f(b)}' for a,b in up+dn[::-1])+'z'
    return d
sh=lambda a,b:max(.05,min(.95,.34+.5*a+.22*b+(.26 if math.sin(math.asin(max(-1,min(1,a)))*6+.6)>.35 else -.1)))
sky=''.join(f'M{f(random.uniform(0,60))} {y}H{f(random.uniform(150,175)+20*math.sin(y/19))}M{f(random.uniform(300,330)+16*math.sin(y/23))} {y}H{f(random.uniform(420,480))}' for y in range(8,196,5))
def cloud(x,y,s): return f'<g transform="translate({x} {y}) scale({s})"><path d="M-60 16C-80 14-78-8-56-8-54-30-24-34-14-18-2-34 30-28 28-8 52-14 66 14 40 16z" fill="#fbf8ef" stroke="{K}" stroke-width="{1.8/s:.2f}"/><path d="M-50 10H30M-40 5H-8M8 5H44M-30 0H-14" stroke="{K}" stroke-width="1.100"/></g>'
hill=lambda b,a,p,q:lambda x:b-a*math.sin(x/p+q)
hl=''
for fn,n,g in [(hill(236,16,70,.4),16,5),(hill(258,14,56,2.6),12,4.4)]:
    P=' '.join(f'{x} {f(fn(x))}' for x in range(0,481,12)); hl+=f'<path d="M{P} 480 300 0 300z" fill="#fbf8ef" stroke="{K}" stroke-width="1.800"/>'
    for i in range(1,n): hl+='<path d="M'+' '.join(f'{x} {f(fn(x)+i*g*(1+.25*math.sin(x/37+i)))}' for x in range(0,481,12))+f'" fill="none" stroke="{K}" stroke-width="{f(.6+.9*(i%3==0))}"/>'
house=''.join(f'<g transform="translate({x} {y}) scale({s})"><path d="M-14 0V-16L0-28 14-16V0z" fill="#fbf8ef" stroke="{K}" stroke-width="1.800"/><path d="M-18-13L0-29 18-13" fill="none" stroke="{K}" stroke-width="3"/><path d="M2-1V-12H9V-1zM-9-12h6v6h-6z" fill="{K}"/><path d="M4-20l0-4M8-17l0-6" stroke="{K}"/></g>' for x,y,s in [(92,246,.9),(116,250,1.1),(144,247,.8),(372,262,1),(398,258,.85)])
svg('paper',f'''<rect width="480" height="300" fill="#fbf8ef"/><path d="{sky}" stroke="{K}" stroke-width="1" opacity=".7"/>{cloud(92,88,1)}{cloud(392,60,.8)}{cloud(404,150,1.05)}{hl}{house}
<path d="M178 100C178 26 302 26 302 100 302 146 262 160 256 190H224C218 160 178 146 178 100z" fill="#fbf8ef" stroke="{K}" stroke-width="2.400"/><g clip-path="url(#b)"><path d="{hatch(240,108,64,86,40,sh)}" fill="{K}"/><path d="M240 44C214 60 212 150 232 190M240 44C266 60 268 150 248 190M240 44C190 66 190 140 224 190M240 44C290 66 290 140 256 190" fill="none" stroke="{K}" stroke-width="1.600"/><path d="M176 104c26 16 102 16 128 0v14c-26 16-102 16-128 0z" fill="#fbf8ef" stroke="{K}" stroke-width="1.600"/><path d="M186 113l6 7 6-4 6 8 6-5 6 7 6-5 6 7 6-5 6 7 6-5 6 6 6-6 6 5 6-7 6 5 6-8 6 4 5-6" fill="none" stroke="{K}" stroke-width="1.800"/></g>
<path d="M224 190L230 212M256 190L250 212M240 190V212" stroke="{K}" stroke-width="1.500"/><path d="M227 212H253L250 234H230z" fill="#fbf8ef" stroke="{K}" stroke-width="2"/><path d="M229 217H252M229 222H251M230 227H250M235 212V234M240 212V234M245 212V234" stroke="{K}" stroke-width="1"/><path d="M225 211H255" stroke="{K}" stroke-width="4" stroke-linecap="round"/><path d="M236 211v-7a4 4 0 1 1 8 0v7z" fill="{K}"/><circle cx="240" cy="199" r="3.400" fill="{K}"/>
<path d="M326 96q7-8 11 0 5-8 12 0M340 116q5-6 8 0 4-6 9 0M136 150q6-7 10 0 4-7 11 0" fill="none" stroke="{K}" stroke-width="2" stroke-linecap="round"/>''','<clipPath id="b"><path d="M178 100C178 26 302 26 302 100 302 146 262 160 256 190H224C218 160 178 146 178 100z"/></clipPath>')
# ---- Nhật Báo's other pages, small doors of the Window: GitHub (what climbs), arXiv (fresh papers), Top 10 (the podium)
star=lambda x,y,r,c:'<path fill="%s" d="M%sz"/>'%(c,'L'.join(f'{f(x+(r if i%2==0 else r*.44)*math.sin(i*math.pi/5))} {f(y-(r if i%2==0 else r*.44)*math.cos(i*math.pi/5))}' for i in range(10)))
bars=''.join(f'<rect x="{70+i*62}" y="{252-h}" width="42" height="{h+60}" rx="5" fill="{c}"/>' for i,(h,c) in enumerate([(46,'#2f6f7e'),(74,'#3b8a8c'),(66,'#3b8a8c'),(112,'#e9a23b'),(150,'#e9a23b'),(196,'#e4572e')]))
svg('github',f'<rect width="480" height="300" fill="#12303c"/><g stroke="#1f4654" stroke-width="2"><path d="M0 60H480M0 124H480M0 188H480"/></g>{bars}<path d="M91 190L153 160 215 168 277 122 339 84 386 44" fill="none" stroke="#fff6df" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>{star(402,38,34,"#ffd65a")}{star(126,60,17,"#ffd65a")}{star(236,40,11,"#fff6df")}{star(44,122,9,"#fff6df")}')
def sheet(x,y,a,b=''): return f'<g transform="translate({x} {y}) rotate({a})"><rect width="196" height="256" rx="5" fill="#fffdf6" stroke="#31456e" stroke-width="3"/>{b}</g>'
rows=lambda y,n,w=156:''.join(f'<path d="M20 {y+i*13}h{w if i<n-1 else w*.6:.0f}" stroke="#8d9ab5" stroke-width="4" stroke-linecap="round"/>' for i in range(n))
front='<path d="M20 26h118M20 42h84" stroke="#31456e" stroke-width="8" stroke-linecap="round"/>'+rows(66,3)+'<rect x="20" y="106" width="156" height="78" fill="#dfe8f6"/><path d="M28 176C60 174 70 118 100 126 126 134 130 166 168 114" fill="none" stroke="#e4572e" stroke-width="6" stroke-linecap="round"/><circle cx="100" cy="126" r="8" fill="#31456e"/>'+rows(204,4)
svg('arxiv',f'<rect width="480" height="300" fill="#b9402f"/><circle cx="400" cy="60" r="120" fill="#cf5a42"/>{sheet(64,58,-11,rows(30,14))}{sheet(262,30,9,rows(30,14))}{sheet(144,28,-2,front)}')
svg('top','<rect width="480" height="300" fill="#24406e"/>'+f'<path fill="#2f5088" d="{rays(240,96,30,420,18,0,.5)}"/>'+'<path fill="#e9a23b" d="M176 150h128v150H176z"/><path fill="#c9d3e6" d="M52 200h124v100H52z"/><path fill="#d98a5b" d="M304 222h124v78H304z"/><g fill="#24406e" font-family="Arial,sans-serif" font-weight="700" text-anchor="middle"><text x="240" y="222" font-size="58">1</text><text x="114" y="266" font-size="46">2</text><text x="366" y="282" font-size="42">3</text></g>'+star(240,86,58,'#ffd65a')+star(114,158,28,'#fff6df')+star(366,182,24,'#fff6df'))
# ---- Biểu mẫu: a clipboard being filled in
def ring(x,y,on): return f'<circle cx="{x}" cy="{y}" r="8" fill="#fff" stroke="#274060" stroke-width="2.600"/>'+(f'<circle cx="{x}" cy="{y}" r="4.200" fill="#d1472f"/>' if on else '')
def bar(x,y,w,c='#9fb3c8',h=7): return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{h/2}" fill="{c}"/>'
def star(x,y,on): 
    p=''.join(('L' if i else 'M')+f'{f(x+(13 if i%2==0 else 5.6)*math.sin(i*math.pi/5))} {f(y-(13 if i%2==0 else 5.6)*math.cos(i*math.pi/5))}' for i in range(10))+'z'
    return f'<path d="{p}" fill="{"#f2a81d" if on else "#fff"}" stroke="{"#c47f0a" if on else "#9fb3c8"}" stroke-width="2.200" stroke-linejoin="round"/>'
svg('forms',f'''<rect width="480" height="300" fill="#8fbcd4"/><rect width="480" height="300" fill="url(#l)"/>
<g transform="translate(120 26) rotate(-4)" filter="url(#s)"><rect x="-14" y="-6" width="248" height="330" rx="14" fill="#8a5632"/><rect x="-14" y="-6" width="248" height="5" rx="2.500" fill="#b27a4e"/><path d="M0 18H220V310H0z" fill="#fffdf7"/><path d="M66-18H154a8 8 0 0 1 8 8V14a8 8 0 0 1-8 8H66a8 8 0 0 1-8-8V-10a8 8 0 0 1 8-8z" fill="#c9d3dc"/><path d="M66-18H154a8 8 0 0 1 8 8V-6H58V-10a8 8 0 0 1 8-8z" fill="#eef3f7"/><circle cx="110" cy="2" r="7" fill="#8a5632"/>
{bar(22,44,120,"#274060",10)}{bar(22,62,170)}
{ring(32,96,0)}{bar(52,93,88)}{ring(32,122,1)}{bar(52,119,118,"#274060")}{ring(32,148,0)}{bar(52,145,70)}
{bar(22,180,92,"#274060",9)}{star(36,216,1)}{star(70,216,1)}{star(104,216,1)}{star(138,216,1)}{star(172,216,0)}
<rect x="22" y="246" width="176" height="44" rx="6" fill="#eef3f7" stroke="#9fb3c8" stroke-width="2"/></g>
<g transform="translate(196 148) rotate(-38)" filter="url(#s)"><path d="M0 0L30-9H190V9H30z" fill="#e4572e"/><path d="M30-3H190V3H30z" fill="#f07a55"/><path d="M0 0L30-9V9z" fill="#f0cfa2"/><path d="M0 0L10-3V3z" fill="#222"/><path d="M190-9H204V9H190z" fill="#c9c9c9"/><path d="M204-9h14q6 9 0 18h-14z" fill="#f2d34b"/></g>''',
'<filter id="s" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="2" dy="7" stdDeviation="6" flood-color="#12304a" flood-opacity=".38"/></filter><radialGradient id="l" cx=".2" cy="0" r="1.100"><stop stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#2f6485" stop-opacity=".3"/></radialGradient>')
