/* ===== 플레이 모드 (타이틀 [플레이]) =====
   겁쟁이들의 쉼터 (casual)  = 카드를 마우스 클릭으로도 쓸 수 있다
   사나이 클럽     (hardcore) = 카드 사용은 키보드만 (마우스 클릭으로 카드를 쓰지 못함, 튜토리얼도 키로 진행)
   두 모드 공통: 개발 관련 편의 기능 없음 (개발자 도구 패널·` 키, 결과 창의 라운드 선택, 맵의 숫자키 바로 입장),
   전투 화면의 [🗺 맵으로] 버튼 없음. 타이틀 [개발]로 들어가면 예전처럼 모두 쓸 수 있다 (state.playMode = null).
   body 클래스: play-mode (두 모드 공통), mode-casual / mode-hardcore */
import { state } from '../state.js';

const MODES = [
  { id: 'casual', n: '겁쟁이들의 쉼터', ctl: '키보드 + 마우스', d: '마우스 클릭으로도 카드를 쓸 수 있어요' },
  { id: 'hardcore', n: '사나이 클럽', ctl: '키보드', d: '키보드로만 카드를 씁니다' }
];
let el = null, sel = 0, onPick = null;

export const isPlayMode = () => !!state.playMode;
export const isHardcore = () => state.playMode === 'hardcore';
export const modeSelectOpen = () => !!(el && el.classList.contains('show'));

/* 모드 적용 (null = 개발 모드: 제한 없음) */
export function applyPlayMode(mode) {
  state.playMode = mode || null;
  const b = document.body.classList;
  b.toggle('play-mode', !!mode);
  b.toggle('mode-casual', mode === 'casual');
  b.toggle('mode-hardcore', mode === 'hardcore');
}

function ensure() {
  if (el) return;
  el = document.createElement('div');
  el.id = 'modesel';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', '플레이 모드 선택');
  el.innerHTML = '<div class="ms-box"><h2>모드를 고르세요</h2><div class="ms-list">' +
    MODES.map((m, i) => '<button type="button" class="ms-btn ms-' + m.id + '" data-i="' + i + '" aria-label="' + m.n + ' · ' + m.d + '"><b>' + m.n + '</b><span class="ms-ctl">조작: ' + m.ctl + '</span><span>' + m.d + '</span></button>').join('') +
    '</div><button type="button" class="ms-back">뒤로 (Esc)</button></div>';
  document.body.appendChild(el);
  el.querySelectorAll('.ms-btn').forEach(b => {
    b.onclick = () => choose(+b.dataset.i);
    b.onmouseenter = () => select(+b.dataset.i);
  });
  el.querySelector('.ms-back').onclick = close;
  el.addEventListener('click', e => { if (e.target === el) close(); });
}

function select(i) {
  sel = (i + MODES.length) % MODES.length;
  el.querySelectorAll('.ms-btn').forEach(b => b.classList.toggle('sel', +b.dataset.i === sel));
  const b = el.querySelector('.ms-btn[data-i="' + sel + '"]');
  if (b && document.activeElement !== b) b.focus();
}

function close() {
  if (el) el.classList.remove('show');
  onPick = null;
  const p = document.getElementById('tplay');
  if (p) p.focus();
}

function choose(i) {
  const f = onPick, m = MODES[i];
  el.classList.remove('show');
  onPick = null;
  if (f && m) f(m.id);
}

/* pick(modeId)를 고르면 부름 */
export function openModeSelect(pick) {
  ensure();
  onPick = pick;
  el.classList.add('show');
  select(0);
}

/* 키 입력 (main.js keydown, 타이틀 키보다 먼저): ←→↑↓ 선택, Enter·Space 결정, Esc 뒤로. 열려 있으면 다른 키는 막음 */
export function modeKey(e) {
  if (!modeSelectOpen()) return false;
  e.preventDefault();
  if (e.repeat) return true;
  const k = e.key;
  if (k === 'ArrowLeft' || k === 'ArrowUp') select(sel - 1);
  else if (k === 'ArrowRight' || k === 'ArrowDown') select(sel + 1);
  else if (k === 'Enter' || k === ' ') choose(sel);
  else if (k === 'Escape') close();
  return true;
}
