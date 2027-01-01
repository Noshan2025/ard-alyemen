// src/weapons/foregrip.js — the upright front grip under the Kalashnikov's handguard, the size of the M4's, so the
// support hand closes on it the same way: a short rail clamped to the wood, a collar and a ribbed polymer handle.
import * as THREE from 'three';
import { mergeByMaterial, canvasTex } from '../core.js';

const POLY = new THREE.MeshStandardMaterial({ name: 'foregrip', color: 0x1d1e20, roughness: .62, metalness: .08 });
const STEEL = new THREE.MeshStandardMaterial({ name: 'foregrip-rail', color: 0x26272a, roughness: .42, metalness: .75 });
const GRIP_Z = -.395, TOP = -.052;
function foregrip() {
  const g = new THREE.Group(), add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  // the rail and its teeth, the two straps that hold it and their screws
  add(new THREE.BoxGeometry(.03, .01, .11), STEEL, 0, TOP - .004, GRIP_Z + .012);
  for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(.034, .006, .01), STEEL, 0, TOP - .011, GRIP_Z - .034 + i * .0185);
  for (const s of [-1, 1]) for (const z of [-.03, .054]) { const b = add(new THREE.CylinderGeometry(.0042, .0042, .004, 10), STEEL, s * .0165, TOP - .004, GRIP_Z + z); b.rotation.z = Math.PI / 2; }
  add(new THREE.BoxGeometry(.044, .02, .05), POLY, 0, TOP - .021, GRIP_Z);
  const k = add(new THREE.CylinderGeometry(.0075, .0075, .008, 12), STEEL, .025, TOP - .021, GRIP_Z); k.rotation.z = Math.PI / 2;
  // the handle: a waist for the hand, ribs, a flared foot
  const p = [[.0235, 0], [.0225, -.012], [.0205, -.022]];
  for (let i = 0; i < 9; i++) { const y = -.028 - i * .0125, r = .0203 + .0016 * Math.sin(i / 8 * Math.PI); p.push([r, y], [r + .0013, y - .002], [r + .0013, y - .0075], [r, y - .0095]); }
  p.push([.0225, -.146], [.0238, -.154], [.0225, -.162], [.016, -.165], [0, -.165]);
  const h = add(new THREE.LatheGeometry(p.reverse().map(q => new THREE.Vector2(...q)), 20), POLY, 0, TOP - .024, GRIP_Z); h.scale.z = 1.08;
  mergeByMaterial(g); return g;
}

// the RPG-7's rear handle: on the model only a stub beside the tube, too short for a hand; a full wooden one takes its place,
// two grooved cheeks on a steel core hung from a strap under the tube (x, top y, z of its middle)
const grain = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#6b3a24'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) { const x = Math.random() * w; g.strokeStyle = Math.random() < .6 ? 'rgba(30,12,6,.28)' : 'rgba(190,120,80,.16)'; g.lineWidth = .5 + Math.random() * 1.6; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 4 * Math.random(), h * .3, x - 4 * Math.random(), h * .7, x + 2, h); g.stroke(); }
  g.fillStyle = 'rgba(15,8,5,.35)'; for (let i = 0; i < 26; i++) g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 7); }, 1); // oiled, knocked about
grain.repeat.set(22, 8);
const WOOD = new THREE.MeshStandardMaterial({ name: 'rpg-handle', map: grain, color: 0xb9a39a, roughness: .62, metalness: 0 });
function rearHandle() {
  const g = new THREE.Group(), add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  const X = -.035, Y = .056, Z = -.404, H = .122, s = new THREE.Shape(), w = .0185, c = .008; // the side outline: z across, y down, round at the foot
  s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w * 1.06, -H + c); s.quadraticCurveTo(w * 1.06, -H, w * 1.06 - c, -H); s.lineTo(-w * .96 + c, -H); s.quadraticCurveTo(-w * .96, -H, -w * .96, -H + c); s.closePath();
  const slab = (t, mat, x) => { const e = new THREE.ExtrudeGeometry(s, { depth: t - .005, bevelEnabled: true, bevelThickness: .0025, bevelSize: .0022, bevelSegments: 2, curveSegments: 6 }); e.translate(0, 0, -(t - .005) / 2); e.rotateY(Math.PI / 2); return add(e, mat, x, Y, Z); };
  slab(.0115, WOOD, X - .0075); slab(.0115, WOOD, X + .0075); slab(.008, STEEL, X).scale.set(1, 1.012, 1.03);
  for (const d of [-1, 1]) { for (let i = -3; i < 4; i++) add(new THREE.BoxGeometry(.0012, H - .03, .0024), WOOD, X + d * .0136, Y - H / 2 - .004, Z + i * .0044);
    const b = add(new THREE.CylinderGeometry(.0036, .0036, .002, 12), STEEL, X + d * .0143, Y - H * .5, Z); b.rotation.z = Math.PI / 2; }
  add(new THREE.BoxGeometry(.034, .012, .05), STEEL, X + .002, Y, Z);
  mergeByMaterial(g); return g;
}
export { foregrip, rearHandle };
