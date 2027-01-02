// src/weapons/glove.js — rounds off the arms' coarse mesh and cuts a fingerless tactical glove for it out of the hand's own surface:
// a padded cloth shell with real hems on the fingers, a knuckle guard and a strap round the wrist
import * as THREE from 'three';
const V3 = THREE.Vector3;

// value noise and relief from a height (rlf, metres), shared by the skin and the glove
export const NOISE = `
float aH(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float aN(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);float a=i.z*57.,b=a+57.;
  #define AL(z) mix(mix(aH(i.xy+z),aH(i.xy+vec2(1.,0.)+z),f.x),mix(aH(i.xy+vec2(0.,1.)+z),aH(i.xy+1.+z),f.x),f.y)
  return mix(AL(a),AL(b),f.z);}
`;
export const BUMP = `
vec3 armBump(vec3 N){ vec3 p=-vViewPosition,sx=dFdx(p),sy=dFdy(p),a=cross(sy,N),b=cross(N,sx); float dt=dot(sx,a); vec3 gr=sign(dt)*(dFdx(rlf)*a+dFdy(rlf)*b)*1.24; gr*=smoothstep(.2,.65,abs(dot(N,normalize(vViewPosition)))); gr*=min(1.,RMAX*abs(dt)/max(length(gr),1e-20)); return normalize(abs(dt)*N-gr); }
`;

const key = (x, y, z) => Math.round(x * 2e4) + ',' + Math.round(y * 2e4) + ',' + Math.round(z * 2e4);
// the mesh's separate pieces, joined side to side (one corner alone ties the left hand to its forearm): 1 for the corners of
// those that lie wholly beyond the wrist. X: places along the forearm
export function handShell(geo, X) {
  const ix = geo.index.array, n = ix.length / 3, up = Array.from({ length: n }, (_, t) => t), low = Array(n).fill(9), side = new Map(), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, out = new Uint8Array(X.length);
  for (let t = 0; t < n; t++) for (let e = 0; e < 3; e++) { const i = ix[t * 3 + e], j = ix[t * 3 + (e + 1) % 3], k = Math.min(i, j) * 1e5 + Math.max(i, j); if (side.has(k)) up[root(t)] = root(side.get(k)); else side.set(k, t); }
  for (let t = 0; t < n * 3; t++) { const k = root(t / 3 | 0); low[k] = Math.min(low[k], X[ix[t]]); }
  for (let t = 0; t < n * 3; t++) if (low[root(t / 3 | 0)] > .25) out[ix[t]] = 1;
  return out;
}
// a corner: place, normal, texture place, up to four bones, and the numbers carried along (hand share, left arm, hand shell)
const mixC = (a, b, k) => {
  const w = new Map(); a.w.forEach(([j, v]) => w.set(j, v * (1 - k))); b.w.forEach(([j, v]) => w.set(j, (w.get(j) || 0) + v * k));
  const ws = [...w].sort((p, q) => q[1] - p[1]).slice(0, 4), s = ws.reduce((t, q) => t + q[1], 0);
  return { p: a.p.clone().lerp(b.p, k), n: a.n.clone().lerp(b.n, k).normalize(), u: [a.u[0] + (b.u[0] - a.u[0]) * k, a.u[1] + (b.u[1] - a.u[1]) * k], w: ws.map(([j, v]) => [j, v / s]), h: a.h + (b.h - a.h) * k, L: a.L, S: a.S };
};
// split every side in two and push the new corner out to the curve its neighbours' normals ask for: old corners stay where the grips were fitted
export function refine(geo, H, left, shell, levels) {
  const at = geo.attributes, ix = geo.index.array, C = [], N = new Map(), k3 = i => key(at.position.getX(i), at.position.getY(i), at.position.getZ(i)) + (shell[i] ? 'h' : 'f'), a = new V3(), b = new V3(), c = new V3(), ks = [];
  for (let i = 0; i < at.position.count; i++) { ks.push(k3(i)); const w = []; for (let k = 0; k < 4; k++) { const v = at.skinWeight.getComponent(i, k); if (v > .002) w.push([at.skinIndex.getComponent(i, k), v]); }
    C.push({ p: new V3().fromBufferAttribute(at.position, i), n: null, u: [at.uv.getX(i), at.uv.getY(i)], w, h: H[i], L: left[i], S: shell[i] }); if (!N.has(ks[i])) N.set(ks[i], new V3()); }
  for (let t = 0; t < ix.length; t += 3) { const q = [ix[t], ix[t + 1], ix[t + 2]]; a.subVectors(C[q[1]].p, C[q[0]].p); b.subVectors(C[q[2]].p, C[q[0]].p); c.crossVectors(a, b); for (const i of q) N.get(ks[i]).add(c); }
  C.forEach((v, i) => { v.n = N.get(ks[i]).clone(); if (v.n.lengthSq() < 1e-20) v.n.fromBufferAttribute(at.normal, i); v.n.normalize(); });
  let T = Array.from(ix);
  for (let l = 0; l < levels[1]; l++) { const out = [], mid = new Map(), M = (i, j) => { const k = i < j ? i * 1e6 + j : j * 1e6 + i; if (mid.has(k)) return mid.get(k); const A = C[i], B = C[j], v = mixC(A, B, .5);
      const da = a.subVectors(v.p, A.p).dot(A.n), db = b.subVectors(v.p, B.p).dot(B.n), lim = A.p.distanceTo(B.p) * (A.S ? .14 : .035); c.copy(A.n).multiplyScalar(-da).addScaledVector(B.n, -db).multiplyScalar(.5 * .8); if (c.length() > lim) c.setLength(lim); if (A.h > .01 || B.h > .01) v.p.add(c);
      C.push(v); mid.set(k, C.length - 1); return C.length - 1; };
    for (let t = 0; t < T.length; t += 3) { const [i, j, k] = [T[t], T[t + 1], T[t + 2]]; if (l >= levels[C[i].S]) { out.push(i, j, k); continue; } const x = M(i, j), y = M(j, k), z = M(k, i); out.push(i, x, z, x, j, y, z, y, k, x, y, z); }
    T = out; }
  return { C, T };
}
const write = (C, T, extra = {}) => { const g = new THREE.BufferGeometry(), n = C.length, P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), I = new Uint16Array(n * 4), W = new Float32Array(n * 4);
  C.forEach((v, i) => { v.p.toArray(P, i * 3); v.n.toArray(N, i * 3); U.set(v.u, i * 2); v.w.forEach(([j, w], k) => { I[i * 4 + k] = j; W[i * 4 + k] = w; }); });
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
  for (const [k, s, f] of Object.values(extra)) { const A = new Float32Array(n * s); C.forEach((v, i) => A.set(f(v), i * s)); g.setAttribute(k, new THREE.BufferAttribute(A, s)); }
  g.setIndex(T); return g; };

const CUFF = .2565; // the strap's edge, metres down the forearm (the wrist bends at .271)
// D: refined arms; arm[S].toFore: into the forearm's space. Returns the arms without what the glove hides, and the glove
export function cutGlove(D, arm, bones, inv, bind) {
  const { C, T } = D, side = {};
  for (const S of ['L', 'R']) { const B = n => bones.findIndex(b => b.name === `Bip01_${S}_${n}`), hi = B('Hand'), toHand = inv[hi].clone().multiply(bind), J = n => new V3().setFromMatrixPosition(inv[B(n)].clone().invert()).applyMatrix4(inv[hi]);
    const f = [0, 1, 2, 3, 4].map(i => { const a = J(i ? `Finger${i}` : 'Finger01'), b = J(i ? `Finger${i}1` : 'Finger02'), d = b.clone().sub(a), L = d.length(); return { a, d: d.normalize(), hem: L * (i ? .8 : .5) }; });
    side[S] = { hi, fi: B('Forearm'), toHand, toFore: arm[S].toFore, f, z: Math.sign(f[0].a.z) || 1 }; }
  const q = new V3(), r = new V3();
  for (const v of C) { const A = side[v.L ? 'L' : 'R']; v.g = v.p.clone().applyMatrix4(A.toHand); v.x = q.copy(v.p).applyMatrix4(A.toFore).x; v.k = 1; v.d = -.03;
    if (!v.S) { v.d = CUFF - v.x; v.off = .0036; if (v.x > .184) { const k = Math.min(1, (v.x - .184) / .1); v.w = k < 1 ? [[A.fi, 1 - k], [A.hi, k]] : [[A.hi, 1]]; } } // the wrist turns evenly along its length
    else { const nm = bones[v.w[0][0]].name.match(/Finger(\d)(\d?)/); if (nm && !(nm[1] === '0' && !nm[2])) { const F = A.f[+nm[1]]; v.d = Math.max(-.03, q.copy(v.g).sub(F.a).dot(F.d) - F.hem); }
      // how far from the row of knuckles, on the back of the hand
      let k = 1; for (let i = 1; i < 4; i++) { const a = A.f[i].a, b = A.f[i + 1].a, ex = b.x - a.x, ez = b.z - a.z, t = Math.min(1, Math.max(0, ((v.g.x - a.x) * ex + (v.g.z - a.z) * ez) / (ex * ex + ez * ez))); k = Math.min(k, Math.hypot(v.g.x - a.x - ex * t, v.g.z - a.z - ez * t)); }
      const ny = r.copy(v.n).transformDirection(A.toHand).y; v.k = k + .05 * Math.max(0, .25 - ny); const pad = 1 - THREE.MathUtils.smoothstep(v.k, .008, .0125); v.off = .0017 + .0018 * pad; }
    v.g.z *= A.z; }
  const mix = (a, b, k) => { const v = mixC(a, b, k); v.g = a.g.clone().lerp(b.g, k); for (const n of ['x', 'k', 'd', 'off']) v[n] = a[n] + (b[n] - a[n]) * k; return v; };
  const G = [], GT = [], keep = [], id = new Map(), put = v => { if (!id.has(v)) { id.set(v, G.length); G.push({ ...v, p: v.p.clone().addScaledVector(v.n, v.off) }); } return id.get(v); }, cut = new Map();
  for (let t = 0; t < T.length; t += 3) { const tri = [T[t], T[t + 1], T[t + 2]].map(i => C[i]), hide = tri.every(v => v.d < -.0035); if (!hide) keep.push(T[t], T[t + 1], T[t + 2]);
    const poly = [], rim = []; for (let e = 0; e < 3; e++) { const a = tri[e], b = tri[(e + 1) % 3]; if (a.d <= 0) poly.push(a); if ((a.d <= 0) !== (b.d <= 0)) { const i = T[t + e], j = T[t + (e + 1) % 3], k = Math.min(i, j) * 1e6 + Math.max(i, j); if (!cut.has(k)) cut.set(k, mix(a, b, a.d / (a.d - b.d))); poly.push(cut.get(k)); rim.push(cut.get(k)); } }
    for (let i = 1; i < poly.length - 1; i++) GT.push(put(poly[0]), put(poly[i]), put(poly[i + 1]));
    if (rim.length === 2) { // the hem's thickness, down to the skin
      let [a, b] = rim; const c = tri.find(v => v.d <= 0), n = a.p.clone().add(b.p).multiplyScalar(.5).sub(c.p); n.addScaledVector(a.n, -n.dot(a.n)).normalize(); if (q.subVectors(b.p, a.p).cross(a.n).dot(n) > 0) [a, b] = [b, a]; const o = G.length; for (const [v, s] of [[a, 1], [b, 1], [a, -.1], [b, -.1]]) G.push({ ...v, n, d: 0, p: v.p.clone().addScaledVector(v.n, v.off * s) }); GT.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } }
  return { keep, glove: write(G, GT, [['aG', 4, v => [v.g.x, v.g.y, v.g.z, v.S]], ['aK', 3, v => [v.d, v.k, v.x]]]) };
}
export const armsGeo = (C, T, toFore) => { const q = new V3(); return write(C, T, [['aHand', 1, v => [v.h]], ['aArm', 3, v => { q.copy(v.p).applyMatrix4(toFore(v)); return v.L ? [q.x, -q.y, -q.z] : [q.x, q.y, q.z]; }]]); }; // +z is the back of either arm, -y its thumb side

// black ripstop on the back, worn synthetic leather inside, moulded guard over the knuckles, stitched hems, a hook-and-loop strap
export function gloveMaterial(LITE) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .85, metalness: 0, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'attribute vec4 aG;attribute vec3 aK;varying vec4 vG;varying vec3 vK;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=aG;vK=aK;');
    sh.fragmentShader = '#define RMAX .55\nvarying vec4 vG;varying vec3 vK;float rlf=0.,grh=.85;\n' + sh.fragmentShader.replace('void main() {', NOISE + BUMP + `
float ln(float d,float w){return 1.-smoothstep(w*.5,w,abs(d));}
void main() {`).replace('#include <map_fragment>', `
  { vec3 g=vG.xyz; float cuff=1.-step(.5,vG.w),n=aN(g*230.),f=aN(g*900.),m=aN(g*55.),hem=-vK.x,palm=smoothstep(.004,-.006,g.y)*(1.-cuff),pad=(1.-smoothstep(.0095,.0115,vK.y))*(1.-cuff);
    vec2 w=vec2(g.x,g.z)*1500.; float fd=1.-smoothstep(.3,.9,max(fwidth(w.x),fwidth(w.y))),wv=sin(w.x)*sin(w.y)*fd;
    vec3 cloth=vec3(.30,.24,.16)*(1.+wv*.2),lea=vec3(.22,.17,.11)*(.8+.4*n),gd=vec3(.34,.28,.19); // coyote-tan gloves, darker leather palms
    vec3 c=mix(cloth,lea,palm); c=mix(c,gd,pad); grh=mix(mix(.92,.68,palm),.5,pad); rlf=(wv*.00005+(f-.5)*.00012)*(1.-pad)+(m-.5)*.0009*(1.-pad)+(n-.5)*.00035*palm;
    // seams: round the guard, along the back of the hand, the turned hems with their thread
    float sm=ln(vK.y-.0135,.0011)*(1.-palm),s2=ln(g.z-.012-.10*(g.x-.05)*(g.x-.05)*40.,.0011)+ln(g.z+.016-.006*sin(g.x*50.),.0011); s2*=step(.0135,vK.y)*(1.-palm)*(1.-cuff)*step(.008,hem);
    float seam=max(sm,min(s2,1.)*.9)*(1.-cuff); rlf-=seam*.0007;
    float hl=ln(hem-.0042,.0009),th=hl*step(.35,fract((cuff>.5?atan(g.y,g.z)*12.:atan(g.y,g.z)*14.+g.z*380.))); rlf+=smoothstep(.0045,.0025,hem)*.0005-hl*.0003;
    c*=1.-seam*.55; c=mix(c,vec3(.115,.112,.105),th*.55);
    // guard: three grooves between the knuckles' blocks
    rlf+=pad*(.0004*smoothstep(.0095,.004,vK.y)-.0006*ln(fract(g.z*52.)-.5,.12)); c*=1.+pad*.35*(n-.5);
    // strap: ribbed cloth, its tab lying over on the back
    float x=vK.z,tab=cuff*smoothstep(-.019,-.018,g.z)*step(g.z,.03)*step(0.,g.y)*smoothstep(.2605,.2612,x)*(1.-smoothstep(.2795,.2802,x)); float rib=sin(x*2600.)*(1.-smoothstep(.3,1.,fwidth(x)*2600.));
    c=mix(c,vec3(.27,.22,.15)*(1.+rib*.2),cuff*(1.-tab)); c=mix(c,vec3(.36,.30,.21)*(.85+.3*f),tab); rlf+=cuff*rib*.00008+tab*.0008;
    c*=.78+.44*m; c+=vec3(.03,.025,.018)*smoothstep(.55,.95,aN(g*90.+3.))*.35; // dust in the folds and worn edges
    c=mix(c,c*1.7,smoothstep(.0016,.0,hem)*.35);
    diffuseColor.rgb=c*vec3(1.04,1.,.94); } // warm desert light on tan cloth (was a cold winter blue)`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=grh;').replace('#include <normal_fragment_maps>', LITE ? '' : 'normal=armBump(normal);');
  };
  m.customProgramCacheKey = () => 'glove5'; return m;
}
