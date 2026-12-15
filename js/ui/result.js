/* ===== 스테이지 결과창 (클리어 · 실패) =====
   battle.js가 스테이지를 마치면(pick) 또는 패배하면(over) showResult(결과, { buttons })로 연다.
   결과 = stageRec.js의 finishStage가 만든 객체 (등급·판정 횟수·데미지·점수·시간·누적 합계).
   구성: 맨 위 가운데 등급 이미지 → 제목 → 판정 5종 횟수·비율 → 가한 데미지 × 등급 배율 = 점수 → 클리어(경과) 시간 → 누적 점수·시간.
   옵션: note = 제목 아래 설명 문구, extraHtml = 버튼 위 추가 영역(개발 모드의 라운드 선택),
         buttons = [{ id, label, onClick, primary, keep }]. 누르면 창을 닫고 onClick을 부른다 (keep이면 창을 열어 둔 채 onClick만, 예: 기록 등록·리더보드 보기).
   창이 떠 있는 동안은 Enter·Space가 주 버튼이고 다른 키는 막는다 (main.js keydown). 결과창은 한 번에 하나만 뜨고 다시 열면 내용을 바꿔 쓴다. */
import { JUDGES, GRADES, judgeRatios, fmtTime, fmtPct } from '../game/rank.js';
import { gradeDataUrl } from './gradeBadge.js';

let el = null, btns = [];

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Math.round(n).toLocaleString('ko-KR');

export const resultOpen = () => !!(el && el.classList.contains('show'));

function ensure() {
  if (el) return;
  el = document.createElement('div');
  el.id = 'resov';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.innerHTML = '<div class="rr-box"></div>';
  document.body.appendChild(el);
}

/* 버튼 하나 치우기 (예: 기록 등록을 마친 뒤 [기록 등록]) */
export function removeResultButton(id) {
  const i = btns.findIndex(b => b.def.id === id);
  if (i < 0) return;
  btns[i].el.remove();
  btns.splice(i, 1);
  const f = btns.find(b => b.def.primary) || btns[0];
  if (f && resultOpen()) f.el.focus();
}

export function hideResult() {
  if (el) el.classList.remove('show');
  if (document.activeElement && el && el.contains(document.activeElement)) document.activeElement.blur();
}

export function showResult(res, opts = {}) {
  if (!res) return;
  ensure();
  const R = judgeRatios(res.judge), t = R.total;
  const stage = '스테이지 ' + res.no + ' · ' + res.name;
  const title = res.failed ? '💀 ' + stage + ' 실패' : res.boss ? '☠ 보스 격파! 런 클리어' : '🏁 ' + stage + ' 클리어!';
  const rows = JUDGES.map(([k, name]) =>
    '<tr class="rr-' + k + '"><th>' + name + '</th><td>' + fmt(res.judge[k]) + '</td><td>' + fmtPct(R[k], t) + '</td></tr>').join('');
  const gradeLabel = res.grade;
  el.setAttribute('aria-label', '스테이지 결과 ' + gradeLabel);
  const tot = res.totals || { score: res.score, timeMs: res.timeMs, count: 1 };
  el.firstElementChild.innerHTML = [
    '<img class="rr-grade' + (res.grade === 'SS' ? ' ss' : '') + '" src="' + gradeDataUrl(res.grade, 14) + '" alt="등급 ' + esc(gradeLabel) + '">',
    '<h2>' + esc(title) + '</h2>',
    opts.note ? '<p class="rr-note">' + esc(opts.note) + '</p>' : '',
    '<table class="rr-judge"><thead><tr><th>판정</th><th>횟수</th><th>비율</th></tr></thead><tbody>' + rows + '</tbody></table>',
    '<div class="rr-pgn">Perfect+Good+Normal 비율 <b>' + fmtPct(R.pgn, t) + '</b>' + (t ? ' · 전체 판정 ' + fmt(t) + '회' : ' · 판정 기록 없음') + '</div>',
    '<div class="rr-calc">가한 데미지 <b>' + fmt(res.damage) + '</b> × 등급 배율 <b>' + Math.round(res.mult * 100) + '%</b> (' + esc(res.grade) + ') = <strong>' + fmt(res.score) + '점</strong></div>',
    '<div class="rr-time">' + (res.failed ? '플레이 경과 시간' : '클리어 시간') + ' <b>' + fmtTime(res.timeMs) + '</b></div>',
    res.goldGiven ? '<div class="rr-gold">획득 골드 <b>+' + fmt(res.gold) + 'G</b> <small>(' + fmt(res.goldBase) + ' × ' + Math.round(res.goldMult * 100) + '%)</small> · 보유 골드 <b>' + fmt(res.goldTotal) + 'G</b></div>' : '',
    '<div class="rr-sum">누적 (' + tot.count + '개 스테이지) 점수 <b>' + fmt(tot.score) + '</b> · 시간 <b>' + fmtTime(tot.timeMs) + '</b></div>',
    opts.extraHtml ? '<div class="rr-extra">' + opts.extraHtml + '</div>' : '',
    '<div class="rr-btns"></div>'
  ].join('');
  el.firstElementChild.style.setProperty('--gc', GRADES[res.grade].color === 'rainbow' ? '#ffd27a' : GRADES[res.grade].color);

  const bar = el.querySelector('.rr-btns');
  el.querySelectorAll('.rr-extra button').forEach(x => x.addEventListener('click', hideResult)); // 추가 영역 버튼(라운드 선택)은 자기 동작을 하고 창도 닫는다
  const list = opts.buttons && opts.buttons.length ? opts.buttons : [{ label: '닫기', primary: true }];
  btns = list.map(b => {
    const x = document.createElement('button');
    x.type = 'button';
    x.textContent = b.label;
    if (b.primary) x.classList.add('main');
    x.onclick = () => { if (!b.keep) hideResult(); if (b.onClick) b.onClick(); };
    bar.appendChild(x);
    return { el: x, def: b };
  });
  el.classList.add('show');
  const first = btns.find(b => b.def.primary) || btns[0];
  setTimeout(() => { if (first && resultOpen()) first.el.focus(); }, 30);
}

/* 키 입력 (main.js keydown). 열려 있으면 Enter·Space = 주 버튼, Esc = 닫기 버튼, 그 밖의 키는 막는다.
   Tab·방향키는 버튼 사이 이동을 위해 통과 */
export function resultKey(e) {
  if (!resultOpen()) return false;
  if (e.key === 'Tab' || e.key.startsWith('Arrow')) return true;
  e.preventDefault();
  if (e.repeat) return true;
  if (e.key === 'Enter' || e.key === ' ') {
    const f = btns.find(b => b.el === document.activeElement) || btns.find(b => b.def.primary) || btns[0];
    if (f) f.el.click();
  } else if (e.key === 'Escape') {
    const c = btns.find(b => !b.def.onClick);
    if (c) c.el.click();
  }
  return true;
}
