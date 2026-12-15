import { $, JW } from '../config.js';
import { state, getActiveChart, noteCycle } from '../state.js';
import { missTick } from '../audio/sfx.js';
import { evT } from '../audio/engine.js';
import { recordJudge } from './stageRec.js';

/* ===== 채보 노트의 실제 시각 =====
   루프 회차 c, 노트 j의 오디오 시각 = base + c × L + relSec (base = 전투 시작 + 루프 시작 − 재생 시작 위치) */
function loopGeom() {
  const chart = getActiveChart();
  if (!chart || !state.trk || !chart.notes.length) return null;
  const sl = state.stemLoop;
  const loopStart = sl ? sl.loopStart : chart.loopStartSec;
  const L = sl ? sl.loopDur : chart.loopDurationSec;
  const initPos = sl ? sl.initPos : loopStart;
  return { chart, L, N: chart.notes.length, base: state.trk.t0 + loopStart - initPos };
}

/* 시각 T0~T1 사이의 노트 (회차 c, 원래 번호 idx, 정렬 순서 j, 일련번호 serial = c × N + j) */
export function chartOccurrences(T0, T1) {
  const g = loopGeom();
  if (!g) return [];
  const out = [];
  for (let c = Math.floor((T0 - g.base) / g.L); c <= Math.floor((T1 - g.base) / g.L); c++) {
    g.chart.notes.forEach((n, j) => {
      const t = g.base + c * g.L + n.relSec;
      if (t >= T0 && t <= T1) out.push({ t, c, idx: n.idx, j, type: n.type, serial: c * g.N + j });
    });
  }
  return out;
}

function occTime(serial) {
  const g = loopGeom();
  const c = Math.floor(serial / g.N), j = ((serial % g.N) + g.N) % g.N;
  return g.base + c * g.L + g.chart.notes[j].relSec;
}

/* 노트 사이클 모드 (스테이지 2): 단계 n = 전투 시작 뒤 n번째 노트.
   단계 n은 그 노트 직전(앞 노트와의 간격의 절반, 최대 0.5초 전)에 시작한다 */
export function noteStepStart(n) {
  const s = n + (state.trk.n0 || 0);
  const tn = occTime(s);
  const prev = n > 0 ? occTime(s - 1) : state.trk.t0;
  return tn - Math.min(0.5 * Math.max(0, tn - prev), 0.5);
}
/* 전투 시작 시각 이후 첫 노트의 일련번호 */
export function firstSerialAfter(T) {
  const g = loopGeom();
  if (!g) return 0;
  let s = Math.floor((T - g.base) / g.L) * g.N;
  while (occTime(s) < T - 1e-3) s++;
  return s;
}

/* ===== 더블 타임 구간 (채보가 없는 라운드) =====
   라운드마다 마디 번호로 지정한다 (마디 1 = 시작 위치(1박)부터의 첫 마디, 4박 = 1마디). 패널 "더블 타임 마디" 칸 또는 config.js의 double.
   구간 안의 박에는 반 박 뒤에 노트가 하나 더 생긴다 (노트·판정만 2배, 사이클·적 박·보충·레이어 유예는 원래 박 그대로).
   마디 번호는 음원 위치로 정하므로 루프를 돌아도 같은 마디에서 다시 더블 타임이 된다 */
export function parseBars(v) {
  if (Array.isArray(v)) return v.map(x => (Array.isArray(x) ? x : [x, x])).map(([a, b]) => [Math.min(+a, +b), Math.max(+a, +b)]).filter(([a, b]) => a > 0 && isFinite(b));
  return String(v || '').split(/[,\s]+/).map(x => /^(\d+)(?:[-~](\d+))?$/.exec(x)).filter(Boolean)
    .map(m => { const a = +m[1], b = m[2] ? +m[2] : a; return [Math.min(a, b), Math.max(a, b)]; }).filter(([a]) => a > 0);
}
export const formatBars = R => parseBars(R).map(([a, b]) => (a === b ? '' + a : a + '-' + b)).join(', ');
const barsCache = {};
export function doubleBars(r) {
  const el = $('rdbl' + r), v = el ? el.value : '';
  if (!barsCache[r] || barsCache[r].v !== v) barsCache[r] = { v, R: parseBars(v) };
  return barsCache[r].R;
}
/* 전투 박 n이 들리는 순간의 음원 위치(초). 루프를 돌면 루프 시작부터 다시 */
export function beatFilePos(n) {
  const d = state.trk.dur, e = n * d, sl = state.stemLoop;
  if (!sl) return e;
  const first = sl.loopEnd - sl.initPos;
  if (e < first - 1e-6) return sl.initPos + e;
  return sl.loopStart + ((e - first) % sl.loopDur);
}
/* 음원 위치 pos가 시작 위치 init 기준 몇 번째 마디인지 (1부터) */
export const barAt = (pos, init, dur) => Math.floor((pos - init) / (4 * dur) + 1e-3) + 1;
/* 전투 박 n이 더블 타임 구간 안인지 (그 박과 다음 박 사이 반 박에 노트가 있음) */
export function isDoubleBeat(n) {
  if (!state.trk || n < 0 || getActiveChart()) return false;
  const R = doubleBars(state.trk.si);
  if (!R.length) return false;
  const init = state.stemLoop ? state.stemLoop.initPos : 0;
  const bar = barAt(beatFilePos(n), init, state.trk.dur);
  return R.some(([a, b]) => bar >= a && bar <= b);
}

/* 전투 박 n의 더블 타임 상태: 'in' = 구간 안, 'pre' = 구간 바로 앞 마디, 'post' = 구간 바로 뒤 마디, null = 그 밖.
   (앞·뒤 마디에는 적이 공격하지 않는다. battle.js) */
export function doubleStateOf(n) {
  if (!state.trk || n < 0 || getActiveChart()) return null;
  const R = doubleBars(state.trk.si);
  if (!R.length) return null;
  const init = state.stemLoop ? state.stemLoop.initPos : 0;
  const bar = barAt(beatFilePos(n), init, state.trk.dur);
  if (R.some(([a, b]) => bar >= a && bar <= b)) return 'in';
  if (R.some(([a]) => bar === a - 1)) return 'pre';
  if (R.some(([, b]) => bar === b + 1)) return 'post';
  return null;
}

export function getChartLoopPos(atAudioTime) {
  const chart = getActiveChart();
  if (!chart || !state.trk) return null;
  const elapsed = atAudioTime - state.trk.t0;
  if (elapsed < 0) return null;
  const loopStart = state.stemLoop ? state.stemLoop.loopStart : chart.loopStartSec;
  const loopDur = state.stemLoop ? state.stemLoop.loopDur : chart.loopDurationSec;
  const initPos = state.stemLoop ? state.stemLoop.initPos : loopStart;
  const absPos = initPos + elapsed;
  const sinceLoop = absPos - loopStart;
  if (sinceLoop < 0) {
    const cyc = -1;
    const rel = ((sinceLoop % loopDur) + loopDur) % loopDur;
    return { cyc, relSec: rel, loopDur, progress: rel / loopDur };
  }
  const cyc = Math.floor(sinceLoop / loopDur);
  const relSec = sinceLoop % loopDur;
  return { cyc, relSec, loopDur, progress: relSec / loopDur };
}

export function timing(ts, callbacks) {
  const { jd, addNoise, over, render } = callbacks;
  if (state.mode !== 'battle' || !state.ctx) return null;
  const dur = state.trk.dur;
  const tp = evT(ts);
  const n = Math.round((tp - state.trk.t0) / dur);
  if (n < 0) return null;
  // 준비·연습 구간 검사 (노트 사이클 모드에서는 단계가 노트 기준이라 fireSlot의 intro()가 대신 검사)
  if (!noteCycle() && n < state.trk.off) {
    jd('준비·연습 구간: 듣고 읽기만 하세요', 'm');
    return null;
  }

  /* 1) JSON 채보가 연동되어 있으면 채보 노트 기준 판정 */
  const chart = getActiveChart();
  if (chart) {
    const lp = getChartLoopPos(tp);
    if (!lp) return null;
    const { cyc, relSec, loopDur } = lp;
    let best = null, bestDiff = Infinity, bestCyc = cyc;
    for (const cn of chart.notes) {
      const cands = [
        { d: relSec - cn.relSec, c: cyc },
        { d: (relSec + loopDur) - cn.relSec, c: cyc - 1 },
        { d: (relSec - loopDur) - cn.relSec, c: cyc + 1 }
      ];
      for (const cand of cands) {
        if (state.chartHits.has(cand.c + ':' + cn.idx)) continue;
        if (Math.abs(cand.d) < Math.abs(bestDiff)) {
          bestDiff = cand.d;
          best = cn;
          bestCyc = cand.c;
        }
      }
    }
    const errMs = Math.abs(bestDiff) * 1000;
    if (!best || errMs > JW.b) {
      state.combo = 0;
      state.sg = 0;
      state.sp = 0;
      recordJudge('m'); // 결과창 판정 기록 (판정 로직은 그대로)
      missTick();
      jd('Miss', 'x');
      if (!addNoise()) {
        over();
        return null;
      }
      render();
      return null;
    }
    state.chartHits.add(bestCyc + ':' + best.idx);
    state.meterFlash = { at: performance.now(), g: Math.abs(bestDiff) * 1000 <= JW.p ? 'p' : 'g' };
    if (state.chartHits.size > 160) {
      const fk = state.chartHits.values().next().value;
      state.chartHits.delete(fk);
    }
    document.querySelectorAll('#track .ct-note[data-k="' + bestCyc + ':' + best.idx + '"]').forEach(el => el.classList.add('hit'));
    const perf = errMs <= JW.p;
    const g = perf ? 'p' : errMs <= JW.g ? 'g' : errMs <= JW.n ? 'n' : 'b';
    return { n, perf, g, se: bestDiff * 1000, isAccent: best.type === 'accent' };
  }

  /* 2) 채보 미적용 시 기본 정박 판정. 더블 타임 구간에서는 반 박(박 사이)도 노트
     key = 반 박 단위 번호 (정박 n → 2n, 박 n 뒤의 반 박 → 2n+1) */
  let key = 2 * n, target = state.trk.t0 + n * dur, nb = n;
  const h = Math.round((tp - state.trk.t0) / (dur / 2));
  if (h % 2 !== 0 && isDoubleBeat((h - 1) / 2)) {
    key = h;
    target = state.trk.t0 + h * dur / 2;
    nb = (h - 1) / 2;
  }
  const err = Math.abs(tp - target) * 1000;
  if (err > JW.b) {
    state.combo = 0;
    state.sg = 0;
    state.sp = 0;
    recordJudge('m'); // 결과창 판정 기록 (판정 로직은 그대로)
    missTick();
    jd('Miss', 'x');
    if (!addNoise()) {
      over();
      return null;
    }
    render();
    return null;
  }
  if (key === state.lastAct) {
    jd(key % 2 ? '반 박에 한 번만 입력해요' : '한 박에 한 번만 입력해요', 'm');
    return null;
  }
  state.lastAct = key;
  // 타이밍 미터: 친 노트를 지우고 타격 지점을 번쩍 (beatHits도 반 박 단위 번호)
  state.beatHits.add(key);
  if (state.beatHits.size > 160) state.beatHits.delete(state.beatHits.values().next().value);
  state.meterFlash = { at: performance.now(), g: err <= JW.p ? 'p' : 'g' };
  return {
    n: nb,
    perf: err <= JW.p,
    g: err <= JW.p ? 'p' : err <= JW.g ? 'g' : err <= JW.n ? 'n' : 'b',
    se: (tp - target) * 1000,
    isAccent: false
  };
}
