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
enum{W_PLAIN,W_STRIPE,W_DAMASK,W_PANEL,W_TILE,W_BRICK,W_SHOJI,W_DECO,W_GRID,W_BOARD,W_BLOCK,W_DOTS,W_LOG,W_WAVE};
enum{F_PLANK,F_HERRING,F_CHECK,F_TILE,F_TATAMI,F_GRID,F_SMOOTH,F_MARBLE};
enum{O_VILLAGE,O_CITY,O_SEA,O_SNOW,O_FOREST,O_MOUNTAIN,O_DESERT,O_SPACE,O_GRID,O_PALMS,O_HILLS,O_PLAIN,O_SAVANNA,O_BRIDGE,O_WHITE,O_GARDEN};
enum{S_BULBS,S_LANTERNS,S_NEON,S_NONE,S_FLAGS,S_GARLAND};
static int WP=0,FP=0,OUT=0,STR=0;static vector<V> blocks;static V wall2,neon,neon2,winc,s0,s1,hill1,hill2,disc;static bool stars=false,cloud=false,hasDisc=false;
static thread_local V EM;   // light a pattern gives off by itself (neon lines, lit windows)
static void setLook(V wall,V wallDark){
 WP=Ke("wallpat",{"plain","stripe","damask","panel","tile","brick","shoji","deco","grid","board","block","dots","log","wave"});FP=Ke("floorpat",{"plank","herring","check","tile","tatami","grid","smooth","marble"});
 OUT=Ke("out",{"village","city","sea","snow","forest","mountain","desert","space","grid","palms","hills","plain","savanna","bridge","white","garden"});STR=Ke("string",{"bulbs","lanterns","neon","none","flags","garland"});
 blocks=Kl("blocks");wall2=K("wall2",wallDark*.8f);neon=K("neon",hex(0x35d6ff));neon2=K("neon2",neon);winc=K("win",hex(0xffc765));s0=K("sky0",hex(0xfdeccb));s1=K("sky1",hex(0x7cc3dc));hill1=K("hill1",hex(0x9cc4b4));hill2=K("hill2",hex(0x7fae72));disc=K("disc",hex(0xfff3cf));hasDisc=KV.count("disc");stars=KV.count("stars");cloud=KV.count("cloud");(void)wall;}
static F edge(F x,F w){x=fr(x);return min(x,1-x)<w?1.f:0.f;}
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
 }return c;}
static V floorPattern(V c1,V c2,V w){switch(FP){
 case F_CHECK:{F k=1.0f;int a=floorf(w.x/k),b=floorf(w.y/k);F e=max(edge(w.x/k,.012f),edge(w.y/k,.012f));V c=(a+b)&1?c1:c2;c=c*(.90f+.18f*fbm(w*2.2f));return e>0?c*.6f:c;}
 case F_TILE:{F k=.92f,x=fr(w.x/k)-.5f,y=fr(w.y/k)-.5f;F r=len({x,y,0}),an=atan2f(y,x);V c=c1;if(max(fabsf(x),fabsf(y))>.485f)return c2*.55f;if(r<.12f||fabsf(r-(.34f+.08f*cosf(an*4)))<.04f)c=c2;F r2=len({fabsf(x)-.5f,fabsf(y)-.5f,0});if(r2<.24f)c=r2<.12f?c1*.8f:c2;return c*(.92f+.14f*fbm(w*3.f));}
 case F_TATAMI:{int a=floorf(w.x/1.66f);F y=w.y+(a&1)*1.66f;F x=fr(w.x/1.66f)*1.66f,v=fr(y/3.32f)*3.32f;if(min(x,1.66f-x)<.06f)return c2;if(min(v,3.32f-v)<.02f)return c2*.7f;return c1*(.90f+.16f*vn({w.x*2,w.y*36,3}));}
 case F_GRID:{F k=1.0f,x=fr(w.x/k),y=fr(w.y/k),d=min(min(x,1-x),min(y,1-y))*k;if(d<.02f){EM=neon2*1.5f;return neon2*.6f;}return c1+neon2*(.05f*expf(-d*9));}
 case F_SMOOTH:return c1*(.94f+.10f*fbm(w*1.1f));
 case F_MARBLE:{F k=1.66f;F v=fabsf(fbm(w*1.3f+V(2,7,1))-.5f);int a=floorf(w.x/k),b=floorf(w.y/k);V c=mix(c1,c2,(a+b)&1?.85f:0);c=mix(c2*.9f,c,sst(0,.05f,v));return max(edge(w.x/k,.008f),edge(w.y/k,.008f))>0?c*.62f:c;}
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
