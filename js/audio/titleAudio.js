import { TITLE_BGM } from '../config.js';

/* 메인 타이틀 BGM. <audio> 하나로 재생하고, 끝나면 TITLE_BGM.gap초 뒤 처음부터 다시 재생한다.
   자동재생이 막히면 첫 클릭·키 입력 때 시작한다. 파일이 없으면(404 등) 조용히 끈다. */

let bgm = null;
let active = false;
let failed = false;
let gapTimer = null;
let fadeTimer = null;
let waiting = false;

function el() {
  if (bgm) return bgm;
  bgm = new Audio(TITLE_BGM.file);
  bgm.preload = 'auto';
  bgm.loop = false;
  bgm.volume = TITLE_BGM.volume;
  bgm.addEventListener('ended', () => {
    if (!active) return;
    gapTimer = setTimeout(() => {
      gapTimer = null;
      if (!active) return;
      bgm.currentTime = 0;
      tryPlay();
    }, TITLE_BGM.gap * 1000);
  });
  bgm.addEventListener('error', () => {
    failed = true;
    console.info('타이틀 BGM 없음 또는 재생 불가:', TITLE_BGM.file);
  });
  return bgm;
}

function waitGesture() {
  if (waiting) return;
  waiting = true;
  const h = () => {
    waiting = false;
    removeEventListener('pointerdown', h, true);
    removeEventListener('keydown', h, true);
    if (active && !failed && el().paused && !gapTimer) tryPlay();
  };
  addEventListener('pointerdown', h, true);
  addEventListener('keydown', h, true);
}

function tryPlay() {
  if (failed || !active) return;
  const a = el();
  clearInterval(fadeTimer);
  a.volume = TITLE_BGM.volume;
  const p = a.play();
  if (p && p.catch) p.catch(() => { if (!failed) waitGesture(); });
}

export function startTitleBgm() {
  active = true;
  tryPlay();
}

export function stopTitleBgm() {
  active = false;
  clearTimeout(gapTimer);
  gapTimer = null;
  if (!bgm || bgm.paused) return;
  const a = bgm, steps = 20, ms = (TITLE_BGM.fadeOut * 1000) / steps;
  const v0 = a.volume;
  let k = 0;
  clearInterval(fadeTimer);
  fadeTimer = setInterval(() => {
    k++;
    a.volume = Math.max(0, v0 * (1 - k / steps));
    if (k >= steps) {
      clearInterval(fadeTimer);
      a.pause();
      a.currentTime = 0;
      a.volume = TITLE_BGM.volume;
    }
  }, ms);
}
