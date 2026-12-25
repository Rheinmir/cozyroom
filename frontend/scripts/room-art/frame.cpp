#include "rt.h"
// The frame of a card, as shapes for gouache.cpp: black lacquer, a gold line, emerald velvet, and a palm fan in each corner. frame <N> <out> [1: a strip for the edge of the bar | 2: one stroke of ochre]
int main(int ac,char**av){int N=atoi(av[1]);vector<float> c(N*N*3),a(N*N,1),k(N*N),dir(N*N);vector<int> reg(N*N);const F B=160;const bool strip=ac>3;const V blk=hex(0x1c1916),gold=hex(0xc4913a),em=hex(0x0e6246),em2=hex(0x0b4a36);
 for(int y=0;y<N;y++)for(int x=0;x<N;x++){int i=y*N+x;F X=x+.5f,Y=y+.5f,mx=min(X,N-X),my=min(Y,N-Y),e=min(mx,my)/B;int side=mx<my?(X<N/2?1:2):(Y<N/2?3:4);V q;int r=0;F di=side<3?M_PI/2:0;if(strip&&av[3][0]=='2'){F n=vn(V(y*.09f,0,3)),m=vn(V(y*.02f,0,8));if(y>=200||X<30+90*n||X>N-20-260*n*m)continue;reg[i]=1+y/40;a[i]=1;q=mix(hex(0xcf9d4c),hex(0xe0b768),n);c[i*3]=q.x;c[i*3+1]=q.y;c[i*3+2]=q.z;continue;}if(strip){if(y>=48)continue;q=Y<18?blk:Y<26?gold:em;reg[i]=Y<18?1:Y<26?2:3;a[i]=1;c[i*3]=q.x;c[i*3+1]=q.y;c[i*3+2]=q.z;continue;}
  // the bands run along the side
  if(e>.05f&&e<.17f){q=blk;r=1;}else if(e>=.17f&&e<.215f){q=gold;r=2;}else if(e>=.215f&&e<.335f){q=mix(em,em2,sst(.22,.33,e));r=3;}else if(e>=.335f&&e<.37f){q=gold;r=4;}
  if(r)r=r*8+side;
  // a palm fan sits in the corner and opens over the card
  {F u=mx/B-.04f,v=my/B-.04f,l=sqrtf(u*u+v*v),t=atan2f(v,u)/(M_PI/2);if(u>0&&v>0&&l<.86f){F s=t*5,fs=s-floorf(s);int bl=floorf(s);F tip=.84f-.17f*fabsf(fs-.5f)*2;if(l<.20f){q=gold;r=60;}else if(l<tip){bool g=fabsf(fs-.5f)<.075f;q=g?gold:(bl%2?em:hex(0x2f7a3c));r=(g?80:64)+bl;}if(l<tip){di=atan2f(Y<N/2?v:-v,X<N/2?u:-u);r=r*8+(X<N/2)+2*(Y<N/2);}}}
  if(!r){a[i]=0;continue;}reg[i]=r+1;dir[i]=di;q=q*.95f;c[i*3]=q.x;c[i*3+1]=q.y;c[i*3+2]=q.z;}
 FILE*f=fopen(av[2],"wb");fwrite(&N,4,1,f);fwrite(c.data(),4,c.size(),f);fwrite(a.data(),4,a.size(),f);fwrite(k.data(),4,k.size(),f);fwrite(reg.data(),4,reg.size(),f);fwrite(dir.data(),4,dir.size(),f);fclose(f);}
