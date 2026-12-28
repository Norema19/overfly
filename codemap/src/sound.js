
/* ---- Sound, made here from sines and a little noise; no recordings. Off until you turn it on.
   Zooming ticks like the knob of an old radio: at even steps of the zoom, so a slow turn gives single ticks and a fast one a quick row of them. A thump with a ping when the level changes.
   This sound is the user's own choice: a softer one with notes and a more woody click were both tried and turned down. ---- */
let audio = null, sounding = false, lastTick = 0, lastLevel = 0, heard = null, passed = null, free = 0;
const PINGS = [659, 740, 880, 988, 1109, 1319, 1480, 1760];
/* Far enough ahead that the start of a sound is never cut off, also when the computer is busy. */
const soon = () => audio.currentTime + .02;
function voice(at, from, to, fall, peak, decay, attack = .001) {
  const o = audio.createOscillator(), v = audio.createGain(); o.frequency.setValueAtTime(from, at); if (to !== from) o.frequency.exponentialRampToValueAtTime(to, at + fall);
  v.gain.setValueAtTime(.0001, at); v.gain.exponentialRampToValueAtTime(peak, at + attack); v.gain.setTargetAtTime(0, at + attack, decay); o.connect(v).connect(audio.out); o.start(at); o.stop(at + attack + decay * 8);
}
function hiss(at, peak, decay, low) {
  const s = audio.createBufferSource(), f = audio.createBiquadFilter(), v = audio.createGain(); s.buffer = audio.hiss; f.type = 'highpass'; f.frequency.value = low;
  v.gain.setValueAtTime(peak, at); v.gain.setTargetAtTime(0, at, decay); s.connect(f).connect(v).connect(audio.out); s.start(at, Math.random() * .1); s.stop(at + decay * 8);
}
/* fast: 0 for a single tick, 1 for the quickest row. A knob that is turned fast is struck harder: its ticks are higher, sharper and shorter. */
const tickAt = (at, loud = 1, fast = 0) => { const up = 1 + .7 * fast; voice(at, 150 * up, 105 * up, .012, .42 * loud, .005 * (1 - .4 * fast)); hiss(at, .07 * loud * (1 + 1.6 * fast), .003 * (1 - .3 * fast), 1800); };
const pingAt = (at, f, loud = 1) => { voice(at, f, f, 0, .16 * loud, .014, .004); voice(at, f * 2, f * 2, 0, .03 * loud, .011, .004); };
function levelAt(at, depth, inward) {
  for (let i = 0; i < 3; i++) tickAt(at + i * .028, .8); const t = at + .088, f = PINGS[clamp(depth, 0, PINGS.length - 1)];
  voice(t, inward ? 300 : 230, inward ? 95 : 80, .03, .85, .022); hiss(t, inward ? .22 : .13, .008, 1200); pingAt(t + .03, f, inward ? 1.3 : .8);
}
function startAudio(ctx) {
  audio = ctx; free = 0; const b = ctx.createBuffer(1, ctx.sampleRate * .3, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  ctx.hiss = b; ctx.out = ctx.createGain(); ctx.out.gain.value = .5; ctx.out.connect(ctx.destination);
}
/* A browser only lets a page make sound after a click or a key, and may stop it later, such as when the computer sleeps. Then it is started again. */
let clockAt = [0, 0], asked = 0;
function wake() {
  if (!sounding) return; try { if (!audio || audio.state === 'closed') { startAudio(new (window.AudioContext || window.webkitAudioContext)({latencyHint: 'balanced'})); audio.onstatechange = heardOf; clockAt = [0, 0]; } if (audio.state !== 'running') { const p = audio.resume(); if (p) p.then(heardOf, () => {}); } } catch { audio = null; } heardOf();
}
function audible() {
  if (!sounding || document.hidden) return false; if (!audio || audio.state !== 'running') { if (performance.now() - asked > 600) { asked = performance.now(); wake(); } return false; }
  /* Said to be running, but its clock stands still: a new one is needed. */
  const t = performance.now(); if (t - clockAt[0] > 1500) { if (clockAt[0] && audio.currentTime === clockAt[1]) { const old = audio; audio = null; try { old.onstatechange = null; old.close(); } catch {} wake(); return !!audio && audio.state === 'running'; } clockAt = [t, audio.currentTime]; } return true;
}
/* On, but still silent: the button says what is needed. */
function heardOf() { const b = $('sound'), waits = sounding && !(audio && audio.state === 'running'); b.classList.toggle('waits', waits); b.title = !sounding ? 'Sound is off' : waits ? 'Click anywhere to hear the sound' : 'Sound is on'; }
/* While an action plays, the sound follows the steps: a ping when one starts, higher the deeper it is, and a lower, softer one when the result comes back. */
function stepAt(depth, back) { if (!audible()) return; const t = soon(), f = PINGS[clamp(depth, 0, PINGS.length - 1)]; lastTick = lastLevel = performance.now(); if (back) pingAt(t, f * .75, .7); else { tickAt(t, 1); pingAt(t + .02, f, 1.2); } }
function stopAt2(depth) { if (!audible()) return; lastTick = lastLevel = performance.now(); levelAt(soon(), depth, true); }
/* The knob. A level is eight notches; the one at .7 of the way, where the place changes, is the thump. Between levels it ticks as often for the same turn of the wheel.
   A notch counts only once the next one is reached, so a hand that trembles on one does not make it chatter. */
const NOTCH = .125, CLOSEST = .024; let knobOn = null, notch = 0, knobAt = 0, tickedAt = 0, wasPeeked = null;
/* wait: seconds from now. A picture is drawn 60 times a second, but a fast hand passes notches between two pictures. */
function click(wait = 0) {
  if (performance.now() - lastLevel < 260 || !audible()) return; const at = soon() + wait; if (at < free) return;
  const gap = at - tickedAt; tickedAt = at; free = at + CLOSEST; lastTick = performance.now(); tickAt(at, .8 * (.92 + Math.random() * .16), clamp((.15 - gap) / .11, 0, 1));
}
function knob() {
  if (fly) { knobOn = null; return; } const e = live(), on = e ? e.n : 'map', at = e ? (e.t - .7) / NOTCH : Math.log(k) / (DEPTH * NOTCH);
  if (peeked !== wasPeeked) { if (!e && knobOn === 'map') click(); wasPeeked = peeked; }
  if (on !== knobOn) { knobOn = on; knobAt = at; notch = e ? e.out ? 3 : -6 : Math.round(at); }
  const from = knobAt, way = at > notch ? 1 : -1; knobAt = at;
  while ((at - notch) * way >= 1) { notch += way; if (!e || notch) click(at === from ? 0 : clamp((notch - from) / (at - from), 0, 1) * Math.min(step, 40) / 1000); }
}
const depthOf = n => { let d = 0; while (n && (n = n.parent)) d++; return d; };
/* The place you are in has changed. On a long flight each level passed is a click; the thump comes on arrival. */
function atPlace(n, passing) {
  if (act && performance.now() < act.hush) { heard = passed = n; return; }
  if (n === heard) return; if (!heard) { heard = n; return; } if (passing) { if (n !== passed) { passed = n; click(); } return; }
  const t = performance.now(), inward = depthOf(n) >= depthOf(heard); heard = n; if (!audible() || t - lastLevel < 220) return; lastLevel = lastTick = t; levelAt(Math.max(soon(), free), depthOf(n), inward);
}
function setSound(on, tell) {
  sounding = on; const b = $('sound'); b.setAttribute('aria-pressed', on); on ? wake() : heardOf();
  if (tell) { try { localStorage.setItem('codemap-sound', on ? '1' : ''); } catch {} wake(); if (on && audio) { const say = () => levelAt(soon(), 2, true); audio.state === 'running' ? say() : audio.resume().then(say, () => {}); } }
}
