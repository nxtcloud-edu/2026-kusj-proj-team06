/* ===== 리더보드 (스테이지 진척도 · 최대 콤보 · Perfect 수) =====
   런(run) 기록: state.run = { maxCombo, perfect, cleared: [스테이지 node], startedAt }
     - 첫 전투 시작(startBattle)에 만들고, 게임 오버·올클리어 때 기록을 남기면(또는 건너뛰면) 끝난다 → 다음 전투가 새 런
     - battle.js의 play()가 noteJudge(perf)로 Perfect 수·최대 콤보를 올리고, 스테이지를 클리어하면 noteStageClear()
   점수:
     진척도 = 클리어 스테이지 × 10,000 + 현재 스테이지 진행 비율(0~1) × 5,000 (올클리어 = 스테이지 수 × 10,000)
       현재 스테이지 진행 비율 = (지난 라운드 수 + 지금 라운드에서 깎은 적 체력 비율) ÷ 라운드 수
     콤보 = 최대 콤보 × 50, 정확도 = Perfect 수 × 100, 총점 = 셋의 합
   정렬: 총점 ↓ → 진척도 ↓ → 최대 콤보 ↓ → Perfect ↓ → 달성 시각 ↑. 상위 10개만 localStorage에 저장 */
import { STAGE_DEFS, S, CUR } from '../config.js';
import { state } from '../state.js';

const KEY = 'beatHand.leaderboard';
const MAX = 10;
let modal = null, highlight = null;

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
    allClear: !!allClear,
    stageNo: CUR.no, boss: !!CUR.boss, cleared, ratio,
    progress: cleared + ratio, // 진척도 비교용 (클리어 수 + 현재 스테이지 비율)
    maxCombo: r.maxCombo, perfect: r.perfect,
    progressScore, comboScore, perfectScore,
    totalScore: progressScore + comboScore + perfectScore,
    at: Date.now()
  };
}

export const compareEntries = (a, b) =>
  b.totalScore - a.totalScore || b.progress - a.progress || b.maxCombo - a.maxCombo || b.perfect - a.perfect || a.at - b.at;

export function loadBoard() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v.filter(e => e && typeof e.totalScore === 'number').sort(compareEntries).slice(0, MAX) : [];
  } catch (_) {
    return [];
  }
}
function saveBoard(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (_) {}
}

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Math.round(n).toLocaleString('ko-KR');
export const progressLabel = e => e.allClear ? 'ALL CLEAR' : (e.boss ? 'Boss' : 'Stage ' + e.stageNo) + ' - ' + Math.round(e.ratio * 100) + '%';

/* --- 모달 (닉네임 입력 / 리더보드 표) --- */
function ensureModal() {
  if (modal) return;
  modal = document.createElement('div');
  modal.id = 'lbov';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.innerHTML = '<div class="lb-box"></div>';
  modal.addEventListener('click', e => { if (e.target === modal && modal.dataset.kind === 'board') closeLeaderboard(); });
  document.body.appendChild(modal);
}
export const leaderboardOpen = () => !!(modal && modal.classList.contains('show'));
export function closeLeaderboard() {
  if (modal) modal.classList.remove('show');
  if (document.activeElement && modal && modal.contains(document.activeElement)) document.activeElement.blur();
}

/* 게임 오버(allClear=false) 또는 올클리어(true)에 부른다: 점수를 계산해 닉네임 입력창을 띄움 */
export function promptRecord(allClear) {
  if (!state.run) return; // 이미 기록했거나 런이 없음
  const e = snapshot(allClear);
  ensureModal();
  modal.dataset.kind = 'name';
  modal.setAttribute('aria-label', '기록 저장');
  modal.firstElementChild.innerHTML =
    '<h2>' + (allClear ? '🏆 ALL CLEAR!' : '💀 GAME OVER') + '</h2>' +
    '<div class="lb-sum">' +
      '<div><span>진척도</span><b>' + esc(progressLabel(e)) + '</b><i>' + fmt(e.progressScore) + '</i></div>' +
      '<div><span>최대 콤보</span><b>' + e.maxCombo + '</b><i>' + fmt(e.comboScore) + '</i></div>' +
      '<div><span>Perfect</span><b>' + e.perfect + '</b><i>' + fmt(e.perfectScore) + '</i></div>' +
      '<div class="lb-total"><span>총점</span><b>' + fmt(e.totalScore) + '</b></div>' +
    '</div>' +
    '<label class="lb-name">닉네임 <input type="text" id="lbname" maxlength="12" autocomplete="off" spellcheck="false" placeholder="PLAYER"></label>' +
    '<div class="lb-btns"><button type="button" id="lbsave">기록 저장</button> <button type="button" id="lbskip">저장 안 함</button></div>';
  modal.classList.add('show');
  const inp = modal.querySelector('#lbname');
  try { inp.value = localStorage.getItem(KEY + '.lastName') || ''; } catch (_) {}
  const save = () => {
    const name = (inp.value || '').trim().slice(0, 12) || 'PLAYER';
    try { localStorage.setItem(KEY + '.lastName', name); } catch (_) {}
    e.name = name;
    const list = loadBoard();
    list.push(e);
    list.sort(compareEntries);
    saveBoard(list.slice(0, MAX));
    state.run = null; // 이 런은 끝
    openLeaderboard(e.id);
  };
  modal.querySelector('#lbsave').onclick = save;
  modal.querySelector('#lbskip').onclick = () => { state.run = null; closeLeaderboard(); };
  inp.addEventListener('keydown', ev => {
    if (ev.key === 'Enter') { ev.preventDefault(); ev.stopPropagation(); save(); }
  });
  setTimeout(() => { inp.focus(); inp.select(); }, 30);
}

/* 리더보드 표. hl = 방금 저장한 기록 id (강조, 10위 밖이면 아래에 안내) */
export function openLeaderboard(hl) {
  ensureModal();
  highlight = hl || null;
  const list = loadBoard();
  modal.dataset.kind = 'board';
  modal.setAttribute('aria-label', '리더보드');
  const rows = list.length
    ? list.map((e, i) => '<tr' + (e.id === highlight ? ' class="me"' : '') + '><td class="rk">' + (i + 1) + '</td><td class="nm">' + esc(e.name || 'PLAYER') + '</td><td>' + esc(progressLabel(e)) + '</td><td>' + e.maxCombo + '</td><td>' + e.perfect + '</td><td class="sc">' + fmt(e.totalScore) + '</td></tr>').join('')
    : '<tr><td colspan="6" class="lb-empty">아직 기록이 없습니다</td></tr>';
  const out = highlight && !list.some(e => e.id === highlight) ? '<p class="lb-out">이번 기록은 10위 안에 들지 못했습니다</p>' : '';
  modal.firstElementChild.innerHTML =
    '<h2>🏆 리더보드</h2>' +
    '<table class="lb-tbl"><thead><tr><th>순위</th><th>닉네임</th><th>진척도</th><th>최대 콤보</th><th>Perfect</th><th>총점</th></tr></thead><tbody>' + rows + '</tbody></table>' + out +
    '<div class="lb-btns"><button type="button" id="lbclose">닫기 (Esc)</button></div>';
  modal.querySelector('#lbclose').onclick = closeLeaderboard;
  modal.classList.add('show');
}
window.openLeaderboard = () => openLeaderboard();

/* 키 입력 (main.js keydown 맨 앞쪽): 열려 있으면 Esc로 닫고(리더보드 표만) 다른 키는 막는다. 닉네임 칸 입력은 main.js가 먼저 통과시킴 */
export function leaderboardKey(e) {
  if (!leaderboardOpen()) return false;
  if (e.key === 'Escape' && modal.dataset.kind === 'board') closeLeaderboard();
  e.preventDefault();
  return true;
}
