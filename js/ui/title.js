import { $ } from '../config.js';
import { state } from '../state.js';
import { uiDrum, thunder } from '../audio/sfx.js';
import { startTitleBgm, stopTitleBgm } from '../audio/titleAudio.js';
import { runCutscene, stopCutscene, preloadCutscene } from './cutscene.js';

export { stopTitleBgm };

/* 타이틀 화면의 도트(픽셀) 글자.
   글자를 작은 캔버스에 저해상도로 그린 뒤 알파를 잘라(안티앨리어싱 제거) 픽셀 단위로 채색하고,
   CSS에서 image-rendering:pixelated로 키운 다음 LED 도트 마스크를 씌운다.
   크기는 모두 무대 폭(--sw) 기준이라 화면 크기와 관계없이 시안과 같은 비율로 보인다. */

const FONT = '"Malgun Gothic","맑은 고딕","Apple SD Gothic Neo","Noto Sans KR","Nanum Gothic",sans-serif';

/* opts: size(원본 글자 px), dot(도트 1개 = 무대 폭의 비율), colors(위→아래 그라데이션),
         outline, shadow(색), shadowOff(px), th(알파 기준 0~255) */
function pixelText(cv, text, o) {
  const font = '900 ' + o.size + 'px ' + FONT;
  const m = document.createElement('canvas').getContext('2d');
  m.font = font;
  const mt = m.measureText(text);
  const asc = Math.ceil(mt.actualBoundingBoxAscent || o.size * 0.8);
  const desc = Math.ceil(mt.actualBoundingBoxDescent || o.size * 0.2);
  const pad = 2, so = o.shadowOff || 0;
  const w = Math.ceil(mt.width) + pad * 2 + so;
  const h = asc + desc + pad * 2 + so;

  const mc = document.createElement('canvas');
  mc.width = w;
  mc.height = h;
  const c = mc.getContext('2d');
  c.font = font;
  c.fillStyle = '#fff';
  c.textBaseline = 'alphabetic';
  c.fillText(text, pad, pad + asc);
  const src = c.getImageData(0, 0, w, h).data;
  const th = o.th == null ? 110 : o.th;
  const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && src[(y * w + x) * 4 + 3] >= th;

  const hex = s => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
  const cols = o.colors.map(hex);
  const ol = o.outline ? hex(o.outline) : null;
  const sh = o.shadow ? hex(o.shadow) : null;
  const top = pad, bot = pad + asc + desc;

  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    // 행마다 그라데이션 색을 계단식으로 (부드럽게 섞지 않음 → 레트로 밴딩)
    const tt = Math.max(0, Math.min(0.999, (y - top) / Math.max(1, bot - top)));
    const fc = cols[Math.floor(tt * cols.length)];
    for (let x = 0; x < w; x++) {
      let col = null;
      if (on(x, y)) col = fc;
      else if (ol && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1) ||
        on(x - 1, y - 1) || on(x + 1, y - 1) || on(x - 1, y + 1) || on(x + 1, y + 1))) col = ol;
      else if (sh && so && (on(x - so, y - so) || on(x - so + 1, y - so) || on(x - so, y - so + 1))) col = sh;
      if (!col) continue;
      const i = (y * w + x) * 4;
      d[i] = col[0];
      d[i + 1] = col[1];
      d[i + 2] = col[2];
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  // 화면 크기: 도트 1개 = 무대 폭 × o.dot. 마스크 격자도 같은 크기
  cv.style.width = 'calc(var(--sw) * ' + (w * o.dot).toFixed(5) + ')';
  cv.style.setProperty('--dot', 'calc(var(--sw) * ' + o.dot + ')');
}

/* 원본 글자 16px → 약 75도트 폭 × 0.005 ≈ 무대 폭의 38% (시안의 제목 폭) */
const TITLE_STYLE = {
  size: 16, dot: 0.005, th: 105, shadowOff: 2,
  colors: ['#fff7d6', '#ffe066', '#ffb02e', '#ff6a1f', '#ff2d3a', '#c4102c'],
  outline: '#16000a', shadow: '#6a0014'
};
/* 버튼 글자 12px × 0.0032 → "플레이" 약 무대 폭의 13% (버튼 폭 22% 안) */
const GATE_STYLE = { size: 12, dot: 0.0032, th: 100, colors: ['#ffffff', '#ffd0d4'], outline: '#000000' };
const BTN_STYLE = { size: 12, dot: 0.0032, th: 100, colors: ['#ffffff', '#ffffff', '#ffe7ea'], outline: '#000000' };
const BTN_OFF_STYLE = { size: 12, dot: 0.0032, th: 100, colors: ['#8d8d96', '#76767f'], outline: '#000000' };

let ensureAudioFn = () => {};

/* opts.ensureAudio: 오디오 컨텍스트를 켜는 함수 (main.js). 첫 클릭·키 입력 때 켜야 효과음이 난다 */
export function initTitle(opts = {}) {
  if (opts.ensureAudio) ensureAudioFn = opts.ensureAudio;
  const logo = $('tlogo');
  if (logo) pixelText(logo, logo.dataset.px, TITLE_STYLE);
  document.querySelectorAll('#title .tbtn canvas[data-px]').forEach(cv => {
    const off = cv.closest('.tbtn').classList.contains('off');
    pixelText(cv, cv.dataset.px, off ? BTN_OFF_STYLE : BTN_STYLE);
  });

  const t = $('title');
  // 브라우저는 사용자 입력 전에는 소리를 막으므로, 타이틀에서의 첫 클릭·키 입력 때 오디오를 켠다
  const wake = () => {
    ensureAudioFn();
    t.removeEventListener('pointerdown', wake, true);
    removeEventListener('keydown', wakeKey, true);
  };
  const wakeKey = () => { if (!t.classList.contains('hide')) wake(); };
  t.addEventListener('pointerdown', wake, true);
  addEventListener('keydown', wakeKey, true);

  // 버튼 효과음: 마우스 올리기·클릭 모두 같은 드럼 소리 (uiDrum)
  t.querySelectorAll('.tbtn').forEach(b => {
    b.addEventListener('mouseenter', () => { if (!introOn) uiDrum(); });
    b.addEventListener('click', () => {
      ensureAudioFn();
      uiDrum();
    });
  });

  const ex = $('texit');
  if (ex) ex.addEventListener('click', quitGame);
  // BGM은 연출이 시작될 때(beginIntro) 함께 재생한다
}

/* ===== 게임 종료 =====
   브라우저는 스크립트가 직접 연 창만 닫을 수 있다. 실행.bat이 연 탭은 보통 닫히지 않으므로,
   닫기에 실패하면 소리를 모두 끄고 "종료됨" 화면을 띄운다. */
function quitGame() {
  stopTitleBgm();
  setTimeout(() => {
    try { if (state.ctx) state.ctx.suspend(); } catch (_) {}
    try { window.close(); } catch (_) {}
    setTimeout(() => {
      if (window.closed) return;
      let q = $('tquit');
      if (!q) {
        q = document.createElement('div');
        q.id = 'tquit';
        q.innerHTML = '<canvas class="px" data-px="게임 종료" aria-hidden="true"></canvas>' +
          '<p>게임을 종료했습니다.<br>이 탭(창)을 닫고, 실행.bat 검은 창도 닫으면 완전히 끝납니다.</p>' +
          '<button type="button" class="tbtn" id="tquitre"><canvas class="px" data-px="다시 시작" aria-hidden="true"></canvas><span class="sr">다시 시작</span></button>';
        document.body.appendChild(q);
        q.querySelectorAll('canvas[data-px]').forEach((cv, i) => pixelText(cv, cv.dataset.px, i === 0 ? TITLE_STYLE : BTN_STYLE));
        $('tquitre').onclick = () => location.reload();
      }
      q.classList.add('show');
      const re = $('tquitre');
      if (re) re.focus();
    }, 250);
  }, 120); // 클릭 효과음이 끝나도록 잠깐 기다림
}

/* ===== 게임 시작 연출 =====
   1) 검은 화면  2) 붉은 번개가 화면 위에서 타이틀 속 원래 위치까지 서서히 내려옴
   3) 번개가 잠깐 깜빡임  4) 화면 전체가 번쩍이며 지금의 타이틀 화면이 나타남
   아무 키나 클릭으로 건너뛸 수 있다. 모션 감소 설정이면 연출 없이 바로 타이틀. */
const INTRO = {
  black: 700,   // 처음 검은 화면 (ms)
  drop: 3200,   // 번개가 내려오는 시간 (css --drop과 같게)
  hold: 700,    // 내려온 뒤 깜빡이며 머무는 시간
  flashIn: 70   // 섬광이 가장 밝아지는 시점 (이때 화면 교체)
};
let introTimers = [];
let introOn = false;

export const isIntroRunning = () => introOn;

function endIntro(withFlash) {
  if (!introOn) return;
  introOn = false;
  introTimers.forEach(clearTimeout);
  introTimers = [];
  const t = $('title'), fl = $('tflash');
  const reveal = () => {
    t.classList.remove('intro', 'landed');
    t.classList.add('revealed');
    const dev = $('tdev');
    if (dev) dev.focus();
  };
  if (withFlash && fl) {
    thunder(); // 번쩍임과 동시에 천둥
    fl.classList.remove('flash');
    void fl.offsetWidth;
    fl.classList.add('flash');
    introTimers.push(setTimeout(reveal, INTRO.flashIn));
    introTimers.push(setTimeout(() => fl.classList.remove('flash'), 900));
  } else {
    reveal();
  }
}

/* 'gate'  : 브라우저가 소리를 막아 "PRESS ANY KEY"를 띄우고 첫 입력을 기다리는 중
   'intro' : 연출 중 (BGM은 이 단계가 시작될 때 함께 재생)
   'done'  : 타이틀 표시 */
let phase = 'done';

function showGate(show) {
  let g = $('tgate');
  if (!g && show) {
    g = document.createElement('div');
    g.id = 'tgate';
    g.innerHTML = '<canvas class="px" data-px="PRESS ANY KEY" aria-hidden="true"></canvas><span class="sr">아무 키나 누르거나 클릭하면 시작합니다</span>';
    $('title').appendChild(g);
    pixelText(g.firstElementChild, 'PRESS ANY KEY', GATE_STYLE);
  }
  if (g) g.classList.toggle('show', !!show);
}

/* 첫 입력 뒤: 컷신(panel 1~10) → 번개 연출 → 타이틀 */
function beginIntro() {
  const t = $('title');
  showGate(false);
  ensureAudioFn();
  if (state.ctx && state.ctx.state === 'suspended') state.ctx.resume();
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) {
    phase = 'done';
    startTitleBgm();
    t.classList.remove('intro', 'waiting'); // 연출 없이 바로 타이틀
    const dev = $('tdev');
    if (dev) dev.focus();
    return;
  }
  phase = 'cut';
  startTitleBgm(); // 타이틀 BGM은 맨 처음(컷신 1컷 시작)부터 재생
  runCutscene(startLightning);
}

/* 컷신 중 건너뛰기: 컷신을 멈추고 섬광과 함께 바로 타이틀 */
function skipCutscene() {
  stopCutscene();
  $('title').classList.remove('waiting');
  phase = 'intro';
  introOn = true;
  endIntro(true);
}

/* 번개 연출 (BGM은 컷신 시작부터 이미 재생 중이라 여기서 다시 틀지 않음) */
function startLightning() {
  const t = $('title');
  t.classList.remove('waiting');
  phase = 'intro';
  introOn = true;
  t.classList.add('intro');
  t.style.setProperty('--black', INTRO.black + 'ms');
  t.style.setProperty('--drop', INTRO.drop + 'ms');
  introTimers.push(setTimeout(() => t.classList.add('landed'), INTRO.black + INTRO.drop));
  introTimers.push(setTimeout(() => endIntro(true), INTRO.black + INTRO.drop + INTRO.hold));
}

export function runIntro() {
  const t = $('title');
  if (!t || t.classList.contains('hide')) return;
  t.classList.add('intro'); // 시작 전까지 검은 화면 (번개 애니메이션은 beginIntro에서 시작)
  t.classList.add('waiting');
  // 클릭·터치: 대기 중이면 시작, 연출 중이면 건너뛰기 (키 입력은 titleKey에서 처리)
  preloadCutscene().catch(() => {}); // 대기 화면 동안 컷 이미지 미리 불러오기
  t.addEventListener('pointerdown', e => {
    if (phase === 'gate') {
      e.preventDefault();
      beginIntro();
    } else if (phase === 'cut') {
      e.preventDefault();
      skipCutscene();
    } else if (introOn) {
      e.preventDefault();
      endIntro(true);
    }
  });
  // 자동재생이 허용되는지 확인: 입력 없이 오디오가 켜지면 바로 시작, 막히면 "PRESS ANY KEY"
  ensureAudioFn();
  const ctx = state.ctx;
  if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
  phase = 'gate';
  setTimeout(() => {
    if (phase !== 'gate') return;
    if (state.ctx && state.ctx.state === 'running') {
      beginIntro();
    } else {
      showGate(true);
    }
  }, 200);
}

/* 타이틀에서 ↑↓로 버튼 이동 (Enter / Space는 버튼 기본 동작). 연출 중에는 아무 키나 건너뛰기 */
export function titleKey(e) {
  const t = $('title');
  if (!t || t.classList.contains('hide')) return false;
  if (phase === 'gate') {
    e.preventDefault();
    if (!e.repeat) beginIntro();
    return true;
  }
  if (phase === 'cut') {
    e.preventDefault();
    if (!e.repeat) skipCutscene();
    return true;
  }
  if (introOn) {
    e.preventDefault();
    if (!e.repeat) endIntro(true);
    return true;
  }
  if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return false;
  e.preventDefault();
  const btns = [...t.querySelectorAll('.tbtn')];
  const i = btns.indexOf(document.activeElement);
  const n = i < 0 ? btns.length - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + btns.length) % btns.length;
  btns[n].focus();
  uiDrum(); // 방향키로 고를 때도 마우스 올리기와 같은 소리
  return true;
}
