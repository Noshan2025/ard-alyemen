// src/nav.js — the way round the houses: soldiers on both sides walk a real route (Recast) instead of straight into a wall.
// The map is flat: what stops a man in moveNpc is a solid standing over half a metre above his feet, or deep water, and this is the same rule.
// Detour Crowd then walks them together, so they make room for each other instead of standing inside one another.
// Until the map is ready, or where it cannot be built, everyone walks as before.
import { isTouch } from './core.js';
import { PLAY, hAt, seaY, solids } from './levels/terrain.js';
const NAV = { ready: false, crowd: true, builds: 0, ms: 0, err: '' };
let R = null, W = null, crowd = null, frameNo = 0, mesh = null, query = null, busy = false, sig = '', sentSig = '', sentAt = 0, seen = 0, t0 = 0;
const HX = { halfExtents: { x: 2.5, y: 6, z: 2.5 } };
function boxes() {
  const out = [];
  for (const b of solids) {
    if (b.x1 < -PLAY || b.x0 > PLAY || b.z1 < -PLAY || b.z0 > PLAY) continue;
    const g = Math.min(hAt((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2), hAt(b.x0, b.z0), hAt(b.x1, b.z0), hAt(b.x0, b.z1), hAt(b.x1, b.z1));
    if (g < b.y1 - .5) out.push(b.x0, b.x1, b.z0, b.z1);
  }
  if (seaY > -1e8) for (let z = -PLAY; z < PLAY; z += 2) for (let x = -PLAY, s = null; x <= PLAY; x += 2) { // the sea, in strips
    const wet = x < PLAY && hAt(x + 1, z + 1) < seaY - .4;
    if (wet && s === null) s = x; else if (!wet && s !== null) { out.push(s, x, z, z + 2); s = null; }
  }
  return new Float32Array(out);
}
function fail(e) { NAV.err = String(e?.message || e); NAV.ready = busy = false; W?.terminate(); W = null; R = false; }
async function boot() {
  R = undefined; busy = true;
  try {
    const m = await import('../lib/recast.js'); await m.init();
    W = new Worker(new URL('./navworker.js', import.meta.url), { type: 'module' });
    W.onerror = fail;
    W.onmessage = e => {
      busy = false; if (e.data.err) return fail(e.data.err);
      const old = mesh, oq = query; mesh = R.importNavMesh(e.data.data).navMesh; query = new R.NavMeshQuery(mesh);
      crowd?.destroy(); crowd = new R.Crowd(mesh, { maxAgents: 128, maxAgentRadius: .6 }); men.clear();
      oq?.destroy(); old?.destroy(); sig = sentSig; NAV.ready = true; NAV.builds++; NAV.ms = performance.now() - t0;
    };
    R = m; busy = false;
  } catch (e) { fail(e); }
}
// called each frame: starts the first map, and a new one some seconds after a house falls or a barricade goes up
function updateNav(now) {
  if (R === false || now < seen) return; seen = now + 1000;
  if (R === null) return void boot();
  if (busy || !W) return;
  let s = solids.length + ':'; let h = 0; for (const b of solids) h = (h * 31 + (b.x0 * 8 | 0) + (b.z1 * 8 | 0) * 7 + (b.y1 * 4 | 0)) | 0; s += h;
  if (s === sig || (NAV.ready && now - sentAt < (isTouch ? 30000 : 8000))) return;
  const d = boxes(); sentSig = s; sentAt = now; busy = true; t0 = performance.now();
  W.postMessage({ P: PLAY, boxes: d }, [d.buffer]);
}
// the next point for this man to walk to on his way to (x,z); null: go straight
const _a = { x: 0, y: 0, z: 0 }, _b = { x: 0, y: 0, z: 0 };
function navStep(n, x, z, dt) {
  if (!NAV.ready) return null;
  const p = n.nav || (n.nav = { x: 1e9, z: 1e9, t: 0, i: 0, path: null });
  p.t -= dt;
  const moved = Math.hypot(x - p.x, z - p.z);
  if (moved > 2.5 && p.t < 1.2 || p.t <= 0 || p.b !== NAV.builds) {
    p.x = x; p.z = z; p.t = 1.6 + Math.random() * .6; p.i = 1; p.b = NAV.builds; p.path = null;
    _a.x = n.pos.x; _a.z = n.pos.z; _b.x = x; _b.z = z;
    const r = query.computePath(_a, _b, HX);
    if (r.success && r.path.length > 2) p.path = r.path; // two points: nothing in the way
  }
  const P = p.path; if (!P) return null;
  while (p.i < P.length - 1 && Math.hypot(P[p.i].x - n.pos.x, P[p.i].z - n.pos.z) < .35) p.i++;
  return p.i < P.length - 1 ? P[p.i] : null;
}
// the walk from a to b: its points, and .left = how far from b it ends (over 2 m: there is no way in); null while there is no map
function route(ax, az, bx, bz) {
  if (!NAV.ready) return null;
  _a.x = ax; _a.z = az; _b.x = bx; _b.z = bz; const r = query.computePath(_a, _b, HX), o = r.success ? r.path.map(p => [p.x, p.z]) : [], e = o[o.length - 1];
  o.left = e ? Math.hypot(e[0] - bx, e[1] - bz) : 1e9; return o;
}
// ---- the crowd ----
const men = new Map(); // soldier -> { a: agent, f: last frame he asked to walk, x, z: where he is going, sp }
const AP = { radius: .4, height: 1.8, maxAcceleration: 14, maxSpeed: 4, collisionQueryRange: 4, pathOptimizationRange: 10, separationWeight: 1.5 };
const still = (n, m) => { m.a.resetMoveTarget(); m.x = 1e9; m.go = false; };
// moves everyone one step; called once a frame before the soldiers think
function stepCrowd(dt) {
  if (!crowd || !NAV.ready) return; frameNo++;
  for (const [n, m] of men) {
    if (!n.alive || n.downed || n.truck || n.roof || n.inside || n.para || n.puppet || frameNo - m.f > 600) { crowd.removeAgent(m.a); men.delete(n); continue; }
    if (m.go && frameNo - m.f > 1) still(n, m); // he has stopped to shoot or wait: the others walk round him
  }
  crowd.update(Math.max(dt, .001));
}
// where this man stands after this frame's step towards (x,z): {x, z, v: speed, vx, vz}; null: the crowd cannot carry him
const _o = { x: 0, z: 0, v: 0, vx: 0, vz: 0 };
function crowdStep(n, x, z, speed) {
  if (!NAV.crowd) return null;
  if (!crowd || !NAV.ready) return null;
  let m = men.get(n);
  if (m) { const p = m.a.position(); if (Math.hypot(p.x - n.pos.x, p.z - n.pos.z) > 1) { crowd.removeAgent(m.a); men.delete(n); m = null; } } // put somewhere else by the game
  if (!m) {
    if (men.size >= 128 || n.noCrowd > frameNo) return null;
    _a.x = n.pos.x; _a.z = n.pos.z; const q = query.findClosestPoint(_a, HX);
    if (!q.success || Math.hypot(q.point.x - _a.x, q.point.z - _a.z) > .9) { n.noCrowd = frameNo + 30; return null; } // inside something: the old way out
    const a = crowd.addAgent(q.point, AP); if (!a || a.agentIndex < 0) return null;
    m = { a, f: 0, x: 1e9, z: 1e9, sp: 0, go: false }; men.set(n, m);
  }
  m.f = frameNo;
  if (m.sp !== speed) { m.sp = speed; m.a.maxSpeed = speed; }
  if (Math.hypot(x - m.x, z - m.z) > .4) {
    _b.x = x; _b.z = z; const q = query.findClosestPoint(_b, HX);
    if (!q.success) { still(n, m); return null; }
    m.a.requestMoveTarget(q.point); m.x = x; m.z = z; m.go = true; m.gx = q.point.x; m.gz = q.point.z; m.slow = 0;
  }
  const p = m.a.position(), v = m.a.velocity();
  _o.x = p.x; _o.z = p.z; _o.vx = v.x; _o.vz = v.z; _o.v = Math.hypot(v.x, v.z);
  // as near as he can get: the spot is taken, or lies against a wall
  m.slow = _o.v < .35 ? m.slow + 1 : 0;
  _o.end = m.slow > 20 && Math.hypot(m.gx - p.x, m.gz - p.z) < 2;
  return _o;
}
export { NAV, updateNav, navStep, route, stepCrowd, crowdStep };
