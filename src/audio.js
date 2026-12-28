// src/audio.js — part of game.js, split into modules (same order, same behaviour)
import * as THREE from 'three';
import { $, LV, clamp, rnd, later } from './core.js';
// ================= AUDIO =================
let AC, master, noise;
function audioInit() {
  try {
    // iPhone: let game sound play even when the ring/silent switch is on silent
    if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback';
    if (!AC) {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain(); master.gain.value = .55; master.connect(AC.destination);
      noise = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    AC.resume();
  } catch (e) {}
}
// recorded gunfire: real shots, a passing-bullet whizz and a distant battle bed (synth is the fallback)
const SND = { shot: ['voice/shot1.mp3', 'voice/shot2.mp3', 'voice/shot3.mp3', 'voice/shot4.mp3'], whiz: ['voice/whiz1.mp3'], amb: ['voice/battle_amb.mp3'] }, sndBuf = {};
function loadSnd() {
  if (!AC) return;
  for (const k in SND) for (const u of SND[k]) if (!(u in sndBuf)) { sndBuf[u] = null; fetch(u).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => AC.decodeAudioData(b, ok, no))).then(d => { sndBuf[u] = d; }).catch(() => { delete sndBuf[u]; }); }
}
function playSample(kind, vol, rate = 1, lp = 20000) {
  const ready = SND[kind].filter(u => sndBuf[u]); if (!ready.length) return false;
  const src = AC.createBufferSource(); src.buffer = sndBuf[ready[Math.random() * ready.length | 0]]; src.playbackRate.value = rate;
  const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; const g = AC.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master); src.start(); return src;
}
let ambSrc = null;
function battleAmb(on) {
  if (!on) { try { ambSrc?.src.stop(); } catch (e) {} ambSrc = null; return; }
  if (ambSrc || !AC || !sndBuf['voice/battle_amb.mp3']) return;
  const src = AC.createBufferSource(), g = AC.createGain(); src.buffer = sndBuf['voice/battle_amb.mp3']; src.loop = true; g.gain.value = .22;
  src.connect(g); g.connect(master); src.start(); ambSrc = { src, g };
}
function whiz() { if (AC && AC.state === 'running') playSample('whiz', rnd(.5, .8), rnd(.85, 1.2)); }
function sfx(type, dist = 0, k = 1, p) {
  if (!AC || AC.state !== 'running') return;
  const t = AC.currentTime, vol = clamp(k / (1 + dist / 22), 0, 1.5);
  if (vol < .02) return;
  // real recorded shot: pitch follows the weapon (heavier gun = deeper), distance muffles it
  if (type === 'gun' && playSample('shot', vol * p[2] * 1.25, clamp(p[0] / 1300, .55, 1.45) * rnd(.94, 1.06), 16000 / (1 + dist / 25))) return;
  const src = AC.createBufferSource(); src.buffer = noise; src.playbackRate.value = rnd(.9, 1.1);
  const f = AC.createBiquadFilter(), g = AC.createGain();
  src.connect(f); f.connect(g); g.connect(master);
  let dur;
  if (type === 'gun') { f.type = 'lowpass'; f.frequency.value = p[0] / (1 + dist / 80); dur = p[1] * (1 + dist / 120); g.gain.setValueAtTime(vol * p[2], t); }
  else if (type === 'boom') { f.type = 'lowpass'; f.frequency.value = 380; dur = 1.6; g.gain.setValueAtTime(vol * 1.6, t); }
  else if (type === 'click') { f.type = 'highpass'; f.frequency.value = 3000; dur = .05; g.gain.setValueAtTime(vol * .4, t); }
  else if (type === 'hit') { f.type = 'bandpass'; f.frequency.value = 2500; dur = .06; g.gain.setValueAtTime(vol * .7, t); }
  else if (type === 'rumble') { f.type = 'lowpass'; f.frequency.value = 220; dur = 3.2; g.gain.setValueAtTime(vol * 1.8, t); }
  else if (type === 'jet') { f.type = 'bandpass'; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(1500, t + 2.5); dur = 3.5; g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(vol * 1.4, t + 1.6); }
  g.gain.exponentialRampToValueAtTime(.001, t + dur);
  src.start(t, rnd(0, 1)); src.stop(t + dur + .05);
  if (type === 'gun' || type === 'boom' || type === 'rumble') {
    const o = AC.createOscillator(), og = AC.createGain();
    o.frequency.setValueAtTime(type === 'boom' ? 90 : 160, t); o.frequency.exponentialRampToValueAtTime(30, t + (type === 'boom' ? .8 : .12));
    og.gain.setValueAtTime(vol * (type === 'boom' ? 1.4 : .6), t); og.gain.exponentialRampToValueAtTime(.001, t + (type === 'boom' ? .9 : .14));
    o.connect(og); og.connect(master); o.start(t); o.stop(t + 1);
  }
}
// a short human cry: a voiced sawtooth through vowel formants, pitch falling
function cry(dist, k, death, ally) {
  if (!AC || AC.state !== 'running') return;
  const t = AC.currentTime, vol = clamp(k / (1 + dist / 16), 0, 1); if (vol < .03) return;
  const f0 = rnd(140, 215) * (ally ? .9 : 1), dur = death ? rnd(.7, 1.05) : rnd(.28, .48);
  const o = AC.createOscillator(); o.type = 'sawtooth';
  o.frequency.setValueAtTime(f0 * 1.3, t); o.frequency.linearRampToValueAtTime(f0 * 1.5, t + dur * .2); o.frequency.exponentialRampToValueAtTime(f0 * .62, t + dur);
  const lfo = AC.createOscillator(), lg = AC.createGain(); lfo.frequency.value = rnd(5, 9); lg.gain.value = f0 * .05; lfo.connect(lg); lg.connect(o.frequency);
  const g = AC.createGain(); g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(vol * .55, t + .03); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  const vowel = Math.random() < .5 ? [[rnd(700, 820), 7, 1], [rnd(1150, 1300), 9, .55], [2600, 12, .2]] : [[rnd(380, 450), 7, 1], [rnd(850, 950), 9, .5], [2500, 12, .2]];
  for (const [ff, q, gg] of vowel) { const b = AC.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = ff; b.Q.value = q; const bg = AC.createGain(); bg.gain.value = gg * 3.2; o.connect(b); b.connect(bg); bg.connect(g); }
  const src = AC.createBufferSource(); src.buffer = noise; const nf = AC.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 1600; const ng = AC.createGain(); ng.gain.value = .22; src.connect(nf); nf.connect(ng); ng.connect(g);
  g.connect(master); o.start(t); lfo.start(t); src.start(t, rnd(0, 1)); o.stop(t + dur + .05); lfo.stop(t + dur + .05); src.stop(t + dur + .05);
}
// ---- voice lines in Yemeni dialect (the device's Arabic voice) with subtitles ----
const LINES = {
  attack: ['فوقهم يا رجال، ولا يبقى واحد يا حمران العيون!', 'فوقهم فوقهم يا رجال!', 'فوقهم! فوقهم! لا تخلّوهم!'],
  flee: ['شردوا! شردوا يا رجال!', 'شردووو شردووو! الحقوهم!', 'شوفوهم شردوا! لا تخلّوهم!'],
  nade: ['قنبلة!', 'انتبهوا، قنبلة!'],
  yes: ['أبشر يا قائد!', 'حاضرين!', 'على أمرك!'],
  ready: ['أبشر يا شيخ!', 'اشتد يا شيخ!', 'أبشر! اشتد يا شيخ!', 'أبشر أبشر!'],
  down: ['أنا مصاب! إسعاف!', 'أصابوني يا قائد!'],
  heal: ['الحمد لله، تعافيت'],
};
let arVoice = null, voiceT = 0, subT = 0;
function pickVoice() { try { const vs = speechSynthesis.getVoices(); arVoice = vs.find(v => /^ar[-_](YE|SA)/i.test(v.lang)) || vs.find(v => /^ar/i.test(v.lang)) || null; } catch (e) {} }
try { speechSynthesis.onvoiceschanged = pickVoice; pickVoice(); } catch (e) {}
// the commander's own recorded voice (Yemeni dialect) for the attack and flee calls
const CLIPS = {
  attack: [['voice/attack3.mp3', 'فوقهم يا رجال! فوقهم! ولا يبقى واحد يا حمران العيون!'], ['voice/attack3.mp3', 'فوقهم يا رجال! فوقهم! ولا يبقى واحد يا حمران العيون!'], ['voice/attack1.mp3', 'فوقهم يا رجال! فوقهم! ولا يبقى منهم واحد!'], ['voice/attack2.mp3', 'فوقهم يا رجال! فوقهم!']],
  sq0: [['voice/sq_sayel.mp3', 'أبشر يا شيخ واشتد!']],
  sq1: [['voice/sq_theeb.mp3', 'أبشر أبشر!']],
  sq2: [['voice/sq_nimr.mp3', 'فوقهم كلهم! أبشر أبشر!']],
  flee: [['voice/flee1.mp3', 'شردوا! شردوا!'], ['voice/flee2.mp3', 'شردوا! لاذوا بالفرار!'], ['voice/flee3.mp3', 'شردوا! تركوا معداتهم خلفهم!'], ['voice/flee4.mp3', 'وها هم يفرون من رجال الرجال!']],
};
const clipBuf = {};
let voiceSrc = null;
function loadClips() {
  if (!AC) return;
  for (const k in CLIPS) for (const [u] of CLIPS[k]) if (!(u in clipBuf)) {
    clipBuf[u] = null;
    fetch(u).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => AC.decodeAudioData(b, ok, no))).then(d => { clipBuf[u] = d; }).catch(() => { delete clipBuf[u]; });
  }
}
// a war poem (zamil) that rallies the men before the fighting; it drops into the background once shooting starts
let zamil = null; const zamilBuf = {};
function startZamil() {
  stopZamil();
  if (!LV.zamil || !AC) return;
  const go = buf => {
    if (later.state !== 'play' && later.state !== 'menu') return;
    const src = AC.createBufferSource(), g = AC.createGain(); src.buffer = buf; g.gain.value = 1.15;
    src.connect(g); g.connect(master); src.start(); zamil = { src, g, ducked: false };
    later.feed('🎙️ ' + (LV.zamilName || 'زامل'));
  };
  if (zamilBuf[LV.zamil]) go(zamilBuf[LV.zamil]);
  else { const u = LV.zamil; fetch(u).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => AC.decodeAudioData(b, ok, no))).then(d => { zamilBuf[u] = d; if (LV.zamil === u) go(d); }).catch(() => {}); }
}
function duckZamil() { if (!zamil || zamil.ducked) return; zamil.ducked = true; const t = AC.currentTime; zamil.g.gain.cancelScheduledValues(t); zamil.g.gain.setValueAtTime(zamil.g.gain.value, t); zamil.g.gain.linearRampToValueAtTime(.28, t + 2.5); }
function stopZamil() { if (!zamil) return; try { zamil.src.stop(); } catch (e) {} zamil = null; }
function playClip(kind) {
  const ready = (CLIPS[kind] || []).filter(([u]) => clipBuf[u]);
  if (!ready.length || !AC || AC.state !== 'running') return null;
  const [u, text] = ready[Math.random() * ready.length | 0];
  try { voiceSrc?.stop(); } catch (e) {}
  try { window.speechSynthesis?.cancel(); } catch (e) {}
  const src = AC.createBufferSource(), g = AC.createGain(); src.buffer = clipBuf[u]; g.gain.value = 1.7;
  src.connect(g); g.connect(master); src.start(); voiceSrc = src;
  return text;
}
function speak(kind, who = 'أنت', pitch = 1) {
  if (who === 'أنت') { const t = playClip(kind); if (t) { $('vsub').textContent = who + ': ' + t; subT = 3.2; return; } }
  const L = LINES[kind], text = L[Math.random() * L.length | 0];
  $('vsub').textContent = who + ': ' + text; subT = 2.6;
  try {
    if (!window.speechSynthesis) return;
    if (!arVoice) pickVoice();
    const u = new SpeechSynthesisUtterance(text.replace(/و{3,}/g, 'وو')); u.lang = arVoice ? arVoice.lang : 'ar-SA'; if (arVoice) u.voice = arVoice;
    u.rate = kind === 'attack' || kind === 'flee' || kind === 'nade' ? 1.15 : 1; u.pitch = pitch; u.volume = 1;
    if (kind === 'attack' || kind === 'flee') speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch (e) {}
}
// after 'فوقهم يا رجال' the squad answers in turn: أبشر / اشتد يا شيخ
function squadReady() {
  // each squad member answers with his own recorded voice; the device voice only if a recording is missing
  const a = later.npcs.filter(n => n.team === 'ally' && n.alive && !n.downed).sort(() => Math.random() - .5);
  const L = LINES.ready.slice().sort(() => Math.random() - .5);
  a.forEach((n, i) => setTimeout(() => {
    const k = 'sq' + n.slot, ready = (CLIPS[k] || []).filter(([u]) => clipBuf[u]);
    if (ready.length && AC && AC.state === 'running') {
      const [u, text] = ready[0]; const src = AC.createBufferSource(), g = AC.createGain(); src.buffer = clipBuf[u]; g.gain.value = 1.5;
      src.connect(g); g.connect(master); src.start(); $('vsub').textContent = n.name + ': ' + text; subT = 2.6; return;
    }
    $('vsub').textContent = n.name + ': ' + L[i % L.length]; subT = 2.4;
    try { if (!window.speechSynthesis) return; if (!arVoice) pickVoice(); const u = new SpeechSynthesisUtterance(L[i % L.length]); u.lang = arVoice ? arVoice.lang : 'ar-SA'; if (arVoice) u.voice = arVoice; u.rate = 1.15; u.pitch = [1.25, .8, 1.05][i % 3]; u.volume = 1; speechSynthesis.speak(u); } catch (e) {}
  }, 1500 + i * 1700));
}
function allyReply(kind = 'yes') { const a = later.npcs.filter(n => n.team === 'ally' && n.alive && !n.downed); if (a.length) setTimeout(() => speak(kind, a[Math.random() * a.length | 0].name, 1.25), 1300); }
let rotorNode = null;
function rotor(on) {
  if (!AC) return;
  if (on && !rotorNode) {
    const src = AC.createBufferSource(); src.buffer = noise; src.loop = true;
    const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260;
    const g = AC.createGain(); g.gain.value = 0;
    const lfo = AC.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 13;
    const lg = AC.createGain(); lg.gain.value = .25;
    lfo.connect(lg); lg.connect(g.gain);
    src.connect(f); f.connect(g); g.connect(master); src.start(); lfo.start();
    rotorNode = { src, lfo, g, base: .25 };
  } else if (!on && rotorNode) { rotorNode.src.stop(); rotorNode.lfo.stop(); rotorNode = null; }
}

export function __set_subT(v) { return (subT = v); }

export { AC, master, noise, audioInit, SND, sndBuf, loadSnd, playSample, ambSrc, battleAmb, whiz, sfx, cry, LINES, arVoice, voiceT, subT, pickVoice, CLIPS, clipBuf, voiceSrc, loadClips, zamil, zamilBuf, startZamil, duckZamil, stopZamil, playClip, speak, squadReady, allyReply, rotorNode, rotor };
// names that earlier modules use at run time (reached through `later`, so every module still runs in the original order)
Object.defineProperties(later, {
  sfx: { get: () => sfx, enumerable: true },
});
