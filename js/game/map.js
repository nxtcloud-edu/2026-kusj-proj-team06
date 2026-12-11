import { $, MT, MN, STAGE_DEFS, BUILDINGS } from '../config.js';
import { state } from '../state.js';
import { ov, render } from '../ui/render.js';
import { clearFinTimers, stopPreview, stopFinaleAudio, stopStemsAt, stopLoopPreview } from '../audio/stem.js';
import { startMapBgm, stopMapBgm, setNodeAmbience, stopNodeAmbience } from '../audio/mapAudio.js';
import { openShop, shopKey } from '../ui/shop.js';
import { openMystery, mysteryKey } from '../ui/mystery.js';
import { mapArt, WORLD_W, WORLD_H, nodePos, pointAt, lenOf } from './mapArt.js';
import { irisClose, irisOpen, tween, wait } from '../ui/iris.js';
const MI = id => MN.find(n => n.id === id);

const MAP_W = WORLD_W, MAP_H = WORLD_H;
const px = id => nodePos(id)[0] / MAP_W * 100;
const py = id => nodePos(id)[1] / MAP_H * 100;
const CAM_VIEW_H = 560;
const CAM_ZOOM = { m2: 1.3, z: 'all' };

function fitAllH() {
  const wrap = document.querySelector('#map .mapw');
  const vw = (wrap && wrap.clientWidth) || window.innerWidth, vh = (wrap && wrap.clientHeight) || window.innerHeight;
  return Math.min(MAP_H, MAP_W * vh / vw);
}
const allOf = id => (CAM_ZOOM[id] === 'all' || state.camZoom === 'all' ? 1 : 0);
const ALL_CX = MAP_W / 2, ALL_CY = MAP_H / 2 - 40;
function viewOf(id) {
  if (CAM_ZOOM[id] === 'all' || state.camZoom === 'all') return fitAllH();
  return CAM_VIEW_H * Math.max(state.camZoom || 1, CAM_ZOOM[id] || 1);
}
const CAM_LOOK_UP = 60;
function camAt(x, y, viewH = CAM_VIEW_H) {
  const wrap = document.querySelector('#map .mapw'), box = $('mapc');
  if (!wrap || !box) return;
  box.style.width = MAP_W + 'px';
  box.style.height = MAP_H + 'px';
  const vw = wrap.clientWidth || window.innerWidth, vh = wrap.clientHeight || window.innerHeight;
  const z = Math.max(0.15, Math.min(14, vh / viewH));
  const axis = (v, size, total) => (total <= size ? (size - total) / 2 : Math.min(0, Math.max(size - total, size / 2 - v)));
  const tx = axis(x * z, vw, MAP_W * z), ty = axis((y - CAM_LOOK_UP) * z, vh, MAP_H * z);
  box.style.transform = 'translate(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px) scale(' + z + ')';
}
export function fitMap() {
  const [x, y] = nodePos(state.MP), w = allOf(state.MP);
  camAt(x + (ALL_CX - x) * w, y + (ALL_CY + CAM_LOOK_UP - y) * w, viewOf(state.MP));
}
addEventListener('resize', () => { if ($('map').classList.contains('show') && !moving) fitMap(); });
const mname = n => n.lb || (n.t === 'boss' ? '보스' : MT[n.t].n + ' 칸');
const nodeLabel = n => n.t === 'start' ? '시작' : n.lb || MT[n.t].n;
const moveMs = d => Math.max(700, Math.min(2000, d * 2.4));

let moving = false;

const SPR = { fw: 48, fh: 52, idleFps: 5, walkFps: 8 };
const PARTY = [
  { n: 'black', x: 22, y: 0, ph: 0.35 },
  { n: 'green', x: 0, y: 5, ph: 0 },
  { n: 'blue', x: 44, y: 5, ph: 0.7 }
];
const PARTY_W = 92, PARTY_H = 57;
const sprImg = {};
let sprReady = 0, sprFail = false;
PARTY.forEach(c => {
  const im = new Image();
  im.onload = () => { sprReady++; };
  im.onerror = () => { sprFail = true; console.warn('캐릭터 스프라이트 없음: character/' + c.n + '.png'); };
  im.src = 'character/' + c.n + '.png';
  sprImg[c.n] = im;
});
let walkDir = 1;
let partyRaf = 0;

function drawParty(now) {
  if (!$('map').classList.contains('show')) {
    partyRaf = 0;
    return;
  }
  document.querySelectorAll('#mapc .bld').forEach(el => {
    const b = BUILDINGS[el.dataset.bld];
    if (!b || b.anim !== 'loop') return;
    const f = Math.floor(now / 1000 * (b.fps || 4)) % b.frames;
    if (el.dataset.f !== String(f)) {
      el.dataset.f = f;
      el.style.backgroundPosition = (f / Math.max(1, b.frames - 1) * 100) + '% 0';
    }
  });
  const cv = document.querySelector('#mpc canvas');
  if (cv) {
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, cv.width, cv.height);
    if (sprReady >= PARTY.length) {
      const row = moving ? (walkDir > 0 ? 1 : 2) : 0;
      const fps = moving ? SPR.walkFps : SPR.idleFps;
      for (const c of PARTY) {
        const f = Math.floor(now / 1000 * fps + c.ph * 4) % 4;
        g.drawImage(sprImg[c.n], f * SPR.fw, row * SPR.fh, SPR.fw, SPR.fh, c.x, c.y, SPR.fw, SPR.fh);
      }
    } else if (sprFail) {
      g.fillStyle = '#d6336c';
      g.beginPath();
      g.arc(PARTY_W / 2, PARTY_H - 16, 14, 0, Math.PI * 2);
      g.fill();
    }
  }
  partyRaf = requestAnimationFrame(drawParty);
}
function startPartyAnim() {
  if (!partyRaf) partyRaf = requestAnimationFrame(drawParty);
}

let neonLit = true, neonTimer = 0, neonSeq = [];
function applyNeon() {
  document.querySelectorAll('#mapc .bld').forEach(el => {
    const b = BUILDINGS[el.dataset.bld];
    if (!b || b.anim !== 'neon') return;
    const f = neonLit ? b.litFrame : (b.litFrame + 1) % b.frames;
    el.style.backgroundPosition = (f / Math.max(1, b.frames - 1) * 100) + '% 0';
    el.classList.toggle('lit', neonLit);
  });
}
function neonStep() {
  if (!$('map').classList.contains('show')) {
    neonTimer = 0;
    return;
  }
  let wait;
  if (neonSeq.length) {
    [neonLit, wait] = neonSeq.shift();
  } else if (Math.random() < 0.3) {
    neonSeq = [[false, 70], [true, 90], [false, 150], [true, 60], [false, 90], [true, 0]].slice(0, 2 + ((Math.random() * 4) | 0) * 1 + 1);
    if (neonSeq[neonSeq.length - 1][0] === false) neonSeq.push([true, 0]);
    [neonLit, wait] = neonSeq.shift();
  } else {
    neonLit = true;
    wait = 700 + Math.random() * 2300;
  }
  applyNeon();
  neonTimer = setTimeout(neonStep, Math.max(30, wait));
}
function startNeon() {
  if (!neonTimer) neonTimer = setTimeout(neonStep, 400);
}

const isPassable = n => n.t === 'start' || !!state.MV[n.id];

export function unimpl(name) {
  ov('<h2>🚧 미구현</h2><p><b>' + name + '</b> — 아직 구현되지 않았습니다.</p><button onclick="ov()">확인</button>');
}

const dirOf = (from, to) => to.r === from.r ? (to.c > from.c ? 'ArrowRight' : 'ArrowLeft') : (to.r < from.r ? 'ArrowUp' : 'ArrowDown');

MN.forEach(n => n.nx.forEach(m => {
  const t = MI(m);
  if (!t || (t.r !== n.r && t.c !== n.c)) console.warn('맵 연결 오류(대각선 또는 없는 칸):', n.id, '→', m);
}));

const REV = { ArrowRight: 'ArrowLeft', ArrowLeft: 'ArrowRight', ArrowUp: 'ArrowDown', ArrowDown: 'ArrowUp' };
const KEY_SYM = { ArrowRight: '→', ArrowLeft: '←', ArrowUp: '↑', ArrowDown: '↓' };

function backKey(P) {
  if (isPassable(P)) return null;
  const from = MI(state.MC);
  return from.nx.includes(P.id) ? REV[dirOf(from, P)] : null;
}

function moveTargets() {
  const P = MI(state.MP);
  if (isPassable(P)) return P.nx.map(MI).filter(n => n && !state.MV[n.id]);
  return backKey(P) ? [MI(state.MC)] : [];
}

function msg(t) {
  $('mapmsg').textContent = t;
}

function hereMsg() {
  const P = MI(state.MP);
  const keys = { ArrowRight: '→', ArrowLeft: '←', ArrowUp: '↑', ArrowDown: '↓' };
  const opts = moveTargets().map(t => keys[dirOf(P, t)] + ' ' + nodeLabel(t)).join(' · ');
  if (P.t === 'start') return msg('시작점 · ' + opts);
  if (state.MV[P.id]) return msg(nodeLabel(P) + ' (클리어) · ' + (opts || '이어진 칸 없음'));
  const bk = backKey(P);
  const enterAble = P.impl || P.t === 'shop' || P.t === 'myst';
  msg(nodeLabel(P) + (enterAble ? ' · Space로 입장' : ' · 미구현 (Space로 통과)') + (bk ? ' · ' + KEY_SYM[bk] + ' 되돌아가기' : '') + ' · 클리어해야 다음 칸으로 갈 수 있어요');
}

const IND_ORDER = ['ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight'];
const IND_IMG = { ArrowLeft: 'left', ArrowUp: 'up', ArrowDown: 'down', ArrowRight: 'right' };
function indicatorHtml(P) {
  const dirs = moveTargets().map(t => dirOf(P, t));
  const keys = IND_ORDER.filter(k => dirs.includes(k)).map(k => IND_IMG[k]);
  if (P.t !== 'start' && !state.MV[P.id]) keys.push('space');
  if (!keys.length) return '';
  return '<div class="ind" aria-hidden="true">' + keys.map(k => '<img class="k-' + k + '" src="indicator/key_' + k + '.png" alt="">').join('') + '</div>';
}

export function buildMap() {
  const P = MI(state.MP);
  const targets = moveTargets().map(n => n.id);
  const bl = MN.filter(n => n.bld && BUILDINGS[n.bld]).map(n => {
    const b = BUILDINGS[n.bld], w = Math.round(b.fw * b.scale), h = Math.round(b.fh * b.scale);
    return '<div class="bld' + (b.flip ? ' flip' : '') + '" data-bld="' + n.bld + '" style="left:' + px(n.id) + '%;top:' + py(n.id) + '%;width:' + w + 'px;height:' + h + 'px;' +
      'background-image:url(\'' + b.sheet + '\');background-size:' + (b.frames * 100) + '% 100%;background-position:' + ((b.litFrame || 0) / Math.max(1, b.frames - 1) * 100) + '% 0" aria-hidden="true"></div>';
  }).join('');

  const nd = MN.map(n => {
    const cl = 'nd' + (n.bld ? ' bldnode' : '') + (n.t === 'boss' ? ' boss' : '') + (n.impl || n.t === 'start' || n.t === 'shop' || n.t === 'myst' ? '' : ' un') +
      (state.MV[n.id] && n.t !== 'start' ? ' done' : '') + (n.id === state.MP ? ' cur' : '') + (targets.includes(n.id) ? ' av' : '');
    return '<div class="' + cl + '" style="left:' + px(n.id) + '%;top:' + py(n.id) + '%" aria-label="' + nodeLabel(n) + '"><i>' + MT[n.t].i + '</i></div>';
  }).join('');

  const pc = '<div id="mpc" class="pc" style="left:' + px(P.id) + '%;top:' + py(P.id) + '%" aria-label="플레이어 (세 명의 무리)">' + indicatorHtml(P) + '<canvas width="' + PARTY_W + '" height="' + PARTY_H + '"></canvas></div>';
  $('mapc').innerHTML = bl + nd + pc;
  const A = mapArt();
  const box = $('mapc');
  box.prepend(A.ground);
  box.insertBefore(A.live, $('mpc'));
  box.appendChild(A.fg);
  applyNeon();
}

export function showMap() {
  if (!state.MP) state.MP = state.MC;
  buildMap();
  hereMsg();
  $('map').classList.add('show');
  fitMap();
  if (document.activeElement) document.activeElement.blur();
  startPartyAnim();
  startNeon();
  startMapBgm();
  setNodeAmbience(state.MP);
}

function pickTarget(key) {
  const P = MI(state.MP);
  if (!isPassable(P)) {
    const bk = backKey(P);
    if (bk && key === bk) return MI(state.MC);
    msg('이 스테이지를 클리어해야 다음 칸으로 갈 수 있어요 (Space로 입장' + (bk ? ', ' + KEY_SYM[bk] + ' 되돌아가기' : '') + ')');
    return null;
  }
  const n = moveTargets().find(t => dirOf(P, t) === key);
  if (n) return n;
  const name = { ArrowLeft: '왼쪽', ArrowRight: '오른쪽', ArrowUp: '위쪽', ArrowDown: '아래쪽' }[key];
  const back = MN.some(m => (m.nx.includes(P.id) && dirOf(P, m) === key) || (P.nx.includes(m.id) && state.MV[m.id] && dirOf(P, m) === key));
  msg(back ? '되돌아갈 수 없어요' : name + '으로 이어진 칸이 없어요');
  return null;
}

function moveTo(n) {
  const from = MI(state.MP);
  moving = true;
  if ($('mpc')) $('mpc').classList.add('walking');
  if (from.id !== n.id) stopNodeAmbience();
  state.MP = n.id;
  const a = lenOf(from.id), b = lenOf(n.id), dur = moveMs(Math.abs(b - a)), t0 = performance.now();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lastX = nodePos(from.id)[0];
  const step = now => {
    const u = reduce ? 1 : Math.min(1, (now - t0) / dur);
    const [x, y] = pointAt(a + (b - a) * u);
    if (Math.abs(x - lastX) > 0.3) walkDir = x < lastX ? -1 : 1;
    lastX = x;
    const tok = $('mpc');
    if (tok) {
      tok.style.left = (x / MAP_W * 100) + '%';
      tok.style.top = (y / MAP_H * 100) + '%';
    }
    const e = u * u * (3 - 2 * u);
    const w = allOf(from.id) + (allOf(n.id) - allOf(from.id)) * e;
    camAt(x + (ALL_CX - x) * w, y + (ALL_CY + CAM_LOOK_UP - y) * w, viewOf(from.id) + (viewOf(n.id) - viewOf(from.id)) * e);
    if (u < 1) return requestAnimationFrame(step);
    moving = false;
    const zk = CAM_ZOOM[n.id];
    if (zk === 'all') state.camZoom = 'all';
    else if (zk && state.camZoom !== 'all') state.camZoom = Math.max(state.camZoom || 1, zk);
    buildMap();
    hereMsg();
    fitMap();
    setNodeAmbience(state.MP);
  };
  requestAnimationFrame(step);
}

function enterHere(bootFn) {
  const P = MI(state.MP);
  if (P.t === 'start') return msg('시작점입니다. 방향키로 이어진 스테이지로 이동하세요.');
  if (state.MV[P.id]) return msg('이미 클리어한 스테이지입니다. 이어진 칸으로 이동하세요.');
  if (P.t === 'shop') {
    openShop(() => {
      state.MV[P.id] = 1;
      state.MC = P.id;
      buildMap();
      hereMsg();
    });
    return;
  }
  if (P.t === 'myst') {
    openMystery(() => {
      state.MV[P.id] = 1;
      state.MC = P.id;
      buildMap();
      hereMsg();
    });
    return;
  }
  if (!P.impl) {
    state.MV[P.id] = 1;
    state.MC = P.id;
    buildMap();
    hereMsg();
    ov('<h2>🚧 미구현</h2><p><b>' + mname(P) + '</b> — 아직 구현되지 않아 통과 처리했습니다.</p><button onclick="ov()">확인</button>');
    return;
  }
  enterStage(P.id, bootFn);
}

const ENTER_ZOOM = 0.3;
async function enterStage(id, bootFn) {
  if (moving) return;
  moving = true;
  if ($('mpc')) $('mpc').classList.add('walking');
  stopNodeAmbience();
  stopMapBgm();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduce) {
    const [x, y] = nodePos(state.MP), w0 = allOf(state.MP), v0 = viewOf(state.MP), v1 = CAM_VIEW_H * ENTER_ZOOM;
    await tween(600, u => {
      const e = u * u * (3 - 2 * u), w = w0 * (1 - e);
      camAt(x + (ALL_CX - x) * w, y + (ALL_CY + CAM_LOOK_UP - y) * w, v0 + (v1 - v0) * e);
    });
    const r = $('mpc') ? $('mpc').getBoundingClientRect() : null;
    await irisClose(r ? r.left + r.width / 2 : innerWidth / 2, r ? r.top + r.height * 0.55 : innerHeight / 2, 550);
    await wait(120);
  }
  $('map').classList.remove('show');
  moving = false;
  bootFn(id);
  if (!reduce) irisOpen();
}

export function mapKey(e, bootFn) {
  if (!$('map').classList.contains('show')) return false;
  if (shopKey(e)) return true;
  if (mysteryKey(e)) return true;
  const k = e.key;
  if ($('ov').classList.contains('show')) {
    if (k === ' ' || k === 'Enter' || k === 'Escape') {
      e.preventDefault();
      ov();
    }
    return true;
  }
  if (/^[1-9]$/.test(k) && STAGE_DEFS[+k - 1] && !state.playMode) {
    e.preventDefault();
    if (moving || e.repeat) return true;
    enterStage(STAGE_DEFS[+k - 1].node, bootFn);
    return true;
  }
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(k)) return false;
  e.preventDefault();
  if (moving || e.repeat) return true;
  if (k === ' ') {
    enterHere(bootFn);
    return true;
  }
  const n = pickTarget(k);
  if (n) moveTo(n);
  return true;
}

export function toMap() {
  stopLoopPreview();
  if (state.ctx) {
    state.mode = 'idle';
    stopPreview(false);
    clearFinTimers();
    stopFinaleAudio(0.03);
    stopStemsAt(state.ctx.currentTime, 0.12);
    if (state.trk) state.trk.stopAt = state.ctx.currentTime;
    render();
  }
  ov();
  showMap();
}