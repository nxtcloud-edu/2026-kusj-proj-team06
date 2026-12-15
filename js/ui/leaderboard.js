/* ===== 리더보드 (스테이지별 등급 · 합산 점수 · 합산 클리어 시간) =====
   기록 한 줄 = 한 번의 플레이: 스테이지 1~4의 등급·점수·시간 + 합산 점수 + 합산 클리어 시간.
   스테이지 기록은 스테이지를 마칠 때 game/stageRec.js가 state.run.stages에 쌓고, 점수는 rank.js(데미지 × 등급 배율)로 계산한 값이다.
   정렬: 합산 점수 내림차순, 같으면 합산 클리어 시간 오름차순 (시간에 따른 점수 보너스는 없음).
   등록은 게임 종료(보스 클리어·패배) 때 결과창의 [기록 등록]에서만, 플레이 모드에서만 (개발 모드는 등록·갱신 불가).
   저장은 localStorage(난이도별). 서버·DB 연동은 추후.
   예전 형식(진척도·최대 콤보·Perfect)의 기록은 등급·시간 정보가 없어 새 표에 맞출 수 없으므로 읽지도 지우지도 않는다 (키 beatHand.leaderboard 그대로 둠). */
import { STAGE_DEFS } from '../config.js';
import { state } from '../state.js';
import { compareRuns, fmtTime } from '../game/rank.js';
import { gradeDataUrl } from './gradeBadge.js';

const KEY = 'beatHand.leaderboard.v2';
const NAME_KEY = 'beatHand.leaderboard.lastName';
const MAX = 10;
const STAGES = STAGE_DEFS.length; // 표시하는 스테이지 수 (1~4)
let modal = null, highlight = null, tab = 'casual';

export const LB_MODES = [
  { id: 'casual', n: '겁쟁이들의 쉼터' },
  { id: 'hardcore', n: '사나이 클럽' }
];

const modeOf = e => (e && LB_MODES.some(m => m.id === e.mode)) ? e.mode : null;
const modeName = id => (LB_MODES.find(m => m.id === id) || LB_MODES[0]).n;

/* --- 런 기록 --- */
export function ensureRun() {
  if (!state.run) state.run = { maxCombo: 0, perfect: 0, cleared: [], stages: [], startedAt: Date.now() };
  return state.run;
}

export function noteJudge(perf) {
  const r = ensureRun();
  if (perf) r.perfect++;
  if (state.combo > r.maxCombo) r.maxCombo = state.combo;
}

export function noteStageClear(node) {
  const r = ensureRun();
  if (!r.cleared.includes(node)) r.cleared.push(node);
}

/* --- 기록 만들기: 이번 플레이에서 달성한 스테이지별 등급·점수·시간을 그대로 옮긴다 (없는 스테이지는 null, 값을 만들어 넣지 않음) --- */
function snapshot(allClear) {
  const r = ensureRun();
  const stages = Array.from({ length: STAGES }, () => null);
  for (const s of r.stages || []) {
    const i = (s.no | 0) - 1;
    if (i >= 0 && i < STAGES) stages[i] = { grade: s.grade, score: s.score, timeMs: s.timeMs };
  }
  let totalScore = 0, totalTimeMs = 0;
  for (const s of stages) if (s) { totalScore += s.score; totalTimeMs += s.timeMs; }
  return {
    v: 2,
    id: Date.now() + '-' + Math.random().toString(36).slice(2, 7),
    mode: state.playMode || 'casual',
    allClear: !!allClear,
    stages,
    totalScore,
    totalTimeMs,
    at: Date.now()
  };
}

/* 정렬: 합산 점수 내림차순 → 합산 클리어 시간 오름차순 → 먼저 등록한 기록 */
export const compareEntries = (a, b) => compareRuns(a, b) || a.at - b.at;

const validEntry = e => e && e.v === 2 && Array.isArray(e.stages) && typeof e.totalScore === 'number' && typeof e.totalTimeMs === 'number';

function loadAll() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v.filter(validEntry) : [];
  } catch (_) {
    return [];
  }
}

export function loadBoard(mode) {
  return loadAll().filter(e => modeOf(e) === mode).sort(compareEntries).slice(0, MAX);
}

function saveAll(all) {
  saveBoard(LB_MODES.flatMap(m => all.filter(e => modeOf(e) === m.id).sort(compareEntries).slice(0, MAX)));
}

function saveBoard(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch (_) {}
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, c => {
    if (c === '&') return '&' + 'amp;';
    if (c === '<') return '&' + 'lt;';
    if (c === '>') return '&' + 'gt;';
    if (c === '"') return '&' + 'quot;';
    return '&' + '#39;';
  });
}

const fmt = n => Math.round(n).toLocaleString('ko-KR');

/* 스테이지 한 칸: 결과창과 같은 등급 이미지 (실패 = F), 도달하지 않았으면 '-' */
const gradeCell = s => (s
  ? '<img class="lb-gr" src="' + gradeDataUrl(s.grade, 4) + '" alt="' + esc(s.grade) + '" title="' + esc(s.grade) + ' · ' + fmt(s.score) + '점 · ' + fmtTime(s.timeMs) + '">'
  : '-');

/* --- 모달 (닉네임 입력 / 리더보드 표) --- */
function ensureModal() {
  if (modal) return;
  modal = document.createElement('div');
  modal.id = 'lbov';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.innerHTML = '<div class="lb-box"></div>';
  modal.addEventListener('click', e => {
    if (e.target === modal && modal.dataset.kind === 'board') closeLeaderboard();
  });
  document.body.appendChild(modal);
}

export const leaderboardOpen = () => !!(modal && modal.classList.contains('show'));

export function closeLeaderboard() {
  if (modal) modal.classList.remove('show');
  if (document.activeElement && modal && modal.contains(document.activeElement)) {
    document.activeElement.blur();
  }
}

/* 기록 저장 창. onDone(저장했는가)는 저장·저장 안 함으로 창이 끝났을 때 한 번 불린다 (결과창이 [기록 등록] 버튼을 치우는 데 씀) */
export function promptRecord(allClear, onDone) {
  if (!state.run) {
    if (onDone) onDone(false);
    return;
  }
  if (!state.playMode) { // 개발 모드: 기록 등록·갱신 불가 (런 기록만 비움)
    state.run = null;
    if (onDone) onDone(false);
    return;
  }
  const e = snapshot(allClear);
  ensureModal();
  modal.dataset.kind = 'name';
  modal.setAttribute('aria-label', '기록 저장');
  modal.firstElementChild.innerHTML = [
    '<h2>' + (allClear ? '🏆 ALL CLEAR!' : '💀 GAME OVER') + '</h2>',
    '<div class="lb-stg"><span>클리어 스테이지</span>' + e.stages.map((s, i) => '<div><i>' + (i + 1) + '</i>' + gradeCell(s) + '</div>').join('') + '</div>',
    '<div class="lb-sum">',
    '  <div class="lb-total"><span>합산 점수</span><b>' + fmt(e.totalScore) + '</b></div>',
    '  <div class="lb-total"><span>합산 클리어 시간</span><b>' + fmtTime(e.totalTimeMs) + '</b></div>',
    '</div>',
    '<label class="lb-name">닉네임 <input type="text" id="lbname" maxlength="12" autocomplete="off" spellcheck="false" placeholder="PLAYER"></label>',
    '<div class="lb-btns"><button type="button" id="lbsave">기록 저장</button> <button type="button" id="lbskip">저장 안 함</button></div>'
  ].join('');

  modal.classList.add('show');
  const inp = modal.querySelector('#lbname');
  try {
    inp.value = localStorage.getItem(NAME_KEY) || '';
  } catch (_) {}

  const save = () => {
    const name = (inp.value || '').trim().slice(0, 12) || 'PLAYER';
    try {
      localStorage.setItem(NAME_KEY, name);
    } catch (_) {}
    e.name = name;
    const all = loadAll();
    all.push(e);
    saveAll(all);
    state.run = null;
    if (onDone) onDone(true);
    openLeaderboard(e.id);
  };

  modal.querySelector('#lbsave').onclick = save;
  modal.querySelector('#lbskip').onclick = () => {
    state.run = null;
    if (onDone) onDone(false);
    closeLeaderboard();
  };
  inp.addEventListener('keydown', ev => {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      ev.stopPropagation();
      save();
    }
  });
  setTimeout(() => {
    inp.focus();
    inp.select();
  }, 30);
}

export function openLeaderboard(hl, mode) {
  ensureModal();
  highlight = hl || null;
  const rec = highlight ? loadAll().find(x => x.id === highlight) : null;
  tab = mode || (rec ? modeOf(rec) : (state.playMode || 'casual'));
  if (hl && !rec && state.playMode) tab = state.playMode;
  if (!LB_MODES.some(m => m.id === tab)) tab = 'casual';

  const list = loadBoard(tab);
  modal.dataset.kind = 'board';
  modal.setAttribute('aria-label', '리더보드');

  const rows = list.length
    ? list.map((e, i) => [
        '<tr' + (e.id === highlight ? ' class="me"' : '') + '>',
        '<td class="rk">' + (i + 1) + '</td>',
        '<td class="nm">' + esc(e.name || 'PLAYER') + '</td>',
        Array.from({ length: STAGES }, (_, k) => '<td class="gr">' + gradeCell(e.stages[k]) + '</td>').join(''),
        '<td class="sc">' + fmt(e.totalScore) + '</td>',
        '<td class="tm">' + fmtTime(e.totalTimeMs) + '</td>',
        '</tr>'
      ].join('')).join('')
    : '<tr><td colspan="' + (4 + STAGES) + '" class="lb-empty">아직 기록이 없습니다</td></tr>';

  const out = highlight && !list.some(e => e.id === highlight)
    ? '<p class="lb-out">이번 기록은 10위 안에 들지 못했습니다</p>'
    : '';

  const tabsHtml = LB_MODES.map(m =>
    '<button type="button" role="tab" class="lb-tab' + (m.id === tab ? ' on' : '') +
    '" data-m="' + m.id + '" aria-selected="' + (m.id === tab) + '">' + m.n + '</button>'
  ).join('');

  const resetBtnHtml = list.length
    ? ' <button type="button" id="lbreset" class="lb-danger">기록 초기화</button>'
    : '';

  // 머리글: 클리어 스테이지는 위에 통합 제목, 아래에 스테이지 1·2·3·4
  const head = '<thead><tr><th rowspan="2">순위</th><th rowspan="2">닉네임</th><th colspan="' + STAGES + '">클리어 스테이지</th><th rowspan="2">합산 점수</th><th rowspan="2">합산 클리어 시간</th></tr>' +
    '<tr class="lb-sub">' + Array.from({ length: STAGES }, (_, k) => '<th>' + (k + 1) + '</th>').join('') + '</tr></thead>';

  modal.firstElementChild.innerHTML = [
    '<h2>🏆 리더보드</h2>',
    '<div class="lb-tabs" role="tablist">' + tabsHtml + '</div>',
    '<table class="lb-tbl">' + head + '<tbody>' + rows + '</tbody></table>',
    out,
    '<div class="lb-btns"><button type="button" id="lbclose">닫기 (Esc)</button>' + resetBtnHtml + '</div>'
  ].join('');

  modal.querySelector('#lbclose').onclick = closeLeaderboard;
  modal.querySelectorAll('.lb-tab').forEach(b => {
    b.onclick = () => openLeaderboard(highlight, b.dataset.m);
  });
  const rb = modal.querySelector('#lbreset');
  if (rb) rb.onclick = askReset;
  modal.classList.add('show');
}
window.openLeaderboard = mode => openLeaderboard(null, mode);

export function resetLeaderboard(mode) {
  if (!mode) {
    try {
      localStorage.removeItem(KEY);
    } catch (_) {}
    return;
  }
  saveAll(loadAll().filter(e => modeOf(e) !== mode));
}
window.resetLeaderboard = resetLeaderboard;

function askReset() {
  const btns = modal.querySelector('.lb-btns');
  const m = tab;
  btns.innerHTML = [
    '<span class="lb-ask">' + modeName(m) + ' 기록 ' + loadBoard(m).length + '개를 모두 지울까요? 되돌릴 수 없습니다.</span> ',
    '<button type="button" id="lbyes" class="lb-danger">모두 지우기</button> ',
    '<button type="button" id="lbno">취소</button>'
  ].join('');
  btns.querySelector('#lbyes').onclick = () => {
    resetLeaderboard(m);
    openLeaderboard(null, m);
  };
  btns.querySelector('#lbno').onclick = () => openLeaderboard(highlight, m);
  btns.querySelector('#lbno').focus();
}

export function leaderboardKey(e) {
  if (!leaderboardOpen()) return false;
  if (e.key === 'Escape' && modal.dataset.kind === 'board') closeLeaderboard();
  if (modal.dataset.kind === 'board' && !e.repeat && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
    const i = LB_MODES.findIndex(m => m.id === tab);
    const n = LB_MODES.length;
    openLeaderboard(highlight, LB_MODES[(i + (e.key === 'ArrowRight' ? 1 : n - 1)) % n].id);
  }
  e.preventDefault();
  return true;
}
