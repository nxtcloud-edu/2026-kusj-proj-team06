/* ===== 리더보드 (스테이지 진척도 · 최대 콤보 · Perfect 수) ===== */
import { STAGE_DEFS, S, CUR } from '../config.js';
import { state } from '../state.js';

const KEY = 'beatHand.leaderboard';
const MAX = 10;
let modal = null, highlight = null, tab = 'casual';

export const LB_MODES = [
  { id: 'casual', n: '겁쟁이들의 쉼터' },
  { id: 'hardcore', n: '사나이 클럽' }
];

const modeOf = e => (e && LB_MODES.some(m => m.id === e.mode)) ? e.mode : null;
const modeName = id => (LB_MODES.find(m => m.id === id) || LB_MODES[0]).n;

/* --- 런 기록 --- */
export function ensureRun() {
  if (!state.run) state.run = { maxCombo: 0, perfect: 0, cleared: [], startedAt: Date.now() };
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

/* --- 점수 --- */
function snapshot(allClear) {
  const r = ensureRun(), total = STAGE_DEFS.length;
  const cleared = allClear ? total : Math.min(total, r.cleared.length);
  const hpRatio = state.maxHp ? Math.max(0, Math.min(1, (state.maxHp - Math.max(0, state.hp)) / state.maxHp)) : 0;
  const ratio = allClear ? 0 : Math.max(0, Math.min(1, ((state.si || 0) + hpRatio) / Math.max(1, S.length)));
  const progressScore = allClear ? total * 10000 : cleared * 10000 + Math.round(ratio * 5000);
  const comboScore = r.maxCombo * 50, perfectScore = r.perfect * 100;
  return {
    id: Date.now() + '-' + Math.random().toString(36).slice(2, 7),
    mode: state.playMode || 'casual',
    allClear: !!allClear,
    stageNo: CUR.no,
    boss: !!CUR.boss,
    cleared,
    ratio,
    progress: cleared + ratio,
    maxCombo: r.maxCombo,
    perfect: r.perfect,
    progressScore,
    comboScore,
    perfectScore,
    totalScore: progressScore + comboScore + perfectScore,
    at: Date.now()
  };
}

export const compareEntries = (a, b) =>
  b.totalScore - a.totalScore ||
  b.progress - a.progress ||
  b.maxCombo - a.maxCombo ||
  b.perfect - a.perfect ||
  a.at - b.at;

function loadAll() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v.filter(e => e && typeof e.totalScore === 'number') : [];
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

export const progressLabel = e =>
  e.allClear ? 'ALL CLEAR' : (e.boss ? 'Boss' : 'Stage ' + e.stageNo) + ' - ' + Math.round(e.ratio * 100) + '%';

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
    '<div class="lb-sum">',
    '  <div><span>진척도</span><b>' + esc(progressLabel(e)) + '</b><i>' + fmt(e.progressScore) + '</i></div>',
    '  <div><span>최대 콤보</span><b>' + e.maxCombo + '</b><i>' + fmt(e.comboScore) + '</i></div>',
    '  <div><span>Perfect</span><b>' + e.perfect + '</b><i>' + fmt(e.perfectScore) + '</i></div>',
    '  <div class="lb-total"><span>총점</span><b>' + fmt(e.totalScore) + '</b></div>',
    '</div>',
    '<label class="lb-name">닉네임 <input type="text" id="lbname" maxlength="12" autocomplete="off" spellcheck="false" placeholder="PLAYER"></label>',
    '<div class="lb-btns"><button type="button" id="lbsave">기록 저장</button> <button type="button" id="lbskip">저장 안 함</button></div>'
  ].join('');

  modal.classList.add('show');
  const inp = modal.querySelector('#lbname');
  try {
    inp.value = localStorage.getItem(KEY + '.lastName') || '';
  } catch (_) {}

  const save = () => {
    const name = (inp.value || '').trim().slice(0, 12) || 'PLAYER';
    try {
      localStorage.setItem(KEY + '.lastName', name);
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
        '<td>' + esc(progressLabel(e)) + '</td>',
        '<td>' + e.maxCombo + '</td>',
        '<td>' + e.perfect + '</td>',
        '<td class="sc">' + fmt(e.totalScore) + '</td>',
        '</tr>'
      ].join('')).join('')
    : '<tr><td colspan="6" class="lb-empty">아직 기록이 없습니다</td></tr>';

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

  modal.firstElementChild.innerHTML = [
    '<h2>🏆 리더보드</h2>',
    '<div class="lb-tabs" role="tablist">' + tabsHtml + '</div>',
    '<table class="lb-tbl"><thead><tr><th>순위</th><th>닉네임</th><th>진척도</th><th>최대 콤보</th><th>Perfect</th><th>총점</th></tr></thead>',
    '<tbody>' + rows + '</tbody></table>',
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