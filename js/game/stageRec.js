/* ===== 스테이지 기록 (판정 횟수 · 가한 데미지 · 클리어 시간) =====
   스테이지에 들어갈 때(newGame(0)) 시작하고, 클리어(battle.js pick) 또는 실패(over)에서 finishStage로 결과를 만든다.
   결과는 런 기록(state.run.stages)에 스테이지별로 쌓여 전체 점수·시간 합계에 쓰인다 (rank.js의 totalsOf).
   판정 기록은 입력 처리(timing.js의 Miss, battle.js play/fireSlot)가 한 줄로 알려 주기만 하고, 판정 로직은 건드리지 않는다.

   클리어 시간 = 스테이지 시작 ~ 마지막 라운드 격파 시각 사이의 실제 플레이 시간.
     · 라운드 사이의 보상 선택·피날레 대기는 뺀다 (markWin ~ resumeRound)
     · 일시정지 + 재개 카운트다운으로 멈춰 있던 시간은 뺀다 (state.pauseOff = 멈춰 있던 시간 누적 ms, 일시정지 기능이 쌓음. 없으면 0)
   실패한 스테이지는 실패한 순간까지의 경과 시간을 기록한다. */
import { state } from '../state.js';
import { CUR } from '../config.js';
import { ensureRun } from '../ui/leaderboard.js';
import { emptyJudge, calcGrade, calcScore, totalsOf, judgeTotal } from './rank.js';
import { awardStageGold } from './gold.js';

const paused = () => state.pauseOff || 0;
const activeMs = (r, at) => Math.max(0, at - r.t0 - r.excl - (paused() - r.off0));

/* 새 스테이지 기록 시작. force가 아니면 같은 스테이지(개발용 라운드 선택 등)에서는 이어서 쌓는다 */
export function beginStageRec(force) {
  const r = state.stageRec;
  if (!force && r && r.node === CUR.node && !r.done) return;
  state.stageRec = {
    node: CUR.node, no: CUR.no, name: CUR.name, boss: !!CUR.boss,
    judge: emptyJudge(), damage: 0,
    t0: performance.now(), off0: paused(), excl: 0, winAt: null, endMs: null, done: false
  };
}

/* 판정 1회 기록: 'p' | 'g' | 'n' | 'b' | 'm'. 일반 입력과 개발용 오토파일럿은 같은 경로(fireSlot → timing/play)를 지나므로 똑같이 센다.
   아이템 '간주 점프'(state.jumpEnd 동안)의 자동 Perfect만 세지 않는다 (상점 아이템으로 등급을 올리는 것을 막음) */
export function recordJudge(k) {
  const r = state.stageRec;
  if (!r || r.done || state.jumpEnd != null) return;
  if (k in r.judge) r.judge[k]++;
}

/* 정산으로 적에게 준 피해 */
export function recordDamage(d) {
  const r = state.stageRec;
  if (r && !r.done && d > 0) r.damage += d;
}

/* 라운드 격파. 마지막 라운드면 그 순간의 플레이 시간으로 클리어 시간을 확정한다 */
export function markWin(last) {
  const r = state.stageRec;
  if (!r || r.done) return;
  r.winAt = performance.now();
  if (last && r.endMs == null) r.endMs = activeMs(r, r.winAt);
}

/* 다음 라운드 시작: 보상·피날레로 기다린 시간을 클리어 시간에서 뺀다 */
export function resumeRound() {
  const r = state.stageRec;
  if (r && r.winAt != null) { r.excl += performance.now() - r.winAt; r.winAt = null; }
}

/* 스테이지 결과 만들기 (한 번만). 런 기록의 stages에 스테이지별로 저장하고 합계를 함께 돌려준다 */
export function finishStage(failed) {
  const r = state.stageRec;
  if (!r || r.done) return null;
  r.done = true;
  const grade = calcGrade(r.judge, failed);
  const sc = calcScore(r.damage, grade);
  const res = {
    node: r.node, no: r.no, name: r.name, boss: r.boss, mode: state.playMode || null,
    failed: !!failed, judge: { ...r.judge }, judgeTotal: judgeTotal(r.judge),
    grade, mult: sc.mult, damage: sc.damage, score: sc.score,
    timeMs: Math.round(failed || r.endMs == null ? activeMs(r, performance.now()) : r.endMs),
    at: Date.now()
  };
  const run = ensureRun();
  if (!run.stages) run.stages = [];
  const i = run.stages.findIndex(s => s.node === res.node);
  if (i >= 0) run.stages[i] = res; else run.stages.push(res);
  res.totals = totalsOf(run.stages);
  awardStageGold(res); // 클리어 등급에 따른 골드 (결과당 한 번)
  return res;
}
