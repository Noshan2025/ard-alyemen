// src/ui/hud.js — part of game.js, split into modules (same order, same behaviour)
import { route } from '../nav.js';
import * as THREE from 'three';
import { $, LV, PI, camera, clamp, isTouch, later } from '../core.js';
import { PLAY, castle, hAt, houses, roadA, roadB, seaY, solids, village } from '../levels/terrain.js';
import { sites } from '../levels/cities.js';
import { subT, __set_subT } from '../audio.js';
import { npcs } from '../characters.js';
import { trucks } from '../vehicles/trucks.js';
import { curW, player, vm } from '../weapons/player.js';
import { enemyTotal } from '../levels/spawn.js';
import { crossHitT, __set_crossHitT } from '../weapons/combat.js';
import { updateLock } from '../weapons/projectiles.js';
import { markerP, markerT } from '../weapons/air.js';
import { nearestTruck } from '../vehicles/control.js';
import { los } from '../weapons/rays.js';
// ================= HUD =================
let msgT = 0, reviveTarget = null;
function say(t) { $('msg').textContent = t; msgT = 2.5; }
function feed(t) {
  const d = document.createElement('div'); d.textContent = t; $('feed').prepend(d);
  setTimeout(() => d.remove(), 5000);
  while ($('feed').children.length > 4) $('feed').lastChild.remove();
}
let mmBase;
function buildMinimap() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const im = g.createImageData(128, 128);
  for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) {
    const x = (i / 127 - .5) * PLAY * 2, z = (j / 127 - .5) * PLAY * 2;
    const h = hAt(x, z), s = hAt(x + 4, z + 4) - h;
    const v = clamp(140 + (h - village.y) * .9 - s * 14, 40, 230);
    const k = (j * 128 + i) * 4; im.data[k] = v; im.data[k + 1] = v * .82; im.data[k + 2] = v * .62; im.data[k + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  if (later.satImage) { const I = later.satImage, k = I.width / 1280; g.drawImage(I, (640 - PLAY) * k, (640 - PLAY) * k, PLAY * 2 * k, PLAY * 2 * k, 0, 0, 128, 128); }
  const W = x => (x / (PLAY * 2) + .5) * 128;
  g.strokeStyle = 'rgba(240,220,180,.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(W(roadA.x), W(roadA.y)); g.lineTo(W(roadB.x), W(roadB.y)); g.stroke();
  if (LV.wallR) { g.strokeStyle = 'rgba(120,80,45,.95)'; g.lineWidth = 2.5; g.beginPath(); g.arc(W(village.x), W(village.z), LV.wallR / (PLAY * 2) * 128, 0, PI * 2); g.stroke(); }
  if (LV.rect) { g.strokeStyle = 'rgba(120,80,45,.95)'; g.lineWidth = 2.5; const k = 128 / (PLAY * 2); g.strokeRect(W(village.x - LV.rect[0]), W(village.z - LV.rect[1]), LV.rect[0] * 2 * k, LV.rect[1] * 2 * k); }
  for (const s of sites) { g.fillStyle = '#c9a66b'; g.fillRect(W(s.x) - 3, W(s.z) - 3, 6, 6); }
  if (LV.sea) { const im2 = g.getImageData(0, 0, 128, 128); for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) if (hAt((i / 127 - .5) * PLAY * 2, (j / 127 - .5) * PLAY * 2) < seaY) { const k = (j * 128 + i) * 4; im2.data[k] = 40; im2.data[k + 1] = 95; im2.data[k + 2] = 120; } g.putImageData(im2, 0, 0); g.strokeStyle = 'rgba(240,220,180,.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(W(roadA.x), W(roadA.y)); g.lineTo(W(roadB.x), W(roadB.y)); g.stroke(); }
  if (LV.castle) { g.fillStyle = '#7a5a3a'; g.fillRect(W(castle.x) - 4, W(castle.z) - 3, 8, 6); }
  g.fillStyle = later.satImage ? 'rgba(239,230,214,.45)' : '#efe6d6'; for (const h of houses) g.fillRect(W(h.x) - 1.2, W(h.z) - 1.2, 2.4, 2.4);
  mmBase = c;
}
const mmc = $('mm').getContext('2d');
let sqT = 0, sqK = '';
const ROLE = { sniper: 'قناص', heavy: 'إسناد ثقيل', medic: 'مسعف' };
function drawMinimap() {
  const W = x => (x / (PLAY * 2) + .5) * 128;
  mmc.drawImage(mmBase, 0, 0);
  for (const t of trucks) { mmc.fillStyle = t.wrecked ? '#333' : t.civ ? '#a8a8a8' : t.team === 'enemy' ? '#ff3b2f' : t.team === 'free' ? '#ffd23f' : '#6fe36a'; mmc.fillRect(W(t.pos.x) - 3, W(t.pos.z) - 3, 6, 6); }
  for (const n of npcs) {
    if (!n.alive) continue;
    if (n.team === 'enemy' && !(n.alerted && n.target) && !(n.spotT > performance.now()) && !(player.bino && n.alive && Math.hypot(n.pos.x - player.pos.x, n.pos.z - player.pos.z) < 150)) continue; // binoculars: spot them before they open fire
    mmc.fillStyle = n.team === 'ally' ? (n.downed ? '#ffd23f' : '#6fe36a') : '#ff3b2f';
    mmc.beginPath(); mmc.arc(W(n.pos.x), W(n.pos.z), 2.4, 0, 7); mmc.fill();
  }
  if (markerT > 0) { mmc.strokeStyle = '#ff3b2f'; mmc.lineWidth = 2; const x = W(markerP.x), y = W(markerP.z); mmc.beginPath(); mmc.moveTo(x - 4, y - 4); mmc.lineTo(x + 4, y + 4); mmc.moveTo(x + 4, y - 4); mmc.lineTo(x - 4, y + 4); mmc.stroke(); }
  later.drawMines?.(mmc, W); later.drawNavy?.(mmc, W, 128);
  const om = later.objMark; // the mission's objective: a yellow diamond
  if (om) { const x = W(om.x), y = W(om.z); mmc.fillStyle = '#ffd23f'; mmc.strokeStyle = '#000'; mmc.lineWidth = 1; mmc.beginPath(); mmc.moveTo(x, y - 6); mmc.lineTo(x + 5, y); mmc.lineTo(x, y + 6); mmc.lineTo(x - 5, y); mmc.closePath(); mmc.fill(); mmc.stroke(); }
  const px = W(player.pos.x), pz = W(player.pos.z);
  mmc.save(); mmc.translate(px, pz); mmc.rotate(-player.yaw + PI);
  mmc.fillStyle = '#fff'; mmc.beginPath(); mmc.moveTo(0, 6); mmc.lineTo(4, -4); mmc.lineTo(-4, -4); mmc.fill(); mmc.restore();
}
let lastFew = false, roofT = 0, shutT = 0;
// one of the last few up on a roof, out of sight of the street: he comes down and fights there, so the battle can be finished
function comeDown(n) { // also for one shut in a yard with no way to him
  const eye = camera.position, at = new THREE.Vector3();
  if (los(eye, at.set(n.pos.x, n.pos.y + 1.4, n.pos.z))) return; // in plain view: he stays
  for (let r = 4; r < 34; r += 2) for (let a = 0; a < 12; a++) {
    const x = n.pos.x + Math.cos(a * .5236) * r, z = n.pos.z + Math.sin(a * .5236) * r, y = hAt(x, z);
    if (Math.abs(x) > PLAY - 12 || Math.abs(z) > PLAY - 12 || y < seaY + .5 || solids.some(s => x > s.x0 - .8 && x < s.x1 + .8 && z > s.z0 - .8 && z < s.z1 + .8)) continue;
    if (los(eye, at.set(x, y + 1.4, z))) continue; // never appears before your eyes
    const w = route(player.pos.x, player.pos.z, x, z); if (w && w.left > 1) continue; // only where you can get at him
    if (n.roof) later.feed('نزل العدو من السطح إلى الشارع'); n.roof = null; n.pos.set(x, y, z); n.home?.set(x, 0, z); n.alerted = true; return;
  }
}
function updateHud(dt) {
  $('hp').firstElementChild.style.width = player.hp + '%';
  $('hp').firstElementChild.style.background = player.hp > 50 ? '#7bd35a' : player.hp > 25 ? '#ffc23d' : '#ff4a3a';
  const w = curW();
  if (player.vehicle && player.seat === 'drive') { $('spd').firstElementChild.textContent = Math.round(Math.abs(player.vehicle.speed) * 3.6); $('am').innerHTML = ''; }
  else if (player.vehicle) { $('am').innerHTML = '∞'; $('heat').firstElementChild.style.width = clamp(player.vehicle.heat, 0, 1) * 100 + '%'; }
  else $('am').innerHTML = player.reloading > 0 ? '<small>تلقيم…</small>' : `${w.mag}<small> / ∞</small>`;
  const left = npcs.filter(n => n.team === 'enemy' && n.alive).length;
  if (left && left <= 3 && !later.net.on) { // the last few show on the map, so a won battle does not end in a search of the whole town
    for (const n of npcs) if (n.team === 'enemy' && n.alive) n.spotT = performance.now() + 1000;
    if (!lastFew) { lastFew = true; later.feed('آخر الأعداء ظاهرون على الخريطة'); }
  } else if (left > 3) lastFew = false;
  if (left && !later.net.on) { // when hardly anyone is left in the streets, the men on the roofs come down one after another (Shibam has many, out of sight from below)
    const up = npcs.filter(n => n.team === 'enemy' && n.alive && n.roof && !n.truck && !n.inside);
    if (up.length && left - up.length <= 5 && (roofT += dt) > (left <= 3 ? 30 : 15)) { roofT = left <= 3 ? 20 : 5; comeDown(up[Math.random() * up.length | 0]); }
  }
  if (left && left <= 8 && !later.net.on && !player.vehicle && (shutT += dt) > 6) { shutT = 0;
    const n = npcs.find(n => n.team === 'enemy' && n.alive && !n.roof && !n.truck && !n.inside && !n.para && !n.boss && (route(player.pos.x, player.pos.z, n.pos.x, n.pos.z)?.left || 0) > 2.5); if (n && (n.shut = (n.shut || 0) + 1) > 2) { n.shut = 0; comeDown(n); }
  }
  $('cnt').textContent = `الأعداء المتبقون: ${left} من ${enemyTotal}` + later.missionLine();
  if ((sqT -= dt) <= 0) { sqT = .25; // the squad bar: picture, name, role, health
    const k = npcs.filter(n => n.team === 'ally').map(n => [n.name, n.downed ? -1 : n.alive ? Math.max(0, n.hp / n.mhp) : -2, !!n.patient]).map(a => a.join()).join('|');
    if (k !== sqK) { sqK = k; $('sq').innerHTML = npcs.filter(n => n.team === 'ally').map(n => { const f = n.alive ? Math.max(0, n.hp / n.mhp) : 0, st = !n.alive ? 'سقط' : n.downed ? 'مُصاب' : n.patient ? 'يُسعف' : '';
      return `<div class="sqm${n.downed ? ' dn' : ''}${!n.alive ? ' kia' : ''}">${n.img ? `<img src="${n.img}" alt="" onerror="this.style.visibility='hidden'">` : ''}<div><b>${n.name}</b><small>${st || ROLE[n.role] || ''}</small><i><u style="width:${(f * 100).toFixed(0)}%"></u></i></div></div>`; }).join(''); } }
  if (msgT > 0) { msgT -= dt; if (msgT <= 0) $('msg').textContent = ''; }
  if (subT > 0) { __set_subT(subT - (dt)); if (subT <= 0) $('vsub').textContent = ''; }
  $('inv').textContent = `قنابل ${player.gren} · إسعاف ${player.med}`;
  $('bG').innerHTML = 'قنبلة<br>' + player.gren; $('bM').innerHTML = 'إسعاف<br>' + player.med;
  updateLock(dt);
  $('ch').classList.toggle('hit', crossHitT > 0); __set_crossHitT(crossHitT - (dt));
  const sc = player.ads && curW().def.zoom && !player.vehicle && player.adsK > .9;
  $('scope').classList.toggle('hide', !sc); if (sc) { const kk = curW().def.kind === 'kon'; $('retS').style.display = kk ? 'none' : ''; $('retK').style.display = kk ? '' : 'none'; } $('ch').style.opacity = sc ? 0 : (player.ads ? .5 : 1);
  vm.visible = !sc && !player.vehicle && player.alive && !player.drone;
  const nt = !player.vehicle && nearestTruck();
  $('bE').classList.toggle('hide', !(player.vehicle || nt));
  $('bE').textContent = player.vehicle ? 'نزول' : 'ركوب'; $('bX').classList.toggle('hide', !player.vehicle); $('bW').classList.toggle('hide', !!player.vehicle); $('bG').classList.toggle('hide', !!player.vehicle || !!player.downed); $('bH').classList.toggle('hide', !!player.vehicle); $('bM').classList.toggle('hide', !!player.vehicle);
  if (!isTouch && nt && msgT <= 0) say('اضغط E لركوب سيارة الرشاش');
  $('bS').style.opacity = player.airCd > 0 ? .45 : 1;
  $('bS').innerHTML = player.airCd > 0 ? Math.ceil(player.airCd) : 'إسناد<br>جوي';
  // bleeding out: time left and where the nearest squadmate (the one coming for you) is, relative to where you look
  const bl = $('bleed');
  if (player.downed) {
    bl.classList.remove('hide'); $('blT').textContent = player.med > 0 ? '— اضغط الإسعاف لتنهض (' + player.med + ')' : '— انتظر المسعف'; $('blBar').style.display = 'none';
    const m = npcs.find(n => n.patient === player) || npcs.filter(n => n.team === 'ally' && n.alive && !n.downed).sort((a, b) => a.pos.distanceTo(player.pos) - b.pos.distanceTo(player.pos))[0];
    if (m) { const d = m.pos.distanceTo(player.pos), a = Math.atan2(m.pos.x - player.pos.x, m.pos.z - player.pos.z) - player.yaw - Math.PI;
      $('blMed').innerHTML = `${m.revT > 0 ? 'يسعفك' : 'المسعف'}: ${m.name} — ${d | 0} م <i style="transform:rotate(${(-a).toFixed(2)}rad)">⬆</i>`; }
    else $('blMed').textContent = 'لا أحد قريب منك';
  } else bl.classList.add('hide');
  const rv = $('rev');
  if (reviveTarget && reviveTarget.downed && reviveTarget.rev > 0) { rv.classList.remove('hide'); rv.firstElementChild.style.width = reviveTarget.rev / 2.5 * 100 + '%'; } else rv.classList.add('hide');
  reviveTarget = null;
}

export function __set_reviveTarget(v) { return (reviveTarget = v); }

export { msgT, reviveTarget, say, feed, mmBase, buildMinimap, mmc, drawMinimap, updateHud };
// names that earlier modules use at run time (reached through `later`, so every module still runs in the original order)
Object.defineProperties(later, {
  feed: { get: () => feed, enumerable: true },
  reviveTarget: { get: () => reviveTarget, enumerable: true },
  __set_reviveTarget: { value: __set_reviveTarget },
  say: { get: () => say, enumerable: true },
});
