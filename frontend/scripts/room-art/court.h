// The palm court behind every page of the look Gouache: gold wall, black panels, a chandelier, emerald velvet, palms. x to the left, y to the viewer.
static void frond(V b,F az,F lift,F L,F s){V p=b;F e=lift;const int n=26;V d;F st=L/n;V c=mix(C.leaf,C.leaf2,R());for(int i=0;i<n;i++){d=V(cosf(az)*cosf(e),sinf(az)*cosf(e),sinf(e));V q=p+d*st;{One o;tube(p,q,.022f*s*(1-i/(F)n*.7f),m(C.leaf2));}
  if(i>2){if(R()<.12f){p=q;e-=.085f+.05f*(i/(F)n);continue;}V side=norm(cross(d,V(0,0,1)));V nu=cross(side,d);F ll=s*.72f*sinf(M_PI*(.16f+.84f*(1-(i/(F)n)*.93f)))+.12f*s;for(F k:{-1.f,1.f}){V ld=norm(side*k*.82f+d*.75f-V(0,0,1)*.32f-nu*.05f);X r=along(p,p+ld);X m2;m2.a=r.a*(.034f*s);m2.b=r.b*(.018f*s);m2.c=r.c*(ll*.5f);m2.o=p+ld*(ll*.5f);add(SPH,m2,{1,1,1},m(mix(c,R()<.3?hex(0x8fbf4a):C.leaf2,R.r(0,.5))));}}
  p=q;e-=.085f+.05f*(i/(F)n);}}
static void palm(F x,F y,F z,F s,int n){for(int i=0;i<4;i++){F a=i*1.6f+.4f;tube({x+cosf(a)*.12f*s,y+sinf(a)*.12f*s,z},{x+cosf(a)*.32f*s,y+sinf(a)*.2f*s,z+R.r(1.3,2.4)*s},.05*s,m(hex(0xa8894a)),.035*s);}
 for(int i=0;i<n;i++){F a=i*2.399f+R()*.4f;frond({x+R.r(-.15,.15)*s,y,z+R.r(.7,2.3)*s},a,R.r(.75,1.35),R.r(1.9,3.0)*s,s);}}
static void court(){
 const F W=TALL?3.1f:6.6f;
 box(0,3,-.2,30,14,.2,m(C.floor,T_FLOOR));
 // the wall: gold in the middle, black panels with gilt lines beside it
 F g=TALL?1.75f:2.6f;box(0,-3.2,0,2*g,.2,12,m(hex(0xcf9d4c),T_WALL));for(int i=0;i<7;i++){F x=-g+(i+.5f)*2*g/7;box(x,-3.09,0,2*g/7-.05f,.03,12,m(mix(hex(0xd9aa5a),hex(0xbd8436),hsh(i,3,3)),T_WALL));}
 for(F k:{-1.f,1.f}){box(k*(g+.35f),-3.05,0,.62,.3,12,m(hex(0x23201d),T_GRAIN));box(k*(g+.72f),-3.0,0,.07,.3,12,brs());box(k*(g+1.35f),-3.1,0,1.1,.2,12,m(hex(0x0f3a2c),T_GRAIN));box(k*(g+1.95f),-3.0,0,.07,.3,12,brs());box(k*(g+2.9f),-3.05,0,1.8,.2,12,m(hex(0x2a2622),T_GRAIN));box(k*(g+3.9f),-3.0,0,.07,.3,12,brs());box(k*(g+5.f),-3.1,0,2.1,.2,12,m(hex(0x0f3a2c),T_GRAIN));}
 // on the right a lit bar shelf
 if(!TALL){F bx=-(g+2.9f);box(bx,-2.9,3.6,1.7,.1,5.4,m(hex(0xf2cd85),0,.35));for(int i=0;i<5;i++){F z=3.6+i*1.1f;box(bx,-2.6,z,1.76,.6,.09,m(C.wood2));for(F x=bx-.72f;x<bx+.7f;x+=R.r(.16,.27)){F h=R.r(.35,.72),r=R.r(.05,.085);V c=R()<.3?C.cream:R()<.5?hex(0x8a4a1c):R()<.5?C.teal:hex(0x2b2620);cyl(x,-2.45,z+.09,r,h*.68f,m(c));cyl(x,-2.45,z+.09f+h*.68f,r*.45f,h*.3f,m(c));}}
  F wx=g+2.9f;box(wx,-2.93,2.6,1.7,.06,9,m(hex(0xe9f0ec),0,.75));for(int i=0;i<3;i++)box(wx-.85f+i*.85f,-2.88,2.6,.07,.08,9,m(C.cream));for(int i=0;i<6;i++)box(wx,-2.88,2.6f+i*1.5f,1.7,.08,.07,m(C.cream));for(int i=0;i<9;i++)tube({wx+.95f+i*.07f,-2.7f+.04f*(i%2),11},{wx+.95f+i*.07f,-2.7f+.04f*(i%2),2},.05,m(C.cream*(i%2?1.f:.85f)));}
 // chandelier
 {F cz=TALL?9.6f:6.75f,s=TALL?.8f:1.f;tube({0,-1,cz},{0,-1,13},.03,brs());for(int r=0;r<4;r++){F rad=(1.35f-r*.3f)*s,z=cz+.55f*s-r*.42f*s;int n=26-r*5;if(!r)add(TORUS,tr(0,-1,z),{rad,.035,0},brs());for(int i=0;i<n;i++){F a=i*2*M_PI/n;for(int k=0;k<3+(i%2);k++)sph(cosf(a)*rad*(1-k*.05f),-1+sinf(a)*rad*.8f,z-.1f-k*.17f*s,.045*s,.045*s,.075*s,m(k%2?hex(0xfff6da):hex(0xe9d9ae),0,.8));}}for(int i=0;i<12;i++){F a=i*2*M_PI/12;cyl(cosf(a)*1.15f*s,-1+sinf(a)*.9f*s,cz+.6f*s,.035,.26*s,m(C.cream));sph(cosf(a)*1.15f*s,-1+sinf(a)*.9f*s,cz+.98f*s,.05,.05,.09,m(hex(0xfff0c0),0,1.4));}sph(0,-1,cz-1.0f*s,.12,.12,.16,m(hex(0xfff6da),0,.7));}
 // the long velvet seat with its channelled back
 {F w=TALL?3.4f:6.8f;for(F x=-w;x<w;x+=.42f){F bow=TALL?0:.018f*x*x;add(CYL,tr(x,-1.75f+bow,1.75),{.235,.235,1.0},m(C.teal*(.92f+.16f*hsh(int(x*9),1,1))));sph(x,-1.75f+bow,2.75,.235,.235,.13,m(C.teal*1.15f));}
  for(F x=-w;x<w;x+=1.7f){F bow=TALL?0:.018f*x*x;rbox(x+.85f,-.85f+bow,.55,1.68,1.5,.62,.14,m(C.teal*1.06f));}box(0,-.75,0,2*w,1.5,.5,m(C.wood2));}
 // two round armchairs, a black table with coffee and white flowers
 auto chair=[&](F x,F y,F rot){Grp q(tr(x,y,0)*rz(rot));for(int i=0;i<15;i++){F a=M_PI*(1.02f+.96f*i/14);add(CYL,tr(cosf(a)*.98f,sinf(a)*.9f,.95),{.2,.2,.72f-.22f*fabsf(i-7)/7.f},m(C.teal*(.9f+.2f*(i%2))));}rbox(0,0,.35,1.7,1.5,.5,.16,m(C.teal*1.1f));cyl(0,0,.0,.82,.36,m(C.wood2));};
 auto table=[&](F x,F y){Grp q(tr(x,y,0));cyl(0,0,0,.6,.08,m(C.dark));cyl(0,0,.08,.32,.3,m(C.dark),.12);cyl(0,0,.38,.11,1.0,m(C.dark));cyl(0,0,1.38,.16,.12,m(C.dark),.5);cyl(0,0,1.5,1.12,.1,m(C.dark));add(TORUS,tr(0,0,1.56),{1.12,.03,0},brs());cyl(.05,-.2,1.6,.16,.5,m(hex(0xcfe0d8)),.21);for(int i=0;i<34;i++){F a=i*2.4f,r=sqrtf(i/34.f)*.52f;sph(.05f+cosf(a)*r,-.2f+sinf(a)*r*.7f,2.5f-r*.55f+R.r(-.05,.05),.13,.13,.12,m(i%5?hex(0xfdf8e8):hex(0xe4e8c8)));}for(int i=0;i<7;i++)sph(.05f+cosf(i*.9f)*.42f,-.2f+sinf(i*.9f)*.2f,2.13,.16,.05,.09,m(C.leaf2));
  for(F k:{-.62f,.6f}){cyl(k,.35,1.6,.26,.03,m(C.cream));cyl(k,.35,1.63,.1,.2,m(hex(0xfffaf0)),.17);cyl(k,.35,1.82,.15,.01,m(hex(0x4a2a16)));}for(int i=0;i<3;i++)sph(-.12f+i*.15f,.6,1.68,.11,.07,.07,m(hex(0xc07a30)));};
 if(TALL){table(0,2.2);chair(1.75,1.6,-25);chair(-1.75,1.6,25);palm(2.55,-.3,1.0,1.35,17);palm(-2.6,-.5,1.3,1.35,17);palm(3.0,3.4,-1.6,1.0,9);}
 else{table(-3.7,2.1);chair(-5.4,1.5,25);chair(3.9,1.7,-22);palm(5.0,-.6,1.5,1.55,22);palm(-5.15,-.7,1.6,1.5,20);palm(6.3,3.2,-1.3,1.25,11);palm(-6.5,3.3,-1.6,1.15,9);}
 cyl(TALL?2.55:5.0,-.4,0,.5,1.3,m(C.brass),.6);cyl(TALL?-2.6:-5.15,-.6,0,.5,1.4,m(C.brass),.6);
}

// two palm leaves and white flowers: they crown a card
static void crest(){for(F k:{-1.f,1.f}){F b=k>0?0:M_PI;frond({k*.3f,0,4.6},b,.62,4.6,1.25);frond({k*.3f,.3,4.5},b+.1f*k,.22,3.9,1.1);frond({k*.2f,.2,4.6},b-.1f*k,1.05,3.2,1.0);}
 for(int i=0;i<46;i++){F a=i*2.4f,r=sqrtf(i/46.f)*1.25f;sph(cosf(a)*r,1.2f+.3f*(1-r),4.75f+sinf(a)*r*.62f,.27,.2,.25,m(i%4?hex(0xfdf8e8):hex(0xe2e6c4)));}for(int i=0;i<9;i++)sph(-1.2f+i*.3f,1.6f+.05f*(i%2),4.0f+.08f*fabsf(i-4),.2,.1,.14,m(C.leaf2));}
