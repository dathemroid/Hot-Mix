// HOT MIX: everything that burns, flies or falls apart. Particles move on the graphics chip (written once, never touched again);
// wreckage, cones and barrels are real rigid bodies.
window.FX = (() => {
'use strict';
const T = THREE, { U, NOISE, Crowd, ROW, Build, machineMat, lin } = GFX, { sin, cos, PI, min, max, abs, hypot, sqrt, random } = Math;
const rnd = (a = 1, b) => b === undefined ? random() * a : a + random() * (b - a), sgn = (a) => (random() - .5) * 2 * a;
const FIRE = 0, SMOKE = 1, SPARK = 2, GLOW = 3, DUST = 4, RING = 5, EMBER = 6, STAR = 7, DROP = 8, CHIP = 9, MIST = 10, DOME = 11;
const RAIL = 0, TRACER = 1, BOLT = 2, LASER = 3;

function noiseTex() {                                     // tileable billows, once at start
  const n = 256, d = new Uint8Array(n * n * 4), layer = (seed, base) => {
    const out = new Float32Array(n * n); let amp = 1, sum = 0;
    for (let o = 0, f = base; o < 5; o++, f *= 2, amp *= .55) { const g = new Float32Array(f * f); let s = seed * 131 + o * 17 + 1; for (let i = 0; i < g.length; i++) { s = (s * 16807) % 2147483647; g[i] = s / 2147483647; } sum += amp;
      for (let y = 0; y < n; y++) { const fy = y / n * f, y0 = fy | 0, ty = fy - y0, sy = ty * ty * (3 - 2 * ty), a = y0 * f, b = ((y0 + 1) % f) * f; for (let x = 0; x < n; x++) { const fx = x / n * f, x0 = fx | 0, tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % f, p = g[a + x0] + (g[a + x1] - g[a + x0]) * sx, q = g[b + x0] + (g[b + x1] - g[b + x0]) * sx, v = p + (q - p) * sy; out[y * n + x] += amp * (seed < 3 ? 1 - abs(v * 2 - 1) : v); } } }
    let lo = 9, hi = -9; for (const v of out) { lo = min(lo, v); hi = max(hi, v); } return out.map((v) => (v - lo) / (hi - lo)); };
  const a = layer(1, 4), b = layer(2, 8), c = layer(3, 4), e = layer(4, 16); for (let i = 0; i < n * n; i++) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = b[i] * 255; d[i * 4 + 2] = c[i] * 255; d[i * 4 + 3] = e[i] * 255; }
  const t = new T.DataTexture(d, n, n, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
const NT = { value: null }, S = { wind: { value: new T.Vector3(.5, 0, .2) }, sunV: { value: new T.Vector3(0, 1, 0) }, sun: { value: new T.Color(1, 1, 1) }, amb: { value: new T.Color(.3, .3, .35) }, L: { value: [0, 1, 2, 3].map(() => new T.Vector4()) }, LC: { value: [0, 1, 2, 3].map(() => new T.Vector3()) } };

const PV = `
attribute vec4 a0,a1,a2,a3; uniform float uTime; uniform vec3 wind; uniform vec4 L[4]; uniform vec3 LC[4];
varying vec2 q; varying vec4 vC; varying vec4 vK; varying vec3 vL; varying float vY;
void main(){
  float age=(uTime-a0.w)/a1.w; int k=int(a2.w+.5); if(!(age>=0.&&age<1.)){gl_Position=vec4(2.,2.,2.,1.);return;}
  float s=age*a1.w,dr=1.,gr=0.,ri=0.,wk=0.; q=position.xy*2.; vec3 v=a1.xyz,p; float sd=a2.z;
  if(k==0){dr=4.2;ri=1.5;wk=.4;}else if(k==1){dr=1.9;ri=.95;wk=1.;}else if(k==2){dr=1.3;gr=11.;}else if(k==4){dr=3.4;ri=.22;wk=.8;}else if(k==6){dr=1.1;ri=1.1;wk=1.2;}else if(k==8){dr=.4;gr=14.;}else if(k==9){dr=.6;gr=14.;}else if(k==10){dr=1.2;ri=.7;wk=1.;}
  float e=(1.-exp(-dr*s))/dr; p=a0.xyz+v*e; vec3 vel=v*exp(-dr*s);
  if(gr>0.){ float y0=a0.y,vy=v.y,ti=(vy+sqrt(max(vy*vy+2.*gr*y0,0.)))/gr; if(s<ti){p.y=y0+vy*s-.5*gr*s*s;vel.y=vy-gr*s;}else{ float v2=(gr*ti-vy)*(k==8?.05:.38),s2=s-ti,y=v2*s2-.5*gr*s2*s2; if(y>0.){p.y=y+.03;vel.y=v2-gr*s2;}else{p.y=.03;vel*=.02;} } }
  else p.y+=ri*s*(k==1||k==10?1.:exp(-s));
  p.xz+=wind.xz*wk*s*min(1.,p.y*.35+.2); if(k==6)p+=vec3(sin(s*5.+sd*40.),sin(s*3.3+sd*17.)*.5,cos(s*4.1+sd*23.))*.16*s;
  float g=k==0||k==1||k==4||k==10?1.-pow(1.-age,2.6):k==5||k==11?1.-pow(1.-age,3.):age, sz=mix(a2.x,a2.y,g);
  vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),Up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]),w;
  if(k==5){w=p+vec3(q.x,0.,q.y)*sz;}
  else if(k==2){vec2 d=vec2(dot(vel,R),dot(vel,Up));float l=length(d);d=l>.01?d/l:vec2(1.,0.);w=p+(R*d.x+Up*d.y)*q.x*(sz+l*.032)+(Up*d.x-R*d.y)*q.y*sz;}
  else {float an=k==3||k==7||k==11?0.:sd*6.283+(sd-.5)*s*(k==9?26.:k==0?1.6:.5),c=cos(an),n=sin(an);vec2 r=vec2(q.x*c-q.y*n,q.x*n+q.y*c);if(k==9)r*=vec2(1.,.35+.65*abs(sin(s*19.*(sd+.3))));w=p+(R*r.x+Up*r.y)*sz;}
  vY=w.y; vC=a3; vK=vec4(float(k),age,sd,s); vL=vec3(0.);
  if(k==1||k==4||k==10||k==9||k==8)for(int i=0;i<4;i++){vec3 d=L[i].xyz-p;vL+=LC[i]*L[i].w/(1.+dot(d,d)*.55);}
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`;
const PF = `
uniform sampler2D N; uniform vec3 sunV,sun,amb; varying vec2 q; varying vec4 vC; varying vec4 vK; varying vec3 vL; varying float vY;
vec3 ramp(float h){vec3 c=mix(vec3(.022,.017,.015),vec3(.5,.04,.005),smoothstep(.08,.34,h));c=mix(c,vec3(1.7,.3,.02),smoothstep(.3,.56,h));c=mix(c,vec3(2.6,.82,.07),smoothstep(.54,.8,h));return mix(c,vec3(3.9,2.05,.6),smoothstep(.82,1.04,h));}
void main(){
  float r=length(q),age=vK.y,sd=vK.z; int k=int(vK.x+.5); vec4 o=vec4(0.);
  if(k==0){ vec2 u=q*.2+vec2(sd*7.3,sd*3.1-vK.w*.05); float n=texture2D(N,u).r,n2=texture2D(N,u*2.4+.3).g,d=(1.-r*r)*1.15+(n-.5)*1.45+(n2-.5)*.6,a=smoothstep(age*1.3-.1,age*1.3+.28,d)*smoothstep(1.,.8,r); if(a<.005)discard;
    float h=clamp(d*.7+.36+(n2-.5)*1.25+(n-.5)*.5-age*1.2,0.,1.04); a*=vC.a*(1.-smoothstep(.7,1.,age))*smoothstep(-.1,.35,vY); a*=smoothstep(.0,.42,h); vec3 f=ramp(h); if(vC.b>vC.r*2.)f=f.bgr; o=vec4(f*vC.rgb*a,a*(.92-h*.2)); }      // a blue tint turns the whole flame blue
  else if(k==1||k==4||k==10){ vec2 u=q*.17+vec2(sd*5.7,sd*2.3+vK.w*.02); float n=texture2D(N,u).r,n2=texture2D(N,u*2.1).b,d=(1.-r*r)+(n-.45)*.95+(n2-.5)*.5,a=smoothstep(.12+age*.55,.95+age*.35,d)*smoothstep(1.,.65,r); if(a<.004)discard;
    vec3 nn=normalize(vec3(q+vec2(n-.5,n2-.5)*1.3,sqrt(max(1.-r*r,.05)))); float l=clamp(dot(nn,sunV)*.8+.3,0.,1.),lump=max(.12,.2+2.6*(n2-.32)+1.1*(n-.5)); a*=vC.a*smoothstep(0.,.06,age)*(1.-smoothstep(.35,1.,age))*smoothstep(-.05,.5,vY); o=vec4((vC.rgb*(amb+sun*l*lump)+vC.rgb*vL*(.5+.5*nn.z)*lump)*a,a); }
  else if(k==2){ float a=max(0.,1.-abs(q.y));a*=a*smoothstep(1.,.1,abs(q.x))*(1.-age*age); o=vec4(vC.rgb*a*vC.a,0.); }
  else if(k==3){ float a=pow(max(0.,1.-r),2.4)*(1.-age)*(1.-age); o=vec4(vC.rgb*a*vC.a,0.); }
  else if(k==5){ float w=mix(.22,.05,age),x=(r-(.94-w))/w,n=texture2D(N,normalize(q)*.35+sd).b,a=exp(-x*x*2.5)*(1.-age)*(1.-age)*(.45+n); if(r>1.)a=0.; o=vec4(vC.rgb*a*vC.a,a*.12); }
  else if(k==6){ float a=max(0.,1.-r);a*=a*(1.-age)*(.6+.4*sin(vK.w*30.+sd*50.)); o=vec4(vC.rgb*a*vC.a,0.); }
  else if(k==7){ float a=pow(max(0.,1.-r),3.)*2.+max(0.,1.-abs(q.x))*exp(-abs(q.y)*46.)*.9+max(0.,1.-abs(q.y)*1.6)*exp(-abs(q.x)*60.)*.5; a*=pow(1.-age,2.); o=vec4(vC.rgb*a*vC.a,0.); }
  else if(k==8){ float a=smoothstep(1.,.75,r); if(a<.01)discard; float z=sqrt(max(1.-r*r,0.)),sp=pow(max(dot(normalize(vec3(q,z)),normalize(sunV+vec3(0.,0.,1.))),0.),28.); o=vec4((vC.rgb*(amb+.3*sun+vL)+sun*sp*.9)*a,a); }
  else if(k==9){ if(max(abs(q.x),abs(q.y))>.85)discard; float a=1.-smoothstep(.85,1.,age); o=vec4(vC.rgb*(amb+sun*(.35+.65*abs(sin(vK.w*19.*(sd+.3))))+vL)*a,a); }
  else { float x=(r-.9)/.1,a=exp(-x*x*3.)*.8+pow(r,6.)*.25; if(r>1.)a=0.; a*=(1.-age)*(1.-age); o=vec4(vC.rgb*a*vC.a,0.); }
  gl_FragColor=o;
}`;
const BV = `
attribute vec4 b0,b1,b2,b3; uniform float uTime; varying vec2 q; varying vec4 vC; varying vec4 vK;
void main(){ float age=(uTime-b0.w)/b1.w; if(!(age>=0.&&age<1.)){gl_Position=vec4(2.,2.,2.,1.);return;} vec3 A=b0.xyz,B=b1.xyz; float L=length(B-A); int k=int(b2.y+.5);
  if(k==1){float h=age*1.25,t=h-min(.6,3.2/max(L,.1));vec3 a=mix(A,B,clamp(t,0.,1.));B=mix(A,B,clamp(h,0.,1.));A=a;}
  vec3 p=mix(A,B,position.x+.5),d=normalize(B-A+1e-5),s=normalize(cross(d,cameraPosition-p)); p+=s*position.y*b2.x; if(k!=2)p+=d*position.x*b2.x*.4; q=vec2(position.x+.5,position.y*2.); vC=b3; vK=vec4(b2.y,age,b2.z,L); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const BF = `
uniform float uTime; uniform sampler2D N; varying vec2 q; varying vec4 vC; varying vec4 vK;
void main(){ int k=int(vK.x+.5); float age=vK.y,y=abs(q.y),L=vK.w,a; vec3 c;
  if(k==0){ float f=1.-age,co=exp(-y*y*mix(90.,900.,age)),sw=sin(q.x*L*5.-age*9.)*.55*(.35+age),h=exp(-pow((q.y-sw)*9.,2.)),h2=exp(-pow((q.y+sw)*9.,2.)); c=vec3(1.)*co*9.*f*f+vC.rgb*(exp(-y*5.)*1.6*f*f+(h+h2)*1.7*f*f); a=smoothstep(0.,.02,q.x)*(1.-smoothstep(.75,1.,q.x)); }
  else if(k==1){ c=vC.rgb*max(0.,1.-y)*max(0.,1.-y)*q.x*q.x; a=1.; }
  else if(k==2){ float t=floor(uTime*26.+vK.z*9.),x=q.x*L*.09,e=smoothstep(0.,.12,q.x)*smoothstep(1.,.88,q.x),m=(texture2D(N,vec2(x+t*.37,vK.z+t*.13)).b-.5)*1.5+(texture2D(N,vec2(x*4.+t*.71,vK.z)).a-.5)*.55,n=(texture2D(N,vec2(x*1.7+t*.21,vK.z+.4)).b-.5)*2.; float d=abs(q.y-m*e),d2=abs(q.y-n*e); c=(vec3(1.)*.05/(d*d*60.+.012)*.24+vC.rgb*.055/(d+.03)+vC.rgb*.018/(d2+.02))*(1.-age); a=smoothstep(1.,.7,y); }
  else { float f=.85+.15*sin(uTime*70.+q.x*L*3.),n=texture2D(N,vec2(q.x*L*.12-uTime*2.4,.3)).b; c=vec3(1.,.95,.85)*exp(-y*y*110.)*7.*f+vC.rgb*(exp(-y*6.5)*2.6*(.6+.8*n)); a=1.; }
  gl_FragColor=vec4(min(c*a*vC.a,vec3(30.)),0.); }`;
const DV = `attribute vec4 d0,d1,d2; uniform float uTime; varying vec2 q; varying vec4 vK; varying float vS; void main(){ float s=uTime-d1.y; if(s<0.||s>d1.z||d0.z<=0.){gl_Position=vec4(2.,2.,2.,1.);return;} float c=cos(d0.w),n=sin(d0.w); q=position.xy*2.; vec2 r=vec2(q.x*c-q.y*n,q.x*n+q.y*c)*d0.z*(d1.x>.5&&d1.x<2.5?min(1.,.35+s*3.2):1.); vK=vec4(d1.x,s,d1.w,d1.z-s); vS=d0.z; gl_Position=projectionMatrix*viewMatrix*vec4(d0.x+r.x,.035+d1.w*.02+d2.x+dot(d2.yz,r),d0.y+r.y,1.); }`;
const DF = `uniform sampler2D N; uniform float uTime; uniform vec3 sunV,sun,amb; varying vec2 q; varying vec4 vK; varying float vS;
void main(){ float r=length(q),s=vK.y,sd=vK.z; int k=int(vK.x+.5); float n=texture2D(N,q*.23+sd*3.).r,m=texture2D(N,q*.5+sd).b; vec4 o=vec4(0.); float out_=smoothstep(0.,1.2,vK.w);
  if(k==0){ float a=smoothstep(1.,.25,r+(n-.5)*.75)*.86,c=smoothstep(.12,.0,abs(n-.45))*smoothstep(.85,.2,r); a*=out_; o=vec4(vec3(.012,.01,.009)*a,a); o.rgb+=vec3(4.5,.75,.06)*c*exp(-s*.75); }
  else if(k==1||k==2){ float e=r+(m-.5)*.42,a=smoothstep(.98,.86,e)*out_; vec3 nn=normalize(vec3(q.x*.25+(m-.5)*.9+smoothstep(.6,.98,e)*q.x,1.6,q.y*.25+(n-.5)*.7+smoothstep(.6,.98,e)*q.y)); float sp=pow(max(dot(nn,normalize(vec3(.35,1.,.25))),0.),34.); o=vec4((vec3(.012,.011,.013)+sun*sp*.55+amb*.05)*a,a*.95);
    if(k==2){ float f=texture2D(N,q*.4+vec2(sd,uTime*.5)).r*texture2D(N,q*.7-vec2(uTime*.3,sd)).g; o.rgb+=vec3(5.,1.1,.1)*smoothstep(.16,.6,f)*a*2.; } }
  else if(k==3){ float a=smoothstep(.05,.0,abs(r-.92))+smoothstep(.035,.0,abs(r-.92*(1.-fract(uTime*1.7))))*.8+smoothstep(.03,.0,min(abs(q.x),abs(q.y)))*step(.55,r)*step(r,.92); o=vec4(vec3(5.,1.2,.1)*a,0.); }
  else { float a=smoothstep(.03,.0,abs(r-.97))*1.3+smoothstep(.55,1.,r)*.16*step(r,.97); o=vec4(mix(vec3(1.9,1.5,.9),vec3(1.8,.2,.1),step(.5,sd))*a,a*.1); }
  gl_FragColor=o; }`;

const HV = `attribute vec4 h0,h1; varying vec2 q,v; varying float big,wide; void main(){ if(h0.w<=0.){gl_Position=vec4(2.,2.,2.,1.);return;} q=position.xy+.5; v=h1.xy; vec4 m=viewMatrix*vec4(h0.xyz,1.); m.xy+=position.xy*vec2(h0.w,.27+h1.z*.05); big=h1.z; wide=h0.w; gl_Position=projectionMatrix*m; }`;
const HF = `varying vec2 q,v; varying float big,wide; void main(){ float e=step(q.x,v.x); vec3 c=mix(vec3(.9,.08,.03),vec3(1.,.62,.12),v.x); if(big>.5)c=mix(vec3(1.,.1,.03),vec3(.16,.62,1.),smoothstep(.12,.45,v.x)); c=mix(vec3(.02,.015,.01),v.y>.5?vec3(1.,.2,.05):c,e*step(.16,q.y)*step(q.y,.84)*(big>.5?step(.05,abs(fract(q.x*10.+.5)-.5)):1.)); gl_FragColor=vec4(c,.92); }`;
function batch(scene, cap, names, vs, fs, order) {         // one draw call; new entries overwrite the oldest
  const w = names.length * 4, buf = new T.InstancedInterleavedBuffer(new Float32Array(cap * w), w, 1); buf.setUsage(T.DynamicDrawUsage); const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); names.forEach((n, i) => g.setAttribute(n, new T.InterleavedBufferAttribute(buf, 4, i * 4))); g.instanceCount = cap;
  const m = new T.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { uTime: U.time, N: NT, ...S }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor }), mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh);
  const a = buf.array; let head = 0, lo = 1e9, hi = -1;
  return { mesh, a, cap, next() { const i = head; head = (head + 1) % cap; return i; }, touch(i) { if (i < lo) lo = i; if (i > hi) hi = i; }, flush() { if (hi < 0) return; const u = buf.updateRange; let s = lo * w, e = (hi + 1) * w; if (u.count > 0) { s = min(s, u.offset); e = max(e, u.offset + u.count); } u.offset = s; u.count = e - s; buf.needsUpdate = true; lo = 1e9; hi = -1; }, clear() { a.fill(0); lo = 0; hi = cap - 1; } };
}

function make(scene, models, Q) {
  NT.value = NT.value || noiseTex();
  const P = batch(scene, Math.round(Q.parts * (Q.more ? 1.6 : 1)), ['a0', 'a1', 'a2', 'a3'], PV, PF, 6), B = batch(scene, 260, ['b0', 'b1', 'b2', 'b3'], BV, BF, 7), D = batch(scene, 150, ['d0', 'd1', 'd2'], DV, DF, 2); D.mesh.material.depthTest = true; D.mesh.material.polygonOffset = true; D.mesh.material.polygonOffsetFactor = -2; D.mesh.material.polygonOffsetUnits = -2;
  const LV = batch(scene, 26, ['b0', 'b1', 'b2', 'b3'], BV, BF, 7), MK = batch(scene, 4, ['d0', 'd1', 'd2'], DV, DF, 3), HB = batch(scene, 90, ['h0', 'h1'], HV, HF, 9); MK.mesh.material.polygonOffset = true; MK.mesh.material.polygonOffsetFactor = -4; MK.mesh.material.polygonOffsetUnits = -4; HB.mesh.material.depthTest = false; HB.mesh.material.blendDstAlpha = T.OneFactor; let live = 0, bars = 0;
  const blasts = []; const fx = { trauma: 0, stop: 0, blasts, flash: 0, wave: () => {}, kinds: { FIRE, SMOKE, SPARK, GLOW, DUST, RING, EMBER, STAR, DROP, CHIP, MIST, DOME, RAIL, TRACER, BOLT, LASER }, ground: [.5, .42, .3] };
  const p = fx.p = (k, x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a = 1, wait = 0) => { const i = P.next(), o = i * 16, A = P.a; A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = U.time.value + wait; A[o + 4] = vx; A[o + 5] = vy; A[o + 6] = vz; A[o + 7] = life; A[o + 8] = s0; A[o + 9] = s1; A[o + 10] = random(); A[o + 11] = k; A[o + 12] = r; A[o + 13] = g; A[o + 14] = b; A[o + 15] = a; P.touch(i); };
  const beam = fx.beam = (k, ax, ay, az, bx, by, bz, w, life, r, g, b, a = 1) => { const i = B.next(), o = i * 16, A = B.a; A.set([ax, ay, az, U.time.value - .0001, bx, by, bz, life, w, k, random(), 0, r, g, b, a], o); B.touch(i); return i; };
  fx.deck = () => 0;                                       // how high the road is at a point. Where there is a bridge, the game puts its own in here
  const lie = (x, z, like) => {                            // a mark on the road lies as high and as steep as the road does
    const y = fx.deck(x, z, like); if (y < .02) return [0, 0, 0, 0]; const d = (a, b) => { const h = fx.deck(x + a, z + b, y), l = fx.deck(x - a, z - b, y), u = h > 0 && abs(h - y) < .5 ? h - y : null, v = l > 0 && abs(y - l) < .5 ? y - l : null; return u === null ? v || 0 : v === null ? u : (u + v) / 2; }; return [y, d(.6, 0) / .6, d(0, .6) / .6, 0];
  };
  fx.decal = (k, x, z, r, life, like) => { const i = D.next(), l = lie(x, z, like); D.a.set([x, z, l[0] > .35 && k < 3 ? min(r, 1.5) : r, random() * 6.28, k, U.time.value, life, random(), ...l], i * 12); D.touch(i); return i; };
  fx.redecal = (i, k, x, z, r, life, like) => { const l = lie(x, z, like); D.a.set([x, z, l[0] > .35 ? min(r, 1.5) : r, D.a[i * 12 + 3], k, U.time.value - (k === 2 ? 1 : 0), life + (k === 2 ? 1 : 0), D.a[i * 12 + 7], ...l], i * 12); D.touch(i); };
  fx.live = (k, A, B2, w, r, g, b, a = 1) => { if (live >= 26) return; LV.a.set([A.x, A.y, A.z, U.time.value - .3, B2.x, B2.y, B2.z, 1, w, k, .37, 0, r, g, b, a], live * 16); LV.touch(live++); };   // drawn for this frame only
  fx.mark = (i, k, x, z, r, bad) => { MK.a.set([x, z, r, 0, k, 0, 1e7, bad ? .9 : .1, 0, 0, 0, 0], i * 12); MK.touch(i); }; fx.unmark = (i) => { MK.a[i * 12 + 2] = 0; MK.touch(i); };
  fx.bar = (x, y, z, w, f, hot, big = 0) => { if (bars >= 90) return; HB.a.set([x, y, z, w, f, hot, big, 0], bars * 8); HB.touch(bars++); };
  fx.frame = () => { for (let i = live; i < 26; i++) LV.a[i * 16 + 7] = 0; for (let i = bars; i < 90; i++) HB.a[i * 8 + 3] = 0; LV.touch(0); LV.touch(25); HB.touch(0); HB.touch(89); LV.flush(); HB.flush(); MK.flush(); live = bars = 0; };
  // ---- four lamps that the blasts share
  const lamps = [0, 1, 2, 3].slice(0, Q.lamps).map(() => { const l = new T.PointLight(0xffffff, 0, 12, 1.6); scene.add(l); return { l, I: 0, t: 1, life: 1 }; });
  fx.light = (x, y, z, c, I, life, dist) => { let b = lamps[0], s = 1e9; for (const k of lamps) { const v = k.I * max(0, 1 - k.t / k.life); if (v < s) { s = v; b = k; } } if (!b || s > I) return; b.l.position.set(x, y, z); b.l.color.setRGB(...c); b.l.distance = dist; b.I = I; b.t = 0; b.life = life; };
  // ---- the recipes
  const n = (k) => { const v = k * Q.density; return (v | 0) + (random() < v % 1 ? 1 : 0); };
  fx.boom = (x, y, z, s, o = {}) => {
    blasts.push({ x, z, s, t: U.time.value }); if (blasts.length > 14) blasts.shift();
    const t = o.tint || [1, 1, 1], G = fx.ground;
    p(STAR, x, y + s * .3, z, 0, 0, 0, .11 + s * .03, s * 3.6, s * 4.8, 3.2 * t[0], 2.1 * t[1], 1.1 * t[2], .8); p(GLOW, x, y + s * .4, z, 0, 0, 0, .3 + s * .08, s * 2.6, s * 3.6, 1.7 * t[0], .62 * t[1], .14 * t[2], 1);
    for (let i = n(5 + s * 6); i--;) { const a = rnd(6.28), e = rnd(-.15, 1.3), v = rnd(2, 5.4) * s; p(FIRE, x + sgn(.2 * s), y + rnd(.1, .5) * s, z + sgn(.2 * s), cos(a) * cos(e) * v, abs(sin(e)) * v * 1.25, sin(a) * cos(e) * v, rnd(.5, 1.1) * (.7 + s * .3), s * .32, s * rnd(.85, 1.35), ...t, 1, rnd(.05)); }
    for (let i = n(3 + s * 3.4); i--;) p(FIRE, x + sgn(.3 * s), y, z + sgn(.3 * s), sgn(.8 * s), rnd(3.5, 8.5) * s, sgn(.8 * s), rnd(.6, 1.1) * (.7 + s * .3), s * .3, s * rnd(.7, 1.1), ...t, 1, rnd(.1));
    for (let i = n(10 + s * 16); i--;) { const a = rnd(6.28), v = rnd(4, 13) * (.6 + s * .4), u = rnd(.25, 1.15); p(SPARK, x, y + .2, z, cos(a) * v * cos(u), sin(u) * v, sin(a) * v * cos(u), rnd(.35, 1.1), .035, .012, 9 * t[0], rnd(2.4, 5) * t[1], .7 * t[2]); }
    for (let i = n(5 + s * 6); i--;) { const a = rnd(6.28), v = rnd(.5, 2.6) * s, c = rnd(.035, .2); p(SMOKE, x + sgn(.4 * s), y + rnd(.2, .9) * s, z + sgn(.4 * s), cos(a) * v, rnd(1, 4) * s, sin(a) * v, rnd(1.5, 3.1) * (.7 + s * .25), s * .55, s * rnd(1.5, 2.6), c * 1.08, c, c * .92, .74, rnd(.2, .62)); }
    if (!o.air) { const h = fx.deck(x, z, y); for (let i = n(8 + s * 6); i--;) { const a = rnd(6.28), v = rnd(4, 8) * s; p(DUST, x + cos(a) * .3 * s, h + .12, z + sin(a) * .3 * s, cos(a) * v, rnd(.2, 1), sin(a) * v, rnd(.6, 1.3), s * .3, s * rnd(.9, 1.4), G[0], G[1], G[2], .5); } p(RING, x, h + .09, z, 0, 0, 0, .34 + s * .08, s * .4, s * 3.1, 2 * t[0], .95 * t[1], .35 * t[2], .9); fx.decal(0, x, z, s * 1.25, 16, y); }
    for (let i = n(3 + s * 4); i--;) p(EMBER, x + sgn(s), y + rnd(s), z + sgn(s), sgn(1.4), rnd(.6, 2.4), sgn(1.4), rnd(1.2, 2.8), .05, .02, 8, 1.9, .2, 1, rnd(.3));
    for (let i = n(s * 6); i--;) { const a = rnd(6.28), v = rnd(2, 7); p(CHIP, x, y + .3, z, cos(a) * v, rnd(3, 9), sin(a) * v, rnd(.9, 1.8), rnd(.04, .12), .05, .1, .09, .08); }
    if (s > .9) p(DOME, x, y + .2, z, 0, 0, 0, .22 + s * .04, s * .5, s * 2.8, .9, .55, .28, .5);
    fx.light(x, y + 1 + s * .5, z, [1 * t[0], .52 * t[1], .18 * t[2]], 2.1 * s + .8, .32 + s * .14, 5 + s * 5); fx.trauma = min(1, fx.trauma + s * s * .11); if (s > .8) fx.wave(new T.Vector3(x, y + .3, z), min(1.6, s * .62)); push(x, z, s * 2.1, s);
  };
  fx.sparks = (x, y, z, c, k, v = 5) => { for (let i = n(k); i--;) { const a = rnd(6.28); p(SPARK, x, y, z, cos(a) * rnd(v), rnd(v * .9), sin(a) * rnd(v), rnd(.15, .5), .026, .01, ...c); } };
  fx.puff = (k, x, y, z, s, c, a, life, up = .6) => p(k, x + sgn(.1), y, z + sgn(.1), sgn(.4), up, sgn(.4), life, s * .4, s, c[0], c[1], c[2], a);
  // ---- wreckage: boxes and wheels with weight, spin, bounce and grip
  const bodies = [], crowds = new Map(), V = () => new T.Vector3(), c3 = V(), r3 = V(), t3 = V(), u3 = V(), m4 = new T.Matrix4(), q4 = new T.Quaternion(), o4 = new T.Matrix4(), one = V();
  const BOX = [[1, 1, 1], [1, 1, -1], [1, -1, 1], [1, -1, -1], [-1, 1, 1], [-1, 1, -1], [-1, -1, 1], [-1, -1, -1]], RIM = [...Array(10)].map((_, i) => [i % 2 ? 1 : -1, cos(i / 10 * PI * 2), sin(i / 10 * PI * 2)]);
  function crowd(key, geo, mat, cap, o) { let c = crowds.get(key); if (!c) { c = new Crowd(scene, geo, mat, cap, o); crowds.set(key, c); } return c; }
  function body(o) { const r = o.h[0] ** 2 + o.h[1] ** 2 + o.h[2] ** 2; return Object.assign({ p: V(), q: new T.Quaternion(), v: V(), w: V(), im: 1, ii: 1.6 / max(r, .02), pts: BOX, life: 5, s: 1, still: 0, asleep: false, rust: .5, row: 0, heat: 0, smoke: 0, seed: random() }, o); }
  function step(b, dt) {
    b.v.y -= 15 * dt; b.p.addScaledVector(b.v, dt); const w = b.w; q4.set(w.x * dt * .5, w.y * dt * .5, w.z * dt * .5, 0).multiply(b.q); b.q.x += q4.x; b.q.y += q4.y; b.q.z += q4.z; b.q.w += q4.w; b.q.normalize(); let deep = 0, hits = 0; const f = b.up ? fx.deck(b.p.x, b.p.z, b.p.y) : 0;      // what blows up on the bridge lies on the bridge, until it goes over the edge
    if (b.p.y - f < b.h[0] + b.h[1] + b.h[2]) for (const k of b.pts) {
      r3.set(k[0] * b.h[0], k[1] * b.h[1], k[2] * b.h[2]).applyQuaternion(b.q); const y = b.p.y + r3.y - f; if (y >= 0) continue; if (-y > deep) deep = -y; hits++; t3.copy(w).cross(r3).add(b.v); const vn = t3.y, k2 = b.im + b.ii * (r3.x * r3.x + r3.z * r3.z); if (vn < 0) {
        const jn = -(1 + (vn < -1.5 ? .34 : 0)) * vn / k2, vt = hypot(t3.x, t3.z); c3.set(0, jn, 0); if (vt > .01) { const jt = min(jn * .62, vt / (b.im + b.ii * r3.lengthSq())); c3.x = -t3.x / vt * jt; c3.z = -t3.z / vt * jt; } b.v.addScaledVector(c3, b.im); w.addScaledVector(u3.copy(r3).cross(c3), b.ii); if (vn < -4 && b.big && random() < .5) { fx.sparks(b.p.x + r3.x, f + .05, b.p.z + r3.z, [8, 3.4, .8], 5, 4); p(DUST, b.p.x + r3.x, f + .1, b.p.z + r3.z, sgn(1), .5, sgn(1), .7, .2, .8, ...fx.ground, .4); } } }
    if (deep) b.p.y += deep * .7; if (hits) { b.v.multiplyScalar(1 - .8 * dt); w.multiplyScalar(1 - 1.6 * dt); } if (b.v.lengthSq() < .05 && w.lengthSq() < .12 && hits) b.still += dt; else b.still = 0; if (b.still > .4) b.asleep = true;
  }
  function push(x, z, r, k) { for (const b of bodies) kick(b, x, z, r, k); for (const b of props) kick(b, x, z, r * 1.25, k); }
  function kick(b, x, z, r, k) { const dx = b.p.x - x, dz = b.p.z - z, d = hypot(dx, dz); if (d > r) return; const f = (1 - d / r) * 7 * (.5 + k * .5) * (b.light || 1); b.asleep = false; b.still = 0; b.v.x += dx / (d + .2) * f; b.v.z += dz / (d + .2) * f; b.v.y += f * rnd(.6, 1.15); b.w.x += sgn(f * 1.6); b.w.y += sgn(f); b.w.z += sgn(f * 1.6); }
  fx.push = push;
  fx.wreck = (M, x, z, yaw, scale, row, vel, power, big, bend, up = 0) => {       // a machine comes apart: front, rear and every wheel. A semi (bend given, x z = its kingpin): tractor, trailer and wheels; its load is not wreckage
    q4.setFromAxisAngle(u3.set(0, 1, 0), yaw); const Q0 = q4.clone(), semi = bend !== undefined, Q1 = semi ? new T.Quaternion().setFromAxisAngle(u3, yaw + bend) : Q0, piv = semi ? M.hinge[0] : M.mid;
    M.bits.forEach((b, i) => { const wheel = i > 1; if (b[9] || (wheel && random() > Q.wheels)) return; const h = [b[5] * scale, b[6] * scale, b[7] * scale], c = new T.Vector3(b[2], b[3], b[4]), pp = new T.Vector3(b[2], b[3], b[4] - piv).multiplyScalar(scale).applyQuaternion(b[8] ? Q1 : Q0), o = body({ h, pts: wheel ? RIM : BOX, life: wheel ? rnd(3.5, 5.5) : rnd(4, 6), s: scale, row, rust: .75, light: wheel ? 1.3 : .8, big: !wheel, smoke: wheel ? 0 : rnd(1.5, 3), heat: wheel ? 0 : .75, key: M.name + i, M, bit: b, c, im: 1, up: up > .2 });
      o.p.set(x + pp.x, up + max(pp.y, h[1] * .5) + .05, z + pp.z); o.q.copy(b[8] ? Q1 : Q0); const a = Math.atan2(pp.x + sgn(.3), pp.z + sgn(.3)), f = wheel ? rnd(2.5, 6.5) : rnd(.8, 2.6) * power; o.v.set(sin(a) * f + vel[0], (wheel ? rnd(3, 9) : rnd(3.4, 6) * min(1.35, power)) * (big ? .75 : 1), cos(a) * f + vel[1]); o.w.set(sgn(wheel ? 14 : 4.2), sgn(3), sgn(wheel ? 5 : 4.2)); bodies.push(o); });
    while (bodies.length > Q.bodies) bodies.shift();
  };
  fx.warm = (M) => { M.bits.forEach((b, i) => b[9] || crowd(M.name + i, M.geo, M.mat, 8, { from: b[0], count: b[1] }).end()); crowd(M.name + '_flat', M.geo, M.mat, 8, {}).end(); };      // built at level start, so the first kill does not stutter
  fx.pancake = (M, x, z, yaw, scale, row, up = 0, tilt = 0) => { const o = body({ h: [.4, .02, .8], life: 7, s: scale, flat: .07, row, rust: .5, key: M.name + '_flat', M, asleep: true }); o.p.set(x, up + .03, z); o.q.setFromAxisAngle(u3.set(0, 1, 0), yaw); if (tilt) o.q.multiply(q4.setFromAxisAngle(u3.set(1, 0, 0), -tilt)); bodies.push(o); while (bodies.length > Q.bodies) bodies.shift(); };
  // ---- cones and barrels along the road, shopping carts, trash cans
  const props = fx.props = [], pm = machineMat(), cg = new Build().box(0, .06, 0, .95, .12, .95, 2).cyl([0, .1, 0], [0, .75, 0], .34, .24, 10, 0).cyl([0, .75, 0], [0, 1.05, 0], .24, .19, 10, 1).cyl([0, 1.05, 0], [0, 1.6, 0], .19, .07, 10, 0).geo(), bg = new Build().cyl([0, 0, 0], [0, .25, 0], .75, .75, 12, 2).cyl([0, .25, 0], [0, 1, 0], .62, .62, 12, 0).cyl([0, 1, 0], [0, 1.5, 0], .6, .6, 12, 1).cyl([0, 1.5, 0], [0, 2.1, 0], .58, .58, 12, 0).cyl([0, 2.1, 0], [0, 2.6, 0], .56, .56, 12, 1).cyl([0, 2.6, 0], [0, 3, 0], .54, .5, 12, 0).geo();
  const wire = new Build(), can = new Build().box(0, 1.15, 0, 1.2, 2, 1.2, 0).box(0, 2.24, .04, 1.36, .2, 1.4, 1).box(0, 1.6, .62, .8, .1, .1, 2); for (const sd of [-1, 1]) { wire.box(sd * .62, 1.5, 0, .07, .95, 2, 1).cyl([sd * .5, .16, .75], [sd * .62, .16, .75], .16, .16, 8, 3).cyl([sd * .5, .16, -.75], [sd * .62, .16, -.75], .16, .16, 8, 3).box(sd * .56, .62, -.75, .07, .85, .07, 1).box(sd * .56, .62, .75, .07, .85, .07, 1); can.cyl([sd * .5, .18, -.5], [sd * .66, .18, -.5], .18, .18, 8, 3); } wire.box(0, 1.05, 0, 1.2, .07, 2, 1).box(0, 1.45, 1, 1.2, .85, .07, 1).box(0, 1.45, -1, 1.2, .85, .07, 1).box(0, .3, 0, 1, .07, 1.5, 1).cyl([-.66, 2.15, -1.2], [.66, 2.15, -1.2], .09, .09, 8, 0);
  const PROP = { cone: [cg, .4, .8, .4, 1.5, 'orange'], barrel: [bg, .62, 1.5, .62, 1, 'orange'], cart: [wire.geo(), .64, 1.1, 1.05, 1.3, 'cart'], bin: [can.geo(), .64, 1.17, .64, 1.1, 'bin'] };      // shape, half its width, height and length, how easily it flies, colors
  fx.addProp = (kind, x, z) => { const [, a, b, c, light, row] = PROP[kind], s = .36, h = [a * s, b * s, c * s], o = body({ h, s, light, key: kind, row: ROW[row], rust: 0, life: 1e9, c: new T.Vector3(0, b, 0), asleep: true, ii: .5 / (h[1] * h[1]) }); o.p.set(x, h[1], z); o.q.setFromAxisAngle(u3.set(0, 1, 0), rnd(6)); props.push(o); };
  fx.brush = (x, z, r, vx, vz) => { for (const b of props) { const dx = b.p.x - x, dz = b.p.z - z, d = hypot(dx, dz); if (d < r && b.p.y < 1) { b.asleep = false; b.still = 0; b.v.x += dx / (d + .1) * 1.4 + vx * .5; b.v.z += dz / (d + .1) * 1.4 + vz * .5; b.v.y += rnd(.6, 1.6); b.w.x += sgn(6); b.w.z += sgn(6); } } };
  function draw(b) { const s = b.s; if (b.c) { o4.makeTranslation(-b.c.x, -b.c.y, -b.c.z); m4.compose(b.p, b.q, one.set(s, s, s)).multiply(o4); } else m4.compose(b.p, b.q, one.set(s, s * (b.flat || 1), s)); const c = b.M ? crowd(b.key, b.M.geo, b.M.mat, 8, b.bit ? { from: b.bit[0], count: b.bit[1] } : {}) : crowd(b.key, PROP[b.key][0], pm, 70); c.add(m4, 0, 0, 0, 0, b.row, b.rust, b.heat, b.seed); }
  let acc = 0;
  fx.update = (dt, cam, sunDir) => {
    acc = min(acc + dt, .05); const H = 1 / 60;
    while (acc >= H) { acc -= H; for (const b of bodies) if (!b.asleep) step(b, H); for (const b of props) if (!b.asleep) step(b, H); }
    for (let i = bodies.length - 1; i >= 0; i--) { const b = bodies[i]; b.life -= dt; b.heat = max(0, b.heat - dt * .28); if (b.smoke > 0) { b.smoke -= dt; if (random() < dt * 16 * Q.density) { p(SMOKE, b.p.x, b.p.y + .1, b.p.z, sgn(.3), rnd(.5, 1.3), sgn(.3), rnd(.8, 1.6), .22, rnd(.7, 1.3), .13, .12, .11, .5); if (random() < .6) p(FIRE, b.p.x + sgn(.2), b.p.y, b.p.z + sgn(.2), b.v.x * .3, rnd(.4, 1.4), b.v.z * .3, rnd(.3, .55), .18, rnd(.35, .6), 1, 1, 1, .95); } } if (b.life < .8) { b.asleep = true; b.p.y -= dt * (b.flat ? .06 : .55); } if (b.life <= 0) { bodies.splice(i, 1); continue; } draw(b); }
    for (const b of props) draw(b); for (const c of crowds.values()) c.end();
    lamps.forEach((k, i) => { k.t += dt; const a = max(0, 1 - k.t / k.life), v = k.I * a * a; k.l.intensity = v; S.L.value[i].set(k.l.position.x, k.l.position.y, k.l.position.z, v * .42); S.LC.value[i].set(k.l.color.r, k.l.color.g, k.l.color.b); });
    S.sunV.value.copy(sunDir).transformDirection(cam.matrixWorldInverse); fx.trauma = max(0, fx.trauma - dt * 1.5); P.flush(); B.flush(); D.flush();
  };
  fx.reset = () => { bodies.length = 0; props.length = 0; P.clear(); B.clear(); D.clear(); for (const c of crowds.values()) c.end(); fx.trauma = 0; for (const k of lamps) k.I = 0; };
  fx.count = () => bodies.length; fx.S = S; return fx;
}
make.noise = () => NT.value || (NT.value = noiseTex());
return make;
})();
