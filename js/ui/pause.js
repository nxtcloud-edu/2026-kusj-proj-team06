/* ===== ESC 일시정지 메뉴 (전투 중) =====
   메뉴: 게임 재개 / 볼륨 설정 / 키 바인딩(화면만, 실제 변경 기능은 추후).
   멈추는 방법은 튜토리얼과 같다: 오디오 컨텍스트를 suspend하면 hT()(들리는 시각)가 멈춰서 박·턴·카드 보충·음원·리듬 판정이 모두 멈추고,
   resume하면 같은 시각에서 이어지므로 음악과 판정 타이밍이 어긋나지 않는다.
   그 밖에 main.js의 loop가 state.paused 동안 그리기·진행을 건너뛰고(화면 정지), CSS가 DOM 애니메이션을 멈춘다 (body.paused).
   재개(버튼·ESC)는 3→2→1 카운트다운 뒤에 한다. 카운트다운 중에도 컨텍스트는 멈춘 채라 입력·MISS 판정이 생기지 않고, ESC를 누르면 다시 메뉴로 돌아간다.
   state.paused: 메뉴·카운트다운 동안 true (sfx.js·ensureAudio가 이 동안 컨텍스트를 다시 켜지 않음). state.pauseOff: 멈춰 있던 시간 누적(ms) */
import { state } from '../state.js';
import { isDeckOpen } from './deck.js';
import { tutorialActive } from './tutorial.js';
import { saveSettings } from '../settings.js';
import { refreshTitleBgmVolume } from '../audio/titleAudio.js';
import { ACTIONS, getKey, keyName, isKey, setKey, resetKeys, isDefault, onKeysChange } from '../keys.js';

const $ = id => document.getElementById(id);
let el = null, view = 'main', counting = false, cdTimer = 0, pausedAt = 0;
let standalone = false, onSettingsClose = null; // 메인 화면에서 연 설정창 (일시정지와 무관, 같은 화면·같은 값을 재사용)

export const isPaused = () => !!state.paused;

const KEY_NOTE = '변경할 항목의 [변경]을 누른 뒤 새 키를 누르세요. (Esc = 취소)';
let capAction = null, keyMsg = KEY_NOTE; // 키 지정 대기 중인 동작, 안내·오류 문구

function ensure() {
  if (el) return;
  el = document.createElement('div');
  el.id = 'pausemenu';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', '일시정지');
  el.innerHTML =
    '<div class="pm-box">' +
      '<div class="pm-view" data-v="main"><h2>일시정지</h2>' +
        '<button type="button" class="pm-btn" id="pm-resume">게임 재개 (<span class="pm-esc">Esc</span>)</button>' +
        '<button type="button" class="pm-btn" id="pm-vol">볼륨 설정</button>' +
        '<button type="button" class="pm-btn" id="pm-keys">키 바인딩</button>' +
      '</div>' +
      '<div class="pm-view" data-v="set"><h2>설정</h2>' +
        '<button type="button" class="pm-btn" id="pm-s-vol">볼륨 설정</button>' +
        '<button type="button" class="pm-btn" id="pm-s-keys">키 바인딩</button>' +
        '<button type="button" class="pm-btn" id="pm-s-close">닫기 (<span class="pm-esc">Esc</span>)</button>' +
      '</div>' +
      '<div class="pm-view" data-v="vol"><h2>볼륨 설정</h2>' +
        '<label class="pm-row"><span>전체 음량</span><input type="range" id="pm-master" min="0" max="100" step="1"><output id="pm-master-v"></output></label>' +
        '<label class="pm-row"><span>효과음</span><input type="range" id="pm-sfx" min="0" max="150" step="1"><output id="pm-sfx-v"></output></label>' +
        '<button type="button" class="pm-btn pm-back">뒤로 (<span class="pm-esc">Esc</span>)</button>' +
      '</div>' +
      '<div class="pm-view" data-v="keys"><h2>키 바인딩</h2>' +
        '<ul class="pm-keys" id="pm-keylist"></ul>' +
        '<p class="pm-note" id="pm-keynote" role="status" aria-live="polite"></p>' +
        '<button type="button" class="pm-btn" id="pm-keyreset">기본 키로 초기화</button>' +
        '<button type="button" class="pm-btn pm-back">뒤로 (<span class="pm-esc">Esc</span>)</button>' +
      '</div>' +
    '</div>' +
    '<div class="pm-count" id="pm-count" aria-live="assertive"></div>';
  document.body.appendChild(el);
  $('pm-resume').onclick = startCountdown;
  $('pm-vol').onclick = () => setView('vol');
  $('pm-keys').onclick = () => setView('keys');
  $('pm-s-vol').onclick = () => setView('vol');
  $('pm-s-keys').onclick = () => setView('keys');
  $('pm-s-close').onclick = closeSettings;
  el.querySelectorAll('.pm-back').forEach(b => { b.onclick = () => setView(home()); });
  $('pm-master').oninput = e => setMaster(+e.target.value);
  $('pm-sfx').oninput = e => setSfx(+e.target.value);
  $('pm-keylist').onclick = e => {
    const b = e.target.closest('button[data-a]');
    if (b) startCapture(b.dataset.a);
  };
  $('pm-keyreset').onclick = () => {
    capAction = null;
    resetKeys();
    keyMsg = '기본 키로 되돌렸습니다.';
    renderKeys();
  };
  onKeysChange(() => { if (el && view === 'keys') renderKeys(); });
}

/* ===== 키 바인딩 화면 (타이틀·일시정지 공용, 값은 js/keys.js) ===== */
function renderKeys() {
  $('pm-keylist').innerHTML = ACTIONS.map(a =>
    '<li' + (capAction === a.id ? ' class="cap"' : '') + '><span>' + a.name + '</span><kbd>' + (capAction === a.id ? '키를 누르세요…' : keyName(getKey(a.id))) + '</kbd>' +
    '<button type="button" data-a="' + a.id + '" aria-label="' + a.name + ' 키 변경">' + (capAction === a.id ? '대기 중' : '변경') + '</button></li>').join('');
  $('pm-keynote').textContent = keyMsg;
  $('pm-keyreset').disabled = isDefault();
  refreshEsc();
}

function startCapture(id) {
  capAction = id;
  keyMsg = '"' + ACTIONS.find(a => a.id === id).name + '"에 지정할 키를 누르세요. (Esc = 취소)';
  renderKeys();
  const b = $('pm-keylist').querySelector('button[data-a="' + id + '"]');
  if (b) b.focus();
}

/* 키 지정 대기 중인 입력 (설정창·일시정지 메뉴의 키 처리보다 먼저). 처리했으면 true */
function captureKey(e) {
  if (!capAction) return false;
  e.preventDefault();
  e.stopPropagation();
  if (e.repeat || ['Shift', 'Control', 'Alt', 'Meta', 'AltGraph', 'CapsLock'].includes(e.key)) return true;
  const id = capAction;
  if (e.key === 'Escape') {
    capAction = null;
    keyMsg = KEY_NOTE;
  } else {
    const r = setKey(id, e.code);
    if (r.ok) {
      capAction = null;
      keyMsg = '변경했습니다. ' + KEY_NOTE;
    } else {
      keyMsg = r.msg + ' 다른 키를 누르세요. (Esc = 취소)';
    }
  }
  renderKeys();
  const b = capAction ? null : $('pm-keylist').querySelector('button[data-a="' + id + '"]');
  if (b) b.focus();
  return true;
}

/* "(Esc)" 안내 글자: 일시정지 중에는 지정한 일시정지 키, 메인 화면 설정창은 Esc */
function refreshEsc() {
  const n = standalone ? 'Esc' : keyName(getKey('pause'));
  el.querySelectorAll('.pm-esc').forEach(s => { s.textContent = n; });
}

const home = () => (standalone ? 'set' : 'main');

function setView(v) {
  view = v;
  capAction = null;
  keyMsg = KEY_NOTE;
  el.querySelectorAll('.pm-view').forEach(p => p.classList.toggle('on', p.dataset.v === v));
  if (v === 'vol') {
    $('pm-master').value = Math.round(state.masterVol * 100);
    $('pm-sfx').value = Math.round(state.sfxGainVal * 100);
    showVol();
  }
  if (v === 'keys') renderKeys(); else refreshEsc();
  const f = v === 'main' ? $('pm-resume') : v === 'set' ? $('pm-s-vol') : v === 'vol' ? $('pm-master') : (el.querySelector('[data-v="keys"] button[data-a]') || el.querySelector('[data-v="keys"] .pm-back'));
  if (f) f.focus();
}

function showVol() {
  $('pm-master-v').textContent = Math.round(state.masterVol * 100) + '%';
  $('pm-sfx-v').textContent = Math.round(state.sfxGainVal * 100) + '%';
}

/* 컨텍스트가 멈춰 있어도 다시 켜질 때 바로 이 값으로 들리도록, 예약된 변화를 지우고 지금 시각의 값으로 못박는다 */
function setGain(node, v) {
  if (!node || !state.ctx) return;
  node.gain.cancelScheduledValues(state.ctx.currentTime);
  node.gain.value = v; // 예약 변화를 지운 뒤 바로 대입 → 멈춰 있는 동안에도 즉시 바뀐다
}
function setMaster(p) {
  state.masterVol = Math.max(0, Math.min(1, p / 100));
  if (!state.muted) setGain(state.MG, state.masterVol);
  refreshTitleBgmVolume(); // 메인 화면 BGM(<audio>)에도 즉시 반영
  saveSettings();
  showVol();
}
function setSfx(p) {
  state.sfxGainVal = Math.max(0, Math.min(1.5, p / 100));
  setGain(state.DB, state.sfxGainVal);
  const s = $('sfxvol'), n = $('sfxvolv'); // 개발자 도구 슬라이더도 같이 맞춘다
  if (s) s.value = Math.round(p);
  if (n && document.activeElement !== n) n.value = Math.round(p);
  saveSettings();
  showVol();
}

/* 메인 화면 설정창: 볼륨·키 바인딩 화면은 일시정지 메뉴와 같은 것을 쓰고, 닫으면 onClose로 메인 화면에 돌아간다 */
export function openSettings(onClose) {
  ensure();
  if (el.classList.contains('show')) return;
  standalone = true;
  onSettingsClose = onClose || null;
  counting = false;
  el.classList.remove('count');
  el.classList.add('show');
  setView('set');
}

function closeSettings() {
  if (!standalone) return;
  standalone = false;
  el.classList.remove('show');
  const cb = onSettingsClose;
  onSettingsClose = null;
  if (cb) cb();
}

/* 메인 화면 설정창의 키 입력 (main.js keydown 맨 앞). Esc = 한 단계 뒤로, 맨 위에서는 닫기 */
export function settingsKey(e) {
  if (!standalone) return false;
  if (captureKey(e)) return true;
  if (e.key === 'Escape') {
    e.preventDefault();
    if (!e.repeat) { if (view === 'set') closeSettings(); else setView('set'); }
    return true;
  }
  const nav = el.contains(e.target) && (e.key === 'Tab' || e.key === 'Enter' || e.key === ' ' || e.key.startsWith('Arrow'));
  if (!nav) e.preventDefault();
  return true;
}

export function openPause() {
  if (standalone || state.mode !== 'battle' || !state.trk) return;
  ensure();
  if (state.paused && el.classList.contains('show')) return; // 이미 메뉴가 떠 있음
  state.paused = true;
  pausedAt = performance.now();
  document.body.classList.add('paused');
  const c = state.ctx;
  if (c && c.state === 'running') c.suspend().catch(() => {});
  counting = false;
  el.classList.remove('count');
  el.classList.add('show');
  setView('main');
}

function startCountdown() {
  if (!state.paused || counting) return;
  counting = true;
  el.classList.add('count');
  let n = 3;
  // 3, 2, 1을 1초씩 보여 준 뒤 재개
  const run = () => {
    if (n === 0) { finish(); return; }
    const c = $('pm-count');
    c.textContent = n;
    c.classList.remove('pop');
    void c.offsetWidth;
    c.classList.add('pop');
    n--;
    cdTimer = setTimeout(run, 1000);
  };
  run();
}

function cancelCountdown() {
  clearTimeout(cdTimer);
  counting = false;
  el.classList.remove('count');
  setView('main');
}

/* 멈춰 있던 시간만큼 performance.now 기준 값(적 모션·미터 번쩍임·방 효과 시계·런 시간)을 밀어 준다 */
function shiftClocks(d) {
  state.pauseOff = (state.pauseOff || 0) + d;
  if (state.enemyFx && typeof state.enemyFx.at === 'number') state.enemyFx.at += d;
  if (state.meterFlash && typeof state.meterFlash.at === 'number') state.meterFlash.at += d;
  if (typeof state.enemyDown === 'number') state.enemyDown += d;
  if (typeof state.enemyEnter === 'number') state.enemyEnter += d;
  if (state.run && typeof state.run.startedAt === 'number') state.run.startedAt += d;
}

function finish() {
  clearTimeout(cdTimer);
  counting = false;
  el.classList.remove('show', 'count');
  shiftClocks(performance.now() - pausedAt);
  document.body.classList.remove('paused');
  const c = state.ctx;
  let fb = 0;
  const done = () => { clearTimeout(fb); if (!el.classList.contains('show')) state.paused = false; }; // 그 사이 다시 멈췄으면 그대로 둔다
  // resume이 끝날 때까지 paused를 유지해 입력이 들어가지 않게 한다 (시계는 멈춘 시각 그대로 이어짐).
  // resume 약속이 끝나지 않는 브라우저에서도 멈춘 채로 갇히지 않게 0.5초 뒤에는 풀어 준다
  if (c && c.state === 'suspended') { fb = setTimeout(done, 500); c.resume().then(done, done); }
  else done();
}

/* ESC 동작: 메뉴(메인) = 재개 카운트다운, 하위 화면 = 메인으로, 카운트다운 중 = 다시 일시정지 */
function onEsc() {
  if (counting) cancelCountdown();
  else if (view !== 'main') setView('main');
  else startCountdown();
}

/* 키 입력 (main.js keydown, 튜토리얼보다 앞). 일시정지 중에는 모든 키를 막고(메뉴 조작 키만 통과), 전투 중 ESC로 연다 */
export function pauseKey(e) {
  if (state.paused) {
    if (captureKey(e)) return true;
    if (e.key === 'Escape' || isKey('pause', e)) {
      e.preventDefault();
      if (!e.repeat) { if (el && el.classList.contains('show')) onEsc(); else openPause(); } // 재개 직후(오디오 켜는 중)면 다시 멈춤
      return true;
    }
    const nav = el && el.contains(e.target) && !counting && (e.key === 'Tab' || e.key === 'Enter' || e.key === ' ' || e.key.startsWith('Arrow'));
    if (!nav) e.preventDefault();
    return true;
  }
  if (isKey('pause', e) && state.mode === 'battle' && state.trk && !isDeckOpen() && !tutorialActive()) {
    e.preventDefault();
    if (!e.repeat) openPause();
    return true;
  }
  return false;
}
