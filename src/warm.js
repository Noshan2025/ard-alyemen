// src/warm.js — the first time a car, a gun or a man comes into view the graphics chip has to prepare its material, and the game used to
// stand still for that moment in the middle of a fight. Here one of each kind is drawn once, unseen, into a tiny picture as the battle starts.
import * as THREE from 'three';
import { camera, renderer, scene } from './core.js';
const tiny = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType }), done = new WeakMap();
export function warm(spares = []) { // spares: things that join the scene only when they are used
  for (const o of spares) { scene.add(o); o.traverse(m => { if (m.isMesh) m.castShadow = true; }); }
  const undo = [], set = (o, k, v) => { if (o[k] !== v) { const was = o[k]; undo.push(() => { o[k] = was; }); o[k] = v; } };
  const pick = [], lights = [], seen = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  scene.traverse(o => {
    if (o.isLight) { if (!seen(o)) lights.push(o); return; } // a hidden lamp must stay hidden: one more light would change every material
    if (!o.material || !o.geometry) return;
    const k = o.type + (o.castShadow ? 's' : ''); let fresh = false;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) { let d = done.get(m); if (!d) done.set(m, d = new Set()); if (!d.has(k)) { d.add(k); fresh = true; } }
    if (fresh) pick.push(o);
  });
  for (const l of lights) set(l, 'visible', false);
  for (const o of pick) { if (o.isSkinnedMesh) set(o, 'castShadow', true); set(o, 'frustumCulled', false); set(o.layers, 'mask', o.layers.mask | 1); for (let q = o; q; q = q.parent) if (!q.isLight) set(q, 'visible', true); }
  const target = renderer.getRenderTarget(); scene.traverse(o => { if (o.isDirectionalLight && o.castShadow) o.shadow.needsUpdate = true; });
  try { renderer.setRenderTarget(tiny); renderer.render(scene, camera); } finally { renderer.setRenderTarget(target); while (undo.length) undo.pop()(); for (const o of spares) scene.remove(o); }
  return pick.length;
}
