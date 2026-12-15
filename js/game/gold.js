/* ===== 골드 (스테이지 클리어 보상 · 상점 구매) =====
   보상 = GOLD.base × 클리어 등급 배율 (GOLD.mult: SS 200% · S 150% · A 120% · B 100% · F 0%). 등급은 rank.js의 calcGrade 결과를 그대로 쓴다.
   스테이지 결과 1개당 한 번만 지급한다 (result.goldGiven). 결과는 stageRec.js의 finishStage가 스테이지당 한 번만 만든다.
   보유 골드는 state.gold (런 동안 유지, 타이틀로 돌아가 새로고침하면 처음 값 GOLD.start).
   점수·리더보드와는 무관하다 (점수 = 데미지 × 등급 배율은 그대로). */
import { GOLD, CARD_PRICE } from '../config.js';
import { state } from '../state.js';

export const goldOf = () => Math.max(0, state.gold | 0);

/* 등급별 보상량 (순수 계산) */
export function goldFor(grade) {
  const m = GOLD.mult[grade] ?? 0;
  return { base: GOLD.base, mult: m, gold: Math.max(0, Math.round(GOLD.base * m)) };
}

/* 스테이지 결과에 골드 지급. 같은 결과에는 다시 주지 않는다. 결과에 지급 내역(gold, goldMult, goldBase, goldTotal)을 적어 둔다 */
export function awardStageGold(res) {
  if (!res || res.goldGiven) return res;
  const g = goldFor(res.grade);
  state.gold = goldOf() + g.gold;
  res.goldGiven = true;
  res.gold = g.gold;
  res.goldBase = g.base;
  res.goldMult = g.mult;
  res.goldTotal = state.gold;
  return res;
}

export const priceOf = id => CARD_PRICE[id] ?? null;

/* 골드 사용. 모자라면 false (차감하지 않음) */
export function spendGold(n) {
  n = Math.max(0, n | 0);
  if (goldOf() < n) return false;
  state.gold = goldOf() - n;
  return true;
}
