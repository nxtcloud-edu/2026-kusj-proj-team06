import { PL, S, $, STAGE_DEFS, CUR, comboMul } from './config.js';

/* 사이클 정산 수식 (battle.js의 settle이 그대로 씀): 쌓인 피해 × 지금 콤보 배율, 반올림.
   실제 HP는 깎지 않고 '지금 정산하면 들어갈 피해'만 돌려준다 → 체력바 예약 게이지 (render.js의 updateHpBar)
   battle.js가 render.js를 import하므로 순환을 피하려고 state.js에 둔다 */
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
  roundStems: newRoundStems(2),   // 지금 스테이지의 라운드별 음원 (stageStems[스테이지]와 같은 배열)
  stageStems: [],                 // 스테이지별 roundStems 보관
  stagePanel: [],                 // 스테이지별 음원 패널 입력값 보관 (스테이지를 바꿀 때 복원)
  activeStemNodes: [],
  activeFinaleNodes: [],
  previewingRound: -1,
  stemLoop: null,
  guideGainVal: 0.40,   // 가이드 드럼(L5) 기본 음량 40%
  sfxGainVal: 0.80,
  masterVol: 1,
  muted: false,
  noiseBuf: null,
  chartHits: new Set(),
  beatHits: new Set(),  // 채보가 없는 라운드에서 친 박 번호 (타이밍 미터에서 친 노트를 지움)
  lastChartCyc: -999,
  LG: [],
  DG: null,
  VB: null,
  DB: null,
  mlvl: 0,
  lvQ: [],
  layerSup: [0, null, null, null, null],
  MC: 's',   // 마지막으로 클리어한 칸 (갈림길의 기준)
  MP: 's',   // 맵 위 플레이어 캐릭터 위치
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
/* ===== 적 공격 패턴 (라운드 데이터 pat: 'scatter') =====
   적 박(12박 중 4박)마다 헛박 2장으로 공격. 준비·연습 이후 사이클 번호 cyc(0부터):
   0 = 마지막 4박 고정 [8,9,10,11] / 1 = 플레이어 2박마다 적 1박 [2,5,8,11] / 2~ = 무작위 4박 (1박은 플레이어, 적 박끼리 붙지 않음) */
export const patternRound = () => !!(S[state.si] && S[state.si].pat === 'scatter' && state.EB > 0);
/* 적 박 한 번에 넣는 헛박 장수 (라운드 데이터 strike, 기본 2) */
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
/* 단계 L(박 또는 노트)이 적 박인가 */
export function isEnemyBeat(L) {
  const t = state.trk;
  if (!t || L < t.off) return false;
  const p = (L - t.off) % state.CY, e = enemyBeatsOf(Math.floor((L - t.off) / state.CY));
  return e ? e.includes(p) : (state.EB > 0 && p >= PL);
}

/* 노트 사이클 모드: 이 스테이지가 cycle: 'notes'이고 채보가 있으면, 사이클 12단계 = 채보 노트 12개 (박 대신) */
export const noteCycle = () => !!(STAGE_DEFS[CUR.idx] && STAGE_DEFS[CUR.idx].cycle === 'notes' && getActiveChart() && getActiveChart().notes.length);
export const activeBpm = idx => {
  const s = S[idx] || S[0];
  const el = $('rbpm' + idx);
  return el ? (+el.value || s.bpm) : s.bpm;
};
