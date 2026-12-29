// Sons : ambiance enregistrée, bruitages fabriqués, voix française de l'appareil.
let pip = null, ctx, sortie, amb = {}, brut = {}, coupe = false, fr = null;
export function preparer(oiseaux, grillons, poussin) {
  brut = { oiseaux, grillons, poussin };
  const choisir = () => { try { const v = speechSynthesis.getVoices().filter(v => /^fr/i.test(v.lang)); fr = v.find(v => /fr.CA/i.test(v.lang) && !/compact|eloquence/i.test(v.voiceURI)) || v.find(v => /natural|google|premium|enhanced|am[ée]lie|audrey/i.test(v.name)) || v[0] || null; } catch (e) { } };
  choisir(); try { speechSynthesis.addEventListener('voiceschanged', choisir); } catch (e) { }
}
export function ouvrir() {
  if (ctx) return; const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); ctx.resume?.();
  sortie = ctx.createGain(); sortie.gain.value = coupe ? 0 : 1; const c = ctx.createDynamicsCompressor(); sortie.connect(c).connect(ctx.destination);
  try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (e) { }
  ctx.decodeAudioData(brut.poussin.slice(0)).then(b => { pip = b; }).catch(() => { });
  for (const k of ['oiseaux', 'grillons']) ctx.decodeAudioData(brut[k].slice(0)).then(b => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(sortie); s.start(); amb[k] = g; nuit(nuit.v || false); }).catch(() => { });
}
export function nuit(v) { nuit.v = v; if (!ctx) return; const t = ctx.currentTime; amb.oiseaux?.gain.setTargetAtTime(v ? .0 : .20, t, 2.5); amb.grillons?.gain.setTargetAtTime(v ? .10 : 0, t, 3); }
export function muet() { coupe = !coupe; if (sortie) sortie.gain.value = coupe ? 0 : 1; if (coupe) try { speechSynthesis.cancel(); } catch (e) { } return coupe; }
export function voix(t) {
  if (coupe) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = fr ? fr.lang : 'fr-CA'; if (fr) u.voice = fr; u.rate = .92; u.pitch = 1.12; u.onstart = () => amb.oiseaux && !nuit.v && amb.oiseaux.gain.setTargetAtTime(.09, ctx.currentTime, .1); u.onend = () => amb.oiseaux && !nuit.v && amb.oiseaux.gain.setTargetAtTime(.20, ctx.currentTime, .4); speechSynthesis.speak(u); } catch (e) { }
}
const note = (f, t, d, v, type = 'sine', att = .008) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + att); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g).connect(sortie); o.start(t); o.stop(t + d + .05); return o; };
let nb; const souffle = (t, d, v, f, q = 1, type = 'bandpass') => { if (!nb) { nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const x = nb.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; } const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = nb; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0006, t + d); s.connect(b).connect(g).connect(sortie); s.start(t, Math.random()); s.stop(t + d + .03); };
export function pop(n = 1) { if (!ctx) return; const t = ctx.currentTime, g = [523, 587, 659, 784, 880, 1047][(n - 1) % 6]; note(g, t, .5, .22); note(g * 2, t + .07, .6, .12); }
export function toc() { if (!ctx) return; const t = ctx.currentTime; souffle(t, .07, .5, 900, 2); note(190, t, .1, .25, 'triangle', .002); }
export function grains() { if (!ctx) return; const t = ctx.currentTime; for (let i = 0; i < 26; i++) souffle(t + .5 + Math.random() * .35, .025, .10 + Math.random() * .12, 2500 + Math.random() * 3500, 3); souffle(t, .28, .14, 1800, .7); }
export function porte(r = 1) { if (!ctx) return; const t = ctx.currentTime, o = ctx.createOscillator(), b = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(95 * r, t); o.frequency.linearRampToValueAtTime(150 * r, t + .4); b.type = 'bandpass'; b.frequency.value = 900; b.Q.value = 6; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.13, t + .06); g.gain.linearRampToValueAtTime(0, t + .45); o.connect(b).connect(g).connect(sortie); o.start(t); o.stop(t + .5); souffle(t + .46, .12, .6, 320, 1); note(110, t + .46, .16, .3, 'triangle', .002); }
export function bravo() { if (!ctx) return; const t = ctx.currentTime;[523, 659, 784, 1047, 784, 1047].forEach((f, i) => { note(f, t + i * .13, .5, .16, 'triangle'); note(f / 2, t + i * .13, .4, .07); }); }
export function berceuse() { if (!ctx) return; const t = ctx.currentTime + .8;[[659, 0], [523, .7], [587, 1.4], [392, 2.1], [440, 3.2], [523, 3.9], [494, 4.6], [523, 5.6]].forEach(([f, d]) => { note(f, t + d, 1.9, .10); note(f * 2, t + d, 1.2, .025); note(f / 2, t + d, 1.8, .05); }); }
// caquètement : corde vocale (dents de scie) à travers deux résonances de gorge
export function cot(h = 1) {
  if (!ctx) return; const t0 = ctx.currentTime + .01, n = 2 + (Math.random() * 3 | 0), P = h * (.92 + Math.random() * .2); let t = t0;
  for (let i = 0; i < n; i++) {
    const fin = i === n - 1 && Math.random() < .5, d = fin ? .30 : .075 + Math.random() * .035, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(330 * P, t); o.frequency.linearRampToValueAtTime((fin ? 720 : 510) * P, t + d * .35); o.frequency.exponentialRampToValueAtTime((fin ? 420 : 260) * P, t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.20, t + .010); g.gain.setValueAtTime(.18, t + d * .5); g.gain.exponentialRampToValueAtTime(.001, t + d);
    for (const [f, q, v] of [[1050 * P, 4, 1], [2300 * P, 6, .55], [3600, 5, .18]]) { const b = ctx.createBiquadFilter(), k = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; k.gain.value = v; o.connect(b).connect(k).connect(g); }
    g.connect(sortie); o.start(t); o.stop(t + d + .02); souffle(t, d * .6, .035, 2600, 1.5); t += d + .07 + Math.random() * .06;
  }
}

// vrai pépiement de poussin
export function piou(v = .5) { if (!ctx || !pip) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = pip; s.playbackRate.value = .92 + Math.random() * .25; g.gain.value = v; s.connect(g).connect(sortie); s.start(); }
export function marteau() { if (!ctx) return; const t = ctx.currentTime; note(1850, t, .09, .16, 'square', .001); note(2790, t, .16, .10, 'sine', .001); souffle(t, .05, .8, 1500, 1); note(150, t, .10, .35, 'triangle', .002); }
export function eau(d = 1) { if (!ctx) return; const t = ctx.currentTime; souffle(t, d, .16, 1900, .8); for (let i = 0; i < d * 16; i++) { const f = 380 + Math.random() * 700, u = t + Math.random() * d, o = note(f, u, .07, .05); o.frequency.exponentialRampToValueAtTime(f * 1.7, u + .06); } }
export function bulles() { if (!ctx) return; const t = ctx.currentTime; for (let i = 0; i < 3; i++) { const f = 700 + Math.random() * 900, u = t + i * .05, o = note(f, u, .06, .05); o.frequency.exponentialRampToValueAtTime(f * 1.9, u + .05); } souffle(t, .10, .05, 3800, 1); }
export function floc() { if (!ctx) return; const t = ctx.currentTime, o = note(210, t, .16, .3, 'sine', .004); o.frequency.exponentialRampToValueAtTime(70, t + .14); souffle(t, .09, .3, 500, 1.2); }
export function craque() { if (!ctx) return; const t = ctx.currentTime; for (let i = 0; i < 5; i++) souffle(t + i * .022 + Math.random() * .01, .03, .5, 2600 + Math.random() * 1800, 4); }
export function paille() { if (!ctx) return; const t = ctx.currentTime; for (let i = 0; i < 9; i++) souffle(t + i * .045, .08, .12, 3000 + Math.random() * 2500, 1.4); }
export function oups() { if (!ctx) return; const t = ctx.currentTime; note(330, t, .22, .13, 'triangle'); note(262, t + .16, .3, .13, 'triangle'); }
// chant du coq : « co-co-ri-cooo », corde vocale à travers des résonances
export function coq(n = 4) {
  if (!ctx) return; let t = ctx.currentTime + .02; const S = [[.15, 520, 640, 560], [.13, 620, 760, 680], [.24, 780, 1010, 930], [1.15, 900, 860, 430]];
  S.slice(0, n).forEach(([d, a, b, c], i) => {
    const o = ctx.createOscillator(), v = ctx.createOscillator(), vg = ctx.createGain(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(a, t); o.frequency.linearRampToValueAtTime(b, t + d * .35); o.frequency.linearRampToValueAtTime(i === 3 ? b * .96 : b, t + d * .6); o.frequency.exponentialRampToValueAtTime(c, t + d); v.frequency.value = 17; vg.gain.value = i === 3 ? 14 : 5; v.connect(vg).connect(o.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.26, t + .02); g.gain.setValueAtTime(.24, t + d * .7); g.gain.exponentialRampToValueAtTime(.001, t + d);
    for (const [f, q, k] of [[1150, 3, 1], [2300, 5, .8], [3500, 6, .35]]) { const x = ctx.createBiquadFilter(), y = ctx.createGain(); x.type = 'bandpass'; x.frequency.value = f; x.Q.value = q; y.gain.value = k; o.connect(x).connect(y).connect(g); }
    g.connect(sortie); o.start(t); v.start(t); o.stop(t + d + .02); v.stop(t + d + .02); souffle(t, d * .8, .03, 2800, 1.2); t += d + (i === 2 ? .02 : .05);
  });
}

export function clank() { if (!ctx) return; const t = ctx.currentTime; note(1240, t, .14, .10, 'triangle', .001); note(2110, t, .09, .06, 'sine', .001); note(640, t + .10, .10, .10, 'triangle', .001); souffle(t, .04, .35, 2400, 2); }
export function jappe() { if (!ctx) return; let t = ctx.currentTime + .02; for (const [a, b, d] of [[620, 980, .12], [560, 900, .10], [700, 1150, .20]]) { const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(a, t); o.frequency.linearRampToValueAtTime(b, t + d * .4); o.frequency.exponentialRampToValueAtTime(a * .7, t + d); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 1.6; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.28, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(f).connect(g).connect(sortie); o.start(t); o.stop(t + d + .02); t += d + .07; } }
export function branche() { if (!ctx) return; const t = ctx.currentTime; for (let i = 0; i < 7; i++) souffle(t + i * .05 + Math.random() * .03, .05, .22, 1800 + Math.random() * 2600, 2.5); }
export function vent(d) { if (!ctx) return; const t = ctx.currentTime, s = ctx.createBufferSource(), n = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), x = n.getChannelData(0); let l = 0; for (let i = 0; i < x.length; i++) { l = l * .96 + (Math.random() * 2 - 1) * .04; x[i] = l * 6; } const f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = n; s.loop = true; f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(260, t); for (let i = 1; i <= 6; i++) f.frequency.linearRampToValueAtTime(i % 2 ? 620 + Math.random() * 260 : 300, t + d * i / 6); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.8, t + d * .25); g.gain.setValueAtTime(.7, t + d * .7); g.gain.linearRampToValueAtTime(0, t + d); s.connect(f).connect(g).connect(sortie); s.start(t); s.stop(t + d + .1); }
let mot = null; export function moteur(v) { if (!ctx) return; const t = ctx.currentTime; if (!v) { if (mot) { mot.g.gain.setTargetAtTime(0, t, .15); const m = mot; mot = null; setTimeout(() => { m.o.stop(); m.p.stop(); }, 900); } return; } if (mot) return; const o = ctx.createOscillator(), p = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; p.type = 'square'; o.frequency.value = 46; p.frequency.value = 23.4; f.type = 'lowpass'; f.frequency.value = 260; g.gain.value = 0; g.gain.setTargetAtTime(.10, t, .3); o.connect(f); p.connect(f); f.connect(g).connect(sortie); o.start(); p.start(); mot = { o, p, f, g }; }
export function regime(k) { if (!mot || !ctx) return; const t = ctx.currentTime; mot.o.frequency.setTargetAtTime(46 + k * 34, t, .12); mot.p.frequency.setTargetAtTime(23.4 + k * 17, t, .12); mot.f.frequency.setTargetAtTime(260 + k * 320, t, .12); }
export function verin(bas) { if (!ctx) return; const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(bas ? 330 : 210, t); o.frequency.linearRampToValueAtTime(bas ? 190 : 340, t + .75); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 2; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.07, t + .05); g.gain.setValueAtTime(.07, t + .65); g.gain.linearRampToValueAtTime(0, t + .8); o.connect(f).connect(g).connect(sortie); o.start(t); o.stop(t + .85); }
export function bip() { if (!ctx) return; const t = ctx.currentTime; for (let i = 0; i < 3; i++) note(1180, t + i * .34, .17, .06, 'square', .004); }
export function klaxon() { if (!ctx) return; const t = ctx.currentTime; for (const d of [0, .24]) { note(392, t + d, .18, .12, 'square', .008); note(494, t + d, .18, .10, 'square', .008); } }

// cris d'animaux enregistrés, décodés à la première écoute
const cris = {}; export function ajouterCri(k, ab) { cris[k] = { ab }; }
export function cri(k, v = .9) { const c = cris[k]; if (!ctx || !c) return; const jouer = () => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = c.b; g.gain.value = v; s.connect(g).connect(sortie); s.start(); }; if (c.b) return jouer(); ctx.decodeAudioData(c.ab.slice(0)).then(b => { c.b = b; jouer(); }).catch(() => { }); }
export function grenouille() { cri('criGrenouille', .7); setTimeout(() => cri('criGrenouille', .8), 330); }
export function coincoin() { if (!ctx) return; let t = ctx.currentTime + .02; for (const [d, f] of [[.20, 1], [.17, .95], [.15, .9]]) { const o = ctx.createOscillator(), a = ctx.createBiquadFilter(), b = ctx.createBiquadFilter(), g = ctx.createGain(), h = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(300 * f, t); o.frequency.linearRampToValueAtTime(235 * f, t + d); a.type = b.type = 'bandpass'; a.frequency.value = 1150; a.Q.value = 4; b.frequency.value = 2300; b.Q.value = 5; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.9, t + .015); g.gain.setValueAtTime(.8, t + d * .6); g.gain.exponentialRampToValueAtTime(.001, t + d); h.gain.value = .7; o.connect(a).connect(g); o.connect(b).connect(h).connect(g); g.connect(sortie); o.start(t); o.stop(t + d + .02); t += d + .07; } }
export function plouf() { if (cris.criPlouf) cri('criPlouf', .8); else floc(); }
