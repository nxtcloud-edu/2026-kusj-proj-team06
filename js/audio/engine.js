import { $, CUR, S, TH, LAYER_GRACE } from '../config.js';
import { state } from '../state.js';
import { stopPreview, stopFinaleAudio, stopStemsAt } from './stem.js';

let latInit = false;

/* 출력 지연 측정: 출력 타임스탬프로 측정해 평활화, 실패하면 outputLatency + baseLatency */
export function updLat() {
  const c = state.ctx;
  if (!c || c.state !== 'running') return;
  let est = NaN;
  if (typeof c.getOutputTimestamp === 'function') {
    const ts = c.getOutputTimestamp();
    if (ts && ts.contextTime > 0 && ts.performanceTime > 0) {
      const heardNow = ts.contextTime + (performance.now() - ts.performanceTime) / 1000;
      est = c.currentTime - heardNow;
    }
  }
  if (!(isFinite(est) && est >= 0 && est < 0.5)) {
    est = (c.outputLatency || 0) + (c.baseLatency || 0);
  }
  if (!isFinite(est)) return;
  if (!latInit) {
    state.latEst = est;
    latInit = true;
  } else {
    state.latEst += (est - state.latEst) * 0.05;
  }
}

/* 소리가 실제로 들리는 시각 (박 진행·판정 기준) */
export function hT() {
  return state.ctx.currentTime - state.latEst;
}

/* 화면 표시 시각: 링 타이밍 슬라이더는 화면에만 적용 (−면 링이 먼저 도착) */
export function vT() {
  return hT() - state.lat / 1000;
}

/* 입력 이벤트(performance.now 기준 timeStamp)를 "들리는 시각" 기준으로 변환 */
export function evT(ts) {
  // 원본과 같이: 이벤트 시각이 이상하면(음수 또는 0.25초 초과) 지금 시각을 쓴다
  let ago = (typeof ts === 'number' && isFinite(ts)) ? (performance.now() - ts) / 1000 : 0;
  if (ago < 0 || ago > 0.25) ago = 0;
  return hT() - ago;
}

/* 박 n에서 유예가 남아 있는 가장 높은 레이어 단계. 모두 끝났으면 -1 (L0도 꺼짐, L5만 재생).
   layerSup[k] = 레이어 k를 마지막으로 받쳐 준 타격의 박 번호 (battle.js의 play에서 갱신). */
function supportedLevel(n) {
  const sup = state.layerSup || [];
  let l = -1;
  for (let k = 0; k < TH.length; k++) {
    if (sup[k] != null && n - sup[k] <= LAYER_GRACE[k]) l = k;
  }
  return l;
}

/* 박 스케줄: 박마다 레이어 단계를 정해 예약한다.
   - 준비·연습 구간: 마디 첫 박마다 풀 편성(4)에서 계단식으로 내려가 플레이어 차례 첫 박에 L0만 남는다.
   - 그 뒤: 유예가 끝난 레이어는 그 박에 서서히(시정수 0.12초) 꺼진다. 위 레이어일수록 유예가 짧아
     입력이 끊기면 L4 → L3 → … → L0 순으로 한 박씩 줄어든다.
     새로 켜지는 레이어는 마디 첫 박에 들어온다(시정수 0.03초). 무음(-1)에서 L0 복귀만은 바로 들어온다. */
export function sched(n, t, trk) {
  if (!state.ctx || trk !== state.trk || state.mode !== 'battle' || !state.LG.length) return;
  const cur = state.mlvl;
  let next;
  const offB = trk.offBeat != null ? trk.offBeat : trk.off; // 준비·연습이 끝나는 박 (노트 사이클 모드에서도 박 단위)
  if (offB > 0 && n <= offB) {
    if (n % 4 !== 0 && n !== offB) return;
    const top = TH.length - 1;
    next = Math.ceil(top * (offB - n) / offB);
  } else {
    next = supportedLevel(n);
    if (next > cur && n % 4 !== 0) {
      if (cur >= 0) return;
      next = 0;
    }
  }
  if (next === cur) return;
  const tc = next > cur ? 0.03 : 0.12;
  state.LG.forEach((g, i) => {
    g.gain.cancelScheduledValues(t);
    g.gain.setTargetAtTime(i <= next ? 1 : 0, t, tc);
  });
  state.mlvl = next;
  state.lvQ.push([t, next]);
}

export function buildMix() {
  const ctx = state.ctx;
  const pre = ctx.createGain();
  pre.gain.value = 0.86;

  const cp = ctx.createDynamicsCompressor();
  cp.threshold.value = -18;
  cp.knee.value = 18;
  cp.ratio.value = 5;
  cp.attack.value = 0.003;
  cp.release.value = 0.16;

  const post = ctx.createGain();
  post.gain.value = 1.05;

  const lim = ctx.createDynamicsCompressor();
  lim.threshold.value = -2.5;
  lim.knee.value = 3;
  lim.ratio.value = 12;
  lim.attack.value = 0.001;
  lim.release.value = 0.08;

  state.MG = ctx.createGain();
  state.MG.gain.value = state.muted ? 0 : state.masterVol;

  pre.connect(cp);
  cp.connect(post);

  state.LG = [];
  for (let i = 0; i < 5; i++) {
    const g = ctx.createGain();
    g.gain.value = i === 0 ? 1 : 0;
    g.connect(pre);
    state.LG.push(g);
  }
  // 가이드 드럼 버스(단일 게인 노드)
  state.DG = ctx.createGain();
  state.DG.gain.value = state.guideGainVal;
  state.DG.connect(pre);

  // 타격 효과음 버스(DB)는 멀티스템 컴프레서(cp)를 거치지 않고 post 출력단으로 직접 연결해
  // 풀 편성 재생 중에도 어택이 눌리거나 씹히는 현상을 방지합니다.
  state.DB = ctx.createGain();
  state.DB.gain.value = state.sfxGainVal;
  state.DB.connect(post);

  post.connect(lim);
  lim.connect(state.MG);
  state.MG.connect(ctx.destination);
}

export async function ensureAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!state.ctx) {
    state.ctx = new AC();
    const sr = state.ctx.sampleRate;
    state.noiseBuf = state.ctx.createBuffer(1, sr * 1.5, sr);
    const d = state.noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    buildMix();
  }
  if (state.ctx.state === 'suspended') {
    await state.ctx.resume();
  }
}

export function applyVol(v) {
  state.masterVol = Math.max(0, Math.min(1, v));
  if (state.MG && state.ctx) {
    state.MG.gain.setTargetAtTime(state.muted ? 0 : state.masterVol, state.ctx.currentTime, 0.015);
  }
  const el = $('volv');
  if (el) el.textContent = Math.round(state.masterVol * 100) + '%';
  const sl = $('vol');
  if (sl && Math.abs(parseFloat(sl.value) - state.masterVol) > 0.005) sl.value = state.masterVol;
}

export function applySfxVol(v, uiCallbacks = {}) {
  state.sfxGainVal = Math.max(0, Math.min(1.5, v));
  if (state.DB && state.ctx) {
    state.DB.gain.setTargetAtTime(state.sfxGainVal, state.ctx.currentTime, 0.012);
  }
  const el = $('sfxv');
  if (el) el.textContent = Math.round(state.sfxGainVal * 100) + '%';
  const sl = $('sfxvol');
  if (sl && Math.abs(parseFloat(sl.value) - state.sfxGainVal) > 0.005) sl.value = state.sfxGainVal;
  if (state.sfxGainVal <= 0.001) stopPreview(false, uiCallbacks);
}

export function toggleMute(uiCallbacks = {}) {
  state.muted = !state.muted;
  if (state.MG && state.ctx) {
    state.MG.gain.setTargetAtTime(state.muted ? 0 : state.masterVol, state.ctx.currentTime, 0.015);
  }
  const b = $('mute');
  if (b) b.textContent = state.muted ? '음소거 해제' : '음소거';
  if (state.muted) {
    stopPreview(false, uiCallbacks);
    stopFinaleAudio(0.02);
  }
}

export function setBpm(v) {
  const n = Math.max(60, Math.min(180, Math.round(Number(v) || 120)));
  if (!state.customBpms) state.customBpms = S.map(s => s.bpm);
  state.customBpms[state.si] = n;
  const bi = $('bpmi');
  if (bi) bi.value = n;
  const bv = $('bpmv');
  if (bv) bv.textContent = n + ' BPM';
  if (state.trk && state.ctx && state.trk.si === state.si) {
    const now = state.ctx.currentTime;
    const curBeat = (now - state.trk.t0) / state.trk.dur;
    const newDur = 60 / n;
    state.trk.t0 = now - curBeat * newDur;
    state.trk.dur = newDur;
  }
}

export function resetBpm() {
  const def = S[state.si].bpm;
  if (state.customBpms) state.customBpms[state.si] = def;
  setBpm(def);
}

export function syncBpmUi() {
  const cur = (state.customBpms && state.customBpms[state.si]) || S[state.si].bpm;
  const bi = $('bpmi');
  if (bi) bi.value = cur;
  const bv = $('bpmv');
  if (bv) bv.textContent = cur + ' BPM';
  const bl = $('bpml');
  if (bl) bl.textContent = '스테이지 ' + CUR.no + ' · ' + S[state.si].n.split(':')[0] + ' BPM';
}

export function panicMute() {
  if (!state.ctx) return;
  const now = state.ctx.currentTime;
  stopStemsAt(now, 0.015);
  stopFinaleAudio(0.01);
  if (state.trk) state.trk.stopAt = now;
}