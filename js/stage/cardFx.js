/* ===== 카드 사용·제거 연출 (보이기만 하는 효과, 게임 로직·판정과 무관) =====
   - 공격 카드(속성 '공격')를 내면: 그 칸의 카드 그림이 적(보스) 쪽으로 날아가 부딪히고 작게 터진다.
   - 헛박·불협화음·타임업 같은 적 카드(속성 '적')를 내서 지우면: 그 칸에서 아래로 내려가며 사라진다.
   battle.js의 play()가 카드를 비우기 직전에 cardUseFx(id, 칸)만 한 번 부른다. 판정(timing)은 그보다 먼저 키 입력 시각으로 끝나 있고,
   이 파일은 상태(state.hand 등)를 읽거나 바꾸지 않는다. 화면 전체를 덮는 별도 캔버스(#cardfx, pointer-events:none)에
   자기 rAF로 그리므로 입력을 가로채지 않고 게임 루프·오디오 스케줄러도 늦추지 않는다 (효과는 0.3초 안팎, 동시에 몇 개 안 됨).
   카드 그림은 기존 도트 카드(stage/card.js의 cardSprite) 그대로 쓴다. 일시정지(state.paused) 중에는 시간이 흐르지 않아 그대로 멈춘다.
   '동작 줄이기'(prefers-reduced-motion) 설정이면 보여 주지 않는다. */
import { C } from '../config.js';
import { state } from '../state.js';
import { cardSprite } from './card.js';

const FLY = 300, HIT = 260, DROP = 380; // 날아가기 · 부딪힘 · 내려가기 (ms)
let cv = null, g = null, list = [], raf = 0, last = 0, K = 1;

const reduced = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

function ensure() {
  if (cv) return;
  cv = document.createElement('canvas');
  cv.id = 'cardfx';
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;z-index:45';
  document.body.appendChild(cv);
  g = cv.getContext('2d');
}

function fit() {
  K = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
  const w = Math.round(innerWidth * K), h = Math.round(innerHeight * K);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
}

/* 적(보스) 그림의 가운데: 움직이는 캔버스 → 그림 한 장 → 적 상자 순으로 눈에 보이는 것 */
function enemyCenter() {
  for (const id of ['enanim', 'enspr', 'enfig', 'en']) {
    const el = document.getElementById(id);
    if (!el || el.hidden) continue;
    const r = el.getBoundingClientRect();
    if (r.width > 4 && r.height > 4) return { x: r.left + r.width / 2, y: r.top + r.height * 0.55 };
  }
  return null;
}

function slotRect(slot) {
  const el = document.querySelectorAll('#hand .sl')[slot];
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.width > 4 && r.height > 4 ? { x: r.left, y: r.top, w: Math.round(r.width), h: Math.round(r.height) } : null;
}

/* 카드를 낼 때 (카드를 비우기 직전에 호출). 공격 카드 = 적에게 날아감, 적 카드 = 아래로 사라짐, 스킬 카드 = 연출 없음 */
export function cardUseFx(id, slot) {
  try {
    const d = C[id];
    if (!d || reduced()) return;
    const atk = (d.a || []).includes('공격'), foe = (d.a || []).includes('적');
    if (!atk && !foe) return;
    const box = document.getElementById('playbox');
    if (!box || !box.offsetParent) return;
    const r = slotRect(slot);
    if (!r) return;
    ensure();
    if (atk) {
      const t = enemyCenter();
      if (!t) return;
      list.push({ k: 'fly', id, r, tx: t.x, ty: t.y, age: 0 });
    } else {
      list.push({ k: 'drop', id, r, age: 0 });
    }
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  } catch (_) { /* 연출 때문에 게임이 멈추면 안 됨 */ }
}

const spr = (id, w, h) => cardSprite(id, w, h, { k: K });

function drawCard(id, cx, cy, w, h, scale, rot, alpha) {
  g.globalAlpha = Math.max(0, Math.min(1, alpha));
  g.save();
  g.translate(cx, cy);
  g.rotate(rot);
  g.drawImage(spr(id, w, h), -w * scale / 2, -h * scale / 2, w * scale, h * scale);
  g.restore();
}

function frame(now) {
  raf = 0;
  const dt = Math.min(50, now - last);
  last = now;
  fit();
  const adv = state.paused ? 0 : dt; // 일시정지 중에는 시간이 흐르지 않음
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, cv.width, cv.height);
  g.setTransform(K, 0, 0, K, 0, 0);
  g.imageSmoothingEnabled = false;
  const next = [];
  for (const e of list) {
    e.age += adv;
    if (e.k === 'fly') {
      const p = Math.min(1, e.age / FLY), q = p * p * (1.6 - 0.6 * p); // 점점 빨라지며 내리꽂힘
      const { r } = e, sx = r.x + r.w / 2, sy = r.y + r.h / 2;
      const dir = e.tx >= sx ? 1 : -1;
      for (const lag of [0.16, 0.08, 0]) { // 잔상 2개 + 본체
        const pp = Math.max(0, p - lag), qq = pp * pp * (1.6 - 0.6 * pp);
        const x = sx + (e.tx - sx) * qq, y = sy + (e.ty - sy) * qq - Math.sin(Math.PI * pp) * r.h * 0.25;
        drawCard(e.id, x, y, r.w, r.h, 1 - 0.58 * qq, dir * qq * 0.7, lag ? 0.22 - lag : 1 - Math.max(0, p - 0.85) * 4);
      }
      if (p >= 1) next.push({ k: 'hit', x: e.tx, y: e.ty, age: 0, id: e.id });
      else next.push(e);
    } else if (e.k === 'hit') {
      const p = Math.min(1, e.age / HIT);
      g.globalAlpha = 1 - p;
      const rad = 6 + 34 * p, sz = Math.max(2, Math.round(6 * (1 - p)));
      for (let i = 0; i < 8; i++) { // 8방향 도트 파편
        const a = i * Math.PI / 4 + 0.4;
        g.fillStyle = i % 2 ? '#fff' : '#ffd27a';
        g.fillRect(Math.round(e.x + Math.cos(a) * rad - sz / 2), Math.round(e.y + Math.sin(a) * rad - sz / 2), sz, sz);
      }
      g.fillStyle = '#fff';
      const c = Math.round(10 * (1 - p)) + 2;
      g.fillRect(Math.round(e.x - c / 2), Math.round(e.y - c / 2), c, c);
      if (p < 1) next.push(e);
    } else { // drop: 아래로 내려가며 옅어짐
      const p = Math.min(1, e.age / DROP), q = p * p;
      const { r } = e;
      drawCard(e.id, r.x + r.w / 2, r.y + r.h / 2 + q * r.h * 1.15, r.w, r.h, 1 - 0.12 * p, Math.sin(p * 3) * 0.04, 1 - p * p);
      if (p < 1) next.push(e);
    }
  }
  g.globalAlpha = 1;
  list = next;
  if (list.length) raf = requestAnimationFrame(frame);
  else g.clearRect(0, 0, cv.width, cv.height);
}
