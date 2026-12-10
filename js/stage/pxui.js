/* ===== 플레이어 하단 도트 UI (모든 스테이지 공통, tools/stage_sketch_demon_king_pixelui (1).html의 #pxui를 이식) =====
   플레이 박스 전체(박자 링 · 체력바 · 타이밍 미터 · 카드 10장)를 한 장의 도트 캔버스(#pxui)로 그린다.
   DOM 요소(.pb-hp, #meter, #hand .sl)는 자리(레이아웃)만 잡고 보이지 않게 둔다 (body.pxui-on).
   - 정적 층(틀·체력바·미터 판·카드): 카드·체력·턴 색·크기·스테이지 색이 바뀔 때만 다시 그린다
   - 움직이는 층(박자 링·미터 노트·타격 원): 매 프레임. 노트는 render.js의 meterModel을 쓴다
   색은 방(#room)의 CSS 변수(--cy, --warn, --hot, --line, --mut, --card, --bg, --ink, --nz, 박스의 --turn)를 따른다 → 스테이지 테마마다 다른 색 */
import { meterModel, METER_AHEAD, METER_SCALE } from '../ui/render.js';
import { pf, pbox, ra, pxText } from './pixel.js';
import { cardSprite } from './card.js';
import { state } from '../state.js';

const $ = id => document.getElementById(id);
const SKULL = ['001111100', '011111110', '111111111', '110010011', '110010011', '111101111', '011111110', '001111100', '001010100'];
const M = 24; // 박스 바깥 여백 (박자 링이 그려질 자리)
let UI = null, sig = '';

/* 노트 원(도트) 스프라이트 캐시: 반지름·색별 */
const discCache = new Map();
function discSprite(r, col) {
  const key = r + '|' + col;
  let cv = discCache.get(key);
  if (cv) return cv;
  const R = r + 4, S = 2 * R + 1;
  cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  g.globalAlpha = 0.3;
  for (let j = -r - 3; j <= r + 3; j++) for (let i = -r - 3; i <= r + 3; i++) { const q = Math.hypot(i, j); if (q <= r + 3.4 && q > r + 0.4) pf(g, col, R + i, R + j, 1, 1); }
  g.globalAlpha = 1;
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const q = Math.hypot(i, j); if (q <= r + 0.4) pf(g, q > r - 1.6 ? '#fff' : col, R + i, R + j, 1, 1); }
  discCache.set(key, cv);
  return cv;
}
const ringCache = new Map();
function ringSprite(col) {
  let cv = ringCache.get(col);
  if (cv) return cv;
  cv = document.createElement('canvas');
  cv.width = cv.height = 31;
  const g = cv.getContext('2d');
  for (let y = -15; y <= 15; y++) for (let x = -15; x <= 15; x++) { const r = Math.hypot(x, y); if (r <= 14.4 && r > 11.4) pf(g, col, 15 + x, 15 + y, 1, 1); }
  ringCache.set(col, cv);
  return cv;
}

/* 지금 화면 상태를 문자열로: 바뀌었으면 정적 층을 다시 그림 */
function signature(box) {
  const b = box.getBoundingClientRect();
  const hand = $('hand'), hp = $('einfo'), hpb = $('hpb'), meter = $('meter');
  const turn = getComputedStyle(box).getPropertyValue('--turn').trim();
  const room = $('room');
  return [Math.round(b.width), Math.round(b.height), hand ? hand.innerHTML : '', hp ? hp.textContent : '', hpb ? hpb.style.width : '', meter ? meter.style.display : '', turn, room ? room.className : ''].join('§');
}

function build(box) {
  const b = box.getBoundingClientRect();
  if (!b.width) return;
  const cvs = $('pxui');
  const W = Math.ceil(b.width + 2 * M), H = Math.ceil(b.height + 2 * M);
  const K = Math.min(3, Math.max(1, window.devicePixelRatio || 1)); // 고해상도 화면에서 흐려지지 않게 배율만큼 크게 그린다
  cvs.width = Math.round(W * K); cvs.height = Math.round(H * K);
  // 박스 테두리(3px) 기준으로 캔버스를 박스보다 M만큼 크게 겹쳐 둔다
  cvs.style.cssText = 'left:' + (-M - 3) + 'px;top:' + (-M - 3) + 'px;width:' + W + 'px;height:' + H + 'px';
  const S = document.createElement('canvas');
  S.width = cvs.width; S.height = cvs.height;
  const g = S.getContext('2d');
  g.scale(K, K);
  g.imageSmoothingEnabled = false;
  const R = el => { const r = el.getBoundingClientRect(); return { x: Math.round(r.left - b.left + M), y: Math.round(r.top - b.top + M), w: Math.round(r.width), h: Math.round(r.height) }; };
  const cs = getComputedStyle($('room') || document.documentElement), v = n => cs.getPropertyValue(n).trim() || '#888';
  const c = { cy: v('--cy'), warn: v('--warn'), hot: v('--hot'), line: v('--line'), mut: v('--mut'), card: v('--card'), bg: v('--bg'), ink: v('--ink'), nz: v('--nz'), turn: getComputedStyle(box).getPropertyValue('--turn').trim() || '#f33' };
  const B = R(box), hpEl = box.querySelector('.pb-hp'), meter = $('meter');
  const hp = hpEl ? R(hpEl) : null, mt = meter && meter.style.display !== 'none' ? R(meter) : null;
  const cards = [...document.querySelectorAll('#hand .sl')];
  UI = { W, H, K, cv: cvs.getContext('2d'), S, B, mt, c, cards: cards.map(R) };
  // 틀
  pbox(g, B.x, B.y, B.w, B.h, null, c.turn, 4);
  pbox(g, B.x + 2, B.y + 2, B.w - 4, B.h - 4, ra(c.card, 0.45), c.line, 2);
  for (const [sx, sy] of [[B.x + 6, B.y + 6], [B.x + B.w - 9, B.y + 6], [B.x + 6, B.y + B.h - 9], [B.x + B.w - 9, B.y + B.h - 9]]) pf(g, '#ffd27a', sx, sy, 3, 3);
  // 체력바 (용암 줄무늬)
  if (hp && hp.w > 8) {
    pbox(g, hp.x, hp.y, hp.w, hp.h, 'rgba(26,3,6,.55)', '#000', 2);
    const iw = Math.round((hp.w - 8) * (parseFloat(($('hpb') || {}).style?.width) || 0) / 100);
    for (let x = 0; x < iw; x++) for (let y = 0; y < hp.h - 8; y++) pf(g, y < 2 ? '#ffe9a0' : y > hp.h - 11 ? '#8a0a06' : (((x + y * 2) >> 3) & 1) ? '#ff6a10' : '#e01c0a', hp.x + 4 + x, hp.y + 4 + y, 1, 1);
    pxText(g, ($('einfo') || {}).textContent || '', hp.x, hp.y + Math.round((hp.h - 16) / 2), 13, '#fff', { w: hp.w, center: 1, bold: 1, sh: '#3a0000', o4: 1 });
  }
  // 미터 판
  if (mt) pbox(g, mt.x, mt.y, mt.w, mt.h, ra(c.bg, 0.45), c.line, 2);
  // 카드 10장 (DOM의 .sl에서 번호·이름·설명·상태를 읽음)
  cards.forEach(el => {
    const r = R(el), k = (el.querySelector('u') || {}).textContent || '';
    const empty = el.classList.contains('em'), nz = el.classList.contains('nz'), spot = el.classList.contains('spot');
    if (empty) {
      g.globalAlpha = 0.55;
      for (let x = 0; x < r.w; x += 8) { pf(g, c.mut, r.x + x, r.y, 4, 2); pf(g, c.mut, r.x + x, r.y + r.h - 2, 4, 2); }
      for (let y = 0; y < r.h; y += 8) { pf(g, c.mut, r.x, r.y + y, 2, 4); pf(g, c.mut, r.x + r.w - 2, r.y + y, 2, 4); }
      g.globalAlpha = 1;
      pxText(g, k, r.x + 7, r.y + 6, 16, c.mut, { bold: 1 });
      return;
    }
    // 카드 디자인 = tools/card_layout_demon.html 시안 (stage/card.js). 카드 종류는 DOM의 data-c
    const id = el.dataset.c;
    if (spot) { g.globalAlpha = 0.55; pbox(g, r.x - 3, r.y - 3, r.w + 6, r.h + 6, null, c.cy, 3); g.globalAlpha = 1; }
    g.drawImage(cardSprite(id, r.w, r.h, spot ? { edge: c.cy, k: K } : { k: K }), r.x, r.y, r.w, r.h);
    // 숫자 키 표시 (그림 자리 왼쪽 위)
    const kw = 16, kh = 18, kx = r.x + Math.max(6, Math.round(r.w * 0.09)), ky = r.y + Math.max(6, Math.round(r.w * 0.09));
    pbox(g, kx, ky, kw, kh, 'rgba(0,0,0,.75)', spot ? c.cy : '#ffd27a', 2);
    pxText(g, k, kx, ky + 2, 13, spot ? c.cy : '#ffd27a', { bold: 1, w: kw, center: 1 });  });
}

/* 매 프레임 (main.js loop). 플레이 박스가 화면에 있을 때만 */
export function drawPxUI() {
  const box = $('playbox'), cvs = $('pxui');
  if (!box || !cvs || !box.offsetParent) return;
  const s = signature(box);
  if (s !== sig) { sig = s; build(box); }
  if (!UI) return;
  const { W, H, K, cv, S, B, mt: m, c } = UI;
  cv.setTransform(1, 0, 0, 1, 0, 0);
  cv.clearRect(0, 0, S.width, S.height);
  cv.setTransform(K, 0, 0, K, 0, 0);
  cv.imageSmoothingEnabled = false;
  // 박자 링 (도트 단계로 줄어듦): --beat 0 → 1 (박 순간 1), main.js의 ringTo가 넣는다
  const beatV = parseFloat(box.style.getPropertyValue('--beat')) || 0, beat = Math.floor(beatV * 6) / 6;
  const e = Math.round((1 - beat) * 16) + 3, rx = B.x - e, ry = B.y - e, rw = B.w + 2 * e, rh = B.h + 2 * e;
  cv.globalAlpha = 0.2 + 0.8 * beat;
  cv.fillStyle = c.turn;
  for (const [x, y, w, h] of [[rx + 3, ry, rw - 6, 3], [rx + 3, ry + rh - 3, rw - 6, 3], [rx, ry + 3, 3, rh - 6], [rx + rw - 3, ry + 3, 3, rh - 6], [rx + 1, ry + 1, 2, 2], [rx + rw - 3, ry + 1, 2, 2], [rx + 1, ry + rh - 3, 2, 2], [rx + rw - 3, ry + rh - 3, 2, 2]]) cv.fillRect(x, y, w, h);
  cv.globalAlpha = 1;
  cv.drawImage(S, 0, 0, W, H);
  // 더블 타임 첫 박 예고: 헛박이 들어올 칸이 하얗게 점멸 (battle.js의 dblPending)
  const wi = state.dblPending, wr = wi != null && wi >= 0 && !state.hand[wi] && UI.cards ? UI.cards[wi] : null; // 이미 찬 칸은 점멸하지 않음
  if (wr) {
    cv.globalAlpha = 0.25 + 0.6 * (Math.floor(performance.now() / 110) % 2);
    pbox(cv, wr.x, wr.y, wr.w, wr.h, '#ffffff', '#ffffff', 4);
    cv.globalAlpha = 1;
  }
  // 타이밍 미터
  if (!m || !meterModel.show) return;
  const cx = Math.round(m.x + m.w / 2), cy = Math.round(m.y + m.h / 2), pxs = (m.w / 2 - 14) / METER_AHEAD * METER_SCALE;
  cv.save();
  cv.beginPath(); cv.rect(m.x + 2, m.y + 2, m.w - 4, m.h - 4); cv.clip();
  pf(cv, c.line, m.x + 2, cy - 1, m.w - 4, 2);
  cv.globalAlpha = 0.18; pf(cv, c.cy, Math.round(cx - 0.16 * pxs), m.y + 4, Math.round(0.32 * pxs), m.h - 8);
  cv.globalAlpha = 0.35; pf(cv, c.cy, Math.round(cx - 0.05 * pxs), m.y + 4, Math.max(2, Math.round(0.1 * pxs)), m.h - 8);
  for (const t of meterModel.ticks) {
    cv.globalAlpha = t.four ? 0.5 : 0.22;
    for (const sx of [-1, 1]) pf(cv, c.mut, Math.round(cx + sx * t.dt * pxs), t.four ? m.y + 6 : m.y + 12, 2, t.four ? m.h - 12 : m.h - 24);
  }
  for (const o of meterModel.notes) {
    const nd = o.dt, r0 = o.type === 'accent' ? 11 : o.type === 'half' ? 6 : 9, k = nd >= 0 ? 1 : Math.max(0, 1 + nd / 0.4);
    cv.globalAlpha = nd < -0.16 ? Math.max(0, 0.5 + nd) : 1;
    const r = nd >= 0 ? r0 : Math.max(2, Math.round(r0 * (0.5 + 0.5 * k))), spr = discSprite(r, o.type === 'accent' ? c.hot : o.enemy ? c.warn : c.cy), off = (spr.width - 1) / 2;
    for (const sx of nd > 0 ? [-1, 1] : [0]) cv.drawImage(spr, Math.round(cx + sx * nd * pxs) - off, cy - off);
  }
  cv.globalAlpha = 1;
  const fl = meterModel.flash, hit = fl.a > 0.3 ? (fl.perfect ? '#fff' : c.cy) : c.hot;
  cv.drawImage(ringSprite(hit), cx - 15, cy - 15);
  cv.restore();
}
