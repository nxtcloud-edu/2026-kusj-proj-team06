import { C, PEN, CUR, S } from '../config.js';
import { state } from '../state.js';

function ensureLiveCtx() {
  if (!state.ctx) return false;
  if (state.ctx.state === 'suspended' && !state.tutPause && !state.paused) {
    state.ctx.resume();
  }
  return true;
}

export function env(g, t, pk, dec, t0 = 0.002) {
  g.gain.cancelScheduledValues(t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(Math.max(0.0002, pk), t + t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(t0 + 0.005, dec));
}

export function nz(t, freq, q, dur, pk, out = state.DB) {
  if (!state.ctx || !out || !state.noiseBuf) return;
  const s = state.ctx.createBufferSource();
  s.buffer = state.noiseBuf;
  const f = state.ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(freq, t);
  f.Q.setValueAtTime(q, t);
  const g = state.ctx.createGain();
  env(g, t, pk, dur);
  s.connect(f).connect(g).connect(out);
  s.start(t);
  s.stop(t + dur + 0.02);
}

/* 적 격파 "콰직" (원본 HTML과 동일한 구성: 킥 + 서브 + 탐 2겹 + 노이즈 2겹 + 금속음 2겹) */
export function playCrunch() {
  if (!ensureLiveCtx() || !state.DB || state.sfxGainVal <= 0) return;
  const B = drumBus();
  if (!B) return;
  const t = state.ctx.currentTime + 0.006;
  dKick(t, B, 1.45);
  sub(t, 1.3, B);
  tom(t, 0.95, 115, B);
  tom(t + 0.04, 0.85, 82, B);
  dNz(t, 900, 0.95, 0.28, B);
  dNz(t + 0.03, 2600, 0.85, 0.22, B);
  metal(t, 0.22, 0.18, 1800, B, 0.78);
  metal(t + 0.05, 0.28, 0.14, 2900, B, 1.12);
}

/* Miss 스틱 클릭 (원본 HTML과 동일: 고역 노이즈 + 트라이앵글 틱 + 하이햇) */
export function missTick() {
  if (!ensureLiveCtx() || !state.DB || state.sfxGainVal <= 0) return;
  const B = drumBus();
  if (!B) return;
  const t = state.ctx.currentTime + 0.006;
  dNz(t, 4500, 0.28, 0.025, B);
  const o = state.ctx.createOscillator(), g = state.ctx.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(1900, t);
  o.frequency.exponentialRampToValueAtTime(1200, t + 0.03);
  dEnv(g, t, 0.2, 0.05);
  o.connect(g).connect(B);
  o.start(t);
  o.stop(t + 0.06);
  if (!(S[state.si] && S[state.si].hit === 'nometal')) metal(t + 0.045, 0.06, 0.03 * 1.1, 7000, B); // 보스전(nometal)은 금속음 없이
}

export function drum(n, id, perf, se, g, isAccent) {
  if (!ensureLiveCtx() || !state.DB || state.sfxGainVal <= 0) return;
  const now = state.ctx.currentTime;
  let t = now + 0.006;
  // 드럼 스냅 (원본과 동일): 박보다 일찍 친 입력은 최대 130ms까지 소리를 박 시각에 붙인다
  if (se < 0 && se >= -130) t = Math.max(t, now - se / 1000);
  const B = drumBus();
  if (!B) return;

  // 라운드 데이터 hit: 'hat' → 이 라운드의 타격음은 모두 하이햇 (킥·스네어·라이드 없음)
  if (S[state.si] && S[state.si].hit === 'hat') {
    hatHit(t, B, perf && !PEN(id) && id !== 'noise', (isAccent && perf) ? 1.22 : 1);
    return;
  }

  // 라운드 데이터 hit: 'nometal' → 북소리(킥·스네어·탐·노이즈)는 모두 그대로, 금속 소리(라이드 심벌·금속음)만 뺀다 (보스전)
  const noMetal = !!(S[state.si] && S[state.si].hit === 'nometal');

  // 방해 카드(불협화음, 타임업): 킥 또는 노이즈 한 겹 (Perfect보다 한 단계 낮은 레벨)
  if (PEN(id)) {
    if (n % 2 === 0) dKick(t, B, HIT_KICK);
    else dNz(t, 1500, HIT_SNARE, 0.13, B);
    return;
  }

  const lt = id === 'noise';               // 헛박은 헤비 레이어 없음
  const big = perf && !lt;                 // Perfect는 헤비 레이어 (가장 큰 소리)
  const k = (isAccent && perf) ? 1.22 : 1; // 채보 강박 Perfect
  // Perfect가 아닌 타격(Good/Normal/Bad, 헛박)은 모두 같은 레벨 = Perfect보다 한 단계(약 3dB) 낮음

  if (n % 2 === 0) {
    if (big) heavyKick(t, B, k);
    else dKick(t, B, HIT_KICK * k);
  } else {
    if (big) heavySnare(t, B, k);
    else dNz(t, 1500, HIT_SNARE * k, 0.11, B);
  }
  if (!noMetal) {
    ride(t, (big ? 1 : HIT_RIDE) * k, B);
    if (id === 'slash') metal(t, 0.2, 0.03 * (big ? 1.2 : 1) * k, 6000, B);
  }
  if (id === 'stab' && perf) dNzl(t, 3800, 0.24 * k, 0.001, 0.7, B);
  if (id === 'focus') tom(t, (big ? 0.8 : 0.6) * k, 190, B);
}

/* 하이햇 타격음 (hit: 'hat' 라운드). Perfect = 오픈 하이햇(길고 큼), 그 밖 = 클로즈 하이햇(짧고 한 단계 작음).
   금속음 6겹(metal) + 고역 노이즈 */
function hatHit(t, B, big, k = 1) {
  if (big) {
    metal(t, 0.3, 0.16 * k, 6500, B);
    dNz(t, 7500, 0.4 * k, 0.24, B);
  } else {
    metal(t, 0.07, 0.12 * k, 7000, B);
    dNz(t, 8000, 0.3 * k, 0.045, B);
  }
}

/* Perfect가 아닌 타격음의 레벨.
   Perfect 헤비 킥(합성 피크 약 1.6)과 헤비 스네어(약 1.0)는 리미터(-2.5dB, 12:1)에 눌려 출력 피크 약 -2dBFS가 된다.
   나머지는 리미터 아래에서 출력 피크 약 -5dBFS(Perfect보다 약 3dB 낮음)가 되도록 맞춘 값이다.
   (기본 효과음 80%에서 버스 총 배율 ≈ 1.0 기준) */
const HIT_KICK = 0.62;   // dKick 피크 = 0.9 × 0.62 ≈ 0.56
const HIT_SNARE = 0.56;  // 노이즈 피크 ≈ 0.56
const HIT_RIDE = 0.75;

/* 타이틀 섬광의 천둥소리 (합성): 고역 "쩍" 크랙 + 저음 붐 + 4초 동안 굴러가는 럼블 2겹 */
export function thunder() {
  if (!ensureLiveCtx() || !state.DB || !state.noiseBuf) return;
  const c = state.ctx, t = c.currentTime + 0.01;
  const out = c.createGain();
  out.gain.value = 0.9;
  out.connect(state.DB);

  // 1) 크랙: 밝은 노이즈 한 방
  const s1 = c.createBufferSource();
  s1.buffer = state.noiseBuf;
  const hp = c.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 1600;
  const g1 = c.createGain();
  g1.gain.setValueAtTime(0.0001, t);
  g1.gain.exponentialRampToValueAtTime(0.85, t + 0.006);
  g1.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
  s1.connect(hp).connect(g1).connect(out);
  s1.start(t);
  s1.stop(t + 0.45);

  // 2) 붐: 낮게 떨어지는 사인
  const o = c.createOscillator(), go = c.createGain();
  o.frequency.setValueAtTime(70, t);
  o.frequency.exponentialRampToValueAtTime(28, t + 1.2);
  go.gain.setValueAtTime(0.0001, t);
  go.gain.exponentialRampToValueAtTime(0.9, t + 0.02);
  go.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
  o.connect(go).connect(out);
  o.start(t);
  o.stop(t + 1.5);

  // 3) 럼블: 저역 통과 노이즈가 흔들리며 길게 사라짐 (두 번째 겹은 조금 늦게 굴러옴)
  const roll = (t0, peak, dur, f0) => {
    const s = c.createBufferSource();
    s.buffer = state.noiseBuf;
    s.loop = true;
    s.playbackRate.value = 0.55;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(f0, t0);
    lp.frequency.exponentialRampToValueAtTime(110, t0 + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + 0.08);
    g.gain.exponentialRampToValueAtTime(peak * 0.45, t0 + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    const wob = c.createGain();
    wob.gain.value = 0.75;
    const lfo = c.createOscillator(), lg = c.createGain();
    lfo.frequency.value = 2.7 + Math.random() * 1.5;
    lg.gain.value = 0.25;
    lfo.connect(lg).connect(wob.gain);
    s.connect(lp).connect(g).connect(wob).connect(out);
    s.start(t0);
    s.stop(t0 + dur + 0.05);
    lfo.start(t0);
    lfo.stop(t0 + dur + 0.05);
  };
  roll(t, 1.1, 4.2, 1000);
  roll(t + 0.85, 0.55, 3.2, 600);
}

/* 인트로 2컷: 평화로운 새소리 (합성). 산들바람 + 새 두 종류의 지저귐을 dur초 동안 흩뿌린다.
   반환값 stop()을 부르면 0.3초에 걸쳐 꺼진다. */
export function birds(dur = 3.6) {
  if (!ensureLiveCtx() || !state.DB || !state.noiseBuf) return () => {};
  const c = state.ctx, t0 = c.currentTime + 0.03;
  const out = c.createGain();
  out.gain.value = 1;
  out.connect(state.DB);

  // 바람: 아주 작은 저역 노이즈
  const w = c.createBufferSource();
  w.buffer = state.noiseBuf;
  w.loop = true;
  const wl = c.createBiquadFilter();
  wl.type = 'lowpass';
  wl.frequency.value = 450;
  const wg = c.createGain();
  wg.gain.setValueAtTime(0.0001, t0);
  wg.gain.exponentialRampToValueAtTime(0.05, t0 + 0.6);
  wg.gain.setValueAtTime(0.05, t0 + dur - 0.6);
  wg.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  w.connect(wl).connect(wg).connect(out);
  w.start(t0);
  w.stop(t0 + dur + 0.05);

  const chirp = (t, f0, f1, f2, len, vol, pan) => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.linearRampToValueAtTime(f1, t + len * 0.45);
    o.frequency.linearRampToValueAtTime(f2, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    let node = g;
    if (c.createStereoPanner) {
      const p = c.createStereoPanner();
      p.pan.value = pan;
      g.connect(p);
      node = p;
    }
    o.connect(g);
    node.connect(out);
    o.start(t);
    o.stop(t + len + 0.02);
  };
  const r = (a, b) => a + Math.random() * (b - a);
  // 새 A: "삐-익" 두세 번 / 새 B: 높고 빠른 떨림
  for (let k = 0; k < 6; k++) {
    let t = t0 + r(0.2, dur - 0.5);
    const pan = r(-0.7, 0.7), base = r(2600, 3400);
    const n = 2 + (Math.random() * 2 | 0);
    for (let i = 0; i < n; i++, t += r(0.09, 0.14)) chirp(t, base, base * 1.35, base * 0.9, 0.075, 0.11, pan);
  }
  for (let k = 0; k < 3; k++) {
    let t = t0 + r(0.4, dur - 0.7);
    const pan = r(-0.8, 0.8), base = r(4200, 5000);
    for (let i = 0; i < 6; i++, t += 0.045) chirp(t, base, base * 1.12, base, 0.035, 0.07, pan);
  }
  return () => {
    const now = c.currentTime;
    out.gain.cancelScheduledValues(now);
    out.gain.setValueAtTime(out.gain.value, now);
    out.gain.linearRampToValueAtTime(0.0001, now + 0.3);
  };
}

/* 인트로 9컷: 캐릭터가 한 명씩 켜질 때의 절도 있는 타격 (킥 + 스네어 한 방) */
export function introHit() {
  if (!ensureLiveCtx() || !state.DB) return;
  const B = drumBus();
  if (!B) return;
  const t = state.ctx.currentTime + 0.006;
  dKick(t, B, 0.9);
  dNz(t, 1500, 0.42, 0.14, B);
  tom(t, 0.35, 130, B);
}

/* 타이틀 버튼 효과음 (마우스 올리기·클릭 공통, 같은 소리 하나): 짧은 림샷 + 작은 킥 */
let lastUi = 0;
export function uiDrum() {
  if (!ensureLiveCtx() || !state.DB || state.sfxGainVal <= 0) return;
  const B = drumBus();
  if (!B) return;
  const now = state.ctx.currentTime;
  if (now - lastUi < 0.05) return; // 커서를 빠르게 훑을 때 겹쳐 쌓이지 않게
  lastUi = now;
  const t = now + 0.006;
  dKick(t, B, 0.35);
  dNz(t, 1900, 0.34, 0.07, B);
  const o = state.ctx.createOscillator(), g = state.ctx.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(420, t);
  o.frequency.exponentialRampToValueAtTime(210, t + 0.05);
  dEnv(g, t, 0.32, 0.07);
  o.connect(g).connect(B);
  o.start(t);
  o.stop(t + 0.09);
}

/* ===== 원본 HTML의 드럼 합성 (heavyKick, heavySnare, ride, metal 등) ===== */

// 드럼 버스 게인. 기본 슬라이더 80%에서 출력 배율 = 1.2 × 0.8 × post 1.05 ≈ 1.0 (합성 레벨 그대로 출력).
// 배경음(스템)은 pre 0.86 → 컴프레서 → post 1.05로 나가므로, 이 값이 낮으면 타격음이 묻힌다.
// 원본의 리버브 센드(0.12, 리턴 0.5)도 이 버스에 붙인다.
const DRUM_BUS_GAIN = 1.2;
function drumBus() {
  const ctx = state.ctx;
  if (!ctx || !state.DB || !state.noiseBuf) return null;
  if (state.DRB && state.DRB.context === ctx) return state.DRB;
  const bus = ctx.createGain();
  bus.gain.value = DRUM_BUS_GAIN;
  bus.connect(state.DB);
  const len = Math.floor(ctx.sampleRate * 1.7);
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
  }
  const cv = ctx.createConvolver();
  cv.buffer = ir;
  const send = ctx.createGain();
  send.gain.value = 0.12 * 0.5;
  bus.connect(send);
  send.connect(cv);
  cv.connect(state.DB);
  state.DRB = bus;
  return bus;
}

function dEnv(g, t, v, d) {
  g.gain.setValueAtTime(Math.max(0.0001, v), t);
  g.gain.exponentialRampToValueAtTime(0.001, t + d);
}

function dKick(t, d, v = 1) {
  const c = state.ctx, o = c.createOscillator(), g = c.createGain();
  o.frequency.setValueAtTime(150, t);
  o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
  dEnv(g, t, 0.9 * v, 0.18);
  o.connect(g).connect(d);
  o.start(t);
  o.stop(t + 0.2);
}

function tom(t, v, f, d) {
  const c = state.ctx, o = c.createOscillator(), g = c.createGain();
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(f / 2, t + 0.15);
  dEnv(g, t, 0.6 * v, 0.25);
  o.connect(g).connect(d);
  o.start(t);
  o.stop(t + 0.27);
}

function dNz(t, hz, v, du, d) {
  const c = state.ctx, s = c.createBufferSource();
  s.buffer = state.noiseBuf;
  const f = c.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = hz;
  const g = c.createGain();
  dEnv(g, t, v, du);
  s.connect(f).connect(g).connect(d);
  s.start(t);
  s.stop(t + du + 0.02);
}

function dNzl(t, hz, v0, v1, du, d) {
  const c = state.ctx, s = c.createBufferSource();
  s.buffer = state.noiseBuf;
  s.loop = true;
  const f = c.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.setValueAtTime(hz, t);
  const g = c.createGain();
  g.gain.setValueAtTime(Math.max(v0, 0.0001), t);
  g.gain.exponentialRampToValueAtTime(Math.max(v1, 0.0001), t + du);
  s.connect(f).connect(g).connect(d);
  s.start(t);
  s.stop(t + du + 0.05);
}

const MET = [263, 400, 421, 474, 587, 845];
function metal(t, du, v, hp, d, m = 1) {
  const c = state.ctx, f = c.createBiquadFilter(), g = c.createGain();
  f.type = 'highpass';
  f.frequency.value = hp;
  dEnv(g, t, v, du);
  f.connect(g);
  g.connect(d);
  MET.forEach(fr => {
    const o = c.createOscillator();
    o.type = 'square';
    o.frequency.value = fr * m;
    o.connect(f);
    o.start(t);
    o.stop(t + du + 0.02);
  });
}

function ride(t, v, d) {
  metal(t, 0.45, 0.045 * v, 4500, d, 1.3);
  dNz(t, 5200, 0.1 * v, 0.03, d);
}

function sub(t, v, d) {
  const c = state.ctx, o = c.createOscillator(), g = c.createGain();
  o.frequency.setValueAtTime(66, t);
  o.frequency.exponentialRampToValueAtTime(38, t + 0.38);
  dEnv(g, t, 0.8 * v, 0.45);
  o.connect(g).connect(d);
  o.start(t);
  o.stop(t + 0.48);
}

function heavyKick(t, d, k = 1) {
  dKick(t, d, 1.2 * k);
  sub(t, 1 * k, d);
  dNz(t, 3500, 0.2 * k, 0.02, d);
  tom(t, 0.35 * k, 120, d);
}

function heavySnare(t, d, k = 1) {
  dNz(t, 1400, 0.5 * k, 0.2, d);
  const c = state.ctx, o = c.createOscillator(), g = c.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(230, t);
  o.frequency.exponentialRampToValueAtTime(150, t + 0.12);
  dEnv(g, t, 0.5 * k, 0.16);
  o.connect(g).connect(d);
  o.start(t);
  o.stop(t + 0.18);
  dNz(t + 0.01, 1000, 0.22 * k, 0.12, d);
  tom(t, 0.4 * k, 140, d);
}

export function finStatus() {
  if (!state.roundStems || !state.roundStems.length) return '대기';
  const parts = [];
  for (let i = 0; i < S.length; i++) {
    const r = state.roundStems[i];
    const ok = r && r.bufs ? r.bufs.filter(Boolean).length : 0;
    parts.push('R' + (i + 1) + (r && r.finBuf ? '★' : '') + ':' + ok + '/6');
  }
  return '스테이지 ' + CUR.no + ' · ' + parts.join(' ');
}