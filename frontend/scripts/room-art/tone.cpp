#include "rt.h"
// raw light -> storybook colours: soft shoulder, pigment wash, paper grain, ink; writes RGBA
int main(int ac,char**av){string mode=av[1];FILE*f=fopen(av[2],"rb");int N;if(!fread(&N,4,1,f))return 1;vector<float> c(N*N*3),a(N*N),k(N*N);size_t g=fread(c.data(),4,c.size(),f)+fread(a.data(),4,a.size(),f)+fread(k.data(),4,k.size(),f);(void)g;fclose(f);bool nt=mode=="night",du=mode=="dune";
 // small edge-aware smoothing: removes the grain of the light, leaves edges (ink) alone
 vector<float> d=c;for(int it=0;it<2;it++){vector<float> s=d;int r=2<<it;vector<thread> th;atomic<int> row{0};for(int t=0;t<16;t++)th.emplace_back([&]{for(int y;(y=row++)<N;)for(int x=0;x<N;x++){int i=y*N+x;if(a[i]<=0)continue;F sw=0,s0=0,s1=0,s2=0;F l0=logf(.02f+s[i*3]+s[i*3+1]+s[i*3+2]);for(int v=-2;v<=2;v++)for(int u=-2;u<=2;u++){int X=x+u*r/2,Y=y+v*r/2;if(X<0||Y<0||X>=N||Y>=N)continue;int j=Y*N+X;if(a[j]<=0)continue;F l=logf(.02f+s[j*3]+s[j*3+1]+s[j*3+2]),w=expf(-(u*u+v*v)*.3f-(l-l0)*(l-l0)*42-fabsf(k[j]-k[i])*3);sw+=w;s0+=w*s[j*3];s1+=w*s[j*3+1];s2+=w*s[j*3+2];}d[i*3]=s0/sw;d[i*3+1]=s1/sw;d[i*3+2]=s2/sw;}});for(auto&t:th)t.join();}
 vector<unsigned char> o(N*N*4);F ex=nt?1.25f:du?.62f:.66f;V inkc=nt?hex(0x0b1430):hex(0x3c2416);
 for(int y=0;y<N;y++)for(int x=0;x<N;x++){int i=y*N+x;V q(d[i*3],d[i*3+1],d[i*3+2]);q=q*ex;auto tm=[](F v){v=max(v,0.f);return v<.55f?v:.55f+.45f*(1-expf(-(v-.55f)/.45f));};q={tm(q.x),tm(q.y),tm(q.z)};
  F l=q.x*.3f+q.y*.59f+q.z*.11f;V sh=nt?V(.75,.86,1.25):V(1.03,.96,1.04);q=q*mix(sh,V(1,1,1),sst(0,.32,l));l=q.x*.3f+q.y*.59f+q.z*.11f;q=mix(V(l,l,l),q,nt?1.0f:.95f);
  V p(x*1600.f/N,y*1600.f/N,0);F w=fbm(p*.0062f),gr=vn(p*.55f)*.5f+vn(p*.23f)*.5f;q=q*(.93f+.15f*w)*(.975f+.05f*gr);
  F I=clampf(k[i],0,1)*(.80f+.25f*vn(p*.02f));q=mix(q,inkc,clampf(I,0,1)*(nt?.86f:.80f));
  auto u8=[](F v){return (unsigned char)(clampf(powf(max(v,0.f),1/2.2f),0,1)*255+.5f);};F al=max(a[i],a[i]>0?0.f:0.f);if(k[i]>al)al=max(al,k[i]);if(a[i]<=0)q=inkc;o[i*4]=u8(q.x);o[i*4+1]=u8(q.y);o[i*4+2]=u8(q.z);o[i*4+3]=(unsigned char)(clampf(al,0,1)*255+.5f);}
 f=fopen(av[3],"wb");fwrite(o.data(),1,o.size(),f);fclose(f);}
