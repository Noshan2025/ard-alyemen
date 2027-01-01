// src/weapons/arms.js — the fighter's own arms in first person: camouflage sleeves and black-olive tactical gloves whose
// fingers wrap the grip, the handguard or the steering wheel. Built once per weapon from a few primitives and merged
// to two draw calls an arm; children of the view model, so recoil, aiming, breathing and weapon swaps carry them along.
import * as THREE from 'three';
import { mergeByMaterial, canvasTex } from '../core.js';
import { longSleeves } from './gunlook.js';
import { wristWatch } from './watch.js';
import { FIT } from './grips.js';

const camo = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#5f6043'; g.fillRect(0, 0, w, h);
  const blob = (c, n, s) => { g.fillStyle = c; for (let i = 0; i < n; i++) { const x = Math.random() * w, y = Math.random() * h, r = s * (.6 + Math.random());
    g.beginPath(); for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2, rr = r * (.6 + Math.random() * .6); g.lineTo(x + Math.cos(a) * rr * 1.6, y + Math.sin(a) * rr); } g.fill(); } };
  blob('#8b7d58', 26, 13); blob('#3d4129', 30, 12); blob('#2e281f', 18, 8); blob('#76784f', 14, 9);
  for (let i = 0; i < 2600; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(0,0,0,.08)' : 'rgba(255,250,230,.06)'; g.fillRect(Math.random() * w, Math.random() * h, 1, 2); } // weave
}, 1);
const SLEEVE = new THREE.MeshStandardMaterial({ name: 'sleeve', map: camo, roughness: .92, metalness: 0 });
const GLOVE = new THREE.MeshStandardMaterial({ name: 'glove', color: 0x23241d, roughness: .7, metalness: .05 });
const KNUCKLE = new THREE.MeshStandardMaterial({ name: 'knuckle', color: 0x3a3c2c, roughness: .8 }); // olive padding on the back of the glove
const UNIT = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);

// a cylinder from a to b with radii r0 at a and r1 at b
function limb(parent, a, b, r0, r1, mat) {
  const geo = new THREE.CylinderGeometry(r1, r0, 1, 10, 1, false), m = new THREE.Mesh(geo, mat);
  setLimb(m, a, b); parent.add(m); return m;
}
const _d = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
function setLimb(m, a, b) {
  _d.subVectors(b, a); const L = _d.length();
  m.position.addVectors(a, b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(_up, _d.normalize()); m.scale.set(1, L, 1);
}
// A gloved fist closed around a bar that runs along the hand group's local y through its origin (radius br).
// Angles go round the bar: point (sin φ, 0, cos φ). The palm sits at angle `palm`, the fingers curl from it in
// direction `dir`, the thumb closes from the other side; with `trig` the index finger lies straight along the trigger.
function fist(o) {
  const h = new THREE.Group(), br = o.br || .02, D = o.dir || 1, P = o.palm;
  const at = (phi, r, y) => new THREE.Vector3(Math.sin(phi) * r, y, Math.cos(phi) * r);
  // palm and the back of the hand
  const palm = new THREE.Mesh(new THREE.BoxGeometry(.07, .088, .03), GLOVE); palm.position.copy(at(P, br + .018, 0)); palm.rotation.y = P; h.add(palm);
  const pad = new THREE.Mesh(new THREE.BoxGeometry(.05, .07, .012), KNUCKLE); pad.position.copy(at(P, br + .036, .004)); pad.rotation.y = P; h.add(pad);
  // fingers: four curled tori stacked along the bar, the little finger shortest
  for (let k = 0; k < 4; k++) {
    if (o.trig && k === 0) continue;
    const arc = 3.4 - k * .25, tg = new THREE.TorusGeometry(br + .011, .0105, 5, 9, arc); tg.rotateX(-Math.PI / 2);
    // the torus starts at φ = 90°: turn it to start at the palm, mirrored for fingers that curl the other way
    tg.rotateY(D > 0 ? P + .15 - Math.PI / 2 : P - .15 - arc - Math.PI / 2);
    const f = new THREE.Mesh(tg, GLOVE); f.position.y = .03 - k * .021; h.add(f);
  }
  if (o.trig) { // straight index finger along the side of the frame to the trigger
    const f = new THREE.Mesh(new THREE.CapsuleGeometry(.0105, .05, 3, 6), GLOVE); f.rotation.x = Math.PI / 2;
    f.position.set(D * (br * .8 + .006), .05, -br - .022); h.add(f);
  }
  // thumb: from the heel of the palm round the far side of the bar
  const th = new THREE.Mesh(new THREE.CapsuleGeometry(.012, .045, 3, 6), GLOVE), tp = P - D * 1.45;
  th.position.copy(at(tp, br + .012, .042)); th.rotation.set(0, tp, Math.PI / 2); h.add(th);
  // the wrist, where the forearm starts
  h.userData.wrist = at(P, br + .03, -.03).add(new THREE.Vector3(0, 0, 0));
  return h;
}
// where each hand goes, in view-model space (x right, y up, the barrel towards -z): the grip point, the bar's axis
// ('y' upright grip, 'z' along a handguard or tube), its rake, the palm angle, the curl and the bar radius
const R = (x, y, z, ax, rake, palm, dir, br, trig) => ({ p: [x, y, z], ax, rake, palm, dir, br, trig });
const GRIPS = {
  ak: { r: R(.003, -.135, .135, 'y', .32, .55, 1, .02, 1), l: R(0, -.11, -.395, 'y', .05, -.5, -1, .02) },
  m4: { r: R(.003, -.15, .145, 'y', .3, .55, 1, .02, 1), l: R(-.004, -.12, -.37, 'y', .05, -.5, -1, .017) },
  pst: { r: R(.004, -.068, .016, 'y', .3, .6, 1, .016, 1), l: R(-.016, -.082, .012, 'y', .3, -.7, -1, .03) },
  rpg: { r: R(.003, -.005, -.53, 'y', .2, .55, 1, .018, 1), l: R(-.004, .08, -.66, 'z', 0, -1.0, -1, .05) },
  kon: { r: R(.003, -.13, .02, 'y', .15, .55, 1, .02, 1), l: R(-.003, -.19, -.35, 'y', .05, -.5, -1, .017) },
  cg: { r: R(.003, -.12, -.05, 'y', -.3, .55, 1, .018, 1), l: R(-.003, -.13, -.28, 'y', 0, -.5, -1, .017) },
  stg: { r: R(.003, -.135, -.02, 'y', .05, .55, 1, .018, 1), l: R(-.003, -.14, -.17, 'y', 0, -.5, -1, .022) },
  sam: { r: R(.003, -.1, .0, 'y', .25, .55, 1, .02, 1), l: R(-.01, -.035, -.3, 'z', 0, -1.0, -1, .055) },
  sn: { r: R(.003, -.15, -.01, 'y', .35, .55, 1, .02, 1), l: R(-.004, -.05, -.61, 'z', 0, -1.0, -1, .026) },
  amr: { r: R(.003, -.18, .03, 'y', .35, .55, 1, .022, 1), l: R(-.006, -.09, -.48, 'z', 0, -1.0, -1, .028) },
  pkm: { r: R(.003, -.23, -.08, 'y', .35, .55, 1, .022, 1), l: R(-.01, -.16, -.48, 'z', 0, -1.0, -1, .03) },
  pk: { r: R(.003, -.23, -.08, 'y', .35, .55, 1, .022, 1), l: R(-.008, -.1, -.66, 'z', 0, -1.0, -1, .026) }, // PKM: the support hand forward under the gas tube, clear of the belt box
  sg: { r: R(.003, -.1, .07, 'y', .35, .55, 1, .02, 1), l: R(-.004, -.05, -.42, 'z', 0, -1.0, -1, .03) }, // left hand round the pump
  law: { r: R(.003, -.15, -.2, 'z', 0, 1.0, 1, .055), l: R(-.003, -.15, -.6, 'z', 0, -1.0, -1, .055) },
};
// one arm: the fist at its grip, the glove's cuff, the sleeved forearm to an elbow off-screen and the upper arm
function arm(spec, side) {
  const g = new THREE.Group(), h = fist(spec);
  h.position.set(...spec.p);
  if (spec.ax === 'z') h.rotation.set(Math.PI / 2, 0, 0); else h.rotation.set(-(spec.rake || 0), 0, 0);
  g.add(h); h.updateMatrix();
  const wrist = h.userData.wrist.clone().applyMatrix4(h.matrix);
  const elbow = wrist.clone().add(new THREE.Vector3(side > 0 ? .13 : -.3, -.19, .28));
  const shoulder = elbow.clone().add(new THREE.Vector3(side * .12, -.1, .3));
  const cuffEnd = wrist.clone().lerp(elbow, .14);
  limb(g, wrist, cuffEnd, .034, .039, GLOVE);
  limb(g, cuffEnd.clone().lerp(wrist, .15), elbow, .04, .058, SLEEVE);
  limb(g, elbow, shoulder, .06, .066, SLEEVE);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.06, 10, 8), SLEEVE); ball.position.copy(elbow); g.add(ball);
  const cuffRing = limb(g, cuffEnd.clone().lerp(elbow, .05), cuffEnd.clone().lerp(elbow, .12), .04, .041, KNUCKLE); cuffRing.userData.k = 1;
  g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; } });
  mergeByMaterial(g);
  g.userData.base = g.position.clone();
  return g;
}
// ---- real arms: the tanned, dusty forearms and hands of a soldier model (models/arms.glb, cut from Microsoft
// Rocketbox, MIT) posed onto each weapon. The hand bones are put on the grip, the fingers curl round it and a
// two-bone solve brings the forearm and upper arm back to a shoulder off-screen. Until the model has loaded the
// simple arms above stand in, and are swapped out as soon as it arrives.
let REAL = null; const waiting = new Map();
Promise.all([import('../../lib/loaders/GLTF.js'), import('../../lib/utils/SkeletonUtils.js')]).then(([{ GLTFLoader }, su]) =>
  new GLTFLoader().load('models/arms.glb', gl => {
    gl.scene.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; if (o.material.normalMap) o.material.normalScale.set(.8, .8); o.material.side = THREE.DoubleSide; } });
    longSleeves(gl.scene);
    REAL = { scene: gl.scene, su };
    for (const [gun, kind] of waiting) if (gun.parent && gun.userData.simpleArms) { for (const a of gun.userData.simpleArms) gun.remove(a); realArms(gun, kind); }
    waiting.clear();
  }, undefined, () => {})).catch(() => {});

const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);
const V3 = THREE.Vector3, _M = new THREE.Matrix4(), _Mi = new THREE.Matrix4(), _q0 = new THREE.Quaternion(), _sc = new V3(), _ps = new V3();
// give a bone an orientation (its x axis along xAx, y as near yHint as it can) and optionally a position, both in
// the space of the model's root
function setBone(root, bone, xAx, yHint, pos) {
  const x = xAx.clone().normalize(), z = new V3().crossVectors(x, yHint).normalize(), y = new V3().crossVectors(z, x);
  const q = new THREE.Quaternion().setFromRotationMatrix(_M.makeBasis(x, y, z));
  root.updateMatrixWorld(true);
  _Mi.copy(root.matrixWorld).invert().multiply(bone.parent.matrixWorld); if (root.userData.exact) _Mi.premultiply(root.matrix); _Mi.decompose(_ps, _q0, _sc);
  bone.quaternion.copy(_q0.clone().invert().multiply(q));
  if (pos) bone.position.copy(pos).applyMatrix4(_Mi.clone().invert());
  bone.updateMatrixWorld(true);
}
// the forearm is drawn in along its length; the hand on its end keeps its own size and place
function setHand(root, bone, X, Y, pos) {
  root.updateMatrixWorld(true); _Mi.copy(root.matrixWorld).invert().multiply(bone.parent.matrixWorld); if (root.userData.exact) _Mi.premultiply(root.matrix);
  const k = root.userData.exact ? root.scale.x : 1; _M.makeBasis(X, Y, new V3().crossVectors(X, Y)).scale(_sc.set(k, k, k)).setPosition(pos);
  bone.matrixAutoUpdate = false; bone.matrix.copy(_Mi.invert().multiply(_M)); bone.matrixWorldNeedsUpdate = true; bone.updateMatrixWorld(true);
}
const SHORT = .88; // the arms are a little shorter than the model's own
const yOf = q => new V3(0, 1, 0).applyQuaternion(q);
// pose one arm (side 1 right, -1 left) onto its grip; k > 0 pulls the support hand down to the magazine
function poseArm(R, side, spec, k = 0) {
  const b = R.b[side > 0 ? 'R' : 'L'], h = new THREE.Object3D();
  h.position.set(...spec.p);
  if (spec.ax === 'z') h.rotation.set(Math.PI / 2, 0, 0); else h.rotation.set(-(spec.rake || 0), 0, 0);
  if (k) { h.position.add(new V3(.02 * k, -.07 * k, .2 * k)); h.rotation.x -= .5 * k; h.rotation.z += .2 * k; }
  h.updateMatrix();
  const br = spec.br || .02, bar = new V3(0, 1, 0).applyQuaternion(h.quaternion), pd = new V3(Math.sin(spec.palm), 0, Math.cos(spec.palm)).applyQuaternion(h.quaternion);
  const Y = pd.clone().negate(), thumb = spec.ax === 'z' ? bar.clone().negate() : bar.clone(), Z = side > 0 ? thumb : thumb.clone().negate();
  const X = new V3().crossVectors(Y, Z);
  // the wrist: back from the palm along the hand, out from the bar by its radius and the thickness of the palm
  const W = h.position.clone().addScaledVector(pd, br + .028).addScaledVector(X, -.062).addScaledVector(thumb, -.012);
  const qH = new THREE.Quaternion().setFromRotationMatrix(_M.makeBasis(X, Y, new V3().crossVectors(X, Y)));
  const G = spec.g; // a grip fitted to this weapon's own surface (grips.js): where the wrist is, how the hand is turned, how far each joint closes
  if (G) { W.fromArray(G.w); if (spec.dz) W.z += spec.dz; qH.fromArray(G.q);
    if (k) { W.add(new V3(.02 * k, -.07 * k, .2 * k)); qH.premultiply(_q0.setFromEuler(new THREE.Euler(-.5 * k, 0, .2 * k))); }
    X.set(1, 0, 0).applyQuaternion(qH); Y.set(0, 1, 0).applyQuaternion(qH); }
  // two-bone solve from a shoulder off-screen behind and to the side
  const unit = R.root.userData.exact ? 1 : 1 / R.root.scale.x, a = R.len[0] * unit * SHORT, c = R.len[1] * unit * SHORT, reach = (a + c) * .94;
  // the shoulder lies on the line from the wrist to a point just below and beside the eye, so the upper arm runs out of
  // the bottom of the view the way one's own does (the eye sits at about (-.32, .34, 1) in the weapon's space)
  const qF = qH.clone().multiply(R.rest[b.hand.name].clone().invert()), hx = new V3(1, 0, 0).applyQuaternion(qF);
  const limb = (to, turn) => {
    const S = W.clone().addScaledVector(new V3(...to).sub(W).normalize(), reach), u = W.clone().sub(S), d = Math.min(u.length(), a + c - 1e-3); u.normalize();
    const along = (a * a - c * c + d * d) / (2 * d), up = Math.sqrt(Math.max(a * a - along * along, 0));
    const pole = side > 0 ? new V3(.6, -1, 0) : new V3(-.9, -1, .1); pole.addScaledVector(u, -pole.dot(u)).normalize().applyAxisAngle(u, turn);
    const E = S.clone().addScaledVector(u, along).addScaledVector(pole, up); return { S, E, bend: W.clone().sub(E).angleTo(hx) };
  };
  // a fitted grip: of the ways the shoulder and elbow could lie, the one that bends the wrist least (chosen once, then kept through the reload)
  const base = side > 0 ? G ? [.34, -.8, 1] : [.13, -1.3, .8] : [-1.3, -1.05, .75];
  let way = R.way && R.way[side];
  if (!way) { way = [base, 0]; if (G) { let best = 1e9; const tos = side > 0 ? [base, [.5, -.7, 1], [.7, -.5, 1], [.55, -.95, .8], [.9, -.75, .7]] : [base, [-1.2, -1.2, .6], [-1.35, -.9, .85]];
    if (spec.to) tos.splice(0, 9, spec.to);
    tos.forEach((to, i) => { for (let t = -1.2; t < 1.21; t += .2) { const c = Math.max(0, limb(to, t).bend - .35) + Math.abs(t) * .12 + (i ? .06 : 0); if (c < best) { best = c; way = [to, t]; } } });
    (R.way ||= {})[side] = way; } }
  const { S, E, bend } = limb(...way); (R.bend ||= {})[side] = bend;
  // keep the twist of each bone as it was at rest relative to the one below it, so the wrist and elbow do not wring
  if (G) qF.premultiply(_q0.setFromUnitVectors(hx, W.clone().sub(E).normalize()));
  const qU = qF.clone().multiply(R.rest[b.fore.name].clone().invert());
  b.up.scale.x = 1; b.fore.scale.x = 1;
  setBone(R.root, b.up, E.clone().sub(S), yOf(qU), S);
  setBone(R.root, b.fore, W.clone().sub(E), yOf(qF), E);
  b.fore.scale.x = SHORT; b.fore.updateMatrixWorld(true);
  setHand(R.root, b.hand, X, Y, W);
  // fingers round the bar: a thicker bar curls them less; the trigger finger lies almost straight
  if (G) { const open = 1 - .55 * Math.min(1, k * 1.6);
    b.fingers.forEach((ch, i) => ch.forEach((bn, j) => { bn.quaternion.copy(R.rest[bn.name]); if (!j) bn.quaternion.multiply(_q0.setFromAxisAngle(AY, G.f[i][3] || 0)); bn.quaternion.multiply(_q0.setFromAxisAngle(AZ, G.f[i][j] * open)); }));
    b.thumb.forEach((bn, j) => { bn.quaternion.copy(R.rest[bn.name]); if (!j) bn.quaternion.multiply(_q0.setFromAxisAngle(AX, G.t[0])).multiply(_q0.setFromAxisAngle(AY, G.t[1])); bn.quaternion.multiply(_q0.setFromAxisAngle(AZ, G.t[2 + j] * open)); });
    R.root.updateMatrixWorld(true); return; }
  const fit = Math.min(1.15, Math.max(.55, .022 / br));
  b.fingers.forEach((ch, i) => {
    const trig = spec.trig && i === 0, ang = trig ? [.18, .3, .2] : [1.2, 1.35, .9].map(v => v * fit * (1 - i * .03));
    ch.forEach((bn, j) => { bn.quaternion.copy(R.rest[bn.name]).multiply(_q0.setFromAxisAngle(new V3(0, 0, 1), ang[j])); });
  });
  b.thumb.forEach((bn, j) => { bn.quaternion.copy(R.rest[bn.name]).multiply(_q0.setFromAxisAngle(new V3(0, 0, 1), [.35, .45, .35][j] * fit)); });
  R.root.updateMatrixWorld(true);
}
// these show the shooter the little finger's side of the left wrist, the others its thumb side: the watch is worn to be read
const WATCH_OUT = new Set(['m4', 'ak', 'pst', 'kon', 'cg', 'stg', 'sam']), WATCHES = new Map();
function putWatch(root, fore, kind) {
  const out = WATCH_OUT.has(kind);
  if (!WATCHES.has(kind)) { root.updateMatrixWorld(true); let m; root.traverse(o => { if (o.isSkinnedMesh && o.geometry.userData.left) { o.skeleton.update(); m = o; } }); WATCHES.set(kind, m ? wristWatch(m, fore, out ? [-.95, -.31] : [.55, -.835], out ? .228 : .2125) : null); }
  const w = WATCHES.get(kind); if (w) { const c = w.clone(), X = out ? .228 : .2125, k = SHORT; c.scale.x = 1 / k; c.position.x = X * (1 - 1 / k); fore.add(c); } // round again on the shortened arm
}
// positions are taken in the weapon's own space here; without this they are stretched by the scale of the hands (1.24) and
// the hand lands ahead of its grip
const LOOSE_HOLD = new Set(['m4']); // the M4 keeps the hold it was approved with
function realArms(gun, kind) {
  const s = GRIPS[kind] || GRIPS.ak, root = REAL.su.clone(REAL.scene), bones = {};
  root.traverse(o => { if (o.isBone || o.type === 'Object3D') bones[o.name] = o; });
  const side = L => ({ up: bones[`Bip01_${L}_UpperArm`], fore: bones[`Bip01_${L}_Forearm`], hand: bones[`Bip01_${L}_Hand`],
    fingers: [1, 2, 3, 4].map(f => [`Finger${f}`, `Finger${f}1`, `Finger${f}2`].map(n => bones[`Bip01_${L}_${n}`])),
    thumb: ['Finger0', 'Finger01', 'Finger02'].map(n => bones[`Bip01_${L}_${n}`]) });
  root.scale.multiplyScalar(1.24); // the weapon models are a little larger than life: hands to match
  root.userData.exact = !LOOSE_HOLD.has(kind);
  const R = { root, b: { R: side('R'), L: side('L') }, rest: {}, len: [] };
  root.traverse(o => { R.rest[o.name] = o.quaternion.clone(); });
  root.updateMatrixWorld(true);
  const wp = o => new V3().setFromMatrixPosition(o.matrixWorld);
  R.len = [wp(R.b.R.up).distanceTo(wp(R.b.R.fore)), wp(R.b.R.fore).distanceTo(wp(R.b.R.hand))];
  poseArm(R, 1, s.r); poseArm(R, -1, s.l);
  putWatch(root, R.b.L.fore, kind);
  root.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  gun.add(root);
  gun.userData.real = { R, s };
  return root;
}
// both arms for a weapon; the left one is returned on its own so the reload can pull it to the magazine
function addArms(gun, kind) {
  if (REAL) { realArms(gun, kind); return; }
  const s = GRIPS[kind] || GRIPS.ak;
  const right = arm(s.r, 1), left = arm(s.l, -1);
  gun.add(right); gun.add(left);
  gun.userData.leftArm = left; gun.userData.simpleArms = [right, left];
  waiting.set(gun, kind);
  return { right, left };
}
// reload: the support hand drops to the magazine and comes back (k: 0 … 1 … 0 through the reload)
// the support hand rides the shotgun's pump back by dz and home again
function pumpArm(gun, dz) {
  const r = gun && gun.userData.real;
  if (r) { const p = r.s.l.p; poseArm(r.R, -1, { ...r.s.l, p: [p[0], p[1], p[2] + dz], dz }); return; }
  const l = gun && gun.userData.leftArm; if (l) l.position.z = dz;
}
function reloadArms(gun, k) {
  const r = gun && gun.userData.real;
  if (r) { if (k !== r.k) { r.k = k; poseArm(r.R, -1, r.s.l, k); } return; }
  const l = gun && gun.userData.leftArm; if (!l) return;
  l.position.set(.02 * k, -.07 * k, .2 * k); l.rotation.set(-.5 * k, 0, .2 * k);
}

// ---- hands on the steering wheel (driving the technical from the cab) ----
// the fists ride on the wheel; each frame the forearms are stretched from the wrists to the driver's shoulders
function wheelHands(cab, steer, shoulderL, shoulderR) {
  const arms = [];
  for (const [th, sh] of [[-1.05, shoulderL], [1.05, shoulderR]]) {
    const f = fist({ palm: -2.35, dir: 1, br: .02 }), rim = .18;
    f.position.set(Math.sin(th) * rim, Math.cos(th) * rim, 0); f.rotation.z = -(th + Math.PI / 2); steer.add(f);
    const fore = new THREE.Mesh(UNIT, SLEEVE), cuff = new THREE.Mesh(UNIT, GLOVE), up = new THREE.Mesh(UNIT, SLEEVE);
    for (const m of [fore, cuff, up]) { m.castShadow = false; m.frustumCulled = false; cab.add(m); }
    arms.push({ f, sh, fore, cuff, up });
  }
  const w = new THREE.Vector3(), e = new THREE.Vector3(), c = new THREE.Vector3();
  return () => {
    cab.updateMatrixWorld(true);
    for (const a of arms) {
      w.copy(a.f.userData.wrist).applyMatrix4(a.f.matrixWorld); cab.worldToLocal(w);
      e.copy(w).lerp(a.sh, .5); e.y -= .14;                 // the elbow hangs below the line from wrist to shoulder
      c.copy(w).lerp(e, .16);
      setLimb(a.cuff, w, c); a.cuff.scale.x = a.cuff.scale.z = .036;
      setLimb(a.fore, c, e); a.fore.scale.x = a.fore.scale.z = .045;
      setLimb(a.up, e, a.sh); a.up.scale.x = a.up.scale.z = .055;
    }
  };
}

for (const k of ['m4', 'ak', 'sg', 'pk', 'pkm', 'sn', 'amr', 'cg', 'stg', 'sam']) GRIPS[k].l.to = [-.38, -1.7, .3]; // the support arm comes up from below, not across the view
GRIPS.pst.l.to = [-.3, -1.3, .6]; GRIPS.pst.r.to = [.35, -1.3, .6];
Object.assign(GRIPS.rpg.l, { p: [-.035, -.01, -.404], ax: 'y' }); // round the rear handle (foregrip.js)
for (const k of ['rpg', 'law']) { GRIPS[k].l.to = [-.6, -1.5, .5]; GRIPS[k].r.to = [.45, -1.4, .7]; } // on the shoulder the elbows hang, so the arms leave the view soon
for (const k in FIT) if (GRIPS[k]) for (const h of ['r', 'l']) if (GRIPS[k][h]) GRIPS[k][h].g = FIT[k][h];
export { addArms, reloadArms, wheelHands, GRIPS, realReady , pumpArm };
function realReady() { return !!REAL; }
