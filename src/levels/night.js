// src/levels/night.js — night battles: glowing street lamps with pools of light on the road, one real lamp light that
// follows the player from lamp to lamp, and the night-vision goggles (key L). The moonlight, the starry sky and the lit
// windows are in core.js and photo.js; nothing here runs in the daytime.
import * as THREE from 'three';
import { $, NIGHT, camera, canvasTex, postMat, scene } from '../core.js';
import { player } from '../weapons/player.js';
const lamps = []; // { x, y, z, g }: a working street lamp and the ground under it
let light = null, nv = false, nvK = 0;
const glowTex = () => canvasTex(128, 128, (g, w) => { g.clearRect(0, 0, w, w); const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.18, 'rgba(255,255,255,.55)'); r.addColorStop(.5, 'rgba(255,255,255,.16)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
function buildNight() {
  if (!NIGHT) return;
  $('bV').classList.remove('hide');
  if (!lamps.length) return;
  const t = glowTex(), add = { map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false };
  const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(17, 17).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ ...add, color: 0x6b4a22, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), lamps.length), M = new THREE.Matrix4();
  lamps.forEach((l, i) => pool.setMatrixAt(i, M.makeTranslation(l.x, l.g + .22, l.z))); pool.frustumCulled = false; pool.userData.dyn = true; scene.add(pool);
  const halo = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lamps.flatMap(l => [l.x, l.y, l.z]), 3)), new THREE.PointsMaterial({ ...add, color: 0xffc070, size: 3.4, sizeAttenuation: true })); halo.frustumCulled = false; scene.add(halo);
  light = new THREE.PointLight(0xffb868, 0, 26, 2); scene.add(light);
}
function toggleNV() { if (!NIGHT || !player.alive) return; nv = !nv; $('bV').classList.toggle('on', nv); }
function offNV() { nv = false; nvK = 0; postMat.uniforms.nv.value = 0; $('bV').classList.remove('on'); }
function updateNight(dt) {
  if (!NIGHT) return;
  nvK += ((nv && player.alive ? 1 : 0) - nvK) * Math.min(1, dt * 9); postMat.uniforms.nv.value = nvK < .01 ? 0 : nvK;
  if (!light) return;
  let b = null, bd = 1e9; const c = camera.position;
  for (const l of lamps) { const d = (l.x - c.x) ** 2 + (l.z - c.z) ** 2; if (d < bd) { bd = d; b = l; } }
  // it fades out half-way between two lamps, so the jump from one to the next does not show
  if (b) { light.position.set(b.x, b.y - .3, b.z); light.intensity = 75 * Math.max(0, Math.min(1, (17 - Math.sqrt(bd)) / 7)); }
}
// a warship's lights: portholes and deck lamps found by looking at it from both sides, and a red lamp on the mast
let sgl = null;
function shipLights(g, L, W) {
  const P = [], C = [], rc = new THREE.Raycaster(), o = new THREE.Vector3(), d = new THREE.Vector3(); let top = null; g.updateMatrixWorld(true); rc.camera = camera;
  const solid = []; g.traverse(m => { if (m.isMesh && m.visible) solid.push(m); });
  for (const sx of [-1, 1]) for (let y = L > 40 ? 5 : 2.2, r = 0; r < (L > 40 ? 5 : 1); r++, y += 3.1) for (let z = -L * .46; z < L * .46; z += r ? 5.5 : 11) {
    if (Math.sin(z * 7.3 + r * 3.1 + sx) < -.1) continue;
    rc.set(o.set(sx * 60, y, z), d.set(-sx, 0, 0)); const h = rc.intersectObjects(solid, false)[0]; if (!h || Math.abs(h.point.x) > W || h.point.x * sx < .4) continue;
    P.push(h.point.x + sx * .25, y, z); C.push(1, .72, .36);
  }
  const b = new THREE.Box3(); for (const m of solid) { m.geometry.computeBoundingBox(); b.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld); if (!top || b.max.y > top.y) top = new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2); }
  P.push(top.x, top.y + .3, top.z); C.push(1, .08, .05);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  const p = new THREE.Points(geo, sgl ||= new THREE.PointsMaterial({ map: glowTex(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, size: 2.1 })); g.add(p); return p;
}
export { shipLights, lamps, buildNight, updateNight, toggleNV, offNV };
