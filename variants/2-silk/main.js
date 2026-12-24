// One sheet of silk, always the same 12 strips. Pass 1 works out where every point of it is (two shapes mixed by scroll,
// trailing a little behind the last frame), pass 2 draws it from the light for shadows, pass 3 shades it as satin.
const NU = 320, NV = 15, STRIPS = 12, NR = NV * STRIPS, MAP = 1024, WORDS = 16;

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
const int NU=${NU}, NV=${NV}, STRIPS=${STRIPS}, WORDS=${WORDS}; const float PI=3.14159265;
// smoothstep that may also run downhill
float ramp(float a,float b,float x){ x=clamp((x-a)/(b-a),0.,1.); return x*x*(3.-2.*x); }`;

const SHAPES = `
uniform float uT, uOpen;
float sq(float x){ return x*x; }
float bell(float x,float s){ return exp(-sq(x/s)); }
float drift(float x,float y){ return .5*sin(x*1.7+1.4*sin(y*1.3+x*.6))+.5*sin(x*.8-y*1.9+1.3); }
// Cloth folds: round ridges, tight valleys, uneven on purpose. n is how many cross the sheet.
float folds(float v,float u,float n){
  float x=v*n+.8*drift(u*2.2+v*2.,uT*.12)+.35*sin(v*n*.7+2.+u*1.5);
  float fine=sqrt(sq(sin(x*2.63*PI+2.*drift(u*3.,v*n)))+.06)-.6; // small creases riding on the big ones
  return (sqrt(sq(sin(x*PI))+.03)-.6)*(.7+.3*sin(v*n*2.3+1.))+.16*fine*(.5+.5*sin(v*n*1.7+u*4.));
}
vec3 bez(vec3 a,vec3 b,vec3 c,vec3 d,float u){ float k=1.-u; return k*k*k*a+3.*k*k*u*b+3.*k*u*u*c+u*u*u*d; }
vec3 dbez(vec3 a,vec3 b,vec3 c,vec3 d,float u){ float k=1.-u; return k*k*(b-a)+2.*k*u*(c-b)+u*u*(d-c); }
// A point on a ribbon running along d through c: s across it, rolled about its own line, h off its face.
vec3 ribbon(vec3 c,vec3 d,float s,float roll,float h){
  d=normalize(d); vec3 n=normalize(vec3(-d.y,d.x,1e-4)), w=n*cos(roll)+cross(d,n)*sin(roll);
  return c+w*s+cross(d,w)*h;
}
vec3 turn(vec3 p,float yaw,float pitch){
  p.xz=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*p.xz; p.yz=mat2(cos(pitch),sin(pitch),-sin(pitch),cos(pitch))*p.yz; return p;
}

vec4 hero(float u,float V,float asp){
  vec3 a=vec3(-.02*asp,1.75,-.9), b=vec3(-.02*asp,.1,.2), c=vec3(.42*asp,.35,.9), d=vec3(1.2*asp,-1.35,.1);
  float open=ramp(0.,1.,uOpen*1.7-.7*u), w=mix(.42,2.3,ramp(.0,.85,u))*mix(.012,1.,open);
  float h=folds(V,u,7.)*mix(.1,.17,ramp(0.,.6,u))*open;
  return vec4(ribbon(bez(a,b,c,d,u),dbez(a,b,c,d,u),(V-.42)*w,-.25+.75*sin(u*3.4-.2)+.1*sin(uT*.3+u*3.),h),.95*ramp(.15,.02,V)*ramp(.06,.3,u)*ramp(.62,.4,u)*open);
}
vec4 stairs(float u,float V,vec4 act){
  // Down and forward take turns: it hangs, lies on three steps, and hangs again
  float p=u*4.6-1.3, c=clamp(p,-.5,2.5), S=sin(2.*PI*c)/(2.*PI)*1.08, fall=.5-.5*cos(2.*PI*c);
  float s=(V-.5)*(1.7+.2*c), h=folds(V,u*1.4,8.)*(.028+.06*fall);
  vec3 q=vec3(s+.1*sin(p*1.7+.4),(-(c-S)-2.*(p-c)+1.)*.56+h*(1.-fall),(c+S-1.)*.62+h*fall);
  return vec4(turn(q,.52,.36),bell(p-act.x+1.02,.34)*ramp(.3,.9,act.x)*act.y);
}
vec4 rivals(int i,float q,float u,float asp,vec4 act){
  if(i>9){
    float a=u*2.*PI, s=(float(i-10)+q)/2.-.5; vec3 r=vec3(s*.17,cos(a)*.3,sin(a)*.3);
    return vec4(turn(r,.8,.12)+vec3(0,.02,0),act.x);
  }
  float s=(float(i%5)+q)/5.-.5, L=asp+.5;
  if(i<5){ // through the ring, gathered by it, and open again on the far side
    float x=mix(-L,mix(-.75,.95,act.x),u), y=.02+.42*sq(x/L)*sin(-x*1.1)*3.+.05*sin(uT*.3+x*2.), near=ramp(.03,1.05,abs(x));
    vec3 c=vec3(x,y-.16*ramp(.2,1.,x),.3*sin(x*1.6)), d=vec3(1.,-.5*x/L-.2*ramp(.2,1.,x),.45*cos(x*1.6));
    return vec4(ribbon(c,d,s*mix(.24,1.25,near),.28*sin(x*2.1+uT*.2),folds(s+.5,x*.5,5.)*mix(.05,.12,near)),act.x*bell(x-.35,.62)*ramp(-.35,.1,x));
  }
  vec3 a=vec3(L,.95,-.6), b=mix(vec3(.75*asp,1.,.2),vec3(.62*asp,1.05,.3),act.z), c=mix(vec3(.95,.7,.4),vec3(.22,.45,.9),act.z), d=mix(vec3(.42,.42,.35),vec3(.68*asp,-.55,.6),act.z);
  float k=mix(.4,1.,act.y)*u;
  return vec4(ribbon(bez(a,b,c,d,k),dbez(a,b,c,d,k),s*mix(.95,.6,k),.3+.6*sin(k*2.5+.5)+act.z*.9*k,folds(s+.5,k+3.,5.)*.08),0);
}
vec4 relay(float u,float V,float asp,vec4 act){
  float x=(u-.5)*2.3*asp, f=u-act.x, turnover=2.*PI*ramp(.13,-.13,f);
  vec3 c=vec3(x,.16*sin(u*5.+.6)+.05*sin(uT*.4+u*7.)-.02,.25*sin(u*4.)), d=vec3(2.3*asp,.8*cos(u*5.+.6),cos(u*4.));
  float h=folds(V,u*2.,4.)*.075*(1.-.6*bell(f,.12));
  return vec4(ribbon(c,d,(V-.5)*.86,.3+.25*sin(u*3.+uT*.25)+turnover,h),bell(f+.03,.1)*act.y);
}
vec4 loom(int i,float q,float u,vec4 act){
  float P=.31, A=.05; vec3 p; float warm=0.;
  if(i<6){
    float n=float(i), y=mix(1.5,-1.25,u), x=(n-2.5)*P, free=ramp(-.02,-.5,y);
    float z=A*cos(PI*((.98-y)/P+n))*(1.-ramp(.02,-.12,y));
    p=vec3(x+(q-.5)*.25*(1.-.35*free*u)+free*.12*sin(n*2.3+u*5.+uT*.35),y,z+free*.3*sin(n*1.7+u*4.-uT*.3)+.02*folds(q,y*.7+n,3.));
  } else {
    float n=float(i-6), y=.98-n*P, end=n<3.?1.35+.12*sin(n*3.):n<4.?mix(-1.0,1.35,act.x):-1.1+.05*n, x=mix(-1.9-.2*n,end,u);
    float loose=ramp(-.98,-1.7,x), z=-A*cos(PI*(x/P+2.5+n));
    p=vec3(x,y+(q-.5)*.25,z*(1.-loose)+.02*folds(q,x*.7+n,3.)+loose*.35*sin(n*2.+uT*.3+x*2.));
    p.y-=loose*loose*(.2+.15*n);
    if(i==9) warm=1.;
  }
  p.x=-p.x; return vec4(turn(p,.42,-.5),warm);
}
// The side of a face, brow to chin, as how far it reaches out at height y
float profile(float y){
  float x=.16*bell(y-.42,.42)-.05*bell(y-.2,.085), n=clamp((.24-y)/.3,0.,1.);
  x+=(.05+.2*n)*ramp(.27,.05,y)*ramp(-.135,-.075,y);
  x+=.10*bell(y+.235,.06)+.085*bell(y+.365,.06)-.035*bell(y+.298,.022)+.13*bell(y+.6,.13)+.05*bell(y+.3,.3);
  return x-.42*ramp(-.68,-1.,y)-.35*ramp(.7,1.3,y);
}
vec4 duet(int i,float q,float u,float asp,vec4 act){
  float side=i<6?-1.:1., n=float(i), s=i<6?(n+q)/6.:1.-(n-6.+q)/6.;
  float y=1.3-2.6*u, says=side<0.?act.x:act.y, gap=min(asp*.52,1.2)-.03*says, far=asp+.45, near=ramp(.45,1.,s);
  // Only the last of the cloth takes the outline of a face; the rest hangs as a curtain behind it
  float x=mix(far,gap,pow(s,.8))-profile(y)*near*near, cheek=.5*sqrt(max(1.-sq(s*.985),0.));
  float z=cheek+(1.-near)*.13*folds(s*1.1,u*.8+side,4.)+.035*folds(s*2.2+profile(y)*.5,u+side,4.)*near*(1.-ramp(.9,1.,s));
  return vec4(vec3(side*x,y,z-.3+.02*sin(uT*.4+side+y)),says*ramp(.45,1.,s)*(.35+.65*bell(y+.22,.5))-.75*ramp(.45,0.,s)-ramp(-.75,-1.2,y));
}
vec4 still(float u,float V,float asp){
  float x=(u-.5)*2.6*asp, y=-.95+(V-.5)*1.3+.28*sin(u*4.2+.5)+.05*sin(uT*.25+u*4.);
  return vec4(x,y,folds(V,u*1.6,4.)*.16+.2*sin(u*5.+V*2.),0);
}
vec4 letter(float u,float V,float asp){
  vec3 a=vec3(-1.3*asp,.3,-.8), b=vec3(-.35*asp,1.6,.4), c=vec3(.3*asp,-.7,.7), d=vec3(1.25*asp,1.0,-.4);
  float w=mix(.9,1.5,sin(u*PI));
  return vec4(ribbon(bez(a,b,c,d,u),dbez(a,b,c,d,u),(V-.5)*w,.5+.9*sin(u*3.+2.)+.12*sin(uT*.3+u*3.),folds(V,u,5.)*.13),ramp(.52,.86,u+.12*V));
}`;
// How to call each one, in scene order. Every shape gets its own small program: one with all eight compiles for seconds.
const CALLS = ['hero(u,V,asp)', 'stairs(u,V,act)', 'rivals(i,q,u,asp,act)', 'relay(u,V,asp,act)', 'loom(i,q,u,act)', 'duet(i,q,u,asp,act)', 'still(u,V,asp)', 'letter(u,V,asp)'];

// Between two scenes the first shape is drawn on its own (uPart 0) and the second is mixed over it (uPart 2); at rest there is only one (uPart 1)
const move = call => HEAD + SHAPES + `
uniform sampler2D uPrev, uFrom; uniform int uPart; uniform vec4 uAct, uStage; uniform float uMix, uKeep; uniform vec3 uHand;
out vec4 o;
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy); int i=c.y/NV; float q=float(c.y%NV)/float(NV-1), u=float(c.x)/float(NU-1), V=(float(i)+q)/float(STRIPS), asp=uStage.w; vec4 act=uAct;
  vec4 p=${call}; p.xyz=p.xyz*uStage.z+vec3(uStage.xy,0);
  if(uPart==0){ o=p; return; }
  if(uPart==2){
    float m=ramp(0.,1.,uMix*1.5-.5*(.7*u+.3*V));
    p=mix(texelFetch(uFrom,c,0),p,m); p.z+=sin(m*PI)*.3*sin(u*4.+V*4.);
  }
  p.z+=uHand.z*exp(-dot(p.xy-uHand.xy,p.xy-uHand.xy)*7.);
  o=mix(p,texelFetch(uPrev,c,0),uKeep);
}`;

const GRID = HEAD + `
uniform sampler2D uPos; uniform mat3 uSun; uniform float uAspect, uDim, uTop; uniform vec4 uWords[WORDS];
vec3 at(int x,int y){ return texelFetch(uPos,ivec2(x,y),0).xyz; }
vec3 inSun(vec3 p){ p=p*uSun; return vec3(p.xy/2.9,-p.z/4.); }`;

const SHADE_V = GRID + `
out vec3 vP, vN, vD, vSun; out vec3 vS; out float vCap; // vS: along, across, warm
// How bright the cloth may get here. Behind words it stays dark enough to read over, whatever it does.
float ceiling(vec2 p){
  float k=min(uDim,mix(.34,1.,ramp(uTop*.75,uTop*1.9,1.-p.y))); // the header sits on the top edge
  for(int i=0;i<WORDS;i++) k=min(k,ramp(0.,.42,length(max(abs(p-uWords[i].xy)-uWords[i].zw,0.)*vec2(uAspect,1.))));
  return exp(-3.2*(1.-k));
}
void main(){
  int x=gl_VertexID%NU, y=gl_VertexID/NU, j=y%NV; vec4 p=texelFetch(uPos,ivec2(x,y),0); vec3 P=p.xyz;
  vec3 du=x==0?4.*at(1,y)-3.*P-at(2,y):x==NU-1?3.*P-4.*at(x-1,y)+at(x-2,y):at(x+1,y)-at(x-1,y);
  vec3 dv=j==0?4.*at(x,y+1)-3.*P-at(x,y+2):j==NV-1?3.*P-4.*at(x,y-1)+at(x,y-2):at(x,y+1)-at(x,y-1);
  vP=P; vD=du; vN=normalize(cross(du,dv)); float nl=dot(vN,uSun[2]); vSun=inSun(P+vN*sign(nl)*(.012+.045*(1.-abs(nl))))*.5+.5;
  vS=vec3(float(x)/float(NU-1),(float(y/NV)+float(j)/float(NV-1))/float(STRIPS),p.w);
  gl_Position=vec4(P.x/uAspect,P.y,-P.z*.22,1.-P.z/6.); vCap=ceiling(gl_Position.xy/gl_Position.w);
}`;

const SUN_V = GRID + `void main(){ gl_Position=vec4(inSun(at(gl_VertexID%NU,gl_VertexID/NU)),1); }`;

const LIGHT = `
uniform vec2 uSize; uniform vec3 uGlow; uniform float uT;
float sq(float x){ return x*x; }
float hash(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float thread(vec2 p){ vec2 i=floor(p), f=p-i; f*=f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y)-.5; }
float dither(){ return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5; }
vec3 ground(){ vec2 d=(gl_FragCoord.xy/uSize-uGlow.xy)*vec2(uSize.x/uSize.y,1.); return vec3(.0008,.0006,.0030)+vec3(.0012,.0013,.0125)*exp(-dot(d,d)/uGlow.z); }`;

const SHADE_F = HEAD + LIGHT + `
in vec3 vP, vN, vD, vSun; in vec3 vS; in float vCap; uniform mat3 uSun; uniform sampler2DShadow uMap; uniform vec2 uLean; uniform float uLamp; out vec4 o;
float shadow(){
  float a=dither()*6.283, s=0.; mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a));
  const vec2 tap[7]=vec2[7](vec2(.05,.1),vec2(.9,-.1),vec2(.45,.8),vec2(-.45,.75),vec2(-.95,-.05),vec2(-.4,-.8),vec2(.5,-.75));
  for(int i=0;i<7;i++) s+=texture(uMap,vSun+vec3(r*tap[i]*.007,-.004));
  return s/7.;
}
void main(){
  vec3 E=normalize(vec3(0,0,6)-vP), N=normalize(vN); float face=sign(dot(N,E)); N*=face;
  vec3 T=normalize(vD-N*dot(N,vD)), B=cross(N,T);
  // Threads: noise pulled out along the ribbon, faded before it gets finer than a pixel
  float px=fwidth(vS.y), slub=thread(vec2(vS.y*620.,vS.x*22.))*ramp(.0021,.0008,px)+thread(vec2(vS.y*210.,vS.x*9.))*ramp(.006,.0024,px);
  N=normalize(N+B*slub*.045);
  vec3 L=uSun[2], H=normalize(L+E), R=reflect(-E,N);
  float nl=dot(N,L), sh=shadow(), ne=max(dot(N,E),0.), lit=ramp(-.05,1.,nl); lit*=lit*mix(.06,1.,sh);
  // Satin: the highlight is tight along the thread and wide across it
  float nh=max(dot(N,H),.05), sat=exp(-(sq(dot(T,H)/.26)+sq(dot(B,H)/.3))/(nh*nh))*sh*vCap*(1.+.7*slub);
  // A dark studio: one long light overhead, one narrow one on the right, seen softly in the cloth
  float over=ramp(.45,1.,dot(R,normalize(vec3(-.55+uLean.x*.3,.8+uLean.y*.3,.25)))), slit=sq(ramp(.55,1.,dot(R,normalize(vec3(.85,.2,.5)))))*vCap;
  float rim=pow(1.-ne,4.), along=.5+.5*sin(vS.x*5.+vS.y*2.4+uT*.12);
  vec3 deep=mix(vec3(.010,.006,.05),vec3(.006,.012,.07),along), mid=mix(vec3(.10,.045,.62),vec3(.02,.14,1.),along), pale=vec3(.6,.72,1.);
  vec3 col=deep+mid*(lit*.72+over*.5*mix(.25,1.,sh)+slit*.16+.012)+pale*(sat*sat*.8+over*over*sat*.9)+mid*rim*.3;
  // Light coming through the cloth from behind keeps the folds from going flat
  col+=mix(vec3(.16,.03,.5),vec3(.02,.12,.62),along)*sq(max(dot(N,normalize(vec3(.62,-.5,.5))),0.))*.2;
  // The warm light: a low lamp on the right that only catches edges, and whatever the scene marks as happening now
  float near=ramp(.1,.95,1.+log(vCap)/3.2); // dimmed orange is brown, so close to words it stays blue
  float lamp=pow(max(dot(N,normalize(vec3(.9,-.42,.05))),0.),4.)*mix(.35,1.,sh)*uLamp*near;
  vec3 ember=mix(vec3(.9,.07,.05),vec3(1.15,.22,.06),ramp(0.,.5,lit+over*.4));
  col=col*(1.-.8*lamp)+ember*lamp*.6;
  float w=clamp(vS.z,0.,1.)*near;
  vec3 hot=vec3(.055,.006,.014)+ember*(lit*.62+over*.35*mix(.25,1.,sh)+slit*.2+.02)+vec3(1.,.62,.36)*(sat*sat*.75+over*over*sat*.7)+ember*rim*.4;
  // Blue leaves before the ember arrives, or the two mix to mauve
  col=col*sq(1.-w)+hot*w*w*(1.+.4*w*(1.-w));
  if(face<0.) col*=.5;
  col=1.-exp(-col*1.55);
  col/=1.+dot(col,vec3(.21,.72,.07))*(1./vCap-1.);
  col=mix(max(col,ground()),ground(),clamp(-vS.z,0.,1.));
  o=vec4(pow(col,vec3(1./2.2))+dither()/255.,1);
}`;

const BACK_F = HEAD + LIGHT + `
out vec4 o;
void main(){ o=vec4(pow(ground(),vec3(1./2.2))+dither()/255.,1); }`;
const FULL_V = HEAD + `void main(){ gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0,1); }`;
const NONE_F = HEAD + `void main(){}`;

// What each scene acts out, as a function of seconds since it came into view. Values go to the shape as `act`;
// `cue` says which words show (0 hidden, 1 shown, 2 happening now), `say` what they read. `need` is the half-width a shape wants per unit of height.
const ease = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (x * 6 - 15) + 10);
const seg = (t, a, b) => ease((t - a) / (b - a));
const STATES = ['Placed', 'Confirmed', 'Shipped', 'Delivered'];
const SCENES = [
  { need: .5, uLamp: 1 },
  { need: 1.15, loop: 10, rest: 6.5, act: t => [seg(t, .5, 1.5) + seg(t, 2.1, 3.3) + seg(t, 4, 5.2), 1 - seg(t, 8.6, 9.6), 0, 0],
    cue: t => { const n = t < .7 ? 0 : t < 2.6 ? 1 : t < 4.5 ? 2 : 3, on = t < 9; return [1, 2, 3].map(k => !on || k > n ? 0 : k === n ? 2 : 1); } },
  { need: 1.1, loop: 12, rest: 8, act: t => { const back = 1 - seg(t, 10.2, 11.6); return [seg(t, .4, 2.4) * back, seg(t, 1.2, 3.2) * back, seg(t, 3.6, 5.8) * back, 0]; },
    cue: t => t > 10.4 ? [0, 0, 0] : [t > 2 ? 2 : 0, t > 3.4 && t < 5.4 ? 1 : 0, t > 5.6 ? 1 : 0] },
  { need: 1, loop: 14, rest: 1.35, act: t => [-.25 + 1.5 * seg(t % 3.5, .3, 3.1), 1, 0, 0],
    cue: t => { const p = t % 3.5; return [p > .5 && p < 1.4 ? 2 : 1, p > 2.4 && p < 3.4 ? 2 : 1]; },
    say: t => { const n = Math.floor(t / 3.5), p = t % 3.5; return [n + (p > .5), n + (p > 2.4)].map(k => STATES[k % 4]); } },
  { need: 1.15, loop: 11, rest: 4.2, act: t => [seg(t, .6, 5.2) * (1 - seg(t, 8, 10.6)), 0, 0, 0] },
  { need: 1, loop: 9, rest: 2, act: t => [seg(t, .6, 1.6) * (1 - seg(t, 3.6, 4.6)), seg(t, 4.4, 5.4) * (1 - seg(t, 7.6, 8.6)), 0, 0] },
  { need: 1, uDim: .42, shade: true },
  { need: 1, uLamp: .7 },
];
const actOf = (s, t) => s.act ? s.act(t) : [0, 0, 0, 0];

const root = document.documentElement, canvas = document.getElementById('silk'), toggle = document.getElementById('motion'), header = document.querySelector('header');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const nodes = [...document.querySelectorAll('[data-scene]')].sort((a, b) => a.dataset.scene - b.dataset.scene);
SCENES.forEach((s, k) => { s.node = nodes[k]; s.cues = [...nodes[k].querySelectorAll('.cue')]; s.clock = 0; });

const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
const plain = why => { root.classList.remove('live'); toggle.hidden = true; if (why) console.error(why); };
if (gl && gl.getExtension('EXT_color_buffer_float')) start(); else plain();

// Compiling takes a moment, so hand all the programs over at once and come back when the driver is done
function start() {
  const asked = performance.now(), built = [[SUN_V, NONE_F], [SHADE_V, SHADE_F], [FULL_V, BACK_F], ...CALLS.map(call => [FULL_V, move(call)])].map(pair => {
    const p = gl.createProgram();
    pair.forEach((src, i) => { const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); });
    gl.linkProgram(p); return p;
  });
  const later = gl.getExtension('KHR_parallel_shader_compile');
  (function check() {
    if (later && !built.every(p => gl.getProgramParameter(p, later.COMPLETION_STATUS_KHR))) return setTimeout(check, 30);
    try {
      run(performance.now() - asked > 750, ...built.map(p => {
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) + gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join(''));
        const at = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; at[n] = gl.getUniformLocation(p, n); }
        return { p, at };
      }));
    } catch (e) { plain(e); }
  })();
}

function run(late, sun, shade, back, ...moves) {
  const texture = (fmt, w, h, from, type, filter) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, fmt, w, h, 0, from, type, null);
    for (const k of ['MIN_FILTER', 'MAG_FILTER']) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], filter);
    for (const k of ['WRAP_S', 'WRAP_T']) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl.CLAMP_TO_EDGE);
    return t;
  };
  const target = (slot, tex) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, slot, gl.TEXTURE_2D, tex, 0); return f; };
  let [now, prev, from] = [0, 1, 2].map(() => { const tex = texture(gl.RGBA32F, NU, NR, gl.RGBA, gl.FLOAT, gl.NEAREST); return { tex, fbo: target(gl.COLOR_ATTACHMENT0, tex) }; });
  const map = texture(gl.DEPTH_COMPONENT24, MAP, MAP, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  const mapFbo = target(gl.DEPTH_ATTACHMENT, map); gl.drawBuffers([gl.NONE]);

  const index = new Uint32Array(STRIPS * (NV - 1) * (NU - 1) * 6); let n = 0;
  for (let y = 0; y < NR; y++) if (y % NV < NV - 1) for (let x = 0; x < NU - 1; x++) { const a = y * NU + x; index.set([a, a + 1, a + NU, a + 1, a + NU + 1, a + NU], n); n += 6; }
  gl.bindVertexArray(gl.createVertexArray()); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);

  // Layout is read once per resize; scrolling only does arithmetic on it
  let vw, vh, top, aspect, budget = 1.25e6, fresh = true;
  function size() { const k = Math.min(devicePixelRatio, Math.sqrt(budget / (vw * vh))); canvas.width = vw * k; canvas.height = vh * k; }
  function measure() {
    vw = canvas.clientWidth; vh = canvas.clientHeight; aspect = vw / vh; top = header.offsetHeight / vh * 2; size();
    for (const s of SCENES) {
      const box = s.node.getBoundingClientRect(), held = s.node.querySelector('.pin'), pin = (held || s.node).getBoundingClientRect();
      const stage = s.node.querySelector('.stage'), st = stage.getBoundingClientRect(), words = s.node.querySelectorAll('h1 span, h2, p, dl > div');
      s.from = box.top + scrollY; s.to = Math.max(s.from, s.from + box.height - innerHeight); s.held = !!held;
      const x = (st.left + st.width / 2) / vw, y = (st.top - pin.top + st.height / 2) / vh, half = Math.min(st.height / vh, st.width / vh / s.need);
      s.stage = [(x * 2 - 1) * aspect, 1 - y * 2, half, st.width / vh / half];
      if (s.cues.length) { stage.style.setProperty('--u', half * vh / 2 + 'px'); stage.style.setProperty('--a', s.stage[3]); }
      s.glow = [x, 1 - y, Math.max(.12, half * half * .9)];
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

  let clock = 0, opened = 0, scene = calm.matches ? Math.round(place()) : place(), last = 0, raf = 0, quietFrames = 0, slow = 0, fading = 0, playing = !calm.matches;
  const lean = [0, 0], hand = [0, 0, 0], aim = { x: 0, y: 0, push: 0 };
  const sunDir = [-.58, .6, .55], len = Math.hypot(...sunDir), d = sunDir.map(v => v / len);
  const r = [d[2], 0, -d[0]].map(v => v / Math.hypot(d[0], d[2])), up = [d[1] * r[2] - d[2] * r[1], d[2] * r[0] - d[0] * r[2], d[0] * r[1] - d[1] * r[0]];
  const basis = new Float32Array([...r, ...up, ...d]);

  function frame(t) {
    raf = 0; const gap = Math.max(t - last, 0), dt = Math.min(gap / 1000, .1); last = t; opened += Math.min(gap / 1000, .3);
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
    const follow = 1 - Math.exp(-dt * 3);
    lean[0] += (aim.x - lean[0]) * follow; lean[1] += (aim.y - lean[1]) * follow;
    hand[0] += (aim.x * aspect - hand[0]) * follow * 1.6; hand[1] += (aim.y - hand[1]) * follow * 1.6; aim.push *= Math.exp(-dt * 1.6); hand[2] += (aim.push - hand[2]) * follow;
    gl.disable(gl.DEPTH_TEST);

    [now, prev] = [prev, now];
    const shape = (k, S, part, into) => {
      const { p, at } = moves[k]; gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, into.fbo);
      gl.uniform1i(at.uPrev, 0); gl.uniform1i(at.uFrom, 1); gl.uniform1i(at.uPart, part); gl.uniform1f(at.uT, clock + 20); gl.uniform1f(at.uOpen, calm.matches ? 1 : ease(opened / 1.9));
      gl.uniform4fv(at.uAct, actOf(S, S.clock)); gl.uniform4fv(at.uStage, S.stage); gl.uniform1f(at.uMix, f);
      gl.uniform3fv(at.uHand, hand); gl.uniform1f(at.uKeep, fresh || calm.matches ? 0 : Math.exp(-dt * 9));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    gl.viewport(0, 0, NU, NR);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, prev.tex);
    if (f) { shape(a, A, 0, from); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, from.tex); gl.activeTexture(gl.TEXTURE0); shape(b, B, 2, now); }
    else shape(a, A, 1, now);
    fresh = false;

    gl.enable(gl.DEPTH_TEST); gl.bindTexture(gl.TEXTURE_2D, now.tex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, mapFbo); gl.viewport(0, 0, MAP, MAP); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(sun.p);
    gl.uniform1i(sun.at.uPos, 0); gl.uniformMatrix3fv(sun.at.uSun, false, basis);
    gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, 0);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, map);
    const y = scrollY, words = [A, B].flatMap(({ words, from, to, held }) => { const top = (held ? Math.min(Math.max(from, y), to) - y : from - y) / vh * 2; return words.map(w => [w[0], 1 - w[1] - top, w[2], w[3]]); });
    while (words.length < WORDS) words.push([9, 9, 0, 0]);
    for (const { p, at } of [shade, back]) { gl.useProgram(p); gl.uniform2f(at.uSize, canvas.width, canvas.height); gl.uniform3fv(at.uGlow, A.glow.map((v, i) => v + (B.glow[i] - v) * f)); }
    gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
    const s = shade.at; gl.useProgram(shade.p); gl.uniform4fv(s['uWords[0]'], words.slice(0, WORDS).flat()); for (const [name, d] of [['uDim', 1], ['uLamp', 0]]) gl.uniform1f(s[name], (A[name] ?? d) * (1 - f) + (B[name] ?? d) * f);
    gl.uniform1i(s.uPos, 0); gl.uniform1i(s.uMap, 1); gl.uniform1f(s.uT, clock + 20); gl.uniform1f(s.uAspect, aspect); gl.uniform1f(s.uTop, top); gl.uniform2fv(s.uLean, lean); gl.uniformMatrix3fv(s.uSun, false, basis);
    gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, 0);
  }

  function wake() { if (!raf && !document.hidden) { raf = requestAnimationFrame(frame); } }
  const nudge = () => { quietFrames = 0; if (!raf) last = performance.now(); wake(); };
  addEventListener('scroll', nudge, { passive: true });
  addEventListener('resize', measure);
  document.addEventListener('visibilitychange', nudge);
  document.fonts.addEventListener('loadingdone', measure);
  if (matchMedia('(pointer: fine)').matches) addEventListener('pointermove', e => {
    if (calm.matches) return;
    aim.push = Math.min(.22, aim.push + Math.hypot(e.movementX, e.movementY) * .0012);
    aim.x = e.clientX / vw * 2 - 1; aim.y = 1 - e.clientY / vh * 2; nudge();
  }, { passive: true });
  const setPlaying = on => { playing = on; toggle.classList.toggle('paused', !on); toggle.setAttribute('aria-label', on ? 'Pause motion' : 'Play motion'); nudge(); };
  toggle.addEventListener('click', () => setPlaying(!playing));
  const still = () => { toggle.hidden = calm.matches; setPlaying(!calm.matches); measure(); };
  calm.addEventListener('change', still);
  canvas.addEventListener('webglcontextlost', () => { cancelAnimationFrame(raf); raf = -1; plain(); });
  if (late) opened = 9; // the still is already on screen, so skip the opening
  last = performance.now(); still(); root.classList.add('ready');
}

const copy = document.getElementById('copy'), copied = document.getElementById('copied');
if (navigator.clipboard) {
  copy.hidden = false;
  copy.addEventListener('click', () => navigator.clipboard.writeText(copy.dataset.email).then(() => 'Address copied.', () => 'Couldn’t copy. Select the address above instead.').then(t => { copied.textContent = t; }));
}
