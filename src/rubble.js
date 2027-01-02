// src/rubble.js — real falling rubble (Jolt Physics): pieces thrown by a blast or a falling house tumble, hit walls and the ground,
// pile on one another and come to rest. Computers only; phones and the light mode keep the simple pieces, and so does everyone
// until the library has arrived.
import * as THREE from 'three';
import { isTouch, SET, LV, later, rnd, scene, camera } from './core.js';
import { PLAY, hAt, seaY, solids } from './levels/terrain.js';
import { puff } from './fx.js';
const MAX = 170, RB = { ready: false, err: '', live: 0, ms: 0 };
let J = null, jolt = null, B = null, im = null, state = 0, at = 0, wait = 0, acc = 0, shapes = null;
const list = [], stat = new Map(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), HID = new THREE.Matrix4().makeScale(0, 0, 0);
let tv, tr, tq;
function pos(x, y, z) { tr.Set(x, y, z); return tr; }
function vec(x, y, z) { tv.Set(x, y, z); return tv; }
function wall(s) { // a house or a wall, as the soldiers know it
  const h = s.y1 - s.y0; if (h < .2 || s.x1 - s.x0 < .1 || s.z1 - s.z0 < .1) return null;
  const e = new J.Vec3((s.x1 - s.x0) / 2, h / 2, (s.z1 - s.z0) / 2), sh = new J.BoxShape(e, .02), c = new J.BodyCreationSettings(sh, pos((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2, (s.z0 + s.z1) / 2), tq, J.EMotionType_Static, 0);
  c.mFriction = .8; const id = B.CreateBody(c); B.AddBody(id.GetID(), J.EActivation_DontActivate); J.destroy(c); J.destroy(e); return id;
}
function syncWalls() {
  const on = new Set(solids);
  for (const [s, o] of stat) if (!on.has(s) || o.y1 !== s.y1 || o.x0 !== s.x0) { if (o.b) { B.RemoveBody(o.b.GetID()); B.DestroyBody(o.b.GetID()); } stat.delete(s); }
  for (const s of solids) if (!stat.has(s)) stat.set(s, { b: wall(s), y1: s.y1, x0: s.x0 });
}
async function boot() {
  state = 1;
  try {
    const init = (await import('../lib/jolt.js')).default;
    J = await init({ locateFile: () => new URL('../lib/jolt.wasm', import.meta.url).href });
    const st = new J.JoltSettings(), f = new J.ObjectLayerPairFilterTable(2); f.EnableCollision(0, 1); f.EnableCollision(1, 1);
    const l0 = new J.BroadPhaseLayer(0), l1 = new J.BroadPhaseLayer(1), bp = new J.BroadPhaseLayerInterfaceTable(2, 2); bp.MapObjectToBroadPhaseLayer(0, l0); bp.MapObjectToBroadPhaseLayer(1, l1);
    st.mObjectLayerPairFilter = f; st.mBroadPhaseLayerInterface = bp; st.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(bp, 2, f, 2);
    jolt = new J.JoltInterface(st); J.destroy(st); const ps = jolt.GetPhysicsSystem(); B = ps.GetBodyInterface();
    tv = new J.Vec3(0, 0, 0); tr = new J.RVec3(0, 0, 0); tq = new J.Quat(0, 0, 0, 1); ps.SetGravity(vec(0, -14, 0));
    const n = 256, W = PLAY * 2 + 40, k = W / (n - 1), h = new J.HeightFieldShapeSettings(); // the ground
    h.mOffset = vec(-W / 2, 0, -W / 2); h.mScale = vec(k, 1, k); h.mSampleCount = n; h.mHeightSamples.resize(n * n);
    const a = new Float32Array(J.HEAPF32.buffer, J.getPointer(h.mHeightSamples.data()), n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) a[j * n + i] = hAt(-W / 2 + i * k, -W / 2 + j * k);
    const r = h.Create(); if (r.HasError()) throw new Error(r.GetError().c_str());
    const c = new J.BodyCreationSettings(r.Get(), pos(0, 0, 0), tq, J.EMotionType_Static, 0); c.mFriction = .9; const g = B.CreateBody(c); B.AddBody(g.GetID(), J.EActivation_DontActivate); J.destroy(c);
    syncWalls();
    const geo = new THREE.BoxGeometry(1, 1, 1, 2, 2, 2), P = geo.attributes.position; // broken masonry: a box with its corners knocked about
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), q = .86 + .14 * Math.sin(x * 9.1 + y * 5.3 + z * 12.7) - (Math.abs(x) + Math.abs(y) + Math.abs(z) > 1.4 ? .14 : 0); P.setXYZ(i, x * q, y * q, z * q); }
    geo.computeVertexNormals(); im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: .95, flatShading: true }), MAX);
    im.frustumCulled = false; im.castShadow = im.receiveShadow = true; for (let i = 0; i < MAX; i++) { im.setMatrixAt(i, HID); im.setColorAt(i, C.set(0xffffff)); list.push(null); } im.count = 0; scene.add(im);
    state = 2; RB.ready = true;
  } catch (e) { RB.err = String(e?.message || e); state = 3; RB.ready = false; }
}
function drop(i) { const o = list[i]; if (!o) return; B.RemoveBody(o.b.GetID()); B.DestroyBody(o.b.GetID()); list[i] = null; im.setMatrixAt(i, HID); im.instanceMatrix.needsUpdate = true; RB.live--; }
// one piece: where, how big (x, y, z), how fast, colour, seconds of burning
function piece(x, y, z, sx, sy, sz, vx, vy, vz, col, fire = 0) {
  if (!RB.ready) return false;
  const i = at; at = (at + 1) % MAX; drop(i);
  const e = new J.Vec3(sx * .45, sy * .45, sz * .45), sh = new J.BoxShape(e, .01); Q.setFromEuler(new THREE.Euler(rnd(0, 6), rnd(0, 6), rnd(0, 6)));
  const q = new J.Quat(Q.x, Q.y, Q.z, Q.w), c = new J.BodyCreationSettings(sh, pos(x, Math.max(y, hAt(x, z) + .3), z), q, J.EMotionType_Dynamic, 1);
  c.mFriction = .75; c.mRestitution = .18; c.mAngularDamping = .25; const b = B.CreateBody(c); J.destroy(c); J.destroy(q); J.destroy(e);
  B.AddBody(b.GetID(), J.EActivation_Activate); b.SetLinearVelocity(vec(vx, vy, vz)); b.SetAngularVelocity(vec(rnd(-7, 7), rnd(-7, 7), rnd(-7, 7)));
  list[i] = { b, s: [sx, sy, sz], t: rnd(14, 22), fire, e: 0, still: false }; RB.live++; im.count = Math.max(im.count, i + 1);
  im.setColorAt(i, C.set(col).multiplyScalar(rnd(.75, 1.1))); im.instanceColor.needsUpdate = true; return true;
}
// a house comes down: its walls break up and fall where they stood
function houseFalls(h, full) {
  if (!RB.ready) return; syncWalls(); const c = h.col || [150, 130, 110], col = new THREE.Color(`rgb(${c.map(v => v | 0).join()})`), top = h.solid.y1;
  for (let i = 0, n = full ? 80 : 40; i < n; i++) {
    const sd = Math.random() * 4 | 0, u = rnd(-.5, .5), ox = sd < 2 ? (sd ? .5 : -.5) : u, oz = sd < 2 ? u : sd === 2 ? .5 : -.5, y = rnd(top, h.top0), k = rnd(.25, .8);
    const nx = sd < 2 ? Math.sign(ox) : 0, nz = sd < 2 ? 0 : Math.sign(oz), sp = rnd(1, 5);
    piece(h.x + ox * h.w + nx * .7, y, h.z + oz * h.d + nz * .7, k * rnd(.7, 1.4), k * rnd(.5, .9), k * rnd(.7, 1.4), nx * sp + rnd(-1, 1), rnd(-1, 2.5), nz * sp + rnd(-1, 1), col);
  }
}
function stepRubble(dt) {
  if (isTouch || SET.lite || state === 3) return;
  if (!state) { if ((wait += dt) > 5) boot(); return; }
  if (state !== 2) return;
  if ((wait += dt) > 1) { wait = 0; if (RB.live) syncWalls(); }
  if (!RB.live) return;
  const t0 = performance.now(); acc = Math.min(acc + dt, .05); let moved = false;
  while (acc >= 1 / 60) { jolt.Step(1 / 60, 1); acc -= 1 / 60; }
  for (let i = 0; i < MAX; i++) {
    const o = list[i]; if (!o) continue;
    if ((o.t -= dt) <= 0) { drop(i); continue; }
    const act = o.b.IsActive(), end = o.t < 1.5; if (!act && o.still && !end) continue; o.still = !act; moved = true;
    const p = o.b.GetPosition(), r = o.b.GetRotation(), k = end ? o.t / 1.5 : 1; V.set(p.GetX(), p.GetY(), p.GetZ());
    if (V.y < seaY - 1 || V.y < -200) { drop(i); continue; }
    if (o.fire > 0) { o.fire -= dt; if ((o.e -= dt) <= 0) { o.e = .05; puff(V, { color: Math.random() < .5 ? 0xff8a2a : 0x2c2622, size: rnd(.3, .6), life: rnd(.3, .7), grow: 1.4, add: Math.random() < .5, op: .8 }); } }
    im.setMatrixAt(i, M.compose(V, Q.set(r.GetX(), r.GetY(), r.GetZ(), r.GetW()), S.set(o.s[0] * k, o.s[1] * k, o.s[2] * k)));
  }
  if (moved) im.instanceMatrix.needsUpdate = true;
  RB.ms = RB.ms * .95 + (performance.now() - t0) * .05;
}
later.rubble = piece; later.houseFalls = houseFalls;
export { RB, stepRubble, piece, houseFalls, list };
