import { PL, S, $, STAGE_DEFS, CUR, comboMul } from './config.js';

export function getPreviewDamage() {
  return Math.round(state.pending * comboMul(state.combo));
}

export function newRoundStems(n) {
  return Array.from({ length: n }, () => ({
    bufs: Array(6).fill(null), names: Array(6).fill(''), finBuf: null, finName: '', chart: null
  }));
}

export const state = {
  EB: 4,
  CY: PL + 4,
  old: null,
  seen: false,
  ch: 0,
  ctx: null,
  nb: null,
  trk: null,
  lastL: -1,
  timer: null,
  mode: 'idle',
  si: 0,
  deck: [],
  discard: [],
  hand: Array(10).fill(null),
  gold: 0, // 보유 골드 (game/gold.js). 런 동안 스테이지를 넘어 유지, 타이틀로 돌아가면(새로고침) 0
  cursedSlots: [], // 미스터리 이벤트로 저주 카드가 영구 고정된 슬롯 인덱스 (0~9)
  seenMysteries: [], // 현재 런에서 이미 등장한 미스터리 이벤트 ID 목록 ('curse' | 'remove' | 'roulette' | 'merchant')
  sel: null,
  pending: 0,
  combo: 0,
  buff: 0,
  stash: null,
  last: '',
  nextFree: 0,
  sg: 0,
  sp: 0,
  lastAct: -1,
  hp: 0,
  maxHp: 0,
  lat: 0,
  curCell: -2,
  latEst: 0,
  bias: 0,
  finTimers: [],
  roundStems: newRoundStems(2),
  stageStems: [],
  stagePanel: [],
  activeStemNodes: [],
  activeFinaleNodes: [],
  previewingRound: -1,
  stemLoop: null,
  guideGainVal: 0.40,
  sfxGainVal: 0.80,
  masterVol: 1,
  muted: false,
  noiseBuf: null,
  chartHits: new Set(),
  beatHits: new Set(),
  lastChartCyc: -999,
  LG: [],
  DG: null,
  VB: null,
  DB: null,
  mlvl: 0,
  lvQ: [],
  layerSup: [0, null, null, null, null],
  MC: 's',
  MP: 's',
  MV: { s: 1 }
};
state.stageStems[0] = state.roundStems;

export const shuffle = a => {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export const intro = () => state.mode === 'battle' && !!state.trk && state.trk.off > 0 && state.lastL < state.trk.off;
export const hasAnyStem = idx => state.roundStems[idx].bufs.some(Boolean);
export const hasCustomFinale = idx => !!state.roundStems[idx].finBuf;
export const getActiveChart = () => state.roundStems[state.si] && state.roundStems[state.si].chart;
export const patternRound = () => !!(S[state.si] && S[state.si].pat === 'scatter' && state.EB > 0);
export const strikeCount = () => (S[state.si] && S[state.si].strike) || 2;
function randomEnemyBeats() {
  for (let k = 0; k < 200; k++) {
    const s = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]).slice(0, 4).sort((a, b) => a - b);
    if (s.every((v, i) => i === 0 || v - s[i - 1] > 1)) return s;
  }
  return [2, 5, 8, 11];
}
export function enemyBeatsOf(cyc) {
  if (!patternRound()) return null;
  const c = state.patCache || (state.patCache = {});
  if (!c[cyc]) c[cyc] = cyc <= 0 ? [8, 9, 10, 11] : cyc === 1 ? [2, 5, 8, 11] : randomEnemyBeats();
  return c[cyc];
}
export function isEnemyBeat(L) {
  const t = state.trk;
  if (!t || L < t.off) return false;
  const p = (L - t.off) % state.CY, e = enemyBeatsOf(Math.floor((L - t.off) / state.CY));
  return e ? e.includes(p) : (state.EB > 0 && p >= PL);
}

export const noteCycle = () => !!(STAGE_DEFS[CUR.idx] && STAGE_DEFS[CUR.idx].cycle === 'notes' && getActiveChart() && getActiveChart().notes.length);
export const activeBpm = idx => {
  const s = S[idx] || S[0];
  const el = $('rbpm' + idx);
  return el ? (+el.value || s.bpm) : s.bpm;
};