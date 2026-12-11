import { $, C, PEN, NODISC, usable, POOL, PAS, S, PL, PRE, CUR, NP, PENCAP, TH, comboMul, START_DECK, stageLabel } from '../config.js';
import { state, getPreviewDamage, shuffle, intro, hasAnyStem, activeBpm, noteCycle, patternRound, enemyBeatsOf, getActiveChart, strikeCount } from '../state.js';
import { drum, playCrunch, missTick } from '../audio/sfx.js';
import { clearFinTimers, stopPreview, stopFinaleAudio, stopStemsAt, startRoundStems, playRoundFinale, stopLoopPreview } from '../audio/stem.js';
import { timing, firstSerialAfter, noteStepStart, chartOccurrences, doubleStateOf } from './timing.js';
import { jd, pop, ov, render, buildTrack, setMus, rsHtml, paintTrack } from '../ui/render.js';
import { irisClose, irisOpen, wait } from '../ui/iris.js';
import { startTutorial } from '../ui/tutorial.js';
import { showReward, hideReward } from '../ui/reward.js';
import { ensureRun, noteJudge, noteStageClear, promptRecord } from '../ui/leaderboard.js';

const uiCallbacks = { jd, pop, ov, render, setMus };

export function draw() {
  if (!state.deck.length) {
    state.deck = shuffle(state.discard);
    state.discard = [];
  }
  return state.deck.pop() || null;
}

/* 빈 칸 중 무작위 하나 (없으면 -1). 새 카드·헛박이 항상 같은 칸에 들어가면
   숫자키 하나만 반복해 눌러도 이길 수 있어서, 들어갈 칸을 무작위로 정한다 */
export function randomEmptySlot() {
  let empty = [];
  state.hand.forEach((c, i) => { if (!c) empty.push(i); });
  // 더블 타임에서 헛박이 들어올 칸으로 예고(점멸)한 칸은, 다른 빈 칸이 있으면 비워 둔다 (그 칸에 다른 카드·헛박이 먼저 들어가지 않게)
  if (state.dblPending != null && empty.length > 1) empty = empty.filter(i => i !== state.dblPending);
  return empty.length ? empty[(Math.random() * empty.length) | 0] : -1;
}

export function refill() {
  const aside = [];
  while (state.hand.filter(usable).length < 5) {
    const i = randomEmptySlot();
    if (i < 0) break;
    const c = draw();
    if (!c) break;
    if (PEN(c) && state.hand.filter(PEN).length >= PENCAP) {
      aside.push(c);
      continue;
    }
    state.hand[i] = c;
  }
  if (aside.length) state.deck = shuffle([...state.deck, ...aside]);
}

export function addNoise() {
  const i = randomEmptySlot();
  if (i < 0) return $('nogo').checked;
  state.hand[i] = 'noise';
  return true;
}

export function removeOne() {
  let i = state.hand.findIndex(c => PEN(c));
  if (i < 0) i = state.hand.indexOf('noise');
  if (i < 0) {
    for (let j = 9; j >= 0; j--) {
      if (state.hand[j]) {
        i = j;
        break;
      }
    }
  }
  if (i >= 0) {
    const c = state.hand[i];
    state.hand[i] = null;
    if (!NODISC(c)) state.discard.push(c);
  }
}

export function fire(q) {
  if (q.dmg) state.pending += q.dmg;
  for (let k = 0; k < (q.rm || 0); k++) removeOne();
  pop(q.n + ' 발동: ' + q.t);
}

export function stacks(perf, g) {
  if (g === 'n' || g === 'b') {
    state.sg = 0;
    state.sp = 0;
    return;
  }
  state.sg++;
  if (perf) state.sp++;
  else state.sp = 0;
  PAS.forEach(q => {
    const v = q.k === 'g' ? state.sg : state.sp;
    if (v > 0 && v % q.need === 0) fire(q);
  });
}

export function play(n, perf, se, g, isAccent) {
  const id = state.hand[state.sel];
  state.hand[state.sel] = null;
  drum(n, id, perf, se, g, isAccent); // 플레이어 악기 = 드럼 (고정)
  state.idleBeats = 0; // 카드를 냈으니 방치 카운트 초기화
  if (!NODISC(id)) state.discard.push(id);
  let d = C[id].d;
  if (id === 'slash') {
    state.ch = state.last === 'slash' ? state.ch + 1 : 0;
    d += Math.min(state.ch, 4);
  }
  if (id === 'stab' && perf) d = 4;
  if (d > 0 && state.buff) {
    d += state.buff;
    state.buff = 0;
  }
  if (id === 'focus') state.buff = 3;
  const accBonus = (isAccent && perf && d > 0) ? 2 : 0;
  if (accBonus) pop('🔥 강박 보너스 +2!');
  state.pending += d + accBonus;
  if (d + accBonus > 0) state.enemyFx = { kind: 'hit', at: performance.now() }; // 적 모션: 피격

  // 콤보: Bad(와 Miss, timing.js)에서 끊김. Perfect/Good/Normal은 +1 (채보 강박 Perfect는 +2).
  // 불협화음은 사용하면 0, 방해 카드는 콤보를 올리지 않는다.
  if (id === 'dis' || g === 'b') state.combo = 0;
  // 불협화음: 사용하면 헛박 카드 1장이 빈 칸에 들어온다 (자리가 없으면 패배 규칙)
  if (id === 'dis') {
    pop('불협화음! 헛박 +1');
    if (!addNoise()) {
      over();
      return;
    }
  }
  else if (!PEN(id)) state.combo += (isAccent && perf) ? 2 : 1;
  // 레이어 유예 갱신: 이 타격의 콤보로 켜질 수 있는 레이어의 마지막 지지 박을 n으로
  if (g !== 'b') TH.forEach((th, k) => { if (state.combo >= th) state.layerSup[k] = n; });
  noteJudge(perf); // 리더보드: Perfect 수·최대 콤보 (js/ui/leaderboard.js)

  state.last = id;
  stacks(perf, g);
  state.sel = null;
  state.bias = state.bias * 0.8 + se * 0.2;
  const gk = g || (perf ? 'p' : 'g');
  const baseLabel = { p: 'Perfect', g: 'Good', n: 'Normal', b: 'Bad' }[gk];
  const comboTag = state.combo > 0 ? ' x' + state.combo : '';
  jd((isAccent && perf ? '🔥 ' : '') + baseLabel + comboTag + '  ' + (se > 0 ? '+' : '') + Math.round(se) + 'ms', gk);
  render();
}

export function fireSlot(i, ts) {
  if (state.mode !== 'battle') return;
  if (intro()) {
    jd('준비·연습 구간: 듣고 읽기만 하세요', 'm');
    return;
  }
  // 빈 칸을 누르면 Miss (예전에는 무시했지만, 같은 키만 연타하는 플레이를 막기 위해)
  if (!state.hand[i]) return penaltyMiss('빈 칸 Miss', '빈 칸을 눌렀어요');
  const t = timing(ts, { jd, addNoise, over, render });
  if (!t) return;
  state.sel = i;
  play(t.n, t.perf, t.se, t.g, t.isAccent);
}

/* Miss와 같은 벌칙: 콤보·연속 기록 0, 스틱 소리, 헛박 +1 (자리가 없으면 패배 규칙) */
function penaltyMiss(label, popText) {
  state.combo = 0;
  state.sg = 0;
  state.sp = 0;
  missTick();
  jd(label, 'x');
  if (popText) pop(popText);
  if (!addNoise()) {
    over();
    return;
  }
  render();
}

/* 방치 벌칙: 플레이어 박 IDLE_LIMIT개 동안 카드를 한 장도 내지 않으면 헛박 +1·콤보 0 (계속 안 내면 IDLE_LIMIT박마다 반복) */
export const IDLE_LIMIT = 4;
function countIdleBeat(L) {
  // 채보 라운드(박 기준)는 채보 노트가 없던 박(쉼표)은 세지 않는다. 노트 사이클 모드는 단계 = 노트라 항상 셈
  if (getActiveChart() && !(state.trk && state.trk.noteCycle) && L != null) {
    const t = state.trk.t0 + L * state.trk.dur;
    if (!chartOccurrences(t - state.trk.dur, t).length) return;
  }
  state.idleBeats = (state.idleBeats || 0) + 1;
  if (state.idleBeats > IDLE_LIMIT) {
    state.idleBeats = 1;
    penaltyMiss('⏰ 카드를 너무 오래 안 냈어요', '⏰ 방치 벌칙! 헛박 +1');
  }
}

export function settle() {
  const d = getPreviewDamage(); // = 쌓인 피해 × 콤보 배율 (예약 게이지와 같은 수식)
  const before = state.hp, hit = state.pending > 0;
  if (hit) {
    state.hp -= d;
    pop('-' + d);
  }
  state.pending = 0;
  // 체력바: 확정 차감 순간 노란 예약 구간이 하얗게 반짝이고 사라짐 (render.js가 받음)
  if (hit) window.dispatchEvent(new CustomEvent('hp-settle', { detail: { before, after: Math.max(0, state.hp), max: state.maxHp, dmg: d } }));
  if (state.hp <= 0) {
    state.hp = 0;
    render();
    win();
  }
}

export function enterEnemy(L) {
  state.stash = state.hand.slice();
  state.hand = Array(10).fill(null);
  state.sel = null;
  state.nextFree = L;
  shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, NP).forEach(i => state.hand[i] = 'noise');
  state.enemyFx = { kind: 'attack', at: performance.now() }; // 적 모션: 공격
  pop('패 보관! 헛박 카드 ' + NP + '장');
  jd('헛박 카드를 지우세요', 'x');
}

export function restoreHand() {
  if (!state.stash) return;
  const left = [];
  state.hand.forEach((c, i) => {
    if (c) left.push([c, i]);
  });
  state.hand = state.stash;
  state.stash = null;
  state.sel = null;
  for (const [c, i] of left) {
    if (!state.hand[i]) state.hand[i] = c;
    else {
      const j = state.hand.indexOf(null);
      if (j >= 0) state.hand[j] = c;
      else if (!$('nogo').checked) {
        over();
        return;
      }
    }
  }
  if (left.length) pop('남은 헛박 ' + left.length + '장');
}

export function boom() {
  let b = 0;
  state.hand.forEach((c, i) => {
    if (c === 'bomb') {
      state.hand[i] = null;
      b++;
    }
  });
  for (let k = 0; k < b * 2; k++) {
    if (!addNoise()) {
      over();
      return;
    }
  }
  if (b) pop('타임업! 헛박 +' + b * 2);
}

export function jam() {
  const s = S[state.si];
  const a = [];
  for (let k = 0; k < s.pn; k++) {
    const c = s.pen[(Math.random() * s.pen.length) | 0];
    if (!($('nodis').checked && c === 'dis')) a.push(c);
  }
  state.deck = shuffle([...state.deck, ...state.discard, ...a]);
  state.discard = [];
  if (a.length) setTimeout(() => pop('방해 카드 ' + a.length + '장 섞임'), 350);
}

/* 적 공격 패턴 라운드의 적 박: 헛박 카드 2장을 빈 칸에 꽂는다 */
function enemyStrike() {
  let added = 0;
  for (let k = 0; k < strikeCount(); k++) {
    if (!addNoise()) {
      over();
      return;
    }
    added++;
  }
  state.enemyFx = { kind: 'attack', at: performance.now() }; // 적 모션: 공격
  pop('⚔ 적 공격! 헛박 +' + added);
  jd('⚔ 적 공격! 헛박 ' + added + '장', 'x');
  const en = $('en');
  en.classList.remove('struck');
  void en.offsetWidth;
  en.classList.add('struck');
}

/* 적 공격 패턴 라운드 (pat: 'scatter'): 사이클 안의 적 박 위치가 사이클마다 바뀐다.
   1박: 앞 사이클의 쌓인 피해 정산 → 타임업 폭발. 적 박: 헛박 2장. 플레이어 박: 1·7박 보충(쓸 수 있는 카드가 없으면 즉시).
   마지막 박: 방해 카드 섞기. 패 보관은 하지 않는다 */
function onBeatPattern(L) {
  const o = state.trk.off, p = (L - o) % state.CY, cyc = Math.floor((L - o) / state.CY);
  if (p === 0) {
    paintTrack(enemyBeatsOf(cyc));
    if (L > o) {
      settle();
      if (state.mode === 'battle') boom();
      if (state.mode !== 'battle') return render();
    }
  }
  if (enemyBeatsOf(cyc).includes(p)) {
    // 더블 타임 구간 바로 앞·뒤 마디에는 적이 공격하지 않는다
    if (!quietBar(L)) enemyStrike();
    if (state.mode !== 'battle') return render();
  } else {
    if (p === 0 || p === 6 || !state.hand.some(usable)) refill();
    countIdleBeat(L);
    if (state.mode !== 'battle') return render();
  }
  if (p === state.CY - 1) jam();
  render();
}

/* ===== 더블 타임 구간 (패널 "더블 타임 마디" / config의 double) =====
   - 구간 바로 앞·뒤 마디(quietBar): 적이 공격하지 않는다 (헛박 삽입·타임업 폭발 없음)
   - 구간에 들어서는 박: 지금 패를 기억해 두고(dblStash) 패를 비운다 (이미 있던 헛박은 남김). 적 차례로 보관 중이던 패가 있으면 그 패를 기억
   - 구간 안: 더블 타임 BPM 기준으로 적이 헛박 카드 1장으로 공격한다 (정박은 onBeat, 반 박은 onHalfBeat).
     공격 간격은 공격할 때마다 새로 뽑는다: 1박마다 20%, 2박마다 50%, 3박마다 30% (DBL_GAP). 첫 박에는 바로 공격
     플레이어는 반 박마다 헛박을 쳐서 지운다. 보충·정산·방치 벌칙·방해 카드 섞기는 구간 동안 쉬고, 쌓인 피해는 구간 뒤 첫 정산에 들어간다
   - 구간이 끝난 첫 박: 기억해 둔 패를 되돌리고, 남은 헛박은 빈 칸에 다시 넣는다 (자리가 없으면 패배 규칙) */
const quietBar = L => { const d = doubleStateOf(L); return d === 'pre' || d === 'post'; };
/* 더블 타임 공격 간격 (더블 타임 BPM의 박 = 원래 박의 반 박 단위)과 확률. 공격할 때마다 다음 간격을 새로 뽑는다:
   1박마다 20%, 2박마다 50%, 3박마다 30% */
export const DBL_GAP = [[1, 0.3], [2, 0.4], [3, 0.3]];
function rollGap() {
  let x = Math.random();
  for (const [g, p] of DBL_GAP) if ((x -= p) < 0) return g;
  return DBL_GAP[DBL_GAP.length - 1][0];
}
/* 더블 타임 박 하나 (정박·반 박 공통): 간격이 다 되면 헛박 1장 공격 후 다음 간격을 뽑는다. 계속 진행하면 true */
function doubleTick(msg) {
  state.dblGap = (state.dblGap || 1) - 1;
  if (state.dblGap > 0) return true;
  state.dblGap = rollGap();
  if (!(S[state.si] && S[state.si].dblWarn)) return doubleStrike(msg);
  // dblWarn(보스전): 공격 박마다 "앞 공격 때 점멸시켜 둔 칸에 헛박 생성 + 동시에 다른 칸 점멸"을 반복한다.
  // 구간 첫 공격 박은 점멸만 시작 (그 전에 예고한 칸이 없으므로). 다음 공격 박까지 간격은 DBL_GAP 확률
  const i = state.dblPending;
  state.dblPending = null;
  if (i != null && i >= 0) {
    if (!state.hand[i]) state.hand[i] = 'noise';
    else if (!addNoise()) { over(); return false; } // 그 칸이 이미 찼으면 다른 빈 칸에
    if (msg) jd(msg, 'x');
    state.enemyFx = { kind: 'attack', at: performance.now() }; // 적 모션: 공격
    const en = $('en');
    en.classList.remove('struck');
    void en.offsetWidth;
    en.classList.add('struck');
  }
  state.dblPending = randomEmptySlot(); // 다음에 헛박이 들어올 칸 (하얗게 점멸, pxui.js)
  return true;
}function doubleStrike(msg) {
  if (!addNoise()) {
    over();
    return false;
  }
  if (msg) jd(msg, 'x');
  state.enemyFx = { kind: 'attack', at: performance.now() }; // 적 모션: 공격
  const en = $('en');
  en.classList.remove('struck');
  void en.offsetWidth;
  en.classList.add('struck');
  return true;
}
/* 정박 L 처리. 더블 타임 구간 규칙을 썼으면 true (onBeat는 거기서 끝) */
function doubleBeat(L) {
  const inNow = doubleStateOf(L) === 'in';
  if (!inNow) {
    if (state.dblStash) endDouble();
    return false;
  }
  if (!state.dblStash) {
    // 구간 시작: 패 기억 → 비움 (헛박은 남김)
    state.dblStash = state.stash || state.hand.map(c => (c === 'noise' ? null : c));
    state.stash = null;
    state.hand = state.hand.map(c => (c === 'noise' ? c : null));
    state.sel = null;
    pop('⚡ 더블 타임! 패 보관');
    state.dblGap = 1; // 첫 박에 바로 공격
    if (S[state.si] && S[state.si].dblWarn) jd('⚠ 더블 타임! 하얗게 깜빡이는 칸에 헛박이 들어와요', 'x');
  }
  doubleTick('⚡ 더블 타임! 헛박');
  render();
  return true;
}
/* 반 박 처리 (main.js가 박 사이마다 부름). 더블 타임 구간 안이면 헛박 1장 */
export function onHalfBeat(n) {
  if (state.mode !== 'battle' || !state.trk || n < state.trk.off || !state.dblStash) return;
  if (doubleStateOf(n) !== 'in') return;
  doubleTick();
  render();
}
function endDouble() {
  state.dblPending = null;
  const keep = state.dblStash;
  state.dblStash = null;
  const left = state.hand.filter(c => c === 'noise').length;
  state.hand = keep.slice();
  state.sel = null;
  for (let k = 0; k < left; k++) {
    if (!addNoise()) {
      over();
      return;
    }
  }
  pop('더블 타임 끝 · 패 복구' + (left ? ' (남은 헛박 ' + left + '장)' : ''));
}

export function onBeat(L) {
  const o = state.trk.off;
  if (L >= o && doubleBeat(L)) return; // 더블 타임 구간: 그 구간 규칙만 (아래 onBeatDouble)
  if (L >= o && patternRound()) return onBeatPattern(L);
  if (L >= o) {
    const p = (L - o) % state.CY;
    if (p === 0) {
      if (state.EB === 0 && L > o) {
        settle();
        if (state.mode !== 'battle') {
          render();
          return;
        }
      }
      restoreHand();
      if (state.mode !== 'battle') {
        render();
        return;
      }
    }
    if (p === 0 || p === PL / 2 || (p < PL && !state.hand.some(usable))) refill();
    if (p < PL) {
      countIdleBeat(L); // 플레이어 박마다 방치 검사
      if (state.mode !== 'battle') {
        render();
        return;
      }
    }
    if (p === PL) {
      settle();
      // 더블 타임 구간 바로 앞·뒤 마디에는 적이 공격하지 않는다 (타임업 폭발·헛박 삽입 없음)
      if (state.mode === 'battle' && !quietBar(L)) boom();
      if (state.mode === 'battle' && !quietBar(L)) enterEnemy(L);
    } else if (state.EB > 0 && p === state.CY - 1) {
      jam();
    }
  }
  render();
}

export function over() {
  state.mode = 'idle';
  stopPreview(false, uiCallbacks);
  stopStemsAt(state.ctx ? state.ctx.currentTime : 0, 0.15);
  render();
  ov('<h2>패가 가득 찼습니다</h2><p>' + stageLabel() + ' · ' + S[state.si].n + '에서 패배했어요. 헛박 카드가 11장째 들어갈 자리가 없습니다.</p><button onclick="newGame()">다시 시작</button> <button onclick="toMap()" style="margin-left:8px">맵으로</button><div class="ovrs"><div class="mut" style="margin-bottom:6px">또는 라운드 선택</div>' + rsHtml() + '</div>' + '<div style="margin-top:8px"><button onclick="openLeaderboard()">🏆 리더보드</button></div>');
  promptRecord(false); // 리더보드: 게임 오버 기록 (닉네임 입력)
}

export function win() {
  state.mode = 'muted';
  clearFinTimers();
  stopPreview(false, uiCallbacks);
  playCrunch();
  stopStemsAt(state.ctx ? state.ctx.currentTime : 0, 0.04);
  if (state.trk) state.trk.stopAt = state.ctx ? state.ctx.currentTime : 0;
  pop('💥 콰직!');
  jd('💥 콰직! 음악 정지', 'p');

  // 더블 타임 구간 중에 이기면 기억해 둔 패를 버린 카드 더미로 돌려놓는다 (덱이 줄지 않게)
  if (state.dblStash) {
    state.dblStash.forEach(c => { if (c && c !== 'noise' && !PEN(c)) state.discard.push(c); });
    state.dblStash = null;
  }

  state.hand.forEach(c => {
    if (c && c !== 'noise' && !PEN(c)) state.discard.push(c);
  });
  state.hand = state.hand.map(c => c === 'noise' ? c : null);
  state.stash = null;
  state.deck = state.deck.filter(c => !PEN(c));
  state.discard = state.discard.filter(c => !PEN(c));
  for (let k = 0; k < 2; k++) {
    const i = state.hand.indexOf('noise');
    if (i >= 0) state.hand[i] = null;
  }
  state.sel = null;
  render();

  // 보상 카드 선택 화면: 투명도 있는 검은 배경 + "카드를 고르세요" + 무작위 카드 3장 (js/ui/reward.js). 고르면 pick(id) → 피날레
  const r = shuffle(POOL).slice(0, 3);
  setTimeout(() => { if (state.mode === 'muted') showReward(r, pick); }, 360); // 그사이 라운드가 바뀌었으면 띄우지 않음
}

export function pick(id) {
  state.discard.push(id);
  state.enemyDown = performance.now(); // 적 모션: 패배 = 카드를 고르고 피날레가 시작될 때 (enemyAnim.js)
  playRoundFinale(state.si, {
    preview: false,
    onComplete: () => {
      if (state.si === S.length - 1) {
        state.mode = 'idle';
        render();
        state.MV[CUR.node] = 1;
        noteStageClear(CUR.node); // 리더보드: 이 런에서 클리어한 스테이지
        state.MC = CUR.node;
        state.MP = CUR.node;
        // 플레이 모드(쉼터·사나이 클럽): 스테이지 클리어 창 없이 아이리스 아웃 → free roam 맵 → 아이리스 인 (보스 = 런 클리어는 아래 창 그대로)
        if (state.playMode && !CUR.boss) {
          if (matchMedia('(prefers-reduced-motion: reduce)').matches) { window.toMap(); return; }
          const an = $('enanim'), box = an && !an.hidden ? an : $('en'), rc = box ? box.getBoundingClientRect() : null;
          const x = rc && rc.width ? rc.left + rc.width / 2 : innerWidth / 2, y = rc && rc.height ? rc.top + rc.height / 2 : innerHeight / 2;
          irisClose(x, y, 550).then(() => wait(150)).then(() => { window.toMap(); irisOpen(); });
          return;
        }
        ov((CUR.boss
          ? '<h2>☠ 보스 격파! 런 클리어</h2><p>' + S[state.si].e + '을(를) 쓰러뜨리고 런을 클리어했습니다.</p>'
          : '<h2>스테이지 ' + CUR.no + ' 클리어!</h2><p>' + CUR.name + ' 스테이지의 모든 라운드를 클리어했습니다.</p>') + '<button onclick="toMap()">맵으로</button> <button onclick="newGame()" style="margin-left:8px">다시 하기</button><div class="ovrs"><div class="mut" style="margin-bottom:6px">또는 라운드 선택</div>' + rsHtml() + '</div>' + (CUR.boss ? '<div style="margin-top:8px"><button onclick="openLeaderboard()">🏆 리더보드</button></div>' : ''));
        if (CUR.boss) promptRecord(true); // 리더보드: 올클리어 기록 (닉네임 입력)
        return;
      }
      state.si++;
      state.enemyEnterNext = true; // 같은 스테이지의 다음 라운드로 이어짐: 적 모션 enter(일어서기)를 재생
      // 스테이지 1·2: 라운드 1 → 2 사이에 아이리스 아웃(적 중심으로 닫힘) → 다음 라운드 시작 → 아이리스 인
      if ((CUR.no === 1 || CUR.no === 2) && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const an = $('enanim'), box = an && !an.hidden ? an : $('en'), r = box ? box.getBoundingClientRect() : null;
        const x = r && r.width ? r.left + r.width / 2 : innerWidth / 2, y = r && r.height ? r.top + r.height / 2 : innerHeight / 2;
        irisClose(x, y, 550).then(() => wait(150)).then(() => { startBattle(); irisOpen(x, y); });
        return;
      }
      startBattle();
    }
  }, uiCallbacks);
}

export function startBattle() {
  stopLoopPreview(); // 루프 확인 재생 중이면 끔
  hideReward(); // 보상 카드 화면이 열려 있었으면 닫음
  ensureRun(); // 리더보드: 런 기록이 없으면 새 런 시작
  state.patCache = {}; // 적 공격 패턴(무작위 위치)은 전투마다 새로
  state.dblStash = null; // 더블 타임 구간 동안 기억해 둔 패
  state.enemyDown = null; // 적 모션 초기화
  state.enemyEnter = performance.now(); // 적 모션: 라운드 시작 동작 (보스 = 매번 달려와 변신, rocker90 = enemyEnterChain일 때만 일어서기)
  state.enemyEnterChain = !!state.enemyEnterNext; // 피날레에서 바로 이어진 라운드인가
  state.enemyEnterNext = false;
  state.enemyFx = null;
  state.dblPending = null; // 더블 타임 첫 박에 예고한 헛박 자리 (그 칸이 하얗게 점멸, pxui.js)
  state.jumpEnd = null; // 아이템 '간주 점프' 자동 연주가 끝나는 시각 (main.js)
  state.lastH = -1; // 마지막으로 처리한 반 박 번호 (main.js)
  state.idleBeats = 0; // 방치 벌칙 카운트
  clearFinTimers();
  stopPreview(false, uiCallbacks);
  stopFinaleAudio(0.03);
  state.chartHits.clear();
  state.beatHits.clear();
  state.lastChartCyc = -999;

  const s = S[state.si];
  state.EB = $('noen').checked ? 0 : 4;
  state.CY = PL + state.EB;
  buildTrack();
  state.maxHp = state.hp = s.hp;
  state.deck = shuffle([...state.deck, ...state.discard]);
  state.discard = [];
  state.sel = null;
  state.pending = 0;
  state.combo = 0;
  state.buff = 0;
  state.stash = null;
  state.last = '';
  state.lastAct = -1;
  state.sg = 0;
  state.sp = 0;
  refill();
  state.sel = null;
  state.ch = 0;
  state.mlvl = 0;
  state.lvQ = [];

  state.LG.forEach((g, i) => {
    g.gain.cancelScheduledValues(state.ctx.currentTime);
    g.gain.setTargetAtTime(i === 0 ? 1 : 0, state.ctx.currentTime, 0.02);
  });

  const bpm = activeBpm(state.si);
  const d2 = 60 / bpm;
  const hasStem = hasAnyStem(state.si);
  const hasDrumStem = !!state.roundStems[state.si].bufs[5];
  // 게임 첫 입장: 준비 4박 + 연습 1사이클. 그 밖에는 라운드의 준비 사이클 수(s.pc)만큼.
  // 플레이어 시작 박(곡마다 설정, 패널 "플레이어 시작 n박" / config의 playStart)이 있으면 준비 페이즈 = 그 박 직전까지.
  // 없으면 예전 규칙: 라운드 1부터 시작할 때 준비 4박 + 연습 1사이클, 그 밖에는 라운드의 준비 사이클 수(s.pc)만큼
  const ps = playerStartBeat(state.si);
  let pre, off;
  if (ps != null) {
    off = ps - 1;
    pre = off % state.CY; // 박자 트랙 12칸이 플레이어 시작 박에서 1번 칸이 되도록
  } else {
    pre = state.seen ? 0 : PRE;
    const cycles = state.seen ? (s.pc || 0) : 1;
    off = pre + cycles * state.CY;
  }
  state.seen = true;
  const T = state.ctx.currentTime + 0.9;
  state.old = null;
  stopStemsAt(T, 0);
  startRoundStems(state.si, T, d2, 0.04);

  state.trk = { t0: T, dur: d2, si: state.si, nextN: 0, off, pre, m: s.m, hasStem, hasDrumStem, customOff: ps != null };
  // 노트 사이클 모드(스테이지 2): 단계 = 채보 노트. off(준비·연습)도 노트 수. 레이어 연출용으로 off가 몇 번째 박인지 계산
  state.trk.offBeat = off;
  if (noteCycle()) {
    state.trk.noteCycle = true;
    state.trk.n0 = firstSerialAfter(T);
    state.trk.offBeat = Math.max(0, Math.round((noteStepStart(off) - T) / d2));
  }
  // 레이어 유예: 플레이어 차례 첫 박부터 L0의 유예가 시작된다
  state.layerSup = TH.map((_, k) => (k === 0 ? state.trk.offBeat : null));
  state.lastL = -1;
  state.curCell = -2;
  state.mode = 'battle';
  ov();
  jd(off ? '준비' : '라운드 시작', 'm');
  setMus(state.mlvl);
  render();
  startTutorial(fireSlot); // 첫 전투: 스포트라이트 튜토리얼 (isTutorialDone이면 안 함, js/ui/tutorial.js)
}

/* 곡(라운드)마다 정한 플레이어 시작 박 (1부터, 시작 위치(1박)부터 센 박 번호). 패널 칸이 비어 있으면 null */
export function playerStartBeat(r) {
  const el = $('rps' + r);
  const v = el ? parseInt(el.value, 10) : NaN;
  return v >= 1 ? v : null;
}

export function newGame(i = 0) {
  state.si = i;
  // 라운드 1부터 새로 시작(스테이지 입장, [라운드 1] 버튼, 다시 하기)하면 준비 페이즈(준비 4박 + 연습 1사이클)를 다시 보여 준다.
  // 라운드에 pc(준비 사이클 수)가 있으면 그 규칙을 그대로 쓴다. 라운드 2 이상을 바로 고르면 준비 페이즈 없음
  if (i > 0) state.seen = true;
  else if (!(S[0] && S[0].pc)) state.seen = false;
  state.deck = [];
  state.discard = [];
  state.hand = Array(10).fill(null);
  const l = START_DECK;
  for (const k in l) {
    for (let j = 0; j < l[k]; j++) state.discard.push(k);
  }
  startBattle();
}

export function purgeDis() {
  const f = a => a.filter(c => c !== 'dis');
  state.deck = f(state.deck);
  state.discard = f(state.discard);
  state.hand = state.hand.map(c => c === 'dis' ? null : c);
  if (state.stash) state.stash = state.stash.map(c => c === 'dis' ? null : c);
  if (state.sel != null && !state.hand[state.sel]) state.sel = null;
}