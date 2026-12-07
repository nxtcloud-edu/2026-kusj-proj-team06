import { $, S } from '../config.js';
import { state, hasAnyStem, hasCustomFinale, activeBpm } from '../state.js';

export function getStemLoopSpec(roundIdx, dur) {
  const st = state.roundStems[roundIdx];
  const anyBuf = st.bufs.find(Boolean);
  const chart = st.chart;
  if (!anyBuf) {
    if (chart) return { initPos: chart.loopStartSec, loopStart: chart.loopStartSec, loopEnd: chart.loopEndSec, maxDur: chart.loopEndSec };
    return { initPos: 0, loopStart: 0, loopEnd: 16, maxDur: 16 };
  }
  const maxDur = anyBuf.duration;
  const barDur = dur * 4;
  if (chart) {
    const lStart = Math.max(0, Math.min(maxDur - 0.2, chart.loopStartSec));
    const lEnd = Math.max(lStart + 0.2, Math.min(maxDur, chart.loopEndSec));
    const initPos = Math.min(Math.max(0, +($('roff' + roundIdx)?.value) || lStart), lEnd - 0.05);
    return { initPos, loopStart: lStart, loopEnd: lEnd, maxDur };
  }
  const initPos = Math.min(Math.max(0, +($('roff' + roundIdx)?.value) || 0), Math.max(0, maxDur - barDur));
  let lStart = Math.max(0, +($('rloop0_' + roundIdx)?.value) || 0);
  const anchored = initPos > 0;
  if (lStart >= maxDur - barDur) lStart = anchored ? initPos : 0;
  // 시작 위치(1박)를 정했으면 루프 시작도 그 박 격자에 맞춘다 (가장 가까운 박). 그래야 루프를 돈 뒤에도 박이 어긋나지 않는다
  if (anchored) {
    lStart = initPos + Math.round((lStart - initPos) / dur) * dur;
    if (lStart < 0) lStart += Math.ceil(-lStart / dur - 1e-9) * dur;
  }
  let rawEnd = +($('rloop1_' + roundIdx)?.value) || 0;
  if (rawEnd <= lStart + barDur) rawEnd = Math.max(lStart + barDur, maxDur - barDur);
  rawEnd = Math.min(rawEnd, maxDur - 0.15);
  const beats = Math.max(4, Math.round((rawEnd - lStart) / dur));
  let lEnd = lStart + beats * dur;
  if (lEnd > maxDur - 0.05) lEnd = lStart + Math.max(4, Math.floor((maxDur - 0.05 - lStart) / dur)) * dur;
  return { initPos, loopStart: lStart, loopEnd: Math.max(lStart + dur, lEnd), maxDur };
}

export function spawnStemBatch(roundIdx, whenCtx, offsetSec, fadeInSec) {
  const ctx = state.ctx;
  const st = state.roundStems[roundIdx];
  if (!st || !hasAnyStem(roundIdx) || !ctx) return [];
  const t = Math.max(ctx.currentTime, whenCtx);
  const created = [];
  st.bufs.forEach((buf, layerIdx) => {
    if (!buf) return;
    const s = ctx.createBufferSource();
    s.buffer = buf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(1.0, t + Math.max(0.02, fadeInSec));
    s.connect(g);
    g.connect(layerIdx < 5 ? state.LG[layerIdx] : state.DG);
    const pos = offsetSec < buf.duration - 0.1 ? offsetSec : 0;
    s.start(t, pos);
    created.push({ src: s, gain: g });
  });
  return created;
}

export function fadeOutBatch(batch, startCtx, endCtx, targetRate) {
  const ctx = state.ctx;
  if (!batch || !batch.length || !ctx) return;
  const t0 = Math.max(ctx.currentTime, startCtx);
  const t1 = Math.max(t0 + 0.02, endCtx);
  batch.forEach(({ src, gain }) => {
    try {
      if (targetRate && Math.abs(targetRate - 1) > 0.005) {
        src.playbackRate.setValueAtTime(1.0, t0);
        src.playbackRate.linearRampToValueAtTime(targetRate, t1);
      }
      gain.gain.setValueAtTime(1.0, t0);
      gain.gain.linearRampToValueAtTime(0.0001, t1);
      src.stop(t1 + 0.03);
    } catch (_) {}
  });
}

export function warpAndCrossfadeStems(startFadeCtx, endFadeCtx, targetRate) {
  state.stemLoop = null;
  const list = state.activeStemNodes;
  state.activeStemNodes = [];
  fadeOutBatch(list, startFadeCtx, endFadeCtx, targetRate);
}

export function stopStemsAt(whenCtx, fadeSec) {
  if (!state.ctx) return;
  const t0 = Math.max(state.ctx.currentTime, whenCtx);
  warpAndCrossfadeStems(t0, t0 + Math.max(0.02, fadeSec), 1.0);
}

export function stopFinaleAudio(fadeSec = 0.04) {
  if (!state.ctx || !state.activeFinaleNodes.length) return;
  const t0 = state.ctx.currentTime;
  const list = state.activeFinaleNodes;
  state.activeFinaleNodes = [];
  fadeOutBatch(list, t0, t0 + Math.max(0.02, fadeSec), 1.0);
}

export function startRoundStems(roundIdx, whenCtx, dur, fadeInSec = 0.04) {
  if (!hasAnyStem(roundIdx) || !state.ctx) return false;
  const spec = getStemLoopSpec(roundIdx, dur);
  const t = Math.max(state.ctx.currentTime, whenCtx);
  state.activeStemNodes = spawnStemBatch(roundIdx, t, spec.initPos, fadeInSec);
  const firstSpan = Math.max(dur, spec.loopEnd - spec.initPos);
  state.stemLoop = {
    roundIdx,
    initPos: spec.initPos,
    loopStart: spec.loopStart,
    loopEnd: spec.loopEnd,
    loopDur: Math.max(0.1, spec.loopEnd - spec.loopStart),
    nextSwitchCtx: t + firstSpan,
    dur
  };
  return true;
}

export function tickStemLoop() {
  const ctx = state.ctx;
  const stemLoop = state.stemLoop;
  if (!stemLoop || !ctx) return;
  if (ctx.currentTime + 0.45 >= stemLoop.nextSwitchCtx) {
    const sw = stemLoop.nextSwitchCtx;
    const xfade = Math.min(0.28, stemLoop.dur * 0.5);
    const oldBatch = state.activeStemNodes;
    fadeOutBatch(oldBatch, sw - xfade * 0.5, sw + xfade * 0.5, 1.0);
    state.activeStemNodes = spawnStemBatch(stemLoop.roundIdx, sw - xfade * 0.5, Math.max(0, stemLoop.loopStart - xfade * 0.5), xfade);
    stemLoop.nextSwitchCtx = sw + (stemLoop.loopEnd - stemLoop.loopStart);
  }
}

/* 피날레 재생 구간 계산 (재생과 패널 표시가 함께 사용)
   - 소스 우선순위: 전용 피날레 음원 → 멀티스템 엔딩 → 없음(무음 0.6초)
   - roundStems[r].finFix = { start, len } 가 있으면(config.js STAGE1_AUDIO의 finale.start / finale.len)
     패널 입력칸·자동 계산 대신 그 값으로 고정한다. len 0 = 파일 끝까지. */
export function finaleWindow(roundIdx, dur) {
  const st = state.roundStems[roundIdx];
  const fix = st.finFix || {};
  const fixed = fix.start != null || fix.len != null;
  if (st.finBuf) {
    const maxD = st.finBuf.duration;
    let start = fix.start != null ? fix.start : Math.max(0, +($('rfin_off_' + roundIdx)?.value) || 0);
    start = Math.max(0, start);
    if (start >= maxD - 0.1) start = 0;
    const req = fix.len != null ? fix.len : (+($('rfin_len_' + roundIdx)?.value) || 0);
    const avail = maxD - start;
    return { kind: 'custom', start, len: req > 0 ? Math.min(req, avail) : avail, fixed };
  }
  if (st.bufs.some(Boolean)) {
    const spec = getStemLoopSpec(roundIdx, dur);
    let start, len;
    if (fix.start != null) {
      start = Math.min(Math.max(0, fix.start), Math.max(0, spec.maxDur - 0.1));
      len = spec.maxDur - start;
    } else {
      start = spec.loopEnd;
      const rem = spec.maxDur - start;
      if (rem > 0.35) {
        len = rem;
      } else {
        start = Math.max(0, spec.maxDur - Math.min(3.0, spec.maxDur * 0.25));
        len = Math.max(1.2, spec.maxDur - start);
      }
    }
    if (fix.len > 0) len = Math.min(fix.len, Math.max(0.05, spec.maxDur - start));
    return { kind: 'stem', start, len, fixed };
  }
  return { kind: 'none', start: 0, len: 0.6, fixed: false };
}

/* ===== 루프 확인용 플레이어 (스템 패널) =====
   전투 없이 라운드 스템을 게임과 같은 규칙(getStemLoopSpec, 같은 크로스페이드 루프)으로 재생한다.
   from = 시작 파일 위치(초, null이면 패널의 시작 위치). opts.all = L0~L4 모두 켜기, opts.metro = BPM 메트로놈,
   opts.onTick({pos, n, spec}) = 30ms마다 현재 파일 위치·반복 횟수 알림, opts.onStop() */
let lpv = null;
export const loopPreviewRound = () => (lpv ? lpv.r : -1);

function lpPosAt(T) {
  const { t0, from, spec } = lpv;
  const p = from + (T - t0), L = spec.loopEnd - spec.loopStart;
  if (p < spec.loopEnd) return { pos: p, n: 0 };
  const k = Math.floor((p - spec.loopEnd) / L);
  return { pos: spec.loopStart + (p - spec.loopEnd) - k * L, n: k + 1 };
}
/* T 이후 첫 박의 오디오 시각. 박 격자는 시작 위치(anchor = 1박)를 정한 그 반복 회차(anchorN)에서는 anchor 기준, 그 밖에는 루프 시작 기준.
   시작 위치 이전에는 박을 세지 않는다 (첫 박 = 시작 위치) */
function lpNextBeat(T) {
  const { spec, dur } = lpv, { pos, n } = lpPosAt(T);
  const org = n === lpv.anchorN ? lpv.anchor : spec.loopStart;
  const k = Math.max(0, Math.ceil((pos - org - 1e-6) / dur));
  const fp = org + k * dur;
  if (fp >= spec.loopEnd - 1e-6) return { t: T + (spec.loopEnd - pos), bar: true }; // 루프 시작으로 돌아가는 순간
  return { t: T + (fp - pos), bar: ((k % 4) + 4) % 4 === 0 };
}
function lpClick(t, bar, soft) {
  const c = state.ctx, o = c.createOscillator(), g = c.createGain();
  o.type = 'square';
  o.frequency.value = soft ? 800 : bar ? 1600 : 1050; // soft = 더블 타임 반 박
  g.gain.setValueAtTime(soft ? 0.06 : bar ? 0.16 : 0.09, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
  o.connect(g).connect(state.DB || c.destination);
  o.start(t);
  o.stop(t + 0.04);
}
/* 음원 위치 pos의 마디 번호 (시작 위치 = 마디 1) */
const lpBar = pos => Math.floor((pos - lpv.anchor) / (4 * lpv.dur) + 1e-3) + 1;
function lpTick() {
  if (!lpv || !state.ctx) return;
  const now = state.ctx.currentTime;
  if (lpv.metro) {
    if (lpv.ck == null || lpv.ck < now - 0.05) lpv.ck = lpNextBeat(Math.max(now, lpv.t0)).t;
    let guard = 0;
    while (lpv.ck < now + 0.2 && guard++ < 16) {
      const nb = lpNextBeat(lpv.ck - 0.0005);
      lpClick(lpv.ck, nb.bar);
      const next = lpNextBeat(lpv.ck + 0.002).t;
      // 더블 타임 마디: 반 박 뒤에 작은 클릭 하나 더 (마디 번호 = 시작 위치 기준, 루프를 돌아도 같음)
      if (lpv.isDouble && lpv.isDouble(lpBar(lpPosAt(lpv.ck + 0.001).pos)) && lpv.ck + lpv.dur / 2 < next - 0.01) lpClick(lpv.ck + lpv.dur / 2, false, true);
      lpv.ck = next;
    }
  } else lpv.ck = null;
  // 표시는 지금 귀에 들리는 위치 기준 (출력 지연만큼 이전)
  const heard = now - (state.latEst || 0);
  if (lpv.onTick && heard >= lpv.t0) lpv.onTick({ ...lpPosAt(heard), spec: lpv.spec });
}

export function startLoopPreview(r, from, opts = {}) {
  const ctx = state.ctx;
  if (!ctx || !hasAnyStem(r)) return false;
  stopLoopPreview();
  clearFinTimers();
  stopFinaleAudio(0.02);
  stopStemsAt(ctx.currentTime, 0.03);
  const dur = 60 / activeBpm(r), spec = getStemLoopSpec(r, dur);
  const f = from == null ? spec.initPos : Math.max(0, Math.min(from, spec.loopEnd - 0.05));
  const t = ctx.currentTime + 0.08;
  state.LG.forEach((g, i) => {
    g.gain.cancelScheduledValues(ctx.currentTime);
    g.gain.setTargetAtTime(i === 0 || opts.all ? 1 : 0, ctx.currentTime, 0.02);
  });
  state.activeStemNodes = spawnStemBatch(r, t, f, 0.02);
  state.stemLoop = {
    roundIdx: r, initPos: f, loopStart: spec.loopStart, loopEnd: spec.loopEnd,
    loopDur: Math.max(0.1, spec.loopEnd - spec.loopStart), nextSwitchCtx: t + Math.max(0.05, spec.loopEnd - f), dur
  };
  lpv = { r, t0: t, from: f, spec, dur, anchor: spec.initPos, anchorN: 0, metro: !!opts.metro, isDouble: opts.isDouble, onTick: opts.onTick, onStop: opts.onStop, ck: null };
  lpv.iv = setInterval(lpTick, 30);
  return true;
}
/* 일시정지용: 지금 들리는 파일 위치(초). 재생 중이 아니면 null */
export function loopPreviewHeardPos() {
  if (!lpv || !state.ctx) return null;
  return lpPosAt(Math.max(lpv.t0, state.ctx.currentTime - (state.latEst || 0))).pos;
}
/* 루프 확인 재생 중, 오디오 시각 T에 들리던 파일 위치 { pos, n } (재생 중이 아니면 null) */
export function loopPreviewPosAt(T) {
  return lpv && T >= lpv.t0 ? lpPosAt(T) : null;
}
/* 탭으로 정한 시작 위치(1박)부터 메트로놈이 박을 세게 한다 (음악은 끊지 않음) */
export function setLoopPreviewAnchor(pos, n = 0) {
  if (!lpv) return;
  lpv.anchor = pos;
  lpv.anchorN = n;
  lpv.metro = true;
  lpv.ck = null;
}
export function setLoopPreviewMetro(on) {
  if (lpv) lpv.metro = !!on;
}
export function setLoopPreviewLayers(all) {
  if (!lpv || !state.ctx) return;
  state.LG.forEach((g, i) => { if (i) g.gain.setTargetAtTime(all ? 1 : 0, state.ctx.currentTime, 0.02); });
}
export function stopLoopPreview() {
  if (!lpv) return;
  const cb = lpv.onStop;
  clearInterval(lpv.iv);
  lpv = null;
  if (state.ctx) {
    stopStemsAt(state.ctx.currentTime, 0.05);
    state.LG.forEach((g, i) => g.gain.setTargetAtTime(i === 0 ? 1 : 0, state.ctx.currentTime, 0.05));
  }
  state.mlvl = 0;
  if (cb) cb();
}

export function clearFinTimers() {
  state.finTimers.forEach(clearTimeout);
  state.finTimers = [];
}

export function updatePreviewBtns() {
  S.forEach((_, r) => {
    const b = $('finprev_' + r);
    if (!b) return;
    const active = state.previewingRound === r;
    b.classList.toggle('playing', active);
    b.textContent = active ? '■ 정지' : '▶ 피날레 미리듣기';
  });
}

export function playRoundFinale(roundIdx, opts, callbacks) {
  const { ov, jd, render, setMus } = callbacks;
  const isPreview = !!(opts && opts.preview);
  const onComplete = opts && opts.onComplete;
  const prevMode = state.mode;
  const ctx = state.ctx;

  clearFinTimers();
  stopFinaleAudio(0.03);
  if (isPreview) {
    stopStemsAt(ctx.currentTime, 0.04);
    state.previewingRound = roundIdx;
    updatePreviewBtns();
  } else {
    ov();
  }

  state.mode = 'finale';
  const s = S[roundIdx] || S[0];
  const bpm = activeBpm(roundIdx), dur = 60 / bpm;
  const now = ctx.currentTime + 0.03;

  // 피날레는 L0~L4 모두 켬 (L0이 유예로 꺼져 있었어도 다시 켬. 전용 피날레 음원은 L0 채널로 나감)
  state.LG.forEach(g => {
    g.gain.cancelScheduledValues(ctx.currentTime);
    g.gain.setTargetAtTime(1, now, 0.03);
  });
  state.lvQ = [];
  state.mlvl = 4;

  const win = finaleWindow(roundIdx, dur);
  let finDuration = win.len;
  let sourceLabel = '';
  const fixTag = win.fixed ? ', 고정' : '';

  if (win.kind === 'custom') {
    const fBuf = state.roundStems[roundIdx].finBuf;
    const startOffset = win.start;

    const src = ctx.createBufferSource();
    src.buffer = fBuf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(1.0, now + 0.02);
    const endT = now + finDuration;
    g.gain.setValueAtTime(1.0, Math.max(now + 0.02, endT - 0.08));
    g.gain.linearRampToValueAtTime(0.0001, endT);
    src.connect(g);
    g.connect(state.LG[0]);
    src.start(now, startOffset, finDuration + 0.05);
    state.activeFinaleNodes = [{ src, gain: g }];
    sourceLabel = '전용 피날레 음원 (' + startOffset.toFixed(1) + 's부터 ' + finDuration.toFixed(1) + '초' + fixTag + ')';
  } else if (win.kind === 'stem') {
    const finStartSec = win.start;
    state.stemLoop = null;
    state.activeStemNodes = spawnStemBatch(roundIdx, now, finStartSec, 0.03);
    const endT = now + finDuration;
    fadeOutBatch(state.activeStemNodes, Math.max(now, endT - 0.12), endT, 1.0);
    state.activeStemNodes = [];
    sourceLabel = '멀티스템 엔딩 구간 (' + finStartSec.toFixed(1) + 's부터 ' + finDuration.toFixed(1) + '초' + fixTag + ')';
  } else {
    sourceLabel = '피날레 음원 없음 (소리 없이 진행)';
  }

  jd((isPreview ? '🎧 [미리듣기] ' : '🎷 피날레! ') + s.e + ' 격파!', 'p');
  $('mus').textContent = '♪ ' + (isPreview ? '[미리듣기] ' : '🎷 ') + s.n + ' · ' + sourceLabel;
  render();

  const ms = Math.max(600, Math.round(finDuration * 1000));
  state.finTimers.push(setTimeout(() => {
    state.activeFinaleNodes = [];
    if (isPreview) {
      state.previewingRound = -1;
      updatePreviewBtns();
      state.mode = prevMode === 'finale' ? 'idle' : prevMode;
      if (state.mode === 'battle' && hasAnyStem(state.si)) {
        startRoundStems(state.si, ctx.currentTime + 0.03, 60 / activeBpm(state.si), 0.05);
      }
      setMus(state.mlvl);
      jd('미리듣기 종료', 'm');
      render();
    } else {
      $('mus').textContent = '♪ 피날레 종료';
      if (onComplete) onComplete();
    }
  }, ms));
}

export function stopPreview(resumeBattle = true, callbacks = {}) {
  if (state.previewingRound < 0) return;
  state.previewingRound = -1;
  clearFinTimers();
  stopFinaleAudio(0.03);
  stopStemsAt(state.ctx ? state.ctx.currentTime : 0, 0.03);
  updatePreviewBtns();
  if (state.mode === 'finale') {
    state.mode = state.trk && state.hp > 0 ? 'battle' : 'idle';
    if (resumeBattle && state.mode === 'battle' && hasAnyStem(state.si)) {
      startRoundStems(state.si, state.ctx.currentTime + 0.03, 60 / activeBpm(state.si), 0.05);
    }
    if (callbacks.setMus) callbacks.setMus(state.mlvl);
    if (callbacks.jd) callbacks.jd('미리듣기 정지', 'm');
    if (callbacks.render) callbacks.render();
  }
}
