# The ornaments of the three themes (src/styles/worlds.css), our own drawings made by rules; no picture from any
# film or game. Run after a change:  python3 scripts/worlds-art.py src/styles/worlds
import math,random,pathlib,re,sys
O=pathlib.Path(sys.argv[1]); USED={'ba-frame','ba-orn','ba-crest','ba-bg','in-frame','in-orn','in-crest','in-bg','t-frame','g-frame','v-frame','c-frame','g-orn','v-orn','t-crest','g-crest','v-crest','c-crest','c-bg','d-frame','d-orn','d-crest','d-bg','w-frame','w-crest','w-stroke','w-bg','s-frame','s-star','s-bg','p-bg','q-bg','o-bg','o-icons','o-icons2','m-frame','m-orn','m-crest','m-bg','e-frame','e-crest','e-bg','a-frame','a-orn','a-crest','a-bg','n-frame','n-crest','n-bg','f-frame','f-orn','f-crest','f-bg','b-frame','b-crest','b-cable','b-bg','l-bg','k-frame','k2-frame','k3-frame','k-crest','k-awning','k-plane','k-bg','r-frame','r-crest','r-bg','h-bg','h-cat','h-lights','u-wood','u-leather','u-linen','i-star','y-bg','z-bg','j-stars','x-bg','q2-bg','at-globe','t-bg','g-bg','g-hall','v-wall','v-paper','v-gear','v-gear2'}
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
# ── five regions: a place and a craft each, told by its houses and its patterns ──
def band(a,b,col): return f'<path d="M{a} {a}H{300-a}V{300-a}H{a}ZM{b} {b}V{300-b}H{300-b}V{b}Z" fill="{col}" fill-rule="evenodd"/>'
def line4(a,col,w): return f'<path d="M{a} {a}H{300-a}V{300-a}H{a}Z" fill="none" stroke="{col}" stroke-width="{w}"/>'
def four(s): return ''.join(f'<g transform="rotate({k*90} 150 150)">{s}</g>' for k in range(4))
R=random.Random(12); ri,ru=R.randint,R.uniform
SLICE='preserveAspectRatio="xMidYMid slice"'
def lg(n,*st): return f'<linearGradient id="{n}" x2="0" y2="1">'+''.join(f'<stop offset="{o}" stop-color="{c}"'+(f' stop-opacity="{q[0]}"' if q else '')+'/>' for o,c,*q in st)+'</linearGradient>'

# Mediterranean: white walls, blue domes, the sea; the frame is a row of painted tiles
CO='#1d4fa3'
def tile(x,y,s): return f'<g transform="translate({x} {y}) scale({s})"><path d="M-10-10H10V10H-10Z" fill="#fff"/><path d="'+''.join(leaf(0,0,math.pi/4+i*math.pi/2,12.5,4.4) for i in range(4))+f'" fill="{CO}"/><path d="M-10 0L-6-3V3ZM10 0L6-3V3ZM0-10L-3-6H3ZM0 10L-3 6H3Z" fill="#e7a83a"/><circle r="2.1" fill="#e7a83a"/></g>'
svg('m-frame',300,300,band(0,40,'#eaf1f8')+line4(2.5,CO,5)+line4(37.5,CO,4)+four(tile(20,20,1.42)))
svg('m-orn',300,300,four(''.join(tile(x,20,1.42) for x in (117,150,183))))
svg('m-crest',120,60,'<path d="M8 20Q40 30 60 27T114 40" fill="none" stroke="#3f6b39" stroke-width="3"/>'+''.join(f'<path d="{leaf(x,y,a,11,3.4)}" fill="#4f8145"/>' for x,y,a in ((26,25,-.9),(48,28,1.1),(74,28,-.7),(98,35,1.3),(14,22,1.2)))+''.join(f'<g transform="translate({x} {y}) rotate({r})"><path d="M0-8Q7-4 0 1Q-7-4 0-8ZM7 4Q2 8 0 1Q6-2 7 4ZM-7 4Q-6-2 0 1Q-2 8-7 4Z" fill="{c}"/><circle r="1.6" fill="#fff3c4"/></g>' for x,y,r,c in ((36,22,0,'#d4267e'),(44,34,40,'#b81b6b'),(57,24,15,'#e2458f'),(68,36,70,'#d4267e'),(82,27,20,'#b81b6b'),(90,40,0,'#e2458f'),(104,34,50,'#d4267e'))),'',CREST)
def house(x,y,w,h,sh='#cfdcea'): # a white cube, its left side in shade, a blue door or window
    s=f'<path d="M{x} {y}H{x+w}V{y+h}H{x}Z" fill="#fbfdff"/><path d="M{x} {y}H{x+w*.3:.0f}V{y+h}H{x}Z" fill="{sh}"/><path d="M{x-3} {y-6}H{x+w+3}V{y+4}H{x-3}Z" fill="#fff"/><path d="M{x-3} {y+4}H{x+w+3}V{y+8}H{x-3}Z" fill="#b9cbde"/>'
    k=ri(0,2); X=x+w*.62; Y=y+h*.36
    if k==0: s+=f'<path d="M{f(X-11)} {f(Y+34)}V{f(Y)}a11 11 0 0 1 22 0V{f(Y+34)}Z" fill="{CO}"/>'
    elif k==1: s+=f'<path d="M{f(X-20)} {f(Y-8)}h15v22h-15zM{f(X+6)} {f(Y-8)}h15v22h-15z" fill="#2f69bd"/>'
    else: s+=f'<path d="M{f(X-9)} {f(Y-10)}h18v26h-18z" fill="{CO}"/><path d="M{f(X-15)} {f(Y+16)}h30v5h-30z" fill="#d4267e"/>'
    return s
def dome(x,y,r): return f'<path d="M{x-r} {y}V{y+r*1.1:.0f}H{x+r}V{y}Z" fill="#fbfdff"/><path d="M{x-r} {y}V{y+r*1.1:.0f}H{x-r*.4:.0f}V{y}Z" fill="#cfdcea"/><path d="M{x-r-4} {y}A{r+4} {r*1.08:.0f} 0 0 1 {x+r+4} {y}Z" fill="#2a63bd"/><path d="M{x-r-4} {y}A{r+4} {r*1.08:.0f} 0 0 1 {x-r*.2:.0f} {y-r*1.05:.0f}Q{x-r*.7:.0f} {y-r*.5:.0f} {x-r*.5:.0f} {y}Z" fill="#1a4790"/><path d="M{x} {y-r*1.08:.0f}v-26M{x-8} {y-r*1.08-16:.0f}h16" stroke="#fbfdff" stroke-width="5"/>'+''.join(f'<path d="M{f(x-r*.62+i*r*.42)} {f(y+r*.72)}v{f(-r*.34)}a5 5 0 0 1 10 0v{f(r*.34)}z" fill="{CO}"/>' for i in range(4))
b='<rect width="1920" height="1080" fill="url(#s)"/><circle cx="560" cy="250" r="86" fill="#fff6d2" opacity=".95"/><circle cx="560" cy="250" r="140" fill="#fff6d2" opacity=".28"/>'
b+=''.join(f'<path d="M{x} {y}q{w*.2:.0f} -26 {w*.45:.0f} -10q{w*.2:.0f} -20 {w*.55:.0f} 10z" fill="#fff" opacity="{o}"/>' for x,y,w,o in ((60,150,330,.8),(700,90,260,.7),(300,330,420,.55),(860,250,240,.6)))
b+='<path d="M0 470Q160 430 330 462T640 470H0ZM420 470Q560 446 760 470Z" fill="#7fa9cf"/><rect y="466" width="1920" height="614" fill="url(#w)"/>'
b+='<path d="'+''.join(f'M{x} {y}h{w}' for x,y,w in ((ri(0,1100),ri(480,1060),ri(20,130)) for _ in range(90)))+'" stroke="#bfe2f2" stroke-width="3" opacity=".6" stroke-linecap="round"/>'
b+=''.join(f'<g transform="translate({x} {y}) scale({k})"><path d="M-30 0H34L22 14H-20Z" fill="{CO}"/><path d="M0-4V-74L34-8ZM-5-8V-58L-28-8Z" fill="#fff"/></g>' for x,y,k in ((250,560,1),(520,510,.6),(690,640,1.35),(130,760,1.9)))
b+='<path d="M880 1080Q900 860 1010 760T1140 520T1290 330T1500 220T1920 190V1080Z" fill="#c9a878"/><path d="M880 1080Q900 860 1010 760L1100 1080Z" fill="#a98557"/>'
hs=[]
for row in range(9):
    y=210+row*92; x0=1330-row*48-(row>4)*30; x=x0
    while x<1920: w=ri(78,132); hs.append((x,y+ri(-22,18),w,ri(96,130))); x+=w-ri(-4,14)
b+=dome(1380,120,60)+house(1450,110,120,150)+dome(1650,86,74)+house(1740,110,150,160)
for k,h in enumerate(hs):
    b+=house(*h)
    if k in (6,17,31): b+=dome(h[0]+50,h[1]-6,38)
b+='<g transform="translate(1130 470)"><path d="M-34 120L-26 0H26L34 120Z" fill="#fbfdff"/><path d="M-34 120L-26 0H-8L-12 120Z" fill="#cfdcea"/><path d="M-32 2Q0-52 32 2Z" fill="#8a5a34"/><g stroke="#8a5a34" stroke-width="4">'+''.join(f'<path d="M0 0L{f(86*math.cos(i*math.pi/4+.3))} {f(86*math.sin(i*math.pi/4+.3))}"/>' for i in range(8))+'</g>'+''.join(f'<path d="M{f(34*math.cos(q))} {f(34*math.sin(q))}L{f(84*math.cos(q))} {f(84*math.sin(q))}L{f(80*math.cos(q+.3))} {f(80*math.sin(q+.3))}Z" fill="#fff"/>' for q in (i*math.pi/4+.3 for i in range(8)))+'</g>'
def bloom(pts,n,sp): return ''.join(f'<path d="{leaf(x+ru(-sp,sp),y+ru(-sp*.6,sp),ru(0,6.3),ri(14,24),6)}" fill="{R.choice(("#3f6b39","#5a8d4c"))}"/>' for x,y in pts for _ in range(n//2))+''.join(f'<circle cx="{f(x+ru(-sp,sp))}" cy="{f(y+ru(-sp*.6,sp))}" r="{f(ru(5,11))}" fill="{R.choice(("#d4267e","#b81b6b","#ea5a9f","#c92374"))}"/>' for x,y in pts for _ in range(n))
b+=bloom([(700+i*52,8+18*math.sin(i*1.1)+(abs(i-5)*5)) for i in range(11)],20,42)+bloom([(1880,520+i*50) for i in range(9)],16,46)+bloom([(20,880+i*40) for i in range(5)],22,60)
svg('m-bg',1920,1080,b,lg('s',(0,'#4d9fdd'),(.3,'#94cbee'),(.46,'#dff1f8'))+lg('w',(0,'#3a93c8'),(.3,'#1f6fb4'),(1,'#174f94')),SLICE)

# European: slate roofs on an early morning; the frame is white panelling with gilded leaves
GO='#c79a45'
def gild(s): return f'<g fill="{GO}" stroke="#6d4b16" stroke-width="1.2">{s}</g>'
svg('e-frame',300,300,framed(lambda h,v,k:arms('#efe9dc',((0,3,.55),(3,13,1.02),(13,16,.72),(16,28,.94),(28,31,.6)),h,v),lambda k:rails('#efe9dc',((0,3,.55),(3,13,1.02),(13,16,.72),(16,28,.94),(28,31,.6)),k,99.5,200.5))+line4(33,GO,4)+four(gild(''.join(f'<path d="{leaf(12,12,q,l,w)}"/>' for q,l,w in ((.06,64,8),(math.pi/2-.06,64,8),(.36,46,8),(math.pi/2-.36,46,8),(math.pi/4,52,9)))+f'<path d="{leaf(66,18,-.25,24,5)}{leaf(66,18,.55,18,4)}{leaf(18,66,math.pi/2+.25,24,5)}{leaf(18,66,math.pi/2-.55,18,4)}"/><circle cx="14" cy="14" r="9"/>')))
svg('e-crest',120,60,gild(''.join(f'<path d="{leaf(60,42,-math.pi/2+q,l,5.6)}"/>' for q,l in ((-1.25,24),(1.25,24),(-.84,29),(.84,29),(-.42,33),(.42,33),(0,36)))+''.join(f'<path d="{leaf(60+s*8,42,(0 if s>0 else math.pi)-s*.18,40,5.4)}{leaf(60+s*30,40,(0 if s>0 else math.pi)+s*.5,20,4)}"/>' for s in (-1,1))+'<circle cx="60" cy="42" r="7"/>'),'',CREST)
def mansard(x,y,w,h,c,far=0): # a slate roof with windows in it, a stone front below, chimneys on top
    rh=h*.36; d='#54677a' if not far else '#8c9caa'; st=f'<path d="M{x} {y+rh:.0f}H{x+w}V1080H{x}Z" fill="{c}"/><path d="M{x+4} {y+rh:.0f}L{x+18} {y+8}Q{x+22} {y} {x+34} {y}H{x+w-34}Q{x+w-22} {y} {x+w-18} {y+8}L{x+w-4} {y+rh:.0f}Z" fill="{d}"/><path d="M{x+w*.66:.0f} {y}H{x+w-34}Q{x+w-22} {y} {x+w-18} {y+8}L{x+w-4} {y+rh:.0f}H{x+w*.7:.0f}Z" fill="#33475a" opacity=".35"/><path d="M{x-4} {y+rh-3:.0f}h{w+8}v8h{-w-8}z" fill="#fbf7ee" opacity="{.5 if far else .95}"/>'
    if far: return st
    n=max(2,int(w//58)); g=w/n
    for i in range(n):
        X=x+g*(i+.5); st+=f'<path d="M{f(X-11)} {f(y+rh-8)}v-26a11 9 0 0 1 22 0v26z" fill="#f4efe4"/><path d="M{f(X-7)} {f(y+rh-10)}v-22a7 6 0 0 1 14 0v22z" fill="{R.choice(("#2d3b49","#2d3b49","#f2c877"))}"/>'
        for j in range(4): st+=f'<path d="M{f(X-9)} {f(y+rh+26+j*66)}h18v36h-18z" fill="{R.choice(("#5b6b7a","#6f7f8c","#5b6b7a","#eec27a"))}"/><path d="M{f(X-13)} {f(y+rh+62+j*66)}h26" stroke="#3b4653" stroke-width="3"/>'
    for _ in range(max(1,n//2)):
        X=x+ri(40,max(41,w-60)); st+=f'<path d="M{X} {y+4}V{y-30}h34v34z" fill="#b98b74"/><path d="M{X+4} {y-30}v-11h7v11zM{X+15} {y-30}v-14h7v14zM{X+25} {y-30}v-10h6v10z" fill="#c4633f"/>'
    return st
b='<rect width="1920" height="1080" fill="url(#s)"/><circle cx="1440" cy="250" r="96" fill="#fff4dc"/><circle cx="1440" cy="250" r="170" fill="#fff0d2" opacity=".4"/>'
b+=''.join(f'<path d="M{x} {y}q{w*.16:.0f} -30 {w*.36:.0f} -14q{w*.2:.0f} -34 {w*.42:.0f} 0q{w*.16:.0f} -8 {w*.22:.0f} 14z" fill="#fff" opacity="{o}"/>' for x,y,w,o in ((90,130,420,.75),(1000,96,360,.7),(1560,150,420,.65),(420,270,520,.5),(1180,330,460,.45)))
# an iron tower far away and a domed church
b+='<g fill="none" stroke="#8795a5" stroke-width="7"><path d="M560 640Q640 470 652 60M744 640Q664 470 652 60M590 540H714M606 460H698M622 360H682M634 250H670"/><path d="M582 566L698 460M722 566L606 460M606 460L682 360M698 460L622 360M622 360L670 250M682 360L634 250M636 250L660 150M668 250L644 150" stroke-width="3.4"/><path d="M652 60V24" stroke-width="5"/></g>'
b+='<g transform="translate(1010 40)"><path d="M-120 520V250H120V520Z" fill="#cfd0cd"/><path d="M-86 250V176H86V250Z" fill="#dddcd6"/><path d="'+''.join(f'M{-76+i*22} 246V186h12v60z' for i in range(8))+'" fill="#93a0ab"/><path d="M-90 176Q-84 40 0 26Q84 40 90 176Z" fill="#7d90a0"/><path d="M20 30Q84 46 90 176H46Q50 80 20 30Z" fill="#5b7083"/><path d="M-60 176Q-54 70-10 30M-26 176Q-24 80-3 28M26 176Q24 80 3 28M60 176Q54 70 10 30" fill="none" stroke="#a9b8c3" stroke-width="3"/><path d="M-20 28V2H20V28Z" fill="#dddcd6"/><path d="M-22 2Q0-26 22 2Z" fill="#c79a45"/><path d="M0-14V-38" stroke="#c79a45" stroke-width="5"/><path d="M-150 260H150L120 226H-120Z" fill="#b9bdbd"/></g>'
b+=''.join(mansard(x,y,w,300,'#d3d3d0',1) for x,y,w in ((-20,430,210),(200,470,190),(400,440,170),(760,470,200),(1130,450,190),(1330,410,220),(1560,440,190),(1760,400,200)))+'<rect y="330" width="1920" height="380" fill="url(#m)"/>'
b+=''.join(mansard(x,y,w,360,c) for x,y,w,c in ((-30,560,300,'#e8dfcd'),(262,620,250,'#ddd2bd'),(506,580,280,'#ece4d4'),(1090,600,290,'#e8dfcd'),(1376,550,260,'#ddd2bd'),(1630,590,320,'#ece4d4')))
b+='<path d="M0 900H1920V1080H0Z" fill="#7f9aa8"/><path d="M0 888H1920V912H0Z" fill="#e6dfd0"/><path d="M640 1010V900Q960 800 1280 900V1010H1230Q1210 930 1130 930T1034 1010H1000Q990 916 960 916T920 1010H886Q870 930 790 930T690 1010Z" fill="#e3dac8" stroke="#9c927f" stroke-width="4"/><path d="M630 896Q960 792 1290 896" fill="none" stroke="#fbf7ee" stroke-width="12"/>'+'<path d="'+''.join(f'M{x} {y}h{w}' for x,y,w in ((ri(0,1840),ri(1020,1072),ri(30,140)) for _ in range(50)))+'" stroke="#dbe7ea" stroke-width="3" opacity=".6"/>'
b+='<g transform="translate(1290 84)"><path d="M0-66Q54-66 54-14Q54 24 14 56H-14Q-54 24-54-14Q-54-66 0-66Z" fill="#8c2d45"/><path d="M0-66Q22-60 22-14Q22 26 6 56H-6Q-22 26-22-14Q-22-60 0-66Z" fill="#f0d9a0"/><path d="M-54-14Q0 8 54-14" fill="none" stroke="#c79a45" stroke-width="5"/><path d="M-13 56L-8 76M13 56L8 76" stroke="#54402a" stroke-width="2.4"/><path d="M-11 76H11V90H-11Z" fill="#7a5532"/></g>'
b+=''.join(f'<path d="M{x-20*k} {y-5*k}Q{x-8*k} {y-13*k} {x} {y}Q{x+9*k} {y-14*k} {x+21*k} {y-7*k}Q{x+8*k} {y-6*k} {x} {y+5*k}Q{x-7*k} {y-5*k} {x-20*k} {y-5*k}Z" fill="#54677a"/>' for x,y,k in ((820,70,.9),(860,96,.7),(446,60,.8),(500,84,.6),(1700,60,.8)))
svg('e-bg',1920,1080,b,lg('s',(0,'#b9cbd8'),(.28,'#dfe3e2'),(.5,'#f6e6d2'))+lg('m',(0,'#efe6d8',0),(.5,'#efe6d8',.75),(1,'#efe6d8',0)),SLICE)

# Asian: an old town at night, paper lanterns over a river; the frame is red lacquer with a gold key pattern
LA,GD='#8e1b16','#e3b04b'
fret=lambda x:f'<path d="M{x-13} 27V11H{x+13}V27H{x-6}V18H{x+6}" fill="none" stroke="{GD}" stroke-width="3.2"/>'
svg('a-frame',300,300,framed(lambda h,v,k:arms(LA,((0,4,.45),(4,32,1),(32,36,.5)),h,v),lambda k:rails(LA,((0,4,.45),(4,32,1),(32,36,.5)),k,99.5,200.5))+line4(5.5,GD,2.6)+line4(38,GD,4)+four(f'<path d="M12 88V12H88M22 74V22H74V32H32V74Z" fill="none" stroke="{GD}" stroke-width="3.4"/><path d="M42 78Q42 62 56 60Q50 48 62 44Q74 40 78 50Q80 42 90 42" fill="none" stroke="{GD}" stroke-width="3"/>'))
svg('a-orn',300,300,four(''.join(fret(x) for x in (118,150,182))))
def lantern(x,y,k,c='#d8321f'): return f'<g transform="translate({f(x)} {f(y)}) scale({k})"><circle r="62" fill="#ff9a3d" opacity=".16"/><path d="M0-44V-28" stroke="#c99a45" stroke-width="2.4"/><path d="M-11-29H11V-22H-11ZM-11 22H11V29H-11Z" fill="#e3b04b"/><path d="M-11-22H11Q34-12 34 0T11 22H-11Q-34 12-34 0T-11-22Z" fill="{c}"/><path d="M-6-22Q-17 0-6 22H6Q17 0 6-22Z" fill="#ffcf70" opacity=".8"/><path d="M-11-22Q-30 0-11 22M11-22Q30 0 11 22M0-22V22" fill="none" stroke="#5c0f0a" stroke-width="1.4" opacity=".6"/><path d="M0 29V38M-4 38H4L6 58H-6Z" fill="#e3b04b" stroke="#e3b04b"/></g>'
svg('a-crest',120,60,'<path d="M60 8V20" stroke="#e3b04b" stroke-width="2"/><path d="M53 19H67V23H53ZM53 45H67V49H53Z" fill="#e3b04b"/><path d="M53 23H67Q82 28 82 34T67 45H53Q38 40 38 34T53 23Z" fill="#d8321f" stroke="#5c0f0a" stroke-width="1.6"/><path d="M56 23Q48 34 56 45H64Q72 34 64 23Z" fill="#ffd98a"/><path d="M57 49H63L64 60H56Z" fill="#e3b04b"/>','',CREST)
def eaves(x,y,w,h,wall,tone): # a tiled roof whose corners turn up, wooden front with lit paper windows
    r=h*.3; s=f'<path d="M{x+18} {y+r:.0f}H{x+w-18}V1080H{x+18}Z" fill="{wall}"/>'
    n=max(2,int(w//64)); g=(w-36)/n
    for j in range(3):
        for i in range(n):
            X=x+18+g*i+g*.16; Y=y+r+26+j*104
            if Y<940: s+=f'<path d="M{f(X)} {f(Y)}h{f(g*.68)}v62h{f(-g*.68)}z" fill="{R.choice(("#f2b04e","#e9963a","#3a1712","#f7c86c"))}"/><path d="M{f(X+g*.17)} {f(Y)}v62M{f(X+g*.34)} {f(Y)}v62M{f(X+g*.51)} {f(Y)}v62M{f(X)} {f(Y+20)}h{f(g*.68)}M{f(X)} {f(Y+42)}h{f(g*.68)}" stroke="#2a0d0a" stroke-width="3"/>'
        if j<2: s+=f'<path d="M{x+4} {y+r+100+j*104:.0f}H{x+w-4}V{y+r+110+j*104:.0f}H{x+4}Z" fill="#2a0d0a"/>'
    s+=f'<path d="M{x-30} {y+r-24:.0f}Q{x+8} {y+r-4:.0f} {x+34} {y+14}Q{x+40} {y} {x+56} {y}H{x+w-56}Q{x+w-40} {y} {x+w-34} {y+14}Q{x+w-8} {y+r-4:.0f} {x+w+30} {y+r-24:.0f}Q{x+w+6} {y+r+16:.0f} {x+w-20} {y+r+12:.0f}H{x+20}Q{x-6} {y+r+16:.0f} {x-30} {y+r-24:.0f}Z" fill="{tone}"/><path d="'+''.join(f'M{f(x+56+i*17)} {y+6}L{f(x+34+i*(17+44/max(1,(w-112)/17)))} {y+r+8:.0f}' for i in range(int((w-112)//17)+1))+f'" stroke="#1a0a10" stroke-width="3" opacity=".55"/><path d="M{x+44} {y-7}H{x+w-44}V{y+3}H{x+44}Z" fill="#1a0a10"/><path d="M{x+44} {y-7}q-14-2-16-16q14 2 26 16zM{x+w-44} {y-7}q14-2 16-16q-14 2-26 16z" fill="#c99a45"/>'
    return s
b='<rect width="1920" height="1080" fill="url(#s)"/><circle cx="1240" cy="150" r="112" fill="#ffedc2"/><circle cx="1240" cy="150" r="176" fill="#ffd98a" opacity=".12"/><path d="M1170 96q26-14 50 2t34-4M1262 196q20 8 44-6" stroke="#ecc98a" stroke-width="7" fill="none" opacity=".7"/>'
b+=''.join(f'<circle cx="{ri(0,1920)}" cy="{ri(0,340)}" r="{f(ru(1,2.6))}" fill="#ffe9bd" opacity="{f(ru(.3,.9))}"/>' for _ in range(90))
b+='<path d="M0 470Q180 330 360 430T760 390T1130 440T1500 360T1920 450V700H0Z" fill="#331226"/>'
# a tower with three roofs in the distance
b+=''.join(f'<path d="M{880-w*.32:.0f} {y+20}H{880+w*.32:.0f}V{y+110}H{880-w*.32:.0f}Z" fill="#4a1720"/><path d="M{880-w*.12:.0f} {y+44}h{w*.24:.0f}v50h{-w*.24:.0f}z" fill="#e9963a"/><path d="M{880-w*.72:.0f} {y+14}Q{880-w*.4:.0f} {y+20} {880-w*.26:.0f} {y-24}H{880+w*.26:.0f}Q{880+w*.4:.0f} {y+20} {880+w*.72:.0f} {y+14}Q{880+w*.5:.0f} {y+42} {880+w*.4:.0f} {y+34}H{880-w*.4:.0f}Q{880-w*.5:.0f} {y+42} {880-w*.72:.0f} {y+14}Z" fill="#23101f"/>' for y,w in ((386,250),(280,200),(180,150)))+'<path d="M880 158V96M870 128h20M873 114h14" stroke="#c99a45" stroke-width="5"/>'
b+=''.join(eaves(x,y,w,300,c,q) for x,y,w,c,q in ((1040,470,260,'#4d1914','#2c1324'),(560,500,230,'#561d15','#2c1324'),(250,450,300,'#5e2117','#341626'),(1320,440,290,'#5e2117','#341626'),(-60,400,300,'#6d2a1a','#3d1a29'),(1620,390,340,'#6d2a1a','#3d1a29')))
b+='<rect y="880" width="1920" height="200" fill="url(#w)"/><path d="M0 866H1920V890H0Z" fill="#2a0d0a"/><path d="M700 890Q960 740 1220 890" fill="none" stroke="#6d2a1a" stroke-width="26"/><path d="M700 866Q960 712 1220 866" fill="none" stroke="#c99a45" stroke-width="7"/><path d="'+''.join(f'M{x} {f(866-154*.5*(1-((x-960)/260)**2))}v26' for x in range(740,1200,40))+'" stroke="#c99a45" stroke-width="5"/>'
b+='<path d="'+''.join(f'M{x} {y}h{w}' for x,y,w in ((ri(0,1840),ri(900,1072),ri(16,90)) for _ in range(110)))+'" stroke="#f2a24a" stroke-width="3" opacity=".42" stroke-linecap="round"/>'+''.join(f'<g transform="translate({x} {y})"><ellipse rx="34" ry="8" fill="#ffb14e" opacity=".3"/><path d="M-13 0L-9-22H9L13 0Z" fill="#ffcf70"/><path d="M-20 2Q0 12 20 2L12-3H-12Z" fill="#e65a7a"/></g>' for x,y in ((160,970),(420,1030),(600,950),(1330,1000),(1560,940),(1790,1030),(960,1040)))
for x0,y0,x1,y1,sg,n in ((-40,26,760,8,92,7),(640,-6,1500,20,78,7),(1400,10,1980,40,86,5)):
    b+=f'<path d="M{x0} {y0}Q{(x0+x1)/2} {(y0+y1)/2+sg*1.1:.0f} {x1} {y1}" fill="none" stroke="#1a0a10" stroke-width="4"/>'
    for i in range(1,n+1): u=i/(n+1); b+=lantern((1-u)**2*x0+2*u*(1-u)*(x0+x1)/2+u*u*x1,(1-u)**2*y0+2*u*(1-u)*((y0+y1)/2+sg*1.1)+u*u*y1+34,.8,('#d8321f','#e2842a','#c22a4c')[i%3])
svg('a-bg',1920,1080,b,lg('s',(0,'#1d1030'),(.3,'#45183a'),(.55,'#8a2d3a'))+lg('w',(0,'#4a1a2c'),(1,'#1d1030')),SLICE)

# American: New York in the jazz years; stepped lines of gold and a fan in every corner
DE,DG='#0d1f1b','#dcb860'
fan=lambda x,y,r0,r1,a0,a1,n,w:''.join((lambda q:f'<path d="M{f(x+r0*math.cos(q))} {f(y+r0*math.sin(q))}L{f(x+r1*math.cos(q))} {f(y+r1*math.sin(q))}" stroke="{DG}" stroke-width="{w}"/>')(a0+(a1-a0)*i/(n-1)) for i in range(n))
svg('n-frame',300,300,band(0,34,'#07120f')+line4(5,DG,5)+four(f'<path d="M100 16H50V33H33V50H16V100M100 24H60V43H43V60H24V100" fill="none" stroke="{DG}" stroke-width="3"/><path d="M99.500 16H200.500M99.500 24H200.500" stroke="{DG}" stroke-width="3"/>'+fan(8,8,12,34,.05,math.pi/2-.05,6,3)))
svg('n-crest',120,60,f'<path d="M24 44A36 36 0 0 1 96 44Z" fill="{DE}" stroke="{DG}" stroke-width="3"/>'+fan(60,44,12,35,-math.pi,0,11,2.4)+f'<path d="M48 44A12 12 0 0 1 72 44Z" fill="{DG}"/><path d="M8 44H112M18 50H102" stroke="{DG}" stroke-width="3"/>','',CREST)
b='<rect width="1920" height="1080" fill="url(#s)"/><g fill="#dcb860">'+''.join(f'<path d="M960 1000L{f(960+2200*math.cos(q))} {f(1000+2200*math.sin(q))}L{f(960+2200*math.cos(q+.045))} {f(1000+2200*math.sin(q+.045))}Z" opacity="{.2 if i%2 else .1}"/>' for i,q in enumerate(-math.pi+i*math.pi/28 for i in range(29)))+'</g>'
b+=''.join(f'<circle cx="960" cy="1000" r="{r}" fill="none" stroke="#dcb860" stroke-width="3" opacity=".35"/>' for r in (430,446,700,716,732))
def deco(x,y,w,steps,c,ed,lit=1): # a tower that steps back as it climbs, with standing ribs
    s=''; H=1080-y; cx=x+w/2; hw=w/2; tops=[]
    for i,(p,q) in enumerate(steps): # (part of the width, part of the height at which it begins)
        a,yy=hw*p,y+H*q; tops.append((a,yy))
    d=f'M{f(cx-hw)} 1080'; 
    for a,yy in tops[::-1]: d+=f'V{f(yy)}H{f(cx-a)}' if 0 else f'L{f(cx-a)} {f(yy+0)}'
    # stepped outline, built from the bottom up
    pts=[]; 
    for i in range(len(tops)-1,-1,-1):
        a,yy=tops[i]; nxt=tops[i+1][1] if i+1<len(tops) else 1080; pts+=[(cx-a,nxt),(cx-a,yy)]
    o=pts+[(2*cx-px,py) for px,py in pts[::-1]]
    s+=f'<path d="{P(o,1)}" fill="{c}" stroke="{ed}" stroke-width="3.4"/>'
    s+=f'<path d="'+''.join(f'M{f(cx+a*g)} {f(yy+16)}V{f((tops[i+1][1] if i+1<len(tops) else 1080)-8)}' for i,(a,yy) in enumerate(tops) for g in (-.6,-.2,.2,.6))+f'" stroke="{ed}" stroke-width="2.4" opacity=".55"/>'
    if lit: s+='<path d="'+''.join(f'M{f(cx+a*g-3)} {f(yy+20+j*22)}h6v11h-6z' for i,(a,yy) in enumerate(tops) for g in (-.8,-.4,0,.4,.8) for j in range(int(((tops[i+1][1] if i+1<len(tops) else 1080)-yy-24)//22)) if R.random()<.36)+'" fill="#ffe3a0"/>'
    return s
ST=((.3,0),(.52,.12),(.76,.3),(1,.5)); S2=((.46,0),(.7,.1),(1,.26))
b+=''.join(deco(x,y,w,s,'#16332d','#7d7a4a',0) for x,y,w,s in ((60,330,150,S2),(270,240,130,ST),(470,300,160,S2),(700,220,120,ST),(1110,250,130,ST),(1290,320,150,S2),(1480,230,130,ST),(1700,300,160,S2)))
b+=''.join(deco(x,y,w,s,'#0f2521','#b99a50') for x,y,w,s in ((-40,430,200,S2),(170,330,190,ST),(390,470,180,S2),(580,360,170,ST),(1180,390,180,ST),(1390,480,190,S2),(1590,320,200,ST),(1800,440,190,S2)))
# the tall one with a crown of arches, and the one with a mast
b+=deco(840,300,240,((.62,0),(.8,.16),(1,.34)),'#0a1916','#dcb860')+''.join(f'<path d="M{960-r} {304-i*46}A{r} {r*1.15:.0f} 0 0 1 {960+r} {304-i*46}Z" fill="#0a1916" stroke="#dcb860" stroke-width="4"/>'+''.join(f'<path d="M{f(960+r*.8*math.cos(q))} {f(300-i*46+r*.86*math.sin(q))}l-7-15h14z" fill="#ffe3a0"/>' for q in (-2.5,-2.03,-1.57,-1.11,-.64)) for i,r in enumerate((74,58,43,29)))+'<path d="M950 134L960 14L970 134Z" fill="#dcb860"/>'
b+=''.join(f'<path d="M{x} {y}V{y-h}" stroke="#dcb860" stroke-width="{w}"/>' for x,y,h,w in ((335,240,130,6),(760,220,120,5),(1175,250,150,6),(1545,230,140,5),(265,330,70,5),(1690,320,90,6)))
b+='<g transform="translate(1350 66)"><path d="M-130 0Q-110-40 0-40T140 0Q110 40 0 40T-130 0Z" fill="#cfd6c4" stroke="#dcb860" stroke-width="4"/><path d="M-130 0Q0-14 140 0M-120-14Q0-34 126-12M-120 14Q0 34 126 12" fill="none" stroke="#6d7a66" stroke-width="3"/><path d="M-104-22L-156-46V-6L-122-4ZM-104 22L-156 46V6L-122 4Z" fill="#dcb860"/><path d="M-26 40H40L30 56H-18Z" fill="#16332d" stroke="#dcb860" stroke-width="3"/></g>'
b+='<path d="M0 1010H1920V1080H0Z" fill="#07120f"/><path d="M0 1010H1920M0 1022H1920" stroke="#dcb860" stroke-width="4"/>'
svg('n-bg',1920,1080,b,lg('s',(0,'#0a1b18'),(.55,'#1c4038'),(.95,'#7b7a44')),SLICE)

# African: indigo cloth, a woven border in strips of colour, the savanna under a great sun
IN,OC='#171b45','#e8a12f'
KE=('#e8a12f','#c8371f','#2f8a4a','#f4e6c4')
svg('f-frame',300,300,band(0,36,'#120d12')+line4(3.5,OC,5)+line4(36,OC,4)+four(''.join(f'<path d="M{a} {a}H{40-a}V{40-a}H{a}Z" fill="{c}"/>' for a,c in ((7,KE[1]),(11.5,'#120d12'),(14.5,KE[3]),(17.5,KE[2])))+f'<path d="M44 8H92V32H44Z" fill="{KE[0]}"/><path d="M44 32L56 8L68 32ZM68 32L80 8L92 32Z" fill="{KE[2]}"/><path d="M8 44H32V92H8Z" fill="{KE[1]}"/><path d="M8 44L32 56L8 68ZM8 68L32 80L8 92Z" fill="{KE[3]}"/>'))
svg('f-orn',300,300,four(f'<path d="M104 8H124V32H104Z" fill="{KE[2]}"/><path d="M104 14H124M104 20H124M104 26H124" stroke="{KE[0]}" stroke-width="3"/><path d="M128 8H172V32H128Z" fill="{KE[1]}"/><path d="M128 20L139 8L150 20L139 32ZM150 20L161 8L172 20L161 32Z" fill="{KE[0]}"/><path d="M134 20L139 14.500L144 20L139 25.500ZM156 20L161 14.500L166 20L161 25.500Z" fill="#120d12"/><path d="M176 8H196V32H176Z" fill="{KE[3]}"/><path d="M176 8H186V20H176ZM186 20H196V32H186Z" fill="#120d12"/>'))
svg('f-crest',120,60,f'<path d="M24 26Q60 52 96 26" fill="none" stroke="#120d12" stroke-width="7"/><path d="M24 26Q60 52 96 26" fill="none" stroke="{OC}" stroke-width="3"/>'+''.join(f'<circle cx="{f((1-u)**2*24+2*u*(1-u)*60+u*u*96)}" cy="{f((1-u)**2*26+2*u*(1-u)*52+u*u*26)}" r="{6.4 if i%2 else 4.8}" fill="{KE[(1,2,3)[i%3]]}" stroke="#120d12" stroke-width="1.8"/>' for i,u in ((i,i/10) for i in range(11)) if i!=5)+f'<path d="M60 32L70 45L60 59L50 45Z" fill="{OC}" stroke="#120d12" stroke-width="2"/><circle cx="60" cy="45" r="4" fill="#c8371f"/>','',CREST)
SI='#150e24'
b='<rect width="1920" height="1080" fill="url(#s)"/>'+''.join(f'<circle cx="1010" cy="330" r="{r}" fill="#ffd27a" opacity="{o}"/>' for r,o in ((420,.08),(330,.12),(260,.2)))+'<circle cx="1010" cy="330" r="200" fill="url(#o)"/>'
b+=''.join(f'<path d="M{x} {y}h{w}q12 0 12 7t-12 7H{x-24}q-12 0-12-7t12-7z" fill="{c}" opacity=".7"/>' for x,y,w,c in ((120,210,420,'#a03a56'),(1300,250,460,'#c2553f'),(420,300,360,'#d9703a'),(1450,340,380,'#e58a3c'),(0,370,300,'#e58a3c'),(1080,390,330,'#f3b255')))
# the snow-topped mountain
b+='<path d="M120 640Q360 560 500 400Q560 340 640 344Q720 340 790 410Q930 570 1200 640Z" fill="#5b3160"/><path d="M500 400Q560 340 640 344Q720 340 790 410L766 432L738 412L712 446L680 414L650 452L618 416L590 448L560 414L530 430Z" fill="#fbeee0"/><path d="M640 344Q720 340 790 410Q930 570 1200 640H800Q780 480 640 344Z" fill="#3d2050" opacity=".55"/>'
b+='<path d="M0 640Q300 604 700 630T1400 616T1920 640V1080H0Z" fill="#b5532c"/><path d="M0 720Q420 676 900 710T1920 700V1080H0Z" fill="#8a3a28"/><path d="M0 830Q500 776 1000 822T1920 806V1080H0Z" fill="#4c2030"/>'
def acacia(x,y,k): return f'<g transform="translate({x} {y}) scale({k})" fill="{SI}"><path d="M-7 0Q-4-60-10-92L-56-140L-50-146L-8-112L-4-150H4L6-108L52-150L58-144L12-88Q6-50 9 0Z"/><path d="M-120-140Q-100-176-40-172Q0-196 44-176Q104-180 124-142Q60-152 0-146T-120-140ZM-70-172Q-30-206 24-196Q60-196 76-178Q0-172-70-172Z"/></g>'
b+=acacia(330,660,.8)+acacia(1180,650,.62)+acacia(820,652,.42)
def giraffe(x,y,k): return f'<g transform="translate({x} {y}) scale({k})" fill="{SI}"><path d="M-34 0V-62Q-36-88-16-92L18-100Q30-150 40-186L36-196L42-198L46-190L64-182Q68-176 60-174L50-174Q44-130 38-92Q36-74 30-62V0H22V-56H-8L-24-56V0Z"/><path d="M-34-84Q-46-70-44-44" fill="none" stroke="{SI}" stroke-width="4"/></g>'
b+=giraffe(560,728,.8)+giraffe(650,734,.62)
def elephant(x,y,k): return f'<g transform="translate({x} {y}) scale({k})" fill="{SI}"><path d="M-70 0V-50Q-76-100-20-104Q30-110 48-92Q80-100 88-66Q92-40 86-8Q84 4 76 0Q80-30 72-48Q60-40 48-44V0H26V-30H-28V0Z"/><path d="M70-50Q86-40 100-44Q90-32 72-40Z" fill="#fbeee0"/><path d="M36-88Q20-74 28-50Q44-44 52-60Z" fill="#2c1c3c"/></g>'
b+=elephant(1300,742,.95)+elephant(1440,748,.6)
# the baobab: a trunk like a tower, bare branches like roots
def limb(x,y,a,l,w,dp):
    X,Y=x+l*math.cos(a),y+l*math.sin(a); s=f'<path d="M{f(x)} {f(y)}Q{f(x+l*.5*math.cos(a-.16))} {f(y+l*.5*math.sin(a-.16))} {f(X)} {f(Y)}" stroke-width="{f(w)}"/>'
    if dp: return s+''.join(limb(X,Y,a+d,l*ru(.6,.78),w*.58,dp-1) for d in ((-.62,.05,.6) if dp>1 else (-.5,.42)))
    T[0]+=f'<ellipse cx="{f(X)}" cy="{f(Y)}" rx="{ri(18,32)}" ry="{ri(8,13)}"/>'; return s
T=['']; br=''.join(limb(1690+dx,470,a,130,46,3) for dx,a in ((-56,-2.5),(-24,-1.95),(24,-1.3),(58,-.7)))
b+=f'<g fill="none" stroke="{SI}" stroke-linecap="round">{br}</g><g fill="#2a3a2a">{T[0]}</g><path d="M1590 900Q1624 780 1606 640Q1596 520 1624 450H1760Q1790 520 1776 640Q1764 790 1806 900Z" fill="{SI}"/><path d="M1650 880Q1668 700 1652 480M1700 880Q1704 700 1700 480M1744 880Q1732 700 1744 490" fill="none" stroke="#33203f" stroke-width="5"/>'
b+='<path d="M0 900Q600 858 1200 896T1920 880V1080H0Z" fill="#150e24"/><path d="'+''.join(f'M{x} {900+ri(-8,20)}q{ri(-10,10)} -{ri(20,40)} {ri(-16,20)} -{ri(40,74)}' for x in range(0,1920,13))+f'" fill="none" stroke="{SI}" stroke-width="3.4"/>'
# along the ground runs a strip of the same cloth as the frames
b+=''.join(f'<g transform="translate({x} 1022)"><path d="M0 0H80V58H0Z" fill="{KE[i%3]}"/><path d="M0 29L20 0L40 29L20 58ZM40 29L60 0L80 29L60 58Z" fill="#150e24"/><path d="M10 29L20 14L30 29L20 44ZM50 29L60 14L70 29L60 44Z" fill="{KE[3]}"/></g>' for i,x in enumerate(range(0,1920,80)))
b+=''.join(f'<path d="M{x-22*k} {y-6*k}Q{x-9*k} {y-14*k} {x} {y}Q{x+10*k} {y-15*k} {x+24*k} {y-8*k}Q{x+8*k} {y-6*k} {x} {y+5*k}Q{x-8*k} {y-5*k} {x-22*k} {y-6*k}Z" fill="{SI}"/>' for x,y,k in ((700,70,1),(752,92,.8),(800,66,.7),(840,100,.6),(1180,60,.8)))
svg('f-bg',1920,1080,b,lg('s',(0,'#262a66'),(.2,'#5b2f6e'),(.38,'#b84a4a'),(.52,'#ee8a3a'),(.62,'#fbc564'))+'<radialGradient id="o"><stop stop-color="#fff3c8"/><stop offset=".75" stop-color="#ffd980"/><stop offset="1" stop-color="#ffbd55"/></radialGradient>',SLICE)
# ── end regions ──
# ── three desktops: Microsoft (colour tiles), macOS (windows), GNOME (the overview); backgrounds and icons are ours
wave=lambda y,a,ph,n=1.5:[(x,y+a*math.sin(ph+x/1920*math.tau*n)+a*.45*math.sin(ph*1.7+x/1920*math.tau*n*1.9)) for x in range(-80,2081,80)]
def smooth(q): # a soft line through the points
    s=f'M{f(q[0][0])} {f(q[0][1])}'
    for (x0,y0),(x1,y1) in zip(q[1:],q[2:]): s+=f'Q{f(x0)} {f(y0)} {f((x0+x1)/2)} {f((y0+y1)/2)}'
    return s+f'L{f(q[-1][0])} {f(q[-1][1])}'
# Microsoft: bands of fine lines swing through a deep blue
b='<rect width="1920" height="1080" fill="url(#s)"/><g fill="none" stroke-linecap="round">'
for y0,a,ph,n,c,k in ((760,210,.4,.9,'#4f8fe8',22),(420,170,2.3,.8,'#3fc1c9',16),(980,130,4.1,1.1,'#8f7be8',14)):
    b+=f'<path d="{"".join(smooth(wave(y0+i*9,a+i*5,ph+i*.035,n)) for i in range(k))}" stroke="{c}" stroke-width="2" opacity=".34"/><path d="{smooth(wave(y0+k*4,a+k*3,ph+k*.017,n))}" stroke="{c}" stroke-width="150" opacity=".1"/>'
svg('p-bg',1920,1080,b+'</g>','<linearGradient id="s" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#0d1c3c"/><stop offset=".6" stop-color="#15346e"/><stop offset="1" stop-color="#0f2450"/></linearGradient>',SLICE)
# macOS: folds of coloured light, one behind the other, early in the morning
G=(('#ffd9c2','#ffb3a7'),('#ffc09f','#f58a9b'),('#f99bb0','#c76bc0'),('#c98be0','#7f63d6'),('#8f9cf0','#4d6be0'),('#6bb9f2','#2f63cf'),('#3f86de','#22459e'))
b='<rect width="1920" height="1080" fill="url(#s)"/><circle cx="1420" cy="215" r="250" fill="#fff6e2" opacity=".55"/><circle cx="1420" cy="215" r="120" fill="#fffaf0"/>'
for i,(c1,c2) in enumerate(G):
    q=wave(330+i*108,58+i*9,.6+i*1.15,.62+.07*i); b+=f'<path d="{smooth(q)}V1080H-40Z" fill="url(#w{i})"/><path d="{smooth(q)}" fill="none" stroke="#fff" stroke-width="3" opacity=".4"/>'
svg('q-bg',1920,1080,b,'<linearGradient id="s" x2="0" y2="1"><stop stop-color="#dfe6fa"/><stop offset=".5" stop-color="#ffe6d6"/></linearGradient>'+''.join(f'<linearGradient id="w{i}" x1="0" y1="0" x2=".7" y2="1"><stop stop-color="{a}"/><stop offset="1" stop-color="{c}"/></linearGradient>' for i,(a,c) in enumerate(G)),SLICE)
# GNOME: a large sheet of dark paper folded into facets
R.seed(48); cols,rows=8,5; V=[[(x*1920/cols+(R.uniform(-80,80) if 0<x<cols else 0),y*1080/rows+(R.uniform(-60,60) if 0<y<rows else 0)) for x in range(cols+1)] for y in range(rows+1)]
def shade(x,y,k):
    u=min(1,max(0,.62*x/1920+.38*y/1080)); a,c=((26,42,86),(64,32,84)); return '#'+''.join(f'{int(max(0,min(255,(p+(q-p)*u)*k))):02x}' for p,q in zip(a,c))
b=''
for y in range(rows):
    for x in range(cols):
        p1,p2,p3,p4=V[y][x],V[y][x+1],V[y+1][x+1],V[y+1][x]
        for tri in ((p1,p2,p3),(p1,p3,p4)) if (x+y)%2 else ((p1,p2,p4),(p2,p3,p4)):
            cx,cy=sum(q[0] for q in tri)/3,sum(q[1] for q in tri)/3; c=shade(cx,cy,R.uniform(.72,1.22)); b+=f'<path d="{P(tri,1)}" fill="{c}" stroke="{c}" stroke-width="1"/>'
svg('o-bg',1920,1080,b,'',SLICE)
# its application icons, 96 px each: music, paper, films, books, comics, notes, assistant, system
IC=(('#e5406f','#b01f4d','<path d="M38 66V30l28-7v36" fill="none" stroke="#fff" stroke-width="6"/><ellipse cx="31" cy="66" rx="9" ry="7.500" fill="#fff"/><ellipse cx="59" cy="59" rx="9" ry="7.500" fill="#fff"/>'),
('#f1ece0','#c9c0aa','<path d="M26 28H70M26 40H46M26 50H46M26 60H70M26 69H58" stroke="#2c2a26" stroke-width="5"/><path d="M52 38H70V52H52Z" fill="#2c2a26"/>'),
('#3d4a66','#232c42','<path d="M24 42H72V70H24Z" fill="#fff"/><path d="M23 38L70 24L73 33L26 47Z" fill="#ffd34d"/><path d="M34 34.500l7 7M48 30.500l7 7M61 26.500l7 7" stroke="#3d4a66" stroke-width="5"/>'),
('#c4752c','#8f4d14','<path d="M48 32Q36 23 22 27V67Q36 63 48 71Q60 63 74 67V27Q60 23 48 32Z" fill="#fff"/><path d="M48 32V71" stroke="#c4752c" stroke-width="4"/>'),
('#f2a51f','#bd7608','<path d="M22 28H74V60H50L36 73V60H22Z" fill="#fff"/><path d="M48 33V47M48 52V56" stroke="#bd5a08" stroke-width="7"/>'),
('#2fa66a','#167044','<path d="M28 22H62V74H28Z" fill="#fff"/><path d="M35 34H55M35 44H55M35 54H46" stroke="#2fa66a" stroke-width="4.500"/><path d="M48 66L68 40L76 46L56 71L46 74Z" fill="#ffd34d" stroke="#167044" stroke-width="2"/>'),
('#7a5be0','#4c32a6','<path d="M48 20Q51 45 76 48Q51 51 48 76Q45 51 20 48Q45 45 48 20Z" fill="#fff"/><path d="M70 20Q71 28 79 29Q71 30 70 38Q69 30 61 29Q69 28 70 20Z" fill="#ffd34d"/>'),
('#5f7284','#394857',f'<g transform="translate(48 48)"><path d="{"".join(f"M-5-27H5V-16H-5Z" for _ in range(1))}" fill="#fff"/>'+''.join(f'<path d="M-5.500-28H5.500L7-15H-7Z" fill="#fff" transform="rotate({i*45})"/>' for i in range(8))+'<circle r="19" fill="#fff"/><circle r="8.500" fill="#5f7284"/></g>'))
svg('o-icons',768,96,''.join(f'<g transform="translate({i*96} 0)"><rect x="6" y="9" width="84" height="84" rx="22" fill="{d}"/><rect x="6" y="5" width="84" height="84" rx="22" fill="{c}"/>{g}</g>' for i,(c,d,g) in enumerate(IC)))
# the four doors that came later: GitHub, arXiv, Top 10, Biểu mẫu; same eight places, so the looks count the same way
IC2=(('#2b3038','#14171c','<path d="M24 72V54H34V72ZM40 72V44H50V72ZM56 72V34H66V72Z" fill="#fff"/><path d="M25 42L42 30L52 34L70 18" fill="none" stroke="#ffd34d" stroke-width="5"/>'),
('#b3322c','#7d1d18','<path d="M30 20H58L68 30V76H30Z" fill="#fff"/><path d="M37 38H61M37 48H61M37 58H61M37 68H52" stroke="#b3322c" stroke-width="4.500"/>'),
('#2f6fc0','#1c4a88','<path d="M20 74V56H37V74ZM40 74V44H57V74ZM60 74V60H77V74Z" fill="#fff"/><path d="M48.500 14L52.500 24L63 25L55 31.500L57.500 42L48.500 36L39.500 42L42 31.500L34 25L44.500 24Z" fill="#ffd34d"/>'),
('#15877f','#0b5751','<path d="M27 24H69V76H27Z" fill="#fff"/><path d="M39 19H57V29H39Z" fill="#ffd34d"/><path d="M47 42H62M47 54H62M47 66H62" stroke="#15877f" stroke-width="4.500"/><path d="M33 42L36 45L41 38M33 54L36 57L41 50M33 66L36 69L41 62" fill="none" stroke="#15877f" stroke-width="3.500"/>'),
('#23598f','#143a62','<path d="M35 36H61M35 36V64H61M48 36V50" fill="none" stroke="#fff" stroke-width="4"/><path d="M20 26H40V46H20ZM56 54H76V74H56Z" fill="#fff"/><path d="M56 26H76V46H56Z" fill="#ffd34d"/>'),
('#d06d4c','#8a3f26','<path d="M20 28L38 22L52 70L34 76Z" fill="#fff"/><path d="M40 20H58V72H40Z" fill="#ffd34d"/><path d="M62 22L80 28L64 76L50 70Z" fill="#1c8f8a"/>'))
svg('o-icons2',768,96,''.join(f'<g transform="translate({i*96} 0)"><rect x="6" y="9" width="84" height="84" rx="22" fill="{d}"/><rect x="6" y="5" width="84" height="84" rx="22" fill="{c}"/>{g}</g>' for i,(c,d,g) in enumerate(IC2)))
# ── end desktops ──
# ── Golden Gate: the steel of the bridge for a frame, the bridge in the morning fog for a backdrop ──
IO,ID,IL='#bf3f22','#7d2413','#e2714d'
rib=lambda w,c,*ys:f'<path d="'+''.join(f'M99.500 {y}H200.500' for y in ys)+f'" stroke="{c}" stroke-width="{w}"/>'
STEP='M0 0H100V34H78V44H62V52H52V62H44V78H34V100H0Z'
svg('b-frame',300,300,band(0,34,IO)+four(rib(5,IL,3.5)+rib(3,ID,10,24)+rib(2,IL,12.5,26.5)+rib(4,ID,32)+
 f'<path d="{STEP}" fill="{IO}"/><path d="M100 32H76V42H60V50H50V60H42V76H32V100" fill="none" stroke="{ID}" stroke-width="4"/><path d="M100 26.500H70V36H54V44H44V54H36V70H26.500V100M100 12.500H12.500V100" fill="none" stroke="{IL}" stroke-width="2"/><path d="M100 24H68V34H52V42H42V52H34V68H24V100M100 10H10V100" fill="none" stroke="{ID}" stroke-width="3"/><path d="M100 3.500H3.500V100" fill="none" stroke="{IL}" stroke-width="5"/>'
 +''.join(f'<circle cx="{x}" cy="{y}" r="3.600" fill="{ID}"/><circle cx="{x-.8}" cy="{y-1}" r="2.500" fill="{IL}"/>' for x,y in ((18,18),(33,18),(18,33),(48,18),(18,48),(63,18),(18,63),(34,34))))+line4(1,ID,2))
# a tower: two legs that step in as they rise, tied by four panelled struts
def tower(x,top,deck,base,k,near=1):
    A,B,C=(IO,ID,IL) if near else ('#cf7a63','#b0604d','#dc9682'); H=deck-top; g=46*k; s=''
    T=((0,13),(.23,17),(.47,21),(.72,25)); Y=lambda q:top+H*q
    for m in (-1,1):
        for i,(q,w) in enumerate(T):
            y0=Y(q); y1=Y(T[i+1][0]) if i<3 else base; w=w*k; cx=x+m*g
            s+=f'<path d="M{f(cx-w)} {f(y0)}H{f(cx+w)}V{f(y1)}H{f(cx-w)}Z" fill="{A}"/><path d="M{f(cx+w*.45)} {f(y0)}H{f(cx+w)}V{f(y1)}H{f(cx+w*.45)}Z" fill="{B}"/><path d="M{f(cx-w*.9)} {f(y0)}V{f(y1)}M{f(cx-w*.2)} {f(y0+8*k)}V{f(y1)}" stroke="{C}" stroke-width="{f(3*k)}"/><path d="M{f(cx-w-3*k)} {f(y0)}H{f(cx+w+3*k)}" stroke="{B}" stroke-width="{f(5*k)}"/>'
    for i,(q,w) in enumerate(T):
        y=Y(q)+(10*k if i==0 else 0); h=(44+i*7)*k; a=x-g+w*k*.9; b=x+g-w*k*.9; n=5
        s+=f'<path d="M{f(a)} {f(y)}H{f(b)}V{f(y+h)}L{f(b-9*k)} {f(y+h)}V{f(y+h-9*k)}H{f(a+9*k)}V{f(y+h)}H{f(a)}Z" fill="{A}"/><path d="'+''.join(f'M{f(a+(b-a)*(j+.5)/n)} {f(y+7*k)}V{f(y+h-14*k)}' for j in range(n))+f'" stroke="{B}" stroke-width="{f(4*k)}"/><path d="M{f(a)} {f(y+2*k)}H{f(b)}" stroke="{C}" stroke-width="{f(3*k)}"/>'
    a,b=x-g+20*k,x+g-20*k; h=(base-deck)/2
    for j in range(2): s+=f'<path d="M{f(a)} {f(deck+12*k+h*j)}L{f(b)} {f(deck+h*(j+1))}M{f(b)} {f(deck+12*k+h*j)}L{f(a)} {f(deck+h*(j+1))}" stroke="{B}" stroke-width="{f(9*k)}"/>'
    return s
svg('b-crest',120,60,f'<path d="M0 46Q34 42 52 12M120 46Q86 42 68 12" fill="none" stroke="{ID}" stroke-width="6"/><path d="M0 46Q34 42 52 12M120 46Q86 42 68 12" fill="none" stroke="{IL}" stroke-width="2.500"/><path d="M10 45V54M20 43V54M30 38V54M40 30V54M110 45V54M100 43V54M90 38V54M80 30V54" stroke="{ID}" stroke-width="1.800"/><path d="M0 52H120V58H0Z" fill="{IO}"/><path d="M0 52H120" stroke="{IL}" stroke-width="1.500"/><path d="M45 58V22H47V10H49V3H56V10H64V3H71V10H73V22H75V58H65V44H55V58Z" fill="{IO}" stroke="{ID}" stroke-width="2.500"/><path d="M55 14H65V22H55ZM55 28H65V37H55Z" fill="#dfe7e6" stroke="{ID}" stroke-width="2"/><path d="M49.500 12V56M70.500 12V56" stroke="{IL}" stroke-width="2"/>','',CREST)
# the edge of the bars: one span of the main cable after another
cab=lambda x:2+8*(1-((x-60)/60)**2)
svg('b-cable',120,14,f'<path d="{P([(x,cab(x)) for x in range(0,121,5)])}" fill="none" stroke="{IO}" stroke-width="1.800"/><path d="'+''.join(f'M{x} {f(cab(x))}V12' for x in range(10,120,10))+f'" stroke="{IO}" stroke-width=".9"/><path d="M0 12.500H120" stroke="{IO}" stroke-width="3"/><path d="M0 0V14M120 0V14" stroke="{ID}" stroke-width="5"/>','','width="120" height="14"')
R.seed(1937); X1,X2,TOP1,TOP2=430,1560,70,300
dk=lambda x:742-(x-0)*.034                      # the road, falling away to the right
def cable(x):                                    # main span, and the side spans beyond each tower
    if x<X1: return TOP1+20+(X1-x)*1.02
    if x>X2: return TOP2+12+(x-X2)*1.02
    t=(x-X1)/(X2-X1); return (1-t)*(TOP1+20)+t*(TOP2+12)+4*t*(1-t)*(dk((X1+X2)/2)-30-(TOP1+TOP2+32)/2)
def ridge(y,a,ph,n,col,o=1): q=wave(y,a,ph,n); return f'<path d="{smooth(q)}V1080H-80Z" fill="{col}" opacity="{o}"/>'
def fog(y,h,ph,n,o,i): q=wave(y,h,ph,n); return f'<path d="{smooth(q)}V{f(y+h*7)}H-80Z" fill="url(#f{i})" opacity="{o}"/>'
b='<rect width="1920" height="1080" fill="url(#s)"/><circle cx="1130" cy="330" r="560" fill="url(#u)"/><circle cx="1130" cy="330" r="74" fill="#fff8e6" opacity=".9"/>'
b+=ridge(610,44,1.2,1.1,'#a9bfc6',.75)+ridge(668,40,3.9,.9,'#86a3ad',.8)+fog(600,26,.6,1.3,.8,0)
b+='<rect y="800" width="1920" height="280" fill="url(#w)"/><path d="'+''.join(f'M{R.randint(0,1900)} {y}h{R.randint(60,420)}' for y in range(816,1076,7) for _ in range(3))+'" stroke="#f3f7f5" stroke-width="2" opacity=".32"/><path d="'+''.join(f'M{1130-R.randint(20,150)} {y}h{R.randint(60,240)}' for y in range(806,1070,9))+'" stroke="#ffe9cf" stroke-width="3" opacity=".7"/>'
# the far headland, then the far tower in the fog
b+='<path d="M1290 806Q1380 700 1470 676T1640 590Q1730 520 1820 500T2000 470V812Z" fill="#5f8089"/><path d="M1440 806Q1560 742 1660 700T1850 610L2000 570V812Z" fill="#456a72"/>'
b+=tower(X2,TOP2,dk(X2),800,.62,0)
xs=[x for x in range(-20,1941,30)]
b+=f'<path d="{"".join(f"M{x} {f(cable(x))}V{f(dk(x))}" for x in xs if cable(x)<dk(x)-6)}" stroke="#9a3a22" stroke-width="2.200" opacity=".72"/><path d="{P([(x,min(cable(x),dk(x))) for x in range(-40,1961,20)])}" fill="none" stroke="{ID}" stroke-width="13"/><path d="{P([(x,min(cable(x),dk(x))-3) for x in range(-40,1961,20)])}" fill="none" stroke="{IL}" stroke-width="4"/>'
b+=f'<path d="M-40 {f(dk(-40))}L1960 {f(dk(1960))}V{f(dk(1960)+20)}L-40 {f(dk(-40)+34)}Z" fill="{ID}"/><path d="{"".join(f"M{x} {f(dk(x)+4)}L{x+17} {f(dk(x)+30-x*.006)}L{x+34} {f(dk(x)+4)}" for x in range(-40,1960,34))}" fill="none" stroke="{IL}" stroke-width="3"/><path d="M-40 {f(dk(-40)-3)}L1960 {f(dk(1960)-3)}" stroke="{IO}" stroke-width="9"/>'
b+=fog(716,34,2.2,1.2,.92,1)+tower(X1,TOP1,dk(X1),1010,1.36)
b+=fog(830,34,4.4,1.5,.85,0)
b+='<path d="M-20 1080V846Q80 858 150 902T330 966Q420 990 520 1080Z" fill="#20444b"/><path d="M-20 1080V930Q100 936 200 984T400 1080Z" fill="#15343b"/><path d="M1500 1080Q1600 1010 1720 994T1940 930V1080Z" fill="#20444b"/>'
b+=fog(985,24,1.4,1.8,.75,1)
svg('b-bg',1920,1080,b,lg('s',(0,'#a9c0ca'),(.32,'#d3dfe1'),(.56,'#f4e6d6'),(.74,'#e6ebe8'))+lg('w',(0,'#a5bfc5'),(1,'#5d828b'))+lg('f0',(0,'#f7faf8',.95),(.45,'#f0f5f4',.55),(1,'#eef4f4',0))+lg('f1',(0,'#fdfdfa',1),(.5,'#f3f7f6',.6),(1,'#eef4f4',0))+'<radialGradient id="u"><stop stop-color="#ffeccd" stop-opacity=".95"/><stop offset=".4" stop-color="#ffe6cb" stop-opacity=".5"/><stop offset="1" stop-color="#fbe9d8" stop-opacity="0"/></radialGradient>',SLICE)
# ── Liquid Glass: drops of coloured light with a wet rim, for the panes in front to bend ──
def blob(cx,cy,r,ph,sx=1,sy=1,n=40):
    q=[(cx+sx*r*(1+.13*math.sin(2*t+ph)+.08*math.sin(3*t+ph*2.1)+.04*math.sin(5*t+ph*.7))*math.cos(t),cy+sy*r*(1+.13*math.sin(2*t+ph)+.08*math.sin(3*t+ph*2.1)+.04*math.sin(5*t+ph*.7))*math.sin(t)) for t in (math.tau*i/n for i in range(n))]
    m=[((q[i][0]+q[(i+1)%n][0])/2,(q[i][1]+q[(i+1)%n][1])/2) for i in range(n)]
    return f'M{f(m[-1][0])} {f(m[-1][1])}'+''.join(f'Q{f(q[i][0])} {f(q[i][1])} {f(m[i][0])} {f(m[i][1])}' for i in range(n))+'Z'
DR=((250,250,330,.4,1.25,.95,'#1fb6c9','#0a4f8c'),(1560,190,380,2.1,1.2,.85,'#7a5cf0','#2c1d86'),(960,610,360,3.6,1.5,.8,'#e8567c','#6a1d77'),(300,910,300,5.1,1.3,.9,'#f08a4b','#a02f5c'),(1640,860,360,1.2,1.15,.95,'#19a99a','#0b4a7c'),(860,120,120,4.4,1.2,.9,'#3f8cf0','#1c3aa0'),(1230,930,96,2.9,1.1,1,'#8f6bf5','#3a249c'),(660,900,64,.9,1,1,'#39c4d0','#0e5c93'))
b='<rect width="1920" height="1080" fill="url(#s)"/>'
for i,(x,y,r,ph,sx,sy,c,d) in enumerate(DR):
    e=blob(x,y,r,ph,sx,sy)
    b+=f'<path d="{blob(x+10,y+r*.14,r*1.03,ph,sx,sy)}" fill="#05061a" opacity=".38"/><path d="{e}" fill="url(#d{i})"/><path d="{e}" fill="url(#h)"/><path d="{blob(x,y,r*.965,ph,sx,sy)}" fill="none" stroke="url(#k)" stroke-width="{f(max(5,r*.07))}" opacity=".16"/><path d="{e}" fill="none" stroke="url(#k)" stroke-width="{f(max(3,r*.02))}"/>'
svg('l-bg',1920,1080,b,'<linearGradient id="s" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#0c1440"/><stop offset=".55" stop-color="#191046"/><stop offset="1" stop-color="#07203f"/></linearGradient><radialGradient id="h" cx=".28" cy=".16" r=".62"><stop stop-color="#fff" stop-opacity=".42"/><stop offset=".5" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><linearGradient id="k" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".95"/><stop offset=".4" stop-color="#fff" stop-opacity=".12"/><stop offset=".75" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#fff" stop-opacity=".7"/></linearGradient>'+''.join(f'<linearGradient id="d{i}" x1=".1" y1="0" x2=".8" y2="1"><stop stop-color="{q[6]}"/><stop offset="1" stop-color="{q[7]}"/></linearGradient>' for i,q in enumerate(DR)),SLICE)
# ── Miami: Ocean Drive at eleven in the morning; round streamlined corners, a porthole in each, three speed lines ──
def ring(a,b,ra,rb,c): # between two round squares
    q=lambda i,r:f'M{i+r} {i}H{300-i-r}A{r} {r} 0 0 1 {300-i} {i+r}V{300-i-r}A{r} {r} 0 0 1 {300-i-r} {300-i}H{i+r}A{r} {r} 0 0 1 {i} {300-i-r}V{i+r}A{r} {r} 0 0 1 {i+r} {i}Z'
    return f'<path d="{q(a,ra)}{q(b,rb)}" fill="{c}" fill-rule="evenodd"/>'
KT='#0f7f86'
def stucco(name,wall,dark,line): # one hotel front, three colours of it
    svg(name,300,300,f'<path d="M0 0H300V300H0ZM100 34H200A66 66 0 0 1 266 100V200A66 66 0 0 1 200 266H100A66 66 0 0 1 34 200V100A66 66 0 0 1 100 34Z" fill="{wall}" fill-rule="evenodd"/>'
      +line4(1.5,dark,3)+ring(8,12,60,57,'#fffaf3')+ring(17,21,62,59,line)+ring(26,29,64,62,'#fffaf3')+ring(31,35,68,65,dark)
      +four(f'<circle cx="21" cy="21" r="12.500" fill="{wall}"/><circle cx="21" cy="21" r="11" fill="#fffaf3" stroke="{dark}" stroke-width="2"/><circle cx="21" cy="21" r="6.500" fill="#4cc4c6" stroke="{dark}" stroke-width="1.600"/><path d="M17.500 20.500A4 4 0 0 1 21 17.200" fill="none" stroke="#fff" stroke-width="1.800" stroke-linecap="round"/>'))
stucco('k-frame','#f7afb9','#b8405f','#2fa9a8'); stucco('k2-frame','#a5dfd0','#1f7f78','#f0809a'); stucco('k3-frame','#fbdc92','#b8703a','#2fa9a8')
svg('k-crest',120,60,f'<g stroke="#8f2c49" stroke-width="1.800" stroke-linejoin="round"><path d="M38 46V25Q38 18 45 18H75Q82 18 82 25V46Z" fill="#fff3ea"/><path d="M46 46V15Q46 9 52 9H68Q74 9 74 15V46Z" fill="#8ad8ca"/><path d="M54 46V8Q54 2 60 2Q66 2 66 8V46Z" fill="#f58ba2"/><path d="M22 39H98Q102 39 102 43Q102 47 98 47H22Q18 47 18 43Q18 39 22 39Z" fill="#fff3ea"/><path d="M10 48H110Q114 48 114 52Q114 56 110 56H10Q6 56 6 52Q6 48 10 48Z" fill="#f7afb9"/></g><path d="M60 9V36" stroke="#fff" stroke-width="2.200" stroke-linecap="round"/><circle cx="50" cy="20" r="2" fill="#fff"/><circle cx="70" cy="20" r="2" fill="#fff"/>','',CREST)
# the edge of the bars: the awning of a café
svg('k-awning',48,14,'<path d="M0 0H24V6A12 7.500 0 0 1 0 6Z" fill="#f0809a"/><path d="M24 0H48V6A12 7.500 0 0 1 24 6Z" fill="#fffaf3"/><path d="M24 6A12 7.500 0 0 0 48 6" fill="none" stroke="#e8a9b4" stroke-width="1"/><path d="M0 0H48V2H0Z" fill="#b8405f"/>','','width="48" height="14"')
# the plane that tows a sign along the beach
svg('k-plane',600,72,'<path d="M150 34Q200 26 236 34" fill="none" stroke="#17343d" stroke-width="2"/><path d="M236 10L252 34L236 58Z" fill="#c22a5c"/><path d="M252 12Q340 4 420 13T588 11L574 35L588 59Q500 66 420 57T252 58Z" fill="#fffaf3" stroke="#c22a5c" stroke-width="3" stroke-linejoin="round"/><text x="270" y="48" font-family="Arial,sans-serif" font-weight="700" font-size="37" fill="#c22a5c" textLength="292" lengthAdjust="spacing">COZYROOM</text>'
 '<path d="M6 34Q10 22 34 22L118 27L138 8H152L148 34L152 40L60 48Q14 50 6 34Z" fill="#fbdc92" stroke="#17343d" stroke-width="2.500" stroke-linejoin="round"/><path d="M42 22Q50 10 64 12L74 24Z" fill="#8fd9e0" stroke="#17343d" stroke-width="2.500"/><path d="M44 34H104L112 41H52Z" fill="#f0809a" stroke="#17343d" stroke-width="2.500" stroke-linejoin="round"/><path d="M5 14V54" stroke="#17343d" stroke-width="3" opacity=".55"/><circle cx="40" cy="56" r="6" fill="#17343d"/>')
R.seed(1935)
def hotel(x,w,top,wall,shade,trim,txt,base=842):
    c=x+w/2; H=base-top; fw=w*.2; s=''
    # a stepped crown, the body, its shaded side
    s+=f'<path d="M{f(c-w*.34)} {top+40}V{top+18}H{f(c+w*.34)}V{top+40}Z" fill="{wall}"/><path d="M{x} {base}V{top+46}Q{x} {top+36} {x+10} {top+36}H{f(x+w-10)}Q{f(x+w)} {top+36} {f(x+w)} {top+46}V{base}Z" fill="{wall}"/><path d="M{f(x+w-w*.1)} {top+36}H{f(x+w-10)}Q{f(x+w)} {top+36} {f(x+w)} {top+46}V{base}H{f(x+w-w*.1)}Z" fill="{shade}"/>'
    s+=f'<path d="M{f(c-w*.34)} {top+18}H{f(c+w*.34)}M{x} {top+37}H{f(x+w)}" stroke="{trim}" stroke-width="7"/>'
    y=top+66; n=0
    while y<base-110: # a row of windows under one long eyebrow
        for m in (-1,1):
            a=c+m*fw*.75; b2=c+m*(w/2-10); l,r=min(a,b2),max(a,b2); g=(r-l-8)/2
            s+=f'<path d="M{f(l-3)} {y-9}H{f(r+3)}" stroke="{trim}" stroke-width="6" stroke-linecap="round"/><path d="M{f(l)} {y}h{f(g)}v34h-{f(g)}zM{f(l+g+8)} {y}h{f(g)}v34h-{f(g)}z" fill="#5fb9c2"/><path d="M{f(l)} {y}h{f(g)}v11h-{f(g)}zM{f(l+g+8)} {y}h{f(g)}v11h-{f(g)}z" fill="#c9eff0"/>'
        y+=66; n+=1
    # the fin with its neon letters
    s+=f'<path d="M{f(c-fw/2)} {base-86}V{top+6}Q{f(c-fw/2)} {top-26} {f(c)} {top-26}Q{f(c+fw/2)} {top-26} {f(c+fw/2)} {top+6}V{base-86}Z" fill="#fffaf3" stroke="{trim}" stroke-width="5"/>'
    s+=f'<g font-family="Arial,sans-serif" font-weight="700" font-size="{f(fw*.72)}" fill="#d6336c" text-anchor="middle">'+''.join(f'<text x="{f(c)}" y="{f(top+fw*.62+i*fw*.86)}">{ch}</text>' for i,ch in enumerate(txt))+'</g>'
    # porch
    s+=f'<path d="M{x-8} {base-84}H{f(x+w+8)}V{base-68}H{x-8}Z" fill="{trim}"/><path d="M{x+8} {base-68}H{f(x+w-8)}V{base}H{x+8}Z" fill="#3f8d97"/><path d="'+''.join(f'M{f(x+8+i*(w-16)/5)} {base-68}V{base}' for i in range(6))+f'" stroke="#fffaf3" stroke-width="9"/>'
    return s
def flamingo(x,y,k,m=1,down=0):
    neck='M20 -70C44 -84 40 -112 24 -124C10 -136 14 -160 32 -158' if not down else 'M20 -70C48 -76 58 -46 50 -20C48 -10 50 -2 56 2'
    head='<circle cx="34" cy="-156" r="8" fill="#f2738f"/><path d="M39-161Q54-158 52-143Q46-149 38-149Z" fill="#fbe6dc"/><path d="M50-153Q54-150 52-143L46-148Z" fill="#17343d"/>' if not down else '<circle cx="56" cy="2" r="8" fill="#f2738f"/><path d="M52 8Q52 22 64 24Q62 14 63 6Z" fill="#17343d"/>'
    return f'<g transform="translate({x} {y}) scale({m*k} {k})"><path d="M-4-48V0H8M8-48L10-24L2 0" fill="none" stroke="#e0607f" stroke-width="4"/><path d="{neck}" fill="none" stroke="#f2738f" stroke-width="10" stroke-linecap="round"/><path d="M-46-58Q-30-92 6-88Q30-84 28-66Q22-44-6-44Q-28-44-46-58Z" fill="#f58ba2"/><path d="M-46-58Q-26-76 4-72Q-10-52-46-58Z" fill="#e0607f"/>{head}</g>'
def bars(x,y,k,o=1): return f'<g fill="#fff" opacity="{o}">'+''.join(f'<rect x="{f(x+a*k)}" y="{f(y+j*15*k)}" width="{f(w*k)}" height="{f(9*k)}" rx="{f(4.5*k)}"/>' for j,(a,w) in enumerate(((70,110),(30,210),(0,290),(50,190))))+'</g>' # a cloud, the way a poster of 1935 draws it
b='<rect width="1920" height="1080" fill="url(#s)"/><circle cx="1010" cy="300" r="300" fill="#fff6d8" opacity=".5"/>'
b+=bars(120,40,1)+bars(560,26,.8,.95)+bars(1080,60,1.05,.9)+bars(1490,22,.85)+bars(800,130,.7,.8)
KP=lambda x,y,h,k,lean:palm(x,y,h,k,lean).replace(INK,'#b98a5e',1).replace(INK,'#3f9f78')
b+=KP(470,860,700,.8,-24)+KP(1300,860,730,.8,30)
for q in ((-60,250,150,'#fbdc92','#efc673','#e07f5a','PHIM'),(180,230,250,'#a5dfd0','#86cabb','#1f8f88','SÁCH'),(520,280,170,'#fff1e6','#f3d9c9','#ee7f97','COZY'),(830,250,96,'#f7afb9','#ea94a2','#1f8f88','NHẠC'),(1110,240,210,'#bfe3f2','#a2cfe2','#ee7f97','BÁO'),(1380,260,130,'#fbdc92','#efc673','#1f8f88','TRUYỆN'),(1670,290,170,'#f7afb9','#ea94a2','#1f8f88','NHẠC')): b+=hotel(*q)
# the promenade, hedges, palms in front
b+='<path d="M0 836H1920V880H0Z" fill="#6fb98f"/><path d="'+''.join(f'M{x} 846A26 20 0 0 1 {x+52} 846Z' for x in range(0,1920,52))+'" fill="#5aa77d"/><path d="M0 872H1920V894H0Z" fill="#fff7ec"/><path d="M0 892H1920V898H0Z" fill="#e8cbb4"/>'
b+=KP(36,900,850,1.02,-46)+KP(780,900,760,.9,-34)+KP(1080,900,800,.94,26)+KP(1640,900,860,1,-34)+KP(1860,900,780,1,30)
b+='<rect y="898" width="1920" height="182" fill="url(#n)"/>'
# the lifeguard's hut
b+='<g stroke="#17343d" stroke-width="3" stroke-linejoin="round"><path d="M310 1010V950M440 1010V950M375 1010V950" stroke="#fffaf3" stroke-width="12"/><path d="M296 952H454V938H296Z" fill="#fffaf3"/><path d="M312 938V852H438V938Z" fill="#f58ba2"/><path d="M344 938V876H380V938Z" fill="#17808a"/><path d="M394 878H424V904H394Z" fill="#c9eff0"/><path d="M296 854L322 820H428L454 854Z" fill="#fbdc92"/><path d="M452 944L560 1010" stroke="#fffaf3" stroke-width="12"/></g><path d="M312 868H438M312 922H344M380 922H438" stroke="#fffaf3" stroke-width="6"/><path d="M375 820V778" stroke="#17343d" stroke-width="4"/><path d="M377 778H412L402 789L412 800H377Z" fill="#2fa9a8"/>'
def shade2(x,y,k,c): return f'<g transform="translate({x} {y}) scale({k})"><path d="M0 0V92" stroke="#fffaf3" stroke-width="6"/><path d="M-78 8Q-64-46 0-50Q64-46 78 8Q58-4 39 8Q20-4 0 8Q-20-4-39 8Q-58-4-78 8Z" fill="{c}"/><path d="M-39 8Q-34-40 0-50Q34-40 39 8Q20-4 0 8Q-20-4-39 8Z" fill="#fffaf3"/></g>'
b+=shade2(900,930,1,'#2fa9a8')+shade2(1190,944,.9,'#ee7f97')+shade2(1500,926,1.05,'#f2b84b')
# the water comes up the sand
b+=f'<path d="{smooth(wave(1028,9,.5,2.4))}V1080H-80Z" fill="#fffdf8"/><path d="{smooth(wave(1038,9,.7,2.4))}V1080H-80Z" fill="#5fcfcb"/><path d="{smooth(wave(1060,7,2,3))}V1080H-80Z" fill="#2fb3b6"/>'
b+=flamingo(1740,1056,.98,-1)+flamingo(1640,1064,.84,1,1)+flamingo(120,1060,.96,1)+flamingo(700,1058,.7,-1)
svg('k-bg',1920,1080,b,lg('s',(0,'#93dbe4'),(.35,'#cdeff0'),(.7,'#fff0dc'),(1,'#ffe3cf'))+lg('n',(0,'#fbe6c4'),(1,'#f3d3a4')),SLICE)
# ── Retro: the living room of 1974; walnut with a cream piping, a wallpaper of ovals, five stripes that turn a corner ──
OAK=((0,2,'#2a140a'),(2,7,'#8d5228'),(7,9,'#6f3d1c'),(9,14,'#a86a34'),(14,15.5,'#7d4720'),(15.5,21,'#98602e'),(21,22.5,'#6f3d1c'),(22.5,27,'#8a5028'),(27,28.5,'#2a140a'),(28.5,32.5,'#f3deb0'),(32.5,35,'#2a140a'))
svg('r-frame',300,300,''.join(ring(a,b_,48-a,48-b_,c) for a,b_,c in OAK)+ring(2,27,46,21,'url(#h)'),'<linearGradient id="h" x2=".25" y2="1"><stop stop-color="#ffe2b0" stop-opacity=".34"/><stop offset=".4" stop-color="#ffe2b0" stop-opacity=".04"/><stop offset="1" stop-color="#1a0a03" stop-opacity=".34"/></linearGradient>')
svg('r-crest',120,60,'<rect x="8" y="9" width="104" height="42" rx="13" fill="#2a140a"/><rect x="10" y="11" width="100" height="38" rx="11" fill="#d9c6a0"/><rect x="14" y="15" width="92" height="30" rx="8" fill="#2a140a"/><rect x="15.500" y="16.500" width="89" height="27" rx="6.500" fill="#fbecc6"/><path d="'+''.join(f'M{x} 22V{34 if i%4==0 else 29}' for i,x in enumerate(range(22,99,4)))+'" stroke="#4a2614" stroke-width="1.500"/><path d="M22 38.500H98" stroke="#d9541e" stroke-width="2.400"/>','',CREST)
R.seed(1974)
W1,W2,W3='#3a2012','#48291a','#54301d'
def oval(x,y): return f'<g transform="translate({x} {y})"><path d="M0-88Q58-44 58 0T0 88Q-58 44-58 0T0-88Z" fill="{W2}"/><path d="M0-62Q40-32 40 0T0 62Q-40 32-40 0T0-62Z" fill="{W1}"/><path d="M0-40Q25-20 25 0T0 40Q-25 20-25 0T0-40Z" fill="{W3}"/><circle r="8" fill="{W1}"/></g>'
b=f'<rect width="1920" height="1080" fill="{W1}"/>'+''.join(oval(x*116+(58 if y%2 else 0),y*90-10) for y in range(14) for x in range(18))
SX=('#f6deA6'.lower(),'#f0b22e','#e2672a','#a83a1c','#6b2c14')
def sweep(i,w=31): # one stripe: in from the right, round the corner, down, round again and out to the left
    d=i*w; r=250-d+w*2.5; q=250+d-w*2.5
    return f'<path d="M1960 {f(16+d)}H760A{f(r+62)} {f(r+62)} 0 0 0 {f(448-w*2.5+d)} {f(16+d+r+62)}V{f(800)}A{f(q)} {f(q)} 0 0 1 {f(448-w*2.5+d-q)} {f(800+q)}H-40" fill="none" stroke="{SX[i]}" stroke-width="{w+.8}"/>'
b+='<g>'+''.join(sweep(i) for i in range(5))+'</g>'
# a second bundle, lower right
b+=''.join(f'<circle cx="1920" cy="1080" r="{520-i*31}" fill="none" stroke="{c}" stroke-width="31.800"/>' for i,c in enumerate(SX))
svg('r-bg',1920,1080,b,'',SLICE)
# ── Chill ── the view from a room in the evening: hills, a town out of focus, rain on the glass; a cat asleep on the door
R.seed(2125)
def dot(x,y,r,c,o): return f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r)}" fill="{c}" opacity="{f(o*100)}%"/>'
b='<rect width="1920" height="1080" fill="url(#s)"/>'
b+=ridge(560,34,.4,9,'#5a5478',.75)+ridge(660,40,2.1,8,'#443f62',.9)+ridge(770,30,4.2,7,'#322f4b')
LAMP=('#ffd59a','#ffbf7d','#ffe7c4','#f39c86','#a9c7d6')
for i in range(74): # the lights of the town, out of focus
    x=ru(0,1920); y=ru(690,1040); r=ru(9,34)*(.6+.6*(y-690)/350); c=R.choice(LAMP); b+=dot(x,y,r,c,.17)+f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r*.92)}" fill="none" stroke="{c}" stroke-width="1.6" opacity=".34"/>'
drops=''
for i in range(210): # drops on the glass
    x=ru(0,1920); y=ru(0,1080); r=ru(1.8,5.4); drops+=f'<path d="M{f(x)} {f(y-r*1.25)}Q{f(x+r*1.05)} {f(y-r*.2)} {f(x+r*.86)} {f(y+r*.4)}A{f(r*.86)} {f(r*.86)} 0 0 1 {f(x-r*.86)} {f(y+r*.4)}Q{f(x-r*1.05)} {f(y-r*.2)} {f(x)} {f(y-r*1.25)}Z"/>'
trails=''.join(f'M{f(x)} {f(y)}q{f(ru(-5,5))} {f(h*.5)} {f(ru(-3,3))} {f(h)}' for x,y,h in ((ru(0,1920),ru(-40,700),ru(110,330)) for _ in range(26)))
b+=f'<path d="{trails}" fill="none" stroke="#dfe6f5" stroke-width="2" stroke-linecap="round" opacity=".13"/><g fill="#eef2fb" opacity=".26">{drops}</g>'
svg('h-bg',1920,1080,b,lg('s',(0,'#262b41'),(.34,'#3f4060'),(.56,'#7d6480'),(.68,'#c08a7f'),(1,'#d9a583')),SLICE)
svg('h-cat',220,150,'<path d="M150 84C176 82 186 96 183 114C181 128 172 134 175 144" fill="none" stroke="#171a29" stroke-width="13" stroke-linecap="round"/>'
    '<path d="M18 86C12 66 20 54 32 48L30 27Q31 22 36 25L50 38Q58 36 66 38L79 25Q84 22 85 27L85 47C104 33 138 34 157 52C172 66 173 78 168 88Z" fill="#171a29"/>'
    '<path d="M31 26L50 38Q58 36 66 38L84 26M85 47C104 33 138 34 157 52" fill="none" stroke="#ffcf94" stroke-width="3.4" stroke-linecap="round" opacity=".95"/>'
    '<path d="M35 63q6 5 12 0M64 63q6 5 12 0M53 70l5 0-2.500 3Z" fill="none" stroke="#ffe2b8" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>'
    '<path d="M36 88Q38 78 50 79Q58 80 58 88ZM70 88Q72 79 84 80Q92 81 92 88Z" fill="#23273b"/>')
BULB=[(k*60+30,) for k in range(8)]
sag=lambda x: 6+24*(1-((x-240)/240)**2)
svg('h-lights',480,64,f'<path d="M0 6Q240 54 480 6" fill="none" stroke="#141724" stroke-width="2.400"/>'+''.join(f'<circle cx="{x}" cy="{f(sag(x)+15)}" r="17" fill="url(#g)"/><path d="M{x} {f(sag(x)-1)}v7" stroke="#141724" stroke-width="5"/><path d="M{x} {f(sag(x)+5)}q7.500 5 6 12a6 6 0 0 1-12 0q-1.500-7 6-12Z" fill="#ffdca6"/>' for (x,) in BULB),'<radialGradient id="g"><stop stop-color="#ffc67e" stop-opacity=".75"/><stop offset="1" stop-color="#ffc67e" stop-opacity="0"/></radialGradient>')
# ── Movements ── eleven styles of screen design; only the ones with a place or a material need a drawing
R.seed(1984)
b='' # walnut planks of a desk
for i in range(8):
    x=i*150; c=R.choice(('#4a3324','#523928','#432d1f','#4d3626')); b+=f'<rect x="{x}" width="150" height="700" fill="{c}"/>'
    for k in range(9): y0=ru(0,150); b+=f'<path d="M{f(x+y0)} 0Q{f(x+y0+ru(-16,16))} {f(ru(150,350))} {f(x+y0+ru(-7,7))} 350T{f(x+y0)} 700" fill="none" stroke="{R.choice(("#2e1d12","#6a4a33"))}" stroke-width="{f(ru(.8,2.6))}" opacity=".34"/>'
    b+=f'<path d="M{x} 0V700" stroke="#1d110a" stroke-width="3.500"/><path d="M{x+3} 0V700" stroke="#7d5a40" stroke-width="1.200" opacity=".5"/>'
svg('u-wood',1200,700,b)
b='<rect width="120" height="120" fill="#7a4524"/>' # leather: small soft pebbles, repeats without a seam
for i in range(230):
    x,y,r=ru(0,120),ru(0,120),ru(1.6,4.2)
    for dx in (0,-120,120):
        for dy in (0,-120,120):
            if -5<x+dx<125 and -5<y+dy<125: b+=f'<ellipse cx="{f(x+dx)}" cy="{f(y+dy)}" rx="{f(r)}" ry="{f(r*.78)}" fill="{"#8a5230" if i%2 else "#6a3a1c"}" opacity=".55"/>'
svg('u-leather',120,120,b)
svg('u-linen',24,24,'<rect width="24" height="24" fill="#2d2b29"/><path d="'+''.join(f'M0 {y+.5}H24' for y in range(0,24,3))+'" stroke="#3a3835" stroke-width="1" stroke-dasharray="5 1 3 2 7 1"/><path d="'+''.join(f'M{x+.5} 0V24' for x in range(0,24,3))+'" stroke="#201e1c" stroke-width="1" stroke-dasharray="3 2 6 1 4 1" opacity=".7"/>')
svg('i-star',120,120,'<path d="'+P([pol(60,60,(56 if i%2==0 else 36),math.pi*i/12) for i in range(24)],True)+'" fill="#ff8ac2" stroke="#000" stroke-width="5" stroke-linejoin="round"/><path d="M52 80V44L78 38V73" fill="none" stroke="#000" stroke-width="6" stroke-linejoin="round"/><circle cx="45" cy="80" r="8.500"/><circle cx="71" cy="74" r="8.500"/>')
# Y2K: a blue horizon with a grid, drops of chrome, four-point sparkles
def spark(x,y,r,c='#fff',o=1): return f'<path d="M{f(x)} {f(y-r)}Q{f(x+r*.1)} {f(y-r*.1)} {f(x+r)} {f(y)}Q{f(x+r*.1)} {f(y+r*.1)} {f(x)} {f(y+r)}Q{f(x-r*.1)} {f(y+r*.1)} {f(x-r)} {f(y)}Q{f(x-r*.1)} {f(y-r*.1)} {f(x)} {f(y-r)}Z" fill="{c}" opacity="{o}"/>'
b='<rect width="1920" height="1080" fill="url(#s)"/><circle cx="1560" cy="250" r="620" fill="url(#p)"/><path d="'+''.join(f'M960 640L{x} 1080' for x in range(-2400,4400,170))+''.join(f'M0 {f(640+440*(k/12)**1.9)}H1920' for k in range(13))+'" stroke="#4fa8ff" stroke-width="1.600" opacity=".5"/><path d="M0 640H1920" stroke="#bfe4ff" stroke-width="3"/>'
for x,y,r,sx in ((210,250,96,1.5),(1700,470,130,1.35),(1120,110,58,1.7),(60,760,120,1.2),(1420,930,86,1.5)): b+=f'<path d="{blob(x,y,r,x*.01,sx,.86)}" fill="url(#c)" stroke="#e9f2ff" stroke-width="2"/><ellipse cx="{f(x-r*.4)}" cy="{f(y-r*.42)}" rx="{f(r*.42)}" ry="{f(r*.16)}" fill="#fff" opacity=".8" transform="rotate(-14 {x} {y})"/>'
b+=''.join(spark(x,y,r) for x,y,r in ((470,120,34),(520,190,14),(1330,330,26),(830,70,18),(1840,130,30),(340,520,20),(1010,470,16)))
svg('y-bg',1920,1080,b,lg('s',(0,'#060b2e'),(.42,'#10308c'),(.592,'#2f78e0'),(.593,'#0a1a5c'),(1,'#050a2c'))+'<radialGradient id="p"><stop stop-color="#ff6fc4" stop-opacity=".5"/><stop offset="1" stop-color="#ff6fc4" stop-opacity="0"/></radialGradient>'+lg('c',(0,'#f7fbff'),(.3,'#9db6de'),(.48,'#33508f'),(.56,'#dbe8fb'),(.8,'#8fa9d6'),(1,'#f0f6ff')),SLICE)
# Frutiger Aero: sky, sun, a hill of grass, bubbles, a ribbon of light
b='<rect width="1920" height="1080" fill="url(#s)"/><circle cx="330" cy="120" r="560" fill="url(#o)"/>'
b+=''.join(f'<path d="M-40 {y}C480 {y-190} 900 {y+190} 1960 {y-110}V{y-86}C900 {y+230} 480 {y-130} -40 {y+34}Z" fill="#fff" opacity="{o}"/>' for y,o in ((470,.34),(530,.22),(400,.16)))
b+=''.join(f'<ellipse cx="{x}" cy="{y}" rx="{r}" ry="{f(r*.3)}" fill="#fff" opacity=".62"/><ellipse cx="{f(x-r*.3)}" cy="{f(y-r*.2)}" rx="{f(r*.46)}" ry="{f(r*.3)}" fill="#fff" opacity=".66"/>' for x,y,r in ((1430,170,190),(1700,300,130),(860,130,110)))
b+='<path d="M0 850Q520 700 1060 800T1920 730V1080H0Z" fill="url(#g)"/><path d="M0 940Q640 800 1240 910T1920 860V1080H0Z" fill="url(#h)"/>'
bl=''
for i in range(420): x=ru(0,1920); y=ru(930,1080); h=ru(16,54); k=ru(-12,12); bl+=f'M{f(x)} {f(y)}q{f(k*.3)} {f(-h*.6)} {f(k)} {f(-h)}q{f(-k*.3+3)} {f(h*.5)} {f(5-k)} {f(h)}Z'
b+=f'<path d="{bl}" fill="#8fd63f" opacity=".6"/>'
for i in range(26): x,y,r=ru(40,1880),ru(80,960),ru(9,44); b+=f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r)}" fill="#fff" fill-opacity=".14" stroke="#fff" stroke-opacity=".75" stroke-width="1.800"/><ellipse cx="{f(x-r*.32)}" cy="{f(y-r*.46)}" rx="{f(r*.36)}" ry="{f(r*.2)}" fill="#fff" opacity=".85"/>'
svg('z-bg',1920,1080,b,lg('s',(0,'#58b7ee'),(.4,'#9fdcf9'),(.75,'#e4f8ff'))+'<radialGradient id="o"><stop stop-color="#fff"/><stop offset=".2" stop-color="#fffbe0" stop-opacity=".8"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>'+lg('g',(0,'#b6e65a'),(1,'#4b9d22'))+lg('h',(0,'#8ed23c'),(1,'#2c7a14')),SLICE)
# Vernacular Web: the starry tile every home page had
svg('j-stars',220,220,'<rect width="220" height="220" fill="#05051c"/>'+''.join(f'<circle cx="{f(ru(4,216))}" cy="{f(ru(4,216))}" r="{f(ru(.6,1.7))}" fill="{R.choice(("#fff","#fff","#ffe9a0","#a9d4ff"))}"/>' for _ in range(46))+spark(52,70,11,'#fff7c2')+spark(168,150,8,'#c9e6ff')+spark(140,34,6))
# Aqua: folds of blue light
b='<rect width="1920" height="1080" fill="url(#s)"/>'+''.join(f'<path d="M-60 {f(900-i*96)}C{f(420+i*22)} {f(300-i*40)} {f(980-i*10)} {f(1220-i*92)} 1980 {f(420-i*76)}V{f(520-i*66)}C{f(1100-i*10)} {f(1290-i*84)} {f(520+i*22)} {f(420-i*34)} -60 {f(1010-i*92)}Z" fill="#dff0ff" opacity="{f(100*(.05+.018*(i%4)))}%"/>' for i in range(9))
svg('x-bg',1920,1080,b,'<linearGradient id="s" x2="1" y2="1"><stop stop-color="#3d72c8"/><stop offset=".45" stop-color="#2f62bd"/><stop offset="1" stop-color="#1a3a8a"/></linearGradient>',SLICE)
# Windows Aero: beams of an aurora over a dark sea
b='<rect width="1920" height="1080" fill="url(#s)"/><circle cx="380" cy="880" r="720" fill="url(#a)"/><circle cx="1560" cy="260" r="700" fill="url(#b)"/>'+''.join(f'<path d="M{x} -20L{x+w} -20L{x+w*2-760} 1100L{x-820} 1100Z" fill="url(#c)" opacity="{o}"/>' for x,w,o in ((900,150,.5),(1130,70,.4),(1420,210,.34),(1760,90,.42),(620,60,.3)))+'<path d="M-40 760C520 560 1040 900 1960 520" fill="none" stroke="#c6fff0" stroke-width="3" opacity=".4"/><path d="M-40 800C560 610 1080 930 1960 590" fill="none" stroke="#8fe6ff" stroke-width="2" opacity=".34"/>'
svg('q2-bg',1920,1080,b,lg('s',(0,'#0a2136'),(.6,'#06263a'),(1,'#03111d'))+'<radialGradient id="a"><stop stop-color="#1f9c5c" stop-opacity=".85"/><stop offset="1" stop-color="#1f9c5c" stop-opacity="0"/></radialGradient><radialGradient id="b"><stop stop-color="#1c74b8" stop-opacity=".9"/><stop offset="1" stop-color="#1c74b8" stop-opacity="0"/></radialGradient>'+lg('c',(0,'#b8f5ff',0),(.4,'#9ff0d8',.55),(1,'#9ff0d8',0)),SLICE)
# Atlas: a globe made of points, some of its lands lit
R.seed(77); G=math.pi*(3-math.sqrt(5)); LAND=[(ru(-1,1),ru(-1,1),ru(-1,1),ru(.34,.62)) for _ in range(9)]; rows={}
for i in range(1500):
    y=1-2*(i+.5)/1500; r=math.sqrt(1-y*y); a=G*i; x,z=r*math.cos(a),r*math.sin(a)
    if z<-.05: continue
    lit=any(math.dist((x,y,z),[v/math.hypot(p,q,s) for v in (p,q,s)])<d for p,q,s,d in LAND); edge=1-max(z,0); o=(.8 if lit else .2)*(.55+.45*edge); k=(round(o,1),'#8fb0dc' if edge>.72 else '#e6edf6'); rows.setdefault(k,[]).append(f'M{f(500+x*470)} {f(500+y*470)}h0')
svg('at-globe',1000,1000,'<circle cx="500" cy="500" r="498" fill="url(#g)"/><g fill="none" stroke-linecap="round" stroke-width="4.200">'+''.join(f'<path d="{"".join(v)}" stroke="{c}" opacity="{o}"/>' for (o,c),v in sorted(rows.items()))+'</g>','<radialGradient id="g"><stop offset=".6" stop-color="#7fa6d8" stop-opacity=".02"/><stop offset=".93" stop-color="#7fa6d8" stop-opacity=".12"/><stop offset="1" stop-color="#7fa6d8" stop-opacity="0"/></radialGradient>')
# ── two rooms: Baroque and Indochine ──
# Baroque: a gilded hall by candlelight; the frame is carved and gilded wood, a shell in every corner, acanthus running along the sides
BG1='#cf9a3c'; GILT=((0,3,.24),(3,7,1.34),(7,10,.66),(10,26,.36),(26,30,1.5),(30,33,.86),(33,36,.22))
def lit(col,k): # brighter than 1: towards candlelight, never a raw yellow
    if k<=1: return mul(col,max(.2,k))
    t=min(1,(k-1)*1.25); return '#'+''.join(f'{round(int(col[i:i+2],16)*(1-t)+int("ffedbe"[i-1:i+1],16)*t):02x}' for i in (1,3,5))
def grails(rows,k,x0,x1,m=0): return ''.join(f'<path d="M{(a if m else x0)} {a}H{x1}V{b}H{(b if m else x0)}Z" fill="{lit(BG1,k*v)}"/>' for a,b,v in rows)
def garms(h,v): return grails(GILT,h,0,100.5,1)+f'<g transform="matrix(0 1 1 0 0 0)">{grails(GILT,v,0,100.5,1)}</g>'
def shell(x,y,a,r,n,spread,k,col=BG1): # a scallop: ribs that fan out from one point, light on one side of each
    s=f'<path d="{P([(x,y)]+[pol(x,y,r*(1.07 if i%2 else .97),a-spread-.12+(2*spread+.24)*i/(2*n)) for i in range(2*n+1)],True)}" fill="{lit(col,.24)}" stroke="{lit(col,.24)}" stroke-width="4" stroke-linejoin="round"/>'
    for i in range(n):
        q=a-spread+2*spread*i/(n-1); s+=f'<path d="{leaf(x,y,q,r,r*.17)}" fill="{lit(col,k*(1.25-.5*i/(n-1)))}"/><path d="{leaf(x,y,q-.05,r*.9,r*.045)}" fill="{lit("#ffe9ae",k*(1.05-.35*i/(n-1)))}"/>'
    return s
AC={}
def acanth(x,y,a,L,hand,k,w=4.6):
    key='a'+re.sub(r'\W','_',f'{a}_{L}_{hand}_{w}')
    if key not in AC: AC[key]=''.join(f'<g id="{key}{t}">{scroll(0,0,a,L,hand,1,"leaf","currentColor",w+e)}</g>' for t,e in (('d',3.4),('l',0)))
    return f'<g transform="translate({x} {y})"><use href="#{key}d" color="{lit(BG1,.22)}"/><use href="#{key}l" color="{lit(BG1,k*1.06)}"/><path d="{leaf(0,0,a-hand*.1,L*.34,2)}" fill="{lit("#ffe9ae",k)}"/></g>'
def acd(b): return ''.join(v for k,v in AC.items() if '#'+k+'d' in b)
def acanth0(x,y,a,L,hand,k,w=4.6): return scroll(x,y,a,L,hand,1,'leaf',lit(BG1,.22),w+3.4)+scroll(x,y,a,L,hand,1,'leaf',lit(BG1,k*1.12),w)+f'<path d="{leaf(x,y,a-hand*.1,L*.34,2)}" fill="{lit("#ffe9ae",k)}"/>'
def corner(h,v,k):
    m=(h+v)/2
    return garms(h,v)+acanth(38,18,-.1,62,1,h)+f'<g transform="matrix(0 1 1 0 0 0)">{acanth(38,18,-.1,62,1,v)}</g>'+f'<path d="{leaf(30,30,math.pi/4,42,12)}" fill="{lit(BG1,.24)}"/><path d="{leaf(30,30,math.pi/4,36,8.5)}" fill="{lit(BG1,m*1.2)}"/>'+shell(9,9,math.pi/4,41,7,.98,m)+f'<circle cx="11" cy="11" r="8.4" fill="{lit(BG1,.24)}"/><circle cx="11" cy="11" r="6.4" fill="{lit(BG1,m*1.3)}"/><circle cx="9.4" cy="9.4" r="2.4" fill="#fff0c4"/>'
def orn(k): # two leaves lean away from a small flower; stays clear of the ends of the tile
    s=''
    for d in (1,-1): s+=f'<g transform="translate(150 18) scale({d} 1)"><path d="{leaf(6,0,0,38,6.6)}{leaf(12,2,.42,20,3.8)}{leaf(12,-2,-.42,20,3.8)}{leaf(26,2,.38,16,3)}{leaf(26,-2,-.38,16,3)}" fill="{lit(BG1,k*1.16)}"/><path d="{leaf(8,-1,0,32,1.6)}" fill="{lit("#ffe9ae",k)}"/></g>'
    return s+f'<circle cx="150" cy="18" r="6" fill="{lit(BG1,k*1.4)}"/><circle cx="150" cy="18" r="2.4" fill="#7d1524"/>'
z=framed(corner,lambda k:grails(GILT,k,99.5,200.5)); svg('ba-frame',300,300,z,acd(z)); svg('ba-orn',300,300,framed(lambda *a:'',orn))
z=(''.join(f'<g transform="translate(60 40) scale({d} 1)">{acanth(6,4,-.34,46,1,1.05,4)}</g>' for d in (1,-1))+shell(60,46,-math.pi/2,33,9,1.2,1.1)+f'<circle cx="60" cy="46" r="9.4" fill="{lit(BG1,.24)}"/><circle cx="60" cy="46" r="7.4" fill="{lit(BG1,1.3)}"/><circle cx="60" cy="46" r="4.6" fill="#8f1730"/><circle cx="58.4" cy="44.4" r="1.5" fill="#ffd9d0"/>'); svg('ba-crest',120,60,z,acd(z),CREST)
def swag(x,w,h,top=0): # velvet hung between two points, folds and a gold fringe
    s=f'<path d="M{x} {top}H{x+w}Q{x+w*.86:.0f} {top+h*.9:.0f} {x+w/2:.0f} {top+h}Q{x+w*.14:.0f} {top+h*.9:.0f} {x} {top}Z" fill="url(#v)"/>'
    for i in range(1,6): t=i/6; s+=f'<path d="M{f(x+w*.02*i)} {top}Q{f(x+w*(.16+.02*i))} {f(top+h*t*.92)} {f(x+w/2)} {f(top+h*t)}T{f(x+w-w*.02*i)} {top}" fill="none" stroke="{"#4a0a15" if i%2 else "#b22a3f"}" stroke-width="{f(h*.045)}" opacity="{.75 if i%2 else .5}"/>'
    q=[(x+w*u,top+h*(1-abs(2*u-1)**2.6)) for u in (j/36 for j in range(37))]
    return s+f'<path d="{P(q)}" fill="none" stroke="#8a5f1c" stroke-width="11"/><path d="{P(q)}" fill="none" stroke="#e2b04c" stroke-width="5"/><path d="'+''.join(f'M{f(a)} {f(b+4)}v15' for a,b in q)+'" stroke="#c8922f" stroke-width="5"/>'
def tassel(x,y,k): return f'<g transform="translate({x} {y}) scale({k})"><path d="M0-60V0" stroke="#c8922f" stroke-width="7"/><circle r="13" fill="#e2b04c"/><circle cx="-4" cy="-4" r="4" fill="#fff0c4"/><path d="M-12 10H12L19 74H-19Z" fill="#c8922f"/><path d="M-9 14L-13 72M-3 14L-4 72M4 14L5 72M10 14L14 72" stroke="#7a4c17" stroke-width="3"/><path d="M-13 9H13V19H-13Z" fill="#8f1730"/></g>'
def twist(x,w,y0,y1): # a column that turns like a rope, vine of gilded leaves in the hollow
    n=int((y1-y0)/84); s=f'<path d="M{x-w*.5} {y0}H{x+w*.5}V{y1}H{x-w*.5}Z" fill="#2a0f12"/>'
    for i in range(-1,n+1):
        y=y0+i*84; s+=f'<path d="M{f(x-w*.56)} {y+92}C{f(x-w*.66)} {y+40} {f(x-w*.2)} {y+58} {f(x+w*.56)} {y}C{f(x+w*.68)} {y+44} {f(x+w*.3)} {y+34} {f(x-w*.56)} {y+92}Z" fill="url(#c)"/><path d="M{f(x-w*.42)} {y+70}Q{f(x)} {y+42} {f(x+w*.46)} {y+12}" fill="none" stroke="#f1c9b4" stroke-width="5" opacity=".4"/><path d="{leaf(x-w*.2,y+88,-.5,w*.34,8)}{leaf(x+w*.06,y+72,-.6,w*.32,8)}{leaf(x+w*.1,y+76,.5,w*.2,6)}" fill="#cf9a3c"/>'
    cap=lambda y,d:f'<path d="M{f(x-w*.8)} {y}h{f(w*1.6)}v{16*d}h{f(-w*1.6)}z" fill="#e2b04c"/><path d="M{f(x-w*.7)} {y+16*d}h{f(w*1.4)}l{f(-w*.12)} {54*d}h{f(-w*1.16)}z" fill="#a8752a"/>'+f'<path d="{"".join(leaf(x+w*(-.52+.26*j),y+68*d,-math.pi/2*d,56,11) for j in range(5))}" fill="#f0cc78"/>'
    return s+cap(y0-20,1)+cap(y1+20,-1)
def candle(x,y,k): return f'<g transform="translate({f(x)} {f(y)}) scale({k})"><circle cy="-46" r="60" fill="url(#h)"/><path d="M-6-34H6V0H-6Z" fill="#fff3d6"/><path d="M0-66Q11-48 0-38Q-11-48 0-66Z" fill="#ffd56e"/><path d="M0-56Q5-48 0-41Q-5-48 0-56Z" fill="#fffbe6"/><path d="M-14 0H14L8 9H-8Z" fill="#e2b04c"/></g>'
DM='#3d1116'
b='<rect width="1920" height="1080" fill="url(#s)"/><g opacity=".85">'+''.join(f'<use href="#dm" x="{x}" y="{y}"/>' for x,y in ((x+(150 if j%2 else 0),130+j*190) for j in range(5) for x in range(60,1960,300)))+'</g><rect width="1920" height="1080" fill="url(#h2)"/>'
# gilded panels on the wall
for x,w in ((200,440),(1280,440)):
    b+=f'<path d="M{x} 250Q{x+30} 250 {x+30} 220H{x+w-30}Q{x+w-30} 250 {x+w} 250V800Q{x+w-30} 800 {x+w-30} 830H{x+30}Q{x+30} 800 {x} 800Z" fill="none" stroke="#6d4614" stroke-width="16"/><path d="M{x} 250Q{x+30} 250 {x+30} 220H{x+w-30}Q{x+w-30} 250 {x+w} 250V800Q{x+w-30} 800 {x+w-30} 830H{x+30}Q{x+30} 800 {x} 800Z" fill="none" stroke="#d9a748" stroke-width="7"/>'+shell(x+w/2,250,-math.pi/2,62,9,1.15,1)+''.join(f'<g transform="translate({x+w/2} 236) scale({d} 1)">{acanth(20,0,-.2,120,1,1,7)}</g>' for d in (1,-1))
# the painting on the ceiling comes down behind the chandelier: clouds in an oval
b+='<ellipse cx="960" cy="120" rx="330" ry="250" fill="#6d4614"/><ellipse cx="960" cy="120" rx="318" ry="238" fill="#e2b04c"/><ellipse cx="960" cy="120" rx="300" ry="222" fill="url(#k)"/>'+''.join(f'<ellipse cx="{x}" cy="{y}" rx="{r}" ry="{r*.42:.0f}" fill="{c}" opacity="{o}"/>' for x,y,r,c,o in ((800,230,120,'#f3d9b8',.8),(880,270,130,'#ffeed2',.8),(1080,262,140,'#f3d9b8',.75),(1160,200,90,'#ffeed2',.7),(760,150,70,'#ffeed2',.6),(1000,300,150,'#fff6e4',.7)))
# the floor: marble squares
hy=930; b+=f'<rect y="{hy}" width="1920" height="150" fill="#2b1512"/>'
ys=[hy+150*(j/6)**1.5 for j in range(7)]
for j in range(6):
    for i in range(-13,13):
        if (i+j)%2: continue
        g=lambda i,y:960+i*(90+(y-hy)*.75); b+=f'<path d="M{f(g(i,ys[j]))} {f(ys[j])}L{f(g(i+1,ys[j]))} {f(ys[j])}L{f(g(i+1,ys[j+1]))} {f(ys[j+1])}L{f(g(i,ys[j+1]))} {f(ys[j+1])}Z" fill="#c9a27a" opacity="{.3+.07*j:.2f}"/>'
b+=f'<path d="M0 {hy-34}H1920V{hy}H0Z" fill="#8a5f1c"/><path d="M0 {hy-34}H1920V{hy-26}H0Z" fill="#f0cc78"/>'+twist(70,92,150,930)+twist(1850,92,150,930)
b+=''.join(swag(x,w,h) for x,w,h in ((-40,420,150),(340,360,128),(1220,360,128),(1540,420,150)))+''.join(tassel(x,y,k) for x,y,k in ((360,70,1),(700,62,.9),(1220,62,.9),(1560,70,1)))
# the chandelier
b+='<path d="M960 0V96" stroke="#c8922f" stroke-width="9"/>'+''.join(f'<path d="M960 {190-j*22}Q{960+d*60} {250-j*30} {960+d*r} {176-j*40}" fill="none" stroke="#7a4c17" stroke-width="13"/><path d="M960 {190-j*22}Q{960+d*60} {250-j*30} {960+d*r} {176-j*40}" fill="none" stroke="#f0cc78" stroke-width="6"/>' for d in (1,-1) for j,r in ((0,190),(0,120),(1,80)))
b+='<path d="M960 90Q1000 130 972 170Q990 210 960 236Q930 210 948 170Q920 130 960 90Z" fill="#d9a748" stroke="#7a4c17" stroke-width="4"/>'+''.join(f'<path d="{leaf(960+d*(30+i*32),214-i*9,math.pi/2,24,5)}" fill="#fff6e4" opacity=".85"/>' for d in (1,-1) for i in range(5))+''.join(candle(960+d*r,172-j*40,1) for d in (1,-1) for j,r in ((0,190),(0,120),(1,80)))
svg('ba-bg',1920,1080,b,acd(b)+f'<g id="dm">{motif(0,0,1.05,DM)}</g>'+lg('s',(0,'#1b0a0c'),(.6,'#3a1016'),(1,'#22090c'))+lg('v',(0,'#6d1022'),(.6,'#96192f'),(1,'#5a0c1b'))+lg('k',(0,'#6f93b0'),(.6,'#b9c4bf'),(1,'#f0c992'))+'<linearGradient id="c"><stop stop-color="#5a2a24"/><stop offset=".35" stop-color="#c98a6e"/><stop offset=".7" stop-color="#8a463a"/><stop offset="1" stop-color="#3f1a18"/></linearGradient><radialGradient id="h"><stop stop-color="#ffdf94" stop-opacity=".8"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient><radialGradient id="h2" cx=".5" cy=".12" r=".7"><stop stop-color="#ffb347" stop-opacity=".34"/><stop offset="1" stop-color="#1b0a0c" stop-opacity=".3"/></radialGradient>',SLICE)

# Indochine: a yellow villa with green shutters, a fan on the ceiling, patterned cement tiles; the frame is rosewood with woven cane
RW='#6b3a22'; CANE='#dcb878'; TL='#1f6a5e'; BK='#a8452c'; OC='#e3b04b'
WOODI=((0,2.5,.42),(2.5,6,1.42),(6,9,.95),(9,27,.6),(27,30.5,1.36),(30.5,34,.8),(34,36,.4))
def cane(x0,x1,y0,y1,k): # woven cane: two diagonals over uprights and cross strands, a dark hole in between
    s=f'<path d="M{x0} {y0}H{x1}V{y1}H{x0}Z" fill="{mul(CANE,.98*k)}"/>'; h=''; g=5.6; n=int((x1-x0)/g); m=int((y1-y0)/g); X=(x1-x0)/n; Y=(y1-y0)/m
    for i in range(n):
        for j in range(m): cx,cy=x0+X*(i+.5),y0+Y*(j+.5); h+=f'M{f(cx-1.7)} {f(cy-.8)}l.9-.9h1.6l.9.9v1.6l-.9.9h-1.6l-.9-.9z'
    return s+f'<path d="{h}" fill="{mul("#5b2f1a",1)}"/><path d="M{x0} {y0}H{x1}V{y1}H{x0}Z" fill="none" stroke="{mul(RW,.5)}" stroke-width="1.6"/><path d="M{x0} {y0+.9}H{x1}" stroke="#3a1c0f" stroke-width="1.8" opacity=".5"/>'
def fret(k): # the corner block: a square key pattern in brass on dark wood
    d='M7 7H33V33H13V13H27V27H20V20'
    return f'<path d="M0 0H41V41H0Z" fill="{mul(RW,.46)}"/><path d="M2 2H39V39H2Z" fill="{mul(RW,k)}" stroke="{mul(RW,1.5)}" stroke-width="1.6"/><path d="{d}" transform="translate(.8 1)" fill="none" stroke="#2c140a" stroke-width="3.6"/><path d="{d}" fill="none" stroke="{mul("#d9ab55",min(1.15,k+.15))}" stroke-width="2.7"/>'
def corner(h,v,k): return arms(RW,WOODI,h,v)+cane(46,97,11.5,24.5,h)+f'<g transform="matrix(0 1 1 0 0 0)">{cane(46,97,11.5,24.5,v)}</g>'+f'<g transform="rotate({-90*k} 20.500 20.500)">{fret((h+v)/2)}</g>'+both(f'<path d="M41 36H64L41 59Z" fill="{mul(RW,.7)}"/>')
svg('in-frame',300,300,framed(corner,lambda k:rails(RW,WOODI,k,99.5,200.5)))
svg('in-orn',300,300,framed(lambda *a:'',lambda k:cane(104,147,11.5,24.5,k)+cane(153,196,11.5,24.5,k)))
def lotus(x,y,k,c1='#f3c7c0',c2='#d9786f',c3='#fff1ea'):
    s=''
    for q,l,w,c in ((-1.32,30,7,c2),(1.32,30,7,c2),(-.98,35,8.4,c1),(.98,35,8.4,c1),(-.52,38,9,c2),(.52,38,9,c2),(-.26,37,9.4,c1),(.26,37,9.4,c1),(0,38,9.6,c3)): s+=f'<path d="{leaf(0,0,-math.pi/2+q,l,w)}" fill="{c}" stroke="#8c3b36" stroke-width="1.2"/>'
    return f'<g transform="translate({f(x)} {f(y)}) scale({k})">{s}</g>'
svg('in-crest',120,60,''.join(f'<path d="M60 44Q{60+d*22} 52 {60+d*50} 38Q{60+d*40} 30 {60+d*24} 34Q{60+d*12} 37 60 44Z" fill="{c}" stroke="#123f38" stroke-width="1.6"/><path d="M60 44Q{60+d*26} 45 {60+d*47} 38" fill="none" stroke="#7fb6a2" stroke-width="1.4"/>' for d,c in ((1,TL),(-1,'#27796b')))+lotus(60,47,1.02),'',CREST)
def ctile(cx,cy,q): # one cement tile seen flat, drawn through q(u,v) -> screen
    p=lambda *a:P([q(u,v) for u,v in a],True)
    return f'<path d="{p((-1,-1),(1,-1),(1,1),(-1,1))}" fill="#ecdcb4"/><path d="{p((-1,-1),(-.3,-1),(-1,-.3))}{p((1,-1),(.3,-1),(1,-.3))}{p((1,1),(.3,1),(1,.3))}{p((-1,1),(-.3,1),(-1,.3))}" fill="{TL}"/><path d="{p((0,-.86),(.24,-.24),(.86,0),(.24,.24),(0,.86),(-.24,.24),(-.86,0),(-.24,-.24))}" fill="{BK}"/><path d="{p((0,-.34),(.34,0),(0,.34),(-.34,0))}" fill="{OC}"/>'
def louvre(x,y,w,h,k=1,n=0): # a green shutter: frame, slats, light on each slat
    n=n or int(h/17); s=f'<path d="M{x} {y}h{w}v{h}h{-w}z" fill="{mul(TL,.55*k)}"/><path d="M{x+3} {y+3}h{w-6}v{h-6}h{6-w}z" fill="{mul(TL,1.05*k)}"/>'
    for a,b in ((y+12,y+h*.47),(y+h*.5,y+h-12)):
        m=max(3,int((b-a)/15)); g=(b-a)/m
        s+=f'<path d="M{x+11} {f(a)}h{w-22}v{f(b-a)}h{22-w}z" fill="{mul(TL,.42*k)}"/><path d="'+''.join(f'M{x+11} {f(a+i*g+g*.32)}h{w-22}v{f(g*.62)}h{22-w}z' for i in range(m))+f'" fill="{mul(TL,1.0*k)}"/><path d="'+''.join(f'M{x+11} {f(a+i*g+g*.36)}h{w-22}' for i in range(m))+f'" stroke="{mul(TL,1.7*k)}" stroke-width="2.4"/>'
    return s
def banana(x,y,a,l,w,c): # a long leaf torn along its veins
    ca,sa=math.cos(a),math.sin(a); q=lambda u,v:f'{f(x+u*ca-v*sa)} {f(y+u*sa+v*ca)}'
    top=[(l*t,-w*math.sin(math.pi*min(1,t*1.04))**.6) for t in (i/12 for i in range(13))]; bot=[(u,-v) for u,v in reversed(top)]
    return f'<path d="M{"L".join(q(u,v) for u,v in top+bot)}Z" fill="{c}"/><path d="'+''.join(f'M{q(l*t,0)}L{q(l*(t+.09),-w*.86*math.sin(math.pi*t)**.6)}M{q(l*t,0)}L{q(l*(t+.09),w*.86*math.sin(math.pi*t)**.6)}' for t in (i/9 for i in range(1,8)))+f'" stroke="#0f3b2c" stroke-width="2" opacity=".5"/><path d="M{q(0,0)}L{q(l,0)}" stroke="#cfe08a" stroke-width="4"/>'
def bay(x,w,top,base): # an arched opening onto the garden
    r=w/2; s=f'<path d="M{x-22} {base}V{top+r}A{r+22} {r+22} 0 0 1 {x+w+22} {top+r}V{base}Z" fill="#f8ebc6"/><path d="M{x-22} {base}V{top+r}A{r+22} {r+22} 0 0 1 {x+w*.3:.0f} {top-14}Q{x-6} {top+30} {x-6} {top+r}V{base}Z" fill="#fff8e2"/><clipPath id="a{x}"><path d="M{x} {base}V{top+r}A{r} {r} 0 0 1 {x+w} {top+r}V{base}Z"/></clipPath><g clip-path="url(#a{x})"><rect x="{x}" y="{top}" width="{w}" height="{base-top}" fill="url(#g)"/>'
    s+=''.join(f'<path d="M{x+w*a:.0f} {top+h2:.0f}q{ww*.2:.0f} {-hh:.0f} {ww*.5:.0f} {-hh:.0f}t{ww*.5:.0f} {hh:.0f}z" fill="{c}"/>' for a,h2,ww,hh,c in ((-.1,r*1.5,w*.6,r*.9,'#8fb7a4'),(.35,r*1.5,w*.8,r*.66,'#7aa896')))+f'<path d="M{x} {top+r*1.45:.0f}h{w}V{base}h{-w}z" fill="#6f9a5c"/><path d="M{x} {top+r*1.62:.0f}h{w}v14h{-w}zM{x} {top+r*1.9:.0f}h{w}v18h{-w}z" fill="#b9c97a"/>'
    for i in range(9): s+=banana(x+(w*.08 if i%2 else w*.92),base-60,-math.pi/2+(ru(.05,.9) if i%2 else ru(-.9,-.05)),ri(230,400),ri(28,42),R.choice(('#2f7a4b','#3c8d54','#246342','#57a05c')))
    return s+f'</g><path d="M{x} {top+r}H{x+w}M{x+r} {top}V{top+r}M{x+r} {top+r}L{x+r*.3:.0f} {top+r*.3:.0f}M{x+r} {top+r}L{x+w-r*.3:.0f} {top+r*.3:.0f}" stroke="{TL}" stroke-width="9"/><path d="M{x} {top+r}A{r} {r} 0 0 1 {x+w} {top+r}" fill="none" stroke="{TL}" stroke-width="12"/>'
b='<rect width="1920" height="1080" fill="url(#s)"/>'+''.join(f'<path d="M{ri(0,1900)} {ri(160,860)}q{ri(20,80)} {ri(-20,20)} {ri(90,200)} {ri(-14,14)}" stroke="#c98f35" stroke-width="{ri(10,34)}" opacity=".1" stroke-linecap="round" fill="none"/>' for _ in range(46))
# ceiling: dark beams, the line where wall and ceiling meet
b+='<path d="M0 0H1920V96H0Z" fill="#f6ead0"/>'+''.join(f'<path d="M{x} 0h34l-{(x-960)*.05:.0f} 84h-34z" fill="#5b3220"/><path d="M{x} 0h8l-{(x-960)*.05:.0f} 84h-8z" fill="#8a5432"/>' for x in range(-20,1930,190))+'<path d="M0 84H1920V104H0Z" fill="#fff8e2"/><path d="M0 104H1920V112H0Z" fill="#b98232"/>'
b+=bay(330,330,190,900)+bay(795,330,170,900)+bay(1260,330,190,900)
for x in (330,795,1260): b+=louvre(x-104,350,96,540,1.05)+louvre(x+338,350,96,540,.86)
b+='<path d="M0 760H1920V900H0Z" fill="#8a5432" opacity="0"/>'+louvre(-20,250,150,650,1.1)+louvre(1790,250,150,650,.9)
b+=f'<path d="M0 872H1920V906H0Z" fill="{RW}"/><path d="M0 872H1920V879H0Z" fill="#a8683c"/>'
ys=[906+174*(j/4)**1.35 for j in range(5)]
g=lambda i,y:960+i*(150+(y-906)*.62)
for j in range(4):
    for i in range(-8,8):
        a,c=ys[j],ys[j+1]; q=lambda u,v:((lambda y:(g(i+.5+u*.5,y),y))(a+(c-a)*(v+1)/2)); b+=ctile(0,0,q)
b+='<path d="M0 906H1920V1080H0Z" fill="url(#f)"/>'
# potted palm, a rattan lamp, the fan
b+='<path d="M960 0V62" stroke="#4a2716" stroke-width="10"/><path d="M930 56H990L978 92H942Z" fill="#c99a45"/>'+''.join(f'<path d="M960 80L{960+d*150} {80+e}L{960+d*430} {80+e*2.6-10:.0f}L{960+d*436} {80+e*2.6+16:.0f}L{960+d*150} {80+e+22}Z" fill="{c}"/><path d="M{960+d*150} {80+e}L{960+d*430} {80+e*2.6-10:.0f}" stroke="#c98a52" stroke-width="3"/>' for d,e,c in ((1,-12,'#6b3a22'),(-1,-12,'#7a4529'),(1,16,'#5b3220'),(-1,16,'#6b3a22')))+'<circle cx="960" cy="100" r="25" fill="#fff3cf"/><circle cx="960" cy="100" r="60" fill="#fff3cf" opacity=".3"/>'
for x,k in ((210,1),(1710,1)):
    b+=f'<g transform="translate({x} 0)"><path d="M0 104V214" stroke="#4a2716" stroke-width="4"/><path d="M-50 266Q-46 214 0 212Q46 214 50 266Q30 300 0 302Q-30 300-50 266Z" fill="#e6bf78"/><path d="M-50 266H50M-46 246H46M-36 228H36M-42 284H42M-24 214Q-40 260-20 300M0 212V302M24 214Q40 260 20 300" stroke="#9a6a30" stroke-width="3" fill="none"/><circle cy="262" r="76" fill="#ffedb8" opacity=".25"/></g>'
for x,d in ((150,1),(1770,-1)):
    for i in range(9): q=-math.pi/2+(-1.25+i*.31); b+=banana(x,900,q,ri(200,300),ri(13,20),R.choice(('#2f7a4b','#3c8d54','#1f5c40')))
    b+=f'<path d="M{x-54} 890H{x+54}L{x+38} 1010H{x-38}Z" fill="#2b5f78"/><path d="M{x-54} 890H{x+54}V908H{x-54}Z" fill="#f2ead6"/><path d="M{x-46} 940q23-20 46 0t46 0M{x-42} 968q21-18 42 0t42 0" stroke="#f2ead6" stroke-width="6" fill="none"/>'
svg('in-bg',1920,1080,b,lg('s',(0,'#edc66b'),(.6,'#e2b152'),(1,'#d09a3e'))+lg('g',(0,'#a9d3dc'),(.3,'#e8f0d8'),(.6,'#cfe0b0'))+lg('f',(0,'#5b3220',.4),(.3,'#5b3220',.04),(1,'#fff3cf',.12)),SLICE)
print(sorted((p.name,p.stat().st_size//1024) for p in O.iterdir()))
