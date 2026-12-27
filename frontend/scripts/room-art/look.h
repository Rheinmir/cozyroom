// The room of one look: a text file of "name value" lines (rooms.mjs writes it) with its colours, the hour, the pattern of wall and floor, the little lamps and what is outside.
// Without a file nothing here changes: room-day and room-night stay as they are.
#include <map>
#include <sstream>
#include <fstream>
static map<string,string> KV;static bool LOOK=false;
static V hexs(const string&s){return hex(strtoul(s.c_str(),nullptr,16));}
static V K(const char*n,V d){auto i=KV.find(n);return i==KV.end()?d:hexs(i->second);}
static F Kf(const char*n,F d){auto i=KV.find(n);return i==KV.end()?d:atof(i->second.c_str());}
static vector<V> Kl(const char*n){vector<V> r;auto i=KV.find(n);if(i==KV.end())return r;stringstream s(i->second);string q;while(s>>q)r.push_back(hexs(q));return r;}
static int Ke(const char*n,vector<const char*> names){auto i=KV.find(n);if(i!=KV.end())for(size_t k=0;k<names.size();k++)if(i->second==names[k])return k;return 0;}
static void readLook(const char*path){ifstream f(path);string l;while(getline(f,l)){auto p=l.find(' ');if(p!=string::npos)KV[l.substr(0,p)]=l.substr(p+1);}LOOK=true;}
enum{W_PLAIN,W_STRIPE,W_DAMASK,W_PANEL,W_TILE,W_BRICK,W_SHOJI,W_DECO,W_GRID,W_BOARD,W_BLOCK,W_DOTS,W_LOG,W_WAVE,W_NOUVEAU,W_CONFETTI,W_SWIRL,W_CONCRETE,W_PLATES,W_SCRAWL,W_SLICE,W_CUBES,W_SHAPES,W_ATOMIC,W_SCALES,W_LAYERS,W_TIGER,W_BLEND,W_SWATCH};
enum{F_PLANK,F_HERRING,F_CHECK,F_TILE,F_TATAMI,F_GRID,F_SMOOTH,F_MARBLE,F_TERRAZZO,F_CUBES};
enum{O_VILLAGE,O_CITY,O_SEA,O_SNOW,O_FOREST,O_MOUNTAIN,O_DESERT,O_SPACE,O_GRID,O_PALMS,O_HILLS,O_PLAIN,O_SAVANNA,O_BRIDGE,O_WHITE,O_GARDEN};
enum{S_BULBS,S_LANTERNS,S_NEON,S_NONE,S_FLAGS,S_GARLAND};
static int WP=0,FP=0,OUT=0,STR=0;static vector<V> blocks;static V wall2,neon,neon2,winc,s0,s1,hill1,hill2,disc;static bool stars=false,cloud=false,hasDisc=false;
static thread_local V EM;   // light a pattern gives off by itself (neon lines, lit windows)
static void setLook(V wall,V wallDark){
 WP=Ke("wallpat",{"plain","stripe","damask","panel","tile","brick","shoji","deco","grid","board","block","dots","log","wave","nouveau","confetti","swirl","concrete","plates","scrawl","slice","cubes","shapes","atomic","scales","layers","tiger","blend","swatch"});FP=Ke("floorpat",{"plank","herring","check","tile","tatami","grid","smooth","marble","terrazzo","cubes"});
 OUT=Ke("out",{"village","city","sea","snow","forest","mountain","desert","space","grid","palms","hills","plain","savanna","bridge","white","garden"});STR=Ke("string",{"bulbs","lanterns","neon","none","flags","garland"});
 blocks=Kl("blocks");wall2=K("wall2",wallDark*.8f);neon=K("neon",hex(0x35d6ff));neon2=K("neon2",neon);winc=K("win",hex(0xffc765));s0=K("sky0",hex(0xfdeccb));s1=K("sky1",hex(0x7cc3dc));hill1=K("hill1",hex(0x9cc4b4));hill2=K("hill2",hex(0x7fae72));disc=K("disc",hex(0xfff3cf));hasDisc=KV.count("disc");stars=KV.count("stars");cloud=KV.count("cloud");(void)wall;}
static F edge(F x,F w){x=fr(x);return min(x,1-x)<w?1.f:0.f;}
static V one(int i,V d){auto&l=blocks;return l.empty()?d:l[((i%(int)l.size())+(int)l.size())%l.size()];}
// a wall or a floor of cubes: which of the three sides of a cube lies here (0 top, 1 left, 2 right), and which cube
static int cubeAt(F x,F y,F k,int&id){F W=k*1.7320508f,H=k*3,bd=9e9f,dx=0,dy=0;for(int o=0;o<2;o++){F cx=(roundf(x/W-o*.5f)+o*.5f)*W,cy=(roundf(y/H-o*.5f)+o*.5f)*H,d=len({x-cx,y-cy,0});if(d<bd){bd=d;dx=x-cx;dy=y-cy;id=(int)roundf(cx/W*2)*7+(int)roundf(cy/H*2)*3;}}
 F an=atan2f(dy,dx)*57.29578f;return an>30&&an<150?0:(an>=150||an<-90)?1:2;}
// q runs along the wall, z up; both in metres
static V wallPattern(V c,F q,F z){F U=z-1.34f;switch(WP){
 case W_STRIPE:return fr(q/.56f)<.5f?wall2:c;
 case W_DAMASK:{F k=.62f,X=q/k,Z=U/(k*1.35f);int r=floorf(Z);X+=(r&1)*.5f;F x=(fr(X)-.5f)*2,y=(fr(Z)-.5f)*2;F a=fabsf(x);F leaf=(a*a)/(.16f*(1-y*y)+.004f)+y*y*.9f;bool in=(leaf<.9f&&!(a<.06f))||(fabsf(len({a-.42f,y+.25f,0})-.16f)<.055f)||(fabsf(len({a-.30f,y-.42f,0})-.12f)<.05f);return in?wall2:c;}
 case W_PANEL:{F k=1.42f,x=fr((q+.35f)/k)*k,H=3.6f;F m=min(min(x,k-x),min(U,H-U));if(m>.10f&&m<.15f)return wall2;if(m>.20f&&m<.225f)return wall2;return m>.225f?c*1.04f:c;}
 case W_TILE:{F k=.46f,x=fr(q/k)-.5f,y=fr(U/k)-.5f;if(max(fabsf(x),fabsf(y))>.475f)return c*.62f;F r=len({x,y,0}),an=atan2f(y,x);if(r<.10f||fabsf(r-(.30f+.09f*cosf(an*4)))<.035f)return wall2;F r2=len({fabsf(x)-.5f,fabsf(y)-.5f,0});return r2<.16f&&r2>.09f?wall2:c;}
 case W_BRICK:{int r=floorf(U/.2f);F f=fr(q/.52f+r*.5f);int id=floorf(q/.52f+r*.5f);if(f<.035f||fr(U/.2f)<.10f)return wall2;return c*(.80f+.36f*hsh(id,r,4));}
 case W_SHOJI:{F k=.62f;if(edge(q/k,.045f)||edge(U/(k*1.25f),.035f))return wall2;return c*1.03f;}
 case W_DECO:{F k=.74f;for(int j=0;j<2;j++){int r=floorf(U/(k*.5f))-j;F x=fr(q/k+(r&1)*.5f)-.5f,y=(U-r*k*.5f)/k;F d=len({x,y,0});if(d<.5f)return fabsf(d-.47f)<.03f||fabsf(d-.33f)<.018f||(d<.33f&&fabsf(sinf(atan2f(y,x)*5))*d<.018f)?wall2:c;}return c;}
 case W_GRID:{F k=.80f,x=fr(q/k),y=fr(U/k);F d=min(min(x,1-x),min(y,1-y))*k;if(d<.016f){EM=neon*1.5f;return neon*.6f;}return c+neon*(.030f*expf(-d*12));}
 case W_BOARD:{F f=fr(q/.5f);int id=floorf(q/.5f);c=c*(.88f+.22f*hsh(id,1,5))*(.86f+.24f*vn({q*10,z*1.1f,6}));return f<.04f?c*.5f:c;}
 case W_LOG:{F f=fr(U/.42f);c=c*(.55f+.55f*sinf(f*M_PI))*(.84f+.28f*vn({q*1.2f,z*11,6}));return f<.07f?c*.45f:c;}
 case W_BLOCK:{F k=1.9f;int a=floorf(q/k),b=floorf(U/1.35f);F x=fr(q/k)*k,y=fr(U/1.35f)*1.35f;if(min(min(x,k-x),min(y,1.35f-y))<.045f)return wall2;F h=hsh(a,b,11);auto&l=blocks;return !l.empty()&&h<.62f?l[(int)(h/.62f*l.size())%l.size()]:c;}
 case W_DOTS:{F k=.42f;int r=floorf(U/k);F x=fr(q/k+(r&1)*.5f)-.5f,y=fr(U/k)-.5f;return len({x,y,0})<.17f?wall2:c;}
 case W_WAVE:{F t=U+q*.35f+.42f*sinf(q*.8f);auto&l=blocks;if(t>1.0f&&t<2.5f&&!l.empty())return l[min((int)((t-1.0f)/1.5f*l.size()),(int)l.size()-1)];return c;}
 case W_NOUVEAU:{F k=1.05f;int id=floorf(q/k+.17f*sinf(U*2.3f));F x=fr(q/k+.17f*sinf(U*2.3f))-.5f;if(fabsf(x)<.020f)return wall2;int r=floorf(U/.95f+(id&1)*.5f);F z=fr(U/.95f+(id&1)*.5f)-.5f,m=(r&1)?1:-1;
  F fx=x-.235f*m,fz=z-.12f,R=len({fx*1.05f,fz*.95f,0}),an=atan2f(fz,fx);F pet=.155f*(.52f+.48f*fabsf(cosf(an*2.5f+.3f)));if(R<.035f)return one(1,wall2);if(R<pet)return R>pet-.022f?wall2:one(0,wall2);
  F lx=x+.17f*m,lz=z+.22f,t=lx*.75f*m+lz*.66f,n=lx*.66f*m-lz*.75f;if(fabsf(t)<.17f&&fabsf(n)<.062f*(1-t*t/.029f))return fabsf(n)<.007f?c:one(2,wall2);F sx=x-.11f*m;return fabsf(z-.10f-sx*m*.5f+.12f*sinf(sx*9))<.018f&&x*m>0&&x*m<.17f?wall2:c;}
 case W_CONFETTI:{F k=.62f;int a=floorf(q/k),b=floorf(U/k);F x=fr(q/k)-.5f,y=fr(U/k)-.5f;F h=hsh(a,b,21),t=hsh(a,b,22)*6.28f;F X=x*cosf(t)-y*sinf(t),Y=x*sinf(t)+y*cosf(t);V col=one((int)(hsh(a,b,23)*9),wall2);int w=h*6;
  if(w==0)return fabsf(Y-.10f*sinf(X*16))<.045f&&fabsf(X)<.36f?col:c;if(w==1)return Y>-.17f&&Y<.24f-1.75f*fabsf(X)?col:c;if(w==2)return fabsf(len({X,Y,0})-.17f)<.05f?col:c;if(w==3)return (fabsf(X)<.045f||fabsf(Y)<.045f)&&max(fabsf(X),fabsf(Y))<.21f?col:c;if(w==4)return fabsf(Y-(fabsf(fr(X*3.2f)-.5f)*.34f-.08f))<.038f&&fabsf(X)<.40f?col:c;return fabsf(X)<.3f&&fabsf(Y)<.045f?col:c;}
 case W_SWIRL:{F x=q-2.1f,y=U-1.3f,r=len({x,y,0}),a=atan2f(y,x);r/=1+.15f*sinf(5*a+r*.5f)+.05f*sinf(9*a-r);return one((int)floorf(r/.27f),c);}
 case W_CONCRETE:{F b=fr(U/.44f);F x=fr(q/1.7f)*1.7f,y=fr(U/1.32f)*1.32f;c=c*(.80f+.34f*fbm({q*1.4f,U*.9f,3}))*(.96f+.07f*vn({q*30,U*30,2}));if(b<.03f)return c*.74f;if(min(x,1.7f-x)<.014f||min(y,1.32f-y)<.014f)return c*.5f;F hx=min(fabsf(x-.32f),fabsf(x-1.38f)),hy=min(fabsf(y-.28f),fabsf(y-1.04f));return len({hx,hy,0})<.042f?c*.38f:c;}
 case W_PLATES:{F k=1.25f,h=.98f;int r=floorf(U/h);F s=q/k+(r&1)*.5f;int id=floorf(s);F x=fr(s)*k,y=fr(U/h)*h;F e=min(min(x,k-x),min(y,h-y));c=c*(.78f+.36f*hsh(id,r,8))*(.90f+.18f*vn({q*2,U*26,4}));if(e<.018f)return c*.32f;F rx=fabsf(fr(x/.156f)-.5f)*.156f,ry=fabsf(fr(y/.163f)-.5f)*.163f;F ex=min(x,k-x),ey=min(y,h-y);F d=ey<ex?len({rx,ey-.075f,0}):len({ex-.075f,ry,0});return d<.026f?wall2:d<.036f?c*.45f:c;}
 case W_SCRAWL:{F n=fbm({q*.9f,U*.8f,7}),m=fbm({q*3.3f,U*3.1f,2});c=c*(.72f+.5f*m);if(n+.12f*m>.63f)c=wall2*(.78f+.36f*m);else if(n+.12f*m>.61f)c=c*.45f;F d=vn({q*7.5f,2,9});if(d>.80f&&U<2.6f-2.2f*hsh((int)(q*7.5f),3,3)&&U>.2f)c=c*.52f;for(int i=0;i<4;i++){F y=U-.6f-i*.72f-(q-2)*(.35f-.22f*i);if(fabsf(y+.05f*sinf(q*7+i))<.011f&&fr(q*.31f+i*.37f)<.5f)c=mix(c,one(i,wall2),.8f);}return c;}
 case W_SLICE:{int r=floorf(U/.105f);F sh=hsh(r,3,5)>.72f?(hsh(r,4,5)-.5f)*1.6f:0;F s=q+sh;int id=floorf(s/.55f);F h=hsh(id,r,31);if(h>.86f){V col=one((int)(hsh(id,r,32)*7),neon);EM=col*.8f;return col;}F x=fr(s/1.6f);if(fabsf(x-.5f)<.012f||fr(U/.105f)<.10f)return c*.62f;return c*(.85f+.3f*hsh(r,1,6));}
 case W_CUBES:{int id=0,f=cubeAt(q,U,.33f,id);V b=one((int)(hsh(id,2,41)*blocks.size()),c);if(hsh(id,3,42)<.46f)b=c;return f==0?mix(b,hex(0xffffff),.30f):f==1?b*.92f:b*.66f;}
 case W_SHAPES:{F k=.86f;int a=floorf(q/k),b=floorf(U/k);F x=fr(q/k),y=fr(U/k),h=hsh(a,b,51);if(h>.80f)return c;if(hsh(a,b,53)<.5f)x=1-x;if(hsh(a,b,54)<.5f)y=1-y;V p=one((int)(hsh(a,b,52)*blocks.size()),wall2),s=one((int)(hsh(a,b,55)*blocks.size())+1,c);if(h<.24f)return len({x,y,0})<1?p:c;if(h<.40f)return len({x-.5f,y-.5f,0})<.5f?p:s;if(h<.54f)return x+y<1?p:c;if(h<.66f)return fr(x*3)<.5f?p:c;F r=len({x,y,0});return r<1&&r>.62f?p:r<.32f?s:c;}
 case W_ATOMIC:{F k=1.12f;int r=floorf(U/k);F s=q/k+(r&1)*.5f;int a=floorf(s);F x=(fr(s)-.5f)*k,y=(fr(U/k)-.5f)*k;V p=one((int)(hsh(a,r,61)*blocks.size()),wall2);if(hsh(a,r,62)<.62f){F d=len({x,y,0}),an=atan2f(y,x);if(d<.055f)return wall2;for(int i=0;i<12;i++){F t=i*.5235988f,L=i%3==0?.43f:.27f;F u=x*cosf(t)+y*sinf(t),v=-x*sinf(t)+y*cosf(t);if(u>0&&u<L&&fabsf(v)<.026f*(1-u/L)+.004f)return p;if(len({u-L,v,0})<.026f)return wall2;}(void)an;return c;}
  F X=x*.8f+y*.6f,Y=-x*.6f+y*.8f;F e=Y+.9f*X*X-.09f;return fabsf(e)<.075f*(1-X*X/.13f)?p:c;}
 case W_SCALES:{F k=.62f;for(int j=0;j<2;j++){int r=floorf(U/(k*.36f))-j;F x=fr(q/k+(r&1)*.5f)-.5f,y=(U-r*k*.36f)/k;F d=len({x,y,0});if(d<.5f)return d>.455f||(d<.37f&&d>.315f)||(d<.23f&&d>.18f)||d<.075f?wall2:c;}return c;}
 case W_TIGER:{F k=.40f;for(int j=-1;j<2;j++){int r=floorf(U/k)+j;F w=1.25f,s=q/w+hsh(r,1,71);int a=floorf(s);F x=(fr(s)-.5f)*2,L=.62f+.34f*hsh(a,r,72);F y=U-(r+.5f)*k-.055f*sinf(q*2.6f+r*1.7f)-.05f*(hsh(a,r,73)-.5f);F t=x/L;if(fabsf(t)<1&&fabsf(y)<.105f*(1-t)*sqrtf(1+t)*.78f)return wall2;}return c;}
 // the whole wall is one soft blend, blocks from the skirting to the ceiling
 case W_BLEND:{auto&l=blocks;int n=l.size();if(n<2)return c;F t=clampf((U+.30f*sinf(q*.62f+.7f))/3.9f,0,.9999f)*(n-1);int i=t;return mix(l[i],l[i+1],sst(0,1,t-i));}
 // the wall is one plate of a colour dictionary: its colours in even bands, blocks from the ceiling down
 case W_SWATCH:{auto&l=blocks;int n=l.size();if(!n)return c;return l[n-1-min(n-1,max(0,(int)(U/3.9f*n)))];}
 case W_LAYERS:{auto&l=blocks;int n=l.size();for(int i=0;i<n;i++){F h=.42f+i*.50f+.17f*sinf(q*(1.5f-.11f*i)+i*1.9f)+.07f*sinf(q*3.6f+i);if(U<h)return l[i];if(U<h+.085f)return (i+1<n?l[i+1]:c)*(.62f+.38f*sst(0,.085f,U-h));}return c;}
 }return c;}
static V floorPattern(V c1,V c2,V w){switch(FP){
 case F_CHECK:{F k=1.0f;int a=floorf(w.x/k),b=floorf(w.y/k);F e=max(edge(w.x/k,.012f),edge(w.y/k,.012f));V c=(a+b)&1?c1:c2;c=c*(.90f+.18f*fbm(w*2.2f));return e>0?c*.6f:c;}
 case F_TILE:{F k=.92f,x=fr(w.x/k)-.5f,y=fr(w.y/k)-.5f;F r=len({x,y,0}),an=atan2f(y,x);V c=c1;if(max(fabsf(x),fabsf(y))>.485f)return c2*.55f;if(r<.12f||fabsf(r-(.34f+.08f*cosf(an*4)))<.04f)c=c2;F r2=len({fabsf(x)-.5f,fabsf(y)-.5f,0});if(r2<.24f)c=r2<.12f?c1*.8f:c2;return c*(.92f+.14f*fbm(w*3.f));}
 case F_TATAMI:{int a=floorf(w.x/1.66f);F y=w.y+(a&1)*1.66f;F x=fr(w.x/1.66f)*1.66f,v=fr(y/3.32f)*3.32f;if(min(x,1.66f-x)<.06f)return c2;if(min(v,3.32f-v)<.02f)return c2*.7f;return c1*(.90f+.16f*vn({w.x*2,w.y*36,3}));}
 case F_GRID:{F k=1.0f,x=fr(w.x/k),y=fr(w.y/k),d=min(min(x,1-x),min(y,1-y))*k;if(d<.02f){EM=neon2*1.5f;return neon2*.6f;}return c1+neon2*(.05f*expf(-d*9));}
 case F_SMOOTH:return c1*(.94f+.10f*fbm(w*1.1f));
 case F_MARBLE:{F k=1.66f;F v=fabsf(fbm(w*1.3f+V(2,7,1))-.5f);int a=floorf(w.x/k),b=floorf(w.y/k);V c=mix(c1,c2,(a+b)&1?.85f:0);c=mix(c2*.9f,c,sst(0,.05f,v));return max(edge(w.x/k,.008f),edge(w.y/k,.008f))>0?c*.62f:c;}
 case F_TERRAZZO:{V o=c1*(.95f+.08f*fbm(w*2.f));for(int L=0;L<2;L++){F k=L?.21f:.40f;int a=floorf(w.x/k+L*.3f),b=floorf(w.y/k);F x=fr(w.x/k+L*.3f)-.5f-(hsh(a,b,71+L)-.5f)*.4f,y=fr(w.y/k)-.5f-(hsh(a,b,73+L)-.5f)*.4f,t=hsh(a,b,75+L)*3.1f;F X=x*cosf(t)+y*sinf(t),Y=-x*sinf(t)+y*cosf(t);if(hsh(a,b,77+L)<.72f&&fabsf(X)*.8f+fabsf(Y)*1.3f<.17f+.09f*hsh(a,b,79+L))return one((int)(hsh(a,b,81+L)*9),c2);}return o;}
 case F_CUBES:{int id=0,f=cubeAt(w.x,w.y,.46f,id);return f==0?mix(c1,hex(0xffffff),.22f):f==1?c1*.88f:c2;}
 }return c1;}
static F ridge(F u,F s,F k){return .55f*fabsf(sinf(u*s+k))+.3f*fabsf(sinf(u*s*2.3f+k*2))+.15f*fabsf(sinf(u*s*5.1f+k));}
static V skyPicture(V w){F u=(w.x+2)/6.2f,z=(w.z-.1f)/1.7f,X=u*6.2f;V c=mix(s0,s1,sst(.2f,.98f,z));
 F D=len({X-3.6f,(z-.66f)*1.7f,0});if(OUT==O_SPACE){F p=len({X-2.7f,(z-.62f)*1.7f,0});if(hsh(floorf(w.x*18),floorf(w.z*18),5)>.965f&&len({fr(w.x*18)-.5f,fr(w.z*18)-.5f,0})<.3f)c=hex(0xffffff);F ry=(z-.62f)*1.7f+(X-2.7f)*.25f;F rg=len({(X-2.7f)/2.4f,ry/.35f,0});if(p<.46f)c=disc*(.55f+.6f*sst(-.4f,.4f,(X-2.7f)*-.7f+(z-.62f)))*(.85f+.3f*fbm(V(X*2,z*9,1)));if(rg<.36f&&rg>.25f&&(p>.46f||ry<0))c=mix(disc,hex(0xffffff),.35f);return c;}
 if(stars&&z>.3f&&hsh(floorf(w.x*16),floorf(w.z*16),5)>.975f&&len({fr(w.x*16)-.5f,fr(w.z*16)-.5f,0})<.3f)c=hex(0xffffff);
 if(hasDisc&&D<(OUT==O_GRID?.42f:.24f)&&!(OUT==O_GRID&&z<.66f&&fr(z*17)<.35f))c=disc*1.3f;
 if(cloud){F cl=fbm(V(u*8,z*5,3));if(cl>.54f&&z>.45f)c=mix(c,hex(0xffffff),sst(.54f,.64f,cl)*.85f);}
 switch(OUT){
 case O_PLAIN:return c;
 case O_CITY:case O_PALMS:{for(int l=0;l<2;l++){F k=l?9:13;int i=floorf(u*k+l*.4f);F h=(l?.26f:.42f)+.36f*hsh(i,l,3);if(z<h){c=l?hill2:hill1;F a=fr(u*k+l*.4f)*5,b=z*26;if(fr(a)>.3f&&fr(b)>.42f&&hsh(i*7+(int)a,(int)b,l)>.52f)c=winc;}}return c;}
 case O_SEA:case O_BRIDGE:case O_WHITE:{if(z<.30f){c=mix(hill1,s0,.25f+.5f*fr(vn(V(w.x*3,z*60,1))));if(hasDisc&&fabsf(X-3.6f)<.22f+.1f*vn(V(z*90,1,1)))c=mix(c,disc,.7f);}else if(z<.30f+.16f*max(0.f,sinf(u*7+4)))c=mix(hill1,s0,.45f);return c;}
 case O_MOUNTAIN:{for(int l=0;l<3;l++){F h=(.78f-.2f*l)*(.45f+.75f*ridge(u,3.1f+l*1.7f,l*2.1f+.6f));if(z<h)c=mix(mix(s0,hill1,.45f+.27f*l),s0,.55f*sst(h-.28f,h-.6f,z));}return c;}
 case O_GRID:{if(z<.30f){c=hill1;if(fabsf(z-.285f)<.02f)c=neon2*1.4f;}return c;}
 default:{F h=.30f+.10f*sinf(u*9)+.04f*sinf(u*23),h2=.18f+.07f*sinf(u*13+2);if(z<h)c=hill1;if(z<h2)c=hill2;return c;}}}
static V groundPattern(V c,V w){switch(OUT){
 case O_SEA:case O_BRIDGE:case O_WHITE:{F a=vn(V(w.x*2.2f+sinf(w.y*5),w.y*9,1));return a>.66f?mix(c,hex(0xffffff),.55f):c*(.85f+.3f*a);}
 case O_GRID:case O_SPACE:{F k=.36f,x=fr(w.x/k),y=fr(w.y/k),d=min(min(x,1-x),min(y,1-y))*k;if(OUT==O_GRID&&d<.016f){EM=neon2*1.4f;return neon2;}if(OUT==O_SPACE){F r=len({fr(w.x*.9f)-.5f,fr(w.y*.9f)-.5f,0});return c*(r<.26f?.62f:r<.33f?1.25f:.95f);}return c;}
 case O_CITY:case O_PLAIN:return c;}
 return c*(.7f+.55f*fbm(w*3.f));}
