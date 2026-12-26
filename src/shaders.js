// shaders.js — 空・海・魚・道具のシェーダ（WebGL2）
export const COMMON = `#version 300 es
precision highp float; precision highp int;
uniform vec3 uZen,uHor,uGlow,uSunC,uDeep,uCloudL,uCloudD,uL; uniform float uTime,uStar,uSunVis,uNight,uLamp;
uniform sampler2D uNoise;
#define PI 3.14159265
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 skyBase(vec3 d){
  float y=max(d.y,0.); vec3 c=mix(uHor,uZen,1.-exp(-y*3.4));
  float sd=max(dot(d,uL),0.); vec2 dh=normalize(d.xz+1e-5), lh=normalize(uL.xz+1e-5);
  float side=pow(max(dot(dh,lh)*.5+.5,0.),10.);
  c+=uGlow*exp(-y*7.)*side*.62;
  c+=uSunC*(pow(sd,7.)*.035+pow(sd,48.)*.07+pow(sd,420.)*.22);
  return c;
}
vec4 clouds(vec3 d){
  if(d.y<.004) return vec4(0.);
  vec2 p=d.xz/(d.y+.11); vec2 q=p*.052+vec2(uTime*.0009,uTime*.0004);
  float n=texture(uNoise,q).r*.62+texture(uNoise,q*3.1+.37).g*.26+texture(uNoise,q*9.3+.11).b*.12;
  vec2 lo=normalize(uL.xz+1e-4)*.012;
  float n2=texture(uNoise,q+lo).r*.62+texture(uNoise,(q+lo)*3.1+.37).g*.26+.06;
  float a=smoothstep(.50,.72,n); float lit=clamp((n-n2)*5.+.42,0.,1.);
  float sd=max(dot(d,uL),0.); vec3 c=mix(uCloudD,uCloudL,lit); c+=uSunC*pow(sd,10.)*.16*(1.-a*.6);
  a*=smoothstep(.0,.10,d.y)*.86; return vec4(c,a);
}
vec3 mountains(vec3 d,vec3 c,float aa){
  float x=atan(d.x,d.z), e=d.y/max(length(d.xz),1e-4); if(e>.16) return c;
  vec3 haze=mix(uHor,uGlow,.18)*.92; vec3 amb=uZen*.5+uHor*.16;
  for(int i=0;i<3;i++){ float f=float(i);
    float n=texture(uNoise,vec2(x*(.42+.22*f)+.13+f*.31,.21+f*.27)).r, m=texture(uNoise,vec2(x*(2.6+f*1.3)+f*.17,.63+f*.11)).g, t=texture(uNoise,vec2(x*(17.+f*9.),.35+f*.2)).b;
    float env=i==0?1.:i==1?smoothstep(-.10,.16,x)+smoothstep(-.18,-.42,x)*.7:smoothstep(-.085,-.24,x);
    float h=(.012+(n-.32)*(.15-.02*f)*env+(m-.5)*.018*env+(t-.5)*(.0012+.0014*f)*env)*(i==0?.9:1.)-(1.-env)*.03;
    float cov=smoothstep(-aa,aa,h-e);
    float m2=texture(uNoise,vec2(x*3.1+f*.4,e*5.2+f*.3)).g,m3=texture(uNoise,vec2(x*13.,e*17.+f*.3)).b; float shade=.75+1.3*(m2-.45)+.7*(m3-.5); vec3 rock=(amb*vec3(.62,.74,.66)+uSunC*.012*shade)*(.55+.45*shade);
    float fog=(i==0?.80:i==1?.52:.26); fog=mix(fog,1.,exp(-max(e,0.)*75.)*.55);
    c=mix(c,mix(rock,haze,fog),cov);
  }
  // 灯台（左の岬の稜線に立つ）
  float lx=-.145, ln=texture(uNoise,vec2(lx*.42+.13,.21)).r, lm=texture(uNoise,vec2(lx*2.6,.63)).g; vec2 q=vec2(x-lx,e-(.012+(ln-.32)*.15+(lm-.5)*.018)*.9+.0012); float w=.0021-.03*q.y*.9; float tw=smoothstep(aa*.8,-aa*.8,max(abs(q.x)-max(w,.0012),max(-q.y,q.y-.0165)));
  c=mix(c,mix(vec3(.85)*(uHor*.55+uSunC*.05),haze,.18),tw);
  float ld=length((q-vec2(0.,.0175))*vec2(1.,1.)); c+=vec3(1.,.86,.55)*uLamp*(smoothstep(.0022,.0,ld)*6.+exp(-ld*170.)*.7+exp(-ld*36.)*.05);
  return c;
}
`;
export const FULL_VS = `#version 300 es
in vec2 a; out vec2 vN; void main(){vN=a;gl_Position=vec4(a,0.,1.);}`;

// 波の傾きタイル生成（rg=傾き, b=高さ）
export const WAVE_FS = `#version 300 es
precision highp float; in vec2 vN; out vec4 o;
float h1(float n){return fract(sin(n*91.345)*47453.5453);}
void main(){ vec2 p=vN*.5+.5; vec2 s=vec2(0.); float h=0.;
  for(int i=0;i<56;i++){ float f=float(i); float m=1.5+pow(f/56.,1.5)*30.; float ang=(h1(f+1.)-.5)*2.7+(f<8.?0.:(h1(f+7.)-.5)*1.4);
    vec2 k=floor(vec2(cos(ang),sin(ang))*m+.5); if(dot(k,k)<.5) k=vec2(1.,0.); float kl=length(k);
    float a=.9/pow(kl,1.28); float ph=6.2831853*(dot(k,p)+h1(f+31.)); float e=exp(sin(ph)-1.); h+=a*(e-.42); s+=a*e*cos(ph)*k; }
  o=vec4(s*.42,h*.5,1.); }`;

// 波紋・泡バッファ
export const RIP_VS = `#version 300 es
in vec2 a; in vec4 i0; in vec4 i1; uniform mat4 uVP; out vec2 q; flat out vec4 d; out vec2 wp;
void main(){ q=a*i0.z; d=vec4(i0.w,i1.xyz); wp=i0.xy+q; gl_Position=uVP*vec4(wp.x,0.,wp.y,1.); }`;
export const RIP_FS = `#version 300 es
precision highp float; in vec2 q; flat in vec4 d; in vec2 wp; out vec4 o; uniform sampler2D uNoise;
void main(){ float r=length(q)+1e-4, age=d.x, amp=d.y;
  if(d.z<.5){ float fr=.92*age+.05, lam=.42+age*.10; float env=smoothstep(fr+.16,fr-.06,r)*smoothstep(fr*.1-.12,fr*.55+.05,r);
    float fade=1.-smoothstep(.22,.55,fwidth(r)/lam); float a=amp*env*exp(-age*.62)/(1.+r*.75)*fade; float s=a*cos(6.28318/lam*(r-fr)); o=vec4(s*q/r,0.,0.); }
  else { float R=d.w; float n=texture(uNoise,wp*.33+age*.01).g*.6+texture(uNoise,wp*1.1).b*.4; float n2=texture(uNoise,wp*2.3-age*.02).b, g=R*(.62+.38*(1.-exp(-age*2.2))); float m=smoothstep(g,g*.45,r+(n-.5)*g*1.7)*smoothstep(.30+.10*age,.56+.10*age,n2*.55+n*.5)*mix(1.,smoothstep(.05,.55,r/g),clamp(age*.8,0.,.85));
    float a=amp*m*exp(-age*.55); o=vec4((n-.5)*q/r*a*.3,a,0.); } }`;

export const SEA_FS =
  COMMON +
  `
in vec2 vN; out vec4 o; uniform vec3 uCam,uRt,uUp,uFw; uniform vec2 uTan; uniform float uPx,uChop,uSwell; uniform sampler2D uWave,uUnder,uRip; uniform vec4 uScr0,uScr1,uHot; uniform vec3 uFlt; uniform float uFlash;
float bedZ(float z){return 2.6+6.6*smoothstep(3.,24.,z)+1.2*smoothstep(24.,60.,z);}
vec3 starf(vec3 d){ if(uStar<.01||d.z<.05) return vec3(0.); vec2 g=d.xy/d.z*46.; vec2 c=floor(g), f=fract(g)-.5; float h=h21(c); vec2 of=vec2(h21(c+3.1),h21(c+7.7))-.5; float r=length(f-of*.7);
  float tw=.7+.3*sin(uTime*(1.+h*3.)+h*40.); float b=pow(h,9.)*tw; return mix(vec3(1.,.86,.7),vec3(.7,.84,1.),h21(c+1.7))*b*smoothstep(.10,.0,r)*1.5*uStar*smoothstep(.02,.2,d.y); }
vec3 skyFull(vec3 d){ vec3 c=skyBase(d); c+=starf(d); float sd=dot(d,uL);
  if(uNight>.5){ float m=smoothstep(.99984,.99987,sd); float cr=texture(uNoise,d.xy*4.).g; c=mix(c,vec3(1.25,1.2,1.05)*(.72+.5*cr),m*uSunVis); c+=vec3(.28,.34,.45)*pow(max(sd,0.),900.)*.8*uSunVis; }
  else c+=uSunC*smoothstep(.99986,.99993,sd)*9.*uSunVis;
  vec4 k=clouds(d); c=mix(c,k.rgb,k.a); return mountains(d,c,uPx*.75); }
vec3 skyRefl(vec3 d,float rough){ vec3 c=skyBase(d); vec4 k=clouds(d); c=mix(c,k.rgb,k.a*.9); return mountains(d,c,.02+rough*.14); }
vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
void main(){
  vec3 rd=normalize(uFw+uRt*vN.x*uTan.x+uUp*vN.y*uTan.y); vec3 col;
  float hy=rd.y;
  if(hy>-.0012){ col=skyFull(normalize(vec3(rd.x,max(rd.y,.0),rd.z))); }
  else {
    float t=uCam.y/-hy; t=min(t,2600.); vec2 p=uCam.xz+rd.xz*t;
    // うねり（解析波）— 一段の視差で面のうねりを出す
    float sw=0.; vec2 ss=vec2(0.);
    for(int i=0;i<3;i++){ float f=float(i); vec2 dr=normalize(vec2(.35+f*.5,-1.+f*.28)); float k=.34+f*.27, a=(.085-.02*f)*uSwell; float ph=dot(p,dr)*k-uTime*sqrt(9.8*k)*.62+f*2.; sw+=a*sin(ph); ss+=a*k*cos(ph)*dr; }
    float near=exp(-t*.02); p+=rd.xz/max(-hy,.05)*(-sw)*near; ss*=mix(.35,1.,near);
    vec4 w0=texture(uWave,rot(p,.35)/19.+uScr0.xy), w1=texture(uWave,rot(p,-.62)/6.1+uScr0.zw), w2=texture(uWave,rot(p,1.12)/1.9+uScr1.xy);
    vec2 s0=rot(w0.xy,-.35),s1=rot(w1.xy,.62),s2=rot(w2.xy,-1.12);
    float gust=texture(uNoise,p*.0052+uScr1.zw).r; float gs=mix(.55,1.35,smoothstep(.35,.65,gust));
    vec2 sl=ss*1.25+(s0*.40+s1*.54*gs+s2*.40*gs*exp(-t*.03))*uChop;
    // 潮目: 中は小波が消えて面がなめらかになり、ふちへ細かい泡が寄って途切れ途切れの筋になる。効果のある円と同じ場所に描く
    float tide=0.,rim=0.,streak=0.; vec2 hp=p-uHot.xy;
    if(uHot.w>.01&&dot(hp,hp)<uHot.z*uHot.z*2.6){ vec2 fl=uScr1.zw*.6; float wb=(texture(uNoise,p*.045+fl).r-.5)*.62+(texture(uNoise,p*.15-fl).g-.5)*.34+(texture(uNoise,p*.47+fl).b-.5)*.10; float hd=length(hp)/uHot.z+wb;
      tide=uHot.w*smoothstep(1.16,.70,hd); rim=uHot.w*smoothstep(.34,.0,abs(hd-.95));
      vec2 hq=rot(hp,.16)+vec2(0.,(texture(uNoise,p*.06+.3).g-.5)*5.); float sg=texture(uNoise,vec2(hq.x*.055-uTime*.003,hq.y*.36)).g*.6+texture(uNoise,vec2(hq.x*.16,hq.y*.95+uTime*.004)).b*.4; // 流れに沿って伸びた筋
      float gr=texture(uNoise,p*.9+uScr0.zw).b*.5+texture(uNoise,p*vec2(2.1,2.9)-uScr0.xy).b*.5; // 泡の粒
      float fr=smoothstep(14.,30.,t), ln=smoothstep(.53-.07*fr,.66-.07*fr,sg); vec2 fd=p-uFlt.xy, fv=normalize(uFlt.xy+1e-4); float fa0=dot(fd,fv), calm=1.-uFlt.z*.92*smoothstep(1.,.45,length(vec2(dot(fd,vec2(-fv.y,fv.x))/(1.3+.035*t),(fa0-.10*t)/(1.2+.17*t)))+wb*.35); rim*=calm; /* ウキのまわりと、その奥だけ泡をほどく */ streak=calm*clamp(ln*tide*.75+rim*smoothstep(.40,.62,sg)*1.05,0.,1.)*mix(smoothstep(.40,.62,gr+.12*ln),1.,fr*.6); sl*=1.-.62*tide; }
    vec2 suv=vN*.5+.5; vec4 rp=texture(uRip,suv); sl+=rp.xy; float foam=rp.z;
    float var=uChop*(.05+.17*(1.-exp(-t*.028)));
    vec3 N=normalize(vec3(-sl.x,1.,-sl.y)); vec3 V=-rd;
    // 遠方は見える波面が手前に傾くぶん反射が持ち上がる
    N=normalize(N+vec3(V.x,0.,V.z)*var*.55);
    float dv=dot(N,V), nv=max(.5*(dv+sqrt(dv*dv+.016)),.012); float F=.02+.98*pow(1.-nv,5.); F=F/(1.+F*mix(1.9,0.,smoothstep(8.,70.,t))); F*=mix(1.,.62,clamp(var*3.2,0.,1.))*mix(.72,1.,smoothstep(6.,26.,t));
    vec3 R=reflect(-V,N); R.y=abs(R.y)+.008; R=normalize(R); vec3 refl=skyRefl(R,var);
    // 水中
    vec3 rf=refract(-V,N,.752); float depth=bedZ(p.y)-.7*texture(uNoise,p*.05).g*smoothstep(9.,2.,p.y); float ph=depth/max(-rf.y,.3);
    vec2 bp=p+rf.xz*ph; float bn=texture(uNoise,bp*.11).r, bm=texture(uNoise,bp*.43).g, bd=texture(uNoise,bp*1.7).b;
    float rk=smoothstep(.44,.6,bn*.65+bm*.35); vec3 bed=mix(vec3(.30,.28,.21)*(.8+.4*bd),vec3(.10,.105,.075)*(.4+1.4*bm*bd*1.6),rk);
    vec2 cu=bp*.33; float c1=texture(uWave,cu/2.7+uScr0.zw*1.3).b,c2=texture(uWave,cu/2.1-uScr0.xy*1.7+.4).b; float ca=pow(clamp(1.-abs(c1+c2)*1.9,0.,1.),5.);
    vec3 ext=vec3(.40,.105,.095); float lum=dot(uSunC,vec3(.3,.5,.2))*uSunVis*max(uL.y,.12);
    vec3 il=(uZen*.7+uHor*.5+uSunC*uSunVis*(.18+.4*max(uL.y,0.))*(1.+ca*2.2*(1.-uNight*.8)))*exp(-ext*depth*.75);
    vec3 scat=uDeep*(1.+.34*lum); float hz=max(0.,w0.b*.5+w1.b*.3+sw*2.); scat+=uDeep*vec3(.7,1.25,1.)*hz*uChop*1.5*(.4+lum*.8);
    vec3 wc=bed*il*exp(-ext*ph)+scat*(1.-exp(-ph*vec3(.42,.26,.25)));
    vec2 ns=clamp(sl-rp.xy*.72,-.30,.30); vec4 un=texture(uUnder,clamp(suv-vec2(dot(ns,uRt.xz),dot(ns,vec2(uFw.x,uFw.z)))*vec2(.42,.26)/(4.+t*.55),.001,.999));
    wc=mix(wc,wc*vec3(.62,.86,.74)+uDeep*vec3(.35,.75,.45),tide*.75); wc=wc*(1.-un.a)+un.rgb;
    col=mix(wc,refl,F); col*=1.-tide*mix(.10,.42,smoothstep(12.,30.,t));
    if(tide+rim>.01&&uStar>.05){ vec2 g=p*mix(vec2(4.6,2.6),vec2(2.4,1.0),smoothstep(12.,30.,t))+uScr0.xy*3.; vec2 c=floor(g); float h=h21(c+17.); vec2 of=vec2(h21(c+2.3),h21(c+5.9))*.6-.3; float tw=pow(max(0.,sin(uTime*(.5+h)+h*50.)),4.);
      col+=vec3(.07,.52,.56)*(step(.62,h)*tw*smoothstep(.30,.0,length(fract(g)-.5-of))*max(tide,rim)*.85+streak*mix(.13,.34,smoothstep(14.,30.,t))+tide*mix(.012,.065,smoothstep(14.,30.,t)))*uStar; } // 夜は淡い光の粒
    // 太陽/月のきらめき
    vec3 H=normalize(V+uL); float nh=max(dot(N,H),0.); float al=.0016+var*var*.42; float D=al/(PI*pow(nh*nh*(al-1.)+1.,2.));
    float gf=.02+.98*pow(1.-max(dot(H,V),0.),5.); float spk=mix(1.,smoothstep(.45,.85,texture(uNoise,p*2.3+uScr0.xy*7.).b)*2.6,clamp(t*.02,0.,.65));
    col+=uSunC*uSunVis*mix(.42,1.,smoothstep(.20,.55,uTan.y))*min(D*gf*.17*spk/max(nv,.08),6.5)*(1.-foam*.6)*(1.-.86*tide);
    // 泡
    float fn=texture(uNoise,p*1.25+uScr0.xy).b*.5+texture(uNoise,p*.42).g*.5; float shore=smoothstep(4.0+fn*1.3+sw*4.,2.7,p.y+abs(p.x)*.12); 
    float wcap=smoothstep(.62,.8,gust)*smoothstep(1.15,1.8,uChop+w1.b*.9+w0.b)*.7; foam=clamp(min(foam,.74)+shore*.75+wcap,0.,1.1); float lace=abs(texture(uNoise,p*1.9-uScr0.xy).b-.5)*2.+abs(texture(uNoise,p*.83+uScr0.zw).g-.5)*1.4; float fa=smoothstep(1.-foam*.92,1.30-foam*.72,fn+.26*foam)*clamp(foam*1.6,0.,1.)*mix(1.,smoothstep(.62,.12,lace),clamp(1.25-foam*.8,0.,1.));
    vec3 fc=(uHor*.55+uZen*.4+uSunC*uSunVis*(.10+.22*max(uL.y,0.)))*.95; col=mix(col,fc,clamp(fa,0.,.92)); col=mix(col,fc*.96,streak*mix(.58,.68,smoothstep(14.,30.,t))*(1.-.72*uStar)*(1.-shore));
    float fogA=1.-exp(-max(t-60.,0.)*.0016); vec3 hzc=skyBase(normalize(vec3(rd.x,.004,rd.z))); col=mix(col,mix(col,hzc,.72),fogA);
  }
  o=vec4(col+uFlash,1.);
}`;

// 魚（変形は頂点側: 尾振り・旋回の曲がり）
export const FISH_VS = `#version 300 es
in vec3 aP; in vec3 aN; in vec2 aT; in vec2 aE; in float aK; in float aJ; uniform mat4 uVP; uniform vec3 uPos,uAx,uAy,uAz,uCam; uniform vec3 uHinge; uniform float uScale,uPhase,uAmp,uBend,uGape,uGill; uniform int uUnderPass;
out vec3 wP,wN,wT,wU; out vec2 vT,vE; out float vK; out float vPath;
void main(){ vec3 p=aP; vec3 n=aN; float u=.5-p.x;
  if(aJ>0.){ float th=-uGape*uHinge.z*aJ, c=cos(th), s=sin(th); vec2 h=vec2(.5-uHinge.x,uHinge.y), d=p.xy-h; p.xy=h+vec2(c*d.x-s*d.y,s*d.x+c*d.y); n.xy=vec2(c*n.x-s*n.y,s*n.x+c*n.y); } // 下あごを口角で回す
  if(aK<.5){ float gc=smoothstep(uGill-.10,uGill-.02,u)*smoothstep(uGill+.008,uGill-.008,u); p.z+=sign(p.z)*gc*uGape*.018; }
  float A=(.010+.115*u*u)*uAmp; float a=uPhase-u*5.6; float z=A*sin(a)+uBend*(u-.32)*(u-.32)*.62; float dz=.23*u*uAmp*sin(a)-A*5.6*cos(a)+uBend*(u-.32)*1.24;
  if(aK>.5&&aK<1.5) z+=.012*sin(uPhase*1.1+aE.x*.6)*aE.y;
  p.z+=z; n=normalize(vec3(n.x+dz*n.z,n.y,n.z)); // u=-x
  vec3 w=uPos+(uAx*p.x+uAy*p.y+uAz*p.z)*uScale; wN=uAx*n.x+uAy*n.y+uAz*n.z; wT=-uAx; wU=uAy; wP=w; vT=aT; vE=aE; vK=aK; vPath=0.;
  if(uUnderPass==1&&w.y<0.){ // スネルの法則で水面の射出点を解き、見かけの位置へ
    float H=uCam.y, h=-w.y; vec2 d2=w.xz-uCam.xz; float d=length(d2)+1e-4; float lo=0.,hi=d; for(int i=0;i<9;i++){ float x=(lo+hi)*.5; float s1=x/sqrt(x*x+H*H), s2=(d-x)/sqrt((d-x)*(d-x)+h*h); if(s1>1.333*s2) hi=x; else lo=x; }
    float x=(lo+hi)*.5; vec2 sp=uCam.xz+d2/d*x; vPath=sqrt((d-x)*(d-x)+h*h); vec4 c=uVP*vec4(sp.x,0.,sp.y,1.); float dist=length(w-uCam); c.z=(dist/80.*2.-1.)*c.w; gl_Position=c; }
  else gl_Position=uVP*vec4(w,1.); }`;
export const FISH_FS =
  COMMON +
  `
in vec3 wP,wN,wT,wU; in vec2 vT,vE; in float vK; in float vPath; out vec4 o; uniform vec3 uCam; uniform int uUnderPass; uniform float uWet,uResult,uGape,uSeed,uFill;
uniform sampler2D uSkin,uSkinN; uniform vec3 uIris,cBack; // 色と模様は skin.js が焼いた絵から読む
vec3 env(vec3 d){ vec3 c=skyBase(normalize(vec3(d.x,max(d.y,.02),d.z))); vec3 lo=uDeep*1.6+uHor*.10; c=mix(lo,c,smoothstep(-.18,.12,d.y));
  if(uResult>.5){ c=c*.42+vec3(.07); vec3 k=normalize(vec3(-.42,.70,-.58)); float b=smoothstep(.72,.97,dot(d,k)); c+=vec3(1.35,1.30,1.22)*b; c+=(uGlow*.22+uSunC*.14+.10)*smoothstep(.34,.0,abs(d.x*.8-d.y*.35-.62)); c+=vec3(.22,.28,.34)*smoothstep(.55,.95,dot(d,normalize(vec3(.6,-.3,-.7)))); }
  return c; }
void main(){
  if(uUnderPass==0&&uResult<.5&&wP.y<-.02) discard; if(uUnderPass==1&&wP.y>0.03) discard;
  bool eye=vK>1.5&&vK<2.5, fin=vK>.5&&vK<1.5, bod=vK<.5;
  vec4 t0=vec4(0.,0.,0.,1.), t1=vec4(.5,.5,0.,.5); if(vK<1.5){ t0=texture(uSkin,vT); t1=texture(uSkinN,vT); }
  if(uResult>1.5){ if(t0.a<.05&&vK<1.5) discard; float l=eye?(length(vE)<.5?0.:.8):vK>2.5?0.:dot(t0.rgb,vec3(.3,.55,.15)); o=vec4(l,eye?.5:t1.r,fin?1.:eye?.6:0.,vK<1.5?t0.a:1.); return; } // 魚拓の下絵
  vec3 V=normalize(uCam-wP), N=normalize(wN); if(uResult>.5) V=vec3(0.,0.,-1.); if(dot(N,V)<0.&&fin) N=-N;
  vec3 L=uResult>.5?normalize(vec3(-.42,.74,-.52)):uL; vec3 T=normalize(wT-N*dot(wT,N)), B=normalize(wU-N*dot(wU,N));
  vec3 alb=t0.rgb*t0.rgb; float metal=t1.b, gloss=t1.a, alpha=t0.a; vec2 nn=(t1.rg-.5)*2.; vec3 bn=normalize(N+T*nn.x*.55+B*nn.y*.55), wn=normalize(N+T*nn.x*.30+B*nn.y*.30); float u=vE.x;
  if(fin&&alpha<.03) discard;
  if(eye){ // 目: 透明な膜の奥に、虹彩とひとみがある
    vec2 e=vE-vec2(dot(V,-T),dot(V,B))*.10*(1.-dot(vE,vE)); float r=length(e), an=atan(e.y,e.x), ro=length(vE); float st=texture(uNoise,vec2(an*.9,r*.35+.2)).b, s2=texture(uNoise,vec2(an*.35,.7)).g;
    float pr=.58+.025*cos(an-.2); alb=uIris*(.55+.75*st)*mix(1.15,.42,smoothstep(.55,.95,r))*(.75+.5*s2); alb=mix(alb,uIris*1.5+.06,smoothstep(.05,.0,abs(r-pr-.045))*.6); alb*=mix(1.,.55,smoothstep(.1,.9,e.y)); alb=mix(vec3(.004,.006,.010),alb,smoothstep(pr-.025,pr+.02,r)); alb=mix(alb,cBack*.35,smoothstep(.86,.97,ro)); metal=.35*smoothstep(pr,pr+.06,r)*(1.-smoothstep(.8,.95,ro)); gloss=1.; bn=wn=N; }
  else if(vK>2.5){ alb=mix(vec3(.20,.085,.075),vec3(.016,.007,.006),vE.x); metal=0.; gloss=.5; alpha=1.; bn=wn=N; }
  float nl=dot(bn,L), nv=max(dot(bn,V),.02); vec3 H=normalize(L+V); float nh=max(dot(bn,H),0.);
  vec3 amb=mix(uDeep*1.2+uHor*.10,uZen*.5+uHor*.45,bn.y*.5+.5); vec3 lc=uSunC*uSunVis*.34; if(uResult>.5){ amb=mix(vec3(.07,.085,.10),vec3(.25,.27,.30),bn.y*.5+.5)+uHor*.10; lc=vec3(1.16,1.09,.97); }
  float wrap=max(nl*.86+.14,0.); vec3 dif=alb*(amb+lc*wrap*.92); if(!eye) dif+=alb*alb*lc*.22*smoothstep(-.35,.25,nl)*(1.-smoothstep(.25,.8,nl)); // 皮の下で回る光
  // 銀の層: うろこ1枚ずつ角度が違い、まわりの光を少しずつ違う向きに返す
  vec3 R=reflect(-V,bn); vec3 ir=.5+.5*cos(6.283*(nv*1.2+u*.5+vec3(0.,.33,.67))); vec3 f0=mix(vec3(.70,.73,.75),alb*1.5,.55)*(.90+.18*ir);
  vec3 er=env(R); vec3 met=er*f0*.78+lc*f0*pow(nh,14.)*.75; vec3 c=mix(dif,dif*.55+met*.85,metal);
  // 濡れた膜: 広いつやと、鋭い映り込み
  float fr=.03+.60*pow(1.-max(dot(wn,V),0.),5.); vec3 cr=env(reflect(-V,wn)); float wh=max(dot(wn,H),0.); float cs=pow(wh,320.)*2.0+pow(wh,60.)*.17+pow(nh,26.)*.07; c+=uWet*gloss*1.25*(cr*fr*(eye?1.5:fin?.6:.95)+lc*cs*(fin?.12:1.));
  if(uFill>0.){ float rim=pow(1.-max(dot(N,V),0.),2.6); c+=uFill*(alb*(uHor*.55+uZen*.35+uSunC*uSunVis*.10)+(uHor*.45+uSunC*uSunVis*.16)*rim*uWet); }
  if(fin){ c+=alb*lc*.42*pow(max(dot(-V,L),0.),2.); if(uResult>.5) c+=alb*(uHor*.30+.10)*(1.-alpha*.6); }
  if(eye) c+=vec3(1.)*(smoothstep(.13,.06,length((vE-vec2(-.22,.32))*vec2(1.,1.35)))*(uResult>.5?1.25:.5*dot(uHor,vec3(.33)))+smoothstep(.10,.03,length(vE-vec2(.26,-.30)))*(uResult>.5?.25:.0));
  if(uUnderPass==1){ float dep=max(-wP.y,0.); float ca=pow(clamp(1.-abs(texture(uNoise,wP.xz*.5+uTime*.03).g-.5)*5.,0.,1.),3.); vec3 ext=vec3(.40,.105,.095);
    vec3 il=exp(-ext*vec3(.75,1.,1.)*(dep*.5+vPath*.55)); c=(dif*.95+met*metal*.55+alb*lc*ca*.5*max(N.y,0.))*il; float vis=exp(-vPath*.15); c=mix(uDeep*.22,c*1.25,.25+.75*vis); alpha*=clamp(vis*1.45,0.,1.); o=vec4(c*alpha,alpha); return; }
  o=vec4(c*alpha,alpha); }`;

// 道具・岩・ウキなど汎用
export const OBJ_VS = `#version 300 es
in vec3 aP; in vec3 aN; in vec4 aC; uniform mat4 uVP; uniform mat4 uM; out vec3 wP,wN; out vec4 vC;
void main(){ vec4 w=uM*vec4(aP,1.); wP=w.xyz; wN=mat3(uM)*aN; vC=aC; gl_Position=uVP*w; }`;
export const OBJ_FS =
  COMMON +
  `
in vec3 wP,wN; in vec4 vC; out vec4 o; uniform vec3 uCam; uniform mat3 uV2W; uniform int uKind; uniform float uGlowK,uClip,uAlpha;
vec3 env(vec3 d){ vec3 c=skyBase(normalize(vec3(d.x,max(d.y,.02),d.z))); return mix(uDeep*1.4+uHor*.07,c,smoothstep(-.25,.18,d.y)); }
void main(){ vec3 N=normalize(wN), V=normalize(uCam-wP); if(dot(N,V)<0.) N=-N; vec3 c;
  if(uKind==1){ // 岩場（水面下は海のシェーダに任せる）
    if(wP.y<.03*sin(uTime*1.3+wP.x*2.)-.02) discard;
    vec3 g=normalize(cross(dFdx(wP),dFdy(wP))); if(g.y<0.) g=-g; vec2 q=abs(g.y)>.62?wP.xz:abs(g.x)>abs(g.z)?wP.zy*vec2(1.,.8):wP.xy*vec2(1.,.8); float n=texture(uNoise,q*.30).r,m=texture(uNoise,q*1.15).g,d=texture(uNoise,q*3.2).b; float n2=texture(uNoise,q*1.15+vec2(.008,0.)).g,n3=texture(uNoise,q*1.15+vec2(0.,.008)).g;
    N=normalize(mix(N,g,.35)+vec3(m-n2,0.,m-n3)*5.); vec3 a=mix(vec3(.075,.070,.066),vec3(.21,.19,.165),smoothstep(.35,.7,n*.6+m*.4))*(.55+.9*d); float wet=smoothstep(.85,.1,wP.y+(n-.5)*.8); a=mix(a,vec3(.07,.085,.035),smoothstep(.55,.05,wP.y+(m-.5)*.5)*.7); a*=mix(1.,.55,wet);
    vec3 am=mix(uDeep*.8,uZen*.55+uHor*.42,N.y*.5+.5); c=a*(am+uSunC*uSunVis*.34*max(dot(N,uL),0.)); vec3 H=normalize(V+uL); vec3 r=reflect(-V,N); c+=wet*(env(r)*(.03+.5*pow(1.-max(dot(N,V),0.),5.))+uSunC*uSunVis*pow(max(dot(N,H),0.),90.)*.35);
    o=vec4(c,1.); return; }
  if(uClip>.5&&wP.y<-.01) discard; if(uClip<-.5&&wP.y>.02) discard;
  vec3 wn=N,wv=V,al=vC.rgb; float gl=vC.a; // a: 0=マット .5=塗装 1=金属
  if(uKind==2){ wn=normalize(uV2W*N); wv=normalize(uV2W*V); }
  vec3 am=mix(uDeep*1.0+uHor*.08,uZen*.55+uHor*.5,wn.y*.5+.5)+.012; vec3 lc=uSunC*uSunVis*.34; vec3 H=normalize(wv+uL); float nl=max(dot(wn,uL),0.), nh=max(dot(wn,H),0.), fr=.04+.96*pow(1.-max(dot(wn,wv),0.),5.);
  vec3 r=env(reflect(-wv,wn)); float me=smoothstep(.7,1.,gl); vec3 d=al*(am+lc*nl); float gg=smoothstep(.1,.5,gl); c=mix(d,al*(r*1.05+am*.25)+lc*al*pow(nh,30.)*1.6,me); c+=gg*(r*fr*.8+lc*pow(nh,180.)*1.7)*(1.-me*.5); c+=al*uGlowK;
  o=vec4(c*uAlpha,uAlpha); }`;

// 粒子: 0..1=しずく 1..2=霧 2..3=ちぎれながら飛ぶ水の膜
export const PT_VS = `#version 300 es
in vec2 a; in vec4 i0; in vec4 i1; uniform mat4 uVP; uniform vec2 uAsp; out vec2 q; flat out vec3 k; flat out float el;
float h(float n){return fract(sin(n*12.9898)*43758.5453);}
void main(){ vec4 c=uVP*vec4(i0.xyz,1.); float w=i1.w; float blur=w>=2.?.050:.030; vec4 c2=uVP*vec4(i0.xyz+i1.xyz*blur,1.); vec2 d=(c2.xy/c2.w-c.xy/c.w)*vec2(uAsp.x,1.); float dl=length(d); vec2 ax=dl>1e-5?d/dl:vec2(0.,1.); float s=i0.w/c.w;
  float st=min(dl*.5,s*(w>=2.?3.2:7.)); if(w>=1.&&w<2.){st=0.;ax=vec2(0.,1.);} float fade=clamp(s/uAsp.y,.30,1.); s=max(s,uAsp.y); fade*=mix(1.,s/(s+st*.35),step(w,1.));
  vec2 off=ax*a.y*(s+st)+vec2(ax.y,-ax.x)*a.x*s; q=a; el=(s+st)/s; k=vec3(w,fade,h(float(gl_InstanceID)+floor(i0.w*9e4))); gl_Position=vec4(c.xy/c.w+off/vec2(uAsp.x,1.),c.z/c.w,1.); }`;
export const PT_FS =
  COMMON +
  `
in vec2 q; flat in vec3 k; flat in float el; out vec4 o;
void main(){ float r=length(q); if(r>1.) discard; vec3 sky=uHor*.72+uZen*.38, lit=uSunC*uSunVis;
  if(k.x>=2.){ float a=k.x-2.; vec2 p=vec2(q.x*(.42+.10*q.y),q.y*.085*min(el,4.))+k.z*7.; float n=texture(uNoise,p*.9).g*.5+texture(uNoise,p*vec2(2.3,1.6)).b*.5; float th=mix(.70,.42,a); float body=smoothstep(th,th+.12,n+.20*(1.-r)-.05); float m=body*smoothstep(1.,.45,length(q*vec2(1.,.92)))*min(1.,a*2.)*(.55+.45*a); vec3 c=sky*(.95+.35*n)+lit*(.10+.30*smoothstep(.55,.75,n)); o=vec4(c*m,m)*.88; return; }
  if(k.x>=1.){ float a=k.x-1.; float n=texture(uNoise,q*.23+a*.7+k.z).g; float m=smoothstep(1.,.05,r+(n-.5)*1.1)*a; vec3 c=sky*.95+lit*.12; o=vec4(c*m,m); return; }
  float m=exp(-r*r*2.6)*smoothstep(1.,.7,r); float core=exp(-dot(q-vec2(-.12,.18),q-vec2(-.12,.18))*9.); vec3 c=sky*1.05+lit*(.12+.55*core*step(.45,k.z)); float al=clamp(m*1.15,0.,1.)*k.x*k.y; o=vec4(c*al,al); }`;

export const LINE_VS = `#version 300 es
in vec4 aP; in vec2 aS; out vec2 s; void main(){ s=aS; gl_Position=aP; }`;
export const LINE_FS = `#version 300 es
precision highp float; in vec2 s; uniform vec4 uCol; out vec4 o; void main(){ float a=(1.-smoothstep(.35,1.,abs(s.x)))*s.y*uCol.a; o=vec4(uCol.rgb*a,a); }`;

export const DOWN_FS = `#version 300 es
precision highp float; in vec2 vN; out vec4 o; uniform sampler2D uT; uniform vec2 uTx; uniform float uTh;
void main(){ vec2 u=vN*.5+.5; vec3 c=min(texture(uT,u+uTx*vec2(-1,-1)).rgb,vec3(12.))+min(texture(uT,u+uTx*vec2(1,-1)).rgb,vec3(12.))+min(texture(uT,u+uTx*vec2(-1,1)).rgb,vec3(12.))+min(texture(uT,u+uTx).rgb,vec3(12.)); c*=.25; float l=max(c.r,max(c.g,c.b)); c*=uTh>0.?smoothstep(uTh,uTh*2.4,l):1.; o=vec4(c,1.); }`;
export const BLUR_FS = `#version 300 es
precision highp float; in vec2 vN; out vec4 o; uniform sampler2D uT; uniform vec2 uD;
void main(){ vec2 u=vN*.5+.5; vec3 c=texture(uT,u).rgb*.227; c+=(texture(uT,u+uD*1.385).rgb+texture(uT,u-uD*1.385).rgb)*.3162; c+=(texture(uT,u+uD*3.231).rgb+texture(uT,u-uD*3.231).rgb)*.0703; o=vec4(c,1.); }`;
export const COPY_FS = `#version 300 es
precision highp float; in vec2 vN; out vec4 o; uniform sampler2D uT; uniform float uK; void main(){ vec2 u=vN*.5+.5; vec3 c=texture(uT,u).rgb; o=vec4(c*uK*(1.-.45*dot(vN*vec2(.8,.7),vN*vec2(.8,.7))),1.); }`;
export const POST_FS = `#version 300 es
precision highp float; in vec2 vN; out vec4 o; uniform sampler2D uT,uB1,uB2; uniform float uExp,uBloom,uDanger,uSeedT,uWhite,uSat; uniform vec2 uShake;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec2 u=vN*.5+.5+uShake; vec3 c=texture(uT,u).rgb; c+=(texture(uB1,u).rgb*.55+texture(uB2,u).rgb*.75)*uBloom; c*=uExp;
  float vg=dot(vN*vec2(.62,.80),vN*vec2(.62,.80)); c*=1.-.42*vg*vg-.10*vg; c=aces(c*.82); c=pow(c,vec3(1./2.2)); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,uSat); c=mix(c,c*c*(3.-2.*c),.22);
  c=mix(c,vec3(.55,.04,.02),uDanger*smoothstep(.45,1.5,vg*1.4)*.8); c=mix(c,vec3(1.),uWhite); c+=(fract(sin(dot(gl_FragCoord.xy+uSeedT,vec2(12.9898,78.233)))*43758.5453)-.5)/160.; o=vec4(c,1.); }`;
