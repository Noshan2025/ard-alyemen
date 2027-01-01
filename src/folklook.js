// src/folklook.js — what makes the people look alive: the real rifle held in both hands (arms solved onto it, fingers closed round it),
// a shouldered and a lowered stance with breathing between, cloth and skin that answer the light, and a soft shadow where the feet stand.
import * as THREE from 'three';
import { scene, canvasTex } from './core.js';
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);

// ---------- the rifle: the player's own AK model folded into one light mesh shared by everybody ----------
// gun space: origin at the top of the pistol grip, muzzle to +z, 0.88 m long, butt at z = -.28
let ENEMY = null, akGeo = null, akMat = null; const waiting = [];
import('./vehicles/enemy.js').then(m => ENEMY = m).catch(() => {});
function buildAk() {
  if (akGeo || !ENEMY || !ENEMY.akModel) return !!akGeo;
  const src = ENEMY.akModel, parts = []; src.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(src), k = .88 / (bb.max.z - bb.min.z), cx = (bb.min.x + bb.max.x) / 2;
  src.traverse(o => { if (o.isMesh) parts.push(o); });
  const P = [], N = [], U = [], I = [], p = V(), n = V(), nm = new THREE.Matrix3(), cell = .0045;
  for (const o of parts) {
    const g = o.geometry, pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv, ix = g.index, seen = new Map(), map = [];
    if (new THREE.Box3().setFromObject(o).getSize(p).length() * k < .014) continue; // rivets and pins
    nm.getNormalMatrix(o.matrixWorld);
    for (let i = 0; i < pa.count; i++) {
      p.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld); p.set(-(p.x - cx) * k, p.y * k - .09, (bb.max.z - p.z) * k - .28);
      n.fromBufferAttribute(na, i).applyMatrix3(nm).normalize(); n.x = -n.x; n.z = -n.z;
      const key = [p.x, p.y, p.z].map(v => Math.round(v / cell)).join() + '|' + [n.x, n.y, n.z].map(v => Math.round(v)).join() + '|' + Math.round(ua.getX(i) * 40) + ',' + Math.round(ua.getY(i) * 40);
      let j = seen.get(key); if (j === undefined) { j = P.length / 3; seen.set(key, j); P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); U.push(ua.getX(i), ua.getY(i)); } map[i] = j;
    }
    const c = ix ? ix.count : pa.count;
    for (let i = 0; i < c; i += 3) { const [a, b, d] = [0, 1, 2].map(q => map[ix ? ix.getX(i + q) : i + q]); if (a !== b && b !== d && a !== d) I.push(a, b, d); }
  }
  akGeo = new THREE.BufferGeometry(); akGeo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); akGeo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); akGeo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); akGeo.setIndex(I);
  akMat = parts[0].material.clone(); akMat.name = 'npcAk'; akMat.color.multiplyScalar(1.25); return true;
}
// put the real rifle in place of the stand-in; if the model is still loading the stand-in stays until it arrives
function armWith(gun) {
  if (!buildAk()) { waiting.push(gun); return; }
  for (const c of [...gun.children]) if (c.isMesh) gun.remove(c);
  const m = new THREE.Mesh(akGeo, akMat); m.castShadow = true; gun.add(m);
}

// ---------- holding it ----------
// each stance: where the butt sits, where the barrel points, how far the chest is turned, the head's tilt, how far up the guard the left hand is
const STANCE = {
  aim: { butt: [-.115, 1.445, .06], dir: [.02, 0, 1], twist: -.58, head: [.13, -.1], left: .25 },
  low: { butt: [-.17, 1.27, .10], dir: [.62, -.42, .5], twist: -.3, head: [.04, 0], left: .23 }
};
function holdRifle(g, bones, gun) {
  const b = (...n) => n.map(k => bones[k]).find(Boolean), side = (S, M) => ({
    up: b(S + '_UpperArm', `mixamorig${M}Arm`), fore: b(S + '_Forearm', `mixamorig${M}ForeArm`), hand: b(S + '_Hand', `mixamorig${M}Hand`),
    thumb: [b(S + '_Finger0', `mixamorig${M}HandThumb1`), b(S + '_Finger01', `mixamorig${M}HandThumb2`)],
    fingers: [['1', 'Index'], ['2', 'Middle'], ['3', 'Ring'], ['4', 'Pinky']].map(([f, m]) => ['', '1', '2'].map((j, i) => b(`${S}_Finger${f}${j}`, `mixamorig${M}Hand${m}${i + 1}`))) });
  const R = side('R', 'Right'), L = side('L', 'Left'), spine = b('Spine', 'mixamorigSpine'), chest = b('Spine2', 'Spine1', 'mixamorigSpine2'), head = b('Head', 'mixamorigHead'); // not the neck: the avatars' collarbones hang from it, so the arms would follow every glance
  if (![R, L].every(s => s.up && s.fore && s.hand && s.fingers[1][0]) || !spine || !chest || !head) return null;
  const all = [spine, head, R.up, R.fore, R.hand, L.up, L.fore, L.hand], rest = all.map(o => o.quaternion.clone());
  const at = o => o.getWorldPosition(V()), qa = Q(), qb = Q();
  const turn = (o, q) => { o.getWorldQuaternion(qa); o.parent.getWorldQuaternion(qb); o.quaternion.copy(qb.invert().multiply(q.clone().multiply(qa))); o.updateMatrixWorld(true); };
  const about = (o, ax, a) => turn(o, Q().setFromAxisAngle(ax, a));
  const swing = (o, child, to) => { const p = at(o); turn(o, Q().setFromUnitVectors(at(child).sub(p).normalize(), to.clone().sub(p).normalize())); };
  const frame = (f, n) => { const z = f.clone().normalize(), y = n.clone().addScaledVector(z, -n.dot(z)).normalize(); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z)); };
  // f runs from the wrist to the knuckles, n out of the palm
  const palm = (s, sg) => { const w = at(s.hand), f = at(s.fingers[1][0]).sub(w), a = at((s.fingers[3][0] || s.fingers[2][0])).sub(at(s.fingers[0][0] || s.fingers[1][0])); return { f, n: f.clone().cross(a).multiplyScalar(sg).normalize() }; };
  const reach = (s, sg, spot, f, n, pole) => {
    const len = palm(s, sg).f.length(), wrist = spot.clone().addScaledVector(n, -.03).addScaledVector(f, -len * .78);
    const S = at(s.up), a = S.distanceTo(at(s.fore)), c = at(s.fore).distanceTo(at(s.hand)), D = wrist.clone().sub(S), d = Math.min(D.length(), (a + c) * .995); D.normalize();
    const x = (a * a - c * c + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x)), side = pole.clone().addScaledVector(D, -pole.dot(D)).normalize();
    swing(s.up, s.fore, S.clone().addScaledVector(D, x).addScaledVector(side, h)); swing(s.fore, s.hand, S.clone().addScaledVector(D, d));
    const q = () => { const c0 = palm(s, sg); return frame(f, n).multiply(frame(c0.f, c0.n).invert()); };
    const dq = q(), ax = at(s.hand).sub(at(s.fore)).normalize(); let tw = 2 * Math.atan2(dq.x * ax.x + dq.y * ax.y + dq.z * ax.z, dq.w); if (tw > Math.PI) tw -= 2 * Math.PI; if (tw < -Math.PI) tw += 2 * Math.PI;
    about(s.up, at(s.fore).sub(at(s.up)).normalize(), 0); about(s.fore, ax, tw * .55); turn(s.hand, q()); // the forearm takes half of the wrist's roll
    return D.length();
  };
  const curl = (s, sg, ang, trig) => { const { f, n } = palm(s, sg), ax = f.clone().normalize().cross(n).normalize();
    s.fingers.forEach((c, i) => c.forEach((o, j) => { if (o) about(o, ax, (trig && i === 0 ? [.4, .55, .3] : ang)[j]); }));
    const fn = f.normalize(); s.thumb.forEach((o, i) => { if (o) about(o, fn, sg * (i ? .25 : .45)); }); };
  const out = {}, M = new THREE.Matrix4();
  for (const name of ['aim', 'low']) {
    const S = STANCE[name]; all.forEach((o, i) => o.quaternion.copy(rest[i])); g.updateMatrixWorld(true);
    about(spine, UP, S.twist); about(head, UP, -S.twist * .95); about(head, new THREE.Vector3(1, 0, 0), S.head[0]); about(head, new THREE.Vector3(0, 0, 1), -S.head[1]);
    const z = new THREE.Vector3(...S.dir).normalize(), x = UP.clone().cross(z).normalize(), y = z.clone().cross(x), gq = Q().setFromRotationMatrix(M.makeBasis(x, y, z)), gp = new THREE.Vector3(...S.butt).addScaledVector(z, .28).addScaledVector(y, .02);
    const W = (a, c, d) => new THREE.Vector3(a, c, d).applyQuaternion(gq), P = (a, c, d) => W(a, c, d).add(gp);
    reach(R, 1, P(0, -.05, -.005), W(-.42, -.12, .88).normalize(), W(.9, 0, .43).normalize(), new THREE.Vector3(-.75, -1, -.25));
    // the left hand slides back along the guard until the arm can reach it
    const ln = W(-.42, .9, 0).normalize(), lf = W(-.6, -.28, .74).normalize(), Sh = at(L.up), arm = at(L.up).distanceTo(at(L.fore)) + at(L.fore).distanceTo(at(L.hand));
    let gz = S.left; while (gz > .13 && P(0, -.015, gz).addScaledVector(ln, -.03).addScaledVector(lf, -.075).distanceTo(Sh) > arm * .985) gz -= .01;
    reach(L, -1, P(0, -.015, gz), lf, ln, new THREE.Vector3(.45, -1, -.1));
    if (name === 'aim') { curl(R, 1, [.95, 1.15, .7], true); curl(L, -1, [.6, .85, .55], false); }
    const cm = chest.matrixWorld.clone().invert().multiply(new THREE.Matrix4().compose(gp, gq, new THREE.Vector3(1, 1, 1))), pp = V(), qq = Q(), ss = V(); cm.decompose(pp, qq, ss);
    out[name] = { q: all.map(o => o.quaternion.clone()), p: pp, r: qq, s: ss };
  }
  chest.add(gun); gun.scale.copy(out.low.s);
  // axes for breathing and looking about, in each bone's own frame at the lowered stance (the last one solved)
  const ownAxis = (o, ax) => ax.clone().applyQuaternion(o.getWorldQuaternion(Q()).invert());
  const breath = ownAxis(spine, new THREE.Vector3(1, 0, 0)), sway = ownAxis(spine, UP), look = ownAxis(head, UP), nod = ownAxis(head, new THREE.Vector3(1, 0, 0)), seed = Math.random() * 100, tq = Q();
  let was = -1;
  const hold = (k, t) => {
    const A = out.aim, B = out.low, e = k * k * (3 - 2 * k);
    if (Math.abs(k - was) > 1e-4) { was = k; for (let i = 2; i < all.length; i++) all[i].quaternion.slerpQuaternions(B.q[i], A.q[i], e); gun.position.lerpVectors(B.p, A.p, e); gun.quaternion.slerpQuaternions(B.r, A.r, e); }
    const T = t + seed, calm = 1 - e * .75;
    spine.quaternion.slerpQuaternions(B.q[0], A.q[0], e).multiply(tq.setFromAxisAngle(breath, Math.sin(T * 1.5) * .012)).multiply(tq.setFromAxisAngle(sway, Math.sin(T * .37) * .05 * calm));
    const lk = Math.sin(T * .23) + Math.sin(T * .61 + 1.3) * .6; head.quaternion.slerpQuaternions(B.q[1], A.q[1], e).multiply(tq.setFromAxisAngle(look, lk * .3 * (1 - e))).multiply(tq.setFromAxisAngle(nod, Math.sin(T * .31 + 2) * .06 * calm));
  };
  hold(0, 0); return hold;
}

// ---------- cloth and skin ----------
const noise = (() => { const n = 128, d = new Uint8Array(n * n * 4); // two scales of tiling speckle: threads in red, soft blotches in green
  const lat = k => { const a = Array.from({ length: k * k }, Math.random); return (x, y) => { const u = x / n * k, v = y / n * k, i = u | 0, j = v | 0, s = t => t * t * (3 - 2 * t), fu = s(u - i), fv = s(v - j), g = (p, q) => a[(q % k) * k + p % k]; return (g(i, j) * (1 - fu) + g(i + 1, j) * fu) * (1 - fv) + (g(i, j + 1) * (1 - fu) + g(i + 1, j + 1) * fu) * fv; }; };
  const a = lat(6), b = lat(17);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; d[i] = (.5 + .22 * ((x >> 1) % 2 ? 1 : -1) * ((y >> 1) % 2 ? 1 : -1) + (Math.random() - .5) * .45) * 255; d[i + 1] = (a(x, y) * .6 + b(x, y) * .4) * 255; d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; })();
const kindOf = n => /head|bodymat/i.test(n) ? 'skin' : /opacity/i.test(n) ? 'hair' : /eyewear|knife|pistol/i.test(n) ? null : 'cloth';
// how high above the soles each vertex stands in the model's own rest pose: tells the shader where trousers get dusty
function markHeights(root) {
  root.updateMatrixWorld(true); const v = V(), ms = []; let lo = 1e9; root.traverse(o => { if (o.isSkinnedMesh) { o.skeleton.update(); ms.push(o); } });
  const hs = ms.map(o => { const n = o.geometry.attributes.position.count, h = new Float32Array(n); for (let i = 0; i < n; i++) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); h[i] = v.y; if (v.y < lo) lo = v.y; } return h; });
  ms.forEach((o, i) => { const h = hs[i]; for (let j = 0; j < h.length; j++) h[j] -= lo; if (!o.geometry.attributes.aH) o.geometry.setAttribute('aH', new THREE.BufferAttribute(h, 1)); });
}
const LIT = { // after the lights: light creeping round the edge of flesh, the pale bloom of cloth seen edge-on
  skin: `#if NUM_DIR_LIGHTS > 0
    { float w = dot(normal, directionalLights[0].direction); reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1., .32, .18) * directionalLights[0].color * smoothstep(-.4, .02, w) * smoothstep(.5, .02, w) * .07; }
    #endif`,
  cloth: `{ float e = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.); reflectedLight.indirectDiffuse += (diffuseColor.rgb * .8 + .03) * e * .55; }`
};
function dressMat(src, kind, tint) {
  if (kind === 'hair') { // loose strands and lashes: parts of their sheet carry the skin's colour, which showed as bald patches
    const h = src.clone(); h.name = src.name; h.roughness = .62; h.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = vec3(.02, .014, .01) * (.6 + 1.6 * min(1., dot(diffuseColor.rgb, vec3(1.5))));'); }; h.customProgramCacheKey = () => 'folk|hair'; return h; }
  const m = src.clone(); m.name = src.name; m.roughness = kind === 'skin' ? .56 : .94; m.metalness = 0; if (m.normalScale) m.normalScale.multiplyScalar(kind === 'skin' ? 1.1 : 1.45);
  const U = { fN: { value: noise }, fT: { value: tint }, fS: { value: Math.random() } }, dec = '\nvarying float vFH;\n';
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aH;' + dec).replace('#include <begin_vertex>', '#include <begin_vertex>\nvFH = aH;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + dec + 'uniform sampler2D fN; uniform vec3 fT; uniform float fS;\n')
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + (kind === 'skin'
        ? `vec2 fA = vec2(texture2D(fN, vMapUv * 9.).r, texture2D(fN, vMapUv * 3.).g); diffuseColor.rgb *= (.9 + .2 * fA.x) * mix(vec3(1.05, .97, .93), vec3(.96, 1., 1.02), fA.y);`
        : `vec2 fA = vec2(texture2D(fN, vMapUv * 14.).r, texture2D(fN, vMapUv * 2.3 + fS).g); float fG = max(diffuseColor.g, .002), fK = smoothstep(1.5, 1.85, diffuseColor.r / fG) * smoothstep(5., 3.8, diffuseColor.r / fG) * smoothstep(1.2, 1.5, fG / max(diffuseColor.b, .002)); // bare arms painted on the same sheet as the shirt
          diffuseColor.rgb *= mix(fT * (.78 + .44 * fA.x) * (.84 + .32 * fA.y), vec3(1.), fK);
          float fD = clamp(smoothstep(.5, .0, vFH + (fA.y - .5) * .45) * .36 + .05 * fA.y, 0., .45); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.36, .265, .175), fD);`))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (kind === 'skin' ? 'roughnessFactor = clamp(roughnessFactor + (fA.y - .5) * .3, .35, .9);' : ''))
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + LIT[kind] + `
        { float d = mix(.62, 1., smoothstep(-.95, -.05, inverseTransformDirection(normal, viewMatrix).y)); reflectedLight.indirectDiffuse *= d; }`);
  };
  m.customProgramCacheKey = () => 'folk|' + kind; return m;
}
// every person gets his own cloth: the same garment washed, faded or stained a little differently
function dressPerson(root) {
  const v = .8 + Math.random() * .3, w = (Math.random() - .5) * .14, tint = new THREE.Color(v * (1 + w), v, v * (1 - w)), own = new Map();
  root.traverse(o => { if (!o.isSkinnedMesh || !o.geometry.attributes.aH) return; const k = kindOf(o.material.name); if (!k || !o.material.map) return;
    if (!own.has(o.material)) own.set(o.material, dressMat(o.material, k, tint)); o.material = own.get(o.material); });
}

// ---------- the shadow each foot stands in: one instanced draw for everybody ----------
const FMAX = 128, blobTex = canvasTex(64, 64, (g, w, h) => { const I = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = Math.max(0, 1 - Math.hypot((x + .5) / w * 2 - 1, (y + .5) / h * 2 - 1)); I.data[(y * w + x) * 4 + 3] = 255 * .85 * k * k * (3 - 2 * k); } g.putImageData(I, 0, 0); });
const fg = new THREE.PlaneGeometry(1, 1); fg.rotateX(-Math.PI / 2);
const feet = new THREE.InstancedMesh(fg, new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, toneMapped: false }), FMAX);
feet.frustumCulled = false; feet.renderOrder = 1; feet.userData.dyn = true; feet.count = 0; scene.add(feet);
const _m = new THREE.Matrix4(), _p = V(), _s = V();
function updateFeet(npcs, cam) {
  if (waiting.length && buildAk()) for (const g of waiting.splice(0)) armWith(g);
  let n = 0;
  for (const c of npcs) {
    if (!c.rig || !c.rig.feet || !c.g.visible || c.alive === false || c.downed || c.truck || c.crawl || c.prone) continue;
    if (cam && c.g.position.distanceToSquared(cam) > 70 * 70) continue;
    const y = c.g.position.y + (c.ck || 0) * .45;
    for (const f of c.rig.feet) { if (n >= FMAX) break; _p.setFromMatrixPosition(f.matrixWorld); const up = Math.max(0, _p.y - y - .12); if (up > .3) continue; _p.y = y + .015; const k = .62 * (1 - up * 2); _s.set(k, 1, k * 1.15); _m.makeRotationY(c.g.rotation.y).scale(_s).setPosition(_p); feet.setMatrixAt(n++, _m); }
  }
  feet.count = n; feet.instanceMatrix.needsUpdate = true;
}
export { armWith, holdRifle, markHeights, dressPerson, updateFeet };
