// src/audio.js — part of game.js, split into modules (same order, same behaviour)
import * as THREE from 'three';
import { $, LV, clamp, rnd, later, SET } from './core.js';
// ================= AUDIO =================
let AC, master, noise;
// master volume from the settings (mute silences everything)
function setVolume() { if (master) master.gain.value = .55 / .8 * SET.vol * (SET.mute ? 0 : 1); }
function audioInit() {
  try {
    // iPhone: let game sound play even when the ring/silent switch is on silent
    if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback';
    if (!AC) {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain(); master.connect(AC.destination);
      noise = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      buildVerb();
    }
    setVolume(); AC.resume();
  } catch (e) {}
}
// ---- valley acoustics, all synthesised (no files): a convolution reverb whose impulse is a dusty decaying tail
// plus a few slap-back echoes off the mountain walls at 0.3 / 0.7 / 1.2 s ----
let verb = null;
function buildVerb() {
  const sr = AC.sampleRate, len = sr * 2.8 | 0, ir = AC.createBuffer(2, len, sr);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < len; i++) { const tt = i / sr; d[i] = (Math.random() * 2 - 1) * Math.exp(-tt * 2.6) * .35 * Math.min(1, tt * 40); }
    for (const [dt, a] of [[.31 + c * .04, .5], [.72 - c * .05, .33], [1.22 + c * .07, .2], [1.9, .1]]) { // the slaps, a little different left and right
      const s0 = dt * sr | 0; for (let i = 0; i < sr * .06 && s0 + i < len; i++) d[s0 + i] += (Math.random() * 2 - 1) * a * Math.exp(-i / (sr * .012));
    }
  }
  const cv = AC.createConvolver(); cv.buffer = ir;
  const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; // rock and distance eat the highs of the echoes
  const g = AC.createGain(); g.gain.value = .55;
  cv.connect(lp); lp.connect(g); g.connect(master); verb = cv;
}
// send a sound to the valley: farther sounds are more echo than direct
function toVerb(node, dist) { if (verb) { const s = AC.createGain(); s.gain.value = clamp(.18 + dist / 160, .18, .85); node.connect(s); s.connect(verb); } }
const SPEED_OF_SOUND = 343;
// a bullet passing close by: the supersonic crack (a sharp snap) and the whine of the round tearing past
function crack(d, heavy) {
  if (!AC || AC.state !== 'running') return;
  if (!playSample('crk', heavy ? .95 : rnd(.5, .7), (heavy ? .82 : 1) * rnd(.93, 1.07), 20000)) {
    const t = AC.currentTime, s = AC.createBufferSource(); s.buffer = noise; const hp = AC.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2200;
    const g = AC.createGain(); g.gain.setValueAtTime(heavy ? 1.1 : .8, t); g.gain.exponentialRampToValueAtTime(.001, t + .018);
    s.connect(hp); hp.connect(g); g.connect(master); toVerb(g, 40); s.start(t, rnd(0, 1.5)); s.stop(t + .03);
  }
  if (Math.random() < (heavy ? .55 : .35)) playSample('whiz', rnd(.35, .55), rnd(.85, 1.05));
  if (Math.random() < .14) playSample('ric', rnd(.25, .4), rnd(.9, 1.1), 14000, rnd(.04, .12));
}
// recorded gunfire: real shots, a passing-bullet whizz and a distant battle bed (synth is the fallback)
const SR = (n, k) => Array.from({ length: k }, (_, i) => `sounds/${n}${i + 1}.mp3`);
const SND = { shot: ['voice/shot1.mp3', 'voice/shot2.mp3', 'voice/shot3.mp3', 'voice/shot4.mp3'], whiz: ['sounds/whz1.mp3', 'sounds/zip1.mp3', 'voice/whiz1.mp3'], amb: ['voice/battle_amb.mp3'],
  ak: SR('ak', 5), m4: SR('m4', 2), pk: SR('pk', 4), m60: SR('m60', 2), sg: SR('sg', 1), sn: SR('sn', 3), ps: SR('ps', 4), rpg: SR('rpg', 2), atm: SR('atm', 2),
  exn: SR('exn', 3), exf: SR('exf', 2), crk: SR('crk', 1), ric: SR('ric', 3), jet: SR('jet', 1), heli: ['sounds/heli.mp3'], h50: SR('h50', 2),
  rlo: ['sounds/rlo.mp3'], rli: ['sounds/rli.mp3'], rlb: ['sounds/rlb.mp3'], plo: ['sounds/plo.mp3'], pli: ['sounds/pli.mp3'], plb: ['sounds/plb.mp3'],
  mgr: ['sounds/mgr.mp3'], mgi: ['sounds/mgi.mp3'], sgk: ['sounds/sgk.mp3'], blt: ['sounds/blt.mp3'] }, sndBuf = {};
// which real recording each weapon fires with, and how far to drop its pitch (a 12.7 is the PK's bang, deeper)
const GUNSND = { ak: ['ak', 1], m4: ['m4', 1], pk: ['pk', 1], pkm: ['m60', 1], sg: ['sg', 1], sn: ['sn', 1], amr: ['sn', .78], pst: ['ps', 1], rpg: ['rpg', 1], law: ['rpg', 1.12], cg: ['rpg', .9],
  kon: ['atm', 1], sam: ['atm', .9], stg: ['atm', 1.08], dshk: ['h50', 1], zu: ['m60', .62], mrl: ['rpg', .95], npc: ['ak', 1] };
function loadSnd() {
  if (!AC) return;
  for (const k in SND) for (const u of SND[k]) if (!(u in sndBuf)) { sndBuf[u] = null; fetch(u).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => AC.decodeAudioData(b, ok, no))).then(d => { sndBuf[u] = d; }).catch(() => { delete sndBuf[u]; }); }
}
function playSample(kind, vol, rate = 1, lp = 20000, when = 0, dist = -1) {
  const ready = SND[kind].filter(u => sndBuf[u]); if (!ready.length) return false;
  const src = AC.createBufferSource(); src.buffer = sndBuf[ready[Math.random() * ready.length | 0]]; src.playbackRate.value = rate;
  const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; const g = AC.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master); if (dist >= 0) toVerb(g, dist); src.start(AC.currentTime + when); return src;
}
// reloading, from real recordings: [sound, when (share of the reload time), pitch] — magazine out, magazine in, bolt
const RLS = { ak: [['rlo', 0], ['rli', .5], ['rlb', .8]], sn: [['rlo', 0, .95], ['rli', .5, .95], ['rlb', .8, .92]], amr: [['rlo', 0, .85], ['rli', .5, .85], ['blt', .8, .9]],
  m4: [['rlo', 0, 1.08], ['mgi', .5], ['rlb', .8, 1.1]], pkm: [['mgr', 0], ['blt', .8]], sg: [['sgk', .82]], pst: [['plo', 0], ['pli', .45], ['plb', .78]] };
let rlSrc = [];
function stopReloadSnd() { for (const s of rlSrc) try { s.stop(); } catch (e) {} rlSrc = []; }
function reloadSnd(kind, R) {
  const L = RLS[kind]; if (!L || !AC || AC.state !== 'running') return false;
  stopReloadSnd(); let ok = false;
  for (const [k, f, r = 1] of L) { const s = playSample(k, .6, r * rnd(.97, 1.03), 18000, f * R); if (s) { rlSrc.push(s); ok = true; } }
  return ok;
}
let ambSrc = null;
function battleAmb(on) {
  if (!on) { try { ambSrc?.src.stop(); } catch (e) {} ambSrc = null; return; }
  if (ambSrc || !AC || !sndBuf['voice/battle_amb.mp3']) return;
  const src = AC.createBufferSource(), g = AC.createGain(); src.buffer = sndBuf['voice/battle_amb.mp3']; src.loop = true; g.gain.value = .22;
  src.connect(g); g.connect(master); src.start(); ambSrc = { src, g };
}
function whiz() { if (AC && AC.state === 'running') playSample('whiz', rnd(.3, .45), rnd(.8, .95)); }
function sfx(type, dist = 0, k = 1, p) {
  if (!AC || AC.state !== 'running') return;
  // sound travels at 343 m/s: far away you see the flash first and hear it a moment later
  const lag = (type === 'gun' || type === 'boom' || type === 'rumble') && dist > 20 ? dist / SPEED_OF_SOUND : 0;
  const t = AC.currentTime + lag, vol = clamp(k / (1 + dist / 22), 0, 1.5);
  if (vol < .02 && type !== 'boom') return;
  // real recorded shot: pitch follows the weapon (heavier gun = deeper), distance muffles it, the valley throws it back
  const gs = type === 'gun' && p && GUNSND[p.w];
  if (gs && playSample(gs[0], vol * p[2] * 1.25, gs[1] * rnd(.96, 1.04), 17000 / (1 + dist / 30), lag, dist)) return;
  if (type === 'boom' && playSample(dist > 140 ? 'exf' : 'exn', clamp(k * 1.25 / (1 + dist / 70), .06, 1.5), rnd(.9, 1.05), 18000 / (1 + dist / 90), lag, dist)) { bassRumble(t, dist, k); return; }
  if (type === 'jet' && playSample('jet', clamp(k * 1.4 / (1 + dist / 400), .05, 1.4), rnd(.95, 1.05), 16000, 0, dist)) return;
  if (type === 'gun' && playSample('shot', vol * p[2] * 1.25, clamp(p[0] / 1300, .55, 1.45) * rnd(.94, 1.06), 16000 / (1 + dist / 25), lag, dist)) return;
  const src = AC.createBufferSource(); src.buffer = noise; src.playbackRate.value = rnd(.9, 1.1);
  const f = AC.createBiquadFilter(), g = AC.createGain();
  src.connect(f); f.connect(g); g.connect(master); if (type === 'gun' || type === 'boom' || type === 'rumble') toVerb(g, dist);
  if (type === 'boom') bassRumble(t, dist, k);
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
// the ground shake of a blast: a sub-bass thump that rolls on, heavier (relative to the crack) the farther it is
function bassRumble(t, dist, k) {
  const v = clamp(k * 1.3 / (1 + dist / 120), .05, 1.4);
  const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine';
  o.frequency.setValueAtTime(rnd(48, 58), t); o.frequency.exponentialRampToValueAtTime(26, t + 2.2);
  g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(v, t + .05); g.gain.exponentialRampToValueAtTime(.001, t + 2.4);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + 2.5);
  const n = AC.createBufferSource(); n.buffer = noise; const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 110;
  const ng = AC.createGain(); ng.gain.setValueAtTime(v * 1.6, t + .04); ng.gain.exponentialRampToValueAtTime(.001, t + 3);
  n.connect(lp); lp.connect(ng); ng.connect(master); toVerb(ng, dist + 60); n.start(t, rnd(0, 1)); n.stop(t + 3.1);
}
// a short human cry: a voiced sawtooth through vowel formants, pitch falling
function cry(dist, k, death, ally) {
  if (ally || !AC || AC.state !== 'running') return; // the squad makes no voice sounds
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
  cover: ['غطّوني يا رجال!'], spot: ['شفتهم! علّمت عليهم!'], truck: ['طقم قدّامنا! أنا له!'], follow: ['الحقوني يا رجال!'], goto: ['تقدّموا لهناك واثبتوا!', 'هناك! خذوا مواقعكم!'], gotoR: ['حاضر، متقدّمين!', 'على أمرك!'], coverR: ['مغطّينك! تقدّم!'], medic: ['اصمد! أنا جايك!'], revived: ['قوم يا بطل! قاتل!'],
};
let arVoice = null, voiceT = 0, subT = 0;
function pickVoice() { try { const vs = speechSynthesis.getVoices(); arVoice = vs.find(v => /^ar[-_](YE|SA)/i.test(v.lang)) || vs.find(v => /^ar/i.test(v.lang)) || null; } catch (e) {} }
try { speechSynthesis.onvoiceschanged = pickVoice; pickVoice(); } catch (e) {}
// the commander's own recorded voice (Yemeni dialect) for the attack and flee calls
// battle calls in Yemeni dialect (ar-YE Saleh voice through a light field-radio filter). Keys: the leader's calls by name,
// squadmates' calls as name_slot (each squadmate has his own pitch)
const CLIPS = {"attack": [["voice/ye/attack1.mp3", "فوقهم يا رجال! فوقهم! لا يبقى منهم واحد!"], ["voice/ye/attack2.mp3", "هجوم يا رجال! هجوم! يا حمران العيون!"], ["voice/ye/attack3.mp3", "اقتحموا يا رجال! فوقهم فوقهم!"]], "cover": [["voice/ye/cover1.mp3", "غطّوني يا رجال! غطّوني!"], ["voice/ye/cover2.mp3", "ارموا عليهم، وأنا أتقدّم!"]], "follow": [["voice/ye/follow1.mp3", "الحقوني يا رجال! معي معي!"], ["voice/ye/follow2.mp3", "تحرّكوا معي، ولا تتفرّقوا!"]], "down": [["voice/ye/down1.mp3", "انضربت يا رجال! إسعاف! إسعاف!"], ["voice/ye/down2.mp3", "أصبت! أصبت! إسعاف بسرعة!"]], "nade": [["voice/ye/nade1.mp3", "قنبلة! انبطحوا!"], ["voice/ye/nade2.mp3", "انتبهوا! قنبلة!"]], "flee": [["voice/ye/flee1.mp3", "شردوا! شردوا يا رجال! الحقوهم!"], ["voice/ye/flee2.mp3", "شوفوهم هربوا! لا تخلّوهم!"], ["voice/ye/flee3.mp3", "شردوا وتركوا سلاحهم خلفهم!"]], "yes_0": [["voice/ye/yes_0_1.mp3", "أبشر، عيني على الطريق!"], ["voice/ye/yes_0_2.mp3", "تمام يا صايل، أنا فوق أراقب!"], ["voice/ye/yes_0_3.mp3", "حاضر، ماسك المرتفع!"]], "ready_0": [["voice/ye/ready_0_1.mp3", "أبشر! الناظور عليهم!"], ["voice/ye/ready_0_2.mp3", "اشتد يا صايل، أنا أغطيك من بعيد!"], ["voice/ye/ready_0_3.mp3", "معك! أي راس يطلع أنا له!"]], "coverR_0": [["voice/ye/coverR_0_1.mp3", "تقدّم! أنا ماسك الشبابيك!"], ["voice/ye/coverR_0_2.mp3", "روح روح، القنّاصة عليهم!"]], "down_0": [["voice/ye/down_0_1.mp3", "انضربت! ما أقدر أتحرك!"], ["voice/ye/down_0_2.mp3", "أصابوني يا رجال! إسعاف!"]], "medic_0": [["voice/ye/medic_0_1.mp3", "اصمد يا بطل، أنا جايك!"]], "revived_0": [["voice/ye/revived_0_1.mp3", "قوم يا صايل! الله معك!"]], "spot_0": [["voice/ye/spot_0_1.mp3", "شفتهم! على الطريق قدّامنا!"], ["voice/ye/spot_0_2.mp3", "عدو على السطح! خذوا بالكم!"], ["voice/ye/spot_0_3.mp3", "في واحد مختبي ورا الجدار!"], ["voice/ye/spot_0_4.mp3", "علّمت عليهم، شوفهم في الخريطة!"]], "yes_1": [["voice/ye/yes_1_1.mp3", "أبشر! الرشاش جاهز!"], ["voice/ye/yes_1_2.mp3", "على أمرك، معي ذخيرة كثير!"], ["voice/ye/yes_1_3.mp3", "حاضر، وين أصبّ النار؟"]], "ready_1": [["voice/ye/ready_1_1.mp3", "أبشر أبشر! أفتح عليهم الرشاش!"], ["voice/ye/ready_1_2.mp3", "اشتد يا صايل! والله ما يرفعون روسهم!"], ["voice/ye/ready_1_3.mp3", "فوقهم! خلّ الرشاش يتكلم!"]], "coverR_1": [["voice/ye/coverR_1_1.mp3", "تقدّم! أنا ضاغط عليهم!"], ["voice/ye/coverR_1_2.mp3", "روح، النار ما توقف!"]], "down_1": [["voice/ye/down_1_1.mp3", "أصبت يا رجال! الرشاش وقف!"], ["voice/ye/down_1_2.mp3", "انضربت! حد يجيني!"]], "medic_1": [["voice/ye/medic_1_1.mp3", "اصمد، أنا جايك!"]], "revived_1": [["voice/ye/revived_1_1.mp3", "قوم يا رجّال! الرشاش يحتاجك!"]], "truck_1": [["voice/ye/truck_1_1.mp3", "طقم قدّامنا! أنا له!"], ["voice/ye/truck_1_2.mp3", "الطقم! ركّزوا على اللي فوقه!"], ["voice/ye/truck_1_3.mp3", "شوفوا الرامي على الطقم! أنا ماسكه!"]], "yes_2": [["voice/ye/yes_2_1.mp3", "أبشر، أنا وراك!"], ["voice/ye/yes_2_2.mp3", "حاضر، والإسعاف معي!"], ["voice/ye/yes_2_3.mp3", "على أمرك، أنا قريب منكم!"]], "ready_2": [["voice/ye/ready_2_1.mp3", "أبشر! واللي يتصاوب أنا له!"], ["voice/ye/ready_2_2.mp3", "اشتد يا صايل، الله معنا!"], ["voice/ye/ready_2_3.mp3", "معك! وأي واحد ينضرب أنا جايه!"]], "coverR_2": [["voice/ye/coverR_2_1.mp3", "تقدّم، أنا وراك!"], ["voice/ye/coverR_2_2.mp3", "روح! مغطّينك!"]], "down_2": [["voice/ye/down_2_1.mp3", "انضربت! حد يسحبني!"], ["voice/ye/down_2_2.mp3", "أصبت يا رجال! ساعدوني!"]], "medic_2": [["voice/ye/medic_2_1.mp3", "اصمد! أنا جايك!"], ["voice/ye/medic_2_2.mp3", "لا تتحرك، جاي أربط الجرح!"], ["voice/ye/medic_2_3.mp3", "خلّك منبطح، أنا جايك!"]], "revived_2": [["voice/ye/revived_2_1.mp3", "قوم! ربطت الجرح، أنت بخير!"], ["voice/ye/revived_2_2.mp3", "الحمد لله على السلامة! قاتل!"], ["voice/ye/revived_2_3.mp3", "قوم يا بطل، ما فيك إلا العافية!"]]};
const clipBuf = {}, lastClip = {};
let voiceSrc = null;
function loadClips() { return; // voices removed: squad talk is text only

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
  if (!ready.length) loadClips(); // first call before the clips were fetched: fetch now, the device voice covers this once
  if (!ready.length || !AC || AC.state !== 'running') return null;
  const pool = ready.length > 1 ? ready.filter(([u]) => u !== lastClip[kind]) : ready;
  const [u, text] = pool[Math.random() * pool.length | 0]; lastClip[kind] = u;
  try { voiceSrc?.stop(); } catch (e) {}
  try { window.speechSynthesis?.cancel(); } catch (e) {}
  const src = AC.createBufferSource(), g = AC.createGain(); src.buffer = clipBuf[u]; g.gain.value = 1.7 * SET.voice;
  src.connect(g); g.connect(master); src.start(); voiceSrc = src;
  return text;
}
// squad talk is text only: each line shows under the crosshair, no recorded or device voice
function lineFor(kind) {
  const pool = CLIPS[kind] || [];
  if (pool.length) { const p = pool.length > 1 ? pool.filter(([u]) => u !== lastClip[kind]) : pool; const [u, t] = p[Math.random() * p.length | 0]; lastClip[kind] = u; return t; }
  const L = LINES[kind] || LINES.yes; return L[Math.random() * L.length | 0];
}
function speak(kind, who = 'أنت') {
  const mate = who !== 'أنت' && later.npcs.find(n => n.name === who && n.team === 'ally');
  const t = mate && CLIPS[kind + '_' + mate.slot] ? lineFor(kind + '_' + mate.slot) : lineFor(kind);
  $('vsub').textContent = who + ': ' + t; subT = 3.2;
}
// after 'فوقهم يا رجال' the squad answers in turn, one line each
function squadReady() {
  const a = later.npcs.filter(n => n.team === 'ally' && n.alive && !n.downed).sort(() => Math.random() - .5);
  a.forEach((n, i) => setTimeout(() => { $('vsub').textContent = n.name + ': ' + lineFor(CLIPS['ready_' + n.slot] ? 'ready_' + n.slot : 'ready'); subT = 1.6; }, 1500 + i * 1700));
}
// a squadmate's own call (spotting, technicals), at most one every few seconds per man and never over another voice
function mateSay(kind, n) { const now = performance.now(); if (!n || n.downed || !n.alive || (n.sayT || 0) > now || subT > .4) return; n.sayT = now + 14000; speak(kind, n.name); }
function allyReply(kind = 'yes') { const a = later.npcs.filter(n => n.team === 'ally' && n.alive && !n.downed); if (a.length) setTimeout(() => speak(kind, a[Math.random() * a.length | 0].name, 1.25), 1300); }
let rotorNode = null;
function rotor(on) {
  if (!AC) return;
  if (on && !rotorNode && sndBuf['sounds/heli.mp3']) {
    const src = AC.createBufferSource(), g = AC.createGain(); src.buffer = sndBuf['sounds/heli.mp3']; src.loop = true; g.gain.value = 0;
    src.connect(g); g.connect(master); src.start(); rotorNode = { src, lfo: { stop() {} }, g, base: .25 };
  } else if (on && !rotorNode) {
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

export { AC, master, noise, audioInit, SND, GUNSND, RLS, reloadSnd, stopReloadSnd, sndBuf, loadSnd, playSample, ambSrc, battleAmb, whiz, sfx, cry, LINES, arVoice, voiceT, subT, pickVoice, CLIPS, clipBuf, voiceSrc, loadClips, zamil, zamilBuf, startZamil, duckZamil, stopZamil, playClip, speak, squadReady, mateSay, allyReply, rotorNode, rotor, crack, setVolume };
// names that earlier modules use at run time (reached through `later`, so every module still runs in the original order)
Object.defineProperties(later, {
  sfx: { get: () => sfx, enumerable: true },
});
