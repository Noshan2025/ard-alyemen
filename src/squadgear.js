// src/squadgear.js — the squad's field dress, and the player's own sleeves and gloves: a desert broken camouflage, a helmet with
// goggles and headset, a knitted face mask, a plate carrier with rows of webbing, a pack, knee pads, gloves and boots. All of it is made
// here in code (no outside models); hard pieces ride on the bones, cloth is painted over the avatars' own clothes by the shader.
import * as THREE from 'three';
import { mergeGeometries } from '../lib/utils/BufferGeometryUtils.js';
import { isTouch, SET } from './core.js';
const LITE = isTouch || SET.lite, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI;

// ---------- the cloth: sand ground, tan and brown clouds, small dark flakes, all with stepped edges. It tiles without a seam ----------
export const camoMap = (() => {
  const n = LITE ? 256 : 512, st = LITE ? 2 : 3, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), I = g.createImageData(n, n);
  let s = 90210; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const lat = k => { const a = Array.from({ length: k * k }, R), f = t => t * t * (3 - 2 * t); return (x, y) => { const u = (x / n * k) % k, v = (y / n * k) % k, i = u | 0, j = v | 0, p = f(u - i), q = f(v - j), h = (a1, b1) => a[(b1 % k) * k + a1 % k]; return (h(i, j) * (1 - p) + h(i + 1, j) * p) * (1 - q) + (h(i, j + 1) * (1 - p) + h(i + 1, j + 1) * p) * q; }; };
  const A = lat(7), B = lat(19), C = lat(11), D = lat(27), E = lat(9), F = lat(31);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const X = (x / st | 0) * st, Y = (y / st | 0) * st, mid = A(X, Y) * .68 + B(X, Y) * .32, dark = C(X, Y) * .6 + D(X, Y) * .4, pale = E(X, Y) * .65 + F(X, Y) * .35;
    // desert tones (sand ground, light tan, khaki-brown clouds, dark brown flakes), to suit Yemen's desert and mountain country
    let c3 = [196, 178, 140]; if (pale > .58) c3 = [172, 150, 110]; if (mid > .575) c3 = [136, 112, 78]; if (dark > .645) c3 = [92, 74, 52];
    const j = (R() - .5) * 12, i = (y * n + x) * 4; I.data[i] = c3[0] + j; I.data[i + 1] = c3[1] + j; I.data[i + 2] = c3[2] + j; I.data[i + 3] = 255;
  }
  g.putImageData(I, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
})();
const TRI = `uniform sampler2D cmT; vec3 cmAt(vec3 p, vec3 n){ vec3 w = pow(abs(n) + .001, vec3(5.)); w /= w.x + w.y + w.z; return texture2D(cmT, p.yz).rgb * w.x + texture2D(cmT, p.zx + .37).rgb * w.y + texture2D(cmT, p.xy + .71).rgb * w.z; }\n`;

// ---------- hard pieces: one material. White corners (1,1,1) mean camouflage cloth, any other colour is itself ----------
const gearMat = (() => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86 }); m.name = 'squadgear';
  m.onBeforeCompile = sh => { sh.uniforms.cmT = { value: camoMap };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP, vLN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP = position; vLN = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP, vLN;\n' + TRI)
      .replace('#include <color_fragment>', 'float cmK = step(.985, min(vColor.r, min(vColor.g, vColor.b))); diffuseColor.rgb = mix(vColor.rgb, cmAt(vLP * 2.1, vLN), cmK);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vColor.b > vColor.r * 1.45 ? .16 : .88;'); }; // the goggles' glass
  m.customProgramCacheKey = () => 'squadgear'; return m;
})();
const CAMO = 0xffffff, WEB = 0x7a6a4f, PANEL = 0x6e6048, PAD = 0x8a7a5c, FRAME = 0x75797b, DARK = 0x2a2620, GLASS = 0x1b2230, STRAP = 0x5e523e; // coyote-brown webbing
const Kit = () => { const out = [], C = new THREE.Color(); return {
  add(g, hex) { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); C.set(hex); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) C.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); out.push(g); return this; },
  geo: () => mergeGeometries(out) }; };
// a block with rounded edges; puff swells its faces like stuffed cloth
function block(w, h, d, r = .012, puff = 0, seg = LITE ? 2 : 4) {
  const g = new THREE.BoxGeometry(w, h, d, seg + 2, seg + 2, seg), P = g.attributes.position, N = g.attributes.normal, q = V(), c = V(), hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
  for (let i = 0; i < P.count; i++) { q.fromBufferAttribute(P, i); const u = q.x / w * 2, v = q.y / h * 2, t = q.z / d * 2; c.set(THREE.MathUtils.clamp(q.x, -hx, hx), THREE.MathUtils.clamp(q.y, -hy, hy), THREE.MathUtils.clamp(q.z, -hz, hz)); q.sub(c); if (q.lengthSq() > 1e-10) q.setLength(r); q.add(c);
    q.x += Math.sign(u) * (Math.abs(u) > .99 ? puff * .4 * (1 - v * v) * (1 - t * t) : 0); q.z += Math.sign(t) * (Math.abs(t) > .99 ? puff * (1 - u * u) * (1 - v * v) : 0); P.setXYZ(i, q.x, q.y, q.z); }
  g.computeVertexNormals(); return g;
}
const tube = (pts, r, n = 16, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p)), closed), n, r, LITE ? 5 : 7, closed);
const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); g.translate(x, y, z); return g; };
// a flat strap following an ellipse round the body: from angle a0 to a1 (0 = front), height h, thickness t
function band(rx, rz, y, h, t, a0 = -PI, a1 = PI, n = LITE ? 18 : 32) {
  const P = [], I = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, s = Math.sin(a), c = Math.cos(a); for (const [o, v] of [[0, -h / 2], [t, -h / 2], [t, h / 2], [0, h / 2]]) P.push(s * (rx + o), y + v, c * (rz + o)); }
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4; I.push(a, a + 4, b, b, a + 4, b + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
}

// helmet: origin at the middle of the head, metres, +z forward. High-cut shell, cloth panels, rail, goggles, headset with its microphone, chin strap
const RX = .113, RY = .118, RZ = .126;
function helmetGeo() {
  const K = Kit(), sg = LITE ? 18 : 32, shell = (grow, cut) => { const g = new THREE.SphereGeometry(1, sg, LITE ? 12 : 20, 0, PI * 2, 0, PI * .62), P = g.attributes.position; for (let i = 0; i < P.count; i++) { let x = P.getX(i), y = P.getY(i), z = P.getZ(i); const side = Math.abs(x), low = z > .3 ? .18 : z < -.3 ? -.3 : .1 + .1 * side; if (y < low + cut) { const q = Math.hypot(x, z) || 1, k = Math.sqrt(Math.max(0, 1 - Math.min(0, low) ** 2)); x = x / q * Math.max(q, k * .98); z = z / q * Math.max(q, k * .98); const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } y = low + cut; } P.setXYZ(i, x * (RX + grow), y * (RY + grow), z * (RZ + grow)); } g.computeVertexNormals(); return g; };
  K.add(shell(.006, 0), CAMO).add(shell(-.002, -.03), DARK);
  const on = (g, th, ph, lift = .008) => { const d = V(Math.sin(th) * Math.cos(ph), Math.sin(ph), Math.cos(th) * Math.cos(ph)), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(d.x / RX, d.y / RY, d.z / RZ).normalize()); g.applyQuaternion(q); g.translate(d.x * (RX + lift), d.y * (RY + lift), d.z * (RZ + lift)); return g; };
  // loop panels on the crown, sides and back
  const patch = (x0, x1, a0, a1, hex) => { const nx = 6, na = 10, P = [], I = []; for (let j = 0; j <= na; j++) for (let i = 0; i <= nx; i++) { const u = x0 + (x1 - x0) * i / nx, a = a0 + (a1 - a0) * j / na, r = Math.sqrt(Math.max(0, 1 - u * u)), e = i && j && i < nx && j < na ? .011 : .006; P.push(u * (RX + e), Math.sin(a) * r * (RY + e), Math.cos(a) * r * (RZ + e)); } for (let j = 0; j < na; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; I.push(a, a + 1, b, b, a + 1, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); K.add(g, hex); };
  patch(-.3, .3, .95, 2.1, PANEL); patch(-.34, .34, 2.25, 2.85, PANEL); patch(.45, .85, .9, 1.9, PANEL); patch(-.85, -.45, .9, 1.9, PANEL);
  K.add(on(block(.045, .05, .014, .004), 0, .62, .012), DARK); // mount on the brow
  for (const s of [-1, 1]) {
    K.add(at(block(.012, .018, .12, .004), s * (RX + .006), .018, -.005, 0, 0, 0), DARK); // rail
    // headset: cup, its cap and the arm up to the rail
    K.add(at(block(.036, .078, .062, .014, .004), s * (RX + .004), -.036, -.004), FRAME).add(at(block(.014, .05, .04, .007), s * (RX + .026), -.036, -.004), PAD).add(tube([[s * (RX + .012), .002, -.03], [s * (RX + .016), .02, -.034], [s * (RX + .008), .036, -.02]], .005, 8), DARK);
    K.add(at(new THREE.CylinderGeometry(.013, .013, .016, 12), s * (RX + .014), .03, .05, 0, 0, PI / 2), FRAME); // goggle strap buckle
    K.add(tube([[s * .104, -.01, .035], [s * .097, -.06, .045], [s * .062, -.108, .062], [0, -.122, .07]], .0055, 14), STRAP).add(tube([[s * .102, -.01, -.06], [s * .099, -.045, -.02], [s * .092, -.072, .046]], .005, 10), STRAP);
  }
  K.add(tube([[.112, -.05, .02], [.108, -.082, .07], [.07, -.088, .112], [.034, -.082, .124]], .0032, 14), DARK).add(at(block(.022, .014, .014, .006), .03, -.082, .125), DARK); // microphone
  // goggles pushed up on the brow: curved glass in a soft frame, strap all the way round
  const gog = (rw, h0, h1, y, out, hex) => { const n = LITE ? 14 : 24, P = [], I = [], W = 1.02; for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1, a = t * W, nose = Math.exp(-t * t * 30) * .016, e = Math.sqrt(1 - Math.pow(Math.abs(t), 5)); for (const [v, o] of [[-1, 0], [-.8, 1], [.8, 1], [1, 0]]) { const yy = y + (v < 0 ? v * h0 * (.55 + .45 * e) + nose : v * h1 * (.55 + .45 * e)); P.push(Math.sin(a) * (RX + .012 + out * o * .9), yy, Math.cos(a) * (RZ + .012 + out * o) - (yy - y) * .22); } } for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const a = i * 4 + k; I.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); K.add(g, hex); };
  gog(0, .034, .032, .062, .013, FRAME); gog(0, .024, .022, .062, .0165, GLASS);
  K.add(band(RX + .009, RZ + .009, .054, .026, .005, .95, 2 * PI - .95), FRAME);
  return K.geo();
}
// chest, origin at the upper spine bone, body facing +z. zf/zb: where the clothes end in front and behind
function chestGeo(zf, zb, sh, over) { // over(t): height of this man's shoulder from back (0) to front (1)
 
  const K = Kit(), D = zf - zb, mz = (zf + zb) / 2, hw = .168;
  const plate = s => { const g = block(.29, .33, .046, .016, .008, LITE ? 3 : 6), P = g.attributes.position; for (let i = 0; i < P.count; i++) { let x = P.getX(i); const y = P.getY(i); if (y > .07) x *= 1 - (y - .07) * 2.6; P.setX(i, x); P.setZ(i, P.getZ(i) - x * x * 1.7); } if (s < 0) g.rotateY(PI); g.computeVertexNormals(); return at(g, 0, -.03, s > 0 ? zf + .022 : zb - .022); };
  K.add(plate(1), CAMO).add(plate(-1), CAMO);
  const rows = (w, y0, n, s) => { for (let k = 0; k < n; k++) { const y = y0 - k * .037, g = new THREE.BoxGeometry(w, .021, .007, 8, 1, 1), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, P.getZ(i) - P.getX(i) ** 2 * 1.7); g.computeVertexNormals(); K.add(at(g, 0, y, zf + .052), WEB); for (let j = -3; j <= 3; j++) K.add(at(new THREE.BoxGeometry(.004, .023, .004), j * .038, y, zf + .0565 - (j * .038) ** 2 * 1.7), STRAP); } };
  rows(.262, .068, 7, 1);
  for (const [i, h] of [[0, 0xce1126], [1, 0xf2f2f0], [2, 0x0c0c0c]]) K.add(at(new THREE.BoxGeometry(.05, .0105, .004), 0, .105 - i * .0105, zf + .0505), h); // the flag of Yemen
  for (const y of [-.155, -.105, -.055]) K.add(band(hw + .012, D / 2 + .012, y, .04, .012).translate(0, 0, mz), y === -.105 ? WEB : CAMO); // cummerbund
  for (const s of [-1, 1]) {
    const top = [[s * .1, .1, zf + .03]]; for (const t of [.84, .67, .5, .33, .16]) top.push([s * .113, over(t) + .006, zb + D * t]); top.push([s * .1, .1, zb - .026]);
    const g = tube(top, .026, 18), P = g.attributes.position, curve = new THREE.CatmullRomCurve3(top.map(p => V(...p))), m = V(); for (let i = 0, r = LITE ? 6 : 8; i < P.count; i++) { curve.getPointAt(Math.min(1, (i / r | 0) / 18), m); P.setY(i, m.y + (P.getY(i) - m.y) * .5); P.setZ(i, m.z + (P.getZ(i) - m.z) * .6); } g.computeVertexNormals(); K.add(g, CAMO);
    K.add(at(block(.046, .03, .012, .004), s * .104, .118, zf + .046), DARK); // buckle
  }
  // the hood of the smock, rolled round the neck
  { const pts = []; for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; pts.push([Math.sin(a) * .088, sh + .03 + .018 * Math.cos(a + PI) + .006 * Math.sin(a * 5), mz + Math.cos(a) * .088 + .012]); } const g = tube(pts, .031, LITE ? 24 : 40, true), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getX(i), P.getZ(i) - mz), k = .005 * Math.sin(a * 9 + P.getY(i) * 90); P.setY(i, P.getY(i) + k); } g.computeVertexNormals(); K.add(g, CAMO); }
  // radio on the left shoulder strap
  K.add(at(block(.056, .115, .036, .007), .135, .07, zf + .03, -.06, .25), DARK).add(at(new THREE.CylinderGeometry(.0042, .006, .2, 6), .15, .215, zf + .024), DARK).add(at(new THREE.CylinderGeometry(.008, .008, .016, 8), .124, .135, zf + .03), STRAP);
  // the pack: body, lid, front pocket, webbing, compression straps, side pouches, grab handle
  const pz = zb - .035;
  K.add(at(block(.285, .41, .15, .035, .022, LITE ? 3 : 6), 0, -.035, pz - .078), CAMO).add(at(block(.215, .2, .06, .022, .012), 0, -.115, pz - .178), CAMO).add(at(block(.29, .07, .165, .03, .01), 0, .165, pz - .08), CAMO);
  for (const y of [-.17, -.13, -.09]) K.add(at(new THREE.BoxGeometry(.2, .019, .006), 0, y, pz - .219), WEB);
  for (const s of [-1, 1]) K.add(at(new THREE.BoxGeometry(.022, .38, .006), s * .118, -.01, pz - .17), WEB).add(at(block(.03, .034, .012, .004), s * .118, .06, pz - .174), DARK).add(at(block(.06, .2, .1, .022, .01), s * .165, -.12, pz - .07), CAMO).add(at(new THREE.BoxGeometry(.064, .018, .104), s * .167, -.075, pz - .07), WEB);
  K.add(tube([[-.045, .2, pz - .03], [-.03, .235, pz - .03], [.03, .235, pz - .03], [.045, .2, pz - .03]], .007, 10), WEB);
  return K.geo();
}
// belt, origin at the hips
function beltGeo(rx, rz) { // fitted to the jacket's own width
  const K = Kit(); K.add(band(rx, rz, .075, .056, .014), WEB).add(band(rx + .013, rz + .013, .075, .026, .004), STRAP).add(at(block(.07, .05, .018, .006), 0, .075, rz + .022), DARK);
  for (const s of [-1, 1]) K.add(at(block(.085, .11, .055, .016, .008), s * (rx + .024), .03, .03, 0, s * PI / 2), CAMO).add(at(block(.088, .03, .06, .01), s * (rx + .026), .072, .03, 0, s * PI / 2), WEB); return K.geo(); }
// knee pad, origin at the knee, facing +z
function kneeGeo() {
  const K = Kit(), cup = (w, h, d, z, hex) => { const g = new THREE.SphereGeometry(1, LITE ? 12 : 20, LITE ? 7 : 12, 0, PI * 2, 0, PI / 2), P = g.attributes.position; g.rotateX(PI / 2); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), q = Math.sign(x) * Math.pow(Math.abs(x), .78), v = Math.sign(y) * Math.pow(Math.abs(y), .78); P.setXYZ(i, q * w, v * h, Math.pow(Math.max(0, P.getZ(i)), .55) * d + z - q * q * .03); } g.computeVertexNormals(); K.add(g, hex); };
  cup(.068, .1, .03, .05, STRAP); cup(.056, .084, .034, .058, PAD); for (const [x, y] of [[-.026, .04], [.026, .04], [-.026, -.04], [.026, -.04]]) K.add(at(new THREE.SphereGeometry(.0055, 8, 6), x, y, .088), FRAME);
  for (const y of [.055, -.06]) K.add(band(.07, .07, y, .024, .005, .6, 2 * PI - .6), WEB); return K.geo();
}

// ---------- cloth, mask, gloves and boots: painted over the avatar's own sheet, pinned to the body in its rest pose ----------
function zones(o) { // x: glove, y: boot, for each corner, from the bones that move it
  const g = o.geometry; if (g.attributes.aZ) return; const n = g.attributes.position.count, a = new Float32Array(n * 2), si = g.attributes.skinIndex, sw = g.attributes.skinWeight, B = o.skeleton.bones.map(b => /Hand|Finger/.test(b.name) ? 1 : /Foot|Toe/.test(b.name) ? 2 : 0);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const z = B[si.getComponent(i, k)], w = sw.getComponent(i, k); if (z) a[i * 2 + z - 1] += w; } g.setAttribute('aZ', new THREE.BufferAttribute(a, 2));
}
function paint(o) {
  const src = o.material, head = /_head/.test(src.name), m = src.clone(), base = src.onBeforeCompile, key = src.customProgramCacheKey; zones(o);
  const U = { cmT: { value: camoMap }, cmE: { value: V(0, -9, 0) }, cmX: { value: V(1, 0, 0) } };
  if (head) { // the eyes, where the sheet's rest pose has them
    const E = ['REye', 'LEye'].map(n => { const i = o.skeleton.bones.findIndex(b => new RegExp(n + '(_\\d+)?$').test(b.name)); return i < 0 ? null : V().setFromMatrixPosition(o.skeleton.boneInverses[i].clone().invert()).applyMatrix4(o.bindMatrixInverse); }), turn = e => e && e.set(e.x, e.z, -e.y); E.forEach(turn); // the skeleton rests y-up, the sheet z-up
    if (E[0] && E[1]) { U.cmE.value = E[0].clone().add(E[1]).multiplyScalar(.5); U.cmX.value = E[1].clone().sub(E[0]); } }
  m.name = src.name; m.onBeforeCompile = (sh, r) => { base.call(src, sh, r); Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aZ; varying vec2 vZ; varying vec3 vRP, vRN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvZ = aZ; vRP = position; vRN = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vZ; varying vec3 vRP, vRN; uniform vec3 cmE, cmX;\n' + TRI)
      .replace('#include <roughnessmap_fragment>', `{ float lo = dot(texture2D(map, vMapUv, 4.).rgb, vec3(.3, .59, .11)), fold = clamp(dot(texture2D(map, vMapUv, 1.5).rgb, vec3(.3, .59, .11)) / max(lo, .01), .6, 1.3);
        ${head ? `vec3 e = vRP - cmE; float L = length(cmX), ex = dot(e, cmX / L) / L, ez = e.z / L; // in eye distances; z is up in the sheet's rest pose
          float open = smoothstep(1.16, 1.04, pow(abs(ex) / 1.02, 4.) + pow(abs(ez - .02) / .33, 4.)) * step(-.55 * L, e.y * sign(cmE.y)); // the face, not the back of the head
          float rib = sin(ex * 120.) * .5 + .5, hem = smoothstep(1.16, 1.3, pow(abs(ex) / 1.02, 4.) + pow(abs(ez - .02) / .33, 4.)) ;
          vec3 knit = vec3(.235, .245, .25) * (.82 + .18 * rib) * mix(1., fold, .35) * mix(.6, 1., hem); diffuseColor.rgb = mix(knit, diffuseColor.rgb, open);`
        : `vec3 c = cmAt(vRP * 1.75, vRN) * mix(1., fold, .55); float dust = smoothstep(.45, .0, vFH) * .22;
          float gl = smoothstep(.45, .6, vZ.x), bt = smoothstep(.35, .5, vZ.y); c = mix(c, vec3(.2, .21, .217) * (.75 + .25 * fold), gl); c = mix(c, c * .9, bt); c = mix(c, vec3(.05, .052, .055), smoothstep(.035, .028, vFH)); // gloves, boots, soles
          diffuseColor.rgb = mix(c, vec3(.36, .29, .21), dust);`} }
        #include <roughnessmap_fragment>`); };
  m.customProgramCacheKey = () => 'squad|' + (head ? 'h|' : 'b|') + key.call(src); return m;
}

const HG = [], CG = new Map(); let KG = null;
export const fits = () => [...CG].map(([k, v]) => k + JSON.stringify(v.fit, (a, n) => typeof n === 'number' ? +n.toFixed(3) : n)).join('\n');
export function outfit(c) {
  const g = c.g, B = {}, skins = []; g.updateMatrixWorld(true);
  g.traverse(o => { if (o.isBone) B[o.name.replace(/_\d+$/, '').replace(/^Bip0?01_/, '')] = o; if (o.isSkinnedMesh) skins.push(o); });
  const own = new Map(); for (const o of skins) { if (/_helmet|_eyewear/.test(o.material.name)) { o.visible = false; o.parent.remove(o); continue; } if (/_pistol|_knife|opacity/i.test(o.material.name) || !o.material.map) continue; if (!own.has(o.material)) own.set(o.material, paint(o)); o.material = own.get(o.material); }
  const P = b => g.worldToLocal(b.getWorldPosition(V())), put = (geo, bone, p, yaw) => { const m = new THREE.Mesh(geo, gearMat); m.name = 'squadgear'; m.castShadow = true; m.position.copy(p); m.rotation.y = yaw; g.add(m); m.updateMatrixWorld(true); bone.attach(m); return m; };
  const yawOf = (l, r) => { const d = P(l).sub(P(r)); return -Math.atan2(d.z, d.x); };
  const ch = B.Spine2 || B.Spine1;
  if (ch && B.L_UpperArm && B.R_UpperArm) { // fit the carrier round this man's own chest
    const p = P(ch), yaw = yawOf(B.L_UpperArm, B.R_UpperArm), inv = new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw), V(1, 1, 1)).invert(), v = V(), h = B.Pelvis ? P(B.Pelvis) : p, body = skins.find(o => /_body/.test(o.material.name)), key = body && body.material.name;
    if (body && !CG.has(key)) { // measured once for each avatar, on the trunk alone: no arms, hands or head
      const G = body.geometry.attributes, si = G.skinIndex, sw = G.skinWeight, T = body.skeleton.bones.map(b => /Pelvis|Spine|Clavicle|Neck|UpperArm|Thigh/.test(b.name)), chest = [], hips = [];
      for (let i = 0; i < G.position.count; i++) { let m = 0; for (let k = 1; k < 4; k++) if (sw.getComponent(i, k) > sw.getComponent(i, m)) m = k; if (!T[si.getComponent(i, m)]) continue;
        body.getVertexPosition(i, v); g.worldToLocal(body.localToWorld(v)); if (Math.abs(v.y - h.y - .075) < .045 && !/Arm|Clav/.test(body.skeleton.bones[si.getComponent(i, m)].name)) hips.push([v.x - h.x, v.z - h.z]); v.applyMatrix4(inv); chest.push([Math.abs(v.x), v.y, v.z]); }
      const q = (a, k, d) => a.length < 6 ? d : a.sort((x, y) => x - y)[Math.min(a.length - 1, a.length * k | 0)];
      const mid = chest.filter(a => a[0] < .11 && a[1] > -.16 && a[1] < .1).map(a => a[2]), zf = q(mid, .86, .12), zb = q(mid, .14, -.12), ridge = chest.filter(a => a[0] > .085 && a[0] < .14 && a[1] > 0);
      const H = [.16, .33, .5, .67, .84].map(t => q(ridge.filter(a => Math.abs(a[2] - zb - (zf - zb) * t) < .025).map(a => a[1]), .92, .13)), over = t => H[Math.round((t - .16) / .17)];
      const rx = q(hips.filter(a => Math.abs(a[1]) < .06).map(a => Math.abs(a[0])).filter(x => x > .1), .5, .16), f = q(hips.filter(a => Math.abs(a[0]) < .07 && a[1] > 0).map(a => a[1]), .9, .12), b = q(hips.filter(a => Math.abs(a[0]) < .07 && a[1] < 0).map(a => a[1]), .1, -.12);
      CG.set(key, { vest: chestGeo(zf, zb, Math.max(...H), over), belt: beltGeo(rx - .008, (f - b) / 2 - .004), z: (f + b) / 2, fit: { zf, zb, H, rx, f, b } });
    }
    const K = CG.get(key); if (K) { c.vest = put(K.vest, ch, p, yaw); if (B.Pelvis) put(K.belt, B.Pelvis, h.clone().setZ(h.z + K.z), 0); }
  }
  if (B.Head && B.LEye && B.REye) { const e = P(B.LEye).add(P(B.REye)).multiplyScalar(.5), yaw = yawOf(B.LEye, B.REye), f = V(Math.sin(yaw), 0, Math.cos(yaw)); HG[0] = HG[0] || helmetGeo(); put(HG[0], B.Head, e.addScaledVector(f, -.078).add(V(0, .018, 0)), yaw); }
  KG = KG || kneeGeo(); for (const s of 'LR') { const b = B[s + '_Calf']; if (b) put(KG, b, P(b), 0); }
  return c;
}
