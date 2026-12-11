import { $, MT, MN, STAGE_DEFS, BUILDINGS } from '../config.js';
import { state } from '../state.js';
import { ov, render } from '../ui/render.js';
import { clearFinTimers, stopPreview, stopFinaleAudio, stopStemsAt, stopLoopPreview } from '../audio/stem.js';
import { startMapBgm, stopMapBgm, setNodeAmbience, stopNodeAmbience } from '../audio/mapAudio.js';
import { openShop, shopKey } from '../ui/shop.js';
import { mapArt, WORLD_W, WORLD_H, nodePos, pointAt, lenOf } from './mapArt.js';
import { irisClose, irisOpen, tween, wait } from '../ui/iris.js';
const MI = id => MN.find(n => n.id === id);

/* ===== 세계(맵) 좌표 =====
   맵은 2600×1700 세계(mapArt.js, 레퍼런스 "역ㄷ자 능선")이고, 칸은 굽이진 길 위의 정해진 점에 놓인다 (nodePos).
   방향키 규칙(MN의 c·r: 아래 줄 →, 스테이지 2에서 ↑, 위 줄 ←)은 그대로이고, 캐릭터는 길 곡선을 따라 걷는다 */
const MAP_W = WORLD_W, MAP_H = WORLD_H;
const px = id => nodePos(id)[0] / MAP_W * 100; // %
const py = id => nodePos(id)[1] / MAP_H * 100; // %
/* ===== 카메라: 캐릭터를 가까이서 따라간다 =====
   화면 높이에 세계 높이 CAM_VIEW_H만 보이도록 확대하고, 캐릭터가 화면 가운데에 오도록 옮긴다(맵 끝에서는 멈춤).
   저지대에 있으면 위로는 절벽만 보이는 거리다. 걷는 동안 매 프레임 따라간다 */
const CAM_VIEW_H = 560;        // 화면 높이에 보이는 세계 높이 → 배율 = 화면 높이 / 560 (0.8~3배)
/* 칸별 카메라 거리(보이는 높이 배율): 스테이지 2 뒤 계단 위 미스터리에서는 조금 줌 아웃해 능선을 넓게 보여 준다 */
/* 마왕성(z)에 도착하면 'all' = 맵 전체가 한 화면에 보이도록 줌 아웃 */
const CAM_ZOOM = { m2: 1.3, z: 'all' };
/* 전체 보기의 보이는 높이: 화면을 빈틈없이 채우는 가장 먼 거리 (가로·세로 중 넉넉한 쪽에 맞춰, 브라우저 여백이 보이지 않게).
   남는 쪽은 맵 가운데 기준으로 잘린다 (위쪽 하늘·아래쪽 가장자리 조금) */
function fitAllH() {
  const wrap = document.querySelector('#map .mapw');
  const vw = (wrap && wrap.clientWidth) || window.innerWidth, vh = (wrap && wrap.clientHeight) || window.innerHeight;
  return Math.min(MAP_H, MAP_W * vh / vw);
}
/* 칸 id에서 전체 보기인지 (1 = 전체 보기, 0 = 캐릭터 따라가기) */
const allOf = id => (CAM_ZOOM[id] === 'all' || state.camZoom === 'all' ? 1 : 0);
/* 전체 보기의 카메라 중심: 맵 가운데보다 조금 위 (아래 가장자리를 더 자름) */
const ALL_CX = MAP_W / 2, ALL_CY = MAP_H / 2 - 40;
/* 칸 id에서의 보이는 높이. 한 번 줌 아웃한 뒤(그 칸에 도착한 뒤)에는 다시 줌 인하지 않고 그 거리를 유지한다 (state.camZoom) */
function viewOf(id) {
  if (CAM_ZOOM[id] === 'all' || state.camZoom === 'all') return fitAllH();
  return CAM_VIEW_H * Math.max(state.camZoom || 1, CAM_ZOOM[id] || 1);
}
const CAM_LOOK_UP = 60;        // 캐릭터는 칸 위에 서 있으므로 칸보다 조금 위를 가운데로
function camAt(x, y, viewH = CAM_VIEW_H) {
  const wrap = document.querySelector('#map .mapw'), box = $('mapc');
  if (!wrap || !box) return;
  box.style.width = MAP_W + 'px';
  box.style.height = MAP_H + 'px';
  const vw = wrap.clientWidth || window.innerWidth, vh = wrap.clientHeight || window.innerHeight;
  const z = Math.max(0.15, Math.min(14, vh / viewH)); // 최대 14배 = 진입 연출의 아주 가까운 줌 인
  const axis = (v, size, total) => (total <= size ? (size - total) / 2 : Math.min(0, Math.max(size - total, size / 2 - v)));
  const tx = axis(x * z, vw, MAP_W * z), ty = axis((y - CAM_LOOK_UP) * z, vh, MAP_H * z);
  box.style.transform = 'translate(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px) scale(' + z + ')';
}
/* 화면 크기가 바뀌거나 맵을 열 때: 지금 캐릭터 위치로 카메라를 맞춤 */
export function fitMap() {
  const [x, y] = nodePos(state.MP), w = allOf(state.MP);
  camAt(x + (ALL_CX - x) * w, y + (ALL_CY + CAM_LOOK_UP - y) * w, viewOf(state.MP));
}
addEventListener('resize', () => { if ($('map').classList.contains('show') && !moving) fitMap(); });
const mname = n => n.lb || (n.t === 'boss' ? '보스' : MT[n.t].n + ' 칸');
const nodeLabel = n => n.t === 'start' ? '시작' : n.lb || MT[n.t].n;
/* 이동(걷기) 시간: 길 위 거리에 비례 (세계 1px당 2.4ms, 0.7~2초) */
const moveMs = d => Math.max(700, Math.min(2000, d * 2.4));

let moving = false;

/* ===== 플레이어 캐릭터: 세 캐릭터가 뭉쳐 있는 무리 (character/*.png, sprites.json 규격) =====
   시트 = 48×52 프레임 4개 × 3줄 (0 대기, 1 오른쪽 걷기, 2 왼쪽 걷기). 대기 3fps, 걷기 8fps.
   black이 뒤 가운데, green 왼쪽 앞, blue 오른쪽 앞. ph = 프레임 어긋남(셋이 똑같이 움직이지 않게) */
const SPR = { fw: 48, fh: 52, idleFps: 5, walkFps: 8 }; // 대기 5fps (sprites.json 기본 3fps보다 빠르게)
const PARTY = [
  { n: 'black', x: 22, y: 0, ph: 0.35 },
  { n: 'green', x: 0, y: 5, ph: 0 },
  { n: 'blue', x: 44, y: 5, ph: 0.7 }
];
const PARTY_W = 92, PARTY_H = 57; // 무리 캔버스 크기 (원본 픽셀)
const sprImg = {};
let sprReady = 0, sprFail = false;
PARTY.forEach(c => {
  const im = new Image();
  im.onload = () => { sprReady++; };
  im.onerror = () => { sprFail = true; console.warn('캐릭터 스프라이트 없음: character/' + c.n + '.png'); };
  im.src = 'character/' + c.n + '.png';
  sprImg[c.n] = im;
});
let walkDir = 1; // 1 = 오른쪽 걷기, -1 = 왼쪽 걷기
let partyRaf = 0;

function drawParty(now) {
  if (!$('map').classList.contains('show')) {
    partyRaf = 0;
    return;
  }
  // 'loop' 건물: 프레임을 fps로 순서대로 (브루클린 창문 불빛)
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
      // 스프라이트를 못 불러오면 예전처럼 분홍 원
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

/* ===== 건물 네온 깜빡임 =====
   대부분은 켜져 있다가(0.7~3초), 가끔 지직거리며 짧게 꺼졌다 켜지기를 몇 번 반복한다 (낡은 네온 느낌) */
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
    // 지직: 꺼짐·켜짐을 짧게 몇 번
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

/* 캐릭터 위치(state.MP): 시작점이나 클리어한 칸이면 "통과 가능", 아니면 입장 대기 중 */
const isPassable = n => n.t === 'start' || !!state.MV[n.id];

export function unimpl(name) {
  ov('<h2>🚧 미구현</h2><p><b>' + name + '</b> — 아직 구현되지 않았습니다.</p><button onclick="ov()">확인</button>');
}

/* 연결 방향 = 방향키. 같은 행이면 →, 같은 열이면 ↑/↓ */
const dirOf = (from, to) => to.r === from.r ? (to.c > from.c ? 'ArrowRight' : 'ArrowLeft') : (to.r < from.r ? 'ArrowUp' : 'ArrowDown');

// 대각선 연결이 데이터에 섞이면 콘솔에 경고 (맵은 가로·세로 직선 연결만 허용)
MN.forEach(n => n.nx.forEach(m => {
  const t = MI(m);
  if (!t || (t.r !== n.r && t.c !== n.c)) console.warn('맵 연결 오류(대각선 또는 없는 칸):', n.id, '→', m);
}));

const REV = { ArrowRight: 'ArrowLeft', ArrowLeft: 'ArrowRight', ArrowUp: 'ArrowDown', ArrowDown: 'ArrowUp' };
const KEY_SYM = { ArrowRight: '→', ArrowLeft: '←', ArrowUp: '↑', ArrowDown: '↓' };

/* 클리어하지 않은 칸 위라면, 지나온 길(MC → 이 칸)을 거꾸로 되돌아가는 방향키 */
function backKey(P) {
  if (isPassable(P)) return null;
  const from = MI(state.MC);
  return from.nx.includes(P.id) ? REV[dirOf(from, P)] : null;
}

/* 지금 캐릭터가 갈 수 있는 칸들
   - 시작점·클리어한 칸: 이어진 미클리어 칸
   - 클리어하지 않은 칸: 지나온 칸(MC)으로 되돌아가기만 가능 (클리어 전에는 앞으로 못 감) */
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
  msg(nodeLabel(P) + (P.impl ? ' · Space로 입장' : ' · 미구현 (Space로 통과)') + (bk ? ' · ' + KEY_SYM[bk] + ' 되돌아가기' : '') + ' · 클리어해야 다음 칸으로 갈 수 있어요');
}

/* ===== 캐릭터 위 입력 안내 (indicator/*.png) =====
   갈 수 있는 길 방향의 화살표 키 + (이 칸에 입장·통과할 수 있으면) Space 키를 머리 위에 띄운다.
   걷는 동안에는 숨기고(.pc.walking), 도착해 buildMap이 다시 그리면 새 위치의 안내가 나타난다 */
const IND_ORDER = ['ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight'];
const IND_IMG = { ArrowLeft: 'left', ArrowUp: 'up', ArrowDown: 'down', ArrowRight: 'right' };
function indicatorHtml(P) {
  const dirs = moveTargets().map(t => dirOf(P, t));
  const keys = IND_ORDER.filter(k => dirs.includes(k)).map(k => IND_IMG[k]);
  if (P.t !== 'start' && !state.MV[P.id]) keys.push('space'); // 아직 클리어하지 않은 칸 = Space로 입장
  if (!keys.length) return '';
  return '<div class="ind" aria-hidden="true">' + keys.map(k => '<img class="k-' + k + '" src="indicator/key_' + k + '.png" alt="">').join('') + '</div>';
}

export function buildMap() {
  const P = MI(state.MP);
  const targets = moveTargets().map(n => n.id);
  // 건물 (칸의 bld): 칸 뒤에 서 있고, 칸 원은 건물 발치의 타원이 된다
  const bl = MN.filter(n => n.bld && BUILDINGS[n.bld]).map(n => {
    const b = BUILDINGS[n.bld], w = Math.round(b.fw * b.scale), h = Math.round(b.fh * b.scale);
    return '<div class="bld' + (b.flip ? ' flip' : '') + '" data-bld="' + n.bld + '" style="left:' + px(n.id) + '%;top:' + py(n.id) + '%;width:' + w + 'px;height:' + h + 'px;' +
      'background-image:url(\'' + b.sheet + '\');background-size:' + (b.frames * 100) + '% 100%;background-position:' + ((b.litFrame || 0) / Math.max(1, b.frames - 1) * 100) + '% 0" aria-hidden="true"></div>';
  }).join('');

  const nd = MN.map(n => {
    const cl = 'nd' + (n.bld ? ' bldnode' : '') + (n.t === 'boss' ? ' boss' : '') + (n.impl || n.t === 'start' ? '' : ' un') +
      (state.MV[n.id] && n.t !== 'start' ? ' done' : '') + (n.id === state.MP ? ' cur' : '') + (targets.includes(n.id) ? ' av' : '');
    return '<div class="' + cl + '" style="left:' + px(n.id) + '%;top:' + py(n.id) + '%" aria-label="' + nodeLabel(n) + '"><i>' + MT[n.t].i + '</i></div>'; // 이름표 글자는 표시하지 않음 (aria-label만)
  }).join('');

  const pc = '<div id="mpc" class="pc" style="left:' + px(P.id) + '%;top:' + py(P.id) + '%" aria-label="플레이어 (세 명의 무리)">' + indicatorHtml(P) + '<canvas width="' + PARTY_W + '" height="' + PARTY_H + '"></canvas></div>';
  $('mapc').innerHTML = bl + nd + pc;
  // 배경(mapArt.js): 지형 canvas(맨 뒤), 구름·안개·불씨·반딧불(건물 앞, 캐릭터 뒤), 앞쪽 소나무(맨 앞). 한 번 만든 요소를 다시 끼워 넣음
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
  startMapBgm(); // free roam BGM (무한 반복)
  setNodeAmbience(state.MP); // 건물 칸에 서 있으면 그 스테이지 음악이 작게
}

/* 방향키 방향으로 연결된 칸 고르기 */
function pickTarget(key) {
  const P = MI(state.MP);
  if (!isPassable(P)) {
    const bk = backKey(P);
    if (bk && key === bk) return MI(state.MC); // 클리어 전: 지나온 길로 되돌아가기
    msg('이 스테이지를 클리어해야 다음 칸으로 갈 수 있어요 (Space로 입장' + (bk ? ', ' + KEY_SYM[bk] + ' 되돌아가기' : '') + ')');
    return null;
  }
  const n = moveTargets().find(t => dirOf(P, t) === key);
  if (n) return n;
  const name = { ArrowLeft: '왼쪽', ArrowRight: '오른쪽', ArrowUp: '위쪽', ArrowDown: '아래쪽' }[key];
  // 그 방향이 지나온 길(또는 클리어한 칸)이면 "되돌아갈 수 없어요"
  const back = MN.some(m => (m.nx.includes(P.id) && dirOf(P, m) === key) || (P.nx.includes(m.id) && state.MV[m.id] && dirOf(P, m) === key));
  msg(back ? '되돌아갈 수 없어요' : name + '으로 이어진 칸이 없어요');
  return null;
}

/* 길 곡선을 따라 걷기: 출발 칸의 길 위 거리 → 도착 칸의 길 위 거리. 매 프레임 캐릭터와 카메라를 옮긴다.
   걷는 모습은 화면에서 왼쪽으로 가면 왼쪽 걷기, 오른쪽으로 가면 오른쪽 걷기 */
function moveTo(n) {
  const from = MI(state.MP);
  moving = true;
  if ($('mpc')) $('mpc').classList.add('walking'); // 걷는 동안 입력 안내 숨김
  if (from.id !== n.id) stopNodeAmbience(); // 건물 칸을 떠나면 그 음악은 서서히 꺼짐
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
    // 카메라 거리도 출발 칸 → 도착 칸으로 부드럽게 (ease in-out)
    const e = u * u * (3 - 2 * u);
    const w = allOf(from.id) + (allOf(n.id) - allOf(from.id)) * e; // 전체 보기로 갈 때는 카메라 중심도 맵 가운데로
    camAt(x + (ALL_CX - x) * w, y + (ALL_CY + CAM_LOOK_UP - y) * w, viewOf(from.id) + (viewOf(n.id) - viewOf(from.id)) * e);
    if (u < 1) return requestAnimationFrame(step);
    moving = false;
    const zk = CAM_ZOOM[n.id]; // 줌 아웃 유지
    if (zk === 'all') state.camZoom = 'all';
    else if (zk && state.camZoom !== 'all') state.camZoom = Math.max(state.camZoom || 1, zk);
    buildMap();
    hereMsg();
    fitMap();
    setNodeAmbience(state.MP); // 도착한 칸이 건물이면 그 음악이 작게 들리기 시작
  };
  requestAnimationFrame(step);
}
function enterHere(bootFn) {
  const P = MI(state.MP);
  if (P.t === 'start') return msg('시작점입니다. 방향키로 이어진 스테이지로 이동하세요.');
  if (state.MV[P.id]) return msg('이미 클리어한 스테이지입니다. 이어진 칸으로 이동하세요.');
  if (P.t === 'shop') {
    // 상점 칸: 상점 화면(ui/shop.js). [진행하기]로 나오면 그 칸을 클리어한 것으로 치고 다음 칸으로 갈 수 있다
    openShop(() => {
      state.MV[P.id] = 1;
      state.MC = P.id;
      buildMap();
      hereMsg();
    });
    return;
  }
  if (!P.impl) {
    // 미구현 칸: 길이 막히지 않도록 클리어한 것으로 치고 통과시킨다 
    state.MV[P.id] = 1;
    state.MC = P.id;
    buildMap();
    hereMsg();
    ov('<h2>🚧 미구현</h2><p><b>' + mname(P) + '</b> — 아직 구현되지 않아 통과 처리했습니다.</p><button onclick="ov()">확인</button>');
    return;
  }
  enterStage(P.id, bootFn);
}

/* ===== 스테이지 진입 연출 =====
   1) 카메라가 캐릭터에게 아주 가깝게 줌 인 (0.6초, 보이는 높이 → 기본의 15%)  2) 캐릭터를 중심으로 아이리스 아웃 (0.55초)
   3) 잠깐 검은 화면(0.12초)에서 스테이지로 바꾸고  4) 스테이지 화면이 가운데에서 아이리스 인 (0.65초).
   연출 중에는 맵 키 입력을 받지 않는다. 모션 감소 설정에서는 바로 바꾼다 */
const ENTER_ZOOM = 0.3; // 사용자가 직접 정한 값 (아주 작게 = camAt의 최대 배율 14배까지 줌 인)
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

/* 맵 화면의 키 입력. 처리했으면 true */
export function mapKey(e, bootFn) {
  if (!$('map').classList.contains('show')) return false;
  if (shopKey(e)) return true; // 상점 화면이 열려 있으면 상점이 키를 받음
  const k = e.key;
  // 미구현 창이 떠 있으면 Space / Enter / Esc로 닫기
  if ($('ov').classList.contains('show')) {
    if (k === ' ' || k === 'Enter' || k === 'Escape') {
      e.preventDefault();
      ov();
    }
    return true;
  }
  // 개발·테스트용: 숫자 1~4 = 그 스테이지에 바로 입장 (맵 진행 조건 무시)
  if (/^[1-9]$/.test(k) && STAGE_DEFS[+k - 1] && !state.playMode) { // 플레이 모드에서는 쓸 수 없음
    e.preventDefault();
    if (moving || e.repeat) return true;
    enterStage(STAGE_DEFS[+k - 1].node, bootFn); // 같은 진입 연출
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
