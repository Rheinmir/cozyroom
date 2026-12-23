/* Living pictures for Cozyroom Nhật Báo: every print photo moves a little, like a picture that is awake.
   One still picture + a short recipe (numbers only) -> no video file. One shared WebGL context for the page.
   A picture without a recipe gets the default: slow camera + old-film light, so tomorrow's photo already lives.
   Stops when: out of view, tab hidden, reader pressed "Dừng ảnh động", or the system asks for less motion.
   No WebGL, or any error: the normal <img> stays. */
(()=>{
// recipe line: [kind, cx,cy, halfW,halfH, softX,softTop,softBottom, ampX,ampY, wave,period,phase, pivotX,pivotY], pixels of the original
const R={
 d230:[['move',647,165,23,73,26,30,26,0,11,'sin',7,0],['move',655,272,8,26,10,14,14,2.4,0,'noise',.35,0],['glow',655,272,7,30,9,10,16,.4,0,'noise',.22,0],
  ['drift',110,415,120,75,70,60,55,5,-.6],['drift',1085,440,105,62,70,70,50,4,-.4],['drift',460,358,55,42,45,40,40,4,-1],['smoke',628,318,34,20,80,54,64,-26,-16]],
 d237:[...[[85,87],[285,105],[500,104],[711,101],[921,105],[1118,88]].map(([x,w],i)=>['move',x,285,w-2,185,5,46,58,0,-17,'hop',7.2,-i/14]),
  ...[[220,135],[220,183],[645,133],[645,183],[434,135],[434,183],[855,130],[855,179],[1061,134],[1061,181]].map(([x,y],i)=>['wink',x,y,22,22,5,5,5,0,0,'blink',5.3,-(i>>1)*.19]),['gleam',600,300,600,215,8,20,20,.3,0,'none',7.2,0]],
 friend:[['turn',616,455,134,150,34,250,38,.05,0,'sin',4.6,0,616,40],['glow',616,470,44,44,80,80,80,.16,0,'sin',3.1,0]],
 muse:[['turn',240,150,104,70,20,30,62,.06,0,'sin',4.4,0,248,262],['turn',627,165,86,62,22,30,60,.055,0,'sin',3.7,.3,627,262],
  ['wink',296,194,9,11,4,4,4,0,0,'blink',3.9,0],['wink',331,192,9,11,4,4,4,0,0,'blink',3.9,0],['move',556,285,18,22,14,16,14,4,2,'sin',.62,0],['move',283,296,16,12,14,10,10,0,2.6,'sin',.34,0],
  ['turn',778,272,72,34,14,20,34,.05,0,'sin',5.2,.1,775,332],['smoke',466,262,8,10,14,34,14,2,-24]],
 hulud:[...[120,360,600,840].map((x,i)=>['move',x,163,106,140,8,8,8,0,-7,'hop',6.4,-i*.2]),['turn',899,67,24,24,8,8,8,.32,0,'buzz',6.4,-.68,899,67]],
 nubank:[['move',480,198,132,44,6,8,8,3.4,0,'buzz',4.8,0],['glow',829,128,22,22,10,10,10,.22,0,'sin',2.4,0],['move',150,190,120,42,8,10,10,0,-6,'hop',4.8,-.45]]
};
const K={move:1,turn:2,glow:3,wink:4,drift:5,smoke:6,gleam:7},MAX=20,PI=Math.PI;
const bump=(x,w)=>x<w?Math.sin(PI*x/w)**2:0, fr=x=>x-Math.floor(x), h1=n=>fr(Math.sin(n*127.1)*43758.5453);
const W={none:()=>1,sin:p=>Math.sin(2*PI*p),blink:(p,P)=>Math.max(bump(fr(p),.24/P),bump(fr(p-.42/P),.2/P)*(h1(Math.floor(p))>.6)),hop:(p,P)=>bump(fr(p),.9/P),noise:p=>{const i=Math.floor(p),f=p-i,s=f*f*(3-2*f);return (h1(i)*(1-s)+h1(i+1)*s)*2-1},buzz:(p,P)=>{const x=fr(p)*P;return x<.9?Math.sin(x*44)*(1-x/.9):0}};
const VS='attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x,1.-a.y);gl_Position=vec4(a*2.-1.,0.,1.);}';
const FS=`precision highp float;varying vec2 v;uniform sampler2D T;uniform vec2 S,O,cam;uniform float t,col,pitch,film,zoom;uniform vec3 dk,lt;uniform vec4 B[${MAX}],F[${MAX}],A[${MAX}];uniform vec2 V[${MAX}];
float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
float mk(vec2 p,vec4 b,vec4 f){vec2 d=p-b.xy;float x=1.-smoothstep(b.z,b.z+f.x,abs(d.x));float y=1.-smoothstep(b.w,b.w+(d.y<0.?f.y:f.z),abs(d.y));return x*y;}
vec3 tx(vec2 p){return texture2D(T,clamp(p/S,.001,.999)).rgb;}
void main(){vec2 p=(v*S-S*.5)/zoom+S*.5+cam,q=p,fl=vec2(0.);float g=0.,sm=0.;
for(int i=0;i<${MAX};i++){float k=F[i].w;if(k<.5)break;vec4 b=B[i],f=F[i],a=A[i];float w=a.z;
 if(k<1.5)q-=a.xy*w*mk(q,b,f);
 else if(k<2.5){float r=-a.x*w*mk(q,b,f),c=cos(r),s=sin(r);vec2 d=q-V[i];q=V[i]+vec2(c*d.x-s*d.y,s*d.x+c*d.y);}
 else if(k<3.5)g+=a.x*w*mk(q,b,f);
 else if(k<4.5){float e=length((q-b.xy)/b.zw),m=1.-smoothstep(1.,1.+f.x/b.z,e);float z=mix(1.,.07,w);q.y=mix(q.y,b.y+clamp((q.y-b.y)/z,-1.2*b.w,1.2*b.w),m*step(.01,w));}
 else if(k<5.5)fl+=a.xy*mk(q,b,f);
 else if(k<6.5){vec2 d=(p-b.xy);float m=mk(p,b,f);vec2 u=(p-a.xy*t)/b.z*.62;float n=.6*ns(u)+.28*ns(u*2.1+7.)+.12*ns(u*4.3+3.);sm=max(sm,m*m*smoothstep(.36,.72,n));}
 else{float x=fract(t/a.w)*2.2*S.x-.6*S.x;g+=a.x*mk(q,b,f)*exp(-pow((p.x+p.y*.45-x)/70.,2.));}
}
float P=9.,h=fract(t/P),h2=fract(t/P+.5);vec3 c=dot(fl,fl)>0.?mix(tx(q-fl*(h-.5)*P),tx(q-fl*(h2-.5)*P),abs(1.-2.*h)):tx(q);
c=mix(c,vec3(.97),sm*.8);c+=g*(.35+c);
float l=dot(c,vec3(.299,.587,.114));l=clamp((l-.5)*1.22+.54,0.,1.);float fk=1.+film*(.028*(hs(vec2(floor(t*12.),1.))-.5)+.02*sin(t*2.3));l*=fk;
vec2 e=v-.5;l*=1.-film*.32*smoothstep(.18,.62,dot(e,e)*1.5);
vec2 z=v*O/pitch;vec2 r=vec2(z.x+z.y,z.x-z.y)*.7071;float s=.5+.25*(cos(6.2832*r.x)+cos(6.2832*r.y));
float ink=smoothstep(-.24,.24,l-(1.-s)*.86-.07+ (l-.5)*.5);float tone=mix(l,ink,.42);
vec3 pr=mix(dk,lt,tone);gl_FragColor=vec4(mix(pr,clamp(c,0.,1.),col),1.);}`;
const still=matchMedia('(prefers-reduced-motion:reduce)'),root=document.documentElement;let off=false;try{off=localStorage.getItem('bao-dong')==='0'}catch{}
let gl,cv,U={},P=[];
function boot(){cv=document.createElement('canvas');gl=cv.getContext('webgl',{alpha:false,preserveDrawingBuffer:true});if(!gl)return false;
 const pr=gl.createProgram();for(const [ty,src] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]]){const s=gl.createShader(ty);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){console.warn(gl.getShaderInfoLog(s));return false}gl.attachShader(pr,s)}
 gl.linkProgram(pr);gl.useProgram(pr);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);const a=gl.getAttribLocation(pr,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
 for(const n of ['S','O','cam','t','col','pitch','film','zoom','dk','lt','B','F','A','V'])U[n]=gl.getUniformLocation(pr,n);return true}
const rgb=s=>{const c=document.createElement('canvas').getContext('2d');c.fillStyle=s;c.fillRect(0,0,1,1);return [...c.getImageData(0,0,1,1).data].slice(0,3).map(x=>x/255)};
let dk,lt;const inks=()=>{const s=getComputedStyle(document.querySelector('.paper')||root),a=rgb(s.getPropertyValue('--c-bg').trim()),b=rgb(s.getPropertyValue('--c-ink').trim());const L=x=>x[0]+x[1]+x[2];const dark=L(a)<L(b);dk=dark?a:b;lt=dark?b.map(x=>x*.9):a.map(x=>Math.min(1,x*1.025))};
function add(img){const w=img.naturalWidth,h=img.naturalHeight,name=(img.getAttribute('src').split('/').pop()||'').split('.')[0];
 const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img);
 for(const [k,x] of [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,k,x);
 const c=document.createElement('canvas');c.className='alive';c.setAttribute('aria-hidden','true');const box=img.parentElement;box.classList.add('on');box.append(c);
 const cs=getComputedStyle(img);c.style.objectFit=cs.objectFit==='cover'?'cover':'fill';c.style.objectPosition=cs.objectPosition;
 const o={img,c,x:c.getContext('2d'),tex,w,h,ops:R[name]||[],calm:!R[name],seen:false,hot:0,want:0,ph:P.length*1.7};P.push(o);
 const host=box.closest('a,button')||box;host.addEventListener('pointerenter',()=>o.want=1);host.addEventListener('pointerleave',()=>o.want=0);
 new IntersectionObserver(([e])=>{o.seen=e.isIntersecting;if(o.seen)kick()},{rootMargin:'80px'}).observe(box);draw(o,.01)}
function draw(o,t){const r=o.c.getBoundingClientRect();if(!r.width)return;const d=Math.min(devicePixelRatio||1,2),cover=o.c.style.objectFit==='cover',s=cover?Math.max(r.width/o.w,r.height/o.h):r.width/o.w,W0=Math.min(1200,Math.round(o.w*s*d)),H0=Math.round(W0*o.h/o.w);
 if(o.c.width!==W0||o.c.height!==H0){o.c.width=W0;o.c.height=H0}if(cv.width!==W0||cv.height!==H0){cv.width=W0;cv.height=H0}gl.viewport(0,0,W0,H0);gl.bindTexture(gl.TEXTURE_2D,o.tex);
 const T=t+o.ph,B=[],F=[],A=[],V=[];for(let i=0;i<MAX;i++){const p=o.ops[i];if(!p){B.push(0,0,0,0);F.push(0,0,0,0);A.push(0,0,0,0);V.push(0,0);continue}const w=p[10]?W[p[10]](T/p[11]+p[12],p[11]):1;B.push(p[1],p[2],p[3],p[4]);F.push(p[5],p[6],p[7],K[p[0]]);A.push(p[8],p[9],w,p[11]||1);V.push(p[13]||0,p[14]||0)}
 gl.uniform4fv(U.B,B);gl.uniform4fv(U.F,F);gl.uniform4fv(U.A,A);gl.uniform2fv(U.V,V);gl.uniform2f(U.S,o.w,o.h);gl.uniform2f(U.O,W0,H0);gl.uniform1f(U.t,T);gl.uniform1f(U.col,o.hot);gl.uniform1f(U.pitch,Math.max(3,3.4*W0/(o.w*s)));gl.uniform1f(U.film,1);
 const z=o.calm?1.05:1.012;gl.uniform1f(U.zoom,z);const st=Math.floor(T*12);gl.uniform2f(U.cam,(o.calm?Math.sin(T/5)*o.w*.018:0)+(h1(st)-.5)*o.w*.0011,(o.calm?Math.cos(T/6.3)*o.h*.014:0)+(h1(st+9)-.5)*o.h*.0016);
 gl.uniform3fv(U.dk,dk);gl.uniform3fv(U.lt,lt);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);o.x.drawImage(cv,0,0)}
let raf=0,last=0,clock=0;const moving=()=>!off&&!still.matches&&!document.hidden;
function loop(n){raf=0;const dt=last?Math.min(.1,(n-last)/1000):0;if(!moving()||!P.some(o=>o.seen)){last=0;return}raf=requestAnimationFrame(loop);if(dt&&dt<.036)return;last=n;clock+=dt;for(const o of P)if(o.seen){o.hot+=(o.want-o.hot)*Math.min(1,dt*7);draw(o,clock)}}
function kick(){if(!raf&&moving()&&P.length)raf=requestAnimationFrame(loop)}
const all=()=>{inks();P.forEach(o=>draw(o,clock||.01))};
function state(){root.classList.toggle('still',off||still.matches);for(const b of document.querySelectorAll('.mv')){b.textContent=off?'Cho ảnh động':'Dừng ảnh động';b.hidden=still.matches}kick()}
function hands(){const d=new Date(),s=d.getSeconds(),m=d.getMinutes()+s/60,h=d.getHours()%12+m/60;document.querySelectorAll('.ck').forEach(c=>{c.querySelector('.hh').setAttribute('transform',`rotate(${h*30} 50 50)`);c.querySelector('.mm').setAttribute('transform',`rotate(${m*6} 50 50)`);const q=c.querySelector('.ss');if(q)q.setAttribute('transform',`rotate(${s*6} 50 50)`)})}
addEventListener('DOMContentLoaded',()=>{document.querySelectorAll('.mv').forEach(b=>b.onclick=()=>{off=!off;try{localStorage.setItem('bao-dong',off?'0':'1')}catch{}state()});state();
 hands();setInterval(()=>{if(!document.hidden&&!root.classList.contains('still'))hands()},1000);
 const L=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('drawn');L.unobserve(e.target)}}),{threshold:.4});document.querySelectorAll('.ln').forEach(x=>L.observe(x));
 const im=[...document.querySelectorAll('.paper .ph img,.paper .im img')];if(!im.length)return;try{if(!boot())return;inks()}catch{return}
 im.forEach(i=>{const go=()=>{try{add(i);kick()}catch(e){const b=i.parentElement;b.classList.remove('on');b.querySelector('.alive')?.remove()}};i.complete&&i.naturalWidth?go():i.addEventListener('load',go,{once:true})});
 new MutationObserver(all).observe(root,{attributes:true,attributeFilter:['data-theme']});let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(all,150)})});
document.addEventListener('visibilitychange',kick);still.addEventListener('change',state);
window.__bao={P,step:t=>{clock=t;P.forEach(o=>draw(o,t))}};
})();
