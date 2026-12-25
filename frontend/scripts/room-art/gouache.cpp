#include "rt.h"
#include <unordered_map>
// Paints what room.cpp saw with a flat brush: strokes along each thing, a few flat tones, and the white of the paper left between two shapes.
// gouache <raw> <rgba out> <1: cut out along the outline | 0: full sheet>
int main(int ac,char**av){FILE*f=fopen(av[1],"rb");int N;size_t g=fread(&N,4,1,f);vector<float> c(N*N*3),a(N*N),k(N*N),dir(N*N);vector<int> reg(N*N);g+=fread(c.data(),4,c.size(),f)+fread(a.data(),4,a.size(),f)+fread(k.data(),4,k.size(),f)+fread(reg.data(),4,reg.size(),f)+fread(dir.data(),4,dir.size(),f);fclose(f);bool cut=atoi(av[3]);const F U=ac>4?atof(av[4]):N/1600.f;
 auto at=[&](int x,int y){return y*N+x;};const V paper(.952,.935,.885);
 // tones, in the eye's scale
 vector<V> C(N*N);for(int i=0;i<N*N;i++){auto t=[](F v){v*=.70f;v=v<.5f?v:.5f+.5f*(1-expf(-(v-.5f)/.5f));return powf(clampf(v,0,1),1/2.2f);};C[i]={t(c[i*3]),t(c[i*3+1]),t(c[i*3+2])};F l=C[i].x*.3f+C[i].y*.59f+C[i].z*.11f;C[i]=mix(V(l,l,l),C[i],.94f);C[i]={clampf(C[i].x,0,1),clampf(C[i].y,0,1),clampf(C[i].z,0,1)};}
 // distance to the edge of the own shape (two sweeps)
 vector<float> d(N*N,1e6f);for(int y=0;y<N;y++)for(int x=0;x<N;x++){int i=at(x,y);if(!reg[i]){d[i]=0;continue;}for(auto q:{pair<int,int>{1,0},{0,1}}){int X=x+q.first,Y=y+q.second;if(X>=N||Y>=N)continue;int j=at(X,Y);if(reg[j]!=reg[i]){d[i]=.5f;if(reg[j])d[j]=.5f;}}}
 for(int pass=0;pass<2;pass++)for(int yy=0;yy<N;yy++)for(int xx=0;xx<N;xx++){int x=pass?N-1-xx:xx,y=pass?N-1-yy:yy,s=pass?1:-1,i=at(x,y);if(!reg[i])continue;auto lo=[&](int X,int Y,F w){if(X<0||Y<0||X>=N||Y>=N)return;int j=at(X,Y);if(reg[j]==reg[i])d[i]=min(d[i],d[j]+w);};lo(x+s,y,1);lo(x,y+s,1);lo(x+s,y+s,1.414f);lo(x-s,y+s,1.414f);}
 vector<float> big(1<<16,0);auto hb=[&](int r){return (uint32_t)(r*2654435761u)>>16;};for(int i=0;i<N*N;i++)if(reg[i])big[hb(reg[i])]=max(big[hb(reg[i])],min(d[i],400.f));
 auto gap=[&](int x,int y){int i=at(x,y);F s=clampf((big[hb(reg[i])]/U-3.0f)/12,0,1);F n=vn(V(x*.021f/U,y*.021f/U,3)),m=vn(V(x*.16f/U,y*.16f/U,7));return U*s*(sst(.50,.64,n)*sst(.30,.52,m)*(1.6f+3.0f*m)+.2f);};
 vector<unsigned char> ok(N*N);for(int y=0;y<N;y++)for(int x=0;x<N;x++){int i=at(x,y);ok[i]=reg[i]&&d[i]>gap(x,y);}
 vector<V> o(N*N,paper);
 for(int y=0;y<N;y++)for(int x=0;x<N;x++){int i=at(x,y);if(ok[i]){F n=fbm(V(x*.05f/U,y*.05f/U,2));o[i]=C[i]*(.93f+.12f*n);}}
 Rng r(5);const F LL[]={120,74,42,22,12},WW[]={27,17,10,6,3.6};
 for(int p=0;p<5;p++){F L=LL[p]*U,W=WW[p]*U;int n=(p<3?1.5f:2.2f)*N*N/(L*W);for(int s=0;s<n;s++){int x=r()*N,y=r()*N,i=at(min(x,N-1),min(y,N-1));if(!ok[i])continue;F th=big[hb(reg[i])];if(th<W*.42f)continue;int R0=reg[i];V src=C[i];
   if(p>1){V e=o[i]-src;if(dot(e,e)<(p==2?.0035f:.0055f)&&r()>.10f)continue;}
   F an=dir[i]+(r()-.5f)*(p<2?.34f:.22f)+(r()<.10f?1.35f:0.f),ca=cosf(an),sa=sinf(an),l=L*(.6f+.7f*r()),w=W*(.7f+.6f*r());
   // one tone for the whole stroke: the light of its middle, a little off
   V col=src;int cn=1;for(F t:{-.25f,.25f}){int X=x+ca*l*t,Y=y+sa*l*t;if(X>=0&&Y>=0&&X<N&&Y<N&&reg[at(X,Y)]==R0){V q=C[at(X,Y)];V e=q-src;if(dot(e,e)<.02f){col=col+q;cn++;}}}col=col*(1.f/cn);F j=(r()-.5f)*(p<3?.24f:.16f);if(r()<.07f)j+=r()<.5f?-.16f:.15f;F lum=col.x*.3f+col.y*.59f+col.z*.11f;col=col*(1+j)+V(.012f,.004f,-.012f)*((r()-.5f)*2.2f);if(lum<.22f)col=col+V(.05,.047,.045)*max(0.f,j*7);
   F seed=r()*999;int e=ceilf(l*.6f+w);for(int Y=max(0,y-e);Y<=min(N-1,y+e);Y++)for(int X=max(0,x-e);X<=min(N-1,x+e);X++){F u=(X-x)*ca+(Y-y)*sa,v=-(X-x)*sa+(Y-y)*ca;if(fabsf(v)>w*.55f||fabsf(u)>l*.62f)continue;int q=at(X,Y);if(!ok[q]||reg[q]!=R0)continue;F br=vn(V(v*.85f/U+seed,u*.018f/U,seed)),end=l*.5f*(.80f+.36f*br);if(fabsf(u)>end)continue;V df=C[q]-src;if(dot(df,df)>(p<2?.018f:.028f))continue;
     F dry=sst(.70,.86,br)*sst(.05f,.5f,u/l+.2f);F al=.93f-.75f*dry;al*=clampf((w*.55f-fabsf(v))/(1.1f*U),0,1);o[q]=mix(o[q],col,al);}}}
 // one direction a shape for the flecks, or round things would crackle
 unordered_map<int,V> md;for(int i=0;i<N*N;i+=3)if(reg[i]){V&m=md[reg[i]];m=m+V(cosf(2*dir[i]),sinf(2*dir[i]),1);}
 // the paper shows through in flecks, and its tooth lies over everything
 vector<unsigned char> out(N*N*4);for(int y=0;y<N;y++)for(int x=0;x<N;x++){int i=at(x,y);V q=o[i];V mm=md[reg[i]];F da=.5f*atan2f(mm.y,mm.x),ca=cosf(da),sa=sinf(da),fl=vn(V((x*ca+y*sa)*.055f/U,(-x*sa+y*ca)*.36f/U,11)),lf=vn(V(x*.012f/U,y*.012f/U,19)),ed=1-clampf(d[i]/(16*U),0,1);if(reg[i]&&big[hb(reg[i])]>9*U)q=mix(q,paper,.85f*sst(0,.03,fl-(.955f-.05f*lf-.10f*ed)));F t=vn(V(x*.7f/U,y*.7f/U,4))*.6f+vn(V(x*.3f/U,y*.3f/U,9))*.4f;q=q*(.965f+.07f*t);
  F al=1;if(cut){al=0;if(reg[i])al=1;else{F rim=(1.2f+3.4f*vn(V(x*.05f/U,y*.05f/U,21)))*U;int e=ceilf(rim);for(int v=-e;v<=e&&al<1;v++)for(int u=-e;u<=e;u++){int X=x+u,Y=y+v;if(X<0||Y<0||X>=N||Y>=N||!reg[at(X,Y)])continue;al=max(al,clampf(rim-sqrtf(u*u+v*v)+.5f,0,1));}q=paper;}}
  auto u8=[](F v){return (unsigned char)(clampf(v,0,1)*255+.5f);};out[i*4]=u8(q.x);out[i*4+1]=u8(q.y);out[i*4+2]=u8(q.z);out[i*4+3]=u8(al);}
 f=fopen(av[2],"wb");fwrite(out.data(),1,out.size(),f);fclose(f);}
