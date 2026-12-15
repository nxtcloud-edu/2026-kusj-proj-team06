import { $, C, PEN, NODISC, usable, POOL, PAS, S, PL, PRE, CUR, NP, PENCAP, TH, comboMul, START_DECK, stageLabel } from '../config.js';
import { state, getPreviewDamage, shuffle, intro, hasAnyStem, activeBpm, noteCycle, patternRound, enemyBeatsOf, getActiveChart, strikeCount } from '../state.js';
import { drum, playCrunch, missTick } from '../audio/sfx.js';
import { clearFinTimers, stopPreview, stopFinaleAudio, stopStemsAt, startRoundStems, playRoundFinale, stopLoopPreview } from '../audio/stem.js';
import { timing, firstSerialAfter, noteStepStart, chartOccurrences, doubleStateOf } from './timing.js';
import { jd, pop, ov, render, buildTrack, setMus, rsHtml, paintTrack } from '../ui/render.js';
import { irisClose, irisOpen, wait } from '../ui/iris.js';
import { startTutorial } from '../ui/tutorial.js';
import { cardUseFx } from '../stage/cardFx.js';
import { beginStageRec, recordJudge, recordDamage, markWin, resumeRound, finishStage } from './stageRec.js';
import { showResult, removeResultButton } from '../ui/result.js';
import { showReward, hideReward } from '../ui/reward.js';
import { ensureRun, noteJudge, noteStageClear, promptRecord } from '../ui/leaderboard.js';

const uiCallbacks = { jd, pop, ov, render, setMus };

/* 저주 슬롯에 'curse' 카드 강제 배치 */
function applyCursedSlots() {
  (state.cursedSlots || []).forEach(idx => {
    if (idx >= 0 && idx < 10) state.hand[idx] = 'curse';
  });
}

export function draw() {
  if (!state.deck.length) {
    state.deck = shuffle(state.discard);
    state.discard = [];
  }
  return state.deck.pop() || null;
}

export function randomEmptySlot(ignorePending = false) {
  let empty = [];
  state.hand.forEach((c, i) => {
    if (!c && !(state.cursedSlots || []).includes(i)) empty.push(i);
  });
  // 점멸 예약 중인 슬롯은 빈 칸이 1개만 남았을 때도 다른 카드·헛박이 먼저 차지하지 않도록 보호
  if (!ignorePending && state.dblPending != null && state.dblPending >= 0) {
    empty = empty.filter(i => i !== state.dblPending);
  }
  return empty.length ? empty[(Math.random() * empty.length) | 0] : -1;
}

export function refill() {
  applyCursedSlots();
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
  // 저주 카드(curse)는 패시브 효과로 제거되지 않음
  let i = state.hand.findIndex(c => (c === 'dis' || c === 'bomb'));
  if (i < 0) i = state.hand.indexOf('noise');
  if (i < 0) {
    for (let j = 9; j >= 0; j--) {
      if (state.hand[j] && state.hand[j] !== 'curse') {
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
  if (!id || id === 'curse') return;
  cardUseFx(id, state.sel); // 날아가기·내려가기 연출 (보이기만 함, 판정은 이미 끝남)
  recordJudge(g || (perf ? 'p' : 'g')); // 결과창 판정 기록 (p/g/n/b)
  state.hand[state.sel] = null;
  drum(n, id, perf, se, g, isAccent);
  state.idleBeats = 0;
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
  if (d + accBonus > 0) state.enemyFx = { kind: 'hit', at: performance.now() };

  if (id === 'dis' || g === 'b') state.combo = 0;
  if (id === 'dis') {
    pop('불협화음! 헛박 +1');
    if (!addNoise()) {
      over();
      return;
    }
  }
  else if (!PEN(id)) state.combo += (isAccent && perf) ? 2 : 1;
  if (g !== 'b') TH.forEach((th, k) => { if (state.combo >= th) state.layerSup[k] = n; });
  noteJudge(perf);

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
  if (state.hand[i] === 'curse' || (state.cursedSlots || []).includes(i)) {
    jd('🔒 저주에 걸린 슬롯입니다', 'x');
    pop('사용할 수 없는 저주 카드입니다');
    return;
  }
  if (!state.hand[i]) {
    recordJudge('m'); // 결과창 판정 기록 (빈 칸 Miss)
    return penaltyMiss('빈 칸 Miss', '빈 칸을 눌렀어요');
  }
  const t = timing(ts, { jd, addNoise, over, render });
  if (!t) return;
  state.sel = i;
  play(t.n, t.perf, t.se, t.g, t.isAccent);
}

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

export const IDLE_LIMIT = 4;
function countIdleBeat(L) {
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
  const d = getPreviewDamage();
  const before = state.hp, hit = state.pending > 0;
  if (hit) {
    recordDamage(d); // 결과창 가한 데미지 기록
    state.hp -= d;
    pop('-' + d);
  }
  state.pending = 0;
  if (hit) window.dispatchEvent(new CustomEvent('hp-settle', { detail: { before, after: Math.max(0, state.hp), max: state.maxHp, dmg: d } }));
  if (state.hp <= 0) {
    state.hp = 0;
    render();
    win();
  }
}

export function enterEnemy(L) {
  state.stash = state.hand.map((c, idx) => ((state.cursedSlots || []).includes(idx) ? null : c));
  state.hand = Array(10).fill(null);
  applyCursedSlots();
  state.sel = null;
  state.nextFree = L;
  const freeSlots = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter(i => !state.hand[i]);
  shuffle(freeSlots).slice(0, NP).forEach(i => state.hand[i] = 'noise');
  state.enemyFx = { kind: 'attack', at: performance.now() };
  pop('패 보관! 헛박 카드 ' + NP + '장');
  jd('헛박 카드를 지우세요', 'x');
}

export function restoreHand() {
  if (!state.stash) return;
  const left = [];
  state.hand.forEach((c, i) => {
    if (c && c !== 'curse') left.push([c, i]);
  });
  state.hand = state.stash;
  state.stash = null;
  applyCursedSlots();
  state.sel = null;
  for (const [c, i] of left) {
    if (!state.hand[i]) state.hand[i] = c;
    else {
      const j = randomEmptySlot();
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

function enemyStrike() {
  let added = 0;
  for (let k = 0; k < strikeCount(); k++) {
    if (!addNoise()) {
      over();
      return;
    }
    added++;
  }
  state.enemyFx = { kind: 'attack', at: performance.now() };
  pop('⚔ 적 공격! 헛박 +' + added);
  jd('⚔ 적 공격! 헛박 ' + added + '장', 'x');
  const en = $('en');
  en.classList.remove('struck');
  void en.offsetWidth;
  en.classList.add('struck');
}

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

const quietBar = L => { const d = doubleStateOf(L); return d === 'pre' || d === 'post'; };
export const DBL_GAP = [[1, 0.3], [2, 0.4], [3, 0.3]];
function rollGap() {
  let x = Math.random();
  for (const [g, p] of DBL_GAP) if ((x -= p) < 0) return g;
  return DBL_GAP[DBL_GAP.length - 1][0];
}

function doubleTick(msg) {
  state.dblGap = (state.dblGap || 1) - 1;
  if (state.dblGap > 0) return true;
  state.dblGap = rollGap();
  if (!(S[state.si] && S[state.si].dblWarn)) return doubleStrike(msg);

  const i = state.dblPending;
  state.dblPending = null;

  if (i != null && i >= 0) {
    // 예약된 슬롯이 비어 있으면 그 자리에 헛박 생성 (이미 헛박·카드가 있으면 중복 배치하지 않고 다른 빈 슬롯 탐색)
    if (!state.hand[i]) {
      state.hand[i] = 'noise';
    } else if (!addNoise()) {
      over();
      return false;
    }
    if (msg) jd(msg, 'x');
    state.enemyFx = { kind: 'attack', at: performance.now() };
    const en = $('en');
    en.classList.remove('struck');
    void en.offsetWidth;
    en.classList.add('struck');
  } else if (state.hand.every(Boolean)) {
    // 패 10장이 이미 꽉 찬 상태에서 공격 타이밍이 오면 패배 판정
    if (!addNoise()) {
      over();
      return false;
    }
  }

  // 다음 공격에 헛박이 생성될 빈 슬롯 예약 (이미 헛박·저주가 있는 칸 제외)
  const nextSlot = randomEmptySlot(true);
  state.dblPending = nextSlot >= 0 ? nextSlot : null;
  return true;
}

function doubleStrike(msg) {
  if (!addNoise()) {
    over();
    return false;
  }
  if (msg) jd(msg, 'x');
  state.enemyFx = { kind: 'attack', at: performance.now() };
  const en = $('en');
  en.classList.remove('struck');
  void en.offsetWidth;
  en.classList.add('struck');
  return true;
}

function doubleBeat(L) {
  const inNow = doubleStateOf(L) === 'in';
  if (!inNow) {
    if (state.dblStash) endDouble();
    return false;
  }
  if (!state.dblStash) {
    state.dblStash = state.stash || state.hand.map(c => (c === 'noise' || c === 'curse' ? null : c));
    state.stash = null;
    state.hand = state.hand.map(c => (c === 'noise' || c === 'curse' ? c : null));
    applyCursedSlots();
    state.sel = null;
    pop('⚡ 더블 타임! 패 보관');
    state.dblGap = 1;
    if (S[state.si] && S[state.si].dblWarn) jd('⚠ 더블 타임! 하얗게 깜빡이는 칸에 헛박이 들어와요', 'x');
  }
  doubleTick('⚡ 더블 타임! 헛박');
  render();
  return true;
}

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
  applyCursedSlots();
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
  if (L >= o && doubleBeat(L)) return;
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
      countIdleBeat(L);
      if (state.mode !== 'battle') {
        render();
        return;
      }
    }
    if (p === PL) {
      settle();
      if (state.mode === 'battle' && !quietBar(L)) boom();
      if (state.mode === 'battle' && !quietBar(L)) enterEnemy(L);
    } else if (state.EB > 0 && p === state.CY - 1) {
      jam();
    }
  }
  render();
}

window.goTitle = () => {
  try { sessionStorage.setItem('skipIntro', '1'); } catch (_) {}
  location.reload();
};

export function over() {
  state.mode = 'idle';
  stopPreview(false, uiCallbacks);
  stopStemsAt(state.ctx ? state.ctx.currentTime : 0, 0.15);
  render();
  const res = finishStage(true); // 실패 결과 (F등급 · 플레이 경과 시간). 이미 만들었으면 null → 결과창 중복 표시 안 함
  if (!res) return;
  showResult(res, resultView(res));
  if (!state.playMode) promptRecord(false); // 개발 모드: 기록 등록 없이 런 기록만 비움 (기존 동작)
}

export function win() {
  markWin(state.si === S.length - 1); // 클리어 시간 확정 (마지막 라운드)
  state.mode = 'muted';
  clearFinTimers();
  stopPreview(false, uiCallbacks);
  playCrunch();
  stopStemsAt(state.ctx ? state.ctx.currentTime : 0, 0.04);
  if (state.trk) state.trk.stopAt = state.ctx ? state.ctx.currentTime : 0;
  pop('💥 콰직!');
  jd('💥 콰직! 음악 정지', 'p');

  if (state.dblStash) {
    state.dblStash.forEach(c => { if (c && c !== 'noise' && !PEN(c)) state.discard.push(c); });
    state.dblStash = null;
  }

  state.hand.forEach(c => {
    if (c && c !== 'noise' && !PEN(c)) state.discard.push(c);
  });
  state.hand = state.hand.map(c => (c === 'noise' || c === 'curse') ? c : null);
  applyCursedSlots();
  state.stash = null;
  state.deck = state.deck.filter(c => !PEN(c));
  state.discard = state.discard.filter(c => !PEN(c));
  for (let k = 0; k < 2; k++) {
    const i = state.hand.indexOf('noise');
    if (i >= 0) state.hand[i] = null;
  }
  state.sel = null;
  render();

  const r = shuffle(POOL).slice(0, 3);
  setTimeout(() => { if (state.mode === 'muted') showReward(r, pick); }, 360);
}

/* 플레이 모드 일반 스테이지 클리어 뒤: 아이리스 전환으로 맵에 돌아간다 (기존 진행) */
function clearToMap() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { window.toMap(); return; }
  const an = $('enanim'), box = an && !an.hidden ? an : $('en'), rc = box ? box.getBoundingClientRect() : null;
  const x = rc && rc.width ? rc.left + rc.width / 2 : innerWidth / 2, y = rc && rc.height ? rc.top + rc.height / 2 : innerHeight / 2;
  irisClose(x, y, 550).then(() => wait(150)).then(() => { window.toMap(); irisOpen(); });
}

/* 스테이지 결과창의 문구·버튼. 기존 창들(클리어·패배·기록 저장)의 표시 조건과 동작을 그대로 옮겼다.
   - 중간 스테이지 클리어(플레이 모드): [맵으로]만
   - 게임 종료(보스 클리어·패배)의 플레이 모드: [기록 등록](기록 저장 창) · [타이틀로] (+보스 클리어는 [리더보드] 보기).
     기록 등록 전에는 런 기록(state.run)을 비우지 않고, 저장·저장 안 함으로 창이 끝나면 [기록 등록]을 치워 중복 등록을 막는다
   - 개발 모드: 같은 결과창에 기존 개발용 버튼([맵으로] · [다시 하기] · 라운드 선택). 기록 등록 버튼은 없음 */
function resultView(res) {
  const dev = !state.playMode, boss = CUR.boss;
  const toTitle = { label: '타이틀로', onClick: () => window.goTitle() };
  const record = { id: 'rec', label: '🏆 기록 등록', primary: true, keep: true, onClick: () => promptRecord(!res.failed, () => removeResultButton('rec')) };
  const board = { label: '🏆 리더보드', keep: true, onClick: () => window.openLeaderboard() };
  const toMapBtn = { label: '맵으로', primary: true, onClick: () => window.toMap() };
  const again = { label: '다시 하기', onClick: () => newGame() };
  const rs = '<div class="ovrs"><div class="mut" style="margin-bottom:6px">또는 라운드 선택</div>' + rsHtml() + '</div>';
  if (res.failed) {
    return {
      note: stageLabel() + ' · ' + S[state.si].n + '에서 패배했어요. 헛박 카드가 11장째 들어갈 자리가 없습니다.',
      buttons: dev ? [{ ...toTitle, primary: true }] : [record, toTitle]
    };
  }
  if (!boss) {
    const note = CUR.name + ' 스테이지의 모든 라운드를 클리어했습니다.';
    if (!dev) return { note, buttons: [{ label: '맵으로', primary: true, onClick: clearToMap }] };
    return { note, buttons: [toMapBtn, again], extraHtml: rs };
  }
  const note = S[state.si].e + '을(를) 쓰러뜨리고 런을 클리어했습니다.';
  if (!dev) return { note, buttons: [record, board, toTitle] };
  return { note, buttons: [toMapBtn, again, board, toTitle], extraHtml: rs };
}
export function pick(id) {
  state.discard.push(id);
  state.enemyDown = performance.now();
  playRoundFinale(state.si, {
    preview: false,
    onComplete: () => {
      if (state.si === S.length - 1) {
        state.mode = 'idle';
        render();
        state.MV[CUR.node] = 1;
        noteStageClear(CUR.node);
        state.MC = CUR.node;
        state.MP = CUR.node;
        const res = finishStage(false); // 스테이지 결과 (등급 · 점수 · 클리어 시간). 이미 만들었으면 null → 결과창 중복 표시 안 함
        if (!res) return;
        showResult(res, resultView(res));
        if (!state.playMode && CUR.boss) promptRecord(true); // 개발 모드: 기록 등록 없이 런 기록만 비움 (기존 동작)
        return;
      }
      state.si++;
      state.enemyEnterNext = true;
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
  resumeRound(); // 보상·피날레로 기다린 시간은 클리어 시간에서 뺀다
  stopLoopPreview();
  hideReward();
  ensureRun();
  state.patCache = {};
  state.dblStash = null;
  state.enemyDown = null;
  state.enemyEnter = performance.now();
  state.enemyEnterChain = !!state.enemyEnterNext;
  state.enemyEnterNext = false;
  state.enemyFx = null;
  state.dblPending = null;
  state.jumpEnd = null;
  state.lastH = -1;
  state.idleBeats = 0;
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
  state.hand = Array(10).fill(null);
  applyCursedSlots();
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
  const ps = playerStartBeat(state.si);
  let pre, off;
  if (ps != null) {
    off = ps - 1;
    pre = off % state.CY;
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
  state.trk.offBeat = off;
  if (noteCycle()) {
    state.trk.noteCycle = true;
    state.trk.n0 = firstSerialAfter(T);
    state.trk.offBeat = Math.max(0, Math.round((noteStepStart(off) - T) / d2));
  }
  state.layerSup = TH.map((_, k) => (k === 0 ? state.trk.offBeat : null));
  state.lastL = -1;
  state.curCell = -2;
  state.mode = 'battle';
  ov();
  jd(off ? '준비' : '라운드 시작', 'm');
  setMus(state.mlvl);
  render();
  startTutorial(fireSlot);
}

export function playerStartBeat(r) {
  const el = $('rps' + r);
  const v = el ? parseInt(el.value, 10) : NaN;
  return v >= 1 ? v : null;
}

export function newGame(i = 0, resetRun = false) {
  state.si = i;
  beginStageRec(i === 0); // 스테이지 처음부터면 새 기록, 개발용 라운드 선택은 이어서
  if (i > 0) state.seen = true;
  else if (!(S[0] && S[0].pc)) state.seen = false;

  const alreadyHasDeck =
    state.deck.length > 0 ||
    state.discard.length > 0 ||
    state.hand.some(c => c && c !== 'curse') ||
    (state.stash && state.stash.some(c => c && c !== 'curse'));

  if (resetRun || !alreadyHasDeck) {
    state.deck = [];
    state.discard = [];
    state.hand = Array(10).fill(null);
    applyCursedSlots();
    const l = START_DECK;
    for (const k in l) {
      for (let j = 0; j < l[k]; j++) state.discard.push(k);
    }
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