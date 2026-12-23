# Our own ornaments for the three worlds, drawn by rules (no picture from any film or game). python3 tools/art.py -> art/*.svg
import math,random,pathlib
O=pathlib.Path(__file__).resolve().parents[1]/'art'; O.mkdir(exist_ok=True)
f=lambda v:f'{v:.1f}'.rstrip('0').rstrip('.')
def P(pts,close=False): return 'M'+'L'.join(f'{f(x)} {f(y)}' for x,y in pts)+('Z' if close else '')
def svg(name,w,h,body,defs='',extra=''):
    if name.endswith('frame'): extra='width="300" height="300"' # border-image slices need a real size
    (O/f'{name}.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" {extra}><defs>{defs}</defs>{body}</svg>')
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
corner=f'<path d="M14 101V62L62 14H101" fill="none" stroke="{C}" stroke-width="5"/><path d="M30 101V70L70 30H101" fill="none" stroke="{C}" stroke-width="1.6" opacity=".55"/><path d="M14 40V14H40" fill="none" stroke="{C}" stroke-width="1.6" opacity=".7"/><circle cx="24" cy="24" r="4.5" fill="{H}"/><path d="M46 62L62 46" stroke="{H}" stroke-width="5"/>'
edge=f'<path d="M100 14H201" stroke="{C}" stroke-width="5"/><path d="M100 30H128L134 38H166L172 30H201" fill="none" stroke="{C}" stroke-width="1.6" opacity=".55"/><path d="M141 14H159" stroke="#e9fbff" stroke-width="7"/>'+''.join(f'<path d="M{x} 21V26" stroke="{C}" stroke-width="1.6" opacity=".7"/>' for x in range(106,200,8))
svg('t-frame',300,300,f'<g filter="url(#w)">{rot4(corner+edge)}</g>',GLOW.format(3))
S1,S2,S3='#a8967f','#5d5147','#1b1613'
corner=f'<path d="M0 0H100V34H34V100H0Z" fill="{S3}"/><path d="M4 100V4H100M34 100V34H100" fill="none" stroke="{S1}" stroke-width="2.4"/><path d="M9 100V9H100" fill="none" stroke="{S2}" stroke-width="1.4"/><path d="{foil(20,20,14,4,math.pi/4)}" fill="#7d1f26" stroke="{S1}" stroke-width="2"/><circle cx="20" cy="20" r="4" fill="{S1}"/>'+scroll(33,33,.12,58,1,2,'thorn',S1,2.3)+f'<g transform="matrix(0 1 1 0 0 0)">{scroll(33,33,.12,58,1,2,"thorn",S1,2.3)}</g>'
edge=f'<path d="M99.5 0H200.5V34H99.5Z" fill="{S3}"/><path d="M99 4H201M99 34H201" stroke="{S1}" stroke-width="2.4"/><path d="M99 9H201" stroke="{S2}" stroke-width="1.4"/>'
for i in range(5):
    x=100+i*20; edge+=f'<path d="{lancet(x+2.5,32,15,20)}" fill="#0b0909" stroke="{S1}" stroke-width="1.7"/><path d="{foil(x+10,21,4.6,3,-math.pi/2)}" fill="{S2}"/><path d="M{x+10} 31V26" stroke="{S1}" stroke-width="1.3"/><path d="{leaf(x+20,35,math.pi/2,9,2.4)}" fill="{S1}"/>'
svg('g-frame',300,300,rot4(corner+edge))
corner=f'<path d="M0 0H100V30H30V100H0Z" fill="#b9853a"/><path d="M0 0H100V9H9V100H0Z" fill="#ecc678"/><path d="M21 21H100V30H30V100H21Z" fill="#805019"/><path d="M2 100V2H100M30 100V30H100" fill="none" stroke="#4b2c0b" stroke-width="2"/><path d="M8 100V8H100M24 100V24H100" fill="none" stroke="#5f3a10" stroke-width="1.2"/>'+scroll(31,31,.05,56,1,2,'leaf','#c8923a',4)+f'<g transform="matrix(0 1 1 0 0 0)">{scroll(31,31,.05,56,1,2,"leaf","#c8923a",4)}</g>'+gear(25,25,24,12,'url(#b)','#4b2c0b',5)
edge='<path d="M99.5 0H200.5V30H99.5Z" fill="#b9853a"/><path d="M99.5 0H200.5V9H99.5Z" fill="#ecc678"/><path d="M99.5 21H200.5V30H99.5Z" fill="#805019"/><path d="M99 2H201M99 30H201" stroke="#4b2c0b" stroke-width="2"/><path d="M99 8H201M99 24H201" stroke="#5f3a10" stroke-width="1.2"/>'+''.join(f'<circle cx="{x}" cy="16" r="5" fill="#6b4212"/><circle cx="{x-.8}" cy="15" r="4" fill="#f3d48c"/>' for x in (125,175))+''.join(f'<path d="{leaf(x-3,16,math.pi,14,3.6)}{leaf(x+3,16,0,14,3.6)}" fill="#6b4212"/>' for x in (150,))+'<circle cx="150" cy="16" r="2.4" fill="#6b4212"/>'+''.join(f'<path d="{leaf(x+3,16,0,12,3)}{leaf(x+22,16,math.pi,8,3)}" fill="#6b4212"/>' for x in (100,178))
svg('v-frame',300,300,rot4(corner+edge),BR)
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
def nave(w,h,base,sw,col,fillc): # one bay of the nave, seen from the door
    x=960-w/2; r=w*.86; y=base-h+w*.62; return f'<path fill-rule="evenodd" d="M-10 -10H1930V1090H-10ZM{f(x)} {f(base)}V{f(y)}A{f(r)} {f(r)} 0 0 1 960 {f(base-h)}A{f(r)} {f(r)} 0 0 1 {f(x+w)} {f(y)}V{f(base)}Z" fill="{fillc}"/>'+''.join(f'<path d="M{f(x-k)} {f(base+20)}V{f(y)}A{f(r+k)} {f(r+k)} 0 0 1 960 {f(base-h-k*1.15)}A{f(r+k)} {f(r+k)} 0 0 1 {f(x+w+k)} {f(y)}V{f(base+20)}" fill="none" stroke="{col}" stroke-width="{f(s)}" opacity="{o}"/>' for k,s,o in ((0,sw,1),(sw*3,sw*.6,.7),(sw*5.5,sw*1.2,.85),(sw*9,sw*.5,.5)))
b+='<rect x="700" y="100" width="520" height="800" fill="#120c0d"/><circle cx="960" cy="395" r="230" fill="url(#h)"/>'
import re
rose=(O/'g-dial.svg').read_text(); rose=re.search(r'</defs>(.*)</svg>',rose,re.S)[1]
b+=f'<g transform="translate(826 262) scale(.447)">{rose}<circle cx="300" cy="300" r="150" fill="#b98a3c"/><path d="{foil(300,300,140,8)}" fill="#7d1f26" stroke="{S1}" stroke-width="5"/><path d="{foil(300,300,70,6)}" fill="#1f4a86" stroke="{S1}" stroke-width="5"/></g>'
for i in range(5): b+=f'<path d="{lancet(822+i*58,780,44,170)}" fill="{GL[i]}" opacity=".75" stroke="{S2}" stroke-width="4"/><path d="M{844+i*58} 780V640M{822+i*58} 700H{866+i*58}" stroke="#120c0d" stroke-width="3"/>'
for i in range(7):
    k=i/6; w=360+1420*k**1.7; h=700+760*k**1.7; g=int(46-26*k); b+=nave(w,h,800+330*k**1.6,2+5*k,f'rgb({g+52},{g+42},{g+36})',f'rgb({int(30-19*k)},{int(24-16*k)},{int(24-16*k)})')
b+='<path d="M880 330L200 1080H760ZM1040 330L1720 1080H1160ZM930 420L820 1080H1100L990 420Z" fill="url(#l)"/>'
for s in (0,1):
    for i,(x,y,r) in enumerate(((330,760,7),(470,745,5.5),(570,735,4.500),(170,790,9))): X=1920-x if s else x; b+=f'<circle cx="{X}" cy="{y}" r="{r*9}" fill="url(#c)"/><path d="{leaf(X,y+r*1.2,-math.pi/2,r*3.4,r*.9)}" fill="#ffd98a"/><path d="M{X-r*.7} {y+r}h{r*1.4}v{r*7}h{-r*1.4}Z" fill="#cbb591"/><path d="M{X-r*2} {y+r*8}h{r*4}M{X} {y+r*8}V{y+r*20}" stroke="{S2}" stroke-width="{r*.5}"/>'
svg('g-bg',1920,1080,b,'<radialGradient id="h"><stop stop-color="#d79a54" stop-opacity=".55"/><stop offset="1" stop-color="#d79a54" stop-opacity="0"/></radialGradient><radialGradient id="c"><stop stop-color="#ffb65a" stop-opacity=".42"/><stop offset="1" stop-color="#ffb65a" stop-opacity="0"/></radialGradient><linearGradient id="l" x2="0" y2="1"><stop stop-color="#e2b27a" stop-opacity=".2"/><stop offset="1" stop-color="#8e4a5a" stop-opacity="0"/></linearGradient>','preserveAspectRatio="xMidYMid slice"')
def motif(cx,cy,k,col):
    s=''
    for m in (1,-1): s+=f'<g transform="translate({cx} {cy}) scale({m*k} {k})">{scroll(4,60,-.95,120,-1,2,"leaf",col,5)}{scroll(4,-10,-1.2,84,1,1,"leaf",col,4)}{scroll(4,66,.7,70,1,1,"leaf",col,4)}</g>'
    return s+f'<path d="{"".join(leaf(cx,cy-20*k,-math.pi/2+j*.36,(70-abs(j)*9)*k,8*k) for j in range(-3,4))}{leaf(cx,cy+60*k,math.pi/2,50*k,9*k)}" fill="{col}"/><circle cx="{cx}" cy="{cy-14*k}" r="{7*k}" fill="{col}"/>'
W='#6a3323'; svg('v-wall',240,360,f'<rect width="240" height="360" fill="#451f15"/>'+motif(120,90,.86,W)+''.join(motif(x,y,.86,W) for x,y in ((0,270),(240,270))))
random.seed(5); b='<rect width="1920" height="1080" fill="url(#s)"/><circle cx="1330" cy="560" r="120" fill="#ffe2a0"/><circle cx="1330" cy="560" r="330" fill="url(#h)"/>'
def works(x,base,col,s): 
    r=f'<path d="M{x} {base}V{base-110*s:.0f}l{34*s:.0f} {-34*s:.0f}v{34*s:.0f}l{34*s:.0f} {-34*s:.0f}v{34*s:.0f}l{34*s:.0f} {-34*s:.0f}v{34*s:.0f}l{34*s:.0f} {-34*s:.0f}v{34*s:.0f}V{base}Z" fill="{col}"/>'
    for j in range(2): h=(210+60*j)*s; X=x+(150+34*j)*s; r+=f'<path d="M{X:.0f} {base}L{X+4*s:.0f} {base-h:.0f}h{14*s:.0f}L{X+22*s:.0f} {base}Z M{X:.0f} {base-h-8*s:.0f}h{22*s:.0f}v{10*s:.0f}h{-22*s:.0f}Z" fill="{col}"/>'; 
    return r
def smoke(x,y,s,c): return ''.join(f'<circle cx="{x+i*22*s+random.randint(-6,6):.0f}" cy="{y-i*17*s:.0f}" r="{(12+i*7)*s:.0f}" fill="{c}" opacity="{.5-i*.05:.2f}"/>' for i in range(9))
for row,(base,col,n,s,sm) in enumerate(((760,'#b5673a',7,.8,'#f3cf9a'),(840,'#7a3a22',6,1.15,'#e2b07a'),(960,'#41190f',5,1.6,'#b98258'))):
    for i in range(n): x=int(1920*i/n)-60+random.randint(-30,30); b+=smoke(x+165*s,base-300*s,s,sm)+works(x,base,col,s)
    for i in range(16): x=i*124-20; w=random.randint(70,120); h=random.randint(50,110)*s; b+=f'<path d="M{x} {base}V{base-h:.0f}l{w/2:.0f} {-34*s:.0f}l{w/2:.0f} {34*s:.0f}V{base}Z" fill="{col}"/>'+''.join(f'<path d="M{x+12+j*20} {base-h+16:.0f}h9v13h-9Z" fill="#ffd27a" opacity="{.9 if random.random()<.6 else .15}"/>' for j in range(int(w//24)))
    b+=f'<rect y="{base-2}" width="1920" height="{1082-base}" fill="{col}"/>'
    if row==0: # clock tower and an airship
        b+='<path d="M520 780V400l-12 -8v-20h20L560 270L592 372h20v20l-12 8V780Z" fill="#8f4c2b"/><circle cx="560" cy="440" r="30" fill="#ffe6ae" stroke="#5a2915" stroke-width="5"/><path d="M560 440V420M560 440L574 448" stroke="#5a2915" stroke-width="4"/><g transform="translate(900 210)"><path d="M-170 0C-120 -66 90 -66 170 0C90 66 -120 66 -170 0Z" fill="#8f4c2b"/><path d="M-170 0H170M-164 -8C-60 -34 60 -34 164 -8M-164 8C-60 34 60 34 164 8" fill="none" stroke="#c98d55" stroke-width="3"/><path d="M-150 0l-46 -34v68Z" fill="#6b3118"/><path d="M-44 60h92l-12 26h-66Z" fill="#5a2915"/><path d="M-40 48V62M44 48V62" stroke="#5a2915" stroke-width="4"/></g>'
b+='<path d="M0 905H1920V917H0Z" fill="#5e2c18"/>'+''.join(f'<path d="M{x} 917V1000M{x} 917q48 6 60 60M{x} 917q-48 6 -60 60" stroke="#5e2c18" stroke-width="7" fill="none"/>' for x in range(60,1920,160))
svg('v-bg',1920,1080,b,'<linearGradient id="s" x2="0" y2="1"><stop stop-color="#7b3a2a"/><stop offset=".35" stop-color="#d07a3e"/><stop offset=".68" stop-color="#f6c677"/></linearGradient><radialGradient id="h"><stop stop-color="#ffe9b0" stop-opacity=".8"/><stop offset="1" stop-color="#ffd58a" stop-opacity="0"/></radialGradient>','preserveAspectRatio="xMidYMid slice"')
print(sorted((p.name,p.stat().st_size//1024) for p in O.iterdir()))
