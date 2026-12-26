// skin.js — 魚の肌を1度だけ絵に焼くシェーダ。うろこ、模様、頭の骨、ひれのすじを細かく描き、毎コマはそれを貼るだけにする（画像素材は使わない）
export const SKIN_VS = `#version 300 es
in vec2 aT; in vec2 aP; in vec4 aU; in float aK; out vec2 vP; out vec4 vU; flat out int vK;
void main(){ vP=aP; vU=aU; vK=int(aK+.5); gl_Position=vec4(aT*2.-1.,0.,1.); }`;
// o0=色（平方根で保存）と不透明度  o1=面の傾き(xy)、銀の強さ、なめらかさ
export const SKIN_FS = `#version 300 es
precision highp float; precision highp int;
in vec2 vP; in vec4 vU; flat in int vK; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
uniform int uSp; uniform float uW; uniform vec3 cBack,cSide,cBelly,cFin,cAcc; uniform vec4 uTone,uSc,uMouth; uniform vec3 uEye; uniform vec2 uMet; uniform vec4 uHd; // uHd: えら蓋, 体高の半分, 唇, 胸びれの高さ
#define PI 3.14159265
#define SS smoothstep
float H(vec2 p){ uvec2 q=uvec2(ivec2(floor(p))+32768); uint h=q.x*374761393u+q.y*668265263u; h=(h^(h>>13))*1274126177u; h^=h>>16; return float(h&0xffffffu)/16777215.; }
float vn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+17.3; a*=.5; } return s/.97; }
vec3 vor(vec2 p){ vec2 i=floor(p); vec3 r=vec3(9.,9.,0.); for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 c=i+vec2(x,y); vec2 o=c+.15+.7*vec2(H(c+3.),H(c+71.)); float d=length(p-o); if(d<r.x){ r.y=r.x; r.x=d; r.z=H(c+137.);} else if(d<r.y) r.y=d; } return r; }
// かわらのように重なるうろこ。いちばん頭側の1枚が上になる。戻り値: 縁までの割合, 前後, 上下, 乱数
vec4 scales(vec2 g){ vec4 r=vec4(1.,0.,0.,.5); float bx=1e9; vec2 b=floor(g);
  for(int j=-1;j<2;j++)for(int i=-2;i<2;i++){ float ro=b.y+float(j); vec2 id=vec2(b.x+float(i),ro); vec2 c=vec2(id.x+.5*mod(ro,2.)+.06*(H(id+9.)-.5),ro+.5); vec2 d=(g-c)/vec2(1.02,.98); float l=length(d); if(l<1.&&c.x<bx){ bx=c.x; r=vec4(l,d,H(id)); } } return r; }
vec3 C(float r,float g,float b){ return pow(vec3(r,g,b)/255.,vec3(2.2)); }
float line(float d,float w){ return SS(w,w*.25,abs(d)); }

void body(){
  float u=vU.x,a=vU.y,v=sin(a),y=vP.y,tp=vU.z,bt=vU.w; vec2 q=vec2(u,a*uHd.y*.72), p=vec2(u,y);
  float n1=fbm(q*8.+3.), n2=fbm(q*27.+9.), n3=vn(q*230.), n4=fbm(q*85.+5.);
  float w=v+(n1-.5)*.22+(n2-.5)*.08; vec3 c=mix(cBelly,cSide,SS(uTone.x,uTone.y,w)); c=mix(c,cBack,SS(uTone.z,uTone.w,w));
  vec2 nn=vec2(0.); float gloss=.6, metal=uMet.x*SS(uTone.w+.1,uTone.z-.1,w)*SS(-1.25,-.75,v);
  // ---- 頭のつくり ----
  bool puf=uSp==10; vec2 E=uEye.xy; float er=uEye.z; vec2 ep=(p-E)/er; float re=length(ep);
  float k1=max(0.,(.08-v)/1.08), k2=max(0.,(v-.08)/.92); float uo=uHd.x-.55*uHd.x*pow(k1,2.3)-.46*uHd.x*pow(k2,1.8)-.010*SS(.16,.30,abs(v-.12))+.004*(vn(vec2(v*9.,3.))-.5); // えら蓋の後ろの線
  float dO=u-uo, head=SS(.0025,-.0025,dO); float ope=SS(-1.,-.72,v)*SS(.72,.5,v); bool isa=uSp==7; if(isa) ope*=mix(.10,.80,SS(.30,-.45,v)); // イサキの頭は、胴とひと続きに見える。えら蓋の縁が立つのは下半分だけ
  float hx=E.x+(uHd.x-E.x)*.40, ycor=mix(E.y,bt,.52); float up=hx-.02*pow(max(0.,(y-ycor)/.06),2.)*.6-.9*max(0.,ycor-y)-.5*pow(max(0.,ycor-y)*6.,2.); float dP=u-up, pre=SS(bt*.98,bt*.8,y)*SS(E.y+er*.9,E.y,y);
  // ---- うろこ ----
  float cheek=head*uSc.w*SS(1.5,2.1,re)*SS(uMouth.y+.004,uMouth.y+.03,u); vec2 g=vec2(uSc.x*(u+.16*u*u),(a/PI+.5)*uSc.y+.35*sin(u*9.)); if(head>.5) g*=1.35;
  vec4 s=vec4(0.,0.,0.,.5); float sk=0., rim=0.;
  if(uSc.x>0.){ s=scales(g); float px=uW/(uSc.x*.95); float lod=SS(1.8,5.,px); sk=uSc.z*lod*mix(1.,cheek*.55,head)*SS(.803,.775,u); rim=SS(.70,1.,s.x);
    sk*=.45+.85*SS(.25,.70,fbm(q*vec2(9.,13.)+77.)); float shade=1.+sk*(.16*SS(.75,.1,s.x)-.30*rim+.34*(s.w-.5)); c*=shade; nn+=sk*vec2(-.42+1.05*rim*step(0.,s.y)+.35*(s.w-.5),.42*s.z+.35*(fract(s.w*7.)-.5)); metal*=1.+sk*(.5*(s.w-.5)-.35*rim); }
  float body=1.-head;
  // ---- 魚種ごとの模様 ----
  if(uSp==0){ float b=.5+.5*cos((u*4.7+.10*sin(v*3.+u*9.)+.30*(n1-.5)+.05)*2.*PI); float m=SS(.42,.82,b*.62+n1*.55)*SS(-.65,.05,v); c=mix(c,cBack*.62,m*.72); c=mix(c,cBack*.6,SS(.58,.72,fbm(q*19.+40.))*SS(-.4,.4,v)*.5); c+=C(120.,96.,50.)*.18*SS(.62,.75,fbm(q*46.+2.)); }
  else if(uSp==1){ float b=pow(.5+.5*cos((u*8.4+.03*sin(v*3.)+.42)*2.*PI),2.2); c*=1.-.40*b*SS(-.75,.1,v)*SS(.22,.30,u)*SS(.8,.7,u); c*=1.-.35*sk*rim*SS(-.4,.5,v); c=mix(c,cAcc,.55*exp(-pow(dO/.008,2.))*ope); c=mix(c,cBack*.62,head*SS(.1,.9,v)*.7); }
  else if(uSp==2){ c=mix(c,C(205.,96.,78.),.35*(1.-rim)*sk*SS(-.5,.3,v)); float sp=SS(.86,.93,H(floor(vec2(g.x+.5*mod(floor(g.y),2.),g.y))+11.))*SS(.62,.30,s.x)*SS(-.25,.1,v)*body*SS(.79,.72,u); c=mix(c,C(60.,150.,240.),sp*.92); float bl=SS(.72,.80,fbm(q*60.+8.))*head*SS(-.1,.5,v); c=mix(c,C(90.,140.,220.),bl*.6); c=mix(c,C(80.,120.,205.),.65*SS(.32,.1,abs(re-1.42))*SS(.1,.8,ep.y)); c=mix(c,C(150.,40.,36.),.5*exp(-pow((dO+.002)/.006,2.))*ope); }
  else if(uSp==3){ c=mix(c,cAcc,.8*SS(.80,.90,vor(q*vec2(34.,30.)).z)*SS(.34,.2,vor(q*vec2(34.,30.)).x)*SS(.05,.35,v)*body*.55); }
  else if(uSp==4){ float b=0.; float wob=.012*sin(v*3.+1.)+.010*(n1-.5); float uu=u+wob; b+=SS(.021,.014,abs(uu-(E.x+.010+.018*v))); b+=SS(.022,.015,abs(uu-(.232+.012*v))); b+=SS(.026,.018,abs(uu-.345)); b+=SS(.028,.020,abs(uu-.462)); b+=SS(.027,.019,abs(uu-.575)); b+=SS(.024,.017,abs(uu-.675)); b+=SS(.018,.012,abs(uu-.758)); b=min(b,1.)*SS(-1.02,-.7,v+.1*sin(u*30.)); c=mix(c,cAcc*(.8+.5*n2),b*.9); metal*=1.-.8*b; c=mix(c,cAcc,.7*SS(.05,.02,u)); }
  else if(uSp==5){ float by=.14-.16*u; float bd=SS(.13,.05,abs(v-by-.06+(n2-.5)*.05)); c=mix(c,cAcc,bd*SS(.0,.07,u)*.85); metal*=1.-.45*bd; c=mix(c,C(60.,110.,132.),SS(.3,.7,v)*.35*n1); }
  else if(uSp==6){ float dot_=SS(.78,.20,length(vec2(s.y-.12,s.z)*vec2(.95,1.)))*min(sk*1.1,1.); c=mix(c,C(20.,36.,54.),dot_*.80*SS(-.95,-.25,v)*body); c=mix(c,C(112.,144.,168.),rim*sk*.42*SS(-.7,.3,v)); c=mix(c,C(112.,146.,176.),SS(.60,.74,fbm(q*vec2(14.,10.)+31.))*SS(.2,.7,v)*body*.35); c=mix(c,C(122.,142.,160.),head*SS(.85,-.4,v)*.55); c=mix(c,cAcc,.55*exp(-pow((dO+.003)/.005,2.))*ope*SS(-.8,.1,v)); }
  else if(uSp==7){ float ry=(a/PI+.5)*uSc.y*1.5+.22*sin(u*95.+7.*n1)+.7*n2; float ln=SS(.30,.06,abs(fract(ry)-.5)); c=mix(c,C(48.,46.,38.),ln*(.45+.5*n1)*SS(-.85,-.35,v)*SS(.98,.6,v)*body*.85); float hd=SS(.035,-.085,dO); c=mix(c,C(138.,130.,82.),hd*.42*SS(-.75,-.1,v)*SS(1.05,.5,v)); c=mix(c,C(84.,82.,62.),hd*.45*SS(.35,.95,v)); c=mix(c,C(206.,206.,200.),.75*exp(-pow((dO+.007)/.0055,2.))*ope*SS(.1,-.4,v)); metal*=1.-.45*hd; c=mix(c,C(58.,60.,50.),.45*SS(.10,.0,abs(v-.62+.1*u))*body); c=mix(c,C(168.,160.,120.),.26*SS(.09,.0,abs(v-.42))*body); c=mix(c,C(60.,60.,50.),.34*SS(.09,.0,abs(v-.22+.1*u))*body); }
  else if(uSp==8){ c=mix(c,C(196.,186.,120.),.45*SS(.16,.0,abs(v-.16))); c=mix(c,C(16.,18.,20.),SS(1.,.55,length((p-vec2(uHd.x-.004,E.y+.004))/vec2(.012,.011)))*.95); c=mix(c,C(210.,170.,170.),.25*SS(-.1,-.5,v)*n1); }
  else if(uSp==9){ float m=fbm(q*vec2(9.,11.)+21.); float b=.5+.5*cos((u*4.4+.35*(n1-.5)+.12)*2.*PI); c=mix(c,C(92.,34.,24.),SS(.44,.62,m*.6+b*.34+n2*.12)*SS(-.7,.0,v)*.85); vec3 V=vor(q*vec2(26.,24.)+n2*1.4); c=mix(c,cAcc,SS(.44,.10,V.x+(n2-.5)*.35)*step(.52,V.z)*SS(-.9,-.3,v)*(.25+.45*n1)); c=mix(c,C(196.,120.,86.),SS(.6,.75,fbm(q*52.+3.))*.5); c=mix(c,C(236.,214.,196.),SS(-.55,-.95,v)*.6); }
  else if(uSp==10){ // フグ
    vec3 yel=C(186.,164.,96.), pink=C(184.,166.,172.), brn=C(74.,50.,34.), blu=C(66.,84.,200.);
    c=mix(c,yel,SS(.42,.62,u+(n1-.5)*.12)*SS(-.5,.3,v)*.85); c=mix(c,pink,SS(.42,.05,abs(v+.12+(n1-.5)*.4))*SS(.68,.35,u)*.75);
    c=mix(c,cBack*(.75+.6*n2),SS(.38,.72,v+(n1-.5)*.25)*SS(.80,.45,u)); float by=mix(E.y-.006,.052,SS(E.x,.66,u)); float bd=SS(.040,.014,abs(y-by-.004+(n1-.5)*.05))*SS(E.x+er*.9,E.x+er*1.6,u)*SS(.72,.50,u); c=mix(c,brn*(.6+.8*n2),bd*.85); c=mix(c,C(92.,82.,50.),SS(.44,.62,fbm(q*vec2(13.,17.)+33.))*SS(-.2,.3,v)*.7);
    c=mix(c,C(150.,120.,72.),SS(.26,.12,vor(q*vec2(74.,70.)).x)*SS(.0,.5,v)*SS(.35,.6,n1)*.6);
    float sn=SS(E.x+er*1.5,.03,u+.04*(n1-.5)); c=mix(c,C(88.,70.,58.),sn*.85*SS(-.62,.05,v)); c=mix(c,C(64.,48.,36.),line(sin(u*120.-v*9.+n1*8.),.35)*sn*.4*SS(-.2,.2,v));
    float th=atan(ep.y,ep.x); float ri=SS(4.2,1.5,re+1.6*(n1-.5))*SS(1.,1.2,re); float st=.5+.5*sin(th*13.+re*1.6+n1*7.); c=mix(c,mix(C(176.,150.,78.),C(70.,84.,120.),SS(.35,.65,st)),ri*.62*SS(.6,-.7,ep.x*.55+ep.y*.45)); c=mix(c,C(186.,160.,80.),.6*SS(.16,.0,abs(re-1.32+.1*(n2-.5))));
    vec3 V=vor(q*vec2(40.,66.)+vec2(n2*2.2,n1*2.)); float lo=SS(.02,-.40,v+(n1-.5)*.45)*SS(.74,.54,u); c=mix(c,C(176.,154.,98.),lo*.7*SS(.12,.4,u)); float vr=V.x*(.75+.5*V.z); float blob=max(SS(.15,.05,abs(vr-.24)),.8*SS(.24,.10,vr)*step(.45,V.z)); float net=SS(.17,.03,V.y-V.x); c=mix(c,blu*(.6+.6*V.z),lo*max(blob*step(.18,V.z)*(1.-.4*SS(.30,.12,u)),net*max(SS(.36,.14,u),SS(-.62,-.9,v)*.8)*.85)*(.62+.38*n1)*.96); c=mix(c,C(120.,128.,206.),SS(-.35,-.8,v)*SS(.42,.05,u)*.45);
    float rp=.5+.5*sin(u*235.+5.*sin(v*3.)+n1*9.); c=mix(c,C(168.,118.,140.),rp*.42*SS(.58,.70,u)*SS(.7,.1,abs(v+.1))); float fl=bt*.52+.012*sin(u*7.); c=mix(c,C(66.,70.,140.),line(y-fl,.0028)*SS(.24,.32,u)*SS(.60,.50,u)*.8); nn.y+=.8*line(y-fl-.002,.004)*SS(.24,.32,u)*SS(.60,.50,u);
    vec2 gp=(p-vec2(.262,.010))/vec2(.016,.046); float gl=length(gp); c=mix(c,C(150.,144.,130.),SS(1.8,.7,gl+(n2-.5)*1.4)*.42); nn+=.4*gp/max(gl,.4)*SS(.6,.0,abs(gl-1.2)); c=mix(c,C(150.,150.,84.),SS(1.5,.8,length((p-vec2(.262,-.028))/vec2(.02,.02))+n2*.6)*.6); c=mix(c,C(84.,100.,140.),SS(.30,.06,abs(gl-1.4+(n1-.5)*1.4))*.25); c=mix(c,vec3(.012,.012,.02),SS(1.,.6,length((p-vec2(.262+.004*sin(y*60.),.010))/vec2(.0050,.026)))); gloss=.20+.36*n2; nn+=.7*(vec2(n4,fbm(q*85.+45.))-.5)+.35*(vec2(n2,fbm(q*27.+60.))-.5); }
  else if(uSp==11){ c=mix(c,cBack*.55,rim*sk*.45); c=mix(c,C(196.,186.,164.),SS(.6,.1,s.x)*sk*.22); c=mix(c,cAcc,SS(1.,.5,length((p-vec2(.715,tp-.010))/vec2(.016,.015)))*.95); c=mix(c,C(22.,20.,26.),SS(1.,.6,length((p-vec2(.246,uHd.w+.022))/vec2(.010,.014)))*.85); }
  else if(uSp==12){ float ro=abs(fract((a/PI+.5)*uSc.y*.5)-.5)*2.; float ds=SS(.62,.25,length(vec2(fract(g.x)-.5,(ro-.5)*1.2))*1.6); c=mix(c,C(196.,64.,50.),ds*.72*body*SS(-.75,-.4,v)); float bd=SS(.17,.09,abs(v-.10+(n2-.5)*.14)); c=mix(c,C(44.,40.,52.),bd*(.62+.3*n1)*SS(.03,.09,u)); float b2=SS(.12,.05,abs(v-.80)); c=mix(c,C(60.,64.,54.),b2*.5); c=mix(c,C(60.,150.,160.),line(sin(u*46.+v*7.+2.*sin(v*4.)),.42)*head*.42*SS(.2,-.3,v)); c=mix(c,C(206.,110.,74.),line(sin(u*46.+v*7.+1.7),.40)*head*.45); }
  else if(uSp==13){ vec3 V=vor(q*vec2(52.,46.)); c=mix(c,cAcc,SS(.30,.17,V.x)*(.45+.4*V.z)*SS(-1.05,-.6,v)*mix(1.,.45,head)); c=mix(c,cBack*.6,SS(.5,.68,fbm(q*vec2(8.,12.)+50.))*.55); nn+=.16*vec2(n3-.5,n4-.5); gloss=.75; }
  else if(uSp==14){ float ln=SS(.62,.2,abs(s.z)); c=mix(c,C(60.,68.,72.),ln*sk*.55*SS(-.45,.2,v)*body); c=mix(c,C(92.,98.,98.),head*SS(-.1,.7,v)*.5); c=mix(c,C(176.,160.,110.),head*SS(-.2,-.5,v)*SS(.13,.19,u)*.35); }
  // 側線
  if(!puf){ float al=mix(.60,.02,SS(uHd.x,.74,u)); if(uSp==8) al=mix(.66,-.02,SS(.36,.47,u)); if(uSp==12) al=mix(.62,.0,SS(.60,.68,u)); if(uSp!=14){ float d=(a-al)*uHd.y*.95; float da=.5+.5*sin(g.x*2.*PI); float l=line(d,.0042)*body*SS(.80,.78,u); c*=1.-.38*l*da; nn.y+=.5*l*sign(d)*(-1.)*da; }
    if(uSp==8){ float d=(a-al)*uHd.y*max(.25,(tp-bt)/(2.*uHd.y)); float hw=mix(.0016,.0100,SS(.40,.62,u))*SS(.80,.76,u); float z=SS(hw,hw*.6,abs(d))*body; float sc=fract(u*92.); c=mix(c,mix(C(224.,216.,180.),C(116.,110.,84.),SS(.62,.95,sc)),z*.8); nn+=z*vec2(-.6+1.6*SS(.7,.95,sc),1.1*sign(d)*SS(.1,.9,abs(d)/hw)); } }
  // 頭の骨: えら蓋の縁、前えら蓋、目のまわり、鼻の穴
  if(!puf){ float gap=SS(.0042,.0,abs(dO-.0012))*ope; c*=1.-.72*gap; c*=1.-.30*exp(-max(dO,0.)/.010)*step(0.,dO)*ope; nn.x+=.75*exp(-pow((dO+.005)/.005,2.))*ope; c=mix(c,c*1.18+.01,exp(-pow((dO+.009)/.006,2.))*ope*.6);
    float pl=exp(-pow(dP/.0032,2.))*pre; c*=1.-.34*pl; nn.x+=.55*exp(-pow((dP+.004)/.004,2.))*pre-.3*exp(-pow((dP-.004)/.004,2.))*pre; float dT=u-up-.026; float pt=exp(-pow(dT/.003,2.))*pre*SS(.0,-.2,v+.2); c*=1.-.14*pt;
    metal=mix(metal,metal*(.75+.5*n1)*.9,head); c=mix(c,c*(.62+.80*n4),head*(isa?.35:.75)); c*=1.-(isa?.08:.22)*head*SS(.62,.78,fbm(q*vec2(48.,60.)+15.)); nn+=head*(isa?.16:.35)*(vec2(n4,fbm(q*85.+45.))-.5); c=mix(c,mix(cSide,vec3(.30,.12,.09),.35),head*.10*SS(-.1,-.7,v)); }
  float orb=SS(.34,.0,abs(re-1.16)); c=mix(c,c*.52,orb*.8); nn-=normalize(ep+1e-4)*.28*SS(.3,.0,abs(re-1.28))*step(1.,re);
  vec2 no=E+er*vec2(puf?-1.7:-1.55,.42); float nz=min(length((p-no)*vec2(1.,1.35)),length((p-no-er*vec2(.42,.10))*vec2(1.2,1.))); float nr=puf?.0050:.0040; c*=1.-.85*SS(nr,nr*.45,nz); c=mix(c,c*1.3+.01,SS(nr*.5,.0,abs(nz-nr*1.35))*.5);
  // 口と唇
  float uc=uMouth.y, my=mix(uMouth.x,uMouth.z,pow(clamp(u/uc,0.,1.),1.25)), dm=y-my, lw=uHd.z; float inl=SS(uc+.006,uc-.004,u); float lip=SS(lw*1.05,lw*.7,abs(dm))*inl; vec3 lc=mix(cSide,cBelly,.6); if(uSp==9) lc=C(176.,96.,72.); if(uSp==4) lc=C(40.,40.,44.); if(uSp==2) lc=C(226.,150.,136.); if(puf) lc=C(150.,128.,112.); if(uSp==12) lc=C(214.,150.,120.);
  c=mix(c,lc*(.78+.4*n4),lip*.75); metal*=1.-.7*lip; c*=1.-.5*SS(.0026,.0,abs(abs(dm)-lw*1.02))*inl; c=mix(c,vec3(.03,.012,.010),SS(.0024,.0008,abs(dm))*inl);
  if(!puf){ vec2 m0=vec2(uc*.45,mix(uMouth.x,uMouth.z,.4)+lw*1.3), m1=vec2(uc+.010,uMouth.z-lw*.9); vec2 pa=p-m0,ba=m1-m0; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); float dx=length(pa-ba*h); c*=1.-.32*SS(.0030,.0006,abs(dx-.0062))*SS(.0,.1,h); }
  else { float te=SS(.0085,.0060,abs(dm))*SS(.012,.006,u); c=mix(c,C(226.,216.,188.),te); }
  // こまかい汚れ、血の気、ぬめり
  float n5=fbm(vec2(q.x*5.,q.y*34.)+90.); c*=.74+.52*n1; c*=.82+.36*n2; c*=.88+.24*n3; c*=.84+.32*n5; c=mix(c,c*vec3(1.10,1.02,.86),SS(.45,.75,fbm(q*11.+130.))*.8); c=mix(c,c*vec3(1.22,.80,.76),.45*SS(.03,.0,length((p-vec2(uHd.x+.012,uHd.w))/vec2(1.,1.6))-.012)*(puf?0.:1.));
  nn+=(vec2(vn(q*vec2(120.,150.)),vn(q*vec2(120.,150.)+40.))-.5)*.10+(vec2(n2,fbm(q*27.+60.))-.5)*.22; c*=1.-.25*SS(.012,.0,abs(y-tp))*SS(.24,.28,u)*SS(.76,.72,u);
  metal=clamp(metal*(.62+.75*n2),0.,1.); c=mix(vec3(dot(c,vec3(.3,.55,.15))),c,.84); float al=1.-SS(.772,.800,u+.014*(vn(vec2(a*16.,1.))-.5)-.006*cos(a)); o0=vec4(sqrt(clamp(c,0.,1.)),al); o1=vec4(clamp(nn*.5+.5,0.,1.),metal,clamp(gloss*(.75+.5*n4),0.,1.));
}

void fin(){
  float r=vU.x,t=clamp(vU.y,0.,1.),ns=vU.z,nt=vU.w,f=fract(r),id=floor(r),x=vP.x; vec3 c=cFin; vec2 nn=vec2(0.); float al=1.,ray,edge;
  float n1=fbm(vec2(x*7.+float(vK)*9.,t*3.)), n2=fbm(vec2(r*2.2+float(vK)*5.,t*13.)), n3=vn(vec2(r*9.,t*90.)); bool puf=uSp==10;
  if(r<ns){ // とげ: 膜は、とげの間でくぼむ
    float d=min(f,1.-f), w=.085*(1.-.8*t)+.008; ray=SS(w,w*.45,d); float sag=.26*sin(PI*pow(f,.62)); edge=1.-sag-.02; nn.x=(f<.5?1.:-1.)*ray*SS(0.,w,d)*.9; nn.x+=.18*sin(f*2.*PI)*(1.-ray); if(ray>.5) edge=1.; }
  else { // やわらかいすじ: 先へ行くほど枝分かれする
    float k=.21*SS(.28,1.,t), k2=.095*SS(.62,1.,t); float d=abs(abs(f-.5)-k); d=abs(d-k2); float w=mix(.17,.050,SS(.0,.75,t)); ray=SS(w,w*.4,d); float seg=.5+.5*sin(t*150.+id*2.); ray*=1.-.30*SS(.55,.95,seg)*SS(.25,.5,t); edge=1.-.045*SS(.25,.5,abs(f-.5))-.05*H(vec2(id,7.))-.05*vn(vec2(r*5.,3.)); nn.x=(f-.5>0.?1.:-1.)*ray*.35+.25*sin(f*2.*PI)*(1.-ray); if(puf) edge-=(vK==3?.17:.10)*pow(abs(f-.5)*2.,2.5); }
  float memb=mix(.86,.58,SS(.05,.7,t)); vec3 rc=c*1.25+.012, mc=c*.72;
  if(vK==4){ memb=.46; }
  c=mix(mc,rc,ray); c*=.75+.5*n1; c*=.85+.3*n2;
  // 魚種ごとのひれの色
  if(uSp==0||uSp==9){ float m=SS(.46,.60,fbm(vec2(x*(vK==1?26.:9.),t*4.)+float(vK)*3.)); c=mix(c,(uSp==9?C(96.,34.,24.):C(52.,40.,28.)),m*.7); if(uSp==9) c=mix(c,cAcc,SS(.60,.80,fbm(vec2(x*(vK==1?40.:14.),t*7.)+9.))*.4); memb=max(memb,.8); }
  if(uSp==1){ c=mix(c,C(30.,31.,34.),SS(.55,1.,t)*.55); if(vK==3) c=mix(c,C(20.,21.,24.),SS(.86,.98,t)*.8); if(vK==4) c=mix(c,C(176.,170.,150.),.5); }
  if(uSp==2){ if(vK==3){ c=mix(c,C(40.,20.,24.),SS(.88,.97,t)*.75); c=mix(c,C(240.,226.,220.),SS(.08,.03,x)*.7); } if(vK==4) c=mix(c,C(238.,160.,140.),.5); if(vK==1) c=mix(c,C(90.,130.,220.),SS(.66,.74,vn(vec2(x*60.,t*9.)))*.45); }
  if(uSp==3&&vK==1) c=mix(c,C(60.,64.,58.),SS(.74,.86,vn(vec2(r*2.6,t*9.)))*.4);
  if(uSp==4) { c=mix(c,C(28.,30.,34.),(vK==5?.85:SS(.3,1.,t)*.6)); if(vK==4) c=mix(c,C(150.,150.,140.),.55); }
  if(uSp==5){ if(vK==3) c=mix(c,C(126.,116.,66.),SS(.3,.9,t)*.6); if(vK==1) c=mix(c,C(96.,104.,84.),.5); c=mix(c,C(236.,230.,206.),(vK==2?SS(.7,1.,t)*.4:0.)); }
  if(uSp==6){ c=mix(c,C(34.,46.,60.),SS(.45,1.,t)*.55); if(vK==3) c=mix(c,C(104.,132.,158.),SS(.9,.2,t)*.35); if(vK==4) c=mix(C(48.,62.,76.),C(96.,112.,122.),ray*.7); if(vK==5) c=mix(c,C(120.,140.,160.),ray*.5); memb=max(memb,.80); }
  if(uSp==7){ if(vK==3){ c=mix(C(62.,68.,68.),C(104.,106.,98.),ray*.6)*(.7+.6*n1); c=mix(c,C(176.,96.,76.),SS(.84,.98,t)*.42+SS(.08,.0,min(x,1.-x))*.5); memb=.9; } if(vK==1){ c=mix(c,C(98.,86.,48.),SS(.55,.0,t)*.7); c=mix(c,C(150.,134.,96.),(1.-ray)*.45); memb=.84; } if(vK==5) c=mix(c,C(188.,170.,62.),ray*.6); if(vK==4){ c=mix(C(116.,108.,54.),C(150.,138.,62.),ray)*(.75+.5*n1); memb=.86; } }
  if(uSp==8){ if(vK==3) c=mix(c,C(112.,104.,64.),SS(.4,1.,t)*.5); }
  if(uSp==10){ if(vK==3){ c=mix(C(64.,52.,38.),C(176.,154.,78.),SS(.30,.66,.5+.5*cos((r-.5)*2.*PI)+(n2-.5)*1.5)); c=mix(c,C(70.,58.,40.),SS(.38,.62,n1)*.75); c=mix(c,C(150.,164.,170.),SS(.14,.0,t)*.5); memb=.97; } else { float b=.5+.5*sin(t*30.+3.*n1); c=mix(C(194.,172.,82.),C(112.,94.,56.),SS(.5,.9,b+(n2-.5)*.6)*.65); c=mix(c,C(52.,40.,30.),SS(.26,.02,t+(n2-.5)*.2)*.9); memb=.92; if(vK==4){ c=mix(C(112.,94.,68.),C(160.,142.,112.),ray); memb=.62; } } }
  if(uSp==11){ c=mix(c,C(30.,27.,26.),SS(.2,.9,t)*.4); if(vK==3){ c=mix(c,C(176.,164.,146.),SS(.30,.0,abs(x-.5))*.55); c=mix(c,C(26.,24.,24.),SS(.24,.10,min(x,1.-x))*.85); } if(vK==4) c=mix(c,C(170.,158.,136.),.6); }
  if(uSp==12){ float w=.5+.5*sin(r*4.4+t*7.+2.*n1); c=mix(c,C(188.,58.,48.),SS(.45,.8,w)*.75); c=mix(c,C(92.,170.,176.),SS(.86,.98,t)*.55); if(vK==1&&r<2.6) c=mix(c,C(40.,42.,60.),SS(.3,.1,abs(t-.5))*.6); if(vK==4) c=C(214.,190.,150.)*(.7+.5*ray); }
  if(uSp==13){ c=mix(c,C(72.,64.,40.),SS(.5,.66,fbm(vec2(x*14.,t*5.)+2.))*.6); c=mix(c,cAcc,SS(.76,.95,vn(vec2(r*1.9,t*9.)))*.28); memb=max(memb,.8); }
  if(uSp==14&&vK==3) c=mix(c,C(84.,90.,88.),SS(.6,1.,t)*.6);
  // つけ根は体の色になじませる
  vec3 bc=(vK==1?mix(cBack,cSide,.35):vK==3?mix(cBelly,mix(cSide,cBack,SS(.45,.95,x)),SS(.05,.45,x)):mix(cSide,cBelly,vK==4?.25:.5)); c=mix(bc*(.7+.5*n2),c,SS(.0,vK==3?.26:.16,t+.10*(n2-.5)+.04*ray)*(puf?.6:1.)+(puf?.4:0.)); c=mix(vec3(dot(c,vec3(.3,.55,.15))),c,.80);
  c*=.92+.16*n3; al=mix(memb,.985,ray); al=mix(al,1.,SS(.16,.02,t)); if(vK==4) al*=SS(-.01,.05,t+.03*(n2-.5)); float aw=.018; al*=SS(edge+aw*.2,edge-aw,vU.y); nn.y+=(n2-.5)*.25;
  o0=vec4(sqrt(clamp(c,0.,1.)),al); o1=vec4(clamp(nn*.5+.5,0.,1.),0.,.75);
}
void main(){ if(vK==0) body(); else fin(); }`;
