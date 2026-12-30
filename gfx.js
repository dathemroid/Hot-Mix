// HOT MIX: drawing. The machine paint shader, the weapon builder, crowds of machines in one draw call, and the glow / shockwave finish.
window.GFX = (() => {
'use strict';
const T = THREE, { sin, cos, PI, min, max, hypot } = Math;
const lin = (h) => new T.Color(h).convertSRGBToLinear();
// ---- shared by every shader
const U = { time: { value: 0 }, glow: { value: null }, glowBox: { value: new T.Vector4(-22, -30, 44, 60) }, glowK: { value: 0 }, dust: { value: lin('#8a7a5c') }, pal: { value: null }, wet: { value: 0 } };
// ---- paint: one row per colour scheme. slots: paint, paint2, dark, rubber, steel, glass, lamp, tail, wood, amber, hot
const LAMP = ['#fff0d0', 5], RED = ['#ff2410', 9], AMB = ['#ff9a1c', 6], HOT = ['#ff5a12', 7];
const mix = (paint, p2, o = {}) => [paint, p2, o.dark || '#1c1d1f', '#131314', o.steel || '#aeb4ba', '#0d161c', o.lamp || LAMP, o.tail || ['#ff2a18', 3], '#7a5c3c', AMB, o.hot || HOT], shine = (h) => [h, .02];      // shine = metal paint
const EYES = { lamp: RED, tail: ['#ff2410', 4], steel: '#8f8a82' }, NEON = { steel: '#ffd27a', hot: ['#2fb8ff', 9] };
const PAL = {
  tan: mix('#dcc08a', '#202124'), orange: mix('#ee5a14', '#d8d4cc'), yellow: mix('#f4b414', '#2b2d30'), white: mix('#e9e6df', '#23262a'), gun: mix('#4b5157', '#ee5a14', { steel: '#c9ced3' }), gun3: mix('#17181a', '#ff6a13', { steel: '#e6cfa0' }), gun4: mix('#101216', shine('#ffbe3c'), NEON),
  rust: mix('#c9202b', '#efe6d0', EYES), moss: mix('#0f9f88', '#a9ecdb', EYES), slate: mix('#2f74e0', '#a8c8fa', EYES), bone: mix('#f1e9d2', '#cf2a20', EYES),      // the horde: cab and box both loud, so they stand out on every road
  night: mix('#22262b', '#ff6a13'), night2: mix('#15171a', '#ff6a13'), night3: mix('#ff6410', '#15171a'), hivis: mix('#c9f500', '#1f2327'), hivis2: mix('#f4f6ee', '#9ad400'), hivis3: mix('#ff5418', '#c9f500'), flag: mix('#c8102e', '#f6f5f0'), flag2: mix('#f6f5f0', '#1d3f9a'), flag3: mix('#1d3f9a', '#f6f5f0'),
  camo: mix('#5d6b3a', '#23271a'), camo2: mix('#b7a77a', '#4a5230'), camo3: mix('#2f3a22', '#b7a77a'), lava: mix('#ff3a12', '#1c0a06'), lava2: mix('#2a100a', '#ff6a1a'), lava3: mix('#ffa81e', '#2a0d08'), royal: mix(shine('#7a3cff'), '#150d24'), royal2: mix(shine('#b79aff'), '#2a1a4a'), royal3: mix(shine('#3d1a9a'), '#ffbe3c'),
  pink: mix('#ff4a9e', '#2a1420'), pink2: mix('#ffcfe4', '#ff4a9e'), pink3: mix('#c01f74', '#ffd3e6'), gold: mix(shine('#ffbe3c'), '#1b1712'), gold2: mix(shine('#ffe08a'), '#3a2a10'), gold3: mix(shine('#f2a24a'), '#1b1712'), chrome: mix(shine('#dfe6ec'), '#1c1f23'), chrome2: mix(shine('#c4ced8'), '#ff6a13'), chrome3: mix(shine('#f4f7fa'), '#23272c'), boss: mix('#1b1513', '#5e1509', { ...EYES, steel: '#8a5a3a' }),
  racer: mix('#cf1d12', '#15161a', { ...EYES, steel: '#b9bec4' }), racer2: mix('#f0b400', '#15161a', { ...EYES, steel: '#b9bec4' }), racer3: mix('#1f63d2', '#e9e6df', { ...EYES, steel: '#b9bec4' }), racer4: mix('#e9e6df', '#cf1d12', { ...EYES, steel: '#b9bec4' }),
  fuel: mix('#eae6da', '#d8231a', EYES), farm: mix('#8e2f22', '#e6dfd0', { steel: '#9aa1a6', dark: '#4a4038' }), stone: mix('#b9a98c', '#8f8068', { dark: '#5f5648', steel: '#8b8f92' }), plant: mix('#c9c4b6', '#d9601c', { dark: '#33373b', steel: '#a9b0b6' }), leaf: mix('#5e7a2c', '#7f9438', { dark: '#4b3824' }), leaf2: mix('#a8742a', '#c49a35', { dark: '#4b3824' }),
  concrete: mix('#aaa69c', '#86837b', { dark: '#3c3e42', steel: '#8a9096' }), iron: mix('#a8351f', '#e8e2d4', { steel: '#8b9298' }), crane: mix('#f0ae0e', '#8e8b84', { steel: '#c9ccd0' }), net: mix('#ef6a1a', '#2e8a58'), brick: mix('#93402e', '#d3c8b2', { dark: '#4a4744', steel: '#8f979d' }), tower: mix('#c2beb4', '#8d8a83', { steel: '#6f92ab' }), tower2: mix('#4d545b', '#c2beb4', { steel: '#4f7f8e' }), bus: mix('#f0a202', '#e9e6df', { tail: ['#a01208', .4], lamp: ['#d8d4c8', .1] }), play: mix('#e03a2c', '#2b7fd4', { steel: '#f3c318' }),
  barrier: mix('#f1efe8', '#ee5d10', { dark: '#3a3b3d', steel: '#9aa1a6' }), dirt: mix('#7a5c3e', '#92704c', { dark: '#4b3824' }), tan2: mix('#d2bd94', '#f0e8d8', { dark: '#6b4a3a' }), bone2: mix('#efe8d8', '#fbf8f0', { dark: '#5b5550' }), slate2: mix('#8fa6b8', '#f1efe6', { dark: '#3f4852' }), brick2: mix('#7d3428', '#cdbfa6', { dark: '#3d3a38' }), rail: mix('#a98f69', '#8a7150'), moss2: mix('#4f7a35', '#7aa04a'),
  cozy1: mix('#9c3b2c', '#f3ead6', { dark: '#4a4148', lamp: ['#ffc566', 3.4] }), cozy2: mix('#3f6f73', '#f3ead6', { dark: '#3d3a44', lamp: ['#ffc566', 3.4] }), cozy3: mix('#c7a25a', '#f3ead6', { dark: '#4b3c3a', lamp: ['#ffc566', 3.4] }), xmas: mix('#ffffff', '#ffffff', { lamp: ['#ffd27a', 6], tail: ['#ff2a18', 6], hot: ['#2fe06a', 5] }), snow: mix('#eef3f9', '#dbe5f0', { dark: '#c3cfdd' }), snowpine: mix('#e8eff7', '#486a52', { dark: '#4b3824' }),
  sunflower: mix('#56812c', '#efb81e'), duck: mix('#7b5a3a', '#1f7a4a', {}), cow: mix('#f1ede4', '#1d1a18', { dark: '#d99a8e' }), cow2: mix('#7c4527', '#efe6d6', { dark: '#d9a08c' }), tractor: mix('#c9281c', '#f0c23a'), arrow: mix('#1a1a1a', '#1a1a1a', { lamp: ['#ffa81c', 9] }), deck: mix('#4a4b4f', '#e9e4d6', { dark: '#e2a92a' }), diner: mix('#d9dde0', '#b3262a', { tail: ['#ff3a2a', 4], hot: ['#2fb8ff', 5] }), store: mix('#d8d0c0', '#b8321f', { dark: '#4a4a4c', steel: '#b9bec2' }), bump: mix('#f2b81c', '#1b1b1c'), cart: mix('#c22a1c', '#dfe3e6', { steel: '#c4cad0' }), bin: mix('#2f6b8f', '#f2f6fb', { dark: '#20262c' }),
  condo: mix('#f4ead8', '#e8b184', { dark: '#b04a2f', steel: '#e8e4da' }), condo2: mix('#f4ead8', '#7fc0bc', { dark: '#b04a2f', steel: '#e8e4da' }), hedge: mix('#35702f', '#4a8a3a'), palm: mix('#3f8a35', '#66ab45', { dark: '#8a6a45' }),
  car1: mix('#7d2f2a', '#26282c', { lamp: ['#d8d4c8', .1], tail: ['#7a1610', .2] }), car2: mix('#cbc8bf', '#26282c', { lamp: ['#d8d4c8', .1], tail: ['#7a1610', .2] }), car3: mix('#3c4f6b', '#26282c', { lamp: ['#d8d4c8', .1], tail: ['#7a1610', .2] }), car4: mix('#63676c', '#26282c', { lamp: ['#d8d4c8', .1], tail: ['#7a1610', .2] }), car5: mix('#39503f', '#26282c', { lamp: ['#d8d4c8', .1], tail: ['#7a1610', .2] }), car6: mix('#a48a4c', '#26282c', { lamp: ['#d8d4c8', .1], tail: ['#7a1610', .2] }),
  cop: mix('#f4f4f1', '#14161a', { lamp: ['#fff3d8', 8], tail: ['#ff2410', 8] }),
};
PAL.deck[3] = '#4b4c50'; for (const k of ['rust', 'moss', 'slate', 'bone']) PAL[k][8] = '#d3a669';      // light planks: a brown flatbed vanished on a brown road
const ROW = {}; { const names = Object.keys(PAL), d = new Float32Array(16 * names.length * 4); names.forEach((n, r) => { ROW[n] = r; PAL[n].forEach((c, i) => { const [h, e] = Array.isArray(c) ? c : [c, 0], q = lin(h), o = (r * 16 + i) * 4; d[o] = q.r; d[o + 1] = q.g; d[o + 2] = q.b; d[o + 3] = e; }); });
  const t = new T.DataTexture(d, 16, names.length, T.RGBAFormat, T.FloatType); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; U.pal.value = t; U.rows = names.length; }
const MR = [[.12, .4], [.1, .5], [.15, .62], [0, .92], [.92, .3], [.55, .07], [0, .4], [0, .4], [0, .9], [0, .4], [.3, .5], [0, 1]].map((a) => new T.Vector2(...a));

const LIMB = `
attribute vec4 tag; attribute vec4 iA; attribute vec4 iB; uniform vec4 uAx[12]; uniform vec2 uHinge;
void limb(inout vec3 p, inout vec3 n){
  int mv=int(tag.y+.5); if(mv==0){}
  else if(mv==11){ p.y-=iA.y; } else if(mv<=10){ vec4 a=uAx[mv-1]; float t=iA.x/max(a.z,.1),c=cos(t),s=sin(t); vec2 q=vec2(p.y-a.y,p.z-a.x); p.y=a.y+q.x*c-q.y*s; p.z=a.x+q.x*s+q.y*c; n.yz=vec2(n.y*c-n.z*s,n.y*s+n.z*c); }
  else if(mv==12){ p.z-=iA.y; }
  else if(mv==13){ float cx=p.x<0.?-uAx[0].x:uAx[0].x,c=cos(iA.x),s=sin(iA.x); vec2 q=p.xy-vec2(cx,uAx[0].y); p.xy=vec2(cx,uAx[0].y)+vec2(q.x*c-q.y*s,q.x*s+q.y*c); n.xy=vec2(n.x*c-n.y*s,n.x*s+n.y*c); p.z-=iA.y; }
  else if(mv==14){ float c=cos(-iA.y),s=sin(-iA.y); vec2 q=vec2(p.y-uHinge.y,p.z-uHinge.x); p.y=uHinge.y+q.x*c-q.y*s; p.z=uHinge.x+q.x*s+q.y*c; n.yz=vec2(n.y*c-n.z*s,n.y*s+n.z*c); }
  else if(mv==16){ float w=p.x>0.?1.:-1.,a=w>0.?iA.y:-iA.z,c=cos(a),s=sin(a); vec2 q=vec2(p.x-w*uHinge.x,p.y-uHinge.y); p.xy=vec2(w*uHinge.x+q.x*c-q.y*s,uHinge.y+q.x*s+q.y*c); n.xy=vec2(n.x*c-n.y*s,n.x*s+n.y*c); }
  else { float c=cos(iA.z),s=sin(iA.z); p.xz=vec2(p.x*c+p.z*s,-p.x*s+p.z*c); n.xz=vec2(n.x*c+n.z*s,-n.x*s+n.z*c); }
  if(tag.z>127.5){ float c=cos(iA.z),s=sin(iA.z); vec2 q=vec2(p.x,p.z-uHinge.x); p.xz=vec2(q.x*c+q.y*s,uHinge.x-q.x*s+q.y*c); n.xz=vec2(n.x*c+n.z*s,-n.x*s+n.z*c); }
}`;      // the last line: whatever rides behind the kingpin swings with the trailer
const NOISE = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
function paint(s, own) {
  Object.assign(s.uniforms, { uPal: U.pal, uRows: { value: U.rows }, uMR: { value: MR }, uTime: U.time, uGlow: U.glow, uGlowBox: U.glowBox, uGlowK: U.glowK, uDust: U.dust, uAx: own.ax, uHinge: own.hinge, uGhost: own.ghost });
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
${LIMB}
uniform sampler2D uPal; uniform float uRows; uniform vec2 uMR[12]; varying vec4 vPC; varying vec3 vMR; varying vec4 vFX; varying vec4 vOP; varying vec3 vWP;`)
    .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normal; vec3 lp=position; limb(lp,objectNormal);')
    .replace('#include <begin_vertex>', `vec3 transformed=lp; vPC=texture2D(uPal,vec2((tag.x+.5)/16.,(iB.x+.5)/uRows)); vec2 mr=uMR[int(tag.x+.5)]; vMR=vec3(mr,tag.w/255.); vFX=vec4(iA.w,iB.y,iB.z,tag.x); vOP=vec4(position,iB.w);
#ifdef USE_INSTANCING
vWP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
#else
vWP=(modelMatrix*vec4(transformed,1.)).xyz;
#endif`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vPC; varying vec3 vMR; varying vec4 vFX; varying vec4 vOP; varying vec3 vWP; uniform float uTime; uniform sampler2D uGlow; uniform vec4 uGlowBox; uniform float uGlowK; uniform vec3 uDust; uniform vec4 uGhost; float gR,gM,gN; ${NOISE}`)
    .replace('#include <color_fragment>', `
gM=vMR.x; gR=vMR.y; if(vPC.a>.01&&vPC.a<.05){ gM=.96; gR=.2; } vec3 base=vPC.rgb; float slot=vFX.w; gN=vn(vOP.xyz*1.1+vOP.w*7.);
if(vPC.a<.1){ float n2=vn(vOP.xyz*3.7+vOP.w*3.); float ru=vFX.y>5.?-1.:vFX.y,r=smoothstep(1.02-ru,1.2-ru,gN*.72+n2*.42); r*=slot==5.?.25:1.;
  base=mix(base,mix(vec3(.17,.052,.018),vec3(.36,.13,.045),n2),r); gM*=1.-r; gR=mix(gR,.95,r);
  float du=smoothstep(3.2,0.,vOP.y)*(.35+.4*n2)*(1.-U_CLEAN); base=mix(base,uDust,du*.6); gR=mix(gR,1.,du*.7); base*=.86+.28*n2; }
diffuseColor.rgb=base;`.replace('U_CLEAN', 'step(9.,vFX.y)'))
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM;')
    .replace('#include <emissivemap_fragment>', `
float lit=vPC.a; if(slot==9.) lit*=.25+1.6*step(.5,fract(uTime*1.6+vOP.w)); if(slot==10.) lit*=min(vFX.z,1.);
totalEmissiveRadiance+=vPC.rgb*lit; float hot=slot==10.||vFX.y>5.||vFX.z>1.5?0.:vFX.z; totalEmissiveRadiance+=vec3(5.,1.05,.12)*hot*hot*smoothstep(.25,.85,gN+hot*.35);
totalEmissiveRadiance+=vec3(1.,.82,.6)*vFX.x*.9;`)
    .replace('#include <aomap_fragment>', `
float ao=vMR.z; reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=ao; reflectedLight.directDiffuse*=mix(1.,ao,.45);
vec2 gq=(vWP.xz-uGlowBox.xy)/uGlowBox.zw; reflectedLight.indirectDiffuse+=texture2D(uGlow,vec2(gq.x,1.-gq.y)).rgb*diffuseColor.rgb*uGlowK*(.35+.65*max(normal.y*.5+.5,0.))*ao;`)
    .replace('#include <dithering_fragment>', '#include <dithering_fragment>\nfloat sm=dot(gl_FragColor.rgb,vec3(1.)); gl_FragColor.rgb=(sm>=0.&&sm<1e6)?min(gl_FragColor.rgb,vec3(40.)):vec3(0.);\nif(uGhost.a>0.) gl_FragColor=vec4(mix(gl_FragColor.rgb,uGhost.rgb,.55)*uGhost.a,uGhost.a);');
}
function machineMat(axles, hinge) {
  const ax = []; for (let i = 0; i < 12; i++) { const a = axles && axles[i]; ax.push(a ? new T.Vector4(a[0], a[1], a[2], 0) : new T.Vector4()); }
  const own = { ax: { value: ax }, hinge: { value: new T.Vector2(...(hinge || [0, 0])) }, ghost: { value: new T.Vector4() } };
  const m = new T.MeshStandardMaterial({ side: T.DoubleSide, envMapIntensity: 1 }); m.onBeforeCompile = (s) => paint(s, own); m.customProgramCacheKey = () => 'machine'; m.own = own;
  const d = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); d.onBeforeCompile = (s) => { s.uniforms.uAx = own.ax; s.uniforms.uHinge = own.hinge; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + LIMB).replace('#include <begin_vertex>', 'vec3 transformed=position; vec3 dn=vec3(0.); limb(transformed,dn);'); }; d.customProgramCacheKey = () => 'machineDepth';
  return { m, d, own };
}
// ---- a geometry that many instances share; each user gets its own instance numbers
function share(g, cap, from, count) {
  const n = new T.BufferGeometry(); n.setIndex(g.index); for (const k of ['position', 'normal', 'tag']) n.setAttribute(k, g.attributes[k]);
  for (const k of ['iA', 'iB']) { const a = new T.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(T.DynamicDrawUsage); n.setAttribute(k, a); }
  if (count) n.setDrawRange(from, count); n.boundingSphere = new T.Sphere(new T.Vector3(), 1e4); return n;
}
class Crowd {
  constructor(scene, geo, mat, cap, o = {}) { this.cap = cap; this.g = share(geo, cap, o.from, o.count); this.mesh = new T.InstancedMesh(this.g, mat.m, cap); this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); this.mesh.customDepthMaterial = mat.d; this.mesh.castShadow = o.shadow !== false; this.mesh.receiveShadow = o.receive !== false; this.mesh.frustumCulled = false; this.a = this.g.attributes.iA; this.b = this.g.attributes.iB; this.n = 0; scene.add(this.mesh); this.scene = scene; }
  add(m, a0, a1, a2, a3, b0, b1, b2, b3) { if (this.n >= this.cap) return; const i = this.n++ * 4, A = this.a.array, B = this.b.array; m.toArray(this.mesh.instanceMatrix.array, i * 4); A[i] = a0; A[i + 1] = a1; A[i + 2] = a2; A[i + 3] = a3; B[i] = b0; B[i + 1] = b1; B[i + 2] = b2; B[i + 3] = b3; }
  end() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.mesh.instanceMatrix.needsUpdate = this.a.needsUpdate = this.b.needsUpdate = true; } this.n = 0; }
  drop() { this.scene.remove(this.mesh); this.g.dispose(); }
}
// ---- models.json -> geometry
const bytes = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
function readModel(r) {
  const v = bytes(r.v), n = r.nv, i16 = new Int16Array(v), i8 = new Int8Array(v), u8 = new Uint8Array(v), pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), tag = new Uint8Array(n * 4), k = r.span / 32767;
  for (let i = 0; i < n; i++) { pos[i * 3] = i16[i * 8] * k; pos[i * 3 + 1] = i16[i * 8 + 1] * k; pos[i * 3 + 2] = i16[i * 8 + 2] * k; const o = i * 16; nor[i * 4] = i8[o + 8]; nor[i * 4 + 1] = i8[o + 9]; nor[i * 4 + 2] = i8[o + 10]; tag[i * 4] = u8[o + 12]; tag[i * 4 + 1] = u8[o + 13]; tag[i * 4 + 2] = u8[o + 14]; tag[i * 4 + 3] = u8[o + 11]; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 4, true)); g.setAttribute('tag', new T.BufferAttribute(tag, 4)); g.setIndex(new T.BufferAttribute(r.wide ? new Uint32Array(bytes(r.i)) : new Uint16Array(bytes(r.i)), 1));
  const b = r.box, mat = machineMat(r.axles, r.hinge); return { name: r.name, geo: g, mat, box: b, len: b[5] - b[2], wid: b[3] - b[0], tall: b[4], mid: (b[2] + b[5]) / 2, bits: r.bits, axles: r.axles, hinge: r.hinge };
}
// ---- a boss outline: the machine's own sharp edges as thin bright lines, drawn over fire and smoke. Lit = the strength it has left, dark from the tail forward.
function edgesOf(M) {
  if (M.wire) return M.wire; const P = M.geo.attributes.position.array, G = M.geo.attributes.tag.array, I = M.geo.index.array, id = new Map(), w = new Int32Array(P.length / 3), E = new Map(), out = [], g3 = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
  for (let i = 0; i < w.length; i++) { const k = Math.round(P[i * 3] * 25) + ',' + Math.round(P[i * 3 + 1] * 25) + ',' + Math.round(P[i * 3 + 2] * 25); let n = id.get(k); if (n === undefined) id.set(k, n = id.size); w[i] = n; }
  for (let i = 0; i < I.length; i += 3) {
    const v = [I[i], I[i + 1], I[i + 2]], c = v.map((j) => w[j]), mv = G[v[0] * 4 + 1]; if (c[0] === c[1] || c[1] === c[2] || c[0] === c[2] || (mv && mv < 11)) continue; const a = g3(v[0]), b = g3(v[1]), d = g3(v[2]), n = [(b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]), (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]), (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])], l = hypot(...n); if (l < 1e-6) continue;
    for (let e = 0; e < 3; e++) { const x = c[e], y = c[(e + 1) % 3], k = min(x, y) * 1048576 + max(x, y), o = E.get(k); if (!o) E.set(k, { a: v[e], b: v[(e + 1) % 3], n: n.map((q) => q / l), sharp: true, two: false }); else { const t = Math.abs(o.n[0] * n[0] + o.n[1] * n[1] + o.n[2] * n[2]) / l; if (!o.two) o.sharp = t < .79; else if (t < .79) o.sharp = true; o.two = true; } }
  }
  for (const o of E.values()) if (o.sharp) { const a = g3(o.a), b = g3(o.b), l = hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (l > .6) out.push([l, a, b, G[o.a * 4 + 1], G[o.a * 4 + 2]]); }
  M.bits.forEach((b, i) => { if (i < 2 || b[9] || !M.axles.length) return; let k = 0; M.axles.forEach((a, j) => { if (Math.abs(a[0] - b[4]) < Math.abs(M.axles[k][0] - b[4])) k = j; }); const [z, y, r] = M.axles[k], x = b[2] + Math.sign(b[2]) * b[5], q = (j, f) => [x, y + cos(j / 14 * PI * 2) * r * f, z + sin(j / 14 * PI * 2) * r * f], t = b[8] ? 128 : 0; for (let j = 0; j < 14; j++) { out.push([3, q(j, 1), q(j + 1, 1), k + 1, t]); if (j % 2) out.push([1.1, q(j, .5), q(j + 2, .5), k + 1, t]); if (j % 5 === 0) out.push([1.6, q(j, .5), q(j, 1), k + 1, t]); } });
  out.sort((a, b) => b[0] - a[0]); out.length = min(out.length, 1500); const D = (p, q) => hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), keep = [], twin = [], near = (k, o) => Math.abs(k[1][0] + k[2][0] - o[1][0] - o[2][0]) < .8 && Math.abs(k[1][1] + k[2][1] - o[1][1] - o[2][1]) < .8 && Math.abs(k[1][2] + k[2][2] - o[1][2] - o[2][2]) < .8; for (const o of out) (keep.some((k) => near(k, o) && min(D(k[1], o[1]) + D(k[2], o[2]), D(k[1], o[2]) + D(k[2], o[1])) < .8) ? twin : keep).push(o); out.length = 0; out.push(...keep, ...twin); out.length = min(out.length, 1300);      // longest first and no doubles, so a small picture can stop early
  const n = out.length, e0 = new Float32Array(n * 3), e1 = new Float32Array(n * 3), tg = new Uint8Array(n * 4); out.forEach((o, i) => { e0.set(o[1], i * 3); e1.set(o[2], i * 3); tg[i * 4 + 1] = o[3]; tg[i * 4 + 2] = o[4]; });
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('e0', new T.InstancedBufferAttribute(e0, 3)); g.setAttribute('e1', new T.InstancedBufferAttribute(e1, 3)); g.setAttribute('tag', new T.InstancedBufferAttribute(tg, 4)); g.instanceCount = n; g.all = n; return M.wire = g;
}
const WV = LIMB.replace('attribute vec4 iA; attribute vec4 iB;', 'uniform vec4 iA;') + `
attribute vec3 e0,e1; uniform vec2 uPx,uZ; uniform float uW; varying float vT,vY;
void main(){ vec3 a=e0,b=e1,n=vec3(0.,1.,0.),m=n; limb(a,n); limb(b,m); vec4 va=modelViewMatrix*vec4(a,1.),vb=modelViewMatrix*vec4(b,1.); va.xyz*=.996; vb.xyz*=.996; vec4 A=projectionMatrix*va,B=projectionMatrix*vb;
  vec2 d=(B.xy/B.w-A.xy/A.w)/uPx; float l=length(d); d=l>.01?d/l:vec2(1.,0.); vec4 p=mix(A,B,position.x); p.xy+=(vec2(-d.y,d.x)*position.y+d*(position.x-.5)*.8)*uW*uPx*p.w; vY=position.y; vT=(uZ.y-mix(e0.z,e1.z,position.x))/(uZ.y-uZ.x); gl_Position=p; }`;
const WF = `uniform float uF,uK,uHot,uTime; varying float vT,vY;
void main(){ float on=smoothstep(uF+.012,uF-.012,vT),cut=exp(-abs(vT-uF)*34.)*step(uF,.985)*uK,y=abs(vY),core=1.-smoothstep(.34,.52,y),e=max(core,(1.-smoothstep(.8,1.,y))*.8*smoothstep(.4,.9,uK)); vec3 c=mix(vec3(.5,.035,.02),vec3(.16,1.05,2.5)*(1.+.25*sin(vT*26.+uTime*9.)*uK),on); c=mix(c,vec3(5.,2.2,.6),cut*.9)+vec3(2.2)*uHot; c*=core;
  float a=e*uK*mix(.75,1.,max(on,cut)); gl_FragColor=vec4(c*a,a); }`;
class Wire {
  constructor(scene, M) { this.u = { uAx: M.mat.own.ax, uHinge: M.mat.own.hinge, iA: { value: new T.Vector4() }, uPx: { value: new T.Vector2() }, uZ: { value: new T.Vector2(M.box[2], M.box[5]) }, uW: { value: 1 }, uF: { value: 1 }, uK: { value: 0 }, uHot: { value: 0 }, uTime: U.time }; const m = new T.ShaderMaterial({ vertexShader: WV, fragmentShader: WF, uniforms: this.u, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneFactor });      // the picture's alpha goes above 1 along the lines, which tells the finish to keep the glow off them
    this.mesh = new T.Mesh(edgesOf(M), m); this.mesh.matrixAutoUpdate = false; this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.used = false; scene.add(this.mesh); }
  set(m, a0, a1, a2, f, k, hot, w, h, px, lines) { const u = this.u, g = this.mesh.geometry; g.instanceCount = min(g.all, lines | 0); this.mesh.matrix.copy(m); u.iA.value.set(a0, a1, a2, 0); u.uF.value = f; u.uK.value = k; u.uHot.value = hot; u.uPx.value.set(2 / w, 2 / h); u.uW.value = px; this.used = true; }
  end() { this.mesh.visible = this.used; this.used = false; }
}
// ---- plain parts for weapons and buildings, painted from the same slots
class Build {
  constructor() { this.p = []; this.n = []; this.t = []; this.i = []; this.m = new T.Matrix4(); this.mv = 0; this.ao = 1; }
  at(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { this.m.compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1)); return this; }
  tri(pts, slot, nor) { const b = this.p.length / 3, v = pts.map((q) => new T.Vector3(...q).applyMatrix4(this.m)); let f; if (!nor) f = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).normalize(); v.forEach((q, i) => { this.p.push(q.x, q.y, q.z); const w = nor ? new T.Vector3(...nor[i]).transformDirection(this.m) : f; this.n.push(w.x, w.y, w.z); this.t.push(slot, this.mv, 0, 255 * this.ao * (this.shade ? min(1, .45 + q.y * this.shade) : 1)); }); for (let i = 2; i < v.length; i++) this.i.push(b, b + i - 1, b + i); return this; }
  box(cx, cy, cz, sx, sy, sz, slot = 0, top = 1) { const x = sx / 2, y = sy / 2, z = sz / 2, q = (a, b, c) => [cx + a * x * (b > 0 ? top : 1), cy + b * y, cz + c * z * (b > 0 ? top : 1)]; for (const f of [[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]]) this.tri(f.map((c) => q(...c)), slot); return this; }
  cyl(a, b, r0, r1, n = 10, slot = 4, cap = true) { const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A).normalize(), u = (Math.abs(d.y) > .9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0)).cross(d).normalize(), w = d.clone().cross(u), P = (c, r, k) => c.clone().addScaledVector(u, cos(k) * r).addScaledVector(w, sin(k) * r).toArray(), N = (k) => u.clone().multiplyScalar(cos(k)).addScaledVector(w, sin(k)).toArray(); for (let i = 0; i < n; i++) { const k = i / n * PI * 2, l = (i + 1) / n * PI * 2; this.tri([P(A, r0, k), P(A, r0, l), P(B, r1, l), P(B, r1, k)], slot, [N(k), N(l), N(l), N(k)]); } if (cap) { const c0 = [], c1 = []; for (let i = 0; i < n; i++) { c0.push(P(A, r0, -i / n * PI * 2)); c1.push(P(B, r1, i / n * PI * 2)); } if (r0 > .001) this.tri(c0, slot); if (r1 > .001) this.tri(c1, slot); } return this; }
  ball(x, y, z, r, slot, n = 8, sy = 1, bump = 0, seed = 1) { const h = max(4, n >> 1), f = (i, j) => { const a = i / n * PI * 2, b = j / h * PI, k = 1 + bump * sin(seed * 9 + (i % n) * 2.3 + j * 3.1) * (j && j < h ? 1 : 0); return [cos(a) * sin(b) * k, cos(b) * k, -sin(a) * sin(b) * k]; }; for (let i = 0; i < n; i++) for (let j = 0; j < h; j++) { const q = [f(i, j + 1), f(i + 1, j + 1), f(i + 1, j), f(i, j)], c = j === 0 ? q.slice(0, 3) : j === h - 1 ? [q[0], q[2], q[3]] : q; this.tri(c.map((v) => [x + v[0] * r, y + v[1] * r * sy, z + v[2] * r]), slot, bump ? null : c); } return this; }
  move(k) { this.mv = k; return this; }
  geo() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(this.n), 3)); g.setAttribute('tag', new T.BufferAttribute(new Uint8Array(this.t.map((v) => min(255, v))), 4)); g.setIndex(new T.BufferAttribute(new Uint32Array(this.i), 1)); return g; }
}
// ---- the weapons, in feet, pivot at the mount, muzzle toward +z. Every gun has three builds.
const GUNS = {
  flamer: (b, l) => { const L = 3.4 + l * .5, two = l > 0, X = two ? .85 : 0; b.cyl([0, -1, 0], [0, .2, 0], 1, .8, 12, 2).box(0, .8, -.5, two ? 2.6 : 1.9, 1.2, 2, 0); for (const s of [1, -1]) b.cyl([s * 1.55, 1, -2.4], [s * 1.55, 1, .5], .56 + l * .06, .56 + l * .06, 12, 1).cyl([s * 1.55, 1, .5], [s * 1.55, 1, .9], .5, .16, 12, 4).cyl([s * 1.55, 1, -1.6], [s * 1.55, 1, -1.35], .66 + l * .06, .66 + l * .06, 12, 4); for (const s of two ? [1, -1] : [1]) { b.cyl([s * X, .9, .4], [s * X, .9, L], .28, .28, 10, 4).cyl([s * X, .9, L - .5], [s * X, .9, L + .6], .4, .66, 12, 2).cyl([s * X, .9, L + .55], [s * X, .9, L + .62], .5, .5, 12, 10); for (let i = 0; i < 3 + l; i++) b.cyl([s * X, .9, 1 + i * .5], [s * X, .9, 1.18 + i * .5], .46, .46, 10, i % 2 ? 1 : 10); } b.tip = [0, .9, L + .8]; },
  saw: (b, l) => { const L = 5 + l * .5, r = 1.35 + l * .12, n = l > 1 ? 2 : 1; b.cyl([0, -.8, 0], [0, .2, 0], 1.3, 1.1, 12, 2).box(0, .7, .2, n > 1 ? 2.6 : 1.9, .8, L, 0).box(0, 1.1, -2.2, n > 1 ? 2.9 : 2.3, 1.7, 1.1, 1); for (const s of [1, -1]) b.box(s * (n > 1 ? 1.35 : .85), 1.45, .8, .24, .8, L * .92, 4).box(s * (n > 1 ? 1.35 : .85), 1.95, .8, .12, .12, L * .9, 10); for (let i = 0; i < n; i++) { const x = n > 1 ? (i ? .62 : -.62) : 0; b.move(1).cyl([x - .1, 2, 1.1], [x + .1, 2, 1.1], r, r, 20, 4).cyl([x - .14, 2, 1.1], [x + .14, 2, 1.1], r * .34, r * .34, 10, 10); for (let k = 0; k < 12; k++) { const a = k / 12 * PI * 2; b.box(x, 2 + sin(a) * (r + .1), 1.1 + cos(a) * (r + .1), .2, .34, .34, 1); } b.move(0); } b.wheel = [1.1, 2, r]; b.tip = [0, 2, L * .5 + 1]; },
  skid: (b, l) => { const two = l > 0, X = two ? .95 : 0, n = l === 2 ? 8 : 6, L = 3.6 + l * .5; b.cyl([0, -1, 0], [0, .1, 0], .8, .6, 10, 2).box(0, .5, -.4, two ? 1.4 : 1.1, 1, 1.9, 0).box(0, .5, -1.6, 1.5, 1.2, .8, 1); for (const s of two ? [1, -1] : [1]) { b.box(s * X, .55, .5, .85, .95, 1.5, 0).cyl([s * X, .55, 1.2], [s * X, .55, 1.6], .55, .55, 12, 1); b.move(13); for (let i = 0; i < n; i++) { const a = i / n * PI * 2; b.cyl([s * X + cos(a) * .3, .55 + sin(a) * .3, 1.4], [s * X + cos(a) * .3, .55 + sin(a) * .3, 1.4 + L], .1, .1, 5, 4); } b.cyl([s * X, .55, 1.4 + L * .6], [s * X, .55, 1.6 + L * .6], .46, .46, 12, 2).cyl([s * X, .55, 1.3 + L], [s * X, .55, 1.42 + L], .44, .44, 12, 10); b.move(0); } b.axis = [X, .55, 1]; b.tip = [X, .55, 1.6 + L]; },
  service: (b, l) => { const n = [2, 3, 5][l], w = .8, c = l === 2 ? 3 : n, r = l === 2 ? 2 : 1; b.cyl([0, -1.4, 0], [0, .1, 0], .9, .7, 10, 2).box(0, .3, 0, c * w * 2 + .5, .35, 2, 2); for (const s of [1, -1]) for (let j = 0; j < r; j++) { const y = 1 + j * 1.05; b.box(s * (c * w / 2 + .3), y, .2, c * w + .3, 1, 4.6, 0).box(s * (c * w / 2 + .3), y, -1.2, c * w + .42, 1.1, .35, 1); for (let i = 0; i < c; i++) b.cyl([s * (.7 + i * w), y, 2.3], [s * (.7 + i * w), y, 2.75], .34, .34, 8, 2).cyl([s * (.7 + i * w), y, 2.6], [s * (.7 + i * w), y, 3.1], .24, .02, 8, 1); } b.tip = [0, 1.4, 3]; },
  tack: (b, l) => { const L = 4 + l * .8, r = .42 + l * .1; b.cyl([0, -1, 0], [0, .2, 0], 1, .8, 12, 2).box(0, .8, -.3, 1.5, 1.2, 2.2, 0).cyl([-1.1, .8, -.6], [1.1, .8, -.6], .6, .6, 12, 1); b.move(12).cyl([0, .9, .6], [0, .9, L], r, r * .8, 12, 4).cyl([0, .9, L - .5], [0, .9, L + .3], r * 1.5, r * 1.25, 12, 2).cyl([0, .9, L + .25], [0, .9, L + .32], r * .9, r * .9, 12, 10).move(0); if (l) for (const s of [1, -1]) b.cyl([s * (r + .55), 1.3, -.8], [s * (r + .55), 1.3, 1.6], .36, .36, 8, 1); b.tip = [0, .9, L + .4]; },
  excavator: (b, l) => { const L = 3.4 + l * .6; b.cyl([0, -.8, 0], [0, .2, 0], .8, .6, 10, 2).box(0, .8, -.2, 1.3 + l * .2, 1.3, 2.6, 0).box(0, .8, -1.7, 1.6 + l * .2, 1.5, .7, 2); for (let i = 0; i < 4 + l; i++) b.cyl([0, .8, 1.2 + i * .5], [0, .8, 1.4 + i * .5], .62, .62, 12, i % 2 ? 1 : 4); b.cyl([0, .8, 1], [0, .8, L], .34, .34, 10, 10).cyl([0, .8, L], [0, .8, L + .5], .5, .62, 12, 4).cyl([0, .8, L + .5], [0, .8, L + .56], .46, .46, 12, 10); if (l) for (const s of [1, -1]) b.box(s * (.95 + l * .1), .8, .2, .3, .5, 3.2, 10); b.tip = [0, .8, L + .7]; },
  roller: (b, l) => { b.cyl([0, -.4, 0], [0, .3, 0], 1.3, 1.1, 12, 2).cyl([0, .3, 0], [0, .9, 0], 1.5, 1.5, 16, 0).cyl([0, .9, 0], [0, 1.05, 0], 1.2, 1.2, 16, 10); for (let i = 0; i < 4 + l * 2; i++) { const a = i / (4 + l * 2) * PI * 2; b.move(11).cyl([cos(a) * 1.05, .9, sin(a) * 1.05], [cos(a) * 1.05, 2 + l * .3, sin(a) * 1.05], .22, .22, 8, 4).move(0); } b.cyl([0, 1, 0], [0, 2.5 + l * .4, 0], .5, .38, 12, 1).cyl([0, 2.5 + l * .4, 0], [0, 2.8 + l * .4, 0], .8, .8, 14, 10); b.tip = [0, 2.8, 0]; },
  dump: (b, l) => { const n = l === 2 ? 2 : 1, L = 5 + l * .6, r = .95 + l * .12; b.cyl([0, -.8, 0], [0, .3, 0], 1.9, 1.6, 14, 2).box(0, .9, -.6, 2.6 + (n - 1) * 1.6, 1.4, 3, 0).box(0, .9, -2.2, 2.2 + (n - 1) * 1.6, 1.8, .7, 1); for (let i = 0; i < n; i++) { const x = n === 2 ? (i ? 1.15 : -1.15) : 0; b.move(12).cyl([x, 1.2, 0], [x, 1.2, L], r, r * .86, 14, 4).cyl([x, 1.2, L - .7], [x, 1.2, L], r * 1.18, r * 1.18, 14, 2).cyl([x, 1.2, L], [x, 1.2, L + .05], r * .72, r * .72, 14, 10).cyl([x, 1.2, 1.2], [x, 1.2, 1.7], r * 1.14, r * 1.14, 14, 1).move(0); } b.tip = [0, 1.2, L + .3]; },
  grader: (b, l) => { const H = 3.4 + l * .7; b.cyl([0, -.4, 0], [0, .3, 0], 1.4, 1.1, 12, 2).cyl([0, .3, 0], [0, H, 0], .55, .34, 10, 4); for (let i = 0; i < 5 + l * 2; i++) { const y = .7 + i * (H - 1) / (4 + l * 2); b.cyl([0, y, 0], [0, y + .2, 0], 1.15 - i * .07, 1.15 - i * .07, 14, i % 2 ? 1 : 0); } b.ball(0, H + .55, 0, .85 + l * .12, 4, 14).cyl([0, H + .05, 0], [0, H + .16, 0], .95 + l * .1, .95 + l * .1, 16, 10); if (l) for (const s of [1, -1]) b.cyl([s * 1.5, 0, 0], [s * 1.5, H * .7, 0], .2, .14, 8, 2).ball(s * 1.5, H * .7 + .25, 0, .36, 10, 8); b.tip = [0, H + .6, 0]; },
  telehandler: (b, l) => { const L = 9 + l * 1.4; b.cyl([0, -1, 0], [0, .1, 0], .9, .8, 10, 2).box(0, .8, -.8, 1.7, 1.6, 3, 0).box(0, .8, -2.6, 1.3, 1.2, .8, 1); b.move(12); for (const s of [1, -1]) b.box(s * .52, .8, L / 2, .3, .62, L, 4).box(s * .3, .8, L / 2, .1, .24, L - .4, 10); for (let i = 0; i < 6 + l; i++) b.box(0, .8, 1 + i * (L - 1.4) / (5 + l), 1.6 + (i % 2) * .25, 1.15, .42, i % 2 ? 1 : 2); if (l === 2) for (const s of [1, -1]) b.cyl([s * 1.05, .3, .5], [s * 1.05, .3, L * .7], .22, .22, 8, 10); b.move(0); b.tip = [0, .8, L + .3]; },
};
function gun(kind, l) {                                  // the fourth build is the third one with everything bolted on: fuel cells, coils and a fin
  const b = new Build(); GUNS[kind](b, min(l, 2)); if (l > 2) { const w = { dump: 2.9, saw: 2.1, service: 3, flamer: 2.5 }[kind] || 1.7; for (const s of [1, -1]) b.cyl([s * w, -.3, -1.7], [s * w, 2.5, -1.7], .36, .36, 10, 10).cyl([s * w, -.5, -1.7], [s * w, -.2, -1.7], .5, .5, 10, 1).cyl([s * w, 2.4, -1.7], [s * w, 2.8, -1.7], .5, .3, 10, 1).cyl([s * w, 1, -1.7], [s * w, 1.25, -1.7], .5, .5, 10, 4); b.box(0, 2.2, -1.9, .22, 1.5, 2.1, 1).box(0, 3, -1.9, .26, .16, 2.1, 10); }
  const mat = machineMat([b.axis || [0, 0, 1]], [0, 0]); if (b.axis) mat.own.ax.value[0].set(b.axis[0], b.axis[1], 1, 0); if (b.wheel) mat.own.ax.value[0].set(...b.wheel, 0); return { geo: b.geo(), mat, tip: b.tip }; }

// ---- the finish: glow, shockwaves that bend the picture, film curve
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
class Finish {
  constructor(R) {
    this.R = R; this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc = new T.Scene(); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2)); this.q = new T.Mesh(g); this.q.frustumCulled = false; this.sc.add(this.q);
    const mk = (fs, un) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 u;' + fs, uniforms: un, depthTest: false, depthWrite: false });
    this.down = mk(`uniform sampler2D s;uniform vec2 px;uniform float cut;void main(){vec3 c=vec3(0.);c+=texture2D(s,u+px*vec2(-1.,-1.)).rgb;c+=texture2D(s,u+px*vec2(1.,-1.)).rgb;c+=texture2D(s,u+px*vec2(-1.,1.)).rgb;c+=texture2D(s,u+px).rgb;c*=.25;float ok=dot(c,vec3(1.));if(!(ok>=0.&&ok<1e5))c=vec3(0.);if(cut>0.){c=min(c,vec3(24.));float l=max(c.r,max(c.g,c.b));c*=max(l-cut,0.)/max(l,.001);}gl_FragColor=vec4(c,1.);}`, { s: { value: null }, px: { value: new T.Vector2() }, cut: { value: 0 } });
    this.up = mk(`uniform sampler2D s,o;uniform vec2 px;uniform float k;void main(){vec3 c=texture2D(s,u).rgb*4.;c+=(texture2D(s,u+px*vec2(1.,0.)).rgb+texture2D(s,u-px*vec2(1.,0.)).rgb+texture2D(s,u+px*vec2(0.,1.)).rgb+texture2D(s,u-px*vec2(0.,1.)).rgb)*2.;c+=texture2D(s,u+px).rgb+texture2D(s,u-px).rgb+texture2D(s,u+px*vec2(1.,-1.)).rgb+texture2D(s,u+px*vec2(-1.,1.)).rgb;gl_FragColor=vec4(texture2D(o,u).rgb+c/16.*k,1.);}`, { s: { value: null }, o: { value: null }, px: { value: new T.Vector2() }, k: { value: 1 } });
    this.end = mk(`uniform sampler2D s,b;uniform vec4 w[4];uniform float asp,bk,t,ab,hurt,ex,sat;uniform vec3 lift,gain;uniform vec4 fl;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 p=u;float edge=0.;for(int i=0;i<4;i++){if(w[i].w<=0.)continue;vec2 d=(u-w[i].xy)*vec2(asp,1.);float l=length(d),q=(l-w[i].z)/(.028+w[i].z*.22);float k=exp(-q*q)*w[i].w*smoothstep(0.,w[i].z+.03,l);p-=normalize(d+1e-5)/vec2(asp,1.)*k*.017;edge+=k;}
vec2 c=u-.5;float a=ab+edge*.004;vec3 col=vec3(texture2D(s,p+c*a).r,texture2D(s,p).g,texture2D(s,p-c*a).b);vec3 g=texture2D(b,p).rgb;col=col+g*bk*(1.-.9*clamp(texture2D(s,p).a-1.,0.,1.));col+=fl.rgb*fl.a;col*=ex;
float r=dot(c*vec2(1.05,.95),c*vec2(1.05,.95));col*=1.-r*.85;col=mix(col,col*vec3(1.6,.32,.22)+vec3(.12,0.,0.),hurt*smoothstep(.1,.5,r));
col=aces(col*gain+lift);col=pow(col,vec3(1./2.2));float y=dot(col,vec3(.3,.59,.11));col=mix(vec3(y),col,sat);float n=fract(sin(dot(gl_FragCoord.xy+t*60.,vec2(12.9898,78.233)))*43758.5);col+=(n-.5)*.022;gl_FragColor=vec4(col,1.);}`,
      { s: { value: null }, b: { value: null }, w: { value: [0, 1, 2, 3].map(() => new T.Vector4()) }, asp: { value: 1 }, bk: { value: .8 }, t: U.time, ab: { value: 0 }, hurt: { value: 0 }, ex: { value: 1 }, sat: { value: 1.08 }, lift: { value: new T.Vector3() }, gain: { value: new T.Vector3(1, 1, 1) }, fl: { value: new T.Vector4() } });
    this.waves = [];
  }
  size(w, h, aa) {
    for (const t of this.all || []) t.dispose(); const o = { type: this.type || T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false, stencilBuffer: false }; this.w = w; this.h = h;
    this.main = aa ? new T.WebGLMultisampleRenderTarget(w, h, o) : new T.WebGLRenderTarget(w, h, o); if (aa) this.main.samples = 4; this.lv = []; this.lu = []; for (let i = 0, a = w, b = h; i < 5; i++) { a = max(2, a >> 1); b = max(2, b >> 1); this.lv.push(new T.WebGLRenderTarget(a, b, { ...o, depthBuffer: false })); if (i < 4) this.lu.push(new T.WebGLRenderTarget(a, b, { ...o, depthBuffer: false })); } this.all = [this.main, ...this.lv, ...this.lu]; this.end.uniforms.asp.value = w / h;
  }
  pass(m, to) { this.q.material = m; this.R.setRenderTarget(to); this.R.render(this.sc, this.cam); }
  wave(p, k) { this.waves.push({ p: p.clone(), t: 0, k }); if (this.waves.length > 4) this.waves.shift(); }
  render(scene, cam, dt) {
    const R = this.R, d = this.down.uniforms, q = this.up.uniforms, e = this.end.uniforms, v = new T.Vector3(); R.setRenderTarget(this.main); R.clear(); R.render(scene, cam);
    let s = this.main; this.lv.forEach((l, i) => { d.s.value = s.texture; d.px.value.set(.5 / s.width, .5 / s.height); d.cut.value = i ? 0 : 1.05; this.pass(this.down, l); s = l; });
    for (let i = 3; i >= 0; i--) { q.s.value = s.texture; q.o.value = this.lv[i].texture; q.px.value.set(1 / s.width, 1 / s.height); q.k.value = .92; this.pass(this.up, this.lu[i]); s = this.lu[i]; }
    e.w.value.forEach((w, i) => { const a = this.waves[i]; if (!a) { w.w = 0; return; } a.t += dt; const k = a.t / (.32 + a.k * .12); if (k >= 1) { a.dead = 1; w.w = 0; return; } v.copy(a.p).project(cam); w.set(v.x * .5 + .5, v.y * .5 + .5, (.02 + k * .17) * a.k * (this.zoom || 1), (1 - k) * min(1, a.k)); }); this.waves = this.waves.filter((a) => !a.dead);
    e.s.value = this.main.texture; e.b.value = s.texture; this.pass(this.end, null);
  }
}
return { T, U, PAL, ROW, lin, machineMat, Crowd, Wire, edgesOf, readModel, Build, gun, Finish, NOISE, share };
})();
