// src/net/net.js — online play over WebRTC (PeerJS), browser to browser with no game server.
// One player hosts a room (a short code and an invite link); the others connect to the host, who relays.
//  * PvP: two teams of players on any map, no AI; respawn after a few seconds; first team to KILLS_TO_WIN wins
//  * Co-op: the players against the AI enemies; the host runs the enemies and streams them to everyone
// Each player is authoritative over their own body and their own shots: the shooter decides a hit and tells the victim.
import * as THREE from 'three';
import { $, LV, PI, rnd, lerp, clamp, camera, later } from '../core.js';
import { hAt, startPos, roadB, solids, seaY } from '../levels/terrain.js';
import { npcs, spawnNpc } from '../characters.js';
import { tracer, explode, puff } from '../fx.js';
import { sfx } from '../audio.js';
import { player, curW } from '../weapons/player.js';
import { feed, say } from '../ui/hud.js';
import { profile } from '../ui/lobby.js';
import { __set_enemyTotal } from '../levels/spawn.js';

const KILLS_TO_WIN = 25, RESPAWN = 5, PREFIX = 'mqbr-ghz-';
const TEAMS = { A: { name: 'الصقور', col: '#5fd068' }, B: { name: 'النمور', col: '#e0574a' } };
const NET = {
  on: false, started: false, host: false, mode: 'pvp', code: '', me: '', peer: null, conns: new Map(), hostConn: null,
  roster: {}, puppets: new Map(), enemies: [], byNet: new Map(), rx: false, rxBy: null, lastBy: null, lastHead: false,
  seen: {}, sendT: 0, esT: 0, efT: 0, sweepT: 0, ending: false, deadT: 0, score: { A: 0, B: 0 },
};
const myTeam = () => NET.roster[NET.me]?.team || 'A';
const nameOf = id => id === 'AI' ? 'الغزاة' : NET.roster[id]?.name || 'لاعب';
const r1 = v => Math.round(v * 10) / 10;

// ---------- PeerJS loading and the connection ----------
let peerLib = null;
function loadPeer() {
  if (peerLib) return peerLib;
  return (peerLib = new Promise((ok, no) => { if (window.Peer) return ok(window.Peer); const s = document.createElement('script'); s.src = './lib/peerjs.min.js'; s.onload = () => ok(window.Peer); s.onerror = () => no(new Error('peerjs')); document.head.appendChild(s); }));
}
function peerOpts() { // ?peer=host:port uses a self-hosted PeerJS signalling server (used for testing); default is the free PeerJS cloud
  const q = new URLSearchParams(location.search).get('peer'); if (!q) return { debug: 0 };
  const [host, port] = q.split(':'); return { host, port: +port || 9000, path: '/', secure: false, debug: 0 };
}
const status = t => { const e = $('mpStat'); if (e) e.textContent = t; };
function newCode() { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 5; i++) s += A[(Math.random() * A.length) | 0]; return s; }
async function createRoom(mode) {
  await leave(true);
  status('جاري إنشاء الغرفة…');
  const Peer = await loadPeer().catch(() => null); if (!Peer) return status('تعذّر تحميل مكتبة الاتصال، تأكد من الإنترنت');
  const code = newCode(), peer = new Peer(PREFIX + code, peerOpts());
  NET.peer = peer; NET.host = true; NET.mode = mode; NET.code = code;
  peer.on('open', id => {
    NET.on = true; NET.me = id;
    NET.roster = { [id]: { name: profile.name || 'المضيف', team: 'A', k: 0, d: 0, host: true } };
    status('الغرفة جاهزة: أرسل الرمز أو رابط الدعوة لأصدقائك'); drawRoom();
  });
  peer.on('connection', c => {
    c.on('open', () => NET.conns.set(c.peer, c));
    c.on('data', m => fromClient(c, m));
    c.on('close', () => dropClient(c.peer));
    c.on('error', () => dropClient(c.peer));
  });
  peer.on('error', e => status(e.type === 'unavailable-id' ? 'الرمز مستخدم، جرّب مرة أخرى' : 'خطأ في الاتصال: ' + (e.type || e.message)));
}
async function joinRoom(code) {
  code = (code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length < 4) return status('اكتب رمز الغرفة');
  await leave(true);
  status('جاري الاتصال بالغرفة ' + code + '…');
  const Peer = await loadPeer().catch(() => null); if (!Peer) return status('تعذّر تحميل مكتبة الاتصال، تأكد من الإنترنت');
  const peer = new Peer(undefined, peerOpts()); NET.peer = peer; NET.host = false; NET.code = code;
  peer.on('open', id => {
    NET.me = id;
    const c = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' }); NET.hostConn = c;
    const to = setTimeout(() => { if (!NET.on) status('لم يتم العثور على الغرفة ' + code + '، تأكد من الرمز'); }, 12000);
    c.on('open', () => { clearTimeout(to); c.send({ t: 'hi', name: profile.name || 'لاعب', lv: LV.id }); });
    c.on('data', m => fromHost(m));
    c.on('close', () => { status('انقطع الاتصال بالمضيف'); const was = NET.started; reset(); drawRoom(); if (was) say('انقطع الاتصال بالمضيف'); });
  });
  peer.on('error', e => status(e.type === 'peer-unavailable' ? 'الغرفة ' + code + ' غير موجودة أو أُغلقت' : 'خطأ في الاتصال: ' + (e.type || e.message)));
}
function reset() {
  NET.on = NET.started = NET.host = false; NET.conns.clear(); NET.hostConn = null; NET.roster = {}; NET.code = '';
  for (const n of NET.puppets.values()) { n.alive = false; n.g.visible = false; } NET.puppets.clear();
  NET.enemies = []; NET.byNet.clear();
}
async function leave(quiet) {
  if (NET.peer) { try { if (!NET.host) NET.hostConn?.send({ t: 'bye' }); NET.peer.destroy(); } catch (e) {} }
  NET.peer = null; reset(); if (!quiet) { status('غادرت الغرفة'); drawRoom(); }
}
// ---------- messages ----------
function send(m) { // to everyone else
  if (NET.host) { for (const c of NET.conns.values()) if (c.open) c.send(m); }
  else if (NET.hostConn?.open) NET.hostConn.send(m);
}
function sendTo(id, m) {
  if (id === NET.me) return handle(m, m.id);
  if (NET.host) { const c = NET.conns.get(id); if (c?.open) c.send(m); }
  else if (NET.hostConn?.open) NET.hostConn.send({ ...m, relayTo: id });
}
function fromClient(c, m) {
  const id = c.peer; NET.seen[id] = performance.now();
  if (m.t === 'hi') {
    const nA = Object.values(NET.roster).filter(p => p.team === 'A').length, nB = Object.values(NET.roster).length - nA;
    NET.roster[id] = { name: String(m.name || 'لاعب').slice(0, 18), team: NET.mode === 'coop' ? 'A' : nA > nB ? 'B' : 'A', k: 0, d: 0 };
    c.send({ t: 'welcome', you: id, host: NET.me, lv: LV.id, mode: NET.mode, roster: NET.roster, started: NET.started });
    send({ t: 'roster', roster: NET.roster, mode: NET.mode }); drawRoom();
    feed('🔗 انضم ' + NET.roster[id].name);
    if (NET.started) { c.send({ t: 'start', mode: NET.mode, roster: NET.roster }); if (NET.mode === 'coop') c.send(enemyRoster()); }
    return;
  }
  if (m.t === 'bye') return dropClient(id);
  if (m.t === 'team' && NET.mode === 'pvp' && !NET.started) { const p = NET.roster[id]; if (p) p.team = p.team === 'A' ? 'B' : 'A'; send({ t: 'roster', roster: NET.roster, mode: NET.mode }); drawRoom(); return; }
  if (m.relayTo) { const to = m.relayTo; delete m.relayTo; m.id = id; return sendTo(to, m); }
  m.id = id;
  if (['s', 'f', 'x'].includes(m.t)) for (const [pid, cc] of NET.conns) if (pid !== id && cc.open) cc.send(m); // fan out
  handle(m, id);
}
function fromHost(m) {
  if (m.t === 'welcome') {
    if (m.lv !== LV.id) { // the host is on another map: load it, then join again by itself
      try { sessionStorage.setItem('mp_join', NET.code); localStorage.setItem('yemen_lvl', m.lv); } catch (e) {}
      status('جاري تحميل خريطة الغرفة…'); location.hash = m.lv; location.reload(); return;
    }
    NET.on = true; NET.me = m.you; NET.hostId = m.host; NET.mode = m.mode; NET.roster = m.roster;
    status('متصل بالغرفة ' + NET.code + ' — بانتظار المضيف ليبدأ'); drawRoom(); return;
  }
  handle(m, m.id || NET.hostId);
}
function dropClient(id) {
  if (!NET.roster[id]) return;
  feed('⛔ غادر ' + NET.roster[id].name); delete NET.roster[id]; NET.conns.delete(id);
  const n = NET.puppets.get(id); if (n) { n.alive = false; n.g.visible = false; NET.puppets.delete(id); }
  send({ t: 'roster', roster: NET.roster, mode: NET.mode, gone: id }); drawRoom();
}
function handle(m, from) {
  switch (m.t) {
    case 'roster': NET.roster = m.roster; NET.mode = m.mode; if (m.gone) { const n = NET.puppets.get(m.gone); if (n) { n.alive = false; n.g.visible = false; NET.puppets.delete(m.gone); } } drawRoom(); break;
    case 'start': NET.mode = m.mode; NET.roster = m.roster; NET.started = true; NET.ending = false; $('lbModal')?.classList.add('hide'); later.startGame(); break;
    case 's': puppetState(from, m); break;
    case 'f': { const n = NET.puppets.get(from); const a = n ? n.muzzle.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(...m.a); const b = new THREE.Vector3(...m.b);
      tracer(a, b, .03); sfx('gun', camera.position.distanceTo(a), .7, m.s || [1200, .1, .8]); break; }
    case 'x': remoteBoom(from, m); break;
    case 'hit': if (!player.alive || !NET.started) break;
      NET.lastBy = m.by || from; NET.lastHead = !!m.head; later.hurtPlayer(m.dmg, new THREE.Vector3(...m.from)); break;
    case 'died': if (NET.host) scoreDeath(from, m.by, m.head); break;
    case 'kf': NET.roster = m.roster; NET.score = m.score || NET.score; feed(`${m.k} ${m.head ? '🎯' : '⟶'} ${m.v}`); break;
    case 'eh': if (NET.host) { const n = NET.enemies[m.i]; if (n && n.alive) { n.lastBy = from; later.hurtNpc(n, m.dmg, false, m.head, NET.puppets.get(from)?.pos || n.pos); } } break;
    case 'er': spawnEnemyPuppets(m.e); break;
    case 'es': enemyStates(m.e); break;
    case 'ef': { const a = new THREE.Vector3(...m.a), b = new THREE.Vector3(...m.b); tracer(a, b, .03, 0xffd27a); sfx('gun', camera.position.distanceTo(a), .5, m.h ? [600, .2, 1.4] : [1200, .1, .8]); break; }
    case 'end': NET.ending = true; later.endGame(NET.mode === 'coop' ? m.win : m.win === myTeam(), m.why); break;
  }
}
// ---------- other players' bodies ----------
function puppetFor(id) {
  let n = NET.puppets.get(id); if (n) return n;
  const r = NET.roster[id]; if (!r) return null;
  const mate = NET.mode === 'coop' || r.team === myTeam();
  n = spawnNpc(mate ? 'ally' : 'enemy', mate ? 'ally' : 'merc', player.pos.x, player.pos.z);
  n.puppet = true; n.remote = id; n.name = r.name; n.hp = n.mhp = 1e9; n.ns = null; n.named = true;
  // a name tag over the head, in the team's colour
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const g = cv.getContext('2d');
  g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(r.name, 128, 44); g.fillStyle = mate ? TEAMS.A.col : TEAMS.B.col; g.fillText(r.name, 128, 44);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), depthTest: false, transparent: true })); sp.scale.set(1.6, .4, 1); sp.position.y = 2.25; n.g.add(sp);
  NET.puppets.set(id, n); return n;
}
function puppetState(id, m) {
  const n = puppetFor(id); if (!n) return;
  const first = !n.ns; n.ns = m;
  if (first) n.pos.set(m.p[0], m.p[1], m.p[2]);
  if (m.a && !n.alive) { n.alive = true; n.downed = false; n.deadT = 0; n.g.visible = true; n.pos.set(m.p[0], m.p[1], m.p[2]); }
  if (!m.a && n.alive) { n.alive = false; n.deadT = 0; }
}
function puppet(n, dt) { // runs instead of the AI for a body that belongs to someone else
  const s = n.ns; if (!s) { n.g.visible = false; return; }
  n.g.visible = true;
  const k = Math.min(1, dt * 12), ox = n.pos.x, oz = n.pos.z;
  n.pos.x = lerp(n.pos.x, s.p[0], k); n.pos.y = lerp(n.pos.y, s.p[1], k); n.pos.z = lerp(n.pos.z, s.p[2], k);
  if (n.pos.distanceToSquared(new THREE.Vector3(...s.p)) > 400) n.pos.set(...s.p); // respawned: snap
  const sp = Math.hypot(n.pos.x - ox, n.pos.z - oz) / Math.max(dt, 1e-3);
  const dy = Math.atan2(Math.sin(s.y - n.yaw), Math.cos(s.y - n.yaw)); n.yaw += dy * k;
  n.walk = clamp(sp / 4, 0, 1.6); n.phase = (n.phase || 0) + dt * n.walk * 2.2 * (sp > .3 ? 1 : 0);
  const sw = sp > .3 ? Math.sin(n.phase) * .6 : 0; n.legs[0].rotation.x = sw; n.legs[1].rotation.x = -sw; if (n.rig) n.rig.apply();
  n.crouch = s.st === 1; n.prone = s.st === 2;
  n.g.position.copy(n.pos);
  if (n.prone) { n.g.rotation.set(-PI / 2 * .92, n.yaw, 0); n.g.position.y += .18; }
  else { n.g.rotation.set(0, n.yaw, 0); if (n.crouch) n.g.position.y -= .45; }
  n.g.visible = !s.v; // inside a vehicle: hidden
}
// ---------- co-op: the host's enemies, streamed to everyone ----------
function enemyRoster() {
  NET.enemies = npcs.filter(n => n.team === 'enemy' && n.alive && !n.puppet);
  NET.enemies.forEach((n, i) => { n.netId = i; n.netAlive = true; });
  return { t: 'er', e: NET.enemies.map(n => [n.netId, n.kind, r1(n.pos.x), r1(n.pos.y), r1(n.pos.z), n.name]) };
}
function spawnEnemyPuppets(list) {
  for (const n of npcs) if (n.team === 'enemy' && !n.remote && !n.netEnemy) { n.alive = false; n.g.visible = false; }
  NET.byNet.clear();
  for (const [i, kind, x, y, z, name] of list) {
    const n = spawnNpc('enemy', kind || 'merc', x, z, { y }); n.puppet = true; n.netEnemy = true; n.netId = i; n.name = name; n.named = true; n.hp = n.mhp = 1e9;
    n.ns = { p: [x, y, z], y: 0, st: 0 }; NET.byNet.set(i, n);
  }
  __set_enemyTotal(list.length);
}
function enemyStates(list) {
  for (const [i, x, y, z, yw, f] of list) {
    const n = NET.byNet.get(i); if (!n) continue;
    n.ns = { p: [x, y, z], y: yw, st: f & 2 ? 1 : 0 };
    const alive = !!(f & 1);
    if (!alive && n.alive) { n.alive = false; n.deadT = 0; }
  }
}
// ---------- hooks called from the game ----------
// a hit on someone: on a body that belongs to another player, it is sent to them instead of applied here
function hurt(n, dmg, byPlayer, head, from) {
  if (n.remote) {
    if (NET.rx || (byPlayer && n.team === 'ally')) return true; // no friendly fire between players
    if (byPlayer) sendTo(n.remote, { t: 'hit', dmg, head: !!head, from: [r1(player.pos.x), r1(player.pos.y + 1.3), r1(player.pos.z)], by: NET.me });
    else if (NET.host && NET.mode === 'coop') sendTo(n.remote, { t: 'hit', dmg, from: from ? [r1(from.x), r1(from.y + 1.3), r1(from.z)] : [0, 0, 0], by: 'AI' });
    return true;
  }
  if (n.netEnemy) { if (byPlayer && !NET.rx) send({ t: 'eh', i: n.netId, dmg, head: !!head }); return true; }
  if (NET.host && n.team === 'enemy') n.lastBy = NET.rx ? NET.rxBy : byPlayer ? NET.me : n.lastBy;
  return false;
}
function fire(a, b, snd) { send({ t: 'f', a: [r1(a.x), r1(a.y), r1(a.z)], b: [r1(b.x), r1(b.y), r1(b.z)], s: snd }); }
function efire(n, a, b, heavy) { // co-op host: enemy shots, for everyone's tracers
  if (!NET.host || NET.mode !== 'coop' || n.team !== 'enemy') return;
  if ((NET.efT -= 1) > 0) return; NET.efT = 1;
  send({ t: 'ef', a: [r1(a.x), r1(a.y), r1(a.z)], b: [r1(b.x), r1(b.y), r1(b.z)], h: !!heavy });
}
function boom(p, r, d, bld) { send({ t: 'x', p: [r1(p.x), r1(p.y), r1(p.z)], r, d, bl: !!bld }); }
function remoteBoom(from, m) {
  const p = new THREE.Vector3(...m.p), foe = NET.mode === 'pvp' && NET.roster[from]?.team !== myTeam();
  const host = NET.host && NET.mode === 'coop';
  NET.rx = true; NET.rxBy = from;
  const alive = player.alive; if (!foe) player.alive = false; // no friendly fire from a teammate's grenade
  try { explode(p, m.r, foe || host ? m.d : 0, false, m.bl); } finally { player.alive = alive; NET.rx = false; NET.rxBy = null; }
  if (foe) NET.lastBy = from;
}
function died() {
  player.hp = 0; player.alive = false; player.downed = false; player.ads = false;
  send({ t: 'died', by: NET.lastBy, head: NET.lastHead }); if (NET.host) scoreDeath(NET.me, NET.lastBy, NET.lastHead);
  NET.deadT = performance.now() + RESPAWN * 1000; // wall-clock, so slow devices wait the same 5 s
  $('mpDead').classList.remove('hide');
}
function scoreDeath(victim, by, head) {
  const v = NET.roster[victim]; if (v) v.d++;
  const k = by && by !== victim ? NET.roster[by] : null; if (k) { k.k++; if (NET.mode === 'pvp') NET.score[k.team]++; }
  const m = { t: 'kf', k: nameOf(by && by !== victim ? by : 'AI'), v: v?.name || '؟', head: !!head, roster: NET.roster, score: NET.score };
  send(m); handle(m);
  if (NET.mode === 'pvp') for (const t of ['A', 'B']) if (NET.score[t] >= KILLS_TO_WIN) { const e = { t: 'end', win: t, why: 'فاز فريق ' + TEAMS[t].name }; send(e); handle(e); }
}
function creditEnemy(n) { // co-op: an enemy fell; whoever hit it last gets the kill
  const k = NET.roster[n.lastBy]; if (!k) return;
  k.k++; const m = { t: 'kf', k: k.name, v: n.name, head: false, roster: NET.roster, score: NET.score }; send(m); handle(m);
}
function spawnPoint() {
  const free = (x, z) => hAt(x, z) > seaY + .5 && !solids.some(s => x > s.x0 - .6 && x < s.x1 + .6 && z > s.z0 - .6 && z < s.z1 + .6 && s.y1 > hAt(x, z) && s.y0 < hAt(x, z) + 1.8);
  const near = (cx, cz) => { for (let i = 0; i < 200; i++) { const a = rnd(0, PI * 2), r = 2 + i * .25, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (free(x, z)) return [x, z]; } return [cx, cz]; };
  const [x, z] = NET.mode === 'pvp' && myTeam() === 'B' ? near(roadB.x, roadB.y) : near(startPos.x, startPos.z);
  return new THREE.Vector3(x, hAt(x, z), z);
}
function respawn() {
  player.pos.copy(spawnPoint()); player.vel.set(0, 0, 0); player.hp = 100; player.alive = true; player.downed = false; player.stance = 0; player.crouch = false;
  for (const w of player.weapons) w.mag = w.def.mag;
  NET.lastBy = null; $('mpDead').classList.add('hide'); $('hurt').style.opacity = 0;
}
// the start of a networked round: clear what does not belong in it, put everyone on their spawn
function begin() {
  for (const n of npcs) {
    if (n.puppet) continue;
    const keep = NET.mode === 'coop' && NET.host && n.team === 'enemy' && !n.truck && !n.onCar;
    if (!keep) { n.alive = false; n.g.visible = false; n.gone = true; }
  }
  NET.score = { A: 0, B: 0 }; NET.deadT = 0; NET.sendT = 0;
  for (const p of Object.values(NET.roster)) { p.k = 0; p.d = 0; }
  player.pos.copy(spawnPoint()); player.kills = 0;
  if (NET.host && NET.mode === 'coop') send(enemyRoster());
  for (const n of NET.puppets.values()) { n.alive = false; n.g.visible = false; } NET.puppets.clear();
  $('mpDead').classList.add('hide'); $('obj').style.pointerEvents = 'auto'; // tap the objective line for the scoreboard
}
function canWin() { return NET.mode === 'coop' && NET.host; }
function ended(win) { // the host's co-op round finished on its own: tell everyone
  if (!NET.on || NET.ending) return; if (NET.host && NET.mode === 'coop') send({ t: 'end', win, why: win ? '' : 'سقط المضيف' });
}
// every frame while playing
function update(dt) {
  if (!NET.on || !NET.started) return;
  if ((NET.sendT -= dt) <= 0) { // our own body, 15 times a second
    NET.sendT = 1 / 15; const v = player.vehicle;
    const p = v ? v.pos : player.pos;
    send({ t: 's', p: [r1(p.x), r1(p.y), r1(p.z)], y: Math.round(player.yaw * 100) / 100, st: player.stance || 0, a: player.alive ? 1 : 0, v: v ? 1 : 0, w: curW()?.def.kind });
  }
  if (NET.host && NET.mode === 'coop' && (NET.esT -= dt) <= 0) { // the enemies, 8 times a second
    NET.esT = 1 / 8; NET.efT = 0;
    send({ t: 'es', e: NET.enemies.map(n => [n.netId, r1(n.pos.x), r1(n.pos.y), r1(n.pos.z), Math.round(n.yaw * 100) / 100, (n.alive ? 1 : 0) | (n.crouch ? 2 : 0)]) });
    for (const n of NET.enemies) if (n.netAlive && !n.alive) { n.netAlive = false; creditEnemy(n); }
  } else NET.efT = 0;
  if ((NET.sweepT -= dt) <= 0) { NET.sweepT = 1;
    if (NET.host) for (const id of Object.keys(NET.roster)) if (id !== NET.me && performance.now() - (NET.seen[id] || 0) > 10000) dropClient(id); // silent for 10 s: gone // anything the level spawned later (the boss car, launchers) stays out of a networked round
    for (const n of npcs) if (!n.puppet && n.alive && !n.gone && !(NET.host && NET.mode === 'coop' && NET.enemies.includes(n))) { n.alive = false; n.g.visible = false; n.gone = true; }
  }
  if (!player.alive && NET.deadT > 0) { const left = (NET.deadT - performance.now()) / 1000; $('mpDeadT').textContent = Math.max(0, Math.ceil(left)); if (left <= 0) { NET.deadT = 0; respawn(); } }
  // the HUD: score and the count of players
  if (NET.mode === 'pvp') $('obj').innerHTML = `مواجهة · <span style="color:${TEAMS.A.col}">${TEAMS.A.name} ${NET.score.A}</span> — <span style="color:${TEAMS.B.col}">${NET.score.B} ${TEAMS.B.name}</span> · أنت: ${TEAMS[myTeam()].name}`;
  else $('obj').textContent = 'تعاوني ضد ' + 'الغزاة' + ' · ' + LV.name;
  if (NET.mode === 'pvp') $('cnt').textContent = `الفوز عند ${KILLS_TO_WIN} قتيلاً · اللاعبون: ${Object.keys(NET.roster).length}`;
}
// ---------- scoreboard (Tab, or tap the objective line) ----------
function drawScore() {
  const rows = Object.entries(NET.roster).sort((a, b) => b[1].k - a[1].k);
  const tb = t => `<table><tr><th>${t ? TEAMS[t].name + ' ' + NET.score[t] : 'اللاعبون'}</th><th>قتل</th><th>موت</th></tr>${rows.filter(([, p]) => !t || p.team === t).map(([id, p]) => `<tr${id === NET.me ? ' class="me"' : ''}><td>${p.name}${p.host ? ' ★' : ''}</td><td>${p.k}</td><td>${p.d}</td></tr>`).join('')}</table>`;
  $('mpScore').innerHTML = NET.mode === 'pvp' ? tb('A') + tb('B') : tb(null);
}
function showScore(on) { if (!NET.on || !NET.started) return; if (on) drawScore(); $('mpScore').classList.toggle('hide', !on); }
// ---------- the room panel in the lobby ----------
function drawRoom() {
  const inRoom = NET.on || !!NET.peer;
  $('mpRoom')?.classList.toggle('hide', !NET.on);
  $('mpJoinRow')?.classList.toggle('hide', NET.on);
  if (!$('mpList')) return;
  $('mpCodeV').textContent = NET.code;
  $('mpModeV').textContent = NET.mode === 'pvp' ? 'مواجهة فريق ضد فريق' : 'تعاوني ضد الغزاة';
  $('mpList').innerHTML = Object.entries(NET.roster).map(([id, p]) => `<li${id === NET.me ? ' class="me"' : ''}><b style="color:${NET.mode === 'pvp' ? TEAMS[p.team].col : TEAMS.A.col}">${NET.mode === 'pvp' ? TEAMS[p.team].name : 'فريقك'}</b> ${p.name}${p.host ? ' ★ المضيف' : ''}</li>`).join('');
  $('mpStart').classList.toggle('hide', !NET.host);
  $('mpTeam').classList.toggle('hide', NET.mode !== 'pvp' || NET.host);
  $('mpWait').classList.toggle('hide', NET.host);
  void inRoom;
}
function startMatch() {
  if (!NET.host) return;
  NET.started = true; NET.ending = false;
  for (const id of Object.keys(NET.roster)) NET.seen[id] = performance.now() + 15000; // grace while everyone loads in
  const m = { t: 'start', mode: NET.mode, roster: NET.roster }; send(m);
  $('lbModal').classList.add('hide'); later.startGame();
}
function initNet() {
  let mode = 'pvp';
  const pick = m => { mode = m; $('mpPvp').classList.toggle('on', m === 'pvp'); $('mpCoop').classList.toggle('on', m === 'coop'); };
  $('mpPvp').onclick = () => pick('pvp'); $('mpCoop').onclick = () => pick('coop');
  $('mpCreate').onclick = () => createRoom(mode);
  $('mpJoin').onclick = () => joinRoom($('mpCode').value);
  $('mpLeave').onclick = () => leave();
  $('mpStart').onclick = () => startMatch();
  $('mpTeam').onclick = () => NET.hostConn?.send({ t: 'team' });
  $('mpCopy').onclick = () => {
    const u = location.origin + location.pathname + '?room=' + NET.code + (new URLSearchParams(location.search).get('peer') ? '&peer=' + new URLSearchParams(location.search).get('peer') : '') + '#' + LV.id;
    (navigator.share ? navigator.share({ title: 'مقبرة الغزاة', text: 'انضم لغرفتي: ' + NET.code, url: u }) : navigator.clipboard.writeText(u)).then(() => status('تم نسخ رابط الدعوة'), () => status(u));
  };
  $('obj').addEventListener('click', () => { if (NET.started) showScore($('mpScore').classList.contains('hide')); });
  addEventListener('keydown', e => { if (e.code === 'Tab' && NET.started) { e.preventDefault(); showScore(true); } });
  addEventListener('keyup', e => { if (e.code === 'Tab') showScore(false); });
  // opened from an invite link, or coming back after loading the room's map
  let code = new URLSearchParams(location.search).get('room'); try { code = sessionStorage.getItem('mp_join') || code; sessionStorage.removeItem('mp_join'); } catch (e) {}
  addEventListener('pagehide', () => { if (NET.peer) leave(true); }); // closing the page says goodbye at once
  if (code) { $('lbOnline')?.click(); $('mpCode').value = code; joinRoom(code); }
  drawRoom();
}

export { NET, initNet, createRoom, joinRoom, leave };
Object.defineProperties(later, {
  net: { get: () => ({ on: NET.on && NET.started, host: NET.host, mode: NET.mode, hurt, fire, efire, boom, died, puppet, begin, update, canWin, ended, get rx() { return NET.rx; }, get ending() { return NET.ending; } }), enumerable: true },
});
