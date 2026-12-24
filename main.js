// The sky is light added up. Gas comes from pictures (painted by make/bake.html) that are tilted, bent and lit here; on top go
// 57,600 stars, always the same ones, which regroup from scene to scene. The gas is soft, so it is drawn small and developed like a
// photo at full size; the stars are drawn straight onto that at full size, which is what keeps them sharp.
const NU = 320, NR = 180, WORDS = 16, BEND_W = 512, BEND_H = 512, FAR = 24, SHARP = 2.5; // SHARP: pixels of stars and screen for each pixel of gas

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
const int NU=${NU}, NR=${NR}, WORDS=${WORDS}; const float PI=3.14159265;
uniform vec4 uAct, uStage; // what the scene acts out; where it sits: centre, half height, half width in its own units
uniform float uT, uGo;     // uGo: -1..0 while arriving, 0 at rest, 0..1 while leaving
float sq(float x){ return x*x; }
float bell(float x,float s){ return exp(-sq(x/s)); }
float ramp(float a,float b,float x){ x=clamp((x-a)/(b-a),0.,1.); return x*x*(3.-2.*x); } // smoothstep that may also run downhill
mat2 rot(float a){ return mat2(cos(a),sin(a),-sin(a),cos(a)); }
vec3 eye(){ return vec3(-uStage.xy,6.)/uStage.z; }
// A disc tipped away from us, then rolled: its two axes and its normal
mat3 disc(float tip,float roll){ float c=cos(tip),s=sin(tip),a=cos(roll),b=sin(roll); return mat3(a,b,0, -b*c,a*c,-s, -b*s,a*s,c); }
// Things the gas and the stars must agree on
const float BAND=1.0, WIND=2.75; const vec2 K0=vec2(-1.02,.50), K1=vec2(.14,.70), K2=vec2(1.08,.08);
vec2 heart(float w){ return mix(vec2(.10*w,.42),vec2(.47*w,.10),ramp(.7,1.4,w)); } // centre of the Milky Way
mat3 whole(){ return disc(.92,-.38); }
mat3 pair(bool b){ return b?disc(1.0,-.75):disc(.80,.62); }
vec3 apart(bool b){ float x=min(uStage.w*.56,1.32); return b?vec3(x,-.10,-.1):vec3(-x,.10,.1); }
float width(){ return min(.98,uStage.w*.72); }
const float THROAT=.19, FLARE=.46, REACH=2.7;
// The wormhole lies on its side; on leaving it swings round to face us and we fall through it
void bore(out mat3 R,out vec3 c){
  float g=max(uGo,0.), e=ramp(0.,.45,g), y=mix(.60,PI*.5,e), p=mix(.22,0.,e); vec3 E=eye();
  R=mat3(cos(y),0,-sin(y), 0,1,0, sin(y),0,cos(y)); R=mat3(1,0,0, 0,cos(p),sin(p), 0,-sin(p),cos(p))*R;
  c=vec3(E.xy*e,(E.z+.3)*sq(ramp(.12,.86,g)));
}
const vec2 HOME=vec2(.35,-6.15); const float GLOBE=6.6;`;

// How bright the sky may get at p. Behind words it stays dark enough to read over, whatever it does.
const DIM = `
uniform float uAspect, uDim, uTop; uniform vec4 uWords[WORDS];
float ceiling(vec2 p){
  float c=min(uDim,mix(.08,1.,ramp(uTop*.65,uTop*1.8,1.-p.y))); // the header sits on the top edge
  for(int j=0;j<WORDS;j++) c=min(c,ramp(-.04,.66,length(max(abs(p-uWords[j].xy)-uWords[j].zw,0.)*vec2(uAspect,1.))));
  return exp(-3.3*(1.-c));
}`;

const STARS = `
uvec4 pcg(uvec4 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.w; v.y+=v.z*v.x; v.z+=v.x*v.y; v.w+=v.y*v.z; v^=v>>16u; v.x+=v.y*v.w; v.y+=v.z*v.x; v.z+=v.x*v.y; v.w+=v.y*v.z; return v; }
vec4 rnd(int n,int k){ return (vec4(pcg(uvec4(n,k,n*7+3,k+11)))+.5)/4294967296.; }
float ga(float a,float b){ return sqrt(-2.*log(a))*cos(2.*PI*b); } // bell-curve scatter
float tone(float b,float warm,float pick){ return pick<warm?b:-b; } // colour travels as a sign: above zero is warm, below is cool
// Each scene: where star i goes (xyz) and how bright it is there (w)
vec4 hero(vec4 r,vec4 s,int i){
  vec2 c=heart(uStage.w); float T=uAct.x, k=1.-exp(-max(T-.35,0.)*1.35), m=ramp(.8,3.3,T-.8*r.w);
  float x=(r.x*2.-1.)*1.9; x*=mix(.45,1.,abs(r.x*2.-1.)); float y=ga(r.y,s.y)*(.13+.10*bell(x,.5));
  vec3 to=vec3(c+rot(BAND)*vec2(x,y),ga(r.z,s.z)*.35), out3=normalize(vec3(ga(r.x,s.x),ga(r.y,s.y),ga(r.z,s.z)))*(.12+2.1*sq(s.w))*k;
  out3.xy=rot(.9*m)*out3.xy; vec3 p=mix(vec3(c,0)+out3,to,m);
  float b=.075*exp(-abs(x)*.55); return vec4(p,mix(.8*ramp(.2,.5,T),tone(b,.25+.5*bell(x,.5),r.w),m));
}
vec4 spiral(vec4 r,vec4 s,int i){
  if(i<4) return vec4(i==1?K0:i==2?K1:K2,0,26.*ramp(float(i)-.45,float(i),uAct.x)*uAct.y);
  float d=pow(r.x,.72)*.93, a=WIND*log(d+.012)+PI*float(i&1)+ga(r.y,s.y)*.20/(.22+d)-uT*.022;
  vec3 p=whole()*vec3(d*cos(a),d*sin(a),ga(r.z,s.z)*.022)*1.14; return vec4(p,tone(.075*(1.2-d),.75-d,s.w));
}
// Two stars reach for the same black hole. The first spirals in; the second swings past and is thrown clear.
vec2 taken(float t){ float d=mix(2.5,.36,pow(t,.8)), a=.55+7.2*t*t; return d*vec2(cos(a),sin(a)*mix(.8,.95,t)); }
vec2 thrown(float t){ float v=1.95*tanh(1.9*(t*2.-1.))/tanh(1.9), d=1.56/(1.+1.13*cos(v)), a=4.22+v; return d*vec2(cos(a),sin(a)); }
vec4 hole(vec4 r,vec4 s,int i){
  float wide=mix(.38,1.,ramp(1.,3.6,uStage.w)); int g=i%5;
  if(g==1||g==2){
    bool a=g==1, head=i<5; float t=a?uAct.x:uAct.y, u=head?0.:sq(r.x), at=t-u*(a?.20:.16); vec2 q=a?taken(max(at,0.)):thrown(max(at,0.));
    float on=ramp(0.,.06,at)*(a?ramp(1.,.93,t):1.)*uAct.w; q+=vec2(ga(r.y,s.y),ga(r.z,s.z))*(.003+.016*u)*(head?0.:1.);
    return vec4(q*vec2(wide,1.),.35,(head?26.:.55*sq(1.-u))*on*(a?1.:-1.));
  }
  float d=mix(1.35,3.3,sq(r.x)), a=r.y*2.*PI+uT*.30*pow(d,-1.5); vec3 p=disc(PI*.5-.16,-.20)*vec3(d*cos(a),d*sin(a),ga(r.z,s.z)*.03);
  float b=.10*ramp(3.3,1.5,d)*(p.z<0.&&length(p.xy)<.8?0.:1.); return vec4(p,tone(b,.7,s.w));
}
vec4 worm(vec4 r,vec4 s,int i){
  mat3 R; vec3 c; bore(R,c); float x=(fract(r.x+uT*.035)*2.-1.)*REACH, a=r.y*2.*PI+.8*x+uT*.12, d=THROAT*sqrt(1.+sq(x/FLARE))*(1.+.025*ga(r.z,s.z));
  float b=.085*ramp(REACH,.6,abs(x))*(1.+7.*bell(x-uAct.x,.14)*uAct.y); return vec4(c+R*vec3(x,d*cos(a),d*sin(a)),tone(b,x>0.?.85:.08,s.w));
}
const vec2 YOUNG[9]=vec2[9](vec2(-.52,.42),vec2(.30,.74),vec2(.72,.40),vec2(-.16,.60),vec2(1.02,.66),vec2(-.86,.70),vec2(.02,.26),vec2(.52,.16),vec2(-.30,.20));
vec4 nebula(vec4 r,vec4 s,int i){
  if(i<10&&i>0) return vec4(YOUNG[i-1],.15,(i==2?44.:14.+10.*s.x)*ramp(float(i)-1.,float(i),uAct.x)*(i%3==0?-1.:1.));
  vec2 p=vec2((r.x*2.-1.)*(uStage.w+1.6)-.8,r.y*1.5-.35); return vec4(p,ga(r.z,s.z)*.5,tone(.085*ramp(-.2,.5,p.y),.5,s.w));
}
vec4 duet(vec4 r,vec4 s,int i){
  bool b=(i&1)==1; float side=b?1.:-1., says=b?uAct.y:uAct.x, k=width(), d=pow(r.x,.7)*.92, arms=b?3.:2.;
  if(i%5==1||i%5==2){ // what they pull out of each other: a bridge, and a long tail each
    float u=r.x; vec2 q; if(r.w<.45) q=mix(apart(false).xy,apart(true).xy,u)+vec2(0,.40*sin(u*PI)*(s.w<.5?1.:-1.)*(.8+.4*u));
    else { float a=u*2.3; q=apart(b).xy+side*vec2(.30+.95*sin(a),-.10-1.15*(1.-cos(a)))*k; }
    return vec4(q+vec2(ga(r.y,s.y),ga(r.z,s.z))*(.05+.07*u)*k,0,tone(.17*(1.-.7*u)*(.6+.8*says),b?.15:.8,s.z));
  }
  float a=(b?2.1:WIND)*log(d+.012)+2.*PI/arms*float(i%int(arms))+ga(r.y,s.y)*.22/(.22+d)-uT*.03; 
  return vec4(apart(b)+pair(b)*vec3(d*cos(a),d*sin(a),ga(r.z,s.z)*.02)*k,tone(.09*(1.2-d)*(.7+.7*says),b?.12:.85,s.w));
}
vec4 field(vec4 r,vec4 s,int i){ return vec4((r.xy*2.-1.)*vec2(uStage.w,1.)*1.2,ga(r.z,s.z)*.8,tone(.07,.45,s.w)); }
vec4 home(vec4 r,vec4 s,int i){
  float a=(r.x*2.-1.)*.62, h=-log(r.y)*(i%3==0?.012:.45); vec2 p=HOME+(GLOBE+h)*vec2(sin(a),cos(a));
  return vec4(p,0,tone(i%3==0?.035:.05,.35,s.w));
}`;
const CALLS = ['hero', 'spiral', 'hole', 'worm', 'nebula', 'duet', 'field', 'home'];
const HIDES = { hole: 'step(.56,length(P))', home: 'step(GLOBE,length(P-HOME))' }; // solid things that stars go behind

// Between two scenes the first is worked out on its own (uPart 0) and the second mixed over it (uPart 2); at rest there is only one (uPart 1)
const move = name => HEAD + STARS + `
uniform sampler2D uPrev, uFrom; uniform int uPart; uniform float uMix, uKeep, uTravel, uAspect; uniform vec3 uHand; out vec4 o;
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy); int i=c.y*NU+c.x; vec4 r=rnd(i,1), s=rnd(i,2), p;
  if(i%5==0){ // the open sky, drifting towards us as the page moves
    float z=fract(r.z+uTravel)*17.-12.; p=vec4((r.xy*2.-1.)*vec2(uAspect,1.)*3.1,z,tone(.55*ramp(-12.,-7.,z)*ramp(5.,3.,z),.4,s.x));
    ${HIDES[name] ? `vec2 P=(p.xy/(1.-z/6.)-uStage.xy)/uStage.z; p.w*=${HIDES[name]};` : ''}
  } else { p=${name}(r,s,i); p.xyz=p.xyz*uStage.z+vec3(uStage.xy,0); if(abs(p.w)<6.) p.w*=mix(.42,1.,ramp(.5,1.4,uAspect)); } // the same stars on a narrow screen stand closer
  if(uPart==0){ o=p; return; }
  if(uPart==2){ float m=ramp(0.,1.,uMix*1.6-.6*r.w); vec4 a=texelFetch(uFrom,c,0); p=mix(a,p,m); }
  vec2 d=p.xy-uHand.xy; p.xy+=d*uHand.z*exp(-dot(d,d)*6.);
  o=mix(p,texelFetch(uPrev,c,0),uKeep);
}`;

const STAR_V = HEAD + STARS + DIM + `
uniform sampler2D uPos; uniform float uTall; uniform vec2 uLean; out vec3 vTint; out float vSize, vRay, vCap;
void main(){
  int i=gl_VertexID; vec4 p=texelFetch(uPos,ivec2(i%NU,i/NU),0), k=rnd(i,3); float w=1.-p.z/6., b=abs(p.w);
  p.xy+=uLean*p.z*.012; gl_Position=vec4(p.x/uAspect,p.y,0,w); vCap=ceiling(gl_Position.xy/w); vCap*=vCap; // they come on top of gas that may already use up the limit
  float f=b*(b>6.?.5:.13+4.5*pow(k.x,16.))*(1.+.25*sin(uT*(1.+3.*k.y)+k.z*40.)*step(.6,k.w));
  float s=max(uTall*.00042,.55)*(1.+.62*sqrt(min(f,4.))); vRay=ramp(5.,16.,b); // one sigma, in pixels; never thinner than the pixels can carry
  vSize=vRay>0.?s*18.:s*mix(3.2,8.,ramp(.6,2.4,f)); gl_PointSize=vSize*2.; vSize/=s;
  vec3 warm=mix(vec3(1.,.55,.26),vec3(1.,.88,.70),k.y), cool=mix(vec3(.42,.63,1.),vec3(.88,.94,1.),k.y);
  vTint=(p.w>0.?warm:cool)*f*2.6; if(f<.002||w<.1) gl_Position=vec4(9,9,0,1);
}`;
const STAR_F = `#version 300 es
precision highp float; in vec3 vTint; in float vSize, vRay, vCap; out vec4 o;
void main(){
  vec2 d=(gl_PointCoord*2.-1.)*vSize; float r2=dot(d,d), fade=max(0.,1.-r2/(vSize*vSize)), g=exp(-r2*.5)+.030*fade*fade/(1.+r2*.45)*step(3.3,vSize);
  if(vRay>0.){ vec2 a=abs(d); g+=vRay*fade*fade*(.16*exp(-a.x*1.7-a.y*.22)+.16*exp(-a.y*1.7-a.x*.22)+.05/(1.+r2*.30)); }
  vec3 c=1.-exp(-vTint*g*1.12); c/=1.+dot(c,vec3(.21,.72,.07))*(1./vCap-1.); o=vec4(pow(c,vec3(1./2.2)),1);
}`;

const GAS_V = HEAD + `
uniform float uAspect; out vec2 vP, vW;
void main(){ vec2 n=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.; gl_Position=vec4(n,0,1); vW=n*vec2(uAspect,1.); vP=(vW-uStage.xy)/uStage.z; }`;
const GAS = `
uniform sampler2D uPic, uNoise, uBend; uniform float uFade; uniform vec3 uPort; in vec2 vP, vW; out vec4 o;
vec3 un(vec3 c){ return -log(1.-min(c,.985)); } // the pictures are stored developed; this gives the light back
vec4 noise(vec2 u,float lod){ return textureLod(uNoise,u,lod); }
// Where the line of sight through p meets a disc at c
vec2 onto(vec2 p,vec3 c,mat3 M){ vec3 E=eye()-c, d=vec3(p,0)-eye(); return ((E-d*dot(E,M[2])/dot(d,M[2]))*M).xy; }
vec3 galaxy(bool b,vec2 q,float turn){ q=q*rot(turn); return un(texture(uPic,(q*.5+.5)*vec2(.5,1)+vec2(b?.5:0.,0)).rgb)*ramp(1.,.94,max(abs(q.x),abs(q.y))); }
float line(vec2 p,vec2 a,vec2 b,float k){ b=mix(a,b,k); vec2 d=b-a, e=p-a; return k<=0.?9.:length(e-d*clamp(dot(e,d)/dot(d,d),0.,1.)); }`;
const PAINT = {
  // The big bang: a point, a flash, a shell of fire; then it flattens and cools into the Milky Way
  hero: `
  vec2 q=(p-heart(uStage.w))*rot(BAND); float T=uAct.x, m=ramp(1.1,3.9,T);
  vec2 edge=abs(q)/vec2(1.9,1.); vec3 col=un(texture(uPic,q/vec2(1.9,1.)*.5+.5).rgb)*ramp(1.,.9,max(edge.x,edge.y))*1.12;
  if(T<6.){
    float k=max(T-.35,0.), R=2.3*(1.-exp(-k*1.05)), heat=exp(-k*.95); vec2 e=q*vec2(mix(1.,.72,m),mix(1.,2.1,m)); float r=length(e), a=atan(e.y,e.x)/(2.*PI), l=log(r+.04);
    float n=noise(vec2(a*2.,l*.16-.07*k),0.).r, f=noise(vec2(a*5.,l*.30-.13*k+n*.12),0.).b;
    vec3 fire=mix(vec3(1.,.20,.05),vec3(1.,.80,.56),clamp(heat*1.7-.30*r,0.,1.));
    vec3 boom=fire*exp(-sq((r-R*(.62+.55*n))/(.03+.20*R)))*(.10+2.2*f*f)*heat*2.6;
    boom+=fire*exp(-r*r/(.004+.30*R*R))*heat*heat*(.25+1.5*n*n)*2.;
    boom+=vec3(1.,.93,.84)*ramp(.05,.40,T)*exp(-k*2.4)*min(.010/(r*r+.0012),7.);
    col=col*m*m+boom*ramp(6.,4.,T);
  }
  return col;`,
  spiral: `
  vec3 col=galaxy(false,onto(p,vec3(0),whole())/1.14,-uT*.022)*1.15;
  float x=uAct.x, d=min(line(p,K0,K1,ramp(1.,2.,x)),line(p,K1,K2,ramp(2.,3.,x))); // the constellation, drawn as it is decided
  return col+vec3(1.,.90,.74)*uAct.y*(.55*exp(-sq(d/.0032))+.045*exp(-d/.022));`,
  // Light near the hole follows curves worked out once in bend(); each line of sight crosses the disc once or twice, and beyond that
  // the images pile up into one thin ring, drawn as a line because pixels would break it into dashes
  hole: `
  const float LOOK=.232; float tip=.16; vec3 C=vec3(0,sin(tip),cos(tip)), up=vec3(0,cos(tip),-sin(tip)); vec2 q=p*rot(-.20)*LOOK;
  float ang=atan(length(q)), b=${FAR}.*sin(ang)/sqrt(1.-1./${FAR}.)/2.598, x=b-1.; float s=.5+.5*sign(x)*pow(abs(x)/(x<0.?1.:7.),1./3.);
  vec3 e=(vec3(q.x,0,0)+up*q.y)/max(length(q),1e-5); float first=atan(-C.y,e.y); if(first<0.) first+=PI;
  vec3 col=vec3(0), at[2], ax[2], ay[2]; float pass=1., far[2];
  for(int i=0;i<2;i++){ float w=first+PI*float(i); far[i]=textureLod(uBend,vec2(s,(w/(3.*PI)*${BEND_H}.+.5)/${BEND_H + 1}.),0.).r; at[i]=(C*cos(w)+e*sin(w))/clamp(far[i],.05,.98); }
  ax[0]=dFdx(at[0]); ay[0]=dFdy(at[0]); ax[1]=dFdx(at[1]); ay[1]=dFdy(at[1]);
  for(int i=0;i<2;i++){
    float u=far[i]; if(u<=.02||u>=.98) break;
    float r=1./u; if(r<2.2||r>11.) continue; vec3 h=at[i]; float a=atan(h.z,h.x), v=1.5*pow(r/3.,-1.5), body=0.;
    float soft=i==0?.85:2.5; vec2 k=vec2(-h.z,h.x)/(r*r*2.*PI), n0=h.xz/r, gx=vec2(dot(ax[i].xz,k),dot(ax[i].xz,n0))*soft, gy=vec2(dot(ay[i].xz,k),dot(ay[i].xz,n0))*soft; // a pixel's footprint: round the disc, and across it. The second image is too small for the finer streaks
    for(int j=0;j<2;j++){ float c=fract(uT/9.+.5*float(j)), A=(a+v*(c-.5)*9.)/(2.*PI);
      vec4 n=textureGrad(uNoise,vec2(A*2.,r*.085+.3*float(j)),gx*vec2(2.,.085),gy*vec2(2.,.085)), m=i==0?textureGrad(uNoise,vec2(A*5.,r*.31),gx*vec2(5.,.31),gy*vec2(5.,.31)):n; body+=(1.-abs(2.*c-1.))*(n.r*.75+m.g*.35+.25*m.b); }
    float fall=ramp(2.5,3.6,r)*ramp(10.8,4.2,r)*(i==1?ramp(1.012,1.05,b):1.), g=sqrt(1.-1.5/r)/(1.+sqrt(.5/(r-1.))*cos(a)*.93); // brighter where it comes towards us
    float t=clamp(g*pow(3.4/r,.62),0.,1.6), gas=fall*(.10+1.5*sq(ramp(.28,.92,body)));
    vec3 hue=mix(mix(vec3(.75,.085,.015),vec3(1.,.40,.10),ramp(.30,.75,t)),vec3(1.,.80,.56),ramp(.70,1.25,t));
    col+=pass*hue*gas*g*g*g*(2.1+2.6*uAct.z*bell(r-3.6-4.*(1.-uAct.z),1.2)); pass*=1.-.72*clamp(gas*1.3,0.,1.);
  }
  float thin=max(fwidth(b)*.8,.0045); col+=pass*vec3(1.,.66,.34)*(1.15-.75*e.x)*(.0085/thin)*bell(b-1.008,thin);
  float out1=textureLod(uBend,vec2(s,(${BEND_H}.+.5)/${BEND_H + 1}.),0.).r;
  if(b>1.){ vec3 d=-C*cos(out1)-e*sin(out1); vec2 k=vec2(d.x,dot(d,up))*1.8/(.8+abs(dot(d,C))); col+=pass*un(texture(uPic,k*rot(.5)*.30+vec2(.20,.66)).rgb)*.30*exp(-dot(p,p)*.45)*ramp(1.0,1.12,b)*ramp(6.5,3.5,b); col+=vec3(1.,.40,.12)*.05*exp(-length(p)*1.5); }
  return col;`,
  worm: `
  mat3 R; vec3 c; bore(R,c); vec3 E=(eye()-c)*R, D=normalize((vec3(p,0)-eye())*R), col=vec3(0); float k=sq(THROAT/FLARE);
  float A=dot(D.yz,D.yz)-k*D.x*D.x, B=dot(E.yz,D.yz)-k*E.x*D.x, C=dot(E.yz,E.yz)-k*E.x*E.x-sq(THROAT), q=B*B-A*C, rim=clamp(q/max(fwidth(q)*1.5,1e-7),0.,1.); A+=A<0.?-1e-5:1e-5;
  if(q>0.) for(int i=0;i<2;i++){
    float t=(-B+(i==0?-1.:1.)*sqrt(q))/A; vec3 h=E+D*t; if(t<.05||abs(h.x)>REACH) continue;
    vec3 n=normalize(vec3(-k*h.x,h.yz)); float a=atan(h.z,h.y)/(2.*PI)-.13*h.x, thin=min(1./(.10+1.25*abs(dot(n,D))),4.5), ends=ramp(REACH,.30,abs(h.x));
    float f=noise(vec2(a*2.-uT*.012,h.x*.085-uT*.014),0.).b, g=noise(vec2(a*6.,h.x*.20-uT*.030),0.).r, m=noise(vec2(a,h.x*.18-uT*.012),0.).g;
    vec3 hue=mix(vec3(.08,.32,1.),vec3(1.,.40,.10),ramp(-.60,.70,h.x)); hue=mix(hue,vec3(.92,.92,1.),.70*bell(h.x,.30));
    col+=hue*ends*thin*(.035+1.9*pow(clamp(f*.70+g*.55-.12,0.,1.3),4.)*(.30+1.3*m));
    col+=mix(vec3(.62,.80,1.),vec3(1.,.80,.55),ramp(-.3,.3,h.x))*uAct.y*(bell(h.x-uAct.x,.045)*1.1+.30*bell(h.x-uAct.x,.24))*thin*.70*ramp(REACH,REACH*.75,abs(h.x));
  }
  float t=max(-dot(E,D),0.); vec3 near=E+D*t; return col*rim+vec3(.80,.86,1.)*.010*exp(-dot(near,near)*2.5)/(dot(near,near)+.020)*(1.-max(uGo,0.));`,
  nebula: `
  vec2 q=p*.78+vec2(.62,.02), n=noise(q*.20+vec2(uT*.0035,-uT*.002),1.).rg-.5; q+=n*.055;
  return un(texture(uPic,q/vec2(1.8,1.35)*.5+.5).rgb)*1.05*ramp(-2.6,-.9,p.y);`,
  duet: `
  vec3 col=vec3(0); float k=width();
  for(int i=0;i<2;i++){ bool b=i==1; vec2 q=onto(p,apart(b),pair(b))/k; vec2 pull=onto(apart(!b).xy,apart(b),pair(b)); float r=dot(q,q);
    q-=normalize(pull)*.16*r*ramp(-.3,1.,dot(q,normalize(pull)))*1.2; col+=galaxy(b,q,-uT*.03)*(.85+.85*(b?uAct.y:uAct.x)); }
  return col;`,
  field: `return vec3(0);`,

  // Morning over the edge of a planet
  home: `
  vec2 d=p-HOME; float r=length(d), h=r-GLOBE, up=uAct.x; float A=(min(uStage.w*.52,1.11)-HOME.x)/GLOBE; vec2 S=HOME+(GLOBE-.05+.115*up)*vec2(sin(A),cos(A)); float s=distance(p,S), side=exp(-s*.95);
  vec3 col=vec3(0); float air=exp(-max(h,0.)/.050), low=exp(-max(h,0.)/.014);
  col+=(vec3(.025,.17,.85)*air*(.16+1.5*side)+vec3(.45,.78,1.)*low*(.10+1.2*side)+vec3(1.,.42,.12)*exp(-max(h,0.)/.030)*exp(-s*2.6)*1.6*up)*step(0.,h);
  float a=atan(d.x,d.y), c=noise(vec2(a*2.6,h*.9+.1),0.).r*.65+noise(vec2(a*9.,h*3.2),0.).r*.35, in1=max(-h,0.);
  col+=step(h,0.)*(vec3(.02,.13,.55)*exp(-in1/.10)*(.10+1.1*side)+mix(vec3(.10,.26,.60),vec3(1.,.55,.28),exp(-s*2.2))*exp(-in1/.17)*ramp(.46,.78,c)*(.08+1.7*side)*(.35+.65*up)+vec3(.002,.005,.014));
  float seen=ramp(-.012,.012,h); col+=vec3(1.,.92,.80)*up*(min(.0032/(s*s+.0002),9.)*seen+.010*mix(.35,1.,seen)*exp(-s*1.3)/(s*s+.045));
  col+=vec3(1.,.74,.48)*up*.10*exp(-abs(p.y-S.y)*26.)*exp(-abs(p.x-S.x)*1.6); return col;`,
};
const gas = name => HEAD + GAS + `vec3 paint(vec2 p){${PAINT[name]}\n}\nvoid main(){ float k=uFade*ramp(uPort.z,uPort.z*.86,distance(vW,uPort.xy)); o=vec4(k<=0.?vec3(0):paint(vP)*k,0); }`;

// 48 far galaxies, scattered at different depths: what the last two turn out to be part of
const FIELD_V = HEAD + STARS + `
uniform float uAspect, uFade; out vec2 vQ; flat out vec4 vK; flat out vec3 vTint;
void main(){
  int i=gl_InstanceID, n=uStage.w>1.1?12:6; vec4 r=rnd(i,5), s=rnd(i,6), u=rnd(i,7); vec2 g=vec2(n,48/n), box=vec2(uStage.w,1.)*2.1;
  vec2 at=((vec2(i%n,i/n)+.5+(r.xy-.5)*1.1)/g-.5)*box; float near=sq(r.z), size=min(box.x/g.x,box.y/g.y)*(.24+.80*near); at.x+=uT*.0012*(.3+near);
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vQ=c; vec2 q=rot(s.x*6.28+uT*.01)*(c*vec2(1.,.22+.78*r.w)*size);
  vec2 w=(at+q)*uStage.z+uStage.xy; gl_Position=vec4(w.x/uAspect,w.y,0,1);
  vK=vec4(s.z<.30?2.:s.z<.65?1.:0.,uT*.02+s.w*6.,0,0); vTint=mix(vec3(1.,.62,.38),mix(vec3(1.),vec3(.55,.75,1.),u.x),ramp(.1,.6,u.y))*(.55+.9*u.z)*uFade;
}`;
const FIELD_F = HEAD + GAS.replace('in vec2 vP, vW;', 'in vec2 vQ; flat in vec4 vK; flat in vec3 vTint;') + `
void main(){ float r=length(vQ); vec3 c=vK.x>1.5?vec3(1.,.80,.56)*(1.6*exp(-r*r*60.)+.65*exp(-r*7.))*ramp(1.,.6,r):galaxy(vK.x>.5,vQ,vK.y); o=vec4(c*vTint,0); }`;

const FULL_V = HEAD + `void main(){ gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0,1); }`;
// The wide glow, made once at a quarter of the size
const GLOW_F = HEAD + `
uniform sampler2D uLight; uniform vec2 uSize; out vec4 o; // uSize: of the glow itself
vec3 soft(float l){ vec2 u=gl_FragCoord.xy/uSize, t=exp2(l-2.)/uSize; vec3 s=vec3(0); for(int i=0;i<4;i++) s+=textureLod(uLight,u+(vec2(i&1,i>>1)*2.-1.)*t*.75,l).rgb; return s*.25; } // four taps, or the glow shows its squares
void main(){ o=vec4(soft(2.)*.04+soft(4.)*.05+soft(6.)*.014,1); }`;
// Developing: sharpness, glow, exposure, and the dimming behind words, which is worked out on a coarse mesh
const DEV_V = HEAD + DIM + `
out vec2 vU; out float vCap;
void main(){ int i=gl_VertexID/6, k=int[6](0,1,2,1,3,2)[gl_VertexID%6]; vU=vec2(i%48+(k&1),i/48+(k>>1))/vec2(48,27); gl_Position=vec4(vU*2.-1.,0,1); vCap=ceiling(gl_Position.xy); }`;
const DEV_F = HEAD + `
uniform sampler2D uLight, uGlow; in vec2 vU; in float vCap; out vec4 o;
void main(){
  vec3 c=textureLod(uLight,vU,0.).rgb, m=textureLod(uLight,vU,1.7).rgb; c=max(c+(c-m)*.55,c*.55)+texture(uGlow,vU).rgb; // bring out what stands out from its surroundings
  c/=1.+dot(c,vec3(.21,.72,.07))*(1./vCap-1.); // dimmed before it is developed, or gold would turn olive
  c=1.-exp(-c*1.18); c=mix(c,c*c*(3.-2.*c),.22); c+=vec3(.0010,.0014,.0040)*(1.-c);
  float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5; o=vec4(pow(c,vec3(1./2.2))+n/255.,1);
}`;

// Paths of light round a black hole seen from FAR times its size: how close (as 1/distance) after each angle, for each aim. Last row: which way light that escapes was going, measured from straight on (small numbers, so half floats keep them exact).
function bend() {
  const t = new Float32Array(BEND_W * (BEND_H + 1)), sub = 4, h = 3 * Math.PI / BEND_H / sub, acc = u => -u + 1.5 * u * u;
  for (let i = 0; i < BEND_W; i++) {
    const k = 2 * (i + .5) / BEND_W - 1, b = 2.598076 * (1 + (k < 0 ? 1 : 7) * k ** 3); let u = 1 / FAR, v = Math.sqrt(Math.max(0, 1 / (b * b) - u * u + u ** 3)), out = -1;
    for (let j = 0; j < BEND_H; j++) {
      t[j * BEND_W + i] = u;
      for (let q = 0; q < sub && u < 1.2 && u > -.2; q++) { const w = v + acc(u) * h / 2, n = u + w * h; if (u > 0 && n <= 0) out = (j + q / sub + u / (u - n) / sub) * h * sub; u = n; v = w + acc(u) * h / 2; }
    }
    t[BEND_H * BEND_W + i] = out < 0 ? 0 : out - Math.PI;
  }
  return t;
}

// What each scene acts out, as a function of seconds since it came into view. Values go to the shaders as uAct;
// `cue` says which words show (0 hidden, 1 shown, 2 happening now), `say` what they read. `need` is the half-width a scene wants per unit of height.
// `enter` and `leave` are zooms: how large a scene is before it arrives and after it goes. `fades`: when, on the way, it appears and disappears.
const ease = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (x * 6 - 15) + 10);
const seg = (t, a, b) => ease((t - a) / (b - a));
const STATES = ['Placed', 'Confirmed', 'Shipped', 'Delivered'];
const SCENES = [
  { pic: 'milky', need: .5, rest: 9, leave: .62, act: t => [t, 0, 0, 0] },
  { pic: 'galaxies', need: 1.25, enter: 2.4, leave: 5, loop: 10, rest: 6.5, act: t => [seg(t, .5, 1.5) + seg(t, 2.1, 3.3) + seg(t, 4, 5.2), 1 - seg(t, 8.6, 9.6), 0, 0],
    cue: t => { const n = t < .9 ? 0 : t < 2.9 ? 1 : t < 4.8 ? 2 : 3, on = t < 9; return [1, 2, 3].map(k => !on || k > n ? 0 : k === n ? 2 : 1); } },
  { pic: 'milky', need: 1.1, enter: .08, leave: 14, fades: [.1, .4, .14, .44], loop: 13, rest: 8.5, act: t => [Math.min(t / 4.2, 1), Math.min(Math.max(t - 1.6, 0) / 6.2, 1), t > 4 && t < 6.5 ? 1 - seg(t, 4, 6.4) : 0, 1 - seg(t, 11.4, 12.6)],
    cue: t => t > 11.6 ? [0, 0, 0] : [t > 4.1 ? (t < 6 ? 2 : 1) : 0, t > 5 && t < 7 ? 2 : 0, t > 7.2 ? 2 : 0] },
  { need: 1.15, enter: .5, fades: [.45, .85, .8, .95], loop: 14, rest: 1.2, act: t => { const p = t % 3.5; return [-2.6 + 5.2 * seg(p, .1, 3.3), seg(p, .2, .8) * (1 - seg(p, 2.8, 3.4)), 0, 0]; },
    cue: t => { const p = t % 3.5; return [p > .5 && p < 1.4 ? 2 : 1, p > 2.3 && p < 3.4 ? 2 : 1]; },
    say: t => { const n = Math.floor(t / 3.5), p = t % 3.5; return [n + (p > .5), n + (p > 2.3)].map(k => STATES[k % 4]); } },
  { pic: 'nebula', need: 1.0, enter: 1.25, leave: 1.8, fades: [.3, .31, .25, .8], loop: 16, rest: 9, act: t => [9 * Math.min(Math.max(t - .6, 0) / 8, 1) * (1 - seg(t, 13.5, 15.5)), 0, 0, 0] },
  { pic: 'galaxies', need: 1, enter: .4, leave: .16, fades: [.35, .85, .3, .9], loop: 9, rest: 2, act: t => [seg(t, .6, 1.6) * (1 - seg(t, 3.6, 4.6)), seg(t, 4.4, 5.4) * (1 - seg(t, 7.6, 8.6)), 0, 0] },
  { pic: 'galaxies', need: 1, enter: 1.9, leave: 1.3, uDim: .85, shade: true, fades: [.25, .8, .05, .5] },
  { need: 1, rest: 9, fades: [.35, .75, 0, 1], act: t => [seg(t, .2, 5), 0, 0, 0] },
];
const actOf = (s, t) => s.act ? s.act(t) : [0, 0, 0, 0];

const root = document.documentElement, canvas = document.getElementById('sky'), toggle = document.getElementById('motion'), header = document.querySelector('header');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const nodes = [...document.querySelectorAll('[data-scene]')].sort((a, b) => a.dataset.scene - b.dataset.scene);
SCENES.forEach((s, k) => { s.node = nodes[k]; s.cues = [...nodes[k].querySelectorAll('.cue')]; s.clock = 0; });
setTimeout(() => root.classList.add('go'), 1500); // the name waits for the sky, but not for long

const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
const plain = why => { root.classList.remove('live'); toggle.hidden = true; if (why) console.error(why); };
if (gl && gl.getExtension('EXT_color_buffer_float')) start(); else plain();

// Compiling takes a moment, so hand all the programs over at once and come back when the driver is done
async function start() {
  const built = [[STAR_V, STAR_F], [FIELD_V, FIELD_F], [FULL_V, GLOW_F], [DEV_V, DEV_F], ...CALLS.map(n => [FULL_V, move(n)]), ...CALLS.map(n => [GAS_V, gas(n)])].map(pair => {
    const p = gl.createProgram();
    pair.forEach((src, i) => { const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); });
    gl.linkProgram(p); return p;
  });
  const picture = async name => createImageBitmap(await (await fetch(`img/${name}.webp`)).blob(), { imageOrientation: 'flipY', colorSpaceConversion: 'none' });
  const pics = Object.fromEntries(['milky', 'noise', 'galaxies', 'nebula'].map(n => [n, picture(n)]));
  const later = gl.getExtension('KHR_parallel_shader_compile');
  try {
    const [milky, noise] = await Promise.all([pics.milky, pics.noise]);
    while (later && !built.every(p => gl.getProgramParameter(p, later.COMPLETION_STATUS_KHR))) await new Promise(r => setTimeout(r, 30));
    run({ milky, noise }, pics, ...built.map(p => {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) + gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join(''));
      const at = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; at[n] = gl.getUniformLocation(p, n); }
      return { p, at };
    }));
  } catch (e) { plain(e); }
}

function run(ready, pics, star, field, bloom, dev, ...rest) {
  const moves = rest.slice(0, CALLS.length), gases = rest.slice(CALLS.length);
  const texture = (min, mag, wrap) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [['MIN_FILTER', min], ['MAG_FILTER', mag], ['WRAP_S', wrap], ['WRAP_T', wrap]]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
    return t;
  };
  const target = tex => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); return f; };
  let [now, prev, from] = [0, 1, 2].map(() => { const tex = texture('NEAREST', 'NEAREST', 'CLAMP_TO_EDGE'); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, NU, NR, 0, gl.RGBA, gl.FLOAT, null); return { tex, fbo: target(tex) }; });
  const bent = texture('LINEAR', 'LINEAR', 'CLAMP_TO_EDGE'); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, BEND_W, BEND_H + 1, 0, gl.RED, gl.FLOAT, bend());
  const texes = {}, slant = gl.getExtension('EXT_texture_filter_anisotropic');
  const hang = (name, img) => { // pictures are colour, the noise is plain numbers
    texes[name] = texture('LINEAR_MIPMAP_LINEAR', 'LINEAR', name === 'noise' ? 'REPEAT' : 'MIRRORED_REPEAT');
    if (name === 'noise' && slant) gl.texParameteri(gl.TEXTURE_2D, slant.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    gl.texImage2D(gl.TEXTURE_2D, 0, name === 'noise' ? gl.RGBA8 : gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
  };
  for (const name in pics) if (ready[name]) hang(name, ready[name]); else pics[name].then(img => { hang(name, img); nudge(); }, e => console.error(e));
  const light = texture('LINEAR_MIPMAP_LINEAR', 'LINEAR', 'CLAMP_TO_EDGE'), lit = target(light), halo = texture('LINEAR', 'LINEAR', 'CLAMP_TO_EDGE'), lithalo = target(halo);
  gl.bindVertexArray(gl.createVertexArray());

  // Layout is read once per resize; scrolling only does arithmetic on it
  let vw, vh, top, aspect, gw, gh, budget = 1.25e6, fresh = true; // budget: pixels of gas
  function size() {
    const k = Math.min(devicePixelRatio, Math.sqrt(budget * SHARP / (vw * vh))), g = Math.min(k, Math.sqrt(budget / (vw * vh)));
    canvas.width = vw * k; canvas.height = vh * k; gw = Math.round(vw * g); gh = Math.round(vh * g);
    for (const [tex, w, h] of [[light, gw, gh], [halo, gw >> 2, gh >> 2]]) { gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R11F_G11F_B10F, w, h, 0, gl.RGB, gl.FLOAT, null); }
  }
  function measure() {
    vw = canvas.clientWidth; vh = canvas.clientHeight; aspect = vw / vh; top = header.offsetHeight / vh * 2; size();
    for (const s of SCENES) {
      const box = s.node.getBoundingClientRect(), held = s.node.querySelector('.pin'), pin = (held || s.node).getBoundingClientRect();
      const stage = s.node.querySelector('.stage'), st = stage.getBoundingClientRect(), words = s.node.querySelectorAll('h1 span, h2, p, dl > div');
      s.from = box.top + scrollY; s.to = Math.max(s.from, s.from + box.height - innerHeight); s.held = !!held;
      const x = (st.left + st.width / 2) / vw, y = (st.top - pin.top + st.height / 2) / vh, half = Math.min(st.height / vh, st.width / vh / s.need);
      s.stage = [(x * 2 - 1) * aspect, 1 - y * 2, half, st.width / vh / half];
      if (s.cues.length) { stage.style.setProperty('--u', half * vh / 2 + 'px'); stage.style.setProperty('--a', s.stage[3]); }
      s.words = [...words].map(e => { const c = e.getBoundingClientRect(); return [(c.left + c.width / 2) / vw * 2 - 1, (c.top - pin.top + c.height / 2) / vh * 2, c.width / vw, c.height / vh]; });
    }
    fresh = true; wake();
  }
  // Where the page is, in scenes: 2 is the second project, 2.5 halfway to the third
  function place() {
    const y = scrollY; let k = 0; while (k < SCENES.length - 1 && y >= SCENES[k + 1].from) k++;
    const s = SCENES[k], next = SCENES[k + 1];
    return next && y > s.to ? k + (y - s.to) / (next.from - s.to) : k;
  }

  let clock = 0, scene = calm.matches ? Math.round(place()) : place(), last = 0, raf = 0, quietFrames = 0, slow = 0, fading = 0, playing = !calm.matches;
  const lean = [0, 0], hand = [0, 0, 0], aim = { x: 0, y: 0, push: 0 };

  function frame(t) {
    raf = 0; const gap = Math.max(t - last, 0), dt = Math.min(gap / 1000, .1); last = t;
    // A slower machine gets fewer pixels, not fewer frames
    if (playing && gap < 200) { slow = slow * .96 + gap * .04; if (slow > 23 && clock > 3 && budget > 5e5) { budget *= .75; slow = 16; size(); } }
    const spot = place(), goal = calm.matches ? Math.round(spot) : spot;
    if (calm.matches) { if (goal !== scene && !fading) { canvas.style.opacity = 0; fading = setTimeout(() => { scene = Math.round(place()); fading = 0; canvas.style.opacity = ''; nudge(); }, 220); } }
    else scene = Math.abs(goal - scene) > 1.6 ? goal : scene + (goal - scene) * (1 - Math.exp(-dt * 7));
    if (Math.abs(goal - scene) < .0004) scene = goal;
    if (playing) clock += dt;
    const a = Math.min(Math.floor(scene), SCENES.length - 1), b = Math.min(a + 1, SCENES.length - 1), f = scene - a;
    SCENES.forEach((s, k) => {
      const near = Math.abs(scene - k);
      if (calm.matches) s.clock = s.rest || 0; else if (near > .62) s.clock = 0; else if (playing && near < .4) s.clock = (s.clock + dt) % (s.loop || 1e9);
      if (s.cues.length) words(s, near < .16);
    });
    header.classList.toggle('solid', spot % 1 > .01 || !!SCENES[Math.floor(spot)].shade);
    draw(SCENES[a], a, SCENES[b], b, f, dt);
    quietFrames = playing || scene !== goal ? 0 : quietFrames + 1;
    if (quietFrames < 60) wake();
  }
  function words(s, near) {
    const show = near ? s.cue(s.clock) : s.cues.map(() => 0);
    if (s.say) s.say(s.clock).forEach((w, i) => { const b = s.cues[i].lastChild; if (b.textContent !== w) b.textContent = w; });
    s.cues.forEach((c, i) => { if (c.state !== show[i]) { c.state = show[i]; c.classList.toggle('on', show[i] > 0); c.classList.toggle('now', show[i] === 2); } });
  }
  function draw(A, a, B, b, f, dt) {
    const follow = 1 - Math.exp(-dt * 3), T = clock + 20;
    lean[0] += (aim.x - lean[0]) * follow; lean[1] += (aim.y - lean[1]) * follow;
    hand[0] += (aim.x * aspect - hand[0]) * follow * 1.6; hand[1] += (aim.y - hand[1]) * follow * 1.6; aim.push *= Math.exp(-dt * 1.6); hand[2] += (aim.push - hand[2]) * follow;
    // Both scenes share one centre on the way, so the next one opens out of the heart of the last
    const g = ease(f), centre = [0, 1].map(i => A.stage[i] + (B.stage[i] - A.stage[i]) * g);
    const stage = [[...centre, A.stage[2] * (A.leave || 1) ** f, A.stage[3]], [...centre, B.stage[2] * (B.enter || 1) ** (1 - f), B.stage[3]]];
    const bind = (unit, tex) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); };
    const use = ({ p, at }, i) => { gl.useProgram(p); const S = i ? B : A; gl.uniform4fv(at.uAct, actOf(S, S.clock)); gl.uniform4fv(at.uStage, stage[i]); gl.uniform1f(at.uT, T); gl.uniform1f(at.uGo, i ? f - 1 : f); gl.uniform1f(at.uAspect, aspect); return at; };

    // 1. Where the stars are
    [now, prev] = [prev, now]; gl.disable(gl.BLEND); gl.viewport(0, 0, NU, NR); bind(1, null); bind(0, prev.tex);
    const shape = (i, part, into) => {
      const at = use(moves[i ? b : a], i); gl.bindFramebuffer(gl.FRAMEBUFFER, into.fbo);
      gl.uniform1i(at.uPrev, 0); gl.uniform1i(at.uFrom, 1); gl.uniform1i(at.uPart, part); gl.uniform1f(at.uMix, f); gl.uniform1f(at.uTravel, scene * .16 + clock * .0022);
      gl.uniform3fv(at.uHand, hand); gl.uniform1f(at.uKeep, fresh || calm.matches ? 0 : Math.exp(-dt * 11)); gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    if (f) { shape(0, 0, from); bind(1, from.tex); shape(1, 2, now); } else shape(0, 1, now);
    fresh = false;

    // 2. All the soft light: gas and far galaxies
    gl.bindFramebuffer(gl.FRAMEBUFFER, lit); gl.viewport(0, 0, gw, gh); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    bind(3, texes.noise); bind(4, bent);
    const [, , out0, out1] = A.fades || [0, 0, .3, .9], [in0, in1] = B.fades || [.25, .8];
    [[a, A, 1 - seg(f, out0, out1)], [b, B, f && seg(f, in0, in1)]].forEach(([k, S, fade], i) => {
      if (!fade || (S.pic && !texes[S.pic])) return;
      const cloud = (prog, draw) => { const at = use(prog, i); gl.uniform1i(at.uPic, 2); gl.uniform1i(at.uNoise, 3); gl.uniform1i(at.uBend, 4); gl.uniform1f(at.uFade, fade); gl.uniform3f(at.uPort, ...(i && b === 4 ? port(A, f) : [0, 0, 1e4])); draw(); };
      if (S.pic) bind(2, texes[S.pic]);
      if (k === 6) cloud(field, () => gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 48)); else cloud(gases[k], () => gl.drawArrays(gl.TRIANGLES, 0, 3));
    });
    gl.disable(gl.BLEND); bind(0, light); gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, lithalo); gl.viewport(0, 0, gw >> 2, gh >> 2); const h = use(bloom, 0); gl.uniform1i(h.uLight, 0); gl.uniform2f(h.uSize, gw >> 2, gh >> 2); gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 3. Develop it onto the screen, then the stars on top
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); bind(1, halo);
    const y = scrollY, words = [A, B].flatMap(({ words, from, to, held }) => { const top = (held ? Math.min(Math.max(from, y), to) - y : from - y) / vh * 2; return words.map(w => [w[0], 1 - w[1] - top, w[2], w[3]]); });
    while (words.length < WORDS) words.push([9, 9, 0, 0]);
    const dim = at => { gl.uniform1f(at.uTop, top); gl.uniform4fv(at['uWords[0]'], words.slice(0, WORDS).flat()); gl.uniform1f(at.uDim, (A.uDim ?? 1) * (1 - f) + (B.uDim ?? 1) * f); };
    const d = use(dev, 0); dim(d); gl.uniform1i(d.uLight, 0); gl.uniform1i(d.uGlow, 1); gl.drawArrays(gl.TRIANGLES, 0, 48 * 27 * 6);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); bind(0, now.tex);
    const s = use(star, 0); dim(s); gl.uniform1i(s.uPos, 0); gl.uniform1f(s.uTall, Math.sqrt(canvas.width * canvas.height)); gl.uniform2fv(s.uLean, lean); gl.drawArrays(gl.POINTS, 0, NU * NR);
  }
  // The far end of the wormhole as a circle on screen: the next scene shows only inside it. Mirrors bore() in the shader.
  function port(A, f) {
    const smooth = (a, b, x) => (x = Math.min(Math.max((x - a) / (b - a), 0), 1), x * x * (3 - 2 * x)), half = A.stage[2], e = smooth(0, .45, f), g = ease(f);
    const z = (6 / half + .3) * smooth(.12, .86, f) ** 2 * half, at = [0, 1].map(i => (A.stage[i] + (SCENES[4].stage[i] - A.stage[i]) * g) * (1 - e));
    return [...at, z < 5.97 ? .17 * half * 6 / (6 - z) : 1e4];
  }

  function wake() { if (!raf && !document.hidden) { raf = requestAnimationFrame(frame); } }
  const nudge = () => { quietFrames = 0; if (!raf) last = performance.now(); wake(); };
  addEventListener('scroll', nudge, { passive: true });
  addEventListener('resize', measure);
  document.addEventListener('visibilitychange', nudge);
  document.fonts.addEventListener('loadingdone', measure);
  if (matchMedia('(pointer: fine)').matches) addEventListener('pointermove', e => {
    if (calm.matches) return;
    aim.push = Math.min(.5, aim.push + Math.hypot(e.movementX, e.movementY) * .0022);
    aim.x = e.clientX / vw * 2 - 1; aim.y = 1 - e.clientY / vh * 2; nudge();
  }, { passive: true });
  const setPlaying = on => { playing = on; toggle.classList.toggle('paused', !on); toggle.setAttribute('aria-label', on ? 'Pause motion' : 'Play motion'); nudge(); };
  toggle.addEventListener('click', () => setPlaying(!playing));
  const still = () => { toggle.hidden = calm.matches; setPlaying(!calm.matches); measure(); };
  calm.addEventListener('change', still);
  canvas.addEventListener('webglcontextlost', () => { cancelAnimationFrame(raf); raf = -1; plain(); });
  last = performance.now(); still(); root.classList.add('ready', 'go');
}

const copy = document.getElementById('copy'), copied = document.getElementById('copied');
if (navigator.clipboard) {
  copy.hidden = false;
  copy.addEventListener('click', () => navigator.clipboard.writeText(copy.dataset.email).then(() => 'Address copied.', () => 'Couldn’t copy. Select the address above instead.').then(t => { copied.textContent = t; }));
}
