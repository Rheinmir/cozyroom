#include <cmath>
#include <vector>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <algorithm>
#include <functional>
#include <thread>
#include <atomic>
#include <string>
using namespace std; typedef float F;
struct V{F x=0,y=0,z=0; V(){} V(F a,F b,F c):x(a),y(b),z(c){} };
static inline V operator+(V a,V b){return{a.x+b.x,a.y+b.y,a.z+b.z};} static inline V operator-(V a,V b){return{a.x-b.x,a.y-b.y,a.z-b.z};}
static inline V operator*(V a,F s){return{a.x*s,a.y*s,a.z*s};} static inline V operator*(V a,V b){return{a.x*b.x,a.y*b.y,a.z*b.z};}
static inline F dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;} static inline V cross(V a,V b){return{a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
static inline F len(V a){return sqrtf(dot(a,a));} static inline V norm(V a){return a*(1/max(len(a),1e-9f));}
static inline V mix(V a,V b,F t){return a*(1-t)+b*t;} static inline F clampf(F x,F a,F b){return x<a?a:x>b?b:x;} static inline F sst(F a,F b,F x){x=clampf((x-a)/(b-a),0,1);return x*x*(3-2*x);}
static inline F fr(F x){return x-floorf(x);}
struct Rng{uint64_t s;Rng(uint64_t a){s=a*0x9E3779B97F4A7C15ull+0x1234567;for(int i=0;i<3;i++)(*this)();}F operator()(){s^=s<<13;s^=s>>7;s^=s<<17;return ((s>>32)&0xffffff)/16777216.f;}F r(F a,F b){return a+(b-a)*(*this)();}};
static inline F hsh(int x,int y,int z){uint32_t h=x*374761393u+y*668265263u+z*2147483647u*3u+z*1274126177u;h=(h^(h>>13))*1274126177u;h^=h>>16;return (h&0xffffff)/16777216.f;}
static F vn(V p){int X=floorf(p.x),Y=floorf(p.y),Z=floorf(p.z);F a=p.x-X,b=p.y-Y,c=p.z-Z;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);F r=0;for(int i=0;i<8;i++){int u=i&1,v=i>>1&1,w=i>>2;r+=hsh(X+u,Y+v,Z+w)*(u?a:1-a)*(v?b:1-b)*(w?c:1-c);}return r;}
static F fbm(V p){return vn(p)*.5f+vn(p*2.03f+V(7,3,1))*.28f+vn(p*4.1f+V(1,9,4))*.15f+vn(p*8.3f)*.07f;}
static V hex(uint32_t c){auto f=[](F v){return powf(v,2.2f);};return{f((c>>16&255)/255.f),f((c>>8&255)/255.f),f((c&255)/255.f)};}
struct Mat{V c;int tex=0;F em=0;bool nosh=false;};
struct X{V a{1,0,0},b{0,1,0},c{0,0,1},o;  // columns
  V pt(V p)const{return a*p.x+b*p.y+c*p.z+o;} V dr(V p)const{return a*p.x+b*p.y+c*p.z;}
  X operator*(const X&m)const{return{dr(m.a),dr(m.b),dr(m.c),pt(m.o)};}
  X inv()const{V r0=cross(b,c),r1=cross(c,a),r2=cross(a,b);F d=1/dot(a,r0);r0=r0*d;r1=r1*d;r2=r2*d;X i;i.a={r0.x,r1.x,r2.x};i.b={r0.y,r1.y,r2.y};i.c={r0.z,r1.z,r2.z};i.o=i.dr(o)*-1;return i;}};
enum{BOX,CYL,SPH,RBOX,TORUS,GEAR,HORN};
struct Prim{int t;X w,i;V h;F p,q;Mat m;V lo,hi;int id,tag=0;};
static int TAG=0;   // which thing of the room this is (things.mjs); 0: none
static vector<Prim> P;static vector<X> G{X()};static int curId=0;static bool oneId=false;
static void add(int t,X l,V h,Mat m,F p=0,F q=0){Prim r;r.t=t;r.w=G.back()*l;r.i=r.w.inv();r.h=h;r.p=p;r.q=q;r.m=m;r.id=oneId?curId:++curId;r.tag=TAG;r.lo={1e9,1e9,1e9};r.hi={-1e9,-1e9,-1e9};V H=h;if(t==CYL)H={max(h.x,h.y),max(h.x,h.y),h.z};if(t==TORUS)H={h.x+h.y,h.x+h.y,h.y};if(t==GEAR)H={h.x*1.2f,h.x*1.2f,h.z};if(t==HORN)H={h.x*1.05f,h.x*1.05f,h.z};
  for(int k=0;k<8;k++){V c=r.w.pt({k&1?H.x:-H.x,k&2?H.y:-H.y,k&4?H.z:-H.z});r.lo={min(r.lo.x,c.x),min(r.lo.y,c.y),min(r.lo.z,c.z)};r.hi={max(r.hi.x,c.x),max(r.hi.y,c.y),max(r.hi.z,c.z)};}r.lo=r.lo-V(1e-3,1e-3,1e-3);r.hi=r.hi+V(1e-3,1e-3,1e-3);P.push_back(r);}
static X tr(F x,F y,F z){X m;m.o={x,y,z};return m;} static X rz(F d){F a=d*M_PI/180,c=cosf(a),s=sinf(a);X m;m.a={c,s,0};m.b={-s,c,0};return m;} static X rx(F d){F a=d*M_PI/180,c=cosf(a),s=sinf(a);X m;m.b={0,c,s};m.c={0,-s,c};return m;} static X ry(F d){F a=d*M_PI/180,c=cosf(a),s=sinf(a);X m;m.a={c,0,-s};m.c={s,0,c};return m;} static X sc(F s){X m;m.a={s,0,0};m.b={0,s,0};m.c={0,0,s};return m;}
struct Grp{Grp(X m){G.push_back(G.back()*m);}~Grp(){G.pop_back();}};
struct One{One(){curId++;oneId=true;}~One(){oneId=false;}};
// helpers: bottom centre + full sizes
static void box(F x,F y,F z,F sx,F sy,F sz,Mat m,X r=X()){add(BOX,tr(x,y,z+sz/2)*r,{sx/2,sy/2,sz/2},m);}
static void rbox(F x,F y,F z,F sx,F sy,F sz,F rd,Mat m,X r=X()){add(RBOX,tr(x,y,z+sz/2)*r,{sx/2,sy/2,sz/2},m,rd);}
static void cyl(F x,F y,F z,F r,F h,Mat m,F top=-1){add(CYL,tr(x,y,z+h/2),{r,top<0?r:top,h/2},m);}
static void sph(F x,F y,F z,F a,F b,F c,Mat m,X r=X()){X s;s.a={a,0,0};s.b={0,b,0};s.c={0,0,c};add(SPH,tr(x,y,z)*r*s,{1,1,1},m);}
static X along(V p,V q){V d=norm(q-p),u=norm(cross(fabsf(d.z)<.95?V(0,0,1):V(1,0,0),d)),v=cross(d,u);X m;m.a=u;m.b=v;m.c=d;m.o=(p+q)*.5f;return m;}
static void tube(V p,V q,F r,Mat m,F r2=-1){add(CYL,along(p,q),{r,r2<0?r:r2,len(q-p)/2},m);}
static F sdf(const Prim&a,V p){switch(a.t){
 case RBOX:{V q={fabsf(p.x)-a.h.x+a.p,fabsf(p.y)-a.h.y+a.p,fabsf(p.z)-a.h.z+a.p};V m={max(q.x,0.f),max(q.y,0.f),max(q.z,0.f)};return len(m)+min(max(q.x,max(q.y,q.z)),0.f)-a.p;}
 case TORUS:{F l=sqrtf(p.x*p.x+p.y*p.y)-a.h.x;return sqrtf(l*l+p.z*p.z)-a.h.y;}
 case GEAR:{F r=sqrtf(p.x*p.x+p.y*p.y),an=atan2f(p.y,p.x);F R=a.h.x*(1+.13f*clampf(cosf(an*a.p)*3,-1,1));F d=max(r-R,a.q*a.h.x-r);F sp=fabsf(fmodf(an+10*M_PI,2*M_PI/5)-(F)M_PI/5)*r;F ring=max(r-.74f*a.h.x,.42f*a.h.x-r);F hole=max(ring,.10f*a.h.x-(( (F)M_PI/5*r)-sp));d=max(d,-hole);return max(d,fabsf(p.z)-a.h.z)*.55f;}
 case HORN:{F r=sqrtf(p.x*p.x+p.y*p.y),t=clampf((p.z+a.h.z)/(2*a.h.z),0,1);F pr=.07f+(a.h.x-.07f)*powf(t,2.6f);F pet=1+.05f*t*cosf(atan2f(p.y,p.x)*9);return max((fabsf(r-pr*pet)-.018f)*.45f,(fabsf(p.z)-a.h.z)*.6f);}
 }return 1e9;}
static bool slab(V o,V id,V lo,V hi,F tm,F&t0){F a=(lo.x-o.x)*id.x,b=(hi.x-o.x)*id.x;F n=min(a,b),f=max(a,b);a=(lo.y-o.y)*id.y;b=(hi.y-o.y)*id.y;n=max(n,min(a,b));f=min(f,max(a,b));a=(lo.z-o.z)*id.z;b=(hi.z-o.z)*id.z;n=max(n,min(a,b));f=min(f,max(a,b));t0=n;return f>=max(n,0.f)&&n<tm;}
static bool isect(const Prim&a,V O,V D,F&T,V&N,V&L){V o=a.i.pt(O),d=a.i.dr(D);F t=-1;V n;const F E=1e-4;
 if(a.t==BOX){V id={1/d.x,1/d.y,1/d.z};F t1=(-copysignf(a.h.x,d.x)-o.x)*id.x,t2=(-copysignf(a.h.y,d.y)-o.y)*id.y,t3=(-copysignf(a.h.z,d.z)-o.z)*id.z;F nn=max(t1,max(t2,t3));F f=min((copysignf(a.h.x,d.x)-o.x)*id.x,min((copysignf(a.h.y,d.y)-o.y)*id.y,(copysignf(a.h.z,d.z)-o.z)*id.z));if(nn>f||nn<E||nn>=T)return false;t=nn;n=nn==t1?V(-copysignf(1,d.x),0,0):nn==t2?V(0,-copysignf(1,d.y),0):V(0,0,-copysignf(1,d.z));}
 else if(a.t==SPH){F A=dot(d,d),B=dot(o,d),C=dot(o,o)-1,q=B*B-A*C;if(q<0)return false;q=sqrtf(q);t=(-B-q)/A;if(t<E)return false;if(t>=T)return false;n=o+d*t;}
 else if(a.t==CYL){F r0=a.h.x,r1=a.h.y,h=a.h.z,k=(r1-r0)/(2*h),m=(r0+r1)/2;F best=T;bool ok=false;F A=d.x*d.x+d.y*d.y-k*k*d.z*d.z,R=m+k*o.z,B=o.x*d.x+o.y*d.y-R*k*d.z,C=o.x*o.x+o.y*o.y-R*R,q=B*B-A*C;if(q>=0&&fabsf(A)>1e-9){q=sqrtf(q);for(F s:{(-B-q)/A,(-B+q)/A}){F z=o.z+d.z*s;if(s>E&&s<best&&fabsf(z)<=h&&m+k*z>=0){V p=o+d*s;V nn=norm({p.x,p.y,-k*(m+k*z)});if(dot(nn,d)<0){best=s;n=nn;ok=true;}}}}
  F s=(-copysignf(h,d.z)-o.z)/d.z;if(s>E&&s<best){V p=o+d*s;F R2=d.z<0?r1:r0;if(p.x*p.x+p.y*p.y<=R2*R2){best=s;n={0,0,-copysignf(1,d.z)};ok=true;}}if(!ok)return false;t=best;}
 else{V H=a.t==RBOX?a.h:a.t==TORUS?V(a.h.x+a.h.y,a.h.x+a.h.y,a.h.y):V(a.h.x*1.2f,a.h.x*1.2f,a.h.z);V id={1/d.x,1/d.y,1/d.z};F t0;if(!slab(o,id,H*-1,H,T,t0))return false;t=max(t0,E);F s=1/len(d);bool ok=false;V b=H+V(.01,.01,.01);for(int k=0;k<110;k++){V p=o+d*t;F e=fabsf(sdf(a,p));if(e<.0011f){if(t<.004f){t+=.006f*s;continue;}ok=true;break;}t+=e*s;if(t>=T||fabsf(p.x)>b.x+.05f||fabsf(p.y)>b.y+.05f||fabsf(p.z)>b.z+.05f)break;}if(!ok||t>=T)return false;V p=o+d*t;const F e=.002;F c=sdf(a,p);n=norm({sdf(a,p+V(e,0,0))-c,sdf(a,p+V(0,e,0))-c,sdf(a,p+V(0,0,e))-c});if(dot(n,d)>0)n=n*-1;}
 T=t;L=o+d*t;V w={dot(a.i.a,n),dot(a.i.b,n),dot(a.i.c,n)};N=norm(w);return true;}
struct Node{V lo,hi;int l,r,s,n;};static vector<Node> B;static vector<int> Ix;
static int build(int s,int e){int k=B.size();B.push_back({});V lo(1e9,1e9,1e9),hi(-1e9,-1e9,-1e9);for(int i=s;i<e;i++){auto&p=P[Ix[i]];lo={min(lo.x,p.lo.x),min(lo.y,p.lo.y),min(lo.z,p.lo.z)};hi={max(hi.x,p.hi.x),max(hi.y,p.hi.y),max(hi.z,p.hi.z)};}int l=-1,r=-1;if(e-s>3){V d=hi-lo;int ax=d.x>d.y?(d.x>d.z?0:2):(d.y>d.z?1:2);auto c=[&](int i){V q=P[i].lo+P[i].hi;return ax==0?q.x:ax==1?q.y:q.z;};int m=(s+e)/2;nth_element(Ix.begin()+s,Ix.begin()+m,Ix.begin()+e,[&](int a,int b){return c(a)<c(b);});l=build(s,m);r=build(m,e);}B[k]={lo,hi,l,r,s,e-s};return k;}
struct Hit{F t=1e9;V n,l;int i=-1;};
static bool trace(V o,V d,Hit&h,bool shadow){V id={1/d.x,1/d.y,1/d.z};int st[64],sp=0;st[sp++]=0;while(sp){const Node&n=B[st[--sp]];F t0;if(!slab(o,id,n.lo,n.hi,h.t,t0))continue;if(n.l<0){for(int k=n.s;k<n.s+n.n;k++){const Prim&p=P[Ix[k]];if(shadow&&p.m.nosh)continue;F q;if(!slab(o,id,p.lo,p.hi,h.t,q))continue;if(isect(p,o,d,h.t,h.n,h.l)){h.i=Ix[k];if(shadow)return true;}}}else{st[sp++]=n.l;st[sp++]=n.r;}}return h.i>=0;}
struct Lt{V p;F r;V c;};static vector<Lt> Ls;
