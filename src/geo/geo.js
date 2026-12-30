// src/geo/geo.js — the real geography of each mission: Sentinel-2 satellite imagery on the ground, real Arabic place and
// street names on the tactical map and the compass, road exits to the neighbouring governorates (real road distances),
// Arabic road and warning signs, a distance / altitude readout and a measuring tool.
// Sources: Copernicus Sentinel-2 (ESA), OpenStreetMap contributors (ODbL), OCHA Yemen COD-AB (CC BY-IGO).
import * as THREE from 'three';
import { $, LV, LEVELS, PI, clamp, isTouch, scene, later } from '../core.js';
import { PLAY, castle, hAt, roadA, roadB, village } from '../levels/terrain.js';
import { OSM, posts } from '../levels/cities.js';
import { mergeGeometries } from '../../lib/utils/BufferGeometryUtils.js';
import { AC, master } from '../audio.js';
import { mountYMap } from './ymap.js';

let G = null, SAT = null, SEA = 0;
const exits = [], hazards = [];
const mpu = () => (G && G.mpu) || 3.68;                         // real metres per game unit (the map is squeezed into the game)
const realM = u => u * mpu();
const fmtD = m => m >= 1000 ? (m / 1000).toFixed(m >= 10000 ? 0 : 1) + ' كم' : Math.round(m / 10) * 10 + ' م';
const brgTo = (fx, fz, tx, tz) => ((Math.atan2(tx - fx, -(tz - fz)) * 180 / PI) % 360 + 360) % 360;

// ---- loading (runs in parallel with the terrain download) ----
function loadGeo() {
  const tex = new Promise(res => new THREE.TextureLoader().load('assets/sat/' + LV.id + '.webp', t => res(t), undefined, () => res(null)));
  const js = fetch('geo/' + LV.id + '.json').then(r => r.ok ? r.json() : null).catch(() => null);
  return Promise.race([Promise.all([js, tex]), new Promise(r => setTimeout(() => r([null, null]), 15000))]).then(([g, t]) => {
    G = g; SAT = t;
    if (t) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = isTouch ? 4 : 8; t.generateMipmaps = true; }
  });
}
function setTerrainData(d) { SEA = d.sea || 0; }
const realAlt = y => y / (LV.hs || .135) - SEA;

// layered cliff rock on the steep slopes (Poly Haven "cliff_side", CC0): the satellite photo is too coarse to show rock faces
const rockTex = new THREE.TextureLoader().load('models/env/rock.jpg'), rockNor = new THREE.TextureLoader().load('models/env/rock_n.jpg');
rockTex.colorSpace = THREE.SRGBColorSpace;
for (const t of [rockTex, rockNor]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = isTouch ? 4 : 8; }
const ROCK = `
  vec3 rkW(){ vec3 w = pow(abs(vWN), vec3(4.)); return w / (w.x + w.y + w.z); }
  float rkAmt(){ float sl = 1. - normalize(vWN).y; float n = texture2D(rockMap, vWP.xz * .011).g; return smoothstep(.05, .2, sl + (n - .45) * .16); }
  vec3 rkTri(sampler2D m, float k){ vec3 w = rkW(); return texture2D(m, vWP.zy * k).rgb * w.x + texture2D(m, vWP.xz * k).rgb * w.y + texture2D(m, vWP.xy * k).rgb * w.z; }`;
// ---- satellite imagery draped over the real terrain; the tiled ground photo only adds fine grain close up ----
function satMaterial(m) {
  if (!SAT) return false;
  let gl = .3; // average brightness of the ground photo (linear), so the grain neither darkens nor lightens the imagery
  try { const im = m.map.image, c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d'); g.drawImage(im, 0, 0, 16, 16); const d = g.getImageData(0, 0, 16, 16).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += Math.pow((d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114) / 255, 2.2); gl = s / 256; } catch (e) {}
  m.onBeforeCompile = sh => {
    sh.uniforms.satMap = { value: SAT }; sh.uniforms.satGL = { value: gl }; sh.uniforms.rockMap = { value: rockTex }; sh.uniforms.rockNor = { value: rockNor };
    sh.vertexShader = sh.vertexShader.replace('#include <uv_pars_vertex>', '#include <uv_pars_vertex>\nvarying vec2 vSat;\nvarying vec3 vWP, vWN;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvSat = uv;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <uv_pars_fragment>', '#include <uv_pars_fragment>\nvarying vec2 vSat;\nvarying vec3 vWP, vWN;\nuniform sampler2D satMap, rockMap, rockNor;\nuniform float satGL;' + ROCK)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 sat = texture2D(satMap, vSat).rgb;
        float gr = clamp(mix(1.0, dot(sampledDiffuseColor.rgb, vec3(.299, .587, .114)) / satGL, .55), .6, 1.45);
        float sl = dot(sat, vec3(.299, .587, .114)); sat = max(mix(vec3(sl), sat, 1.25), 0.0); sat = pow(sat, vec3(1.12)) * 0.82;
        diffuseColor.rgb = sat * gr * vColor.rgb;
        float rk = rkAmt();
        if (rk > .001) { vec3 rc = rkTri(rockMap, .085) * (.75 + .5 * rkTri(rockMap, .021).r); // two scales so the layers do not visibly repeat
          float rl = dot(rc, vec3(.299, .587, .114)), tl = dot(sat, vec3(.299, .587, .114));
          rc = mix(rc, rc * sat / max(tl, .03), .35) * clamp(tl / max(rl, .03), .55, 1.6);    // keep the hue and brightness of the real ground
          diffuseColor.rgb = mix(diffuseColor.rgb, rc * vColor.rgb, rk * .9); } }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float rk = rkAmt();
        if (rk > .001) { vec3 n = normalize(vWN), w = rkW(), tx = texture2D(rockNor, vWP.zy * .085).xyz * 2. - 1., ty = texture2D(rockNor, vWP.xz * .085).xyz * 2. - 1., tz = texture2D(rockNor, vWP.xy * .085).xyz * 2. - 1.;
          vec3 wn = normalize(vec3(n.x, tx.y * 1.4 + n.y, tx.x * 1.4 + n.z) * w.x + vec3(ty.x * 1.4 + n.x, n.y, ty.y * 1.4 + n.z) * w.y + vec3(tz.x * 1.4 + n.x, tz.y * 1.4 + n.y, n.z) * w.z);
          normal = normalize(mix(normal, (viewMatrix * vec4(wn, 0.)).xyz, rk)); } }`);
  };
  m.customProgramCacheKey = () => 'sat-rock';
  m.needsUpdate = true;
  return true;
}
// vertex tint when the imagery is on: white everywhere (the photo carries the colour) except the game's own road
function satTint(c, roadW) { c.setRGB(1, 1, 1); if (roadW > 0) c.lerp(new THREE.Color(.62, .55, .46), roadW * .8); }

// ---- the road exits at the edge of the map ----
function placeExits() {
  exits.length = 0;
  if (!G) return;
  for (const e of G.exits) {
    const b = e.brg * PI / 180, dx = Math.sin(b), dz = -Math.cos(b);
    let x = village.x, z = village.z;
    for (let s = 0; s < 400; s++) { x += dx * 2; z += dz * 2; if (Math.abs(x) > PLAY - 24 || Math.abs(z) > PLAY - 24) break; }
    exits.push({ ...e, x, z, y: hAt(x, z), lv: LEVELS.find(l => l.id === e.to) });
  }
}
// ---- one atlas of Arabic signs, two draw calls for every sign in the level (faces + posts) ----
const CW = 256, CH = 128, COLS = 4, ROWS = 8;
let atlas, actx, cell = 0;
function newAtlas() { atlas = document.createElement('canvas'); atlas.width = CW * COLS; atlas.height = CH * ROWS; actx = atlas.getContext('2d'); cell = 0; }
function drawSign(kind, lines) {
  if (cell >= COLS * ROWS) return null;
  const i = cell++, x0 = (i % COLS) * CW, y0 = Math.floor(i / COLS) * CH, g = actx;
  g.save(); g.translate(x0, y0);
  const green = kind === 'dist' || kind === 'exit';
  g.fillStyle = green ? '#0f6a3a' : '#f5f1e6'; g.fillRect(0, 0, CW, CH);
  g.strokeStyle = green ? '#f2f2f2' : '#c8201e'; g.lineWidth = 7; g.strokeRect(6, 6, CW - 12, CH - 12);
  if (!green) { // red-edged warning triangle with its symbol, on the right (Arabic reads from the right)
    g.save(); g.translate(CW - 62, CH / 2 + 4);
    g.fillStyle = '#fff'; g.strokeStyle = '#c8201e'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, -38); g.lineTo(36, 26); g.lineTo(-36, 26); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#111'; g.strokeStyle = '#111'; g.lineWidth = 5; g.beginPath();
    if (kind === 'bend') { g.moveTo(-8, 18); g.lineTo(-8, -2); g.lineTo(10, -14); g.stroke(); g.beginPath(); g.moveTo(14, -18); g.lineTo(2, -16); g.lineTo(10, -6); g.fill(); }
    else if (kind === 'slope') { g.moveTo(-22, 18); g.lineTo(22, 18); g.lineTo(22, -6); g.closePath(); g.fill(); g.font = 'bold 12px sans-serif'; g.fillStyle = '#fff'; g.fillText('%', 8, 14); }
    else if (kind === 'narrow') { g.moveTo(-12, 20); g.quadraticCurveTo(-4, 0, -12, -16); g.moveTo(12, 20); g.quadraticCurveTo(4, 0, 12, -16); g.stroke(); }
    else if (kind === 'check') { g.fillStyle = '#c8201e'; g.beginPath(); g.arc(0, 2, 15, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(-10, -1, 20, 6); }
    else { g.fillRect(-4, -18, 8, 26); g.beginPath(); g.arc(0, 17, 4.5, 0, 7); g.fill(); }
    g.restore();
  }
  g.fillStyle = green ? '#fff' : '#111'; g.direction = 'rtl'; g.textAlign = 'right'; g.textBaseline = 'middle';
  const right = green ? CW - 20 : CW - 112, n = lines.length, lh = n > 2 ? 30 : 38;
  lines.forEach((t, k) => { const sz = (n === 1 ? 34 : n === 2 ? 30 : 24) - (t.length > 14 ? 4 : 0); g.font = `bold ${sz}px Tajawal, "Noto Naskh Arabic", sans-serif`;
    g.fillText(t, right, CH / 2 + (k - (n - 1) / 2) * lh, right - 18); });
  g.restore();
  return [x0 / atlas.width, 1 - (y0 + CH) / atlas.height, (x0 + CW) / atlas.width, 1 - y0 / atlas.height];
}
const faces = [], backs = [], poles = [];
function addSign(x, z, faceYaw, kind, lines, big) {
  const uv = drawSign(kind, lines); if (!uv) return;
  const w = big ? 4.4 : 2.6, h = w / 2, y = hAt(x, z), top = y + (big ? 4.6 : 2.9);
  const f = new THREE.PlaneGeometry(w, h), a = f.attributes.uv;
  for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) ? uv[2] : uv[0], a.getY(i) ? uv[3] : uv[1]);
  const M = new THREE.Matrix4().makeRotationY(faceYaw).setPosition(x, top - h / 2, z);
  f.applyMatrix4(M); faces.push(f);
  const bk = new THREE.PlaneGeometry(w, h); bk.rotateY(PI); bk.translate(0, 0, -.03); bk.applyMatrix4(M); backs.push(bk);
  for (const s of big ? [-1, 1] : [0]) { const p = new THREE.CylinderGeometry(.06, .06, top - y, 6); p.translate(s * w * .4, (top - y) / 2, -.05); p.applyMatrix4(new THREE.Matrix4().makeRotationY(faceYaw).setPosition(x, y, z)); poles.push(p); }
}
// a sign beside a road at p, read by someone travelling along d (unit vector)
function roadSign(px, pz, dx, dz, kind, lines, big, side = 1) {
  const x = px - dz * 6 * side, z = pz + dx * 6 * side;
  if (Math.abs(x) > PLAY - 6 || Math.abs(z) > PLAY - 6) return;
  addSign(x, z, Math.atan2(-dx, -dz), kind, lines, big);
}
function buildSigns() {
  newAtlas(); faces.length = backs.length = poles.length = 0; hazards.length = 0;
  const L = Math.hypot(roadB.x - roadA.x, roadB.y - roadA.y), ux = (roadB.x - roadA.x) / L, uz = (roadB.y - roadA.y) / L;
  const at = t => [roadA.x + ux * t, roadA.y + uz * t];
  const name = LV.name.split(' –')[0];
  // the way in: where the town is and how far, then the governorates the roads lead to
  { const [x, z] = at(18); roadSign(x, z, ux, uz, 'dist', [name + '  ' + fmtD(realM(L - 18)), ...exits.slice(0, 2).map(e => e.name + '  ' + e.km + ' كم')], true); }
  // the nearest real villages and hamlets, at the entry of the town
  if (G) { const near = G.in.filter(p => p[3] <= 5 && Math.hypot(p[0] - village.x, p[1] - village.z) > 40 && Math.abs(p[0]) < PLAY && Math.abs(p[1]) < PLAY)
      .map(p => [p, Math.hypot(p[0] - village.x, p[1] - village.z)]).sort((a, b) => a[1] - b[1]).slice(0, 3);
    if (near.length) { const [x, z] = at(Math.max(20, L - 30)); roadSign(x, z, ux, uz, 'dist', near.map(([p, d]) => p[2] + '  ' + fmtD(realM(d))), false, -1); } }
  // the checkpoint ahead
  { const t = L * LV.cp, [x, z] = at(Math.max(8, t - 34)); roadSign(x, z, ux, uz, 'check', ['نقطة تفتيش', 'بعد ' + fmtD(realM(34))]); hazards.push({ x: at(t)[0], z: at(t)[1], r: 40, t: 'نقطة تفتيش أمامك — خفّف السرعة' }); }
  // mountain roads
  const mount = !!LV.terr || /haraz|ghula|anan|saada|taiz|hajjah/.test(LV.id);
  if (mount) { const [x, z] = at(40); roadSign(x, z, ux, uz, 'narrow', ['طريق جبلي ضيق']); }
  // steep stretches of the main road
  let lastS = -1e9;
  for (let t = 20; t < L - 20; t += 6) { const [x0, z0] = at(t - 10), [x1, z1] = at(t + 10), g = Math.abs(hAt(x1, z1) - hAt(x0, z0)) / 20;
    if (g > .09 && t - lastS > 70) { lastS = t; const [x, z] = at(t - 22); roadSign(x, z, ux, uz, 'slope', ['منحدر خطير', Math.round(g * 100) + '%']); hazards.push({ x: at(t)[0], z: at(t)[1], r: 30, t: 'منحدر خطير — انتبه' }); } }
  // sharp bends on the real roads
  if (OSM && OSM.roads) { const bends = [];
    for (const r of OSM.roads) { if (!/trunk|primary|secondary|tertiary|unclassified|track/.test(r.k)) continue;
      const p = r.p.map(q => [village.x + q[0], village.z + q[1]]);
      for (let i = 1; i < p.length - 1; i++) { const a = [p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]], b = [p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]], la = Math.hypot(...a), lb = Math.hypot(...b);
        if (la < 5 || lb < 5) continue; const ang = Math.acos(clamp((a[0] * b[0] + a[1] * b[1]) / la / lb, -1, 1));
        if (ang > 1 && Math.abs(p[i][0]) < PLAY - 10 && Math.abs(p[i][1]) < PLAY - 10 && Math.hypot(p[i][0] - village.x, p[i][1] - village.z) > LV.flatR * .6) bends.push([p[i][0], p[i][1], a[0] / la, a[1] / la, la, ang]); } }
    bends.sort((a, b) => b[5] - a[5]);
    const used = [];
    for (const [x, z, dx, dz, la] of bends) { if (used.length >= 6 || used.some(u => Math.hypot(u[0] - x, u[1] - z) < 60)) continue; used.push([x, z]);
      const back = Math.min(14, la * .7); roadSign(x - dx * back, z - dz * back, dx, dz, 'bend', ['منعطف حاد']); hazards.push({ x, z, r: 26, t: 'منعطف حاد أمامك' }); } }
  // ambush ground: the fighting positions that look down on the road
  posts.slice(0, 3).forEach(([px, pz]) => { const t = clamp((px - roadA.x) * ux + (pz - roadA.y) * uz, 10, L - 10), [x, z] = at(Math.max(6, t - 30));
    roadSign(x, z, ux, uz, 'ambush', [LV.foe === 'bandit' ? 'منطقة قطّاع طرق' : 'منطقة كمين', 'لا تتوقف']); hazards.push({ x: at(t)[0], z: at(t)[1], r: 45, t: 'منطقة كمين — مواقع مشرفة على الطريق' }); });
  // the exits: a gantry over the road out
  for (const e of exits) { const b = e.brg * PI / 180, dx = Math.sin(b), dz = -Math.cos(b);
    addSign(e.x - dx * 4, e.z - dz * 4, Math.atan2(-dx, -dz), 'exit', ['مخرج طريق ' + e.name, e.km + ' كم'], true); }
  if (!faces.length) return;
  const tex = new THREE.CanvasTexture(atlas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const fm = new THREE.Mesh(mergeGeometries(faces), new THREE.MeshStandardMaterial({ map: tex, roughness: .6, metalness: .1 }));
  const bm = new THREE.Mesh(mergeGeometries([...backs, ...poles]), new THREE.MeshStandardMaterial({ color: 0x8d9196, roughness: .5, metalness: .6 }));
  fm.castShadow = bm.castShadow = true; scene.add(fm, bm);
}
function buildGeo() { placeExits(); buildSigns(); }

// ---- HUD: nearest place, altitude, warnings, the exit prompt, compass marks ----
let hudT = 0, cmpT = 0, nearExit = null; const warned = new Map();
function beep() { try { if (!AC || AC.state !== 'running') return; const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime; o.frequency.value = 880; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.12, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .25); o.connect(g); g.connect(master); o.start(t); o.stop(t + .3); } catch (e) {} }
function nearestPlace(x, z) {
  if (!G) return null; let best = null;
  for (const p of G.in) { if (p[3] > 5) continue; const d = Math.hypot(p[0] - x, p[1] - z); if (!best || d < best[1]) best = [p, d]; }
  return best;
}
function updateGeo(dt) {
  const P = later.player; if (!P) return;
  const x = P.pos.x, z = P.pos.z;
  if ((hudT -= dt) <= 0) { hudT = .4;
    const np = nearestPlace(x, z);
    $('geoL').innerHTML = (np ? `📍 ${np[0][2]} <b>${fmtD(realM(np[1]))}</b>` : '') + ` · ⛰ ${Math.round(realAlt(P.pos.y)).toLocaleString('en')} م`;
    // hazards: a short tone and a line on screen as you come up to them
    let w = '';
    for (const h of hazards) { const d = Math.hypot(h.x - x, h.z - z); if (d < h.r) { w = h.t; if (!(warned.get(h) > performance.now())) { warned.set(h, performance.now() + 25000); beep(); } } }
    const el = $('geoW'); el.textContent = w; el.classList.toggle('hide', !w);
    // exits
    nearExit = later.net?.on ? null : exits.find(e => Math.hypot(e.x - x, e.z - z) < 16 && e.lv && e.lv.on) || null;
    const tb = $('travelBtn'); tb.classList.toggle('hide', !nearExit);
    if (nearExit) tb.textContent = `انتقل إلى ${nearExit.lv.name} (${nearExit.km} كم) ←`;
  }
  if ((cmpT -= dt) <= 0) { cmpT = .5; compassMarks(x, z); }
}
const CMP_PX = 4;
function compassMarks(x, z) {
  const items = exits.map(e => [brgTo(x, z, e.x, e.z), `${e.name} ${e.km}كم`, 'x']);
  if (G) {
    const loc = G.in.filter(p => p[3] <= 3).map(p => [p, Math.hypot(p[0] - x, p[1] - z)]).filter(q => q[1] > 15).sort((a, b) => a[1] - b[1]).slice(0, 4);
    for (const [p, d] of loc) items.push([brgTo(x, z, p[0], p[1]), `${p[2]} ${fmtD(realM(d))}`, 'p']);
    for (const n of G.near.filter(n => n[3] <= 1).slice(0, 3)) items.push([n[0], `${n[2]} ${Math.round(n[1])}كم`, 't']);
  }
  let h = '';
  for (const [b, t, k] of items) for (const o of [-360, 0, 360]) h += `<em class="gm ${k}" style="left:${((b + o + 360) * CMP_PX).toFixed(0)}px">${t}</em>`;
  let cp = $('cmpP'); if (!cp) { cp = document.createElement('div'); cp.id = 'cmpP'; $('cmpS').appendChild(cp); }
  cp.innerHTML = h;
}
function travel() { if (!nearExit) return; try { localStorage.setItem('yemen_lvl', nearExit.lv.id); } catch (e) {} $('load').classList.remove('hide'); $('lt').textContent = 'الطريق إلى ' + nearExit.lv.name + '…'; location.hash = nearExit.lv.id; location.reload(); }

// ---- tactical map: satellite photo of the battle area, real names, roads, exits, squad, and a measuring tool ----
let tacOpen = false, meas = [], tc, tg, view = { cx: 0, cz: 0, half: PLAY * 1.15 };
function openTac(on = !tacOpen) {
  tacOpen = on; $('tac').classList.toggle('hide', !on); if (!on) $('ymO').classList.add('hide');
  if (on) { if (document.pointerLockElement) document.exitPointerLock(); meas = []; view = { cx: 0, cz: 0, half: PLAY * 1.15 }; drawTac(); }
}
const toPx = (x, z, S) => [((x - view.cx) / (view.half * 2) + .5) * S, ((z - view.cz) / (view.half * 2) + .5) * S];
const toW = (px, py, S) => [(px / S - .5) * view.half * 2 + view.cx, (py / S - .5) * view.half * 2 + view.cz];
function drawTac() {
  if (!tacOpen) return;
  tc = $('tacC'); const S = tc.width; tg = tc.getContext('2d'); const g = tg;
  g.fillStyle = '#1b1712'; g.fillRect(0, 0, S, S);
  if (SAT && SAT.image) { const I = SAT.image, k = I.width / 1280; g.drawImage(I, (view.cx - view.half + 640) * k, (view.cz - view.half + 640) * k, view.half * 2 * k, view.half * 2 * k, 0, 0, S, S); }
  g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, S, S);
  // play-area border
  { const [a, b] = toPx(-PLAY, -PLAY, S), [c, d] = toPx(PLAY, PLAY, S); g.strokeStyle = 'rgba(255,210,122,.5)'; g.setLineDash([6, 6]); g.lineWidth = 1.5; g.strokeRect(a, b, c - a, d - b); g.setLineDash([]); }
  // real streets, with their names
  if (OSM && OSM.roads) { g.lineCap = 'round';
    for (const r of OSM.roads) { const big = /trunk|primary|secondary/.test(r.k); g.strokeStyle = big ? 'rgba(255,214,140,.9)' : 'rgba(255,255,255,.45)'; g.lineWidth = big ? 2.4 : 1;
      g.beginPath(); r.p.forEach((q, i) => { const [px, py] = toPx(village.x + q[0], village.z + q[1], S); i ? g.lineTo(px, py) : g.moveTo(px, py); }); g.stroke(); }
    g.font = '600 11px Tajawal, sans-serif'; g.fillStyle = '#fff'; g.textAlign = 'center'; const done = new Set();
    for (const r of OSM.roads) { if (!r.n || done.has(r.n) || r.p.length < 2) continue; done.add(r.n); const m = r.p[r.p.length >> 1], [px, py] = toPx(village.x + m[0], village.z + m[1], S);
      if (px < 20 || py < 20 || px > S - 20 || py > S - 20) continue; g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 3; g.strokeText(r.n, px, py); g.fillText(r.n, px, py); } }
  // the main road of the mission
  { const [a, b] = toPx(roadA.x, roadA.y, S), [c, d] = toPx(roadB.x, roadB.y, S); g.strokeStyle = '#ffd27a'; g.lineWidth = 3; g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }
  // place names, bigger first, never on top of one another
  if (G) { const boxes = [];
    for (const p of G.in) { const [px, py] = toPx(p[0], p[1], S); if (px < 0 || py < 0 || px > S || py > S) continue;
      const sz = p[3] <= 1 ? 16 : p[3] <= 3 ? 13 : 11; g.font = `700 ${sz}px Tajawal, sans-serif`; const w = g.measureText(p[2]).width;
      const bx = [px - w / 2 - 3, py - sz, px + w / 2 + 3, py + 4]; if (boxes.some(o => bx[0] < o[2] && bx[2] > o[0] && bx[1] < o[3] && bx[3] > o[1])) continue; boxes.push(bx);
      g.fillStyle = p[3] <= 3 ? '#ffe9b8' : '#fff'; g.beginPath(); g.arc(px, py + 5, 2.2, 0, 7); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = 3.5; g.textAlign = 'center'; g.strokeText(p[2], px, py); g.fillText(p[2], px, py); } }
  if (LV.castle) { const [px, py] = toPx(castle.x, castle.z, S); g.fillStyle = '#c9a66b'; g.fillRect(px - 6, py - 5, 12, 10); }
  // exits
  for (const e of exits) { const [px, py] = toPx(e.x, e.z, S); g.fillStyle = '#0f6a3a'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(px, py, 8, 0, 7); g.fill(); g.stroke();
    g.font = '700 13px Tajawal, sans-serif'; g.fillStyle = '#9ff0b8'; g.textAlign = 'center'; g.strokeStyle = 'rgba(0,0,0,.85)'; g.lineWidth = 3.5; const t = `${e.name} ${e.km} كم`; g.strokeText(t, px, py - 13); g.fillText(t, px, py - 13); }
  // squad, vehicles and spotted enemies
  for (const n of later.npcs) { if (!n.alive) continue; if (n.team === 'enemy' && !(n.alerted && n.target) && !(n.spotT > performance.now())) continue; const [px, py] = toPx(n.pos.x, n.pos.z, S); g.fillStyle = n.team === 'ally' ? '#6fe36a' : '#ff3b2f'; g.beginPath(); g.arc(px, py, 4, 0, 7); g.fill(); }
  for (const t of later.trucks || []) { if (t.wrecked || t.civ) continue; const [px, py] = toPx(t.pos.x, t.pos.z, S); g.fillStyle = t.team === 'enemy' ? '#ff3b2f' : t.team === 'free' ? '#ffd23f' : '#6fe36a'; g.fillRect(px - 4, py - 4, 8, 8); }
  const P = later.player, [qx, qy] = toPx(P.pos.x, P.pos.z, S);
  g.save(); g.translate(qx, qy); g.rotate(-P.yaw + PI); g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 10); g.lineTo(7, -7); g.lineTo(-7, -7); g.closePath(); g.fill(); g.stroke(); g.restore();
  // scale bar (real metres)
  { const m = [100, 200, 500, 1000, 2000].find(v => v / mpu() / (view.half * 2) * S > 70) || 2000, px = m / mpu() / (view.half * 2) * S;
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(S - px - 26, S - 30, px + 18, 22); g.fillStyle = '#fff'; g.fillRect(S - px - 18, S - 14, px, 3); g.font = '600 11px Tajawal'; g.textAlign = 'center'; g.fillText(fmtD(m), S - px / 2 - 18, S - 18); }
  // measuring tool
  if (meas.length) { const pts = meas.map(([x, z]) => toPx(x, z, S)); g.strokeStyle = '#ffd27a'; g.fillStyle = '#ffd27a'; g.lineWidth = 2.5; g.setLineDash([8, 5]); g.beginPath(); pts.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.stroke(); g.setLineDash([]);
    pts.forEach(([a, b]) => { g.beginPath(); g.arc(a, b, 5, 0, 7); g.fill(); }); }
  const from = meas[0] || [P.pos.x, P.pos.z, P.pos.y];
  if (meas.length === 2) { const [a, b] = meas, d = Math.hypot(b[0] - a[0], b[1] - a[1]), dy = realAlt(b[2]) - realAlt(a[2]);
    $('tacR').innerHTML = `المسافة: <b>${fmtD(realM(d))}</b> · فرق الارتفاع: <b>${dy >= 0 ? '+' : ''}${Math.round(dy)} م</b> · الاتجاه: <b>${Math.round(brgTo(a[0], a[1], b[0], b[1]))}°</b>`; }
  else $('tacR').innerHTML = meas.length ? 'انقر نقطة ثانية للقياس' : `ارتفاعك: <b>${Math.round(realAlt(P.pos.y)).toLocaleString('en')} م</b> · انقر نقطتين على الخريطة لقياس المسافة`;
}
function tacClick(ev) {
  const r = tc.getBoundingClientRect(), S = tc.width, px = (ev.clientX - r.left) / r.width * S, py = (ev.clientY - r.top) / r.height * S, [x, z] = toW(px, py, S);
  if (meas.length >= 2) meas = []; meas.push([x, z, hAt(x, z)]); drawTac();
}
function tacZoom(k) { view.half = clamp(view.half * k, 60, PLAY * 1.6); drawTac(); }
// DOM wiring (elements live in index.html)
$('tacC').addEventListener('click', tacClick);
$('tacX').addEventListener('click', () => openTac(false));
$('tacIn').addEventListener('click', () => tacZoom(.7)); $('tacOut').addEventListener('click', () => tacZoom(1.4));
$('tacC').addEventListener('wheel', e => { e.preventDefault(); tacZoom(e.deltaY > 0 ? 1.15 : .87); }, { passive: false });
$('mm').addEventListener('click', () => later.state === 'play' && openTac(true));
$('mm').addEventListener('touchend', e => { if (later.state === 'play') { e.preventDefault(); openTac(true); } }, { passive: false });
let ymOn = false;
$('tacY').addEventListener('click', () => { $('ymO').classList.remove('hide'); if (!ymOn) { ymOn = true; mountYMap($('ymH'), { title: 'أنت الآن في ' + LV.name + ' · ', onGo: l => {
  if (l.id === LV.id || later.net?.on) return;
  try { localStorage.setItem('yemen_lvl', l.id); } catch (e) {} location.hash = l.id; location.reload(); } }); } });
$('ymX').addEventListener('click', () => $('ymO').classList.add('hide'));
$('travelBtn').addEventListener('click', travel);
$('travelBtn').addEventListener('touchend', e => { e.preventDefault(); travel(); }, { passive: false });
addEventListener('keydown', e => { if (later.state !== 'play') return; if (e.code === 'KeyN') openTac(); if (e.code === 'Escape' && tacOpen) { e.stopImmediatePropagation(); openTac(false); } if (e.code === 'Enter' && nearExit) travel(); }, true); // capture: Esc closes the map without pausing
setInterval(() => tacOpen && drawTac(), 500);

export { loadGeo, setTerrainData, satMaterial, satTint, buildGeo, updateGeo, exits, hazards, openTac, realAlt, SAT };
Object.defineProperties(later, {
  satMaterial: { get: () => satMaterial, enumerable: true },
  satTint: { get: () => satTint, enumerable: true },
  hasSat: { get: () => !!SAT, enumerable: true },
  satImage: { get: () => SAT && SAT.image, enumerable: true },
  tacOpen: { get: () => tacOpen, enumerable: true },
});
