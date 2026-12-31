// src/levels/blend.js — detail models made for the game in Blender (tools/*_blender.py). Each model file holds a few named parts;
// their geometry is dequantised and baked on load so the town's static merge can take it like any other mesh.
import * as THREE from 'three';
import { scene } from '../core.js';
function deq(src, m) {
  const g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv']) { const a = src.attributes[k]; if (!a) continue;
    const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) f[i * a.itemSize + c] = a.getComponent(i, c);
    g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)); }
  if (src.index) g.setIndex(Array.from(src.index.array));
  g.applyMatrix4(m); return g;
}
function loadParts(url) {
  const set = { parts: null };
  set.ready = import('../../lib/loaders/GLTF.js').then(({ GLTFLoader }) => new Promise(ok => new GLTFLoader().load(url, gl => {
    const P = {}; gl.scene.updateMatrixWorld(true);
    gl.scene.traverse(o => { if (!o.isMesh) return; let r = o; while (r.parent && r.parent !== gl.scene) r = r.parent;
      (P[r.name] = P[r.name] || []).push({ geo: deq(o.geometry, o.matrixWorld), mat: o.material.name }); });
    set.parts = P; ok(true);
  }, undefined, () => ok(false)))).catch(() => false);
  return set;
}
// add one copy of a part to the scene: each of its material pieces as its own mesh, so the static merge buckets them by material
function placePart(set, name, mats, x, y, z, ry, sx = 1, sy = 1, sz = 1) {
  const L = set.parts && set.parts[name]; if (!L) return false;
  for (const { geo, mat } of L) { const m = new THREE.Mesh(geo, mats[mat] || mats._);
    m.position.set(x, y, z); m.rotation.set(0, ry, 0); m.scale.set(sx, sy, sz); m.castShadow = m.receiveShadow = true; scene.add(m); }
  return true;
}
const HOUSE = loadParts('models/house.glb');
export { loadParts, placePart, HOUSE };
