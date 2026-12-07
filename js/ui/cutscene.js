import { thunder, birds, introHit } from '../audio/sfx.js';

/* ===== 게임 시작 컷신: intro/panel_01 ~ panel_10을 순서대로 =====
   640×360 캔버스 하나에 프레임마다 직접 그린다 (CSS로 픽셀 그대로 화면에 맞춰 확대).
   장면별 연출:
     1 지구: 계단식 페이드 인
     2 평화로운 마을: 새소리
     3 재앙: 반짝반짝 깜빡이며 2컷과 겹쳐 보이다가(이중 노출) 완전히 바뀜
     4 성 소환: 섬광 + 천둥 + 작은 카메라 진동
     5 성
     6 음악: 음표가 오선을 따라 흘러가 성으로 빨려 들어감 (흡수될 때 성 창문이 붉게 번쩍)
     7 지구가 회색으로: 1컷의 푸른 지구가 노이즈 모양으로 갉아 먹히듯 침식되며 7컷으로
     8 회색 지구: 7컷에서 남은 푸른 부분까지 침식
     9 얼굴: 불 꺼진 화면에서 세 캐릭터가 왼쪽부터 한 명씩 "탁" 켜짐 (타격음)
    10 뒷모습: 계단식 전환 후 검게 페이드 아웃 → 기존 타이틀 연출(번개 하강)로 이어짐 */

const W = 640, H = 360;
const FILES = [
  'panel_01_earth.png', 'panel_02_normal_NEW.png', 'panel_03_disaster.png', 'panel_04_castle_summoned_NEW.png',
  'panel_05_castle.png', 'panel_06_music.png', 'panel_07_earth_turning_gray_NEW.png', 'panel_08_gray_earth.png',
  'panel_09_faces.png', 'panel_10_back_view.png'
].map(f => 'intro/' + f);

/* 9컷의 세 캐릭터 영역 (원본 640×360 좌표, 대각선 경계). 경계가 어긋나면 여기 숫자만 고치면 된다 */
const FACE_REGIONS = [
  [[0, 0], [255, 0], [135, 360], [0, 360]],
  [[255, 0], [462, 0], [345, 360], [135, 360]],
  [[462, 0], [640, 0], [640, 360], [345, 360]]
];
const FACE_TIMES = [550, 1150, 1750]; // 9컷 시작부터 각 캐릭터가 켜지는 시각(ms)

let imgs = null, pix = null, loadP = null;
let cv = null, ctx = null, raf = 0, running = false, onDoneCb = null;
let si = -1, sceneT0 = 0, fired = {}, stopBirds = null;
let notes = [], glow = 0, frameBuf = null;
const erodeMaps = {};

export function preloadCutscene() {
  if (loadP) return loadP;
  loadP = Promise.all(FILES.map(src => new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('컷 이미지 없음: ' + src));
    im.src = src;
  }))).then(list => {
    imgs = list;
    // 침식(픽셀 섞기)용 원본 픽셀
    const oc = document.createElement('canvas');
    oc.width = W;
    oc.height = H;
    const o = oc.getContext('2d');
    pix = list.map(im => {
      o.clearRect(0, 0, W, H);
      o.drawImage(im, 0, 0, W, H);
      return o.getImageData(0, 0, W, H).data;
    });
    return true;
  });
  return loadP;
}

/* ---------- 그리기 도우미 ---------- */
const stepA = (x, n = 5) => Math.max(0, Math.min(1, Math.floor(Math.max(0, x) * n + 1e-6) / n)); // 계단식 투명도
function img(i, a = 1) {
  if (a <= 0) return;
  ctx.globalAlpha = a;
  ctx.drawImage(imgs[i], 0, 0, W, H);
  ctx.globalAlpha = 1;
}
function fill(color, a) {
  if (a <= 0) return;
  ctx.globalAlpha = a;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
}
function clipPoly(pts, fn) {
  ctx.save();
  ctx.beginPath();
  pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.clip();
  fn();
  ctx.restore();
}

/* 침식 맵: 덩어리진 노이즈 + 잔 노이즈 + 방향(오른쪽 아래부터). 2×2 픽셀 블록 단위 */
function erodeMap(key) {
  if (erodeMaps[key]) return erodeMaps[key];
  let seed = key === 'a' ? 7 : 13;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const gw = 42, gh = 24, cell = 16;
  const grid = new Float32Array(gw * gh).map(() => rnd());
  const m = new Float32Array(W * H);
  for (let by = 0; by < H; by += 2) {
    for (let bx = 0; bx < W; bx += 2) {
      const gx = bx / cell, gy = by / cell, x0 = gx | 0, y0 = gy | 0, fx = gx - x0, fy = gy - y0;
      const g = (x, y) => grid[Math.min(gh - 1, y) * gw + Math.min(gw - 1, x)];
      const sm = t => t * t * (3 - 2 * t);
      const n = (g(x0, y0) * (1 - sm(fx)) + g(x0 + 1, y0) * sm(fx)) * (1 - sm(fy)) +
        (g(x0, y0 + 1) * (1 - sm(fx)) + g(x0 + 1, y0 + 1) * sm(fx)) * sm(fy);
      const dir = 1 - (0.6 * bx / W + 0.4 * by / H);
      const v = 0.5 * n + 0.18 * rnd() + 0.32 * dir;
      m[by * W + bx] = m[by * W + bx + 1] = m[(by + 1) * W + bx] = m[(by + 1) * W + bx + 1] = v;
    }
  }
  return (erodeMaps[key] = m);
}

/* A → B 침식: map 값이 p보다 작은 곳부터 B로 바뀌고, 바뀌는 경계에는 잿빛 테두리 */
function erode(a, b, p, key) {
  const m = erodeMap(key), A = pix[a], B = pix[b];
  if (!frameBuf) frameBuf = ctx.createImageData(W, H);
  const d = frameBuf.data;
  const lim = p * 1.15 - 0.05;
  for (let i = 0, j = 0; i < m.length; i++, j += 4) {
    const v = m[i];
    let src = A;
    if (v < lim) src = B;
    d[j] = src[j];
    d[j + 1] = src[j + 1];
    d[j + 2] = src[j + 2];
    d[j + 3] = 255;
    if (v < lim && v > lim - 0.035) {
      const diff = Math.abs(A[j] - B[j]) + Math.abs(A[j + 1] - B[j + 1]) + Math.abs(A[j + 2] - B[j + 2]);
      if (diff > 40) {
        d[j] = 70;
        d[j + 1] = 68;
        d[j + 2] = 76;
      }
    }
  }
  ctx.putImageData(frameBuf, 0, 0);
}

/* 6컷 음표 (8×11 도트) */
const NOTE = ['....##..', '....###.', '....#.##', '....#..#', '....#...', '....#...', '....#...', '.####...', '#####...', '#####...', '.###....'];
function drawNote(x, y, s, a) {
  ctx.globalAlpha = a;
  ctx.fillStyle = '#f6dff0';
  const px = Math.max(1, Math.round(2 * s));
  for (let r = 0; r < NOTE.length; r++) {
    for (let c2 = 0; c2 < 8; c2++) {
      if (NOTE[r][c2] === '#') ctx.fillRect(Math.round(x + c2 * px), Math.round(y + r * px), px, px);
    }
  }
  ctx.globalAlpha = 1;
}
const CASTLE = [560, 150]; // 음표가 빨려 드는 성의 중심 (원본 좌표)
function noteAt(p) {
  // 오선 왼쪽 아래 → 성으로 휘어 들어가는 2차 베지어
  const P0 = [-20, 300], P1 = [380, 262], P2 = CASTLE, u = 1 - p;
  return [u * u * P0[0] + 2 * u * p * P1[0] + p * p * P2[0], u * u * P0[1] + 2 * u * p * P1[1] + p * p * P2[1]];
}

/* ---------- 장면 ---------- */
const SCENES = [
  { dur: 2600, draw: t => img(0, stepA(t / 800)) },
  {
    dur: 3000,
    enter: () => { stopBirds = birds(3.8); },
    draw: t => { img(0); img(1, stepA(t / 450)); }
  },
  {
    // 반짝반짝 깜빡이며 2컷과 겹침 → 1.6초 뒤 완전히 3컷
    dur: 3200,
    draw: t => {
      const ON = [[0, 70], [250, 330], [450, 550], [640, 760], [830, 970], [1020, 1180], [1220, 1400], [1430, 1600]];
      if (t >= 1600) return img(2);
      img(1);
      const on = ON.some(([a, b]) => t >= a && t < b);
      img(2, on ? 0.9 : 0.18 + 0.12 * (t / 1600));
      if (on && t % 120 < 40) fill('#ff4040', 0.12);
    }
  },
  {
    // 성 소환: 섬광 + 천둥 + 카메라 진동
    dur: 2800,
    enter: () => {
      if (stopBirds) stopBirds();
      thunder();
    },
    draw: t => {
      img(3);
      if (t < 260) fill('#ffffff', 1 - stepA(t / 260, 4));
      const k = Math.max(0, 1 - t / 750);
      const amp = k * cv.clientWidth * 0.007;
      cv.style.transform = k > 0 ? 'translate(' + ((Math.random() * 2 - 1) * amp).toFixed(1) + 'px,' + ((Math.random() * 2 - 1) * amp).toFixed(1) + 'px)' : '';
    }
  },
  { dur: 2200, enter: () => { cv.style.transform = ''; }, draw: t => { img(3); img(4, stepA(t / 450)); } },
  {
    // 음표가 성으로 흡수
    dur: 3800,
    enter: () => { notes = []; glow = 0; },
    draw: (t, dt) => {
      img(4);
      img(5, stepA(t / 450));
      if (t > 300 && t < 3000 && (notes.length === 0 || t - notes[notes.length - 1].born > 230)) notes.push({ born: t });
      notes = notes.filter(nt => {
        const p = (t - nt.born) / 1600;
        if (p >= 1) {
          glow = 1;
          return false;
        }
        const e = p * p * (3 - 2 * p);
        const [x, y] = noteAt(e);
        const s = 1 - 0.8 * e * e;
        drawNote(x - 8 * s, y - 20 * s, s, p > 0.72 ? (1 - p) / 0.28 : 1);
        return true;
      });
      if (glow > 0) {
        ctx.globalAlpha = glow * 0.55;
        ctx.fillStyle = '#ff2a2a';
        ctx.fillRect(CASTLE[0] - 40, CASTLE[1] - 50, 80, 100);
        ctx.globalAlpha = 1;
        glow = Math.max(0, glow - dt / 260);
      }
    }
  },
  { dur: 2900, draw: t => erode(0, 6, Math.min(1, t / 2100), 'a') },
  { dur: 3100, draw: t => erode(6, 7, Math.min(1, t / 2000), 'b') },
  {
    // 불 꺼진 화면 → 세 캐릭터가 차례로 "탁" 켜짐
    dur: 3900,
    draw: t => {
      img(8);
      fill('#000000', 0.9);
      FACE_TIMES.forEach((ft, k) => {
        if (t < ft) return;
        if (!fired['face' + k]) {
          fired['face' + k] = 1;
          introHit();
        }
        clipPoly(FACE_REGIONS[k], () => {
          img(8);
          const s = t - ft;
          if (s < 160) fill('#ffffff', 0.6 * (1 - stepA(s / 160, 4)));
        });
      });
    }
  },
  {
    dur: 3200,
    draw: t => {
      img(8);
      img(9, stepA(t / 500));
      if (t > 2400) fill('#000000', stepA((t - 2400) / 800));
    }
  }
];

function frame(now) {
  if (!running) return;
  if (si < 0) {
    si = 0;
    sceneT0 = now;
    fired = {};
    if (SCENES[0].enter) SCENES[0].enter();
  }
  let t = now - sceneT0;
  while (si < SCENES.length && t >= SCENES[si].dur) {
    sceneT0 += SCENES[si].dur;
    si++;
    t = now - sceneT0;
    fired = {};
    if (si < SCENES.length && SCENES[si].enter) SCENES[si].enter();
  }
  if (si >= SCENES.length) {
    finish();
    return;
  }
  const dt = frame.last ? now - frame.last : 16;
  frame.last = now;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  SCENES[si].draw(t, dt);
  raf = requestAnimationFrame(frame);
}

function finish() {
  const cb = onDoneCb;
  stopCutscene();
  if (cb) cb();
}

/* 컷신 시작. 끝나면 onDone(). 이미지를 못 불러오면 바로 onDone() */
export function runCutscene(onDone) {
  onDoneCb = onDone;
  cv = document.getElementById('cutcv');
  const box = document.getElementById('cut');
  if (!cv || !box) return finish();
  ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  preloadCutscene().then(() => {
    if (!onDoneCb) return; // 그 사이 건너뜀
    box.classList.add('show');
    running = true;
    si = -1;
    frame.last = 0;
    raf = requestAnimationFrame(frame);
  }).catch(e => {
    console.warn(e.message);
    finish();
  });
}

/* 중단 (건너뛰기 포함). onDone은 부르지 않는다 */
export function stopCutscene() {
  running = false;
  onDoneCb = null;
  cancelAnimationFrame(raf);
  if (stopBirds) {
    stopBirds();
    stopBirds = null;
  }
  const box = document.getElementById('cut');
  if (box) box.classList.remove('show');
  if (cv) cv.style.transform = '';
}
