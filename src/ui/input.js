// src/ui/input.js — part of game.js, split into modules (same order, same behaviour)
import * as THREE from 'three';
import { $, TX, TY, VW, canvas, isTouch, later, SET, scene } from '../core.js';
import { hAt, solids } from '../levels/terrain.js';
import { allyReply, audioInit, speak, squadReady } from '../audio.js';
import { blowDrone, callDrone, callMissile, launchers } from '../vehicles/enemy.js';
import { curW, player, setWeapon, throwGrenade, useMed } from '../weapons/player.js';
import { playerFire, startReload } from '../weapons/combat.js';
import { toggleNV } from '../levels/night.js';
import { layMine } from '../weapons/mines.js';
import { callAir } from '../weapons/air.js';
import { enterVehicle, exitVehicle, nearestTruck } from '../vehicles/control.js';
// ================= INPUT =================
const input = { mx: 0, my: 0, lookX: 0, lookY: 0, fire: false, sprint: false, keys: {} };
const touches = new Map();
const joy = $('joy'), joyK = joy.firstElementChild;
const tz = $('tz');
function lookSens() { const z = player.ads ? (player.vehicle ? .45 : curW().def.zoom ? 1 / curW().def.zoom : .6) : 1; return z * (isTouch ? SET.sens : SET.msens); }
tz.addEventListener('touchstart', e => {
  e.preventDefault(); audioInit();
  for (const t of e.changedTouches) {
    if (TX(t) < VW() * .42 && !touches.has('joy')) {
      touches.set(t.identifier, { type: 'joy', sx: TX(t), sy: TY(t) }); touches.set('joy', 1);
      joy.style.left = TX(t) + 'px'; joy.style.top = TY(t) + 'px'; joy.classList.remove('hide');
    } else touches.set(t.identifier, { type: 'look', lx: TX(t), ly: TY(t) });
  }
}, { passive: false });
addEventListener('touchmove', e => {
  for (const t of e.changedTouches) {
    const o = touches.get(t.identifier); if (!o) continue;
    e.preventDefault();
    if (o.type === 'joy') {
      let dx = TX(t) - o.sx, dy = TY(t) - o.sy; const l = Math.hypot(dx, dy), m = 50;
      if (l > m) { dx *= m / l; dy *= m / l; }
      input.mx = dx / m; input.my = dy / m; input.sprint = l > 70;
      joyK.style.transform = `translate(${dx}px,${dy}px)`;
    } else {
      input.lookX += (TX(t) - o.lx); input.lookY += (TY(t) - o.ly); o.lx = TX(t); o.ly = TY(t);
    }
  }
}, { passive: false });
function dropTouch(id) {
  const o = touches.get(id); if (!o) return; touches.delete(id);
  if (o.type === 'joy') { touches.delete('joy'); input.mx = input.my = 0; input.sprint = false; joy.classList.add('hide'); joyK.style.transform = ''; }
}
// fire stays held while any finger is still on the fire button (two thumbs, or one lifted early)
function checkFire() { if (isTouchEvt && ![...touches.values()].some(o => o && o.type === 'fire')) { input.fire = false; $('bF').classList.remove('act'); } }
function endTouch(e) { for (const t of e.changedTouches) dropTouch(t.identifier); checkFire(); }
addEventListener('touchend', endTouch); addEventListener('touchcancel', endTouch);
// a phone sometimes never reports a lifted finger (a notification, a call, a swipe from the edge): every touch event lists the
// fingers really on the glass, so whoever is missing from that list has gone, and the stick or the trigger he held is let go
function sweep(e) { const on = new Set(); for (const t of e.touches) on.add(t.identifier); for (const t of e.changedTouches) if (e.type === 'touchstart') dropTouch(t.identifier); for (const id of [...touches.keys()]) if (id !== 'joy' && !on.has(id)) dropTouch(id); checkFire(); }
for (const n of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) addEventListener(n, sweep, { capture: true, passive: true });
function releaseAll() { for (const id of [...touches.keys()]) if (id !== 'joy') dropTouch(id); touches.clear(); input.mx = input.my = input.lookX = input.lookY = 0; input.fire = input.sprint = false; input.keys = {}; $('bF').classList.remove('act'); }
addEventListener('blur', releaseAll); addEventListener('pagehide', releaseAll); document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
later.releaseAll = releaseAll;
function tbtn(id, fn) {
  const b = $(id);
  b.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); audioInit(); fn(e); }, { passive: false });
  b.addEventListener('click', e => { if (!isTouch) fn(e); });
}
tbtn('bF', e => { input.fire = true; $('bF').classList.add('act'); for (const t of e.changedTouches) touches.set(t.identifier, { type: 'fire', lx: TX(t), ly: TY(t) }); if (!curW().def.auto && !player.vehicle) player.fireQ = .35; });
tbtn('bA', () => { player.ads = !player.ads; $('bA').classList.toggle('act', player.ads); });
tbtn('bR', () => startReload());
tbtn('bJ', () => jump());
tbtn('bW', () => cycleWeapon());
tbtn('bH', () => togglePistol());
// tapping the weapon name / ammo box also switches weapon
$('wn').parentElement.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); cycleWeapon(); }, { passive: false });
tbtn('bE', () => toggleVehicle());
tbtn('bX', () => later.switchSeat());
tbtn('bS', () => { if (later.net.on) return later.say('الإسناد الجوي غير متاح في اللعب الجماعي'); if (player.airCd > 0 && player.droneCd > 0 && !(launchers.some(o => o.team === 'ally' && !o.wrecked) && player.misCd <= 0)) later.say('الإسناد الجوي جاهز بعد ' + Math.ceil(player.airCd) + ' ثانية'); else $('air').classList.toggle('hide'); });
tbtn('aH', () => callAir('heli'));
tbtn('aJ', () => callAir('jet'));
tbtn('aM', () => callMissile());
tbtn('aT', () => later.callTactical());
tbtn('aD', () => callDrone());
tbtn('bQ', () => squadMenu());
for (let i = 0; i < 4; i++) tbtn('sq' + i, () => setOrder(i));
tbtn('bP', () => later.pauseGame());
tbtn('bG', () => throwGrenade());
tbtn('bM', () => useMed());
tbtn('bV', () => toggleNV());
tbtn('bK', () => layMine());
tbtn('bB', () => { later.buildField(player); $('bBn').textContent = player.bags; });
function jump() { if (player.downed) return; if (player.stance) { setStance(0); return; } if (player.onGround && !player.vehicle) { player.vel.y = 5.2; player.onGround = false; } }
function setStance(s) { if (player.vehicle || !player.alive || player.downed) return; player.stance = player.stance === s ? 0 : s; player.crouch = player.stance > 0; showStance(); }
function showStance() { const s = player.stance || 0; for (let i = 0; i < 3; i++) $('st' + i).style.display = i === s ? '' : 'none'; $('stance').title = ['واقف', 'جالس', 'منبطح'][s]; }
$('stance').addEventListener('click', () => setStance(((player.stance || 0) + 1) % 3 || 0));
$('stance').addEventListener('touchend', e => { e.preventDefault(); setStance(((player.stance || 0) + 1) % 3); }, { passive: false });
function cycleWeapon() { setWeapon((player.w + 1) % player.weapons.length); }
// pistol in / back to the long gun you had: one tap (mobile) or 4 / B (PC)
function togglePistol() { const pi = player.weapons.findIndex(w => w.def.side); if (pi < 0) return; setWeapon(player.w === pi ? (player.lastW ?? 0) : pi); }
function toggleVehicle() { if (player.downed) return; if (player.vehicle) exitVehicle(); else { const t = nearestTruck(); if (t) enterVehicle(t); } }
// three quick squad orders: Q (or the squad button) opens them, 1 / 2 / 3 or a tap picks one
const ORDERS = ['لحاق بي', 'غطِّني', 'هجوم', 'تقدّموا هناك'], ORD_BTN = ['الفرقة<br>لحاق', 'الفرقة<br>تغطية', 'الفرقة<br>هجوم', 'الفرقة<br>هناك'];
// 'go there': the spot you are looking at, up to 90 m off, stopping short of a wall; a flare-orange ring marks it for a while
const sqMark = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.5, 28), new THREE.MeshBasicMaterial({ color: 0xff8a1e, transparent: true, opacity: .85, depthWrite: false, side: THREE.DoubleSide }));
sqMark.rotation.x = -Math.PI / 2; sqMark.visible = false; sqMark.renderOrder = 5; scene.add(sqMark);
function aimSpot() {
  const cp = Math.cos(player.pitch), dx = -Math.sin(player.yaw) * cp, dy = Math.sin(player.pitch), dz = -Math.cos(player.yaw) * cp;
  let x = player.pos.x, y = player.pos.y + (player.eyeH || 1.6), z = player.pos.z, px = x, pz = z;
  for (let t = 0; t < 90; t += 1) { x += dx; y += dy; z += dz;
    if (y < hAt(x, z) + .1 || solids.some(s => x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && y > s.y0 && y < s.y1)) break; px = x; pz = z; }
  return new THREE.Vector3(px, hAt(px, pz), pz);
}
setInterval(() => { if (sqMark.visible) { sqMark.material.opacity = player.sqMode === 3 ? .55 + .3 * Math.sin(performance.now() / 250) : 0; if (player.sqMode !== 3) sqMark.visible = false; } }, 100);
let sqmT = 0;
function squadMenu(open = $('sqm').classList.contains('hide')) { $('sqm').classList.toggle('hide', !open); sqmT = open ? 6 : 0; for (const id of ['bG', 'bM']) $(id).style.visibility = open && isTouch ? 'hidden' : ''; for (let i = 0; i < 4; i++) $('sq' + i).classList.toggle('on', i === player.sqMode); }
function setOrder(i) {
  player.sqMode = i; squadMenu(false);
  if (i === 3) { player.sqPt = aimSpot(); sqMark.position.set(player.sqPt.x, player.sqPt.y + .08, player.sqPt.z); sqMark.visible = true; speak('goto'); allyReply('gotoR'); }
  else if (i === 2) { speak('attack'); squadReady(); } else { speak(i ? 'cover' : 'follow'); allyReply(i ? 'coverR' : 'yes'); }
  player.voiceCd = 6;
  later.say('الفرقة: ' + ORDERS[i]); $('bQ').innerHTML = ORD_BTN[i];
}
function cycleSquad() { setOrder((player.sqMode + 1) % 4); }
setInterval(() => { if (sqmT > 0 && (sqmT -= .5) <= 0) squadMenu(false); }, 500);

// desktop
function mdown(e) {
  if (later.state !== 'play' || isTouchEvt) return;
  audioInit();
  if (document.pointerLockElement !== canvas) { canvas.requestPointerLock?.(); return; }
  if (e.button === 0) { input.fire = true; if (!curW().def.auto && !player.vehicle) player.fireQ = .35; }
  if (e.button === 2) player.ads = true;
}
let isTouchEvt = false;
addEventListener('touchstart', () => { isTouchEvt = true; }, { capture: true, passive: true });
// with the pointer locked every click goes to the game canvas, not the touch layer, so listen on the page
addEventListener('mousedown', e => { if (e.target === tz || document.pointerLockElement === canvas) mdown(e); });
addEventListener('mouseup', e => { if (e.button === 0) input.fire = false; if (e.button === 2) player.ads = false; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => { if (document.pointerLockElement === canvas) { input.lookX += e.movementX * .8; input.lookY += e.movementY * .8; } });
addEventListener('keydown', e => {
  input.keys[e.code] = true;
  if (later.state !== 'play') return;
  if (e.code === 'KeyL') toggleNV();
  if (e.code === 'KeyK' && !e.repeat) layMine();
  if (e.code === 'KeyR') startReload();
  if (e.code === 'Space') jump();
  if (e.code === 'KeyC') setStance(1);
  if (e.code === 'KeyZ' || e.code === 'ControlLeft') setStance(2);
  if (/^Digit[1-4]$/.test(e.code) && !$('sqm').classList.contains('hide')) setOrder(+e.code[5] - 1);
  else if (/^Digit[1-4]$/.test(e.code) && +e.code[5] <= player.weapons.length) setWeapon(+e.code[5] - 1);
  if (e.code === 'KeyB') togglePistol();
  if (e.code === 'KeyE') toggleVehicle();
  if (e.code === 'KeyX') later.switchSeat();
  if (later.net.on && ['KeyF', 'KeyT', 'KeyM'].includes(e.code)) return later.say('الإسناد الجوي غير متاح في اللعب الجماعي');
  if (e.code === 'KeyF') { if (player.airCd > 0 && player.droneCd > 0 && !(launchers.some(o => o.team === 'ally' && !o.wrecked) && player.misCd <= 0)) later.say('الإسناد الجوي جاهز بعد ' + Math.ceil(player.airCd) + ' ثانية'); else $('air').classList.toggle('hide'); }
  if (e.code === 'KeyH') callAir('heli');
  if (e.code === 'KeyM') callMissile();
  if (e.code === 'KeyN') { later.buildField(player); $('bBn').textContent = player.bags; }
  if (e.code === 'KeyT' && player.alive && !player.downed) later.callTactical();
  if (e.code === 'KeyV') { if (player.drone) blowDrone(player.drone); else callDrone(); }
  if (e.code === 'KeyJ') callAir('jet');
  if (e.code === 'KeyQ') squadMenu();
  if (e.code === 'KeyG') throwGrenade();
  if (e.code === 'KeyV') useMed();
  if (e.code === 'Escape' || e.code === 'KeyP') later.pauseGame();
});
addEventListener('keyup', e => { input.keys[e.code] = false; });
addEventListener('wheel', e => { if (later.state === 'play') setWeapon((player.w + (e.deltaY > 0 ? 1 : player.weapons.length - 1)) % player.weapons.length); });


export { input, touches, joy, joyK, tz, lookSens, endTouch, tbtn, jump, cycleWeapon, toggleVehicle, cycleSquad, setOrder, squadMenu, mdown, isTouchEvt, setStance, showStance };
// names that earlier modules use at run time (reached through `later`, so every module still runs in the original order)
Object.defineProperties(later, {
  input: { get: () => input, enumerable: true },
});
