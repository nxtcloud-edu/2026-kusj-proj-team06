import { $ } from '../config.js';
import { state } from '../state.js';
import { uiDrum, thunder } from '../audio/sfx.js';
import { startTitleBgm, stopTitleBgm } from '../audio/titleAudio.js';
import { runCutscene, stopCutscene, preloadCutscene } from './cutscene.js';

export { stopTitleBgm };

const FONT = '"Malgun Gothic","맑은 고딕","Apple SD Gothic Neo","Noto Sans KR","Nanum Gothic",sans-serif';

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
  cv.style.width = 'calc(var(--sw) * ' + (w * o.dot).toFixed(5) + ')';
  cv.style.setProperty('--dot', 'calc(var(--sw) * ' + o.dot + ')');
}

const TITLE_STYLE = {
  size: 16, dot: 0.005, th: 105, shadowOff: 2,
  colors: ['#fff7d6', '#ffe066', '#ffb02e', '#ff6a1f', '#ff2d3a', '#c4102c'],
  outline: '#16000a', shadow: '#6a0014'
};
const GATE_STYLE = { size: 12, dot: 0.0032, th: 100, colors: ['#ffffff', '#ffd0d4'], outline: '#000000' };
const BTN_STYLE = { size: 12, dot: 0.0032, th: 100, colors: ['#ffffff', '#ffffff', '#ffe7ea'], outline: '#000000' };
const BTN_OFF_STYLE = { size: 12, dot: 0.0032, th: 100, colors: ['#8d8d96', '#76767f'], outline: '#000000' };

let ensureAudioFn = () => {};

export function initTitle(opts = {}) {
  if (opts.ensureAudio) ensureAudioFn = opts.ensureAudio;
  const logo = $('tlogo');
  if (logo) pixelText(logo, logo.dataset.px, TITLE_STYLE);
  document.querySelectorAll('#title .tbtn canvas[data-px]').forEach(cv => {
    const off = cv.closest('.tbtn').classList.contains('off');
    pixelText(cv, cv.dataset.px, off ? BTN_OFF_STYLE : BTN_STYLE);
  });

  const t = $('title');
  const wake = () => {
    ensureAudioFn();
    t.removeEventListener('pointerdown', wake, true);
    removeEventListener('keydown', wakeKey, true);
  };
  const wakeKey = () => { if (!t.classList.contains('hide')) wake(); };
  t.addEventListener('pointerdown', wake, true);
  addEventListener('keydown', wakeKey, true);

  t.querySelectorAll('.tbtn').forEach(b => {
    b.addEventListener('mouseenter', () => { if (!introOn) uiDrum(); });
    b.addEventListener('click', () => {
      ensureAudioFn();
      uiDrum();
    });
  });

  const ex = $('texit');
  if (ex) ex.addEventListener('click', quitGame);
}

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
        $('tquitre').onclick = () => {
          try { sessionStorage.setItem('skipIntro', '1'); } catch (_) {}
          location.reload();
        };
      }
      q.classList.add('show');
      const re = $('tquitre');
      if (re) re.focus();
    }, 250);
  }, 120);
}

const INTRO = {
  black: 700,
  drop: 3200,
  hold: 700,
  flashIn: 70
};
let introTimers = [];
let introOn = false;

export const isIntroRunning = () => introOn;

function endIntro(withFlash) {
  if (!introOn) return;
  introOn = false;
  introTimers.forEach(clearTimeout);
  introTimers = [];
  const t = $('title'), fl =$('tflash');
  const reveal = () => {
    t.classList.remove('intro', 'landed');
    t.classList.add('revealed');
    const dev = $('tdev');
    if (dev) dev.focus();
  };
  if (withFlash && fl) {
    thunder();
    fl.classList.remove('flash');
    void fl.offsetWidth;
    fl.classList.add('flash');
    introTimers.push(setTimeout(reveal, INTRO.flashIn));
    introTimers.push(setTimeout(() => fl.classList.remove('flash'), 900));
  } else {
    reveal();
  }
}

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

function beginIntro() {
  const t = $('title');
  showGate(false);
  ensureAudioFn();
  if (state.ctx && state.ctx.state === 'suspended') state.ctx.resume();
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) {
    phase = 'done';
    startTitleBgm();
    t.classList.remove('intro', 'waiting');
    const dev = $('tdev');
    if (dev) dev.focus();
    return;
  }
  phase = 'cut';
  startTitleBgm();
  runCutscene(startLightning);
}

function skipCutscene() {
  stopCutscene();
  $('title').classList.remove('waiting');
  phase = 'intro';
  introOn = true;
  endIntro(true);
}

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

  // 타이틀로 돌아온 경우 인트로(컷신/번개 연출)를 건너뛰고 바로 타이틀 화면 표시
  let skip = false;
  try {
    if (sessionStorage.getItem('skipIntro') === '1') {
      sessionStorage.removeItem('skipIntro');
      skip = true;
    }
  } catch (_) {}

  if (skip) {
    phase = 'done';
    introOn = false;
    t.classList.remove('intro', 'waiting', 'landed');
    t.classList.add('revealed');
    const startBgmOnInteract = () => {
      ensureAudioFn();
      startTitleBgm();
      t.removeEventListener('pointerdown', startBgmOnInteract, true);
      removeEventListener('keydown', startBgmOnInteract, true);
    };
    ensureAudioFn();
    if (state.ctx && state.ctx.state === 'running') {
      startTitleBgm();
    } else {
      t.addEventListener('pointerdown', startBgmOnInteract, true);
      addEventListener('keydown', startBgmOnInteract, true);
    }
    const play = $('tplay');
    if (play) play.focus();
    return;
  }

  t.classList.add('intro');
  t.classList.add('waiting');
  preloadCutscene().catch(() => {});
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
  uiDrum();
  return true;
}