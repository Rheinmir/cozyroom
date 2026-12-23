# The ornaments of the three themes (src/styles/worlds.css), our own drawings made by rules; no picture from any
# film or game. Run after a change:  python3 scripts/worlds-art.py src/styles/worlds
import math,random,pathlib,sys
O=pathlib.Path(sys.argv[1]); USED={'t-frame','g-frame','v-frame','c-frame','g-orn','v-orn','t-crest','g-crest','v-crest','c-crest','c-bg','d-frame','d-orn','d-crest','d-bg','w-frame','w-crest','w-stroke','w-bg','s-frame','s-star','s-bg','t-bg','g-bg','g-hall','v-wall','v-paper','v-gear','v-gear2'}
f=lambda v:f'{v:.1f}'.rstrip('0').rstrip('.')
def P(pts,close=False): return 'M'+'L'.join(f'{f(x)} {f(y)}' for x,y in pts)+('Z' if close else '')
ALL={}
def svg(name,w,h,body,defs='',extra=''):
    if name.endswith(('frame','orn')): extra='width="300" height="300"' # border-image slices need a real size
    ALL[name]=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" {extra}><defs>{defs}</defs>{body}</svg>'
    if name in USED: (O/f'{name}.svg').write_text(ALL[name])
def pol(cx,cy,r,a): return cx+r*math.cos(a),cy+r*math.sin(a)
def leaf(x,y,a,l,w): # teardrop
    c,s=math.cos(a),math.sin(a); q=lambda u,v:f'{f(x+u*c-v*s)} {f(y+u*s+v*c)}'
    return f'M{q(0,0)}C{q(l*.3,-w)} {q(l*.75,-w*.7)} {q(l,0)}C{q(l*.75,w*.7)} {q(l*.3,w)} {q(0,0)}Z'
def curl(x,y,a,L,hand,depth,style,out):
    """A scroll: a stem that bends harder and harder until it rolls up, with smaller scrolls and leaves on it."""
    n=46; ds=L/n; pts=[(x,y)]
    for i in range(n):
        t=i/n; a+=hand*ds*(1.1+13*t**2.6)/L*1.55; x+=ds*math.cos(a); y+=ds*math.sin(a); pts.append((x,y))
        if depth and i in (9,19): curl(x,y,a-hand*.5,L*(.56 if i==9 else .42),-hand,depth-1,style,out)
        if i in (5,13,24,31): 
            b=a-hand*(1.0 if style=='thorn' else .75); out['leaf'].append(leaf(x,y,b,L*(.13 if style=='thorn' else .15),L*(.022 if style=='thorn' else .045)))
    out['stem'].append((P(pts),depth)); out['bud'].append((x,y,L*(.02 if style=='thorn' else .034)))
def scroll(x,y,a,L,hand,depth,style,col,w):
    o={'stem':[],'leaf':[],'bud':[]}; curl(x,y,a,L,hand,depth,style,o)
    return ''.join(f'<path d="{d}" fill="none" stroke="{col}" stroke-width="{f(w*(.45+.55*k/max(depth,1)))}" stroke-linecap="round"/>' for d,k in o['stem'])+f'<path d="{"".join(o["leaf"])}" fill="{col}"/>'+''.join(f'<circle cx="{f(a)}" cy="{f(b)}" r="{f(r)}" fill="{col}"/>' for a,b,r in o['bud'])
def gear(cx,cy,r,n,fill,stroke,spokes=6,hub=.24):
    pts=[]; 
    for i in range(n):
        a=2*math.pi*i/n; s=2*math.pi/n
        for da,rr in ((-.27,.87),(-.17,1),(.17,1),(.27,.87)): pts.append(pol(cx,cy,r*rr,a+da*s))
    holes=''
    for i in range(spokes):
        a0=2*math.pi*(i+.12)/spokes; a1=2*math.pi*(i+.88)/spokes; q=[pol(cx,cy,r*.72,a0+(a1-a0)*k/8) for k in range(9)]+[pol(cx,cy,r*.34,a1-(a1-a0)*k/8) for k in range(9)]
        holes+=P(q,True)
    c=''.join(P([pol(cx,cy,r*hub*.45,-2*math.pi*k/20) for k in range(20)],True))
    return f'<path fill-rule="evenodd" d="{P(pts,True)}{holes}{c}" fill="{fill}" stroke="{stroke}" stroke-width="{f(r*.02+.5)}"/><circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r*.79)}" fill="none" stroke="{stroke}" stroke-width="{f(r*.014+.3)}"/><circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r*hub)}" fill="none" stroke="{stroke}" stroke-width="{f(r*.03)}"/>'
def foil(cx,cy,r,n,rot=0): # trefoil / quatrefoil as one path of arcs
    d=r*.52; k=r*.5; out=''
    for i in range(n): x,y=pol(cx,cy,d,rot+2*math.pi*i/n); out+=f'M{f(x-k)} {f(y)}a{f(k)} {f(k)} 0 1 0 {f(2*k)} 0a{f(k)} {f(k)} 0 1 0 {f(-2*k)} 0'
    return out
def lancet(x,y,w,h): # pointed arch, base at y, going up
    r=w*1.02; return f'M{f(x)} {f(y)}V{f(y-h+w*.87)}A{f(r)} {f(r)} 0 0 1 {f(x+w/2)} {f(y-h)}A{f(r)} {f(r)} 0 0 1 {f(x+w)} {f(y-h+w*.87)}V{f(y)}'
BR='<linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f7dc98"/><stop offset=".28" stop-color="#c8923a"/><stop offset=".5" stop-color="#8a5a1d"/><stop offset=".72" stop-color="#dcae58"/><stop offset="1" stop-color="#7a4c17"/></linearGradient>'
GLOW='<filter id="w" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="{}" result="a"/><feMerge><feMergeNode in="a"/><feMergeNode in="a"/><feMergeNode in="SourceGraphic"/></feMerge></filter>'
rot4=lambda s:''.join(f'<g transform="rotate({k*90} 150 150)">{s}</g>' for k in range(4))
# ── frames: 300x300, corners 100, edges 100 (border-image) ──
C,H='#35d6ff','#ff9a3d'
def mul(col,k): return '#'+''.join(f'{min(255,round(int(col[i:i+2],16)*k)):02x}' for i in (1,3,5))
# light falls from the upper left: each side of a frame has its own shade, joined by a mitre like a real picture frame
LIT=(1.12,.8,.6,.98) # top, right, bottom, left
# The rails and corners (x-frame) are stretched, the small ornaments (x-orn) repeat. Nothing in x-orn touches the edge of
# its tile: where two tiles met, a hairline ran across the brass on screens with a fractional zoom.
def framed(corner,edge): return ''.join(f'<g transform="rotate({k*90} 150 150)">{edge(LIT[k])}{corner(LIT[k],LIT[(k+3)%4],k)}</g>' for k in range(4))
def rails(col,rows,k,x0,x1,mitre=0): # rows: (from, to, brightness)
    return ''.join(f'<path d="M{(y0 if mitre else x0)} {y0}H{x1}V{y1}H{(y1 if mitre else x0)}Z" fill="{mul(col,k*v)}"/>' for y0,y1,v in rows)
def arms(col,rows,h,v): return rails(col,rows,h,0,100.5,1)+f'<g transform="matrix(0 1 1 0 0 0)">{rails(col,rows,v,0,100.5,1)}</g>'
both=lambda s:s+f'<g transform="matrix(0 1 1 0 0 0)">{s}</g>'
# Tron: one clean tube of light, a faint inner rail, an amber cut across each corner; the edges stretch, nothing repeats
corner=f'<path d="M12 101V58L58 12H101" fill="none" stroke="{C}" stroke-width="7" stroke-linejoin="round"/><path d="M12 101V58L58 12H101" fill="none" stroke="#d9f8ff" stroke-width="2.4"/><path d="M31 101V68L68 31H101" fill="none" stroke="{C}" stroke-width="2.6" opacity=".38"/><path d="M10 36L36 10" stroke="{H}" stroke-width="6" stroke-linecap="round"/>'
edge=f'<path d="M100 12H201" stroke="{C}" stroke-width="7"/><path d="M100 12H201" stroke="#d9f8ff" stroke-width="2.4"/><path d="M100 31H201" stroke="{C}" stroke-width="2.6" opacity=".38"/>'
svg('t-frame',300,300,f'<g filter="url(#w)">{rot4(corner+edge)}</g>',GLOW.format(4))
# Gothic: a stone moulding with carved four-leaf flowers, a hanging arcade over the picture, tracery in the corners
S1,S2,S3='#a8967f','#5d5147','#1b1613'
STONE=((0,3,.16),(3,7,1),(7,10,.55),(10,26,.24),(26,30,.6),(30,34,1.05),(34,36,.16))
def flower(x,y,r,k): return f'<path d="{"".join(leaf(x,y,math.pi/4+j*math.pi/2,r*1.36,r*.52) for j in range(4))}" fill="{mul(S1,k)}"/><circle cx="{x}" cy="{y}" r="{f(r*.22)}" fill="{mul(S3,.8)}"/>'
def cusp(x,w,k): # one bay of the hanging arcade
    m=x+w/2; return f'<path d="M{x} 36C{x+2} 52 {f(m-9)} 47 {m} 58C{f(m+9)} 47 {x+w-2} 52 {x+w} 36Z" fill="{mul(S3,.8)}" stroke="{mul(S1,k*.95)}" stroke-width="3"/><path d="{foil(m,43.5,4.6,3,-math.pi/2)}" fill="{mul(S1,k*.6)}"/><circle cx="{m}" cy="59" r="3" fill="{mul(S1,k*1.05)}"/>'
edge=lambda k:rails(S1,STONE,k,99.5,200.5)
orn=lambda k:flower(125,18,9,k)+flower(175,18,9,k)+cusp(102,46,k)+cusp(152,46,k)
def corner(h,v,k):
    m=(h+v)/2
    web=f'<path d="M34 34H100C84 40 74 46 62 62C46 74 40 84 34 100Z" fill="{mul(S3,.8)}" stroke="{mul(S1,m)}" stroke-width="3.4"/><path d="{foil(49,49,11,3,math.pi/4)}" fill="#7d1f26" stroke="{mul(S1,m)}" stroke-width="2.6"/>'+both(f'<path d="{foil(74,40.5,4.4,3,0)}" fill="{mul(S1,m*.6)}"/>')
    return web+arms(S1,STONE,h,v)+flower(75,18,9,h)+f'<g transform="matrix(0 1 1 0 0 0)">{flower(75,18,9,v)}</g><path d="M3 3H40V40H3Z" fill="{mul(S3,.9)}" stroke="{mul(S1,m)}" stroke-width="3"/><path d="{foil(21.5,21.5,14.5,4,math.pi/4)}" fill="#8e2630" stroke="{mul(S1,m)}" stroke-width="2.6"/><circle cx="21.5" cy="21.5" r="4.4" fill="{mul(S1,1.2)}"/>'
svg('g-frame',300,300,framed(corner,edge)); svg('g-orn',300,300,framed(lambda *a:'',orn))
# Victoria: polished brass in steps with a string of pearls, a riveted wheel on every corner and an acanthus leaf beside it
B1='#c8923a'
BRASS=((0,2.5,.3),(2.5,6,1.5),(6,9,1.18),(9,17,.92),(17,19,.5),(19,28,.62),(28,30.5,1.35),(30.5,33,.32))
def pearl(x,k): return f'<circle cx="{x}" cy="23.5" r="4.6" fill="{mul(B1,.36)}"/><circle cx="{x-.5}" cy="23" r="3.7" fill="{mul("#ecc678",k*.95)}"/><circle cx="{x-1.4}" cy="21.8" r="1.3" fill="#fff4cf"/>'
edge=lambda k:rails(B1,BRASS,k,99.5,200.5)
orn=lambda k:''.join(pearl(x,k) for x in range(105,200,10))
def corner(h,v,k):
    m=(h+v)/2; g=mul(B1,m*1.1); d=mul(B1,.34)
    fan=''.join(leaf(30,30,a,l,w) for a,l,w in ((.09,66,7),(.36,46,8),(math.pi/4,38,9),(math.pi/2-.36,46,8),(math.pi/2-.09,66,7)))
    return f'<path d="{fan}" fill="{g}" stroke="{d}" stroke-width="2"/>'+arms(B1,BRASS,h,v)+''.join(pearl(x,h) for x in range(55,100,10))+f'<g transform="matrix(0 1 1 0 0 0)">{"".join(pearl(x,v) for x in range(55,100,10))}</g>'+f'<g transform="rotate({-90*k} 25 25)">{gear(25,25,25,9,"url(#b)","#4b2c0b",1,.01)}<circle cx="25" cy="25" r="14.5" fill="#7a4c17"/><circle cx="25" cy="25" r="12" fill="url(#b)"/><path d="M18 32L32 18" stroke="#4b2c0b" stroke-width="3.6"/></g>'
svg('v-frame',300,300,framed(corner,edge),BR); svg('v-orn',300,300,framed(lambda *a:'',orn))
# Cyberpunk: a thin yellow line, two corners cut off, a warning stripe on one of them, magenta on the other
Y,M,K='#f7e11e','#ff2e88','#0b0910'
stripes=''.join(f'<path d="M{x} 296L{x+16} 280H{x+25}L{x+9} 296Z" fill="{Y}"/>' for x in range(204,268,18))
svg('c-frame',300,300,f'<path d="M6 100V6H100M200 6H236L294 64V100M294 200V294H200M100 294H64L6 236V200M99 6H201M99 294H201M6 99V201M294 99V201" fill="none" stroke="{Y}" stroke-width="7"/><path d="M0 0H64V16H16V48H0Z" fill="{Y}"/><path d="M252 4L296 48" stroke="{M}" stroke-width="8"/><path d="M4 252L48 296" stroke="{M}" stroke-width="8"/><path d="M200 276H300V300H200Z" fill="{K}"/>{stripes}<path d="M200 278H294V232" fill="none" stroke="{Y}" stroke-width="4"/>')
# Dune: a slab of sandstone, cut in steps at the corners; short upright cuts stand in groups along the edge
D1='#c48a4c'; SAND=((0,3,.34),(3,19,1),(19,22,.42),(22,26,1.24))
edge=lambda k:rails(D1,SAND,k,99.5,200.5)
def corner(h,v,k):
    m=(h+v)/2; step=''.join(f'<path d="M0 0H{a}V{b}H{b}V{a}H0Z" fill="{mul(D1,c*m)}"/>' for a,b,c in ((78,45,.36),(75,42,1.02)))
    return arms(D1,SAND,h,v)+step+f'<path d="M4 71V4H71" fill="none" stroke="{mul(D1,1.22*m)}" stroke-width="2.6"/><path d="M14 54V14H54" fill="none" stroke="{mul(D1,.5)}" stroke-width="3"/>'
svg('d-frame',300,300,framed(corner,edge))
svg('d-orn',300,300,framed(lambda *a:'',lambda k:''.join(f'<path d="M{x} 6.5V15.5" stroke="{mul(D1,.42*k)}" stroke-width="3.4"/><path d="M{x+2.4} 6.5V15.5" stroke="{mul(D1,1.3)}" stroke-width="1.4"/>' for x in (124,132,140,148,156,164,172))))
# ── crests: one ornament on the middle of a door's upper edge, 120x60, the edge of the door runs at y=30 ──
CREST='width="120" height="60"'
svg('t-crest',120,60,f'<g filter="url(#w)"><path d="M14 34H34L42 27H78L86 34H106" fill="none" stroke="{C}" stroke-width="2.4"/><path d="M47 33H73" stroke="#f2fdff" stroke-width="4.4" stroke-linecap="round"/><path d="M37 41H40M80 41H83" stroke="{H}" stroke-width="3" stroke-linecap="round"/></g>',GLOW.format(2.2),CREST)
svg('g-crest',120,60,f'<path d="M22 50C38 46 50 34 60 14C70 34 82 46 98 50Z" fill="#1b1613" stroke="{mul(S1,1.1)}" stroke-width="3.2" stroke-linejoin="round"/><path d="{foil(60,37,10,3,-math.pi/2)}" fill="#8e2630" stroke="{S1}" stroke-width="2.2"/><path d="{leaf(60,17,-math.pi/2,16,4.6)}{leaf(60,14,-.35,13,3.8)}{leaf(60,14,math.pi+.35,13,3.8)}{leaf(45,36,-2.2,10,3)}{leaf(75,36,-.94,10,3)}{leaf(33,46,-2.1,9,2.8)}{leaf(87,46,-1.04,9,2.8)}" fill="{mul(S1,1.15)}"/>','',CREST)
# the desert: a pale sun in the dust, a far city of blunt pyramids, dunes with one lit and one dark side, something long moving under the sand
random.seed(23); b='<rect width="1920" height="1080" fill="url(#s)"/>'
b+=''.join(f'<circle cx="1220" cy="236" r="{r}" fill="#fff0cd" opacity="{o}"/>' for r,o in ((420,.07),(330,.1),(262,.16)))+'<circle cx="1220" cy="236" r="206" fill="url(#o)"/><circle cx="640" cy="150" r="34" fill="#f6d3a0" opacity=".55"/><circle cx="652" cy="144" r="34" fill="#d58a49" opacity=".5"/>'
b+=''.join(f'<path d="M{x} {y}h{w}" stroke="#ffe7bd" stroke-width="{h}" opacity="{o}"/>' for x,y,w,h,o in ((0,330,900,5,.16),(760,392,1160,7,.18),(260,446,1000,4,.16),(1100,300,820,3,.2)))
def slab(x,w,h,t,c): return f'<path d="M{x} 560L{x+t} {560-h}H{x+w-t}L{x+w} 560Z" fill="{c}"/><path d="M{x+w-t} {560-h}L{x+w} 560H{x+w*.62:.0f}L{x+w*.66:.0f} {560-h}Z" fill="#8a4318" opacity=".2"/>'
b+=slab(150,520,190,120,'#c57c40')+slab(330,250,262,62,'#bd7238')+slab(40,240,96,46,'#cb8547')+slab(610,190,120,36,'#c98144')+slab(1500,330,120,86,'#cb8547')
b+=''.join(f'<path d="M{x} {y}v{h}" stroke="#7c3a14" stroke-width="5" opacity=".34"/>' for x,y,h in ((430,330,74),(446,330,74),(462,330,74),(270,410,46),(284,410,46),(676,470,40),(690,470,40)))
def dune(y,amp,n,lit,dark,ph): # one ridge: blunt windward side, sharp crest, dark lee
    xs=[-140+i*(2200/n)+random.uniform(-50,50) for i in range(n+1)]; tops=[y-amp*random.uniform(.55,1) for _ in xs]; d=f'M-200 1090V{y}'; sh=''
    for i,(x,t) in enumerate(zip(xs,tops)):
        nx=xs[i+1] if i<n else 2200; v=y+amp*random.uniform(.1,.35); mid=x+(nx-x)*.34
        d+=f'L{f(x)} {f(t)}Q{f(x+(mid-x)*.35)} {f(t+(v-t)*.8)} {f(mid)} {f(v)}'+(f'Q{f(mid+(nx-mid)*.6)} {f(v)} {f(nx)} {f(tops[i+1])}' if i<n else '')
        sh+=f'M{f(x)} {f(t)}Q{f(x+(mid-x)*.35)} {f(t+(v-t)*.8)} {f(mid)} {f(v)}C{f(mid-30)} {f(v+amp*.5)} {f(x+90)} {f(v+amp*1.1)} {f(x-40+ph)} {f(v+amp*1.9)}C{f(x+30)} {f(v+amp*.6)} {f(x-34)} {f(t+amp*.55)} {f(x)} {f(t)}Z'
    return f'<path d="{d}V1090Z" fill="{lit}"/><path d="{sh}" fill="{dark}"/>'
b+=dune(585,50,6,'#dc9a58','#b9682f',0)+'<rect y="430" width="1920" height="230" fill="url(#h)"/>'
b+=dune(690,84,4,'#e2a563','#a9561f',20)
b+='<path d="M1920 716C1700 690 1560 742 1380 722S1150 690 1040 716C1130 700 1250 728 1380 740S1720 724 1920 742Z" fill="#8f4516" opacity=".5"/><path d="M1920 708C1700 682 1560 734 1380 714S1150 682 1040 712" fill="none" stroke="#f7d29b" stroke-width="5" opacity=".7"/>'+''.join(f'<ellipse cx="{1040+random.randint(-60,70)}" cy="{704-random.randint(0,52)}" rx="{random.randint(16,44)}" ry="{random.randint(8,20)}" fill="#f3cd96" opacity=".3"/>' for _ in range(16))
b+=dune(850,120,3,'#d98f4a','#8e4215',40)+dune(1010,110,2,'#c97a37','#6f3010',60)
b+='<path d="'+''.join(f'M{-40+random.randint(0,90)} {y}'+''.join(f'q60 {random.randint(-9,9)} 120 0' for _ in range(17)) for y in range(960,1080,15))+'" fill="none" stroke="#7a3812" stroke-width="2" opacity=".22"/>'
b+=''.join(f'<path d="M{x} {y}l-5 25h11zM{x-3} {y-3}a3.6 3.6 0 1 1 7 0z" fill="#3a1807"/><path d="M{x+3} {y+22}l{26+i} 9" stroke="#3a1807" stroke-width="3" opacity=".35"/>' for i,(x,y) in enumerate(((1500,800),(1532,806),(1566,809),(1604,815),(1634,818))))
svg('d-bg',1920,1080,b,'<linearGradient id="s" x2="0" y2="1"><stop stop-color="#cd8043"/><stop offset=".3" stop-color="#e2a262"/><stop offset=".55" stop-color="#f0c48a"/></linearGradient><linearGradient id="h" x2="0" y2="1"><stop stop-color="#f3cb93" stop-opacity="0"/><stop offset=".6" stop-color="#f3cb93" stop-opacity=".7"/><stop offset="1" stop-color="#f3cb93" stop-opacity="0"/></linearGradient><radialGradient id="o"><stop stop-color="#fffaf0"/><stop offset=".8" stop-color="#fff0cf"/><stop offset="1" stop-color="#fbdca8"/></radialGradient>','preserveAspectRatio="xMidYMid slice"')
svg('d-crest',120,60,''.join(f'<path d="M{60+s*8} {y}L{60+s*x} {y-5}L{60+s*(x-5)} {y+3.5}L{60+s*8} {y+8}Z" fill="{mul(D1,k)}" stroke="{mul(D1,.3)}" stroke-width="1.8"/>' for s in (-1,1) for x,y,k in ((58,32,1.05),(42,41,.82)))+f'<circle cx="60" cy="36" r="13.5" fill="#fff0cf" stroke="{mul(D1,.3)}" stroke-width="3"/><path d="M60 24.500A11.500 11.500 0 0 1 60 47.500A17 17 0 0 0 60 24.500Z" fill="#e9a95e"/>','',CREST)
# Wuxia: a door is a hanging scroll: a rosewood roller with ivory ends above and below, blue-green silk around the paper
SILK,WOOD,IVORY='#2c6a6b','#4a2017','#eadfbe'
def roller(y): return rails(WOOD,((y,y+4,.5),(y+4,y+11,1.75),(y+11,y+27,1.1),(y+27,y+36,.6)),1,17,283)+''.join(f'<path d="M{x} {y+3}H{x+17}V{y+33}H{x}Z" fill="{IVORY}"/><path d="M{x} {y+24}H{x+17}V{y+33}H{x}Z" fill="#a8946a"/><path d="M{x+(14 if x<9 else 0)} {y}h3v36h-3z" fill="#22100b"/>' for x in (0,283))
svg('w-frame',300,300,f'<path d="M20 40H280V262H20ZM42 74V262H258V74Z" fill="{SILK}" fill-rule="evenodd"/><path d="M42 262V74H258V262" fill="none" stroke="#d9c07a" stroke-width="3"/><path d="M27 262V44M273 262V44" stroke="#5f9a94" stroke-width="2"/>'+roller(12)+roller(252))
svg('w-crest',120,60,f'<path d="M60 14V33" stroke="#7c1d14" stroke-width="2.4"/><circle cx="60" cy="37" r="5.6" fill="none" stroke="#17463f" stroke-width="5.4"/><circle cx="60" cy="37" r="5.6" fill="none" stroke="#a9dcc4" stroke-width="3.2"/><path d="M55.500 44H64.500L66 47H54Z" fill="#d9c07a"/><path d="M54.500 47H65.500L67.500 60H52.500Z" fill="#b32a1c"/><path d="M57 48L56 60M60 48V60M63 48L64 60" stroke="#741509" stroke-width="1"/>','',CREST)
# one stroke of a dry brush: pressed down on the left, lifted on the right, bristles leave gaps
random.seed(8); k=[]
for i in range(26):
    y=9+i*1.7; x0=random.uniform(2,16)+abs(i-10)*.7; x1=596-abs(i-9)**1.55*random.uniform(1.4,2.9)-random.uniform(0,34); w=random.uniform(1.7,3)
    k.append(f'<path d="M{f(x0)} {f(y+4)}C{f(120)} {f(y-5)} {f(380)} {f(y+5)} {f(x1)} {f(y-3)}" stroke-width="{f(w)}"/>')
svg('w-stroke',600,60,f'<g fill="none" stroke="#a5271a" stroke-linecap="round">{"".join(k)}</g>','','preserveAspectRatio="none"')
# mountains in ink and blue-green: steep pillars that stand in mist, far ones pale, near ones dark; a red sun, a hut, cranes, a man in a boat
random.seed(41); b='<rect width="1920" height="1080" fill="url(#s)"/><circle cx="1236" cy="150" r="104" fill="#c9402b" opacity=".82"/>'; gr=''
def peak(cx,top,w,base,n,col,ink,detail): # a pillar: uneven steep sides, a broken crown; the foot dissolves
    global gr
    L,R=[],[]; steps=9
    for i in range(steps+1):
        u=i/steps; half=w*(.16+.34*u**.62)
        L.append((cx-half*random.uniform(.86,1.12)-(w*.05 if i%3==1 else 0),top+(base-top)*u**1.15)); R.append((cx+half*random.uniform(.86,1.12)+(w*.05 if i%3==2 else 0),top+(base-top)*u**1.15+random.uniform(0,16)))
    crown=[(cx-w*.08,top-w*.07),(cx+w*.02,top-w*random.uniform(.1,.16)),(cx+w*.1,top-w*.04)]
    pts=L[::-1]+crown+R; gr+=f'<linearGradient id="p{n}" x2="0" y2="1"><stop stop-color="{ink}"/><stop offset=".22" stop-color="{col}"/><stop offset=".9" stop-color="{col}" stop-opacity="0"/></linearGradient>'
    s=f'<path d="{P(pts,1)}" fill="url(#p{n})" stroke-linejoin="round"/>'
    if detail: # dry strokes that follow the rock, darker on the right side
        s+=f'<g fill="none" stroke="{ink}" stroke-linecap="round">'+''.join((lambda u,x,y:f'<path d="M{f(x)} {f(y)}q{random.randint(-7,7)} {random.randint(14,30)} {random.randint(-5,9)} {random.randint(36,78)}" stroke-width="{random.uniform(1.2,4.2):.1f}" opacity="{(.62-.5*u):.2f}"/>')(u,cx+w*(.16+.34*u**.62)*random.uniform(-.75,.92),top+(base-top)*u**1.15) for u in (random.uniform(.02,.66) for _ in range(detail)))+'</g>'
        s+=''.join(pine(x,y+4,random.uniform(.7,1.25)*w/190) for x,y in [crown[1],crown[2],L[1],R[2],L[3]])
    return s
def pine(x,y,k): # flat layers of needles on a bent trunk
    d=random.choice((-1,1)); return f'<path d="M{f(x)} {f(y)}q{f(d*9*k)} {f(-16*k)} {f(d*3*k)} {f(-36*k)}" fill="none" stroke="#10231f" stroke-width="{f(3.4*k)}"/><path d="'+''.join(f'M{f(x+d*o*k-r*k)} {f(y-h*k)}q{f(r*k)} {f(-9*k)} {f(2*r*k)} 0q{f(-r*k)} {f(5*k)} {f(-2*r*k)} 0z' for h,r,o in ((16,17,12),(25,20,-3),(34,15,8),(41,10,2)))+'" fill="#14302a"/>'
i=0
for lay in (((150,130,150,720),(420,70,120,700),(700,120,170,760),(980,60,130,720),(1420,96,150,740),(1700,60,140,720),(1880,140,150,760)),):
    for c,tp,w,bs in lay: i+=1; b+=peak(c,tp,w,bs,i,'#a9c5bb','#8fb1a7',0)
b+='<rect y="260" width="1920" height="420" fill="url(#m)"/>'
for c,tp,w,bs in ((300,96,190,860),(610,44,150,820),(820,170,170,860),(1110,190,160,840),(1540,64,200,880),(1800,150,180,860)): i+=1; b+=peak(c,tp,w,bs,i,'#6fa098','#3f756f',26)
b+='<rect y="430" width="1920" height="420" fill="url(#m)"/>'
for c,tp,w,bs in ((60,60,230,980),(470,300,210,1000),(1350,330,230,1010),(1700,250,240,1000)): i+=1; b+=peak(c,tp,w,bs,i,'#2f6763','#123431',54)
# the hut on the near cliff at the right
b+='<g transform="translate(1690 212)"><path d="M-30 24V0H30V24M-10 24V2M10 24V2" fill="none" stroke="#10231f" stroke-width="4"/><path d="M-50 4Q-26 -4 0 -30Q26 -4 50 4Q26 0 0 0T-50 4Z" fill="#10231f"/><path d="M-36 26H36" stroke="#10231f" stroke-width="5"/></g>'
b+='<rect y="760" width="1920" height="320" fill="url(#l)"/>'+''.join(f'<path d="M{x} {y}h{w}" stroke="#5d8d86" stroke-width="2.4" opacity="{o}" stroke-linecap="round"/>' for x,y,w,o in ((random.randint(0,1700),random.randint(900,1070),random.randint(60,320),random.uniform(.16,.4)) for _ in range(34)))
b+='<g transform="translate(900 960)"><path d="M-92 2Q0 30 104 -8Q70 30 0 30T-92 2Z" fill="#10231f"/><path d="M8 14L16 -34Q22 -48 30 -34L36 12Z" fill="#1c3b36"/><path d="M4 -36L24 -54L44 -36Z" fill="#10231f"/><path d="M40 -66L58 40" stroke="#10231f" stroke-width="3"/></g>'
b+=''.join(f'<path d="M{x-24*k} {y-6*k}Q{x-10*k} {y-15*k} {x} {y}Q{x+10*k} {y-16*k} {x+26*k} {y-9*k}Q{x+9*k} {y-7*k} {x+3*k} {y+5*k}L{x-3*k} {y+4*k}Q{x-9*k} {y-6*k} {x-24*k} {y-6*k}Z" fill="#17322d"/>' for x,y,k in ((930,64,1),(990,92,.8),(1046,70,.66),(880,104,.6)))
svg('w-bg',1920,1080,b,gr+'<linearGradient id="s" x2="0" y2="1"><stop stop-color="#e9f0e6"/><stop offset=".6" stop-color="#dbe7de"/><stop offset="1" stop-color="#c3d6cc"/></linearGradient><linearGradient id="m" x2="0" y2="1"><stop stop-color="#e6efe5" stop-opacity="0"/><stop offset=".55" stop-color="#e6efe5" stop-opacity=".85"/><stop offset="1" stop-color="#e6efe5" stop-opacity="0"/></linearGradient><linearGradient id="l" x2="0" y2="1"><stop stop-color="#d2e1d8" stop-opacity="0"/><stop offset=".35" stop-color="#cfdfd6"/><stop offset="1" stop-color="#a9c6bc"/></linearGradient>','preserveAspectRatio="xMidYMid slice"')
# GTA 5: a door is a panel of a comic poster, black with one white line; five stars; a sunset city we drew ourselves
svg('s-frame',300,300,'<path d="M0 0H300V300H0ZM32 32V268H268V32Z" fill="#0b0c0e" fill-rule="evenodd"/><path d="M19 19H281V281H19Z" fill="none" stroke="#fff" stroke-width="6"/>')
star=lambda x,y,r:''.join(('M' if i==0 else 'L')+f'{f(x+(r if i%2==0 else r*.44)*math.sin(i*math.pi/5))} {f(y-(r if i%2==0 else r*.44)*math.cos(i*math.pi/5))}' for i in range(10))+'Z'
svg('s-star',150,30,f'<path d="{"".join(star(15+i*30,16,12) for i in range(5))}" fill="#fff" stroke="#0b0c0e" stroke-width="3.4" stroke-linejoin="round" paint-order="stroke"/>','','width="150" height="30"')
random.seed(5); INK='#160d22'
b=''.join(f'<rect y="{y}" width="1920" height="{h+2}" fill="{c}"/>' for y,h,c in ((0,120,'#35205c'),(120,90,'#5a2a6b'),(210,84,'#8a3468'),(294,76,'#bf4459'),(370,70,'#e4603f'),(440,66,'#f5853c'),(506,64,'#ffab4a'),(570,120,'#ffc968')))
b+='<circle cx="470" cy="452" r="150" fill="#ffd97a"/><circle cx="470" cy="452" r="118" fill="#fff0b8"/>'
b+=''.join(f'<path d="M{x} {y}h{w}q14 0 14 9t-14 9H{x-30}q-14 0-14-9t14-9z" fill="{c}"/>' for x,y,w,c in ((60,196,330,'#c1486a'),(250,236,420,'#e06a58'),(1240,182,360,'#b03f6c'),(1420,226,430,'#dc6258'),(1130,300,240,'#f08a52'),(20,330,250,'#f49a55')))
# the hill with its sign: letters stand on the slope, each on two posts
hill=[(300,640),(430,520),(560,392),(660,250),(742,150),(820,104),(960,88),(1096,100),(1180,146),(1268,240),(1380,366),(1520,500),(1700,640)]
b+=f'<path d="M260 700L{"L".join(f"{x} {y}" for x,y in hill)}L1760 700Z" fill="#7a3a52" stroke="{INK}" stroke-width="7" stroke-linejoin="round"/>'
b+='<path d="M960 88L1096 100L1180 146L1268 240L1380 366L1520 500L1700 640L1760 700H1180C1120 560 1140 420 1050 300S980 160 960 88ZM660 250L742 150L770 210L716 330L742 430L640 560L560 700H420L560 392Z" fill="#54284a"/><path d="M820 104L960 88L930 150L880 190L900 260L820 330L790 250L812 190Z" fill="#b0584f"/>'
G={'C':'M34 10Q18 -4 8 12V44Q16 60 34 46','O':'M8 14Q20 -4 32 14V42Q20 60 8 42Z','Z':'M6 4H34L6 52H34','Y':'M5 4L20 28L35 4M20 28V52','R':'M8 52V4H24Q36 6 33 18Q30 28 10 28M20 28L35 52','M':'M4 52V4L20 32L36 4V52'}
LT=''.join(f'<g transform="translate({f(734+i*56)} {f([164,154,147,143,142,146,153,163][i])}) rotate({(-9,-7,-4,-1,2,5,8,10)[i]})"><path d="M10 50v26M32 50v26" stroke="{INK}" stroke-width="4"/>%s</g>'%''.join(f'<path d="{G[c]}" fill="none" stroke="{col}" stroke-width="{w}" stroke-linejoin="miter"/>' for col,w in ((INK,17),('#fff8ea',9.5))) for i,c in enumerate('COZYROOM'))
b+=LT+f'<rect y="690" width="1920" height="220" fill="#4a2350"/><path d="M0 700H1920" stroke="{INK}" stroke-width="7"/>'+f'<path d="M958 88V22M948 88L958 40L968 88M951 62H965" fill="none" stroke="{INK}" stroke-width="4"/><circle cx="958" cy="20" r="5" fill="#ff4a3d"/>'
def tower2(x,w,h,c,lit,top=0): # a block of flats, its right side in shadow, some windows lit
    y=760-h; s=f'<path d="M{x} 780V{y}'+(f'L{x+w/2:.0f} {y-top}' if top else '')+f'H{x+w}V780Z" fill="{c}" stroke="{INK}" stroke-width="6" stroke-linejoin="round"/><path d="M{x+w*.62:.0f} {y+4}H{x+w-3}V780H{x+w*.62:.0f}Z" fill="{INK}" opacity=".34"/>'
    return s+'<path d="'+''.join(f'M{x+12+i*17} {y+18+j*24}h8v12h-8z' for i in range(int((w-18)//17)) for j in range(int((h-30)//24)) if random.random()<lit)+'" fill="#ffd97a"/>'
for x,w,h,tp in ((40,96,190,0),(130,120,260,0),(262,84,330,0),(344,110,410,46),(470,92,300,0),(566,120,236,0),(1230,110,214,0),(1336,96,300,0),(1440,124,380,0),(1560,92,454,40),(1662,120,322,0),(1790,130,240,0)): b+=tower2(x,w,h,random.choice(('#5b2a55','#4a2350','#6b3154')),.34,tp)
# the freeway on its pillars, one car running
b+=f'<path d="M0 800Q960 716 1920 800V864Q960 780 0 864Z" fill="#2a1a35" stroke="{INK}" stroke-width="7"/><path d="M0 816Q960 732 1920 816" fill="none" stroke="#ffc968" stroke-width="5" stroke-dasharray="46 34"/>'+''.join(f'<path d="M{x} {y}h54v260h-54z" fill="#22142e" stroke="{INK}" stroke-width="6"/>' for x,y in ((180,850),(620,808),(1240,808),(1690,850)))
b+=f'<g transform="translate(842 690)"><path d="M0 62Q4 40 34 36L74 32Q98 2 130 2H172Q200 4 216 34L250 40Q264 46 262 66H0Z" fill="#e23b32" stroke="{INK}" stroke-width="7" stroke-linejoin="round"/><path d="M88 32Q104 12 130 12H138V34ZM148 12H170Q190 14 200 34H148Z" fill="#9fdcf0" stroke="{INK}" stroke-width="4"/><path d="M250 48h11v8h-12zM2 52h12v7H1z" fill="#fff0b8"/><path d="M262 50L420 30V84L262 60Z" fill="#fff0b8" opacity=".4"/>'+''.join(f'<circle cx="{x}" cy="66" r="21" fill="{INK}"/><circle cx="{x}" cy="66" r="9" fill="#cfd3d8"/>' for x in (54,204))+'</g>'
b+='<rect y="900" width="1920" height="180" fill="#1b1026"/><path d="M0 900H1920V914H0Z" fill="#3d2450"/>'
def palm(x,y,h,k,lean): # trunk with rings, seven fronds cut like saws
    X,Y=x+lean,y-h; s=f'<path d="M{x} {y}Q{f(x+lean*.2)} {f(y-h*.55)} {X} {Y}" fill="none" stroke="{INK}" stroke-width="{f(17*k)}"/>'
    for a,l in ((-168,150),(-140,150),(-112,118),(-70,118),(-40,150),(-12,150),(20,116),(160,116)):
        r=math.radians(a); L=l*k; dx,dy=math.cos(r),math.sin(r); ex,ey=X+dx*L,Y+dy*L+L*.42; cx,cy=X+dx*L*.6,Y+dy*L*.95-L*.12
        up=[];dn=[]
        for i in range(8):
            u=i/8; px=(1-u)**2*X+2*u*(1-u)*cx+u*u*ex; py=(1-u)**2*Y+2*u*(1-u)*cy+u*u*ey; up.append((px,py-5*k)); g=(26*math.sin(math.pi*min(1,u+.12))+5)*k; dn+=[(px+dx*5*k,py+g),(px+dx*13*k,py+g*.34)]
        s+=f'<path d="{P(up+[(ex,ey)]+dn[::-1],1)}" fill="{INK}"/>'
    return s
b+=palm(590,1080,960,1,-40)+palm(1360,1080,900,.9,36)+palm(1500,1080,1010,1.06,50)+palm(400,1080,700,.86,-20)+palm(1830,1080,860,1,-30)+palm(60,1080,640,.9,24)
# the helicopter that looks for somebody
b+=f'<g transform="translate(1130 34)"><path d="M26 34L-150 330H40Z" fill="#fff0b8" opacity=".2"/><path d="M0 22Q2 2 34 2H56Q70 4 76 16L148 12L156 -2L164 0L160 22L76 30Q66 40 40 40Q6 40 0 22Z" fill="{INK}"/><path d="M6 20Q10 8 28 8V24H6Z" fill="#9fdcf0"/><path d="M-46 -8H126M40 2V-8" stroke="{INK}" stroke-width="4"/><path d="M4 50H72M20 40V50M54 40V50" stroke="{INK}" stroke-width="4"/><circle cx="24" cy="38" r="5" fill="#fff0b8"/></g>'
svg('s-bg',1920,1080,b,'','preserveAspectRatio="xMidYMid slice"')
svg('c-crest',120,60,f'<path d="M4 14H104L116 26V46H4Z" fill="{Y}"/>'+''.join(f'<path d="M{x} 20V40" stroke="{K}" stroke-width="{w}"/>' for x,w in ((14,4),(20,2),(26,5),(33,2),(38,2),(44,5),(51,3),(57,2),(63,5),(70,2)))+f'<path d="M80 24H104M80 31H98M80 38H104" stroke="{K}" stroke-width="3"/>','',CREST)
svg('v-crest',120,60,f'<path d="{leaf(40,33,math.pi+.12,36,8)}{leaf(42,29,math.pi+.5,26,7)}{leaf(42,38,math.pi-.3,24,6)}{leaf(80,33,-.12,36,8)}{leaf(78,29,-.5,26,7)}{leaf(78,38,.3,24,6)}" fill="{B1}" stroke="#4b2c0b" stroke-width="1.8"/><ellipse cx="60" cy="32" rx="25" ry="19" fill="#4b2c0b"/><ellipse cx="60" cy="32" rx="23" ry="17" fill="url(#b)"/><ellipse cx="60" cy="32" rx="16.5" ry="11.5" fill="#7d2418" stroke="#4b2c0b" stroke-width="2"/><path d="M50 27Q60 21 70 27" fill="none" stroke="#f3b79a" stroke-width="2.4" stroke-linecap="round" opacity=".75"/>',BR,CREST)
# ── arch heads: 200x190, opening left transparent ──
def head(name,opening,fill,ink,deco,defs=''):
    svg(name,200,190,f'<path fill-rule="evenodd" d="M0 0H200V190H0Z{opening}" fill="{fill}"/>{ink}{deco}',defs,'preserveAspectRatio="none"')
t='M10 192V64L64 10H136L190 64V192H10Z'
head('t-arch',t,'#04080d',f'<g filter="url(#w)"><path d="M10 192V64L64 10H136L190 64V192" fill="none" stroke="{C}" stroke-width="3.4"/><path d="M88 10H112" stroke="#eafcff" stroke-width="6"/><path d="M4 60L60 4H20L4 20ZM196 60L140 4H180L196 20Z" fill="none" stroke="{C}" stroke-width="1.3" opacity=".7"/>'+''.join(f'<path d="M{8+i*7} {46-i*7}l-3 -3M{192-i*7} {46-i*7}l3 -3" stroke="{H}" stroke-width="2"/>' for i in range(6))+'</g>','',GLOW.format(2.2))
A='M10 192V150A172 172 0 0 1 100 12A172 172 0 0 1 190 150V192H10Z'
deco=f'<path d="{A[:-4]}" fill="none" stroke="{S1}" stroke-width="3.4"/><path d="M17 190V150A164 164 0 0 1 100 24A164 164 0 0 1 183 150V190" fill="none" stroke="{S2}" stroke-width="2"/>'
for s in (1,-1):
    g=f'<path d="{foil(30,34,17,4)}" fill="#0b0909" stroke="{S1}" stroke-width="2"/><path d="{foil(30,34,7,4,math.pi/4)}" fill="#7d1f26"/><path d="{foil(20,72,9,3,-math.pi/2)}" fill="#0b0909" stroke="{S1}" stroke-width="1.7"/><path d="{foil(62,17,8,3,math.pi)}" fill="#0b0909" stroke="{S1}" stroke-width="1.7"/>'+scroll(8,120,-1.45,34,1,1,'thorn',S1,1.6)
    for i in range(8): # crockets on the back of the arch
        a=math.pi+ .16+i*.115; x,y=pol(182,150,172,a); g+=f'<path d="{leaf(x,y,a+.5,10,3.4)}" fill="{S1}"/>'
    # cusps hanging inside the arch
    for i in range(5):
        a=math.pi+.12+i*.17; x,y=pol(182,150,166,a); x2,y2=pol(182,150,166,a+.17); xm,ym=pol(182,150,150,a+.17); g+=f'<path d="M{f(x)} {f(y)}Q{f(xm-4)} {f(ym+16)} {f(xm)} {f(ym)}Q{f(xm-2)} {f(ym-8)} {f(x2)} {f(y2)}Z" fill="{S2}" stroke="{S1}" stroke-width="1.2"/><circle cx="{f(xm)}" cy="{f(ym)}" r="2.6" fill="{S1}"/>'
    deco+=g if s==1 else f'<g transform="matrix(-1 0 0 1 200 0)">{g}</g>'
head('g-arch',A,S3,'',deco+f'<path d="{leaf(100,14,-math.pi/2,14,4)}{leaf(100,10,-.5,13,3.4)}{leaf(100,10,math.pi+.5,13,3.4)}" fill="{S1}"/>')
A='M12 192V100A88 88 0 0 1 188 100V192H12Z'
deco='<path d="M12 192V100A88 88 0 0 1 188 100V192" fill="none" stroke="#4b2c0b" stroke-width="15"/><path d="M12 192V100A88 88 0 0 1 188 100V192" fill="none" stroke="#c8923a" stroke-width="12"/><path d="M8.5 192V100A91.500 91.500 0 0 1 191.500 100V192" fill="none" stroke="#f3d48c" stroke-width="2.4"/>'+''.join('<circle cx="{}" cy="{}" r="2.7" fill="#5f3a10"/><circle cx="{}" cy="{}" r="2" fill="#fbe5ae"/>'.format(*[f(v) for v in (*pol(100,100,88,math.pi*(1+i/12)),*pol(99.4,99.4,88,math.pi*(1+i/12)))]) for i in range(13) if i!=6)+gear(28,28,24,14,'url(#b)','#4b2c0b')+gear(172,28,24,14,'url(#b)','#4b2c0b')+gear(56,10,11,10,'#a9752b','#4b2c0b',4)+gear(144,10,11,10,'#a9752b','#4b2c0b',4)+'<path d="M84 0H116L110 28H90Z" fill="url(#b)" stroke="#4b2c0b" stroke-width="2"/><circle cx="100" cy="13" r="5" fill="#7d2418" stroke="#4b2c0b" stroke-width="1.5"/>'
head('v-arch',A,'#3b1d12','',deco,BR)
# ── dials: 600x600, a round hole of r=150 in the middle ──
b=''
for r,w,o in ((296,2,.5),(286,7,1),(262,1.4,.6),(196,1.4,.6),(176,3,.9),(158,10,1)): b+=f'<circle cx="300" cy="300" r="{r}" fill="none" stroke="{C}" stroke-width="{w}" opacity="{o}"/>'
for i in range(72): 
    a=2*math.pi*i/72; x,y=pol(300,300,268,a); X,Y=pol(300,300,280 if i%6 else 254,a); b+=f'<path d="M{f(x)} {f(y)}L{f(X)} {f(Y)}" stroke="{C if i%6 else H}" stroke-width="{2 if i%6 else 4}"/>'
def arc(r,a,z): x,y=pol(300,300,r,a); X,Y=pol(300,300,r,z); return f'M{f(x)} {f(y)}A{r} {r} 0 {int(z-a>math.pi)} 1 {f(X)} {f(Y)}'
for i in range(8):
    a=2*math.pi*i/8; b+=f'<path d="{arc(240,a+.08,a+.62)}" fill="none" stroke="{C}" stroke-width="16" opacity=".28"/><path d="{arc(250,a+.08,a+.62)}" fill="none" stroke="{C}" stroke-width="2"/><path d="{arc(216,a+.2,a+.5)}" fill="none" stroke="{H if i%4==0 else C}" stroke-width="5"/>'; x,y=pol(300,300,196,a); X,Y=pol(300,300,262,a); b+=f'<path d="M{f(x)} {f(y)}L{f(X)} {f(Y)}" stroke="{C}" stroke-width="1.4"/>'
svg('t-dial',600,600,f'<path fill-rule="evenodd" d="M300 4a296 296 0 1 0 .1 0ZM300 142a158 158 0 1 1 -.1 0Z" fill="#050c13"/><g filter="url(#w)">{b}</g>',GLOW.format(4))
GL=['#8e1f2c','#1f4a86','#b9782a','#2d6b52','#5c2f78','#a83a26']
b=f'<path fill-rule="evenodd" d="M300 2a298 298 0 1 0 .1 0ZM300 146a154 154 0 1 1 -.1 0Z" fill="{S3}"/>'
N=16
for i in range(N):
    g=f'<path d="M272 122V80A62 62 0 0 1 300 36A62 62 0 0 1 328 80V122Q300 132 272 122Z" fill="{GL[i%6]}" stroke="{S1}" stroke-width="4.500"/><path d="M300 126V74M272 98H328" stroke="{S3}" stroke-width="2.6"/><path d="M286 124V96A20 20 0 0 1 300 78A20 20 0 0 1 314 96V124" fill="{GL[(i+2)%6]}" stroke="{S1}" stroke-width="2"/><path d="{foil(300,62,10,3,-math.pi/2)}" fill="{GL[(i+4)%6]}" stroke="{S1}" stroke-width="2"/>'
    b+=f'<g transform="rotate({360*i/N} 300 300)">{g}</g><g transform="rotate({360*(i+.5)/N} 300 300)"><path d="{foil(300,26,16,4,math.pi/4)}" fill="{GL[(i+3)%6]}" stroke="{S1}" stroke-width="2.6"/><path d="{foil(300,62,9,3,math.pi/2)}" fill="{GL[(i+1)%6]}" stroke="{S1}" stroke-width="2"/></g>'
for r,w in ((297,5),(289,1.6),(172,3),(156,7)): b+=f'<circle cx="300" cy="300" r="{r}" fill="none" stroke="{S1}" stroke-width="{w}"/>'
for i in range(48): x,y=pol(300,300,164,2*math.pi*i/48); b+=f'<circle cx="{f(x)}" cy="{f(y)}" r="2.6" fill="{S1}"/>'
svg('g-dial',600,600,b)
b=gear(300,300,298,60,'url(#b)','#4b2c0b',1,.01)
b='<path fill-rule="evenodd" d="{}M300 146a154 154 0 1 1 -.1 0Z" fill="url(#b)" stroke="#4b2c0b" stroke-width="3"/>'.format(P([pol(300,300,298*rr,2*math.pi*(i+da)/56) for i in range(56) for da,rr in ((-.27,.94),(-.17,1),(.17,1),(.27,.94))],True))
b+='<circle cx="300" cy="300" r="240" fill="none" stroke="#f4e6c4" stroke-width="52"/><circle cx="300" cy="300" r="267" fill="none" stroke="#4b2c0b" stroke-width="3"/><circle cx="300" cy="300" r="213" fill="none" stroke="#4b2c0b" stroke-width="3"/>'
for i in range(60): x,y=pol(300,300,258,2*math.pi*i/60); X,Y=pol(300,300,264,2*math.pi*i/60); b+=f'<path d="M{f(x)} {f(y)}L{f(X)} {f(Y)}" stroke="#4b2c0b" stroke-width="{3 if i%5==0 else 1.4}"/>'
for i,n in enumerate('XII I II III IIII V VI VII VIII IX X XI'.split()): b+=f'<text x="300" y="73" transform="rotate({i*30} 300 300)" text-anchor="middle" font-family="Playfair Display,Georgia,serif" font-weight="700" font-size="28" fill="#3a1d0c">{n}</text>'
for i in range(12): b+=f'<g transform="rotate({i*30+15} 300 300)"><path d="{leaf(300,118,-math.pi/2,24,6)}{leaf(297,120,-math.pi/2-.9,17,4)}{leaf(303,120,-math.pi/2+.9,17,4)}" fill="#5f3a10"/><circle cx="300" cy="128" r="4.500" fill="#fbe5ae" stroke="#4b2c0b"/></g>'
b+='<circle cx="300" cy="300" r="156" fill="none" stroke="#4b2c0b" stroke-width="9"/><circle cx="300" cy="300" r="156" fill="none" stroke="#f3d48c" stroke-width="3"/>'
svg('v-dial',600,600,b,BR)
svg('v-gear',200,200,gear(100,100,98,22,'url(#b)','#4b2c0b'),BR); svg('v-gear2',200,200,gear(100,100,98,14,'#8d5f24','#3b210a',5),BR)
# ── backdrops 1920x1080 ──
random.seed(7); b='<rect width="1920" height="1080" fill="#04070b"/><rect width="1920" height="620" fill="url(#s)"/>'
def tower(x,w,h,c,o):
    r=f'<path d="M{x} 612V{612-h+w*.3:.0f}L{x+w*.3:.0f} {612-h}H{x+w}V612Z" fill="#050b12" stroke="{c}" stroke-width="1.6" opacity="{o}"/>'
    for y in range(int(612-h+w*.5),600,18):
        if random.random()<.62: a=random.randint(4,max(5,int(w*.5))); r+=f'<path d="M{x+6+random.randint(0,int(w*.3))} {y}h{a}" stroke="{H if random.random()<.12 else c}" stroke-width="2" opacity="{o*.7:.2f}"/>'
    return r
for k,(n,o) in enumerate(((34,.32),(22,.7))):
    for i in range(n): w=random.randint(36,84); x=int(1920*i/n+random.randint(-20,20)); d=abs(x-960)/960; b+=tower(x,w,int((90+k*20)+random.randint(0,150)+190*(1-d)**2*(1-k*.6)),C,o)
b+=f'<path d="M944 612V0H976V612Z" fill="url(#m)"/><path d="M0 612H1920" stroke="{C}" stroke-width="3"/><rect y="612" width="1920" height="468" fill="#050a10"/><g stroke="{C}" fill="none">'
for i in range(-34,35): b+=f'<path d="M{960+i*26} 612L{960+i*210} 1080" stroke-width="1.3" opacity=".42"/>'
for i in range(1,15): y=612+468*(i/14)**2.1; b+=f'<path d="M0 {y:.0f}H1920" stroke-width="{.8+i*.09:.1f}" opacity=".42"/>'
b+='</g><rect y="612" width="1920" height="468" fill="url(#q)"/>'
svg('t-bg',1920,1080,b,f'<linearGradient id="s" x2="0" y2="1"><stop stop-color="#03060a"/><stop offset=".7" stop-color="#06202c"/><stop offset="1" stop-color="#0d5166"/></linearGradient><linearGradient id="m" x2="0" y2="1"><stop stop-color="{C}" stop-opacity="0"/><stop offset="1" stop-color="{C}" stop-opacity=".75"/></linearGradient><linearGradient id="q" x2="0" y2="1"><stop stop-color="#0c4a5e" stop-opacity=".55"/><stop offset=".5" stop-color="#04070b" stop-opacity="0"/></linearGradient>','preserveAspectRatio="xMidYMid slice"')
b='<rect width="1920" height="1080" fill="#080607"/>'
HALL=b+'<ellipse cx="960" cy="60" rx="900" ry="420" fill="url(#h)"/>'
def nave(w,h,base,sw,col,fillc): # one bay of the nave, seen from the door
    x=960-w/2; r=w*.86; y=base-h+w*.62; return f'<path fill-rule="evenodd" d="M-10 -10H1930V1090H-10ZM{f(x)} {f(base)}V{f(y)}A{f(r)} {f(r)} 0 0 1 960 {f(base-h)}A{f(r)} {f(r)} 0 0 1 {f(x+w)} {f(y)}V{f(base)}Z" fill="{fillc}"/>'+''.join(f'<path d="M{f(x-k)} {f(base+20)}V{f(y)}A{f(r+k)} {f(r+k)} 0 0 1 960 {f(base-h-k*1.15)}A{f(r+k)} {f(r+k)} 0 0 1 {f(x+w+k)} {f(y)}V{f(base+20)}" fill="none" stroke="{col}" stroke-width="{f(s)}" opacity="{o}"/>' for k,s,o in ((0,sw,1),(sw*3,sw*.6,.7),(sw*5.5,sw*1.2,.85),(sw*9,sw*.5,.5)))
b+='<rect x="700" y="100" width="520" height="800" fill="#120c0d"/><circle cx="960" cy="395" r="230" fill="url(#h)"/>'
import re
rose=ALL['g-dial']; rose=re.search(r'</defs>(.*)</svg>',rose,re.S)[1]
b+=f'<g transform="translate(826 262) scale(.447)">{rose}<circle cx="300" cy="300" r="150" fill="#b98a3c"/><path d="{foil(300,300,140,8)}" fill="#7d1f26" stroke="{S1}" stroke-width="5"/><path d="{foil(300,300,70,6)}" fill="#1f4a86" stroke="{S1}" stroke-width="5"/></g>'
for i in range(5): b+=f'<path d="{lancet(822+i*58,780,44,170)}" fill="{GL[i]}" opacity=".75" stroke="{S2}" stroke-width="4"/><path d="M{844+i*58} 780V640M{822+i*58} 700H{866+i*58}" stroke="#120c0d" stroke-width="3"/>'
for i in range(7):
    k=i/6; w=360+1420*k**1.7; h=700+760*k**1.7; g=int(46-26*k); bay=nave(w,h,800+330*k**1.6,2+5*k,f'rgb({g+52},{g+42},{g+36})',f'rgb({int(30-19*k)},{int(24-16*k)},{int(24-16*k)})'); b+=bay; HALL+=bay if i else ''
b+='<path d="M880 330L200 1080H760ZM1040 330L1720 1080H1160ZM930 420L820 1080H1100L990 420Z" fill="url(#l)"/>'
for s in (0,1):
    for i,(x,y,r) in enumerate(((330,760,7),(470,745,5.5),(570,735,4.500),(170,790,9))): X=1920-x if s else x; b+=f'<circle cx="{X}" cy="{y}" r="{r*9}" fill="url(#c)"/><path d="{leaf(X,y+r*1.2,-math.pi/2,r*3.4,r*.9)}" fill="#ffd98a"/><path d="M{X-r*.7} {y+r}h{r*1.4}v{r*7}h{-r*1.4}Z" fill="#cbb591"/><path d="M{X-r*2} {y+r*8}h{r*4}M{X} {y+r*8}V{y+r*20}" stroke="{S2}" stroke-width="{r*.5}"/>'
svg('g-bg',1920,1080,b,'<radialGradient id="h"><stop stop-color="#d79a54" stop-opacity=".55"/><stop offset="1" stop-color="#d79a54" stop-opacity="0"/></radialGradient><radialGradient id="c"><stop stop-color="#ffb65a" stop-opacity=".42"/><stop offset="1" stop-color="#ffb65a" stop-opacity="0"/></radialGradient><linearGradient id="l" x2="0" y2="1"><stop stop-color="#e2b27a" stop-opacity=".2"/><stop offset="1" stop-color="#8e4a5a" stop-opacity="0"/></linearGradient>','preserveAspectRatio="xMidYMid slice"')
# Trang chủ covers the middle with doors: there the hall has no windows, or slivers of coloured glass show between the doors
svg('g-hall',1920,1080,HALL+'<rect width="1920" height="1080" fill="url(#v)"/>','<radialGradient id="h"><stop stop-color="#c98a45" stop-opacity=".2"/><stop offset="1" stop-color="#c98a45" stop-opacity="0"/></radialGradient><radialGradient id="v" cy=".1" r=".95"><stop stop-color="#e2a55e" stop-opacity=".16"/><stop offset=".45" stop-color="#080607" stop-opacity=".1"/><stop offset="1" stop-color="#080607" stop-opacity=".72"/></radialGradient>','preserveAspectRatio="xMidYMid slice"')
Y,M='#f7e11e','#ff2e88'; random.seed(11); b='<rect width="1920" height="1080" fill="#0b0910"/><rect width="1920" height="760" fill="url(#s)"/>'
def block(x,w,h,o,far): # a tower with lit windows, cables and a roof line
    y=760-h; r=f'<path d="M{x} 760V{y}h{w*.4:.0f}v-{random.randint(8,40)}h{w*.25:.0f}v{random.randint(8,30)}h{w*.35:.0f}V760Z" fill="{"#1b1029" if far else "#120c1b"}"/>'
    for yy in range(y+22,740,16 if far else 21):
        for xx in range(x+8,x+w-10,13 if far else 17):
            if random.random()<(.2 if far else .3): r+=f'<path d="M{xx} {yy}h{6 if far else 9}" stroke="{random.choice((Y,Y,"#ffb26b",M,"#5ad8e6"))}" stroke-width="{3 if far else 5}" opacity="{o*random.uniform(.35,1):.2f}"/>'
    return r
for i in range(26): b+=block(int(i*76+random.randint(-20,20)),random.randint(60,96),random.randint(260,520),.5,1)
b+='<rect y="420" width="1920" height="340" fill="url(#f)"/>'
for i in (0,1,2,3,4,9,10,14,15,20,21,22,23,24): b+=block(int(i*80+random.randint(-14,14)),random.randint(84,124),random.randint(300,660 if i in (0,1,22,23,24) else 420),.9,0)
def sign(x,y,txt,col,up=0): # a neon sign, written downwards or across
    n=len(txt); w,h=(62,n*56+22) if up else (n*36+30,66)
    g=''.join(f'<text x="{x+w/2}" y="{y+56+i*56}" text-anchor="middle">{c}</text>' for i,c in enumerate(txt)) if up else f'<text x="{x+w/2}" y="{y+49}" text-anchor="middle" textLength="{w-26}" lengthAdjust="spacingAndGlyphs">{txt}</text>'
    return f'<g font-family="Arial,sans-serif" font-weight="700" font-size="46" fill="{col}"><rect x="{x-14}" y="{y-14}" width="{w+28}" height="{h+28}" fill="{col}" opacity=".12"/><rect x="{x}" y="{y}" width="{w}" height="{h}" fill="#150b1e" stroke="{col}" stroke-width="4"/>{g}</g>'
b+=sign(150,250,'PHỞ',Y,1)+sign(1712,190,'NHẠC',M,1)+sign(330,470,'CÀ PHÊ',M)+sign(1400,500,'SÁCH CŨ','#5ad8e6')+sign(820,560,'MỞ CẢ ĐÊM',Y)
b+=f'<rect y="760" width="1920" height="320" fill="#0e0a15"/><path d="M0 760H1920" stroke="{M}" stroke-width="3" opacity=".7"/>'
for x,c,w in ((160,Y,50),(1722,M,50),(420,M,170),(1510,'#5ad8e6',190),(960,Y,280)): # the signs lie in the wet street
    b+=''.join(f'<path d="M{x-w/2+random.randint(-14,14)} {770+j*20}h{w*random.uniform(.5,1.1):.0f}" stroke="{c}" stroke-width="{5+j*.35:.1f}" opacity="{.42*(1-j/15):.2f}"/>' for j in range(14))
b+='<path d="'+''.join(f'M{x} {y}l-{l*.22:.0f} {l}' for x,y,l in ((random.randint(0,2100),random.randint(-60,1040),random.randint(24,80)) for _ in range(260)))+'" stroke="#d9c9f2" stroke-width="1.2" opacity=".2"/>'
svg('c-bg',1920,1080,b,'<linearGradient id="s" x2="0" y2="1"><stop stop-color="#0b0910"/><stop offset=".6" stop-color="#2a1038"/><stop offset="1" stop-color="#8a1f5c"/></linearGradient><linearGradient id="f" x2="0" y2="1"><stop stop-color="#8a1f5c" stop-opacity="0"/><stop offset="1" stop-color="#c22a72" stop-opacity=".55"/></linearGradient>','preserveAspectRatio="xMidYMid slice"')
def motif(cx,cy,k,col):
    s=''
    for m in (1,-1): s+=f'<g transform="translate({cx} {cy}) scale({m*k} {k})">{scroll(4,60,-.95,120,-1,2,"leaf",col,5)}{scroll(4,-10,-1.2,84,1,1,"leaf",col,4)}{scroll(4,66,.7,70,1,1,"leaf",col,4)}</g>'
    return s+f'<path d="{"".join(leaf(cx,cy-20*k,-math.pi/2+j*.36,(70-abs(j)*9)*k,8*k) for j in range(-3,4))}{leaf(cx,cy+60*k,math.pi/2,50*k,9*k)}" fill="{col}"/><circle cx="{cx}" cy="{cy-14*k}" r="{7*k}" fill="{col}"/>'
W='#6a3323'; svg('v-wall',240,360,f'<rect width="240" height="360" fill="#451f15"/>'+motif(120,90,.86,W)+''.join(motif(x,y,.86,W) for x,y in ((0,270),(240,270))))
svg('v-paper',240,360,motif(120,90,.86,'#e8d5ac')+''.join(motif(x,y,.86,'#e8d5ac') for x,y in ((0,270),(240,270))))
print(sorted((p.name,p.stat().st_size//1024) for p in O.iterdir()))
