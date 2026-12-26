#include "rt.h"
#include "look.h"
static bool NIGHT=false,DUNE=false,GOU=false,COURT=false,TALL=false;   // GOU: the palm court look (emerald velvet, gold wall, black lacquer), painted by gouache.cpp
struct Pal{V wallL,wallR,wood,wood2,floor,floor2,stone,trim,brass,teal,red,mustard,cream,green,leaf,leaf2,metal,dark,robot,rug,rug2,cap;};
static Pal C;static bool STUDIO=false;
static void pal(){ if(GOU)C={hex(0xd2a052),hex(0xc99548),hex(0x2c2824),hex(0x1a1815),hex(0xc39a62),hex(0xa67a42),hex(0xe9dfc8),hex(0xf4ecd8),hex(0xc9962f),hex(0x0e6246),hex(0x9c2a26),hex(0xe3b866),hex(0xf5ead2),hex(0x0f4a36),hex(0x5f9a35),hex(0x35702b),hex(0xa9a69c),hex(0x15130f),hex(0xead9b4),hex(0x0c5a40),hex(0xf1e4c4),hex(0xd4a878)};
 else if(!DUNE)C={hex(0xf1dcb4),hex(0xeed3a6),hex(0x9a5f35),hex(0x6f4226),hex(0xd49d62),hex(0xb97f4a),hex(0xb9a88f),hex(0xfff3da),hex(0xcf9f58),hex(0x4a908a),hex(0xb9553f),hex(0xdcae5e),hex(0xf8ecd2),hex(0x3c6b55),hex(0x6fa253),hex(0x4f8a4a),hex(0x8d99a0),hex(0x3a2b24),hex(0x7fbcc0),hex(0xb9473a),hex(0xf3d9a4),hex(0xc9804f)};
 else C={hex(0xe9bf86),hex(0xe2b176),hex(0x8a5230),hex(0x5c3520),hex(0xddab6c),hex(0xc48e52),hex(0xc79a66),hex(0xf6dcae),hex(0xc98a34),hex(0x2f6f78),hex(0xa8442c),hex(0xd98f2f),hex(0xf3dbb0),hex(0x6b4a2c),hex(0x9a9a4e),hex(0x7f8442),hex(0x9a7a55),hex(0x35241a),hex(0xb98a52),hex(0x8f3a26),hex(0xe8be7a),hex(0xb87842)};
 if(LOOK){V*f=(V*)&C;const char*n[]={"wallL","wallR","wood","wood2","floor","floor2","stone","trim","brass","teal","red","mustard","cream","green","leaf","leaf2","metal","dark","robot","rug","rug2","cap"};for(int i=0;i<22;i++)f[i]=K(n[i],f[i]);setLook(C.wallL,C.wallR);}}
enum{T_NONE,T_FLOOR,T_WALL,T_GRAIN,T_RUG,T_FILM,T_NEWS,T_CLOCK,T_PIC1,T_PIC2,T_SKY,T_STONE,T_CAT,T_NOTE,T_GLASS,T_RUG2,T_DIAL,T_GRASS,T_ROOF,T_WAIN,T_WIN};
static V scr[6];
static V landscape(F u,F v,int k){ // u,v 0..1, v up
 if(LOOK){V c=mix(scr[0],scr[1],sst(.35f,1,v));F su=len({(u-.7f)*1.5f,v-.72f,0});if(su<.13f)c=scr[2];F h1=.45f+.10f*sinf(u*7+1+k)+.04f*sinf(u*17),h2=.32f+.08f*sinf(u*5+3*k+2),h3=.17f+.05f*sinf(u*9+k);if(v<h1)c=scr[3];if(v<h2)c=scr[4];if(v<h3)c=scr[5];return c;}
 V sky=mix(hex(0xf9d7a0),hex(k==1?0x6fb7c9:0x8ecbd8),sst(.35,1,v)); if(DUNE)sky=mix(hex(0xf7cf8c),hex(0xd98b57),sst(.4,1,v));
 F su=len({(u-.7f)*1.5f,v-.72f,0}); if(su<.11)sky=hex(0xfff2c4);
 F h1=.45+.10*sinf(u*7+1+k)+.04*sinf(u*17),h2=.32+.08*sinf(u*5+3*k+2),h3=.17+.05*sinf(u*9+k);
 if(v<h1)sky=DUNE?hex(0xd99b5a):hex(0x8fb7a0); if(v<h2)sky=DUNE?hex(0xc07b41):hex(0x6d9f6a); if(v<h3)sky=DUNE?hex(0x9d5a30):hex(0x47794f); return sky;}
static V tex(const Prim&a,V l,V w,V n){EM={};V c=a.m.c;V H=a.h;F wash=fbm(w*1.3f)*.6f+fbm(w*4.7f+V(9,2,5))*.4f;
 switch(a.m.tex){
 case T_FLOOR:if(FP>F_HERRING){c=floorPattern(C.floor,C.floor2,w);break;}if(GOU||FP==F_HERRING){F k=.9f,X=(w.x+w.y)*.7071f/k,Y=(w.x-w.y)*.7071f/k;if(COURT){X=w.x/k;Y=w.y/k;}F cx=floorf(X),sg=fmodf(fabsf(cx),2)<1?1:-1;F v=(Y+sg*(X-cx)*.8f)*2.4f;int b=floorf(v);F tone=hsh(b,cx,3);c=mix(C.floor,C.floor2,tone*.9f);if(fr(v)<.07f||fr(X)<.03f)c=c*.62f;break;}else{F bw=.62;int b=floorf(w.x/bw);F off=hsh(b,3,1)*3;int s=floorf((w.y+off)/3.1f);F tone=hsh(b,s,7);c=mix(C.floor,C.floor2,tone*.75f);F g=vn({w.x*14,w.y*1.3f+b*9,2});c=c*(.88f+.22f*g);F e=min(fr(w.x/bw),1-fr(w.x/bw))*bw,e2=min(fr((w.y+off)/3.1f),1-fr((w.y+off)/3.1f))*3.1f;if(min(e,e2)<.018)c=c*.42f;break;}
 case T_WALL:if(STUDIO)break;{if(WP&&w.z>1.3f)c=wallPattern(c,fabsf(n.x)>.5?w.y:w.x,w.z);F v=fbm(w*.8f+V(3,1,8));c=c*(.86f+.26f*v);if(fbm(w*2.6f+V(4,4,1))>.64)c=c*.94f;break;}
 case T_WAIN:if(STUDIO)break;{F q=fabsf(n.x)>.5?w.y:w.x;F f=fr(q/.42f);c=c*(.85f+.25f*vn({q*9,w.z*1.1f,4}));if(f<.045)c=c*.5f;break;}
 case T_GRAIN:if(STUDIO){V s=H.x>H.y?(H.x>H.z?V(.6,60,60):V(60,60,.6)):(H.y>H.z?V(60,.6,60):V(60,60,.6));c=c*(.93f+.12f*vn(l*s));break;}{V s=H.x>H.y?(H.x>H.z?V(1,10,10):V(10,10,1)):(H.y>H.z?V(10,1,10):V(10,10,1));F g=vn(l*s*1.4f+w*.3f);c=c*(.80f+.34f*g);break;}
 case T_RUG:{F r=len({l.x,l.y,0})/H.x;F an=atan2f(l.y,l.x);c=C.rug;if(r>.93)c=C.rug2;else if(r>.86)c=C.dark*1.6f;else if(r>.66){c=C.rug2;F q=fr(an*14/(2*M_PI));F t=(r-.66f)/.2f;if(fabsf(q-.5f)<.42f*(1-fabsf(t*2-1)))c=C.teal;}else if(r>.62)c=C.dark*1.6f;else if(r<.44&&r>.40)c=C.rug2;else if(r<.40){F q=fabsf(cosf(an*4));c=r<.16+.22*q?C.mustard:C.rug*.8f;if(r<.13)c=C.cream;}c=c*(.82f+.3f*vn(w*22));break;}
 case T_RUG2:{F u=l.x/H.x,v=l.y/H.y;F m=max(fabsf(u),fabsf(v));c=C.teal;if(m>.84)c=C.cream;else if(m<.7){F d=fabsf(fr(u*2.0f)-.5f)+fabsf(fr(v*1.5f)-.5f);if(d<.28)c=C.mustard;}c=c*(.82f+.3f*vn(w*22));break;}
 case T_FILM:{c=landscape(fr(-l.y/(2*H.y)+.5f),l.z/(2*H.z)+.5f,1);break;}
 case T_PIC1:case T_PIC2:{F u=fabsf(H.x)>H.y?l.x/(2*H.x)+.5f:-l.y/(2*H.y)+.5f;c=landscape(u,l.z/(2*H.z)+.5f,a.m.tex==T_PIC1?2:3);break;}
 case T_NEWS:{F u=(H.x>H.y?l.x/H.x:l.y/H.y),v=(H.z>.05f?l.z/H.z:l.y/H.y);if(H.z<=.05f)u=l.x/H.x;c=C.cream;if(fabsf(u)<.82){if(v>.62&&v<.8)c=C.dark*1.4f;else if(v<.5&&v>-.88){if(u<-.02&&v>-.2&&u>-.8)c=mix(C.teal,C.cream,.35);else if(fr(v*6)<.36&&fabsf(u)>.05)c=C.dark*2.4f;}}break;}
 case T_NOTE:{F v=H.z>.05f?l.z/H.z:l.y/H.y,u=H.x>H.y?l.x/H.x:l.y/H.y;if(H.z<=.05f)u=l.x/H.x;if(fabsf(u)<.72&&fabsf(v)<.8&&fr(v*3.1f+.2f)<.24)c=mix(c,C.dark,.62);break;}
 case T_CLOCK:{F r=len({l.x,l.y,0})/H.x,an=atan2f(l.x,l.y);c=C.cream;if(l.z>0){F q=fabsf(fr(an*12/(2*M_PI)+.5f)-.5f)*2*M_PI/12*r;if(r>.72&&r<.9&&q<.05)c=C.dark;auto hand=[&](F A,F L,F W){F ca=cosf(an-A)*r,sa=fabsf(sinf(an-A)*r);return ca>-.1&&ca<L&&sa<W;};if(hand(-.95,.5,.06)||hand(1.1,.72,.04)||r<.09)c=C.dark;}break;}
 case T_DIAL:{F r=len({l.x,l.y,0})/H.x,an=atan2f(l.x,l.y);c=C.cream;if(r>.6&&r<.85&&fabsf(an)<2)c=an>1?C.red:C.green;if(fabsf(sinf(an+.8f)*r)<.08&&cosf(an+.8f)>0&&r<.8)c=C.dark;break;}
 case T_SKY:{if(LOOK){c=skyPicture(w);break;}F u=(w.x+2)/6.2f,z=(w.z-.1f)/1.7f;if(NIGHT){c=mix(hex(0x5877a8),hex(0x1b2c58),sst(.2,1,z));if(len({u*6.2f-3.6f,(z-.66f)*1.7f,0})<.2)c=hex(0xfff3c8)*1.5f;else if(hsh(floorf(w.x*16),floorf(w.z*16),5)>.985&&len({fr(w.x*16)-.5f,fr(w.z*16)-.5f,0})<.3)c=hex(0xffffff);F h=.30+.10*sinf(u*9)+.04*sinf(u*23);if(z<h)c=hex(0x2b4670);}
   else{c=mix(DUNE?hex(0xfbd796):hex(0xfdeccb),DUNE?hex(0xe39a5c):hex(0x7cc3dc),sst(.3,.95,z));F cl=fbm(V(u*8,z*5,3));if(!DUNE&&cl>.56&&z>.5)c=mix(c,hex(0xffffff),sst(.56,.64,cl));if(DUNE&&len({u*6.2f-3.6f,(z-.66f)*1.7f,0})<.24)c=hex(0xfff3cf);F h=.30+.10*sinf(u*9)+.04*sinf(u*23),h2=.18+.07*sinf(u*13+2);if(z<h)c=DUNE?hex(0xd99a5c):hex(0x9cc4b4);if(z<h2)c=DUNE?hex(0xc27f45):hex(0x7fae72);}break;}
 case T_STONE:{F q=fabsf(n.x)>.5?w.y:w.x;int row=floorf((w.z+.7f)/.3f);F f=fr(q/.9f+row*.5f);int id=floorf(q/.9f+row*.5f);c=c*(.80f+.3f*hsh(id,row,2));if(f<.03||fr((w.z+.7f)/.3f)<.09)c=c*.5f;break;}
 case T_CAT:{F s=sinf(l.x*9+vn(l*3)*2);c=s>.35?c*.62f:c;if(l.z<-.5)c=C.cream;break;}
 case T_WIN:{F q=fabsf(n.x)>.5?l.y:l.x,z=l.z+H.z;if(fabsf(n.z)<.5&&fr(q/.115f)>.35f&&fr(z/.15f)>.4f&&hsh(floorf(q/.115f)+(int)(H.z*977),floorf(z/.15f),(int)(H.x*777))>.45f){c=winc;EM=winc*(NIGHT?1.6f:.12f);}break;}
 case T_GRASS:if(LOOK&&w.z<.21f){c=groundPattern(c,w);break;}c=c*(.7f+.55f*fbm(w*3.f));break;
 case T_ROOF:c=c*(fr((l.z+l.x*.3f)*9)<.2?.6f:1.f);break;
 }
 return STUDIO?c:c*(.86f+.27f*wash);}
static Mat wd(){return{C.wood,T_GRAIN};} static Mat wd2(){return{C.wood2,T_GRAIN};} static Mat brs(){return{C.brass};} static Mat m(V c,int t=0,F e=0){return{c,t,e};}
static Mat glow(V c,F e){Mat q{c,0,e};q.nosh=true;return q;}
static Rng R(77);
// "studio 1" in the order: a product picture. Metal is brushed aluminium and mirrors softly, dark things are satin black, the main fabric is frosted glass, the rest is ceramic.
enum{MATT,ALU,SATIN,FROST};
static int finish(const Mat&q){if(!STUDIO||q.em>0)return MATT;auto is=[&](V c){return fabsf(q.c.x-c.x)+fabsf(q.c.y-c.y)+fabsf(q.c.z-c.z)<.004f;};if(q.tex&&q.tex!=T_GRAIN)return MATT;if(is(C.brass)||is(C.metal)||is(C.wood)||is(C.wood*1.15f)||is(C.wood*1.1f)||is(C.wood*.8f)||is(K("cab2",{9,9,9})))return ALU;if(is(C.teal)||is(K("glass",{9,9,9}))||is(K("globe",{9,9,9}))||is(K("sofa2",{9,9,9})))return FROST;return q.c.x+q.c.y+q.c.z<.12f?SATIN:MATT;}
static V studioLight(V d){F u=atan2f(d.y,d.x);return V(1,1,1)*(.30f+1.05f*sst(.05f,.75f,d.z)+.55f*sst(.80f,.97f,cosf(u*2-1.2f))*sst(-.1f,.3f,d.z)-.16f*sst(.2f,-.4f,d.z));}   // what the metal sees where the room ends: soft boxes above and at two sides
static V bookc(){static const uint32_t q[]={0xb5452f,0x2f7f7a,0xe0a63c,0x3c5b8a,0x7a4a7a,0x4f8650,0xefe0bd,0x8a3b30,0xd47a43,0x2d4a55,0xc99aa0,0x6b4a2f};static const uint32_t g[]={0x0b7350,0xf3e6c8,0x1b1916,0xc9962f,0x0f5b42,0xe8d3a6,0x9c2a26,0x2c2824,0xd8b071,0x14855c,0xf6eedb,0x6d4c2a};static const uint32_t d[]={0xa8442c,0x2f6f78,0xd9a13f,0x5a3a24,0x8a5a34,0xc77b3a,0xf0d8a8,0x6e2f1f,0xd08a4c,0x384a4a,0xb98f5a,0x7a5a30};static vector<V> own=Kl("books");int i=int(R()*12)%12;return own.empty()?hex((GOU?g:DUNE?d:q)[i]):own[i%own.size()];}
struct Bk{V o;F w,h;int i;};static vector<Bk> BK;static int comicAt=-1;static int LEAN=-1;static F LEANA=0,OPEN=0;   // where each standing book is, for the one that leans out of the shelf (ROOM_BOOK)
// the red comic as it opens: the cover comes over its back, then two leaves that bend as paper does. OPEN runs from 0 to 1
static F ease(F t){t=clampf(t,0,1);return t*t*(3-2*t);}
static void print(int k,F u0,F u1,F z,F dir){static const F R[2][3][4]={{{.08f,.92f,.56f,.94f},{.08f,.46f,.07f,.49f},{.54f,.92f,.07f,.49f}},{{.08f,.52f,.40f,.94f},{.60f,.92f,.40f,.94f},{.08f,.92f,.07f,.33f}}};const V col[]={C.teal,C.mustard,C.red,C.red,C.teal,C.mustard};
 for(int i=0;i<3;i++){const F*q=R[k&1][i];F a=max(u0,q[0]),b=min(u1,q[1]);if(b-a>.005f)box(((a+b)/2-u0)*.35f,((q[2]+q[3])/2-.5f)*.49f,dir>0?z:z-.0025f,(b-a)*.35f+.001f,(q[3]-q[2])*.49f,.0025f,m(col[(k&1)*3+i]));}}
static void leaf(F t,int k){if(t>=1){t=1;}const int S=5;V p(0,0,0);F L=.35f/S;One o;for(int i=0;i<S;i++){F a=182.f*ease(t*1.36f-.36f*sinf(3.1416f*(i+.5f)/S*.5f));a=max(a,.0f);Grp g(tr(p.x,0,p.z)*ry(-a));box(L/2,0,-.002f,L+.002f,.49f,.004f,m(C.cream));print(k,F(i)/S,F(i+1)/S,.002f,1);print(k+1,F(i)/S,F(i+1)/S,-.002f,-1);F r=a*M_PI/180;p=p+V(cosf(r)*L,0,sinf(r)*L);}}
static void comic(){Grp g(tr(.05,.02,.46)*rz(20));box(0,0,0,.36,.5,.05,m(C.cream));{One o;Grp h(tr(-.175f,0,.05f));print(1,0,1,0,1);}
 {Grp h(tr(-.18f,0,.053f)*ry(-187.f*ease(OPEN*2.1f)));box(.185f,0,0,.37f,.51f,.014f,m(C.red));One o;box(.18f,0,-.004f,.35f,.49f,.005f,m(C.cream));Grp q(tr(.005f,0,0));print(0,0,1,-.004f,-1);}
 for(int i=1;i>=0;i--){F t=OPEN*2.1f-.62f-i*.28f;if(t<=0)continue;Grp h(tr(-.175f,0,.056f+(t>.5f?i:1-i)*.006f));leaf(t*1.25f,i?1:0);}}
// a row of standing books along local y from y0 to y1, spines to +x
static void books(F x,F y0,F y1,F z,F h,F d){F y=y0;while(y<y1-.07){F w=R.r(.075,.16),hh=h*R.r(.68,.97);if(y+w>y1)break;if(R()<.06){y+=w;continue;}V c=bookc();if(R()<.12&&y+w+.12<y1){box(x,y+w/2+.05,z,d*R.r(.8,.98),w,hh,m(c),rx(9));y+=w+.12;}else{F dd=d*R.r(.82,1),xf=x+dd-d/2;const bool out=LEANA>0&&(int)BK.size()==LEAN;Grp lean(out?tr(xf,0,z)*ry(LEANA)*tr(-xf,0,-z):X());if(out){One o;box(x+(dd-d)/2,y+w/2,z,dd,w*.96,hh,m(c));box(x+(dd-d)/2-.012f,y+w/2,z+.01f,dd-.03f,w*.62f,hh-.004f,m(C.cream*.96f));}else box(x+(dd-d)/2,y+w/2,z,dd,w*.96,hh,m(c));BK.push_back({V(xf,y+w*.98f,z),w*.96f,hh,(int)P.size()-1});if(R()<.6)box(x+dd-d/2+.002,y+w/2,z+hh*.68,.012,w*.97,hh*.09,m(c*.45f+hex(0xf0d080)*.5f));y+=w;}}}
static void plant(F x,F y,F z,F s,int n,int kind){Grp g(tr(x,y,z)*sc(s));add(CYL,tr(0,0,.3),{.26,.36,.3},m(kind==2?C.teal:C.cap));add(TORUS,tr(0,0,.58),{.35,.05,0},m(kind==2?C.teal*1.1f:C.cap*1.1f));cyl(0,0,.5,.31,.06,m(C.dark));
 for(int i=0;i<n;i++){F a=i*2.4f+R()*.5f,el=R.r(.35,1.35),L=R.r(.55,1.15);V d(cosf(a)*cosf(el),sinf(a)*cosf(el),sinf(el));V p0(0,0,.55),p1=p0+d*L;tube(p0,p1,.016,m(C.leaf2*.7f));X r=along(p1,p1+d);V c=mix(C.leaf,C.leaf2,R());
  X sm;sm.a=r.a*(kind==1?.10f:.17f);sm.b=r.b*.035f;sm.c=r.c*(kind==1?.42f:.27f);sm.o=p1+V(0,0,-.05);add(SPH,sm,{1,1,1},m(c));}}
static V bulb(int i){static vector<V> l=Kl("bulbs");return l.empty()?(NIGHT?hex(0xffcf7a):hex(0xffe9b0)):l[i%l.size()];}
// ── outside the window of a look: a small stage 6 m wide, seen from above
static void outside(){V gc=K("ground",hill2);box(1.1,-3.3,-.2,6.6,.05,1.95,m({1,1,1},T_SKY,NIGHT?.75:1.5));box(1.1,-1.8,-.1,6.6,3,.3,m(gc,T_GRASS));
 V t1=K("tree",hex(0x5f9a55)),t2=K("tree2",hex(0x3f7a4c)),bk=K("trunk",C.wood2);auto rnd=[&](int n,F gap,auto f){vector<V> at;for(int i=0;i<400&&(int)at.size()<n;i++){V p(R.r(-.7,5.2),R.r(-2.9,-.7),0);bool ok=true;for(V q:at)if(len(p-q)<gap)ok=false;if(ok){at.push_back(p);f(p);}}};
 auto pine=[&](V p,F s,bool snow){One o;V c=mix(t1,t2,R());cyl(p.x,p.y,.2,.04*s,.2*s,m(bk));for(int k=0;k<3;k++){F z=.3*s+k*.26*s,r=(.34-.08*k)*s;cyl(p.x,p.y,.2+z,r,.36*s,m(c),.02);if(snow)cyl(p.x,p.y,.2+z+.15*s,r*.62f,.22*s,m(hex(0xf4f8fb)),.02);}};
 auto palm=[&](V p,F s){V top(p.x+R.r(-.15,.15)*s,p.y,.2+1.15*s);tube({p.x,p.y,.2},top,.045*s,m(bk),.03*s);for(int i=0;i<8;i++){F a=i*.785f+R();V d(cosf(a),sinf(a),.12);X r=along(top,top+d*(.55f*s));X q;q.a=r.a*(.09f*s);q.b=r.b*(.02f*s);q.c=r.c*(.32f*s);q.o=top+V(cosf(a)*.27f*s,sinf(a)*.27f*s,-.02*s);add(SPH,q,{1,1,1},m(mix(t1,t2,R())));}};
 auto hut=[&](F x,F y,F s,V wl,V rf,bool snow){Grp g(tr(x,y,.2)*rz(R.r(-14,14))*sc(s));{One o;box(0,0,0,.78,.68,.76,m(wl));for(int k=0;k<6;k++)box(0,0,.75+k*.05,.78,2*(.345f-k*.06f),.05,m(wl));}box(0,.205,.87,.98,.58,.06,m(rf),rx(-40));box(0,-.205,.87,.98,.58,.06,m(rf*.85f),rx(40));box(.25,.16,.95,.13,.13,.32,m(snow?C.red:C.cap));Mat wn=m(winc,0,NIGHT?3.2:.3);for(F q:{-.22f,.22f})box(q,.355,.32,.16,.02,.22,wn);box(0,.355,0,.17,.02,.3,m(C.wood2));};
 switch(OUT){
 case O_CITY:{V tw=K("tower",hill2);rnd(13,.86,[&](V p){F s=R.r(.5,.72),h=R.r(.7,2.3)*(p.y<-1.8?1.25f:.7f);V c=tw*(.75f+.5f*R());box(p.x,p.y,.2,s,s*.9,h,m(c,T_WIN));box(p.x,p.y,.2+h,s*.6,s*.5,.1,m(c*.8f));if(R()<.35)tube({p.x,p.y,.2f+h},{p.x,p.y,.55f+h},.018,m(neon,0,NIGHT?2:.2));});break;}
 case O_SEA:case O_BRIDGE:{int k=0;rnd(OUT==O_SEA?4:2,1.3,[&](V p){F s=R.r(.75,1);V c=k++%2?C.red:C.wood;{Grp g(tr(p.x,p.y,.2)*rz(R.r(-40,40))*sc(s));rbox(0,0,0,.72,.24,.16,.07,m(c));tube({0,0,.1},{0,0,1.0},.018,m(C.wood2));for(int i=0;i<6;i++)box(.10+.16*(5-i)/5.,0,.2+i*.12,.04+.34*(5-i)/5.,.015,.12,m(C.cream));}});
  if(OUT==O_BRIDGE){Mat q=m(K("bridge",hex(0xb5432a)));F y=-1.7;box(1.1,y,.62,6.6,.26,.07,q);for(F x:{.35f,3.75f}){for(F s:{-.13f,.13f})box(x,y+s,.1,.15,.09,2.1,q);for(int i=0;i<4;i++)box(x,y,.95+i*.38,.13,.26,.09,q);}F px=0,pz=0;for(int i=0;i<=26;i++){F x=-2.1f+i*6.6f/26,t=(x-2.05f)/1.7f,z=fabsf(t)<=1?.86f+1.3f*t*t:2.16f-1.0f*(fabsf(t)-1);if(i)for(F s:{-.13f,.13f})tube({px,y+s,pz},{x,y+s,z},.022,q);if(z>.7)tube({x,y+.13f,.66},{x,y+.13f,z},.009,q);px=x;pz=z;}}
  break;}
 case O_GARDEN:{box(1.1,-2.98,.15,6.6,.12,.62,m(K("tower",hex(0xf1ecdd))));box(1.1,-2.96,.77,6.6,.36,.08,m(C.wood2));box(1.1,-2.96,.85,6.6,.16,.07,m(C.wood2));   // raked sand, stones in moss, a maple, a wall behind
  for(int i=0;i<15;i++){F y=-2.6f+i*.15f;tube({-2.2f,y,.195f},{4.4f,y,.195f},.022,m(gc*.86f));}
  auto rock=[&](F x,F y,F s,F h){for(int k=1;k<4;k++)add(TORUS,tr(x,y,.2),{s*1.02f+.13f*k,.022,0},m(gc*.86f));{X q;q.a={s*1.35f,0,0};q.b={0,s*1.2f,0};q.c={0,0,.07};q.o={x,y,.2};add(SPH,q,{1,1,1},m(t2,T_GRASS));}X q;q.a={s,0,0};q.b={0,s*.82f,0};q.c={0,0,h};q.o={x,y,.22};add(SPH,q,{1,1,1},m(K("rock",hex(0x7d8078)),T_STONE));};
  rock(.55,-1.5,.36,.52);rock(1.15,-1.15,.2,.24);rock(3.1,-1.2,.30,.36);
  tube({2.3,-2.2,.2},{2.42,-2.15,.85},.06,m(bk),.04);tube({2.42,-2.15,.85},{2.05,-2.1,1.3},.035,m(bk));tube({2.42,-2.15,.85},{2.85,-2.15,1.25},.035,m(bk));
  for(int i=0;i<26;i++){F a=i*2.4f,q=.72f*sqrtf((i+.5f)/26);F x=2.42f+cosf(a)*q*1.15f,z=1.42f+sinf(a)*q*.5f;sph(x,-2.12f+.18f*sinf(i*1.7f),z,.17,.13,.11,m(mix(K("maple",hex(0xb9482c)),K("maple2",hex(0xd98a4a)),hsh(i,3,9)),T_GRASS));}break;}
 case O_WHITE:{rnd(9,.82,[&](V p){F s=R.r(.6,.85),h=R.r(.45,.95);box(p.x,p.y,.2,s,s*.85,h,m(K("tower",hex(0xf6f4ee))));if(R()<.5){X q;q.a={s*.33f,0,0};q.b={0,s*.33f,0};q.c={0,0,s*.33f};q.o={p.x,p.y,.2f+h};add(SPH,q,{1,1,1},m(C.teal));}box(p.x,p.y+s*.43,.2+h*.35,.13,.02,.2,m(C.teal));box(p.x+s*.28,p.y+s*.43,.2,.12,.02,.24,m(C.wood2));});break;}
 case O_SNOW:{V w=hex(0xf1f6fa);hut(.9,-1.35,1.15,C.wood,w,true);hut(3.3,-1.5,1.2,C.wood*1.15f,w,true);hut(2.0,-2.6,.95,C.wood,w,true);rnd(9,.5,[&](V p){for(V h:{V(.9,-1.35,0),V(3.3,-1.5,0),V(2.0,-2.6,0)})if(len(p-h)<.8)return;pine(p,R.r(.85,1.35),true);});break;}
 case O_FOREST:{rnd(24,.42,[&](V p){pine(p,R.r(.9,1.7),false);});break;}
 case O_MOUNTAIN:{rnd(7,.95,[&](V p){F s=R.r(.7,1.25);V c=mix(hill2,hill1,R()*.6f);One o;for(int k=0;k<3;k++)sph(p.x+R.r(-.12,.12),p.y,.2+.42*s*k,.30*s*(1.15-.25*k),.27*s*(1.15-.25*k),.42*s,m(c*(1+.10f*k),T_GRASS));for(int k=0;k<3;k++)sph(p.x+R.r(-.2,.2)*s,p.y+.2*s,.3+R.r(.1,1.0)*s,.13*s,.1*s,.08*s,m(mix(t1,t2,R())));});break;}
 case O_DESERT:{for(int i=0;i<7;i++)sph(R.r(-.5,5),R.r(-2.9,-.9),.15,R.r(.8,1.5),R.r(.35,.6),R.r(.16,.42),m(gc*R.r(.88,1.12)));rnd(5,1.0,[&](V p){F s=R.r(.6,1.0);Mat q=m(mix(t1,t2,R()));One o;tube({p.x,p.y,.2},{p.x,p.y,.2f+.8f*s},.08*s,q);sph(p.x,p.y,.2+.8*s,.08*s,.08*s,.08*s,q);for(F d:{-1.f,1.f}){tube({p.x,p.y,.2f+.35f*s},{p.x+d*.22f*s,p.y,.2f+.4f*s},.05*s,q);tube({p.x+d*.22f*s,p.y,.2f+.4f*s},{p.x+d*.22f*s,p.y,.2f+.68f*s},.05*s,q);}});break;}
 case O_SPACE:{Grp g(tr(1.5,-1.5,.2));cyl(0,0,.12,.24,.62,m(C.cream),.20);cyl(0,0,.74,.20,.34,m(C.red),.02);sph(0,.2,.5,.08,.04,.08,m(neon,0,NIGHT?2:.4));for(int i=0;i<3;i++){F a=i*2.094f+.5f;tube({cosf(a)*.16f,sinf(a)*.16f,.35},{cosf(a)*.42f,sinf(a)*.42f,0},.045,m(C.red));}break;}
 case O_GRID:{rnd(6,1.0,[&](V p){F h=R.r(.35,1.3);box(p.x,p.y,.2,.42,.42,h,m(hill2));for(F a:{-.21f,.21f})for(F b:{-.21f,.21f})tube({p.x+a,p.y+b,.2},{p.x+a,p.y+b,.2f+h},.012,glow(neon,NIGHT?2.2:.6));for(F a:{-.21f,.21f}){tube({p.x+a,p.y-.21f,.2f+h},{p.x+a,p.y+.21f,.2f+h},.012,glow(neon,NIGHT?2.2:.6));tube({p.x-.21f,p.y+a,.2f+h},{p.x+.21f,p.y+a,.2f+h},.012,glow(neon,NIGHT?2.2:.6));}});break;}
 case O_PALMS:{rnd(8,.72,[&](V p){palm(p,R.r(1.0,1.6));});break;}
 case O_HILLS:{for(int i=0;i<8;i++)sph(R.r(-.6,5),R.r(-2.9,-.7),.12,R.r(.9,1.6),R.r(.5,.9),R.r(.2,.5),m(mix(gc,hill1,R()*.5f),T_GRASS));rnd(6,.8,[&](V p){F s=R.r(.14,.22);tube({p.x,p.y,.3},{p.x,p.y,.4f+s*2},.03,m(bk));sph(p.x,p.y,.4+s*3,s*1.4,s*1.4,s*1.5,m(mix(t1,t2,R()),T_GRASS));});break;}
 case O_SAVANNA:{rnd(7,.95,[&](V p){F s=R.r(.8,1.3);V top(p.x+.1f*s,p.y,.2f+.75f*s);tube({p.x,p.y,.2},top,.05*s,m(bk),.03*s);for(int i=0;i<3;i++){F a=i*2.1f;tube(top,top+V(cosf(a)*.3f*s,sinf(a)*.2f*s,.16f*s),.022*s,m(bk));}sph(top.x,top.y,top.z+.2*s,.52*s,.42*s,.10*s,m(mix(t1,t2,R()),T_GRASS));});break;}
 case O_PLAIN:break;}
}
// ── what hangs under the cornice instead of the little bulbs
static void strings(F W){for(int w=0;w<2;w++){auto at=[&](F t,F z,F d=.22f){return w?V(t,d,z):V(d,t,z);};
 if(STR==S_NEON){V c=w?neon2:neon;for(F z:{W-.36f})tube(at(.3,z,.16),at(9.75,z,.16),.045,glow(c,NIGHT?4:1.4));tube(at(9.78,1.45,.12),at(9.78,W-.36f,.12),.04,glow(c,NIGHT?4:1.4));if(NIGHT)for(int i=0;i<4;i++)Ls.push_back({at(1.4f+i*2.4f,W-.6f,.8f),.3,c*(7.f*Kf("neonk",1))});continue;}
 if(STR==S_NONE)continue;const int n=STR==S_LANTERNS?6:STR==S_FLAGS?22:26;static vector<V> fl=Kl("flags"),bl=Kl("bulbs");for(int i=0;i<n;i++){auto zz=[&](F t){F s=fr(t/2.4f);return W-.42f-.42f*(4*s*(1-s));};F t=(i+.5f)/n*9.5f+.25f,t2=t+9.5f/n;if(i<n-1)tube(at(t,zz(t)),at(t2,zz(t2)),STR==S_GARLAND?.075:.012,m(STR==S_GARLAND?mix(C.leaf2,C.leaf,hsh(i,w,1)):C.dark));V p=at(t,zz(t));
  if(STR==S_LANTERNS){V c=K("lantern",hex(0xe0402a));V q=at(t,zz(t)-.34f,.34f);tube(p,q,.012,m(C.dark));sph(q.x,q.y,q.z,.2,.2,.24,glow(c,NIGHT?2.4:.35));for(F z:{-.24f,.21f})cyl(q.x,q.y,q.z+z,.09,.045,brs());tube(q-V(0,0,.24),q-V(0,0,.46),.025,m(C.mustard));if(NIGHT&&i%2)Ls.push_back({at(t,zz(t)-.5f,.9f),.3,mix(c,hex(0xffb050),.45f)*4.5f});}
  else if(STR==S_FLAGS){V c=fl.empty()?bookc():fl[i%fl.size()];One o;for(int k=0;k<5;k++){F h=.055f,wd=.30f*(1-k/5.f);V q=at(t,zz(t)-h*(k+1),.23f);w?box(q.x,q.y,q.z,wd,.015,h,m(c)):box(q.x,q.y,q.z,.015,wd,h,m(c));}}
  else{V c=bl.empty()?bulb(i):bl[i%bl.size()];sph(p.x,p.y,p.z-.10,.065,.065,.075,glow(c,NIGHT?4:.7));if(NIGHT&&i%6==2)Ls.push_back({at(t,W-.8f,.75f),.3,mix(c,hex(0xffb050),.5f)*2.6f});}}}}
static void scene(){
 // ── shell: slab, walls
 const F W=5.5,TH=.34;
 box(5-TH/2,5-TH/2,-.62,10+TH,10+TH,.5,m(C.stone,T_STONE)); box(5,5,-.12,10,10,.12,m(C.floor,T_FLOOR));
 box(5,10.02,-.14,10.1,.1,.2,wd2());box(10.02,5,-.14,.1,10.1,.2,wd2());
 box(-TH/2,5,-.12,TH,10,W+.12,m(C.wallL,T_WALL));                                  // left wall
 const F wx0=2.35,wx1=6.35,wz0=1.42,wz1=4.62;                                        // window opening in the right wall
 box(wx0/2-TH/2,-TH/2,-.12,wx0+TH,TH,W+.12,m(C.wallR,T_WALL)); box((wx1+10)/2,-TH/2,-.12,10-wx1,TH,W+.12,m(C.wallR,T_WALL));
 box((wx0+wx1)/2,-TH/2,-.12,wx1-wx0,TH,wz0+.12,m(C.wallR,T_WALL)); box((wx0+wx1)/2,-TH/2,wz1,wx1-wx0,TH,W-wz1,m(C.wallR,T_WALL));
 box(-TH/2,5-TH/2,W,TH+.14,10+TH+.1,.14,wd2()); box(5,-TH/2,W,10.1,TH+.14,.14,wd2());   // cap of the walls
 // wainscot, rail, skirting, cornice
 box(.03,5,0,.06,10,1.25,m(C.wood,T_WAIN));box(.06,5,1.25,.12,10,.09,wd2());box(.06,5,0,.12,10,.2,wd2());box(.07,5,W-.24,.14,10,.24,wd());
 box(wx0/2,.03,0,wx0,.06,1.25,m(C.wood,T_WAIN));box((wx1+10)/2,.03,0,10-wx1,.06,1.25,m(C.wood,T_WAIN));box(wx0/2,.06,1.25,wx0,.12,.09,wd2());box((wx1+10)/2,.06,1.25,10-wx1,.12,.09,wd2());box(5,.06,0,10,.12,.2,wd2());box(5,.07,W-.24,10,.14,.24,wd());
 // corner posts
 box(-.05,9.93,0,.44,.2,W,wd2());box(9.93,-.05,0,.2,.44,W,wd2());
 // ── WINDOW: outside
TAG=5; if(OUT)outside();else{box(1.1,-3.3,-.2,6.6,.05,1.95,m({1,1,1},T_SKY,NIGHT?.75:1.5));box(1.1,-1.8,-.1,6.6,3,.3,m(K("ground",DUNE?hex(0xd9a060):hex(0x86b26c)),T_GRASS));
  auto house=[&](F x,F y,F s,V wl,V rf,F rot){Grp g(tr(x,y,.2)*rz(rot)*sc(s));box(0,0,0,.8,.7,.75,m(wl));
    if(DUNE){add(SPH,[&]{X q;q.a={.42,0,0};q.b={0,.36,0};q.c={0,0,.35};q.o={0,0,.75};return q;}(),{1,1,1},m(rf));}
    else{{One o;box(0,0,0,.78,.68,.76,m(wl));for(int k=0;k<6;k++)box(0,0,.75+k*.05,.78,2*(.345f-k*.06f),.05,m(wl));}box(0,.205,.87,.98,.58,.06,m(rf),rx(-40));box(0,-.205,.87,.98,.58,.06,m(rf*.85f),rx(40));box(.25,.16,.95,.13,.13,.32,m(C.cap));}
    Mat wn=NIGHT?m(K("win",hex(0xffc765)),0,3.2f):m(hex(0x4f6f7a));for(F q:{-.22f,.22f})box(q,.355,.32,.16,.02,.22,wn);box(0,.355,0,.17,.02,.3,m(C.wood2));};
  house(.95,-1.25,1.2,C.cream,C.red,-14);house(2.2,-1.05,1.15,hex(DUNE?0xe8bd80:0xf2d9b0),DUNE?C.brass:C.teal,10);house(3.7,-1.3,1.15,hex(DUNE?0xdca765:0xf6e6c8),C.cap,-8);house(.6,-2.6,1.0,C.cream,DUNE?C.brass:hex(0x6a7fa0),6);house(2.9,-2.55,1.0,hex(0xf0d0a0),C.red,12);house(1.8,-2.75,.85,C.cream,C.cap,-6);
  for(int i=0;i<30;i++){F x=R.r(-.6,5.2),y=R.r(-2.9,-.6);bool near=false;for(V h:{V(.95,-1.25,0),V(2.2,-1.05,0),V(3.7,-1.3,0),V(.6,-2.6,0),V(2.9,-2.55,0),V(1.8,-2.75,0)})if(len(V(x,y,0)-h)<.8)near=true;if(near)continue;F s=R.r(.13,.22);V c=mix(K("tree",DUNE?hex(0x9a9a4e):hex(0x5f9a55)),K("tree2",DUNE?hex(0x8a7a3e):hex(0x3f7a4c)),R());if(!DUNE&&R()<.18)c=hex(0xe9a0a8);tube({x,y,.2},{x,y,.2f+s*1.5f},.03,m(C.wood2));sph(x,y,.2+s*2.1,s,s,s*1.15,m(c,T_GRASS));}
 }
 if(getenv("ROOM_THINGS")){TAG=25;box((wx0+wx1)/2,-.2,wz0-.2,wx1-wx0+.3,.01,wz1-wz0+.4,m({1,1,1}));TAG=5;}   // where one looks out
 {Mat f=m(C.trim);F cx=(wx0+wx1)/2,w=wx1-wx0,h=wz1-wz0;box(cx,-.06,wz1-.02,w+.36,.34,.2,f);box(cx,.04,wz0-.14,w+.5,.42,.16,f);for(F x:{wx0+.02f,wx1-.02f})box(x,-.08,wz0,.2,.3,h,f);
  for(int i=1;i<4;i++)box(wx0+w*i/4,-.12,wz0,i==2?.13:.08,.12,h,f);box(cx,-.12,wz0+h*.66,w,.1,.08,f);
  // seat of the bay
TAG=16;  box(cx,.52,0,w+.3,.94,.92,wd());for(int i=0;i<4;i++)box(wx0+w*(i+.5)/4,1.0,.16,w/4-.16,.03,.6,wd2());box(cx,.53,.92,w+.42,1.04,.08,wd2());rbox(cx,.52,1.0,w+.1,.9,.2,.09,m(C.teal));
  rbox(wx0+.55,.38,1.16,.62,.26,.6,.12,m(C.mustard),rx(-14));rbox(wx0+1.15,.42,1.16,.56,.24,.52,.11,m(C.red),rx(-16)*rz(6));rbox(wx1-.5,.38,1.16,.62,.26,.6,.12,m(C.cream),rx(-14));
  // curtains
TAG=5;  tube({wx0-.75,.3,4.98},{wx1+.75,.3,4.98},.055,brs());sph(wx0-.8,.3,4.98,.1,.1,.1,brs());sph(wx1+.8,.3,4.98,.1,.1,.1,brs());
  V cc=K("curtain",DUNE?C.red:GOU?C.cream:hex(0xd9803f));for(int s=0;s<2;s++)for(int i=0;i<7;i++){F x=s?wx1+.62-i*.13:wx0-.62+i*.13;F in=s?-1:1;V a(x,.3+.05*(i%2),4.95),b(x-in*i*.035,.32+.05*(i%2),3.0),c(x-in*i*.095,.32+.05*(i%2),2.35),d(x-in*i*.05,.34+.05*(i%2),1.12);Mat q=m(cc*(i%2?1.f:.86f));One o;tube(a,b,.085,q);tube(b,c,.085,q,.06);tube(c,d,.06,q,.1);}
  for(int s=0;s<2;s++)add(TORUS,tr(s?wx1+.38:wx0-.38,.34,2.36)*sc(1),{.30,.045,0},brs());
  // telescope
TAG=6;  V piv(5.15,2.35,1.95),dir=norm(V(-.42,-.62,.50));for(int i=0;i<3;i++){F a=i*2.094f+.5f;V ft(piv.x+cosf(a)*.72f,piv.y+sinf(a)*.72f,0);tube(piv,ft,.055,wd2(),.04);sph(ft.x,ft.y,.05,.07,.07,.06,brs());}
  add(CYL,tr(piv.x,piv.y,.85),{.26,.26,.025},brs());sph(piv.x,piv.y,piv.z+.02,.15,.15,.15,brs());V o=piv+V(0,0,.2);tube(o-dir*.95f,o+dir*.75f,.15,m(K("scope",GOU?C.dark:DUNE?C.teal:hex(0x2f5f77))),.19);tube(o+dir*.75f,o+dir*1.5f,.225,m(K("scope",GOU?C.dark:DUNE?C.teal:hex(0x2f5f77))),.235);tube(o+dir*1.42f,o+dir*1.6f,.27,brs());tube(o+dir*.62f,o+dir*.8f,.25,brs());tube(o-dir*1.0f,o-dir*.84f,.185,brs());tube(o-dir*1.35f,o-dir*1.0f,.09,brs());tube(o-dir*1.45f,o-dir*1.33f,.125,m(C.dark));tube(o+V(0,0,.24)-dir*.3f,o+V(0,0,.24)+dir*.35f,.05,brs());
 }
 // newspaper rack and bundle
TAG=8; {Grp g(tr(7.05,1.9,0)*rz(-28));for(F s:{-.62f,.62f}){tube({s,-.3,0},{s,.0,1.75},.045,wd());tube({s,.42,0},{s,.0,1.75},.045,wd());}for(int i=0;i<4;i++){F z=.42+i*.38,y=.38-z*.21;tube({-.66,y,z},{.66,y,z},.035,wd2());X r=rx(-14);for(F s:{-.3f,.31f})box(s+R.r(-.03,.03),y+.05,z-.30,.53,.03,.40,m(C.cream,T_NEWS),r);}tube({-.66,0,1.75},{.66,0,1.75},.05,wd2());}
TAG=7; {Grp g(tr(5.95,3.0,0)*rz(18));for(int i=0;i<6;i++)box(R.r(-.03,.03),R.r(-.03,.03),i*.075,.62,.8,.07,i==5?m(C.cream,T_NEWS):m(C.cream*(i%2?.82f:.95f)));box(0,0,0,.05,.82,.46,m(C.red));}
 // ── NOOK: tall shelves on the left wall, near the back corner
TAG=3; {const F y0=1.0,y1=3.7,D=.72,H=4.35;F cy=(y0+y1)/2;box(.05,cy,0,.1,y1-y0,H,wd2());for(F y:{y0,cy,y1})box(D/2,y,0,D,.1,H,wd());box(D/2,cy,H,D+.16,y1-y0+.3,.14,wd2());box(D/2,cy,H+.14,D+.04,y1-y0+.14,.08,wd());box(D/2+.02,cy,0,D+.06,y1-y0+.12,.26,wd2());
  F zs[]={.26,1.05,1.86,2.66,3.48};for(int i=0;i<5;i++){box(D/2,cy,zs[i]-.04,D,y1-y0,.08,wd());for(int s=0;s<2;s++){F a=y0+.06+s*(cy-y0),b=a+(cy-y0)-.12;F hh=.70;
   if(i==2&&s==1){books(D/2,a,a+.62,zs[i]+.04,hh,D-.16);sph(D/2,b-.33,zs[i]+.32,.22,.22,.22,m(K("globe",DUNE?C.brass:hex(0x5b9fb5))));cyl(D/2,b-.33,zs[i]+.04,.12,.08,brs());add(TORUS,tr(D/2,b-.33,zs[i]+.32)*rx(75),{.25,.018,0},brs());}
   else if(i==3&&s==0){books(D/2,a+.5,b,zs[i]+.04,hh,D-.16);plant(D/2+.02,a+.25,zs[i]+.04,.5,9,2);}
   else if(i==4&&s==1){for(int k=0;k<4;k++){V c=bookc();box(D/2,a+.32,zs[i]+.04+k*.1,D-.2,.5-k*.04,.095,m(c));}books(D/2,a+.72,b,zs[i]+.04,hh*.95,D-.16);}
   else books(D/2,a,b,zs[i]+.04,hh,D-.16);}}
  rbox(.36,1.55,H+.22,.5,.55,.42,.05,m(C.mustard));box(.36,2.55,H+.22,.52,.8,.34,wd());add(TORUS,tr(.62,2.55,H+.4)*ry(90),{.09,.02,0},brs());
  // rolling ladder
  V a(1.42,3.25,0),b(.85,3.25,3.9);for(F s:{-.22f,.22f})tube(a+V(0,s,0),b+V(0,s,0),.04,wd());for(int i=1;i<9;i++){V p=mix(a,b,i/9.f);tube(p+V(0,-.22,0),p+V(0,.22,0),.03,wd2());}}
 // big plant in the back corner
TAG=13; plant(1.25,.72,0,1.15,30,1);
 // cinema screen on the wall, console, projector
TAG=2; {F cy=5.45;box(.10,cy,2.0,.10,2.75,2.05,wd2());{Mat f=m({1,1,1},T_FILM,NIGHT?1.9:.95);TAG=26;box(.17,cy,2.12,.05,2.5,1.8,f);TAG=2;}cyl(.2,cy,0,.001,.001,m(C.dark));tube({.2,cy-1.45,4.2},{.2,cy+1.45,4.2},.12,m(C.cream));for(F s:{-1.45f,1.45f})sph(.2,cy+s,4.2,.13,.07,.13,brs());
TAG=0;  box(.42,cy,.12,.72,2.6,.78,wd());box(.42,cy,.9,.8,2.72,.07,wd2());for(int i=0;i<3;i++){box(.79,cy-.86+i*.86,.2,.03,.76,.62,i==1?wd2():m(C.wood*.8f,T_GRAIN));if(i!=1){add(CYL,tr(.81,cy-.86+i*.86,.51)*ry(90),{.24,.24,.02},m(C.dark));add(CYL,tr(.83,cy-.86+i*.86,.51)*ry(90),{.09,.09,.02},m(C.metal));}else{F y=cy-.36+.02;while(y<cy+.33){V c=bookc();box(.83,y+.03,.24,.03,.045,.5,m(c));y+=.058;}}}
  for(int k=0;k<3;k++)add(CYL,tr(.42,cy+.95,.99+k*.09),{.3-.02f*k,.3-.02f*k,.035},m(k==1?C.metal:C.dark*1.5f));rbox(.42,cy-.95,.97,.34,.46,.34,.05,m(C.red));box(.60,cy-.95,1.05,.02,.36,.18,m(C.cream));}
 // projector on a stool
TAG=2; {Grp g(tr(3.35,5.35,0)*rz(90));for(int i=0;i<3;i++){F a=i*2.094f+1;tube({cosf(a)*.12f,sinf(a)*.12f,.95},{cosf(a)*.36f,sinf(a)*.36f,0},.035,wd());}cyl(0,0,.93,.3,.07,wd2());rbox(0,0,1.0,.36,.62,.4,.05,m(K("scope",DUNE?C.teal:hex(0x4d6f7a))));tube({0,.3,1.22},{0,.5,1.22},.1,brs(),.12);for(F s:{-.2f,.24f}){add(CYL,tr(0,s,1.68)*ry(90),{.26,.26,.045},m(C.dark*1.4f));add(CYL,tr(0,s,1.68)*ry(90),{.08,.08,.06},brs());}}
 // gramophone on a round table
TAG=1; {Grp g(tr(1.75,7.15,0));cyl(0,0,0,.36,.07,wd2());cyl(0,0,.07,.08,.95,wd());cyl(0,0,1.0,.62,.08,wd2());add(TORUS,tr(0,0,1.04),{.62,.035,0},wd());Grp h(rz(-38)*sc(1.12));rbox(0,0,.98,.78,.78,.34,.03,wd());box(0,0,.98,.86,.86,.08,wd2());for(F s:{-1.f,1.f})box(0,.40*1,1.12,.5,.02,.12,brs());cyl(0,0,1.32,.34,.05,m(C.dark));cyl(0,0,1.37,.11,.01,m(C.red));
  V a(-.32,-.30,1.32),b(-.36,-.36,1.75),c(-.18,-.20,2.05);tube(a,b,.055,brs());tube(b,c,.06,brs(),.075);X q=along(c,c+V(.55,.62,.34));q.o=c+norm(V(.55,.62,.34))*.55f;add(HORN,q,{.74,0,.62},brs());tube({.44,0,1.14},{.64,0,1.14},.025,brs());}
 // armchair, stool, blanket, lamp, little rug
TAG=0; {X q=tr(2.75,3.15,.0)*rz(-62);{Grp g(q);add(BOX,tr(.0,.45,.015),{1.45,1.35,.015},m(C.teal,T_RUG2));}
TAG=4;  Grp g(q*tr(0,0,.03));Mat a=m(K("sofa",DUNE||GOU?C.teal:hex(0x3a8a86))),b=m(K("sofa2",DUNE||GOU?C.teal*1.2f:hex(0x4ca09a)));for(F x:{-.5f,.5f})for(F y:{-.4f,.45f})cyl(x,y,0,.05,.22,wd2(),.07);rbox(0,0,.2,1.35,1.2,.42,.12,a);rbox(0,.08,.56,.98,1.05,.26,.11,b);rbox(0,-.52,.4,1.3,.34,1.42,.16,a,rx(9));rbox(0,-.34,.78,.92,.22,.86,.1,b,rx(9));for(F s:{-.62f,.62f}){rbox(s,.05,.35,.28,1.18,.66,.13,a);}rbox(.12,-.12,.84,.5,.2,.46,.09,m(C.mustard),rx(16)*ry(10));
  rbox(.62,.1,1.0,.34,.6,.04,.02,m(C.red));rbox(.79,.1,.52,.04,.6,.5,.02,m(C.red));
  Grp f(tr(-.05,1.38,0));for(F x:{-.3f,.3f})for(F y:{-.2f,.2f})cyl(x,y,0,.035,.2,wd2(),.05);rbox(0,0,.18,.86,.62,.28,.1,b);if(OPEN>0)comic();else{box(.05,.02,.46,.36,.5,.05,m(C.cream),rz(20));box(.05,.02,.505,.37,.51,.02,m(C.red),rz(20));comicAt=P.size()-1;}}
TAG=14; {F x=1.55,y=4.15;y=2.25;x=1.62;cyl(x,y,0,.28,.06,brs());tube({x,y,.05},{x,y,2.55},.03,brs());add(CYL,tr(x,y,2.72),{.42,.22,.24},glow(K("lamp",NIGHT?hex(0xffc56a):hex(0xffe3a8)),NIGHT?2.6:.55));if(NIGHT)Ls.push_back({{x,y,2.55},.16,K("lamplight",hex(0xffb050))*34*Kf("lamps",1)});else Ls.push_back({{x,y,2.55},.16,hex(0xffc070)*3.2f});}
 // ── DESK: free standing at the lower left
TAG=9; {Grp g(tr(2.75,9.0,0)*rz(0));box(0,-.08,1.42,3.05,1.42,.11,wd2());box(0,-.08,1.36,2.95,1.32,.07,wd());for(F s:{-1.08f,1.08f}){box(s,-.08,.1,.72,1.18,1.26,wd());for(int i=0;i<3;i++){box(s,.52,.18+i*.4,.62,.03,.35,m(C.wood*1.15f,T_GRAIN));sph(s,.56,.36+i*.4,.045,.03,.045,brs());}box(s,-.08,0,.78,1.24,.12,wd2());}box(1.45,-.08,.2,.02,1.0,1.05,m(C.wood*1.1f,T_GRAIN));box(0,-.6,.5,1.45,.06,.86,wd());
  F z=1.53;box(-.15,.14,z,.72,.52,.02,m(C.cream,T_NOTE),rz(8));box(.02,.06,z+.02,.62,.46,.018,m(K("cream",hex(0xfffaf0)),T_NOTE),rz(-9));box(.62,.25,z,.42,.36,.02,m(K("rug2",hex(DUNE?0xf0c890:0xf6d5c8)),T_NOTE),rz(24));
  cyl(.52,-.25,z,.12,.16,m(K("scope",DUNE?C.teal:hex(0x35506f))));cyl(.52,-.25,z+.16,.07,.05,brs());tube({.52,-.25,z+.15},{.70,-.40,z+.78},.012,m(C.cream));{X q=along({.61,-.32,z+.5},{.72,-.42,z+.92});X s;s.a=q.a*.085f;s.b=q.b*.02f;s.c=q.c*.28f;s.o={.67,-.375,z+.68};add(SPH,s,{1,1,1},m(C.cream));}
  // typewriter
  {Grp t(tr(-.02,-.36,z)*rz(4));}
  for(int k=0;k<4;k++)box(-1.12+R.r(-.03,.03),-.42,z+k*.11,.62-.03*k,.46,.105,m(bookc()),rz(R.r(-9,9)));{F y=-.42;cyl(-1.12,y,z+.44,.1,.17,m(C.cream));add(TORUS,tr(-1.12+.12,y,z+.53)*rx(90),{.05,.017,0},m(C.cream));}
  // banker's lamp
TAG=19;  {F x=1.12,y=-.42;cyl(x,y,z,.2,.05,brs());tube({x,y,z},{x,y,z+.62},.028,brs());tube({x-.36,y+.05,z+.68},{x+.36,y+.05,z+.68},.17,glow(K("desk",NIGHT?hex(0x8fe0a0):hex(DUNE?0xd98f2f:0x4fa27a)),NIGHT?1.1:.25));sph(x,y+.05,z+.86,.05,.05,.05,brs());if(NIGHT)Ls.push_back({V(2.75+x,9.0+y+.1,z+.52),.12,K("lamplight",hex(0xffb85a))*15*Kf("lamps",1)});else Ls.push_back({V(2.75+x,9.0+y+.1,z+.52),.12,hex(0xffc070)*1.0f});}
TAG=9;  {F x=-.95,y=.22;cyl(x,y,z,.13,.24,m(C.red));for(int i=0;i<5;i++)tube({x,y,z+.1},{x+.1f*cosf(i*1.3f),y+.1f*sinf(i*1.3f),z+.5f},.018,m(bookc()));}
  // chair behind
TAG=0;  Grp c(tr(-.05,-1.35,0)*rz(6));for(F x:{-.32f,.32f}){tube({x,.3,0},{x,.3,.78},.04,wd2());tube({x,-.32,0},{x*.96f,-.42,2.05},.045,wd2());}rbox(0,0,.76,.82,.78,.14,.05,m(C.red));for(int i=0;i<3;i++)tube({-.32,-.36-.02f*i,1.25+i*.33f},{.32,-.36-.02f*i,1.25+i*.33f},.05,wd());}
 // pin board and shelf on the wall behind the desk
TAG=10; {F y=8.55;box(.06,y,2.35,.1,2.1,1.55,wd2());box(.09,y,2.45,.08,1.9,1.35,m(K("cork",DUNE?hex(0xc08a50):hex(0xc99a62))));V nc[]={C.cream,hex(0xf6c8b0),hex(0xf5e08a),hex(0xb9dbd4),C.cream,hex(0xf6d5c8),hex(0xf5e08a),C.cream};if(LOOK){nc[1]=mix(C.red,C.cream,.6f);nc[2]=mix(C.mustard,C.cream,.35f);nc[3]=mix(C.teal,C.cream,.6f);nc[5]=mix(C.red,C.cream,.75f);nc[6]=nc[2];}for(int i=0;i<8;i++){F yy=y-.72+(i%4)*.48+R.r(-.04,.04),z=2.52+(i/4)*.64+R.r(-.03,.05);box(.145,yy,z,.02,.36,.44,i==1||i==6?m({1,1,1},T_PIC1):m(nc[i],T_NOTE),rx(R.r(-7,7)));sph(.17,yy,z+.4,.035,.035,.035,m(C.red));}
TAG=20;  box(.24,y+.05,1.95-.25,.44,1.9,.07,wd());plant(.27,y+.72,1.77,.42,10,2);box(.24,y-.5,1.77,.24,.5,.34,m(C.mustard));}
 // robot
TAG=11; {Grp g(tr(5.35,8.35,0)*rz(-40)*sc(1.12));Mat b=m(C.robot),d=m(C.dark*1.3f),w=m(C.cream);for(F s:{-.2f,.2f}){rbox(s,.06,0,.27,.4,.16,.07,d);tube({s,0,.14},{s,0,.42},.07,m(C.metal));}rbox(0,0,.4,.78,.6,.74,.16,b);rbox(0,.27,.5,.5,.1,.42,.05,w);add(CYL,tr(-.12,.335,.80)*rx(-90),{.05,.05,.012},m(C.red,0,NIGHT?1.5:.1));add(CYL,tr(.02,.335,.80)*rx(-90),{.05,.05,.012},m(C.mustard,0,NIGHT?1.5:.1));box(0,.335,.58,.34,.015,.1,m(C.teal));
  tube({0,0,1.12},{0,0,1.24},.12,m(C.metal));rbox(0,0,1.2,.96,.68,.66,.2,b);rbox(0,.29,1.28,.74,.14,.46,.1,d);for(F s:{-.17f,.17f})sph(s,.365,1.54,.075,.03,.10,m(K("eyes",hex(0xaef5ff)),0,NIGHT?4:1.3));tube({-.08,.37,1.38},{.08,.37,1.38},.016,m(K("eyes",hex(0xaef5ff)),0,NIGHT?3:1.1));
  tube({0,0,1.86},{0,0,2.1},.022,m(C.metal));sph(0,0,2.15,.075,.075,.075,m(C.red,0,NIGHT?2:.2));for(F s:{-.5f,.5f})add(CYL,tr(s,0,1.53)*ry(90),{.13,.13,.05},m(C.metal));
  tube({.42,0,1.0},{.66,.12,.78},.07,m(C.metal));sph(.68,.14,.74,.1,.1,.1,b);tube({-.42,0,1.0},{-.68,.14,1.28},.07,m(C.metal));sph(-.71,.16,1.35,.1,.1,.1,b);}
TAG=21; {Grp g(tr(.95,9.2,0));cyl(0,0,0,.3,.62,m(C.cap,T_GRAIN),.36);for(int i=0;i<5;i++)tube({0,0,.3},{.22f*cosf(i*1.26f),.22f*sinf(i*1.26f),1.25f+.1f*(i%2)},.055,m(C.cream*(i%2?.86f:1.f)));}
 // ── CABINET on the right wall
TAG=12; {Grp g(tr(8.45,.72,0));Mat k=m(GOU?C.wood*.9f:K("cab",DUNE?hex(0x7a4a28):hex(0x3f7263))),k2=m(GOU?C.green:K("cab2",DUNE?hex(0x5e371d):hex(0x2f5a4e)));box(0,0,.12,2.5,1.24,3.55,k);box(0,.02,0,2.62,1.34,.2,k2);box(0,.02,3.6,2.66,1.38,.14,k2);for(F x:{-1.22f,1.22f})box(x,.62,.2,.12,.06,3.4,brs());box(0,.63,1.62,2.4,.05,.09,brs());
  // upper left: window with gears
  box(-.5,.61,1.8,1.3,.05,1.65,m(C.dark));for(F x:{-1.15f,.15f})box(x,.65,1.8,.08,.07,1.65,brs());for(F z:{1.8f,3.4f})box(-.5,.65,z,1.36,.07,.08,brs());
  auto gear=[&](F x,F z,F r,F n,Mat q){add(GEAR,tr(x,.70,z)*rx(-90),{r,0,.05},q,n,0);cyl(0,0,-9,.001,.001,q);};
  gear(-.72,2.95,.38,12,brs());gear(-.16,2.55,.30,10,m(C.metal*1.1f));gear(-.72,2.2,.30,10,m(C.cap));gear(-.05,3.12,.18,8,brs());
  // upper right: clock and gauges
  add(CYL,tr(.72,.66,2.95)*rx(-90),{.44,.44,.05},brs());add(CYL,tr(.72,.70,2.95)*rx(-90)*rz(180),{.38,.38,.03},m(C.cream,T_CLOCK));
  for(F x:{.45f,.98f}){add(CYL,tr(x,.65,2.12)*rx(-90),{.21,.21,.04},brs());add(CYL,tr(x,.69,2.12)*rx(-90)*rz(180),{.17,.17,.025},m(C.cream,T_DIAL));}
  // lower: glowing glass and drawers
  box(-.5,.62,.42,1.2,.04,1.05,m(K("tank",NIGHT?hex(0x7fe8d8):hex(0x9fe0d2)),0,NIGHT?1.7:.75));for(F x:{-1.1f,-.5f,.1f})box(x,.66,.40,.06,.06,1.1,brs());for(F z:{.38f,.93f,1.46f})box(-.5,.66,z,1.26,.06,.06,brs());
  for(int i=0;i<3;i++){box(.72,.63,.38+i*.39,.86,.04,.34,k2);tube({.55,.70,.55+i*.39f},{.89,.70,.55+i*.39f},.025,brs());}for(int i=0;i<4;i++)sph(.42+i*.2,.68,1.55+.12,.04,.03,.04,m(hex(i%3==0?0xff7a5a:i%3==1?0x8df0a0:0xffd060),0,NIGHT?3.5:.8));
  // side: pipes and wheel
  for(F y:{-.3f,.05f}){tube({1.36,y,.3},{1.36,y,3.0},.07,m(C.cap));tube({1.36,y,1.1},{1.36,y,1.25},.1,brs());tube({1.36,y,2.4},{1.36,y,2.55},.1,brs());}add(TORUS,tr(1.42,-.12,1.85)*ry(90),{.24,.04,0},m(C.red));tube({1.3,-.36,1.85},{1.42,.12,1.85},.03,m(C.red));
  // chimney pipes up the wall
  tube({-.95,-.35,3.7},{-.95,-.35,4.7},.1,m(C.cap));tube({-.95,-.35,4.7},{-.95,-.75,4.7},.1,m(C.cap));tube({-.95,-.35,4.05},{-.95,-.35,4.2},.14,brs());
  // cat asleep on top
  {Grp c(tr(.32,.05,3.74)*rz(-8));V o=K("cat",hex(0xe59a4a));sph(0,0,.26,.62,.42,.30,m(o,T_CAT));sph(.50,.20,.26,.27,.25,.23,m(o,T_CAT));sph(.62,.40,.20,.11,.08,.08,m(C.cream));sph(.62,.475,.225,.03,.02,.02,m(hex(0xd87a78)));for(F s:{.36f,.63f})add(CYL,tr(s,.18,.52)*rx(-8),{.095,.005,.10},m(o));for(int i=0;i<9;i++){F a=2.6+i*.23f,b=a+.23f;One q;tube({.72f*cosf(a),.50f*sinf(a)*-1+.02f,.13},{.72f*cosf(b),.50f*sinf(b)*-1+.02f,.13},.10,m(i%3==2?o*.62f:o));}
   for(F s:{.54f,.70f})tube({s-.035,.445,.30},{s+.035,.445,.30},.012,m(C.dark));}
  if(NIGHT)Ls.push_back({V(8.0,1.75,1.0),.2,K("tank",hex(0x60e0d0))*2.6f});}
 // tool box and cable by the cabinet
TAG=22; {Grp g(tr(9.05,2.75,0)*rz(-14));box(0,0,0,.95,.55,.42,m(C.red));box(0,0,.42,.99,.59,.05,m(C.red*.7f));tube({-.3,0,.62},{.3,0,.62},.035,m(C.dark));for(F s:{-.3f,.3f})tube({s,0,.45},{s,0,.62},.03,m(C.metal));for(F s:{-.25f,.25f})box(s,.285,.28,.12,.03,.14,brs());}
TAG=23; for(int k=0;k<3;k++)add(TORUS,tr(9.2,4.05,.07+k*.1),{.34-.02f*k,.055,0},m(k%2?C.mustard:C.mustard*.85f));
TAG=24; {Grp g(tr(9.35,5.75,0));plant(0,0,0,1.05,24,0);}
 // ── the middle: round rug, low table with tea, a pouf
TAG=0; {X q=tr(6.35,5.95,.0);{Grp g(q);cyl(0,0,0,2.0,.035,m(C.rug,T_RUG));}Grp g(q);for(int i=0;i<4;i++){F a=i*1.571f+.6f;tube({cosf(a)*.42f,sinf(a)*.42f,.5},{cosf(a)*.6f,sinf(a)*.6f,.03},.045,wd2());}cyl(0,0,.5,.82,.09,wd());add(TORUS,tr(0,0,.55),{.82,.035,0},wd2());
  sph(-.12,-.1,.78,.23,.23,.19,m(DUNE?C.brass:C.teal));cyl(-.12,-.1,.95,.08,.04,brs());sph(-.12,-.1,1.02,.04,.04,.04,brs());tube({.06,-.1,.76},{.24,-.1,.92},.035,m(DUNE?C.brass:C.teal));add(TORUS,tr(-.36,-.1,.80)*rx(90),{.11,.025,0},m(DUNE?C.brass:C.teal));for(V c:{V(.35,.28,0),V(-.25,.42,0)}){cyl(c.x,c.y,.59,.16,.025,m(C.cream));cyl(c.x,c.y,.61,.07,.12,m(C.cream),.10);cyl(c.x,c.y,.725,.085,.01,m(C.wood2));}}
 {Grp g(tr(8.45,7.2,0));add(SPH,[&]{X s;s.a={.55,0,0};s.b={0,.55,0};s.c={0,0,.32};s.o={0,0,.32};return s;}(),{1,1,1},m(C.mustard));sph(0,0,.63,.06,.06,.03,m(C.red));}
 // a toy train in the front corner
 {Grp g(tr(8.1,8.75,0)*rz(14)*sc(.95));for(F s:{-.17f,.17f})box(.1,s,0,3.1,.05,.03,m(C.metal));for(int i=0;i<11;i++)box(-1.35+i*.29,0,0,.09,.5,.02,wd2());
  auto wh=[&](F x){for(F s:{-.24f,.24f})add(CYL,tr(x,s,.13)*rx(90),{.11,.11,.03},m(C.dark));};
  rbox(1.05,0,.16,.75,.36,.16,.03,m(C.red));tube({.85,0,.46},{1.4,0,.46},.16,m(DUNE?C.brass:C.teal));box(.78,0,.3,.3,.4,.42,m(C.red));box(.78,0,.72,.38,.48,.05,m(C.dark));cyl(1.27,0,.58,.05,.17,m(C.dark),.08);sph(1.42,0,.46,.05,.06,.06,brs());wh(.8);wh(1.08);wh(1.33);
  rbox(.18,0,.16,.68,.4,.3,.03,m(C.mustard));for(int i=0;i<5;i++)sph(.0+i*.09,.05*(i%2?1:-1),.48,.08,.08,.07,m(bookc()));wh(0);wh(.36);rbox(-.62,0,.16,.68,.4,.3,.03,m(K("scope",DUNE?C.teal:hex(0x4d6f9a))));box(-.62,0,.46,.5,.26,.14,wd());wh(-.8);wh(-.44);tube({.5,0,.22},{.7,0,.22},.03,m(C.metal));tube({-.3,0,.22},{-.14,0,.22},.03,m(C.metal));}
 // pictures on the right wall over the cabinet side and between shelves and corner
TAG=17; {box(1.25,.05,2.75,.95,.08,1.2,brs());box(1.25,.10,2.85,.75,.03,1.0,m({1,1,1},T_PIC2));}
 // string of little lamps along the cornice
TAG=0; if(getenv("ROOM_THINGS"));else if(STR)strings(W);else for(int w=0;w<2;w++)for(int i=0;i<15;i++){F t=(i+.5f)/15*9.6f+.2f,s=fr(t/2.4f),z=W-.42-.42*(4*s*(1-s));V p=w?V(t,.22,z):V(.22,t,z);{F t2=t+.64f,s2=fr(t2/2.4f),z2=W-.42-.42*(4*s2*(1-s2));V q=w?V(t2,.22,z2):V(.22,t2,z2);if(i<14)tube(p,q,.012,m(C.dark));}sph(p.x,p.y,p.z-.08,.06,.06,.08,glow(bulb(i),NIGHT?5:1.0));if(NIGHT&&i%3==1)Ls.push_back({w?V(t,.75f,z-.25f):V(.75f,t,z-.25f),.3,K("lamplight",hex(0xffb050))*2.6f});}
}
#include "court.h"
#include "still.h"
int main(int ac,char**av){string mode=av[1];COURT=mode=="court"||mode=="tall"||mode=="crest";TALL=mode=="tall";GOU=COURT||mode=="gouache";int N=atoi(av[2]),SPP=atoi(av[3]);NIGHT=mode=="night";if(ac>5){readLook(av[5]);NIGHT=Kf("night",0)>0;STUDIO=Kf("studio",0)>0;}DUNE=mode=="dune";if(getenv("ROOM_POSE"))sscanf(getenv("ROOM_POSE"),"%d %f %f",&LEAN,&LEANA,&OPEN);pal();if(LOOK){auto l=Kl("screen");for(size_t i=0;i<6&&i<l.size();i++)scr[i]=l[i];}if(getenv("ROOM_STILL"))still(getenv("ROOM_STILL"));else if(mode=="crest")crest();else if(COURT)court();else scene();Ix.resize(P.size());for(size_t i=0;i<P.size();i++)Ix[i]=i;build(0,P.size());fprintf(stderr,"%zu prims\n",P.size());
 const F el=(COURT?9:34)*M_PI/180,q2=COURT?0.f:.70711f,qy=COURT?1.f:.70711f;V rt=COURT?V(1,0,0):norm(V(1,-1,0)),up(-sinf(el)*q2,-sinf(el)*qy,cosf(el)),fw(-cosf(el)*q2,-cosf(el)*qy,-sinf(el));if(COURT)rt=V(-1,0,0);const F HF=COURT?6.f:7.62f;V ctr=COURT?V(0,0,5.2):V(5,5,1.9)+up*.55f;
 F HFv=HF,FAR=40;
 if(getenv("ROOM_STILL")){const F e=24*M_PI/180,z=26*M_PI/180;fw=V(-cosf(e)*sinf(z),-cosf(e)*cosf(z),-sinf(e));rt=V(-cosf(z),sinf(z),0);up=cross(fw,rt)*-1.f;ctr=V(0,0,STILLZ);HFv=STILLW*(getenv("ROOM_WIDE")?atof(getenv("ROOM_WIDE")):1);FAR=5;}   // one thing of Studio Mono, a little from above
 V sunD=norm(COURT?V(.45,.9,.8):V(.62,.80,1.05)),sunC=NIGHT?hex(0x7ea6ea)*.62f:DUNE?hex(0xffd9a0)*2.5f:GOU?hex(0xfff0d0)*2.1f:hex(0xffefd2)*2.25f;if(LOOK)sunC=K("sun",NIGHT?hex(0x7ea6ea):hex(0xffefd2))*Kf("sunk",NIGHT?.62f:2.25f);V sky=NIGHT?hex(0x4a72c4)*.42f:DUNE?hex(0xffdfb8)*.80f:hex(0xf4f1ee)*.92f;if(LOOK)sky=K("air",NIGHT?hex(0x4a72c4):hex(0xf4f1ee))*Kf("airk",NIGHT?.42f:.92f);
 vector<V> win;if(const char*w=getenv("ROOM_WIN")){F a,b,c,d;int n;while(sscanf(w,"%f %f %f %f%n",&a,&b,&c,&d,&n)==4){win.push_back(V(a,b,0)*(N/1000.f));win.push_back(V(c,d,0)*(N/1000.f));w+=n;}}   // only these parts of the picture
 auto off=[&](int x,int y){if(win.empty())return false;for(size_t i=0;i<win.size();i+=2)if(x>=win[i].x&&y>=win[i].y&&x<win[i+1].x&&y<win[i+1].y)return false;return true;};
 int S=2,NN=N*S;vector<float> col(N*N*3),alp(N*N),alb(LOOK?N*N*3:0);struct GB{int id;V n;F z;int pi=-1;};vector<GB> gb((size_t)NN*NN);
 auto ray=[&](F px,F py,V&o){F u=(px/N*2-1)*HFv,v=(1-py/N*2)*HFv;o=ctr+rt*u+up*v-fw*FAR;};
 atomic<int> row{0};vector<thread> th;int TN=thread::hardware_concurrency();TN=getenv("ROOM_THREADS")?atoi(getenv("ROOM_THREADS")):max(1,TN-6);
 for(int k=0;k<TN;k++)th.emplace_back([&]{for(int y;(y=row++)<N;)for(int x=0;x<N;x++){if(off(x,y))continue;Rng r((uint64_t)y*N+x+1);for(int a=0;a<S*S;a++){V o;ray(x+(a%S+.5f)/S,y+(a/S+.5f)/S,o);Hit h;GB g{0,{},1e9};if(trace(o,fw,h,false))g={P[h.i].id,h.n,h.t,h.i};gb[((size_t)y*S+a/S)*NN+x*S+a%S]=g;}
   V sum,sa;F al=0;int q=max(1,(int)sqrtf(SPP)),n=q*q;for(int s=0;s<n;s++){V o,d=fw;ray(x+(s%q+r())/q,y+(s/q+r())/q,o);V thr(1,1,1),L;bool mir=false;for(int b=0;b<(STUDIO?7:4);b++){Hit h;if(!trace(o,d,h,false)){if(b)L=L+thr*(mir?studioLight(d):sky*(.75f+.45f*max(0.f,d.z)));break;}if(!b)al+=1;const Prim&p=P[h.i];V w=o+d*h.t;V a=tex(p,h.l,w,h.n);if(!b)sa=sa+a;if(EM.x+EM.y+EM.z>0)L=L+thr*EM*(b?.5f:1.f);if(p.m.em>0){V e=a*p.m.em;if(b&&p.m.nosh)e=e*0;else if(b)e=e*1.2f;L=L+thr*e;if(p.m.em>=1&&p.m.tex!=T_SKY)break;if(p.m.tex==T_SKY)break;}
      if(const int fin=finish(p.m)){   // studio: it mirrors, or lets light through
       F co=max(0.f,-dot(h.n,d)),fz=powf(1-co,5);auto ball=[&]{F z=r()*2-1,q=r()*2*M_PI,e=sqrtf(1-z*z);return V(e*cosf(q),e*sinf(q),z);};auto bounce=[&](F rough){V g=d-h.n*(2*dot(d,h.n));g=norm(g+ball()*rough*cbrtf(r()));if(dot(g,h.n)<.01f)g=norm(g+h.n*(.02f-dot(g,h.n)));d=g;o=w+h.n*2e-3f;mir=true;};
       if(fin==ALU){V sd=norm(sunD+ball()*.05f),hv=norm(sd-d);F sp=powf(max(0.f,dot(hv,h.n)),46)*max(0.f,dot(h.n,sd));if(sp>.01f){Hit s2;if(!trace(w+h.n*2e-3f,sd,s2,true))L=L+thr*a*sunC*(sp*1.3f);}thr=thr*a*(.92f+.08f*fz);bounce(.20f);continue;}
       {const F f=(fin==SATIN?.045f:.07f)+.6f*fz,q=b?f:max(f,.4f);if(r()<q){thr=thr*(f/q);bounce(fin==SATIN?.26f:.10f);continue;}thr=thr*((1-f)/(1-q));}
       if(fin==FROST&&r()<.55f){thr=thr*(a*.96f);{V sd=norm(sunD+ball()*.1f);Hit s2;if(dot(sd,h.n)<0&&!trace(w+sd*.9f,sd,s2,true))L=L+thr*sunC*(.30f*-dot(sd,h.n));}d=norm(d*.9f+ball()*.95f);if(dot(d,h.n)>0)d=d-h.n*(2*dot(d,h.n));o=w-h.n*2e-3f;mir=false;continue;}}
      mir=false;V po=w+h.n*2e-3f;{V sd=norm(sunD+V(r()-.5f,r()-.5f,r()-.5f)*.16f);F c=dot(h.n,sd);bool out=w.y<-.36f;if(out)c=.35f+.75f*max(c,0.f);if(c>0){Hit s2;if(out||!trace(po,sd,s2,true))L=L+thr*a*sunC*c;}}
      if(!Ls.empty()){int nl=Ls.size(),k0=b?min((int)(r()*nl),nl-1):0,k1=b?k0+1:nl;for(int li=k0;li<k1;li++){const Lt&l=Ls[li];V tp=l.p+V(r()-.5f,r()-.5f,r()-.5f)*(l.r*1.6f);V dl=tp-po;F D2=dot(dl,dl),D=sqrtf(D2);dl=dl*(1/D);F c=dot(h.n,dl);if(c>0){Hit s2;s2.t=D-.02f;if(!trace(po,dl,s2,true)){V e=a*l.c*(c*(b?nl:1)/(D2+.35f)/3.1416f);if(LOOK&&b){F q=max(e.x,max(e.y,e.z));if(q>.8f)e=e*(.8f/q);}L=L+thr*e;}}}}
      thr=thr*a;F u1=r()*2-1,ph=r()*2*M_PI,sr=sqrtf(1-u1*u1);d=norm(h.n+V(sr*cosf(ph),sr*sinf(ph),u1)*.999f);o=po;if(b>1){F q2=max(thr.x,max(thr.y,thr.z));if(r()>q2)break;thr=thr*(1/q2);}}
     F mx=max(L.x,max(L.y,L.z));if(mx>6)L=L*(6/mx);sum=sum+L;}
   int i=y*N+x;F iv=al>0?1/al:0;col[i*3]=sum.x*iv;col[i*3+1]=sum.y*iv;col[i*3+2]=sum.z*iv;alp[i]=al/n;if(LOOK){alb[i*3]=sa.x*iv;alb[i*3+1]=sa.y*iv;alb[i*3+2]=sa.z*iv;}}});
 for(auto&t:th)t.join();
 if(getenv("ROOM_THINGS")){FILE*f=fopen(av[4],"wb");fwrite(&NN,4,1,f);for(auto&g:gb)fputc(g.pi<0?0:P[g.pi].tag,f);fclose(f);return 0;}   // only which thing is where
 // one book that can lean out of the shelf: seen whole, short enough to pass under the board, nothing standing where it leans, high up and far back rather than behind the cards. Lower left corner of its back, width, height; then the comic on the stool: a corner, and its three edges
 if(getenv("ROOM_BOOK")){auto at=[&](V p){V q=p-ctr;return V((dot(q,rt)/HF+1)*500,(1-dot(q,up)/HF)*500,0);};auto see=[&](V s)->const GB&{int X=clampf(s.x/1000*NN,0,NN-1),Y=clampf(s.y/1000*NN,0,NN-1);return gb[(size_t)Y*NN+X];};
  F best=0;Bk*b=0;for(auto&k:BK){if(k.h>.655f||k.o.z<1.8f)continue;int n=0,on=0,free=0,m=0;for(F u=.1f;u<1;u+=.2f)for(F v=.04f;v<1;v+=.08f){n++;int i=see(at(k.o+V(0,-k.w*u,k.h*v))).pi;on+=i==k.i||i==k.i+1;}
   for(F u=0;u<=1.01f;u+=.25f)for(F v=.1f;v<=1.16f;v+=.1f)for(F e=0;e<=1;e+=.34f){m++;V s=at(k.o+V(e*k.h*.5f*min(v,1.f),-k.w*u,k.h*v*(1-e*.14f)));const GB&g=see(s);free+=g.pi>=0&&P[g.pi].tag==3&&(ctr+rt*((s.x/500-1)*HF)+up*((1-s.y/500)*HF)-fw*40+fw*g.z).x<.80f;}
   F q=(on>=n*.93f&&free>=m*.985f?1.f:.01f*on/n*free/m)*min(k.w,.15f)*k.o.z*k.o.z*(1.6f-.2f*k.o.y);if(q>best){best=q;b=&k;}}
  V o=at(b->o),c0=at(P[comicAt].w.pt(V(-P[comicAt].h.x,-P[comicAt].h.y,P[comicAt].h.z))),c1=at(P[comicAt].w.pt(V(P[comicAt].h.x,-P[comicAt].h.y,P[comicAt].h.z))),c2=at(P[comicAt].w.pt(V(-P[comicAt].h.x,P[comicAt].h.y,P[comicAt].h.z)));
  printf("%.1f %.1f %.1f %.1f %.3f | %.1f %.1f  %.2f %.2f  %.2f %.2f | %d\n",o.x,o.y,b->w*46.4f,b->h*54.4f,best,c0.x,c0.y,c1.x-c0.x,c1.y-c0.y,c2.x-c0.x,c2.y-c0.y,int(b-&BK[0]));return 0;}
 // ink: where object, facing or depth changes
 vector<float> ink(N*N);F base=N/1600.f*S;auto line=[&](int x,int y){V w0(x*.010f/base*1.0f,y*.010f/base,1);F wob=.75f+.65f*vn(w0*2.2f);F R0=1.55f*base*wob;int ri=ceilf(R0*1.6f);const GB&c=gb[(size_t)y*NN+x];F v=0;for(int j=-ri;j<=ri;j++)for(int i=-ri;i<=ri;i++){F d=sqrtf(i*i+j*j);if(d>R0*1.6f)continue;int X=x+i,Y=y+j;if(X<0||Y<0||X>=NN||Y>=NN)continue;const GB&g=gb[(size_t)Y*NN+X];F s=0,rr=R0;if((g.id==0)!=(c.id==0)){s=1;rr=R0*1.6f;}else if(g.id&&fabsf(g.z-c.z)>.45f){s=1;rr=R0*1.15f;}else if(g.id!=c.id)s=.78f,rr=R0*.8f;else if(g.id&&dot(g.n,c.n)<.55f)s=.6f,rr=R0*.62f;v=max(v,s*clampf(rr-d+.6f,0,1));}return v;};
 row=0;th.clear();for(int k=0;k<TN;k++)th.emplace_back([&]{for(int y;(y=row++)<N;)for(int x=0;x<N;x++){if(off(x,y))continue;F s=0;for(int a=0;a<S*S;a++)s+=line(x*S+a%S,y*S+a/S);ink[y*N+x]=s/(S*S);}});for(auto&t:th)t.join();
 FILE*f=fopen(av[4],"wb");fwrite(&N,4,1,f);fwrite(col.data(),4,col.size(),f);fwrite(alp.data(),4,alp.size(),f);fwrite(ink.data(),4,ink.size(),f);
 // for the brush: which face a pixel belongs to, and which way the thing lies on the picture
 vector<int> reg(N*N);vector<float> dir(N*N);for(int y=0;y<N;y++)for(int x=0;x<N;x++){const GB&g=gb[(size_t)y*S*NN+x*S];int i=y*N+x;if(!g.id){reg[i]=0;continue;}const Prim&p=P[g.pi];V n=g.n;int face=p.t==BOX?(fabsf(n.z)>.7?1:fabsf(n.x)>fabsf(n.y)?2:3):0;reg[i]=(p.id*4+face)*2+1;V ax[3]={p.w.a*p.h.x,p.w.b*(p.t==CYL?p.h.x:p.h.y),p.w.c*p.h.z};F best=-1;for(V a:ax){a=a-n*dot(a,n);F u=dot(a,rt),v=-dot(a,up),l=u*u+v*v;if(l>best){best=l;dir[i]=atan2f(v,u);}}}
 fwrite(reg.data(),4,reg.size(),f);fwrite(dir.data(),4,dir.size(),f);if(LOOK)fwrite(alb.data(),4,alb.size(),f);fclose(f);}
