/* Sound effects made with the Web Audio API (no audio files). */
/* ---------- audio ---------- */
var AC = null, muted = false, noiseBuf = null;
function audioInit() {
  if (!AC) {
    try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    noiseBuf = AC.createBuffer(1, AC.sampleRate * 0.3, AC.sampleRate);
    var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (AC.state === 'suspended') AC.resume();
}
function tone(f, dur, type, vol, delay, f2) {
  if (!AC || muted) return;
  var t = AC.currentTime + (delay || 0), o = AC.createOscillator(), g = AC.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol, freq) {
  if (!AC || muted) return;
  var t = AC.currentTime, src = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain();
  src.buffer = noiseBuf; fl.type = 'lowpass'; fl.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(fl); fl.connect(g); g.connect(AC.destination); src.start(t); src.stop(t + dur);
}
var SFX = {
  lane: function () { tone(520, 0.05, 'square', 0.04); },
  turn: function () { noise(0.18, 0.12, 1800); tone(300, 0.18, 'sine', 0.06, 0, 520); },
  throwFist: function () { noise(0.12, 0.25, 3000); tone(220, 0.14, 'sawtooth', 0.06, 0, 700); },
  slideStart: function () { noise(0.5, 0.3, 2500); tone(300, 0.4, 'sawtooth', 0.05, 0, 110); },
  slowOn: function () { tone(500, 0.35, 'sine', 0.14, 0, 90); tone(900, 0.3, 'triangle', 0.08, 0.05, 1800); },
  slowOff: function () { tone(110, 0.25, 'sine', 0.12, 0, 520); },
  refill: function () { tone(880, 0.1, 'triangle', 0.08); tone(1320, 0.18, 'triangle', 0.08, 0.08); },
  brain: function () { tone(1500 + Math.random() * 900, 0.035, 'square', 0.025); },
  crash: function () { noise(0.3, 0.5, 900); tone(130, 0.25, 'square', 0.18, 0, 55); },
  punch: function () { noise(0.15, 0.5, 1500); tone(180, 0.15, 'square', 0.2, 0, 70); },
  slide: function () { noise(0.4, 0.3, 2500); tone(300, 0.35, 'sawtooth', 0.05, 0, 120); },
  thud: function () { noise(0.2, 0.6, 250); tone(80, 0.3, 'sine', 0.35, 0, 40); },
  ouch: function () { tone(700, 0.12, 'square', 0.12, 0.1, 420); tone(520, 0.3, 'square', 0.12, 0.25, 250); },
  ok: function () { tone(660, 0.14, 'triangle', 0.22); tone(990, 0.28, 'triangle', 0.22, 0.12); },
  step: function (m) { noise(0.05, 0.07 + (m - 1) * 0.06, 350 + m * 300); },
  over: function () { tone(330, 0.25, 'sawtooth', 0.14); tone(247, 0.25, 'sawtooth', 0.14, 0.25); tone(165, 0.6, 'sawtooth', 0.16, 0.5, 90); },
  done: function () { tone(523, 0.15, 'triangle', 0.2); tone(659, 0.15, 'triangle', 0.2, 0.15); tone(784, 0.35, 'triangle', 0.2, 0.3); }
};
