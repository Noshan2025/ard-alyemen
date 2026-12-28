// src/weapons/arms.js — the fighter's own arms in first person: camouflage sleeves and black-olive tactical gloves whose
// fingers wrap the grip, the handguard or the steering wheel. Built once per weapon from a few primitives and merged
// to two draw calls an arm; children of the view model, so recoil, aiming, breathing and weapon swaps carry them along.
import * as THREE from 'three';
import { mergeByMaterial, canvasTex } from '../core.js';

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
  ak: { r: R(.003, -.135, .135, 'y', .32, .55, 1, .02, 1), l: R(-.004, -.045, -.36, 'z', 0, -1.0, -1, .024) },
  m4: { r: R(.003, -.15, .145, 'y', .3, .55, 1, .02, 1), l: R(-.004, -.12, -.37, 'y', .05, -.5, -1, .017) },
  pst: { r: R(.004, -.068, .016, 'y', .3, .6, 1, .016, 1), l: R(-.016, -.082, .012, 'y', .3, -.7, -1, .03) },
  rpg: { r: R(.003, -.005, -.53, 'y', .2, .55, 1, .018, 1), l: R(-.004, .08, -.66, 'z', 0, -1.0, -1, .05) },
  kon: { r: R(.003, -.13, .02, 'y', .15, .55, 1, .02, 1), l: R(-.003, -.19, -.35, 'y', .05, -.5, -1, .017) },
  sam: { r: R(.003, -.1, .0, 'y', .25, .55, 1, .02, 1), l: R(-.01, -.035, -.3, 'z', 0, -1.0, -1, .055) },
  sn: { r: R(.003, -.15, -.01, 'y', .35, .55, 1, .02, 1), l: R(-.004, -.05, -.61, 'z', 0, -1.0, -1, .026) },
  amr: { r: R(.003, -.18, .03, 'y', .35, .55, 1, .022, 1), l: R(-.006, -.09, -.48, 'z', 0, -1.0, -1, .028) },
  pkm: { r: R(.003, -.23, -.08, 'y', .35, .55, 1, .022, 1), l: R(-.01, -.16, -.48, 'z', 0, -1.0, -1, .03) },
  sg: { r: R(.003, -.1, .07, 'y', .35, .55, 1, .02, 1), l: R(-.004, -.08, -.42, 'z', 0, -1.0, -1, .03) },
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
// both arms for a weapon; the left one is returned on its own so the reload can pull it to the magazine
function addArms(gun, kind) {
  const s = GRIPS[kind] || GRIPS.ak;
  const right = arm(s.r, 1), left = arm(s.l, -1);
  gun.add(right); gun.add(left);
  gun.userData.leftArm = left;
  return { right, left };
}
// reload: the support hand drops to the magazine and comes back (k: 0 … 1 … 0 through the reload)
function reloadArms(gun, k) {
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

export { addArms, reloadArms, wheelHands, GRIPS };
