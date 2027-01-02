// src/levels/weather.js — sandstorms and rain that roll in during the battle (offline only). The haze closes in, the light
// drops, sand or rain streams past the camera (one draw call each), the wind howls, and nobody sees as far: `later.sight`
// (1 in clear air) shortens how far soldiers, tanks and helicopters can spot anyone.
import * as THREE from 'three';
import { $, FOGC, LV, NIGHT, SET, camera, clamp, hemi, isTouch, lerp, rnd, scene, sky, sun, later } from '../core.js';
import { hAt, seaY } from './terrain.js';
import { groundLift } from './streets.js';
import { puff } from '../fx.js';
import { AC, master, noise, sfx } from '../audio.js';
import { feed, say } from '../ui/hud.js';

// how often a change of weather is rain rather than sand, by region
const RAIN = { haraz: .6, taiz: .6, hajjah: .55, sanaa: .4, dhamar: .45, amran: .4, ghula: .45, saada: .25, aden: .2, hodeidah: .2, socotra: .5 };
const LOOK = {
  dust: { near: 1, far: 80, col: new THREE.Color(NIGHT ? 0x1f1a16 : 0xc08a54), sun: .22, hemi: new THREE.Color(NIGHT ? 0x6a5a4c : 0xe0a468), env: .6, sight: .48 },
  rain: { near: 8, far: 250, col: new THREE.Color(NIGHT ? 0x121824 : 0x878d92), sun: .3, hemi: new THREE.Color(NIGHT ? 0x7088b0 : 0xaebac6), env: .75, sight: .75 },
};
// the sky dome takes the colour of the storm
sky.material.uniforms.wx = { value: 0 }; sky.material.uniforms.wxC = { value: new THREE.Color() };
sky.material.fragmentShader = 'uniform float wx;uniform vec3 wxC;' + sky.material.fragmentShader.replace('gl_FragColor=vec4(c,1.);', 'c=mix(c,wxC,wx);gl_FragColor=vec4(c,1.);');

let kind = null, k = 0, goal = 0, left = 0, base = null, bolt = 0, boltT = 8, gustT = 0, sight = 1, clouds = null;
const wind = new THREE.Vector3(11, 0, 4), C = new THREE.Color(), _p = new THREE.Vector3(), _p2 = new THREE.Vector3();

// ---------- what streams past the camera: a box of points (sand) or short lines (rain) that wraps round the viewer ----------
const BOX = new THREE.Vector3(26, 13, 26);
const VS = lines => `attribute vec4 seed; uniform vec3 cam, off, vel, box; uniform float amt, px; varying float a;
void main() { vec3 p = mod(seed.xyz * box + off * (.75 + .5 * fract(seed.x * 7.3 + seed.y * 3.1)) - cam, box) - box * .5;
  float d = length(p); a = smoothstep(.9, 2.6, d) * (1. - smoothstep(box.x * .33, box.x * .5, d)) * step(fract(seed.x * 13.7 + seed.z * 5.3), amt);
  ${lines ? 'p -= vel * seed.w;' : ''}
  vec4 mv = viewMatrix * vec4(p + cam, 1.); gl_Position = projectionMatrix * mv;
  ${lines ? '' : 'gl_PointSize = clamp(px * (.5 + seed.w) / max(.5, -mv.z), 1., 9.);'} }`;
function stream(lines, n, col, op) {
  const S = []; for (let i = 0; i < n; i++) { const a = [Math.random(), Math.random(), Math.random()]; if (lines) S.push(...a, 0, ...a, 1); else S.push(...a, Math.random()); }
  const g = new THREE.BufferGeometry(); g.setAttribute('seed', new THREE.Float32BufferAttribute(S, 4)); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(S.length / 4 * 3), 3));
  const m = new THREE.ShaderMaterial({ uniforms: { cam: { value: camera.position }, off: { value: new THREE.Vector3() }, vel: { value: new THREE.Vector3() }, box: { value: BOX }, amt: { value: 0 }, px: { value: 30 }, col: { value: new THREE.Color(col) }, op: { value: op } },
    vertexShader: VS(lines), transparent: true, depthWrite: false,
    fragmentShader: `uniform vec3 col; uniform float op; varying float a; void main() { ${lines ? 'float e = 1.;' : 'float e = 1. - smoothstep(.1, .5, length(gl_PointCoord - .5));'} gl_FragColor = vec4(col, a * op * e); if (gl_FragColor.a < .01) discard; }` });
  const o = lines ? new THREE.LineSegments(g, m) : new THREE.Points(g, m); o.frustumCulled = false; o.visible = false; o.renderOrder = 4; scene.add(o); return o;
}
let sand = null, drops = null, splash = null; const SPL = isTouch ? 40 : 90, sp = [];
function build() {
  const dim = NIGHT ? .1 : 1;
  sand = stream(true, isTouch ? 700 : 2000, new THREE.Color(0xe2b27a).multiplyScalar(dim), .5);
  drops = stream(true, isTouch ? 800 : 2200, new THREE.Color(0xcdd6de).multiplyScalar(NIGHT ? .22 : 1), .5);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPL * 3).fill(-999), 3).setUsage(THREE.DynamicDrawUsage));
  splash = new THREE.Points(g, new THREE.PointsMaterial({ color: new THREE.Color(0xe6eef4).multiplyScalar(NIGHT ? .25 : 1), size: .04, transparent: true, opacity: .6, depthWrite: false })); splash.frustumCulled = false; splash.visible = false; scene.add(splash);
  for (let i = 0; i < SPL; i++) sp.push(rnd(0, .2));
}
function rings(dt) { // drops bursting on the ground near the player
  const P = splash.geometry.attributes.position, c = camera.position, n = SPL * k;
  for (let i = 0; i < SPL; i++) { if ((sp[i] -= dt) > 0) continue; sp[i] = rnd(.08, .2); if (i > n) { P.setY(i, -999); continue; }
    const a = rnd(0, 6.283), r = 1.5 + 11 * Math.sqrt(Math.random()), x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; P.setXYZ(i, x, Math.max(hAt(x, z) + groundLift(x, z), seaY) + .05, z); }
  P.needsUpdate = true;
}

// ---------- sound: wind for both, the hiss of rain on top; it dies away by itself when the game is paused ----------
let snd = null;
function sound() {
  if (!AC || !master || !noise) return; const now = AC.currentTime;
  if (!snd) { if (k < .02) return; try { const mk = (type, f, q) => { const s = AC.createBufferSource(), F = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noise; s.loop = true; F.type = type; F.frequency.value = f; F.Q.value = q; g.gain.value = 0; s.connect(F); F.connect(g); g.connect(master); s.start(0, rnd(0, 1)); return { F, g }; }; snd = { w: mk('bandpass', 380, 1.4), r: mk('highpass', 2600, .3) }; } catch (e) { return; } }
  const t = performance.now() / 1000, gust = .6 + .4 * Math.sin(t * .7) * Math.sin(t * .31 + 1), set = (n, v) => { n.g.gain.cancelScheduledValues(now); n.g.gain.setTargetAtTime(v, now, .15); n.g.gain.setTargetAtTime(0, now + .5, .25); };
  snd.w.F.frequency.setTargetAtTime(260 + 330 * gust, now, .3); set(snd.w, k * gust * (kind === 'dust' ? .5 : .16)); set(snd.r, kind === 'rain' ? k * .11 : kind === 'dust' ? k * .025 : 0);
}

// ---------- the weather of this battle ----------
function start(K, secs) {
  if (!sand) build(); kind = K; goal = 1; left = secs; const a = rnd(0, 6.283); wind.set(Math.cos(a), 0, Math.sin(a)).multiplyScalar(K === 'dust' ? 13 : 4);
  if (K === 'dust') { feed('🌪️ عاصفة رملية! الرؤية ضعيفة للجميع، استغلها للاقتراب'); say('عاصفة رملية قادمة!'); } else { feed('🌧️ مطر غزير على المدينة'); say('بدأ المطر!'); }
}
const pick = () => Math.random() < (RAIN[LV.id] || 0) ? 'rain' : 'dust';
function resetWeather() {
  clear(); const w = SET.wx; left = w === 'clear' || later.net.on ? Infinity : w === 'dust' || w === 'rain' ? 5 : rnd(50, 80);
}
function clear() { k = goal = 0; kind = null; bolt = 0; left = Infinity; apply(); }
function keep() { // the clear-air look, remembered as the storm starts
  base = { near: scene.fog.near, far: scene.fog.far, sun: sun.intensity, hemi: hemi.color.clone(), hi: hemi.intensity, env: scene.environmentIntensity };
  if (!clouds) { clouds = []; scene.traverse(o => { if (o.isSprite && o.scale.x > 400) clouds.push([o.material, o.material.opacity]); }); }
}
function apply() {
  const on = k > .002 && kind;
  if (!on) { if (base) { scene.fog.near = base.near; scene.fog.far = base.far; scene.fog.color.copy(FOGC); sun.intensity = base.sun; hemi.color.copy(base.hemi); hemi.intensity = base.hi; scene.environmentIntensity = base.env; for (const [m, o] of clouds) m.opacity = o; base = null; }
    sky.material.uniforms.wx.value = 0; sight = 1; if (sand) sand.visible = drops.visible = splash.visible = false; return; }
  if (!base) keep(); const L = LOOK[kind], f = k ** .6; // the haze is felt early on
  C.copy(FOGC).lerp(L.col, k); if (bolt > 0) C.lerp(_w, bolt * .45);
  scene.fog.near = lerp(base.near, L.near, f); scene.fog.far = lerp(base.far, L.far, f); scene.fog.color.copy(C); sky.material.uniforms.wxC.value.copy(C); sky.material.uniforms.wx.value = Math.min(1, k * 1.15) * (kind === 'rain' ? .94 : 1);
  sun.intensity = base.sun * lerp(1, L.sun, k); hemi.color.copy(base.hemi).lerp(L.hemi, k); hemi.intensity = base.hi * (1 + (NIGHT ? 0 : .35 * k)) + bolt * 3; scene.environmentIntensity = base.env * lerp(1, L.env, k); sight = lerp(1, L.sight, k);
  for (const [m, o] of clouds) m.opacity = o * (1 - k);
  sand.visible = kind === 'dust'; drops.visible = splash.visible = kind === 'rain';
}
const _w = new THREE.Color(0xdfe8ff), air = new THREE.Vector3(5, 0, 2), blow = new THREE.Vector3();
later.wind = () => blow.copy(air).lerp(_p2.copy(wind).multiplyScalar(kind === 'dust' ? 1.5 : 2), k); // what the flags feel: light air, or the storm
function updateWeather(dt, state) {
  if (state === 'menu') { if (k > 0 || base) clear(); return; }
  if (state !== 'play' && state !== 'end') return;
  if (state === 'play' && (left -= dt) <= 0) {
    if (goal) { goal = 0; left = rnd(75, 115); feed(kind === 'dust' ? '🌤️ انقشعت العاصفة' : '🌤️ توقف المطر'); }
    else { const w = SET.wx; if (k < .01) start(w === 'dust' || w === 'rain' ? w : pick(), w === 'dust' || w === 'rain' ? Infinity : rnd(50, 75)); else left = 2; }
  }
  if (!goal && k <= 0) return;
  k = clamp(k + Math.sign(goal - k) * dt / (goal ? 9 : 12), 0, 1); if (!goal && k <= .002) { k = 0; kind = null; } // it rolls in over nine seconds
  bolt = Math.max(0, bolt - dt * 3.2);
  if (kind === 'rain' && k > .6 && (boltT -= dt) <= 0) { boltT = rnd(9, 22); bolt = 1; const far = rnd(250, 900); sfx('rumble', far, 1.2 + far / 60); setTimeout(() => { if (k > .3) bolt = .7; }, 140); }
  apply(); sound(); if (!kind) return;
  if (kind === 'dust') {
    const u = sand.material.uniforms; u.amt.value = k; u.vel.value.copy(wind).multiplyScalar(.03); u.off.value.addScaledVector(wind, dt); u.off.value.y -= dt * .6;
    if ((gustT -= dt) <= 0) { gustT = isTouch ? .55 : .32; const a = Math.atan2(-wind.z, -wind.x) + rnd(-1.3, 1.3), r = rnd(12, 32); _p.set(camera.position.x + Math.cos(a) * r, 0, camera.position.z + Math.sin(a) * r); _p.y = Math.max(hAt(_p.x, _p.z), seaY) + rnd(.6, 3.5); // billows rolling along the ground
      puff(_p, { color: 0xc99a66, size: rnd(5, 9), life: rnd(2.4, 3.6), grow: 1, op: .34 * k, vel: new THREE.Vector3(wind.x * .9, rnd(.1, .7), wind.z * .9) }); }
  } else {
    const u = drops.material.uniforms; u.amt.value = k; u.vel.value.set(wind.x, -21, wind.z).multiplyScalar(.024); u.off.value.x += wind.x * dt; u.off.value.z += wind.z * dt; u.off.value.y -= 21 * dt; rings(dt);
  }
}
Object.defineProperties(later, { sight: { get: () => sight, enumerable: true } });
export { updateWeather, resetWeather, start as startWeather };
