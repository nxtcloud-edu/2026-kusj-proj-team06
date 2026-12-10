/* ===== 적 모션 (라운드 데이터 anim = 아래 MOTIONS의 키) =====
   동작마다 시트 그림과 칸(격자)을 적어 둔다. 재생 방식:
   - beats: 박자에 맞춤. loop면 (박 수 ÷ beats)의 소수 부분으로 프레임을 고름 (예: idle 1박 또는 2박에 한 바퀴)
            loop가 아니면 시작부터 beats박 동안 한 번 (박 길이 = 지금 곡 BPM)
   - ms   : 프레임마다 정해진 시간(ms)으로 한 번
   - then : 한 번 재생이 끝나면 이어서 반복할 동작 (예: 쓰러진 뒤 누워 괴로워하기)
   - hold : 끝나면 마지막 프레임 유지
   우선순위: 패배(down) > 피격(hit) > 공격(attack, 적 박) > 공격 준비 > 대기(idle)
   hitFlash = 피격 순간 실루엣이 하얗게 반짝 (ms) */
import { state, isEnemyBeat } from '../state.js';

const grid = (src, fw, fh, row, n, col0 = 0) => Array.from({ length: n }, (_, i) => ({ src, x: (col0 + i) * fw, y: row * fh, w: fw, h: fh }));

const RAP = 'character/rapper_sheet.png', RAPD = 'character/rapper_despair_sheet.png';
const FLR = 'character/fletcher_rhythm_sheet.png', FLS = 'character/fletcher_sheet.png';
const SAX = 'character/sax_sheet.png', SAXD = 'character/sax_down_sheet.png';
const DJ = 'character/dj_sheet.png', DJD = 'character/dj_down_sheet.png';
const RK78 = 'character/rocker_78bpm_sheet.png', RK90 = 'character/rocker_90bpm_sheet.png', RKX = 'character/rocker_sheet.png';
const R2D = 'character/rocker_to_devil_sheet.png', DVL = 'character/devil_loop_sheet.png', DVM = 'character/devil_140bpm_motions_sheet.png';

/* 락커 (스테이지 3): rocker_78bpm_sheet.png / rocker_90bpm_sheet.png 128×160 (각 json 기준, 칸 배치 같음).
   이 두 시트에는 쓰러짐·도망이 없어서 rocker_sheet.png에서 가져온다: 2줄 = 무릎 꿇기(0~2) → 꿇은 채 반복(3~4), 5줄 = 오른쪽으로 달리기 6칸 */
const rocker = (src, rdyMs, down) => ({
  box: [128, 160],
  idle: { frames: grid(src, 128, 160, 0, 8), beats: 1, loop: true },
  hit: { frames: grid(src, 128, 160, 1, 3), ms: [60, 90, 130] },
  attack_ready: { frames: grid(src, 128, 160, 2, 3), ms: [rdyMs, rdyMs, rdyMs], hold: true },
  attack: { frames: grid(src, 128, 160, 3, 8), beats: 1 },
  ...down
});

export const MOTIONS = {
  /* 보스 (스테이지 4): 라운드 시작에 락커가 왼쪽에서 달려 들어와(rocker_sheet.png 5줄) 가운데에서 변신(rocker_to_devil_sheet.png 12칸)한 뒤 악마.
     악마 = devil_loop_sheet.png 24칸(대기) + devil_140bpm_motions_sheet.png (devil_140bpm_motions.json: 0줄 피격, 1줄 패배 = 타서 재가 됨, 2줄 공격 준비, 3줄 공격). 칸 192×176, 땅 y 163
     enter.always = 매 라운드 시작에 재생. enter.run = 먼저 달려 들어오기 (delay ms 기다린 뒤 dur ms 동안 방 너비의 dist만큼 왼쪽에서 가운데로, 끝에서 느려짐)
     락커 칸(128×160, 발 y 151)은 dy -4로 악마 칸의 땅(163)에 발을 맞춤 */
  devil: {
    box: [192, 176],
    enter: {
      always: true,
      run: { frames: grid(RKX, 128, 160, 5, 6).map(f => ({ ...f, dy: -4 })), ms: 71, delay: 350, dur: 1500, dist: 0.65 },
      frames: grid(R2D, 192, 176, 0, 12), ms: [130, 100, 100, 90, 90, 80, 70, 70, 70, 90, 90, 100]
    },
    idle: { frames: grid(DVL, 192, 176, 0, 24), beats: 6, loop: true },
    hit: { frames: grid(DVM, 192, 176, 0, 3), ms: [60, 90, 130] },
    down: { frames: grid(DVM, 192, 176, 1, 8), ms: [58, 82, 99, 99, 99, 99, 146, 175], hold: true },
    attack_ready: { frames: grid(DVM, 192, 176, 2, 3), ms: [54, 54, 56], hold: true },
    attack: { frames: grid(DVM, 192, 176, 3, 4), ms: [108, 107, 107, 107] }
  },
  // 스테이지 3 라운드 1 (78 BPM): 피날레에 무릎 꿇고 그대로 괴로워함 (일어나는 5~6칸은 쓰지 않음)
  rocker78: rocker(RK78, 96, { down: { frames: grid(RKX, 128, 160, 2, 3), ms: [110, 110, 130], then: { frames: grid(RKX, 128, 160, 2, 2, 3), ms: 320, loop: true } } }),
  // 스테이지 3 라운드 2 (90 BPM): 피날레에 오른쪽으로 달려 도망치며 사라짐 (flee: dur ms 동안 방 너비의 dist만큼 이동, fade 이후 투명해짐)
  // enter = 라운드 1 피날레(무릎 꿇음)에서 바로 이어질 때 라운드 시작에 한 번: 꿇은 자세(4칸) 잠깐 → 일어나기(5~6칸)
  rocker90: rocker(RK90, 83, { enter: { frames: grid(RKX, 128, 160, 2, 3, 4), ms: [400, 160, 160] }, down: { frames: grid(RKX, 128, 160, 5, 6), ms: 71, loop: true }, flee: { dur: 1600, dist: 0.7, fade: 0.55 } }),
  // 색소폰 (스테이지 1 라운드 1): sax_sheet.png 128×160 (sax_sheet.json 기준) + 쓰러짐은 sax_down_sheet.png 224×160 5칸
  // anchorW = 칸 왼쪽을 128 칸 기준에 맞춤 (쓰러짐 칸은 같은 원점에서 몸이 오른쪽으로 눕는다). box 너비 320 = 가운데 128 + 오른쪽으로 224
  sax: {
    box: [320, 160], anchorW: 128,
    idle: { frames: grid(SAX, 128, 160, 0, 4), beats: 1, loop: true },
    hit: { frames: grid(SAX, 128, 160, 1, 3), ms: [70, 100, 140] },
    attack_ready: { frames: grid(SAX, 128, 160, 2, 3), ms: [83, 83, 84], hold: true },
    attack: { frames: grid(SAX, 128, 160, 3, 4), ms: [167, 167, 167, 165] },
    down: { frames: grid(SAXD, 224, 160, 0, 5), ms: [110, 110, 100, 333, 334], hold: true }
  },
  // DJ (스테이지 2 라운드 2): dj_sheet.png 128×160 (dj_sheet.json 기준) + 쓰러짐은 dj_down_sheet.png 224×160 5칸. 칸 배치는 sax와 같음
  dj: {
    box: [320, 160], anchorW: 128,
    idle: { frames: grid(DJ, 128, 160, 0, 4), beats: 1, loop: true },
    hit: { frames: grid(DJ, 128, 160, 1, 3), ms: [60, 90, 130] },
    attack_ready: { frames: grid(DJ, 128, 160, 2, 3), ms: [55, 55, 56], hold: true },
    attack: { frames: grid(DJ, 128, 160, 3, 4), ms: [110, 110, 110, 111] },
    down: { frames: grid(DJD, 224, 160, 0, 5), ms: [110, 110, 100, 333, 334], hold: true }
  },
  // 래퍼 (스테이지 2 라운드 1): rapper_sheet.png 128×160 + 쓰러짐은 rapper_despair_sheet.png 160×144 (5칸 × 3줄)
  rapper: {
    box: [160, 160],
    idle: { frames: grid(RAP, 128, 160, 0, 4), beats: 1, loop: true },
    hit: { frames: grid(RAP, 128, 160, 1, 3), ms: [60, 90, 120] },
    attack_ready: { frames: grid(RAP, 128, 160, 3, 3), beats: 1, hold: true },
    attack: { frames: grid(RAP, 128, 160, 4, 4), ms: [68, 68, 68, 68] },
    // 개선된 쓰러짐: 첫 줄 = 넘어짐(한 번), 둘째·셋째 줄 = 누워서 괴로워함(반복)
    down: { frames: grid(RAPD, 160, 144, 0, 5), ms: [100, 100, 150, 220, 260], then: { frames: [...grid(RAPD, 160, 144, 1, 5), ...grid(RAPD, 160, 144, 2, 5)], ms: 120, loop: true } }
  },
  // 플레처 (스테이지 1 라운드 2): fletcher_rhythm_sheet.png 144×160 (fletcher_rhythm.json, 박 기준) + 쓰러짐은 fletcher_sheet.png 셋째 줄
  fletcher: {
    box: [160, 160],
    idle: { frames: grid(FLR, 144, 160, 0, 16), beats: 2, loop: true },
    ready_in: { frames: grid(FLR, 144, 160, 1, 8), beats: 1, hold: true },
    ready_hold: { frames: grid(FLR, 144, 160, 2, 8), beats: 1, loop: true },
    attack: { frames: grid(FLR, 144, 160, 3, 8), beats: 1, loop: true, onBeat: true },
    hit: { frames: grid(FLR, 144, 160, 4, 8), beats: 1 },
    down: { frames: grid(FLS, 160, 144, 2, 7), ms: [90, 100, 110, 130, 160, 200, 240], hold: true },
    hitFlash: 90
  }
};

const imgs = {};
const img = src => imgs[src] || (imgs[src] = Object.assign(new Image(), { src }));
let cur = null, cv = null, shiftKey = '';

/* 지금 라운드의 적 모션 (키가 없으면 끔) */
export function setEnemyAnim(key, canvas) {
  cv = canvas || cv;
  const next = key && MOTIONS[key] ? MOTIONS[key] : null;
  if (next !== cur) { setShift(0, null); cur = next; } // 라운드가 바뀔 때만 위치 초기화 (render마다 부르므로)
  if (cur) {
    for (const k in cur) (cur[k].frames || []).concat(cur[k].then ? cur[k].then.frames : [], cur[k].run ? cur[k].run.frames : []).forEach(f => img(f.src));
    if (cv) cv.style.aspectRatio = cur.box[0] + ' / ' + cur.box[1];
  }
}

/* 캔버스 위치·투명도 (도망·달려 들어오기). x = 가로 이동 px, op = 투명도 (null = 원래대로) */
function setShift(x, op) {
  if (!cv) return;
  const k = Math.round(x) + '|' + op;
  if (k === shiftKey) return;
  shiftKey = k;
  cv.style.transform = Math.round(x) ? 'translateX(' + Math.round(x) + 'px)' : '';
  cv.style.opacity = op == null ? '' : String(op);
}
const roomW = () => { const r = cv && cv.closest('.room'); return r ? r.clientWidth : 600; };

const beatSec = () => (state.trk && state.trk.dur) || 0.5;
/* 동작 A를 시작 후 since(ms) 시점에 그릴 프레임 (끝났으면 null). fr = 박 수 */
function pick(A, since, fr) {
  const n = A.frames.length;
  if (A.loop && A.beats) {
    const u = ((fr / A.beats) % 1 + 1) % 1;
    return A.frames[Math.min(n - 1, Math.floor(u * n))];
  }
  if (A.loop && A.ms) return A.frames[Math.floor(since / A.ms) % n];
  const msList = A.beats ? Array(n).fill(A.beats * beatSec() * 1000 / n) : Array.isArray(A.ms) ? A.ms : Array(n).fill(A.ms);
  let t = since;
  for (let i = 0; i < n; i++) { if ((t -= msList[i]) < 0) return A.frames[i]; }
  if (A.then) return pick(A.then, t, fr) || A.frames[n - 1]; // t = 한 번 재생이 끝난 뒤 지난 시간
  return A.hold ? A.frames[n - 1] : null;
}

/* 매 프레임 (main.js loop). fr = 박 수(소수) */
export function enemyAnimFrame(fr) {
  if (!cur || !cv || cv.hidden || !cv.offsetParent) return;
  const [bw, bh] = cur.box;
  if (cv.width !== bw || cv.height !== bh) { cv.width = bw; cv.height = bh; }
  const now = performance.now();
  let f = null, flash = 0;
  if (state.enemyDown != null && cur.down) f = pick(cur.down, now - state.enemyDown, fr);
  let sx = 0, op = null;
  // 도망 (rocker90 피날레): 점점 빨라지며 오른쪽으로, fade 이후 투명해짐
  if (state.enemyDown != null && cur.flee) {
    const F = cur.flee, p = Math.min(1, (now - state.enemyDown) / F.dur);
    sx = p * p * F.dist * roomW();
    if (p >= F.fade) op = Math.max(0, 1 - (p - F.fade) / (1 - F.fade));
  }
  // 라운드 시작 동작: always면 매번, 아니면 피날레에서 바로 이어질 때만 (rocker90의 일어서기). 끝나면 null → 평소 동작
  const E = cur.enter;
  if (!f && E && state.enemyEnter != null && (E.always || state.enemyEnterChain)) {
    const e = now - state.enemyEnter, R = E.run;
    if (R && e < R.delay + R.dur) {
      const u = Math.max(0, (e - R.delay) / R.dur);
      f = R.frames[Math.floor(Math.max(0, e - R.delay) / R.ms) % R.frames.length];
      sx = -R.dist * roomW() * (1 - u) * (1 - u); // 왼쪽 밖에서 달려 들어와 가운데에서 멈춤
    } else f = pick(E, R ? e - R.delay - R.dur : e, fr);
  }
  setShift(sx, op);
  const fx = state.enemyFx;
  if (!f && fx && fx.kind === 'hit' && cur.hit) {
    f = pick(cur.hit, now - fx.at, fr);
    if (f && cur.hitFlash) flash = Math.max(0, 1 - (now - fx.at) / cur.hitFlash);
  }
  if (!f && fx && fx.kind === 'attack' && cur.attack && !cur.attack.onBeat) f = pick(cur.attack, now - fx.at, fr);
  if (!f) {
    const t = state.trk, battle = t && state.mode === 'battle', L = Math.floor(fr);
    const en = k => battle && L + k >= t.off && isEnemyBeat(L + k);
    if (cur.attack && cur.attack.onBeat && en(0)) f = pick(cur.attack, 0, fr - L);            // 적 박 동안 박에 맞춰 공격
    else if (cur.ready_hold && (en(1) || state.dblPending != null)) f = pick(cur.ready_hold, 0, fr); // 바로 다음 박이 적 박: 준비 자세 유지
    else if (cur.ready_in && en(2)) f = pick(cur.ready_in, (fr - L) * beatSec() * 1000, fr);  // 2박 뒤가 적 박: 준비 들어가기
    else if (cur.attack_ready && (en(1) || state.dblPending != null)) f = pick(cur.attack_ready, (fr - L) * beatSec() * 1000, fr);
    else f = pick(cur.idle, 0, fr);
  }
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, bw, bh);
  if (!f) return;
  const im = img(f.src);
  if (!im.complete || !im.naturalWidth) return;
  // 칸을 상자 아래 가운데에 맞춰 그림 (발이 바닥에)
  g.globalCompositeOperation = 'source-over';
  g.drawImage(im, f.x, f.y, f.w, f.h, Math.round((bw - (cur.anchorW || f.w)) / 2), bh - f.h + (f.dy || 0), f.w, f.h);
  if (flash > 0) {
    // 피격 반짝: 그린 실루엣만 하얗게
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(255,255,255,' + Math.min(1, 0.2 + flash).toFixed(2) + ')';
    g.fillRect(0, 0, bw, bh);
    g.globalCompositeOperation = 'source-over';
  }
}
