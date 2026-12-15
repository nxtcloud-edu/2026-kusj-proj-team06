/* ===== 클리어 등급 · 점수 산정 (순수 계산: 화면·게임 상태에 의존하지 않음) =====
   결과창(ui/result.js)과 추후 리더보드가 같은 함수를 쓴다.
   판정 기록 j = { p: Perfect, g: Good, n: Normal, b: Bad, m: Miss } 횟수.
   등급 판정 순서: 실패(F) → SS → S → A → B.
     SS  Perfect 비율 100%                       배율 200%
     S   Perfect 비율 70% 이상                    배율 150%
     A   Perfect+Good+Normal 비율 70% 이상        배율 120%
     B   그 밖의 클리어                           배율 100%
     F   클리어 실패                              배율 100%
   전체 판정 횟수가 0이면 비율을 낼 수 없으므로 클리어는 B (예외 처리).
   스테이지 점수 = 가한 데미지 × 등급 배율 (반올림). */

export const GRADES = {
  F: { mult: 1, color: '#8d8d96', label: '클리어 실패' },
  B: { mult: 1, color: '#3b82f6', label: '일반 클리어' },
  A: { mult: 1.2, color: '#e5333a', label: 'A' },
  S: { mult: 1.5, color: '#ffc83a', label: 'S' },
  SS: { mult: 2, color: 'rainbow', label: 'SS' } // 무지개색 (gradeBadge.js가 그림)
};
export const JUDGES = [['p', 'Perfect'], ['g', 'Good'], ['n', 'Normal'], ['b', 'Bad'], ['m', 'Miss']];

export const emptyJudge = () => ({ p: 0, g: 0, n: 0, b: 0, m: 0 });
export const judgeTotal = j => (j.p | 0) + (j.g | 0) + (j.n | 0) + (j.b | 0) + (j.m | 0);

/* 전체 판정 횟수 대비 비율 (0~1). 전체가 0이면 모두 0 */
export function judgeRatios(j) {
  const t = judgeTotal(j);
  if (t <= 0) return { total: 0, p: 0, g: 0, n: 0, b: 0, m: 0, pgn: 0 };
  return { total: t, p: j.p / t, g: j.g / t, n: j.n / t, b: j.b / t, m: j.m / t, pgn: (j.p + j.g + j.n) / t };
}

/* 등급. 비율 비교는 정수로 해서 부동소수점 오차를 피한다 (예: 7/10 = 70%) */
export function calcGrade(j, failed) {
  if (failed) return 'F';
  const t = judgeTotal(j);
  if (t <= 0) return 'B';
  if (j.p === t) return 'SS';
  if (j.p * 100 >= t * 70) return 'S';
  if ((j.p + j.g + j.n) * 100 >= t * 70) return 'A';
  return 'B';
}

/* 스테이지 점수 = 가한 데미지 × 등급 배율 */
export function calcScore(damage, grade) {
  const mult = (GRADES[grade] || GRADES.B).mult;
  const dmg = Math.max(0, Math.round(damage) || 0);
  return { damage: dmg, mult, score: Math.round(dmg * mult) };
}

/* 스테이지 기록 목록의 합계 (전체 점수·전체 클리어 시간) */
export function totalsOf(stages) {
  let score = 0, timeMs = 0;
  for (const s of stages || []) { score += s.score || 0; timeMs += s.timeMs || 0; }
  return { score, timeMs, count: (stages || []).length };
}

/* 추후 리더보드 정렬: 합산 점수 내림차순, 같으면 합산 클리어 시간 오름차순.
   a, b = { totalScore, totalTimeMs } */
export const compareRuns = (a, b) => b.totalScore - a.totalScore || a.totalTimeMs - b.totalTimeMs;

/* 시간 표시: 01:23.45 (분:초.1/100초) */
export function fmtTime(ms) {
  const t = Math.max(0, Math.round((ms || 0) / 10));
  const m = Math.floor(t / 6000), s = Math.floor((t % 6000) / 100), c = t % 100;
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + String(c).padStart(2, '0');
}

/* 비율 표시 (소수 한 자리). 전체 판정이 0이면 '-' */
export const fmtPct = (r, total) => (total > 0 ? (Math.round(r * 1000) / 10).toFixed(1) + '%' : '-');
