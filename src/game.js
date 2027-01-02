// src/game.js — part of game.js, split into modules (same order, same behaviour)
import { glow } from './glow.js';
import { warm } from './warm.js';
import * as THREE from 'three';
import { initPerf, updatePerf, restPerf, PF } from './perf.js';
import { initLobby, renderAll, recordBattle, kitToPlayer } from './ui/lobby.js';
import { startMissions, updateMissions, missionDone } from './levels/missions.js';
import { placeCover, resetField } from './levels/cover.js';
import { initNet } from './net/net.js';
import { resetNavy } from './weapons/navy.js';
import { resetSam, updateSam, callTactical } from './weapons/sam.js';
import { resetTanks, updateTanks } from './vehicles/tanks.js';
import { buildNight, updateNight, offNV } from './levels/night.js';
import { resetWeather, updateWeather } from './levels/weather.js';
import { resetPara, updatePara } from './vehicles/para.js';
import { resetMines, updateMines } from './weapons/mines.js';
import { NIGHT, $, FOGC, LEVELS, LV, PI, SET, saveSet, SIDE, VH, VW, WEAPONS, camera, canvas, clamp, flash, isTouch, lerp, loadout, postCam, postMat, postScene, renderer, rnd, rt, scene, sideOn, sky, sun, sunDir, __set_loadout, __set_SIDE, later } from './core.js';
import { PLAY, buildTerrain, castle, hAt, houses, prepareTerrain, roadA, roadB, seaY, solids, village, setShore } from './levels/terrain.js';
import { updateTrees } from './levels/treelook.js';
import { updateRooms } from './levels/rooms.js';
import { OSM, buildNature, buildVillage, collapseHouse, posts, sites, trees, updateFires, __set_OSM } from './levels/cities.js';
import { _v, castRay } from './weapons/rays.js';
import { explode, shake, sup, tracers, updateDebris, updateFlights, updatePlumes, updateSprites, __set_shake } from './fx.js';
import { audioInit, battleAmb, loadClips, loadSnd, pickVoice, rotor, sfx, speak, startZamil, stopZamil } from './audio.js';
import { mercReady, npcs, peopleReady, rifReady, updateFeet } from './characters.js';
import { gunnerEye, trucks, driverEye, zuReady, techReady, cabReady } from './vehicles/trucks.js';
import { street, propsReady } from './levels/streets.js';
import { HOUSE } from './levels/blend.js';
import { blowDrone, boss, callDrone, callMissile, drones, hiluxReady, iskReady, launchMissile, launchers, missiles, shasReady, spawnBoss, spawnDrone, spawnLaunchers, suvReady, updateDrones, updateLaunchers, updateMissiles } from './vehicles/enemy.js';
import { flagPole } from './levels/regions.js';
import { updateCloths } from './cloth.js';
import { layAir } from './air.js';
import { loadReal, real } from './levels/real.js';
import { carsReady, updateContact } from './vehicles/realcars.js';
import { armsReload, curW, pickups, player, setWeapon, throwGrenade, tickPump, updatePickups, useMed, vm, vmFlash, vmGun, vmMuzzle } from './weapons/player.js';
const _ai = new THREE.Matrix4(), _ap = new THREE.Vector3(), _ad = new THREE.Vector3(), _at = new THREE.Vector3(), _aq = new THREE.Quaternion(), _aq0 = new THREE.Quaternion(), _ae = new THREE.Euler(), _kp = new THREE.Vector3();
// at the hip the rifles and the pistol are held close, hands and sights large in the view [right, up, back to the eye]; the launchers fill it as they are
const NEAR = { m4: [0, -.012, .145], ak: [.012, -.018, .145], sg: [.012, -.03, .145], pk: [.012, -.025, .125], pkm: [.012, -.018, .125], sn: [.012, -.056, .075], amr: [.012, -.03, .09], pst: [-.045, .03, .055] };
import { checkpoint, spawnLevel, startTime, __set_checkpoint } from './levels/spawn.js';
import { breath, camDir, flashT, hurtPlayer, playerDies, playerFire, recoil, startFlee, startReload, updateCompass, __set_recoil, __set_flashT } from './weapons/combat.js';
import { projectiles, updateProjectiles } from './weapons/projectiles.js';
import { aircraft, callAir, makeHeli, makeJet, updateAir } from './weapons/air.js';
import { updateNpc, pickMedics } from './ai.js';
import { updateNav, stepCrowd } from './nav.js';
import { stepRubble } from './rubble.js';
import { enterVehicle, nearestTruck, updateTruck } from './vehicles/control.js';
import { input, lookSens, showStance, touches } from './ui/input.js';
import { buildMinimap, drawMinimap, feed, say, updateHud } from './ui/hud.js';
import { loadGeo, setTerrainData, buildGeo, updateGeo } from './geo/geo.js';
// ================= PLAYER UPDATE =================
let medT = 0;
function updatePlayer(dt) {
  if (!player.alive) { camera.position.y = lerp(camera.position.y, player.pos.y + .4, dt * 3); camera.rotation.z = lerp(camera.rotation.z, .6, dt * 3); return; }
  const k = input.keys, mx = input.mx, my = input.my;
  const sens = .0042 * lookSens();
  player.yaw -= input.lookX * sens; player.pitch -= input.lookY * sens; player.lookDX = clamp((player.lookDX || 0) + input.lookX * .3, -14, 14);
  input.lookX = input.lookY = 0;
  player.pitch = clamp(player.pitch, -1.35, 1.35);
  player.hurtT += dt;
  if (player.hurtT > 4 && player.hp < 100) player.hp = Math.min(100, player.hp + dt * 18);
  $('hurt').style.opacity = Math.max(0, parseFloat($('hurt').style.opacity || 0) - dt * .8);
  if (player.airCd > 0) player.airCd -= dt;
  player.voiceCd -= dt; player.fleeCd -= dt;
  if (player.healT > 0) { player.healT -= dt; player.hp = Math.min(100, player.hp + dt * 22); }
  if (player.downed) { // bleeding out on the ground: you cannot move, but you lie there and fight on until a squadmate reaches you
    player.hp = 1;
    sup.v = Math.max(sup.v, .4); $('hurt').style.opacity = .55 + Math.sin(performance.now() / 260) * .12;
    // no countdown: you stay down until a squadmate reaches you or you use a first-aid kit; only with nobody left and no kit is it over
    if (player.med <= 0 && !npcs.some(n => n.team === 'ally' && n.alive && !n.downed)) { $('bleed').classList.add('hide'); playerDies(); return; }
  }

  if (player.vehicle) {
    const t = player.vehicle;
    player.pos.copy(t.pos);
    // seats: driver's eye in the cab turns with the truck; the gunner's eye stays on the world. The move between them is eased.
    player.seatK = lerp(player.seatK ?? 1, player.seat === 'drive' ? 0 : 1, Math.min(1, dt * 5));
    if (player.seat === 'drive') {
      const base = t.yaw + PI; if (player._base != null) player.yaw += base - player._base; player._base = base;
      const rel = clamp(Math.atan2(Math.sin(player.yaw - base), Math.cos(player.yaw - base)), -1.9, 1.9); player.yaw = base + rel;
      player.pitch = clamp(player.pitch, -.7, .45);
    } else player._base = null;
    const ks = player.seatK * player.seatK * (3 - 2 * player.seatK);
    gunnerEye(t, camera.position); driverEye(t, _ce); camera.position.lerpVectors(_ce, camera.position, ks);
    player.vel.set(Math.sin(t.yaw) * t.speed, 0, Math.cos(t.yaw) * t.speed);
  } else {
    const stance = player.downed ? 2 : player.stance || 0;
    const sprint = (input.sprint || k.ShiftLeft) && !player.ads && my < -.3 && stance === 0;
    const sp = player.downed ? 0 : stance === 2 ? 1.1 : stance === 1 ? (player.ads ? 1.8 : 2.6) : player.ads ? 2.6 : sprint ? 7.2 : 4.6;
    // Konkurs fires only from its tripod: stand still and the gunner kneels and sets it on the ground; any move picks it up again
    if (curW().def.kind === 'kon') {
      if (Math.hypot(mx, my) > .1 || !player.onGround) { if (player.konDep) { player.konDep = false; say('رفعت القاعدة'); } player.konSet = 0; }
      else if (!player.konDep && (player.konSet = (player.konSet || 0) + dt) > 1.6) {
        player.konDep = true; if (!player.stance) { player.stance = 1; player.crouch = true; showStance(); } say('القاعدة على الأرض — جاهز للرمي'); sfx('click'); }
    } else { player.konDep = false; player.konSet = 0; }
    const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    const rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
    const vx = (fx * -my + rx * mx) * sp, vz = (fz * -my + rz * mx) * sp;
    player.vel.x = lerp(player.vel.x, vx, Math.min(1, dt * 10)); player.vel.z = lerp(player.vel.z, vz, Math.min(1, dt * 10));
    let nx = player.pos.x + player.vel.x * dt, nz = player.pos.z + player.vel.z * dt;
    const gh = hAt(player.pos.x, player.pos.z);
    if ((player.onGround && hAt(nx, nz) - gh > 1.25 * Math.hypot(nx - player.pos.x, nz - player.pos.z) + .02) || hAt(nx, nz) < seaY - .5) { nx = player.pos.x; nz = player.pos.z; }
    for (const s of solids) {
      if (player.pos.y > s.y1 - .3) continue;
      if (nx > s.x0 - .35 && nx < s.x1 + .35 && nz > s.z0 - .35 && nz < s.z1 + .35) {
        if (player.pos.x > s.x0 - .35 && player.pos.x < s.x1 + .35) nz = player.pos.z; else nx = player.pos.x;
      }
    }
    let onCar = -1e9; // vehicles: slide along their sides, get out if one has stopped over us, and a jump climbs over one that stands still
    for (const t of trucks) {
      const c = Math.cos(t.yaw), s = Math.sin(t.yaw), still = Math.abs(t.speed) < .5 && !t.launcher, top = t.pos.y + (t.flat ? .5 : t.tank ? 1.7 : 1.2);
      const dx = nx - t.pos.x, dz = nz - t.pos.z, lx = dx * c - dz * s, lz = dx * s + dz * c; if (Math.abs(lx) >= 1.35 || Math.abs(lz) >= 2.7) continue;
      if (still && player.pos.y > top - .3) { onCar = Math.max(onCar, top); continue; }
      if (still && !player.onGround && !player.downed && Math.hypot(mx, my) > .3) player.vel.y = Math.max(player.vel.y, 3); // hands on the bonnet, and up
      const px = player.pos.x - t.pos.x, pz = player.pos.z - t.pos.z; let ox = px * c - pz * s, oz = px * s + pz * c;
      if (Math.abs(ox) < 1.35 && Math.abs(oz) < 2.7) { ox += (ox < 0 ? -1 : 1) * 2.5 * dt; }                 // it is over us: out by the nearer side
      else if (Math.abs(ox) >= 1.35) oz = lz; else ox = lx;                                                 // against its side, or its nose
      const qx = t.pos.x + ox * c + oz * s, qz = t.pos.z - ox * s + oz * c;
      if (solids.some(o => player.pos.y < o.y1 - .3 && qx > o.x0 - .35 && qx < o.x1 + .35 && qz > o.z0 - .35 && qz < o.z1 + .35)) { nx = player.pos.x; nz = player.pos.z; } else { nx = qx; nz = qz; }
    }
    player.pos.x = clamp(nx, -PLAY, PLAY); player.pos.z = clamp(nz, -PLAY, PLAY);
    player.vel.y -= 13 * dt; player.pos.y += player.vel.y * dt;
    let floor = hAt(player.pos.x, player.pos.z);
    for (const h of houses) if (Math.abs(player.pos.x - h.x) < h.w / 2 && Math.abs(player.pos.z - h.z) < h.d / 2 && player.pos.y >= h.top - .4) floor = Math.max(floor, h.top);
    if (onCar > floor) floor = onCar;
    if (player.pos.y <= floor) { player.pos.y = floor; player.vel.y = 0; player.onGround = true; } else if (player.pos.y > floor + .3) player.onGround = false;
    const bob = player.onGround ? Math.sin(performance.now() / (sprint ? 85 : 130)) * Math.hypot(player.vel.x, player.vel.z) * .006 : 0;
    player.eyeH = lerp(player.eyeH || 1.62, [1.62, 1.08, .45][stance], Math.min(1, dt * 7));
    camera.position.set(player.pos.x, player.pos.y + player.eyeH + bob * (stance ? .5 : 1), player.pos.z);
    // weapon
    const w = curW();
    player.fireCd -= dt;
    if (player.reloading > 0) {
      player.reloading -= dt;
      if (player.reloading <= 0) { const need = w.def.mag - w.mag; w.mag += need; w.res = Infinity; if (!player.rlS) sfx('click'); }
    }
    if (player.fireQ > 0) player.fireQ -= dt;
    if (input.fire && w.def.auto) playerFire();
    else if (player.fireQ > 0 && player.fireCd <= 0 && player.reloading <= 0) { player.fireQ = 0; playerFire(); }
    if (w.mag === 0 && w.res > 0 && player.reloading <= 0 && player.fireCd <= 0 && !input.fire) startReload();
  }
  // camera
  player.adsK = lerp(player.adsK, player.ads ? 1 : 0, Math.min(1, dt * 12));
  const def = curW().def;
  const fovT = player.vehicle ? lerp(72, 42, player.adsK) : lerp(72, def.zoom ? 72 / def.zoom : 50, player.adsK);
  if (Math.abs(camera.fov - fovT) > .05) { camera.fov = fovT; camera.updateProjectionMatrix(); }
  const sh = shake * shake;
  const scoped = player.ads && def.zoom && !player.vehicle && player.adsK > .5, now2 = performance.now() / 1000;
  if (scoped) {
    const hold = input.keys.ShiftLeft || input.keys.ShiftRight;
    breath.hold = hold && breath.air > 0; breath.air = clamp(breath.air + (breath.hold ? -dt / 4.5 : dt / 3), 0, 1);
    if (hold && breath.air <= 0) breath.tired = 2.5; if (breath.tired > 0) breath.tired -= dt;
    const amp = (breath.hold ? .08 : breath.tired > 0 ? 2.2 : 1) * (isTouch ? .55 : 1) * (player.crouch ? .6 : 1) * (Math.hypot(player.vel.x, player.vel.z) > 1 ? 2.5 : 1) * .0032 / Math.max(1, def.zoom / 4.5);
    breath.p = lerp(breath.p, Math.sin(now2 * 1.6) * amp + Math.sin(now2 * 3.9) * amp * .25, Math.min(1, dt * 6));
    breath.y = lerp(breath.y, Math.sin(now2 * 1.05 + 1) * amp * .8 + Math.sin(now2 * 2.7) * amp * .2, Math.min(1, dt * 6));
  } else { breath.p *= .8; breath.y *= .8; breath.air = Math.min(1, breath.air + dt / 3); }
  sup.v = Math.max(0, sup.v - dt * .3); postMat.uniforms.sup.value = sup.v;
  if (sup.v > .25) __set_shake(Math.max(shake, sup.v * .45));
  const sw = sup.v * sup.v * .006; breath.sp = lerp(breath.sp || 0, Math.sin(now2 * 7.3) * sw, Math.min(1, dt * 8)); breath.sy = lerp(breath.sy || 0, Math.sin(now2 * 5.1 + 2) * sw, Math.min(1, dt * 8));
  camera.rotation.set(player.pitch + breath.sp + breath.p + rnd(-1, 1) * sh * .03 + recoil * .3, player.yaw + breath.sy + breath.y + rnd(-1, 1) * sh * .03, player.downed ? .1 * (1 - player.adsK) : 0);
  if (player.vehicle && player.seatK < .999) { // in the cab the view tilts and rolls with the truck
    const t = player.vehicle, ks = player.seatK * player.seatK * (3 - 2 * player.seatK);
    _cq.copy(t.g.quaternion).multiply(_cq2.setFromEuler(_ceu.set(player.pitch + rnd(-1, 1) * sh * .02, player.yaw - t.yaw + rnd(-1, 1) * sh * .02, 0, 'YXZ')));
    camera.quaternion.copy(_cq.slerp(camera.quaternion, ks));
  }
  if (scoped) { // the scope's shadow drifts with the breathing and the walk, the reticle stays on the aim point
    const st = $('scope').style, bob = Math.sin(now2 * 9) * Math.hypot(player.vel.x, player.vel.z) * 1.6;
    st.setProperty('--sx', (clamp(breath.y * -2600 + player.lookDX * 2, -28, 28)).toFixed(1) + 'px'); st.setProperty('--sy', (clamp(breath.p * 2600 + bob + recoil * 140, -28, 28)).toFixed(1) + 'px');
    player.lookDX *= .85;
    if ((breath.rt -= dt) <= 0) { breath.rt = .2; const h = castRay(camera.position, camDir(_v), def.range, 'ally'); $('scopeRng').textContent = h && h.t < def.range ? Math.round(h.t) + ' m' : '---'; }
    $('scopeBr').textContent = isTouch ? '' : breath.tired > 0 ? 'نفَسك متقطّع…' : breath.hold ? 'حابس النفَس' : 'اضغط Shift لحبس النفَس';
  }

  __set_shake(Math.max(0, shake - dt * 1.6));
  __set_recoil(Math.max(0, recoil - dt * (recoil * 12 + .05)));
  // view model pose
  const rl = player.reloading > 0 ? Math.sin(clamp(1 - player.reloading / (player.rlT || def.reload), 0, 1) * PI) : 0;
  armsReload(rl);
  const sway = Math.sin(performance.now() / 160) * Math.hypot(player.vel.x, player.vel.z) * .0025;
  const pst = def.kind === 'pst'; // pistol: held out on straight arms, front post lined up in the rear notch
  vm.position.set(lerp(pst ? .1 : .085, 0, player.adsK) + sway, lerp(pst ? -.075 : -.09, pst ? -.047 : def.kind === 'sn' ? -.085 : -.095, player.adsK) - rl * .15 + Math.abs(sway) * .5, lerp(pst ? -.27 : -.34, pst ? -.42 : -.36, player.adsK) + recoil * .8);
  tickPump(dt);
  const hip = pst ? 0 : 1 - player.adsK; // at the hip a long gun is canted in towards the middle of the view, as one holds it
  vm.rotation.set(-hip * .07, hip * .28, -hip * .16);
  if (pst) vm.rotation.set(-.04 * (1 - player.adsK), .5 * (1 - player.adsK), -.04 * (1 - player.adsK)); // the pistol turned a little so its side shows until you aim
  if (hip > 0 && vmMuzzle.parent) { // the cant is only the hold: swing the gun so its bore meets the crosshair at fighting range
    vmMuzzle.updateWorldMatrix(true, false); _ai.copy(vm.parent.matrixWorld).invert().multiply(vmMuzzle.matrixWorld);
    _ap.setFromMatrixPosition(_ai); _ad.set(0, 0, -1).transformDirection(_ai);
    _at.set(0, 0, -25).sub(_ap).normalize(); _aq.setFromUnitVectors(_ad, _at); _aq.slerp(_aq0, 1 - hip);
    vm.quaternion.premultiply(_aq);
  }
  vm.quaternion.multiply(_aq.setFromEuler(_ae.set(recoil * (pst ? 2.8 : 1.2) + rl * .6, rl * .4, rl * .3))); // a pistol's muzzle flips up harder and settles
  // the Konkurs on its tripod sits square in front of the kneeling gunner, the legs spread to the ground
  player.konK = lerp(player.konK || 0, player.konDep && def.kind === 'kon' ? 1 : 0, Math.min(1, dt * 4));
  if (def.kind === 'kon') vm.position.add(_kp.set(.11, -.12, -.16).multiplyScalar((1 - player.konK) * (1 - player.adsK))); // carried low at the side, the tube's back end clear of the face
  const nr = NEAR[def.kind]; if (nr) vm.position.add(_kp.set(...nr).multiplyScalar((1 - player.adsK) * (1 - rl))); // back out at arm's length for the reload, so the hands stay in view
  if (def.kind === 'law') vm.position.add(_kp.set(lerp(.02, 0, player.adsK), lerp(-.01, .015, player.adsK), lerp(.26, .14, player.adsK)).multiplyScalar(1 - rl * .85)); // the LAW too; aimed, its two sights line up in the middle; held out for the reload, both hands in view
  if (def.kind === 'rpg') vm.position.add(_kp.set(lerp(.02, .04, player.adsK), lerp(-.05, -.03, player.adsK), lerp(.28, .24, player.adsK))); // the RPG rests on the right shoulder, its cone behind the eye
  if (player.konK > .005) { vm.position.lerp(_kp.set(.2, -.21, -.62 + recoil * .8), player.konK); vm.quaternion.slerp(_aq0, player.konK); }
  const ku = vmGun && vmGun.userData; if (ku && ku.legD) { ku.legD.visible = player.konK > .5; ku.legF.visible = !ku.legD.visible; }
  if (ku && ku.head) ku.head.visible = curW().mag > 0 || (player.reloading > 0 && player.reloading < (player.rlT || 1) * .45); // empty after the shot, a fresh grenade goes in halfway through the reload
  if (flashT > 0) { __set_flashT(flashT - (dt)); if (flashT <= 0) vmFlash.visible = false; }
}

// ================= GAME FLOW =================
let state = 'load', winT = 0, winQ = 0;
function checkWin() { // on every enemy's death, and twice a second: the last thing done may be the objective itself
  if (state !== 'play') return;
  if (later.net.on && !later.net.canWin()) return; // online: the host or the score decides
  if (!npcs.some(n => n.team === 'enemy' && n.alive) && missionDone() && !winQ) winQ = setTimeout(() => { winQ = 0; endGame(true); }, 1500);
}
function endGame(win, why) {
  if (state !== 'play') return;
  if (later.net.on) later.net.ended(win);
  state = 'end'; document.exitPointerLock?.(); stopZamil(); battleAmb(false);
  const secs = (performance.now() - startTime) / 1000 | 0;
  $('et').textContent = win ? why || LV.done : why || 'سقطت في المعركة';
  const gain = recordBattle(player, win);
  $('es').textContent = `${gain} · القتلى: ${player.kills} · الدقة: ${player.shots ? Math.round(player.hits / player.shots * 100) : 0}% · الوقت: ${secs / 60 | 0}:${String(secs % 60).padStart(2, '0')}`;
  $('end').classList.remove('hide'); $('hud').classList.add('hide');
  rotor(false); canvas.style.filter = ''; offNV();
}
function startGame() {
  clearTimeout(winQ); winQ = winT = 0; // a victory still on its way belongs to the battle before
  audioInit(); loadClips(); loadSnd(); startZamil(); if (!later.net.on) { suvReady.then(spawnBoss); iskReady.then(spawnLaunchers); }
  try { if (window.speechSynthesis) { pickVoice(); const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } } catch (e) {}
  $('menu').classList.add('hide'); $('end').classList.add('hide'); $('pause').classList.add('hide');
  $('hud').classList.remove('hide');
  $('tb').classList.toggle('hide', !isTouch);
  $('rot').classList.toggle('need', true); resize();
  if (isTouch) { try { document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); } catch (e) {} }
  scene.fog.near = 40; scene.fog.far = LV.fogFar || 950;
  spawnLevel(); kitToPlayer(player); resetField(player); $('bBn').textContent = player.bags;
  if (later.net.on) { resetNavy(); later.net.begin(); } else { resetSam(); startMissions(); } resetTanks(); resetPara(); resetMines(); resetWeather();
  later.releaseAll(); state = 'play'; restPerf(); warmT = 3;
  say(isTouch ? LV.go : 'انقر للتحكم بالفأرة · WASD للحركة');
}
function pauseGame() {
  if (state !== 'play') return;
  state = 'pause'; later.releaseAll(); document.exitPointerLock?.();
  $('pause').classList.remove('hide');
}
function toMenu() {
  state = 'menu'; rotor(false); stopZamil(); battleAmb(false);
  for (const id of ['end', 'pause', 'hud']) $(id).classList.add('hide');
  $('menu').classList.remove('hide'); $('rot').classList.remove('need'); resize(); renderAll();
}
$('go').onclick = startGame;
$('er').onclick = startGame;
$('em').onclick = toMenu; $('pm').onclick = toMenu;
$('pc').onclick = () => { $('pause').classList.add('hide'); state = 'play'; restPerf(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });

function buildSettings() {
  const r = $('sens'); r.value = SET.sens; $('sensV').textContent = SET.sens.toFixed(1);
  r.oninput = () => { SET.sens = +r.value; $('sensV').textContent = SET.sens.toFixed(1); saveSet(); };
  initPerf(resize);
  $('blurRow').style.display = isTouch ? 'none' : ''; const bl = () => { $('blur1').classList.toggle('on', SET.blur); $('blur0').classList.toggle('on', !SET.blur); };
  $('blur1').onclick = () => { SET.blur = true; saveSet(); bl(); }; $('blur0').onclick = () => { SET.blur = false; saveSet(); bl(); }; bl();
}
function buildMenu() {
  if (!buildMenu.done) { buildMenu.done = true; initLobby({}); buildSettings(); initNet(); }
  renderAll();
  $('hint').textContent = isTouch
    ? 'اليسار: عصا الحركة · اسحب على اليمين للنظر · زر "مسدس" للاشتباك القريب · "إسناد جوي" ثم صوّب على الهدف · "متراس" يبني ساتر أكياس رمل أمامك (3 في المهمة) · اقترب من سيارة فاضية واضغط "ركوب"'
    : 'WASD حركة · الفأرة نظر · نقر يسار إطلاق · يمين تصويب · R تلقيم · 1-3 السلاح · B المسدس · G قنبلة · V إسعاف · E ركوب · F إسناد جوي · T صاروخ موجّه · O درون · N بناء متراس · K زرع لغم · C جلوس · Z انبطاح · Q أوامر الفرقة · Shift ركض';
}

// ================= LOOP =================
function resize() { document.body.classList.toggle('phone', isTouch && Math.min(innerWidth, innerHeight) < 440); // index.html: the compact battle screen
  const sd = sideOn(); document.documentElement.classList.toggle('side', sd);
  document.body.style.width = sd ? innerHeight + 'px' : ''; document.body.style.height = sd ? innerWidth + 'px' : '';
  const w = VW(), h = VH();
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  const pr = renderer.getPixelRatio(); rt.setSize(Math.round(w * pr), Math.round(h * pr)); postMat.uniforms.px.value.set(1 / (w * pr), 1 / (h * pr));
}
addEventListener('resize', resize);
let warmT = 0, last = performance.now(), mmT = 0, menuT = 0, menuCam = null;
function pickMenuShot() {
  const H = houses.filter(h => !h.shop && h.top - h.y0 > 4);
  let best = null, bs = -1;
  for (let i = 0; i < H.length; i += Math.max(1, H.length / 300 | 0)) {
    const h = H[i]; let sc = 0;
    for (const o of H) { const d = Math.hypot(o.x - h.x, o.z - h.z); if (d < 45) sc += (o.top - o.y0) / (1 + d / 25); }
    sc /= 1 + Math.hypot(h.x - village.x, h.z - village.z) / 400;
    if (sc > bs) { bs = sc; best = h; }
  }
  if (!best) return { x: village.x, y: village.y, z: village.z, r: LV.camR, h: LV.camH, ty: 6, a: 0 };
  const a = Math.atan2(best.z - village.z, best.x - village.x) || 0, ht = best.top - best.y0;
  return { x: best.x, y: best.y0, z: best.z, r: 40 + ht * 1.3, h: Math.max(6, ht * .55), ty: ht * .7, a };
}
function frame(now) {
  requestAnimationFrame(frame);
  const raw = now - last, dt = Math.min(.05, raw / 1000); last = now;
  if (state === 'load') return;
  if (state === 'menu') {
    // menu backdrop: a close, clear shot of the densest cluster of old houses, framed into the upper-left of the screen
    if (!menuCam) menuCam = pickMenuShot();
    menuT += dt * .035;
    const M = menuCam, a = M.a + Math.sin(menuT) * .22;
    camera.position.set(M.x + Math.cos(a) * M.r, M.y + M.h, M.z + Math.sin(a) * M.r);
    camera.rotation.order = 'YXZ'; camera.lookAt(M.x, M.y + M.ty, M.z);
    camera.rotation.y -= .38 * Math.min(1.6, camera.aspect / 1.6); camera.rotation.x -= .2;   // houses slide left and up, clear of the panels
    scene.fog.near = 260; scene.fog.far = 2400;
    vm.visible = false;
  }
  updateTrees(dt); updateCloths(dt);
  if (state === 'play') {
    updatePerf(raw, feed);
    if (!touches.has('joy')) { const k = input.keys; input.mx = (k.KeyA || k.ArrowLeft ? -1 : 0) + (k.KeyD || k.ArrowRight ? 1 : 0); input.my = (k.KeyW || k.ArrowUp ? -1 : 0) + (k.KeyS || k.ArrowDown ? 1 : 0); }
    for (const t of trucks) updateTruck(t, dt);
    const dIn = player.drone ? [input.mx, input.my] : null; if (dIn) { input.mx = 0; input.my = 0; }
    updatePlayer(dt);
    if (dIn) { input.mx = dIn[0]; input.my = dIn[1]; }
    updateDrones(dt);
    if (player.drone) { camera.position.copy(player.drone.pos).add(_v.set(0, .25, 0)); canvas.style.filter = 'saturate(.35) contrast(1.15)'; }
    medT -= dt; if (medT <= 0) { medT = .5; pickMedics(); }
    updateNav(now); stepCrowd(dt); stepRubble(dt);
    for (const n of npcs) updateNpc(n, dt);
    updateProjectiles(dt);
    updatePickups(dt);
    updateFires(dt); updateRooms(dt);
    updateAir(dt); updateLaunchers(dt); updateMissiles(dt); if (!later.net.on) { updateSam(dt); updateTanks(dt); updatePara(dt); updateMines(dt); updateMissions(dt); }
    updateHud(dt); updateGeo(dt); later.net.update(dt);
    if ((winT += dt) > .5) { winT = 0; checkWin(); }
    if ((mmT += dt) > .1) { mmT = 0; drawMinimap(); }
  }
  if (state === 'play' || state === 'menu' || state === 'end') {
    updateSprites(dt); updatePlumes(dt); updateFlights(dt); updateDebris(dt);
    for (const o of tracers) if (o.life > 0) { o.life -= dt; if (o.life <= 0) o.m.visible = false; }
    if (state !== 'play') for (const t of trucks) if (t.wrecked) updateTruck(t, dt);
  }
  updateNight(dt); updateWeather(dt, state);
  flash.intensity = Math.max(0, flash.intensity - dt * 160);
  const fp = state === 'play' ? player.pos : village;
  sun.target.position.set(fp.x, fp.y, fp.z);
  sun.position.copy(fp).addScaledVector(sunDir, 250);
  sky.position.copy(camera.position);
  if (state === 'play') updateCompass();
  cullDyn();
  if (state === 'menu' && (frame.skip = ((frame.skip || 0) + 1) % 30)) return; // the lobby has its own picture: the 3D scene only twice a second
  if (state === 'play' && warmT && !--warmT) warm(later.spares()); // the third frame: the boss's car and the launchers have taken their places
  renderer.setRenderTarget(rt); renderer.render(scene, camera); glow(renderer);
  renderer.setRenderTarget(null); postMat.uniforms.time.value = now / 1000; renderer.render(postScene, postCam);
}

// ================= BOOT =================
async function boot() {
  resize();
  const bar = $('bar').firstElementChild;
  $('obj').textContent = LV.title;
  scene.fog.far = LV.fogFar || 950; // the real mountains round the town have to show through the haze
  if (LV.fog) FOGC.set(LV.fog);
  FOGC.lerp(new THREE.Color(0xe0a888), .45); // evening dust haze: warm pink-orange near the horizon
  if (NIGHT) FOGC.set(0x1a2844);
  scene.fog.color.copy(FOGC); sky.material.uniforms.hor.value.copy(FOGC);
  const geoP = loadGeo(), realP = loadReal();
  const res = await fetch(LV.file);
  const total = +res.headers.get('content-length') || 0;
  const reader = res.body.getReader(); const chunks = []; let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); got += value.length; bar.style.width = (total ? got / total * 100 : Math.min(95, got / 1600)) + '%'; $('lt').textContent = `جاري تحميل ${LV.load}… ${(got / 1024) | 0} ك.ب`; }
  const data = JSON.parse(new TextDecoder().decode(await new Blob(chunks).arrayBuffer()));
  await Promise.race([Promise.all([shasReady, hiluxReady, suvReady, zuReady, techReady, cabReady, propsReady, HOUSE.ready, rifReady, mercReady, peopleReady, carsReady]), new Promise(r => { $('lt').textContent = 'جاري تحميل السيارات والأشخاص…'; setTimeout(r, 90000); })]); // never start with the simple stand-in shapes just because the connection is slow
  if (LV.osm) try { __set_OSM(await (await fetch(LV.osm)).json()); } catch (e) { __set_OSM(null); }
  if (LV.osmOff && OSM) { const [a, b] = LV.osmOff, mv = q => { q[0] += a; q[1] += b; }; for (const r of OSM.roads) r.p.forEach(mv); for (const h of OSM.blds) h.forEach(mv); } // the town centre moved towards the sea; the buildings stay where they really are
  if (LV.shore) try { setShore(await (await fetch(LV.shore)).json()); } catch (e) { setShore(null); }
  await geoP; await realP; setTerrainData(data);
  prepareTerrain(data);
  if (real()?.roads?.length) { const rs = real().roads.map(r => ({ ...r, p: r.p.map(([x, z]) => [x - village.x, z - village.z]) })); if (OSM) { if (!OSM.roads?.length) OSM.roads = rs; } else __set_OSM({ roads: rs, blds: [] }); }
  layAir(village.y); buildTerrain();
  __set_checkpoint(buildVillage());
  placeCover();
  buildGeo();
  buildNature(); buildNight();
  { const u = Math.hypot(village.x - roadA.x, village.z - roadA.y) || 1, dx = (village.x - roadA.x) / u, dz = (village.z - roadA.y) / u; // the squad's flag where the battle starts, ahead and to the left
    flagPole(roadA.x + dx * 15 + dz * 8, roadA.y + dz * 15 - dx * 8, 7, 3); }
  buildMinimap();
  spawnLevel();
  buildMenu();
  $('load').classList.add('hide');
  $('menu').classList.remove('hide');
  state = 'menu';
  window.__bootReady?.();
  window.__game = { scene, renderer, sup, posts, input, WEAPONS, boss: () => boss, drones, spawnDrone, callDrone, blowDrone, aircraft, makeJet, makeHeli, launchers, missiles, launchMissile, callMissile, street, LV, village, roadA, roadB, castle, player, npcs, trucks, trees, houses, hAt, fire: () => { player.fireCd = 0; playerFire(); }, endGame, state: () => state, start: startGame, callAir, enterVehicle, nearestTruck, setWeapon, cam: camera, throwGrenade, useMed, collapseHouse, projectiles, pickups, speak, sites, seaY: () => seaY, explode, startFlee, hurtPlayer, PF, SET };
}
// keep the chosen loadout across page updates
window.claude?.hot?.snapshot?.(() => ({ loadout }));
const restore = d => { if (Array.isArray(d?.loadout) && d.loadout.every(k => WEAPONS[k])) __set_loadout(d.loadout); };
if (window.claude?.hot?.ready) window.claude.hot.ready(restore); else restore(window.claude?.hot?.data ?? {});
requestAnimationFrame(frame);
boot().catch(e => { $('lt').textContent = 'تعذّر التحميل: ' + e.message; console.error(e); });
$('sideBtn').addEventListener('click', () => { __set_SIDE(true); resize(); });
$('sideBtn').addEventListener('touchend', e => { e.preventDefault(); __set_SIDE(true); resize(); }, { passive: false });


// ---- mobile-friendly drawing: people and vehicles too far to make out are skipped (the scope's zoom pushes the limit out),
// and only those close by draw shadows ----
const _ce = new THREE.Vector3(), _cq = new THREE.Quaternion(), _cq2 = new THREE.Quaternion(), _ceu = new THREE.Euler();
function cullDyn() {
  // phones (and the lite setting) switch to the simple vehicles, drop wheels and guns, and stop drawing distant people sooner
  const lite = SET.lite || (SET.gfx === 'auto' && SET.aq > 1), mob = isTouch || lite, cp = camera.position, z = 70 / camera.fov * (lite ? .72 : 1), sh = isTouch ? 35 : 55;
  updateContact(trucks, cp); updateFeet(npcs, cp);
  const set = (o, root, far, shR) => {
    if (!o._cm) { o._cm = []; root.traverse(m => { if (m.isMesh || m.isSprite) o._cm.push(m); }); o._cs = o._cm.map(m => m.castShadow); }
    const d = root.position.distanceTo(cp), st = d > far ? 2 : d > shR ? 1 : 0;
    if (st === o._st) return; o._st = st;
    o._cm.forEach((m, i) => { m.layers.mask = st === 2 ? 2 : 1; m.castShadow = st === 0 && o._cs[i]; });
  };
  // small parts of far-off people and vehicles are only a few pixels: drop their draw calls
  for (const n of npcs) if (n.g) { set(n, n.g, (mob ? 165 : 230) * z, sh); if (n.gun) { const f = n.g.position.distanceTo(cp) > (mob ? 45 : 70) * z || !!n.truck; if (f !== n._gf) { n._gf = f; n.gun.visible = !f; } } }
  for (const t of trucks) if (t.g) { set(t, t.g, 380 * z, mob ? 22 : sh + 10);
    { const f = t.g.position.distanceTo(cp) > (mob ? 50 : 90) * z && later.player.vehicle !== t; if (f !== t._df) { t._df = f; for (const w of t.wheels || []) w.visible = !f; if (t.gun) t.gun.visible = !f; } }
    if (t.hi && t.low) { const near = t.g.position.distanceTo(cp) < (mob ? 45 : 120) * z || later.player.vehicle === t; if (near !== t._near) { t._near = near; t.hi.visible = near; t.low.visible = !near; } } }
}

export { updatePlayer, state, checkWin, endGame, startGame, pauseGame, toMenu, buildMenu, resize, last, mmT, menuT, frame, boot, restore };
// names that earlier modules use at run time (reached through `later`, so every module still runs in the original order)
Object.defineProperties(later, {
  checkWin: { get: () => checkWin, enumerable: true },
  endGame: { get: () => endGame, enumerable: true },
  startGame: { get: () => startGame, enumerable: true },
  pauseGame: { get: () => pauseGame, enumerable: true },
  state: { get: () => state, enumerable: true },
});
