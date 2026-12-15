/* ===== 첫 전투 스포트라이트 튜토리얼 (2단계, 직접 눌러 익히기) =====
   1단계: 전투를 멈추고(오디오 컨텍스트 suspend = 박·노트·음원이 모두 멈춤) 화면을 어둡게 덮은 뒤 '내 덱' 버튼만 밝게 + 펄스 테두리.
          덱을 열면 1단계 완료. 덱 창을 닫으면 패(카드 10칸)를 비추며 '박자에 눌러 카드를 사용하세요…' 안내 → 패를 누르면(또는 Enter·Space) 2단계.
   2단계: 전투를 다시 진행해 첫 적 카드(헛박 'noise')가 패에 들어온 뒤, 다음 노트의 Perfect 타이밍(노트 시각 15ms 전)에 멈추고 그 카드만 스포트라이트.
          그 카드를 클릭하면 멈춘 시각(= 노트 시각) 그대로 실제 판정(fireSlot)을 해 Perfect로 제거하고 튜토리얼 끝 → 정상 전투.
   멈춰 있는 동안에는 투명한 막(.tut-block)이 다른 클릭을, tutorialKey()가 키 입력을 막는다 (덱 창이 열려 있을 때 Esc만 허용).
   적 카드를 기다리며 전투가 진행되는 동안(3)은 막지 않아 평소처럼 카드를 쓸 수 있다.
   오른쪽 위 [튜토리얼 건너뛰기]로 언제든 끝낼 수 있다. 끝나면 isTutorialDone을 메모리(state)에만 기록한다:
   같은 실행 중 다시 하기·라운드 선택에서는 반복하지 않고, 게임을 껐다 켜면(새로고침 포함) 다시 나온다. 바로 다시 보려면 콘솔에서 resetTutorial() */
import { $ } from '../config.js';
import { state, intro, getActiveChart } from '../state.js';
import { hT } from '../audio/engine.js';
import { chartOccurrences } from '../game/timing.js';
import { isDeckOpen, openDeck } from './deck.js';
import { render, pop } from './render.js';
import { slotKeyName, slotFromEvent } from '../keys.js';

// 0 = 꺼짐, 1 = 덱 버튼 스포트라이트, 2 = 덱 창 열림(덮개 숨김), 5 = 패 안내(멈춘 채), 3 = 전투 진행하며 첫 적 카드 기다림, 4 = 적 카드 스포트라이트
const HAND_TIP = '박자에 맞춰 키를 눌러 카드를 사용하세요. 패가 가득 차면 게임 오버입니다.';
// 사나이 클럽(키보드만): 덱은 Enter, 적 카드는 그 칸의 숫자키로 진행
const hard = () => state.playMode === 'hardcore';
const slotKey = i => slotKeyName(i); // 설정에서 지정한 키 이름 (기본: 그 칸의 숫자)
const DECK_TIP = () => hard() ? 'Enter를 눌러 내 덱을 확인하세요' : '내 덱을 눌러 가진 카드를 확인하세요';
const ENEMY_TIP = () => hard() ? slotKey(slot) + ' 키를 눌러 적 카드를 제거하세요!' : '적 카드를 눌러 제거하세요!';
let step = 0, slot = -1, raf = 0, root = null, spot = null, badge = null;
let fire = null, target = null; // fire = battle.js의 fireSlot (startTutorial로 받음), target = 멈출 노트 시각(들리는 시각)

/* t(들리는 시각) 뒤의 첫 플레이어 노트 시각: 채보가 있으면 채보 노트, 없으면 정박 (준비·연습 구간 뒤) */
function nextNoteAfter(t) {
  const k = state.trk;
  if (!k) return null;
  if (getActiveChart()) {
    const o = chartOccurrences(t, t + 8 * k.dur)[0];
    return o ? o.t : null;
  }
  return k.t0 + Math.max(k.off, Math.ceil((t - k.t0) / k.dur)) * k.dur;
}

export const isTutorialDone = () => !!state.isTutorialDone; // 메모리에만 (게임을 다시 켜면 초기화)
export const tutorialActive = () => step > 0;
/* 일시정지(ui/pause.js)를 막아야 하는 단계: 튜토리얼이 스스로 전투를 멈춰 둔 단계(1·2·4·5)만.
   3단계(적 카드를 기다리며 전투가 평소처럼 진행)는 일반 전투와 같으므로 일시정지할 수 있다 */
export const tutorialBlocksPause = () => step > 0 && step !== 3;
window.resetTutorial = () => { state.isTutorialDone = false; };

/* 전투 일시정지/재개. state.tutPause가 켜져 있으면 효과음(sfx.js)·ensureAudio가 컨텍스트를 다시 켜지 않는다 */
function pauseGame(on) {
  state.tutPause = on;
  const c = state.ctx;
  if (!c) return;
  if (on && c.state === 'running') c.suspend().catch(() => {});
  if (!on && c.state === 'suspended') c.resume().catch(() => {});
}

function ensureDom() {
  if (root) return;
  root = document.createElement('div');
  root.id = 'tut';
  root.innerHTML = '<div class="tut-block"></div><div class="tut-spot"></div><div class="tut-badge" role="status" aria-live="polite"></div>' +
    '<button type="button" id="tutskip">튜토리얼 건너뛰기</button>';
  document.body.appendChild(root);
  spot = root.querySelector('.tut-spot');
  badge = root.querySelector('.tut-badge');
  spot.onclick = () => { if (step === 4 && !hard()) removeEnemyCard(); else if (step === 5) toEnemyStep(); }; // 사나이 클럽은 적 카드를 키로만
  $('tutskip').onclick = e => { e.currentTarget.blur(); finish(); };
}

/* 덮개 모양: 'on' = 어둡게 + 스포트라이트 + 배지, 'wait' = 건너뛰기 버튼만(전투 진행 중, 클릭·키 입력은 평소대로), '' = 숨김 */
function show(mode, clickable) {
  root.className = mode + (clickable ? ' click' : '');
  document.body.classList.toggle('tut-1', step === 1); // 1단계: 덱 버튼을 덮개 위로
}

/* 대상 el 둘레에 스포트라이트 구멍을 내고 배지를 옆(left) 또는 위(above, 자리가 없으면 아래)에 둔다 */
function place(el, text, where) {
  if (!el) return;
  const r = el.getBoundingClientRect(), pad = 6;
  spot.style.left = (r.left - pad) + 'px';
  spot.style.top = (r.top - pad) + 'px';
  spot.style.width = (r.width + 2 * pad) + 'px';
  spot.style.height = (r.height + 2 * pad) + 'px';
  if (badge.textContent !== text) badge.textContent = text;
  const s = badge.style;
  // 글자가 커졌으므로 배지는 줄바꿈하고, 대상 옆 남은 폭 / 화면 폭 안에서만 자란다
  s.maxWidth = where === 'left' ? Math.max(160, r.left - pad - 14 - 8) + 'px' : (innerWidth - 16) + 'px';
  if (where === 'left') {
    s.left = 'auto';
    s.right = (innerWidth - r.left + pad + 14) + 'px';
    const hh = badge.offsetHeight;
    s.top = Math.max(8 + hh / 2, Math.min(innerHeight - 8 - hh / 2, r.top + r.height / 2)) + 'px';
    s.transform = 'translateY(-50%)';
  } else {
    const hh = badge.offsetHeight, ww = badge.offsetWidth;
    const up = r.top - pad - 14 - hh > 8;
    s.right = 'auto';
    s.left = Math.max(8 + ww / 2, Math.min(innerWidth - 8 - ww / 2, r.left + r.width / 2)) + 'px';
    s.top = (up ? r.top - pad - 14 : r.bottom + pad + 14) + 'px';
    s.transform = up ? 'translate(-50%,-100%)' : 'translate(-50%,0)';
  }
}

const slotEl = i => document.querySelectorAll('#hand .sl')[i] || $('hand');

function tick() {
  raf = 0;
  if (!step) return;
  state.idleBeats = 0; // 튜토리얼 동안은 방치 벌칙을 세지 않는다
  if (step === 1) {
    if (isDeckOpen()) { step = 2; show(''); } // 1단계 완료: 덱 창을 보는 동안 덮개를 치운다 (전투는 계속 멈춤)
    else place($('deckbtn'), DECK_TIP(), 'left');
  } else if (step === 2) {
    // 덱 창이 완전히 닫히면(닫힘 애니메이션 240ms 뒤) 패 안내: 멈춘 채 패를 비춤. 패를 누르면 2단계
    if (!$('deckov').classList.contains('show')) { step = 5; show('on tip', true); place($('hand'), HAND_TIP, 'above'); }
  } else if (step === 5) {
    place($('hand'), HAND_TIP, 'above');
  } else if (step === 3) {
    // 적 카드가 패에 있으면 다음 노트를 정해 두고, 그 Perfect 타이밍(노트 15ms 전)에 멈춘다
    const i = state.mode === 'battle' && !intro() ? state.hand.indexOf('noise') : -1;
    if (i < 0) target = null;
    else {
      const now = hT();
      if (target == null || now > target + 0.06) target = nextNoteAfter(now + 0.12); // 지나쳤으면 다음 노트
      if (target != null && now >= target - 0.015) { slot = i; step = 4; pauseGame(true); show('on', !hard()); place(slotEl(i), ENEMY_TIP(), 'above'); }
    }
  } else if (step === 4) {
    if (state.hand[slot] !== 'noise') { finish(); return; } // 다른 이유로 사라졌으면 그냥 끝냄
    place(slotEl(slot), ENEMY_TIP(), 'above');
  }
  raf = requestAnimationFrame(tick);
}

/* 패 안내 다음: 2단계 = 전투를 다시 진행하며 첫 적 카드를 기다림 */
function toEnemyStep() {
  step = 3;
  show('wait');
  pauseGame(false);
}

function removeEnemyCard() {
  const i = slot;
  // 재개를 요청해도 이 줄들이 도는 동안 오디오 시계는 멈춘 시각(= 노트 시각) 그대로라 바로 판정하면 Perfect
  pauseGame(false);
  if (fire && state.hand[i] === 'noise') fire(i, performance.now());
  if (state.hand[i] === 'noise') { state.hand[i] = null; pop('적 카드 제거!'); render(); } // 같은 박에 이미 쳤으면 판정 없이 지움
  finish();
}

function finish() {
  step = 0;
  slot = -1;
  target = null;
  state.isTutorialDone = true;
  if (root) show('');
  pauseGame(false);
}

/* 전투 시작(battle.js의 startBattle) 끝에서 부른다. 첫 라운드이고 아직 안 했을 때만 */
export function startTutorial(fireFn) {
  fire = fireFn || fire;
  if (step || isTutorialDone() || state.si !== 0 || state.mode !== 'battle') return;
  ensureDom();
  step = 1;
  pauseGame(true);
  show('on');
  place($('deckbtn'), DECK_TIP(), 'left');
  if (!raf) raf = requestAnimationFrame(tick);
}

/* 키 입력 (main.js keydown 맨 앞쪽). 튜토리얼 중이면 막고 true. 덱 창이 열려 있을 때 Esc(닫기)만 통과 */
export function tutorialKey(e) {
  if (!step) return false;
  if (step === 2 && e.key === 'Escape') return false;
  if (step === 3) return false; // 적 카드를 기다리는 동안은 평소처럼 카드를 쓸 수 있다
  e.preventDefault();
  if (step === 5 && !e.repeat && (e.key === 'Enter' || e.code === 'Space')) toEnemyStep(); // 패 안내는 Enter·Space로도 넘김
  if (step === 1 && !e.repeat && (e.key === 'Enter' || e.code === 'Space')) openDeck(); // 덱 열기 (키보드)
  if (step === 4 && !e.repeat && slotFromEvent(e) === slot) removeEnemyCard(); // 적 카드 칸의 숫자키 = 멈춘 노트 시각 그대로 Perfect
  return true;
}
