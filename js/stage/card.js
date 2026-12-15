/* ===== 카드 도트 디자인 (tools/card_layout_demon.html 시안) =====
   바깥 테두리 / 위 = 그림 자리(36×23 격자 도트 그림) / 아래 = 속성 칸 + 이름(밑줄) + 설명. 비율 5:7.
   시안은 260×364 도트 기준이고, 게임에서는 실제 카드 크기에 맞춰 같은 비율로 다시 그린다(도트 1개 = 화면 1px).
   카드 내용(이름·설명·속성·그림·빛 색)은 config.js의 C[id] (n, t, a, ic, glow)와 ATTR을 쓴다.
   같은 카드·크기는 한 번 그려 캐시한다 */
import { C, ATTR } from '../config.js';
import { pf, pbox, pxText, measure, wrapText } from './pixel.js';

const rgb = c => 'rgb(' + c.map(Math.round).join(',') + ')';
const hh = (a, b) => { const h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return h - Math.floor(h); };

/* ---------- 그림: 36×23 격자 ---------- */
const GX = 36, GY = 23;
const Ln = (P, x0, y0, x1, y1, c, th) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n); for (let a = 0; a < th; a++) for (let b = 0; b < th; b++) P(x + a, y + b, c); } };
const Dc = (P, cx, cy, r, c) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) P(cx + x, cy + y, c); };
const ICON = {
  dagger: P => { Ln(P, 10, 18, 26, 2, '#dfe6f0', 3); Ln(P, 12, 19, 27, 4, '#8a96ac', 1); Ln(P, 8, 14, 14, 20, '#d9a020', 2); Ln(P, 9, 19, 6, 22, '#6a3a1c', 2); Dc(P, 5, 23, 1, '#d9a020'); Dc(P, 28, 1, 1, '#fff'); },
  cres: P => { ['#ffd27a', '#ffb23c', '#ff8a1c', '#ff4a1a', '#d01408'].forEach((c, i) => { const h = 4 + i * 3, x = 5 + i * 6; for (let y = 0; y < h; y++) for (let a = 0; a < 4; a++) P(x + a, 21 - y, y === h - 1 ? '#fff2c0' : c); }); },
  stac: P => { for (const x of [8, 18, 28]) { Dc(P, x, 17, 3, '#ffd27a'); Ln(P, x + 3, 17, x + 3, 7, '#ffd27a', 1); P(x, 4, '#fff'); P(x + 1, 4, '#fff'); } },
  // 카운트인: 모래시계
  count: P => {
    Ln(P, 11, 2, 24, 2, '#ffd27a', 2);
    Ln(P, 11, 20, 24, 20, '#ffd27a', 2);
    Ln(P, 12, 4, 17, 11, '#dfe6f0', 1);
    Ln(P, 23, 4, 18, 11, '#dfe6f0', 1);
    Ln(P, 17, 11, 12, 19, '#dfe6f0', 1);
    Ln(P, 18, 11, 23, 19, '#dfe6f0', 1);
    // 위쪽 남은 모래
    Ln(P, 15, 7, 20, 7, '#ffb23c', 1);
    Ln(P, 16, 8, 19, 8, '#ffd27a', 1);
    Ln(P, 17, 9, 18, 9, '#fff2c0', 1);
    // 떨어지는 모래 & 아래쪽 쌓인 모래
    P(17, 12, '#fff2c0'); P(18, 14, '#ffd27a');
    Ln(P, 16, 16, 19, 16, '#ffd27a', 1);
    Ln(P, 15, 17, 20, 17, '#ffb23c', 1);
    Ln(P, 14, 18, 21, 18, '#ff8a1c', 2);
  },
  miss: P => { Ln(P, 12, 4, 24, 18, '#b25cff', 3); Ln(P, 24, 4, 12, 18, '#b25cff', 3); Ln(P, 13, 5, 23, 17, '#e2c0ff', 1); },
  // 불협화음: 번개. 색은 카드 데이터의 icon [본색, 밝은 선, 점] (없으면 보라)
  diss: (P, d) => { const [a, b, c] = d.icon || ['#b25cff', '#e2c0ff', '#7a2fc2']; Ln(P, 22, 1, 13, 11, a, 2); Ln(P, 13, 11, 21, 11, a, 2); Ln(P, 21, 11, 12, 21, a, 2); Ln(P, 23, 2, 14, 11, b, 1); Dc(P, 28, 16, 2, c); Dc(P, 7, 6, 2, c); },
  // 타임업: 폭탄(둥근 몸통 + 심지 + 불꽃) — 시안에 없어서 같은 방식으로 추가
  bomb: P => { Dc(P, 16, 14, 7, '#2a1030'); Dc(P, 14, 12, 2, '#6a4a88'); Ln(P, 20, 8, 25, 3, '#d9a020', 1); Dc(P, 26, 2, 2, '#ff8a1c'); P(26, 2, '#fff2c0'); P(29, 1, '#ffd27a'); P(23, 0, '#ffd27a'); },
  // 저주: 큰 해골 (정사각 비율 유지용 중심 좌표)
  skull: (P, d) => {
    const [bone, hi, shade] = d.icon || ['#d8d8e2', '#ffffff', '#6e6e7a'];
    // 두개골 상단 및 광대뼈
    Dc(P, 17.5, 9, 6.2, shade);
    Dc(P, 17.5, 9, 5.4, bone);
    Ln(P, 12, 11, 23, 14, bone, 1);
    // 턱
    for (let y = 14; y <= 19; y++) for (let x = 14; x <= 21; x++) P(x, y, (x === 14 || x === 21 || y === 19) ? shade : bone);
    // 이마 하이라이트
    Ln(P, 14, 5, 18, 5, hi, 1);
    P(13, 6, hi); P(14, 6, hi);
    // 눈구멍
    Dc(P, 15, 10, 1.5, '#050506');
    Dc(P, 20, 10, 1.5, '#050506');
    // 코구멍
    P(17, 13, '#050506'); P(18, 13, '#050506');
    // 치아 틈새
    for (const tx of [15, 17, 19, 20]) { P(tx, 17, '#050506'); P(tx, 18, '#050506'); }
  }
};
function art(g, x0, y0, cw, kind, glow, d = {}) {
  const B = [[0, 2], [3, 1]], dark = d.artOnly ? [4, 4, 5] : [16, 4, 9];
  const P = (x, y, c) => { if (x < 0 || y < 0 || x >= GX || y >= GY) return; pf(g, c, x0 + x * cw, y0 + y * cw, cw, cw); };
  if (d.artOnly) {
    pf(g, '#050506', x0, y0, GX * cw, GY * cw);
  } else {
    for (let y = 0; y < GY; y++) for (let x = 0; x < GX; x++) { // 가운데가 밝은 디더 배경
      const dist = Math.hypot((x - 17.5) / 18, (y - 11) / 12), v = Math.max(0, 1 - dist) * 3, l = Math.floor(v) + ((v % 1) * 4 > B[y & 1][x & 1] ? 1 : 0), t = Math.min(1, l / 4);
      P(x, y, rgb(dark.map((a, i) => a + (glow[i] - a) * t)));
    }
    for (let i = 0; i < 14; i++) P(Math.floor(hh(i, 1) * GX), Math.floor(hh(i, 2) * GY), i % 3 ? '#ff8a3a' : '#ffd27a'); // 불씨
  }
  (ICON[kind] || ICON.miss)(P, d);
}

/* ---------- 카드 한 장 ---------- */
const cache = new Map();
/* id 카드를 w×h 크기 캔버스로 (캐시). opt.edge = 테두리 색 강제(강조 카드 등) */
export function cardSprite(id, w, h, opt = {}) {
  const k = opt.k || 1; // 화면 배율(devicePixelRatio): 캔버스는 w*k, 그림은 w×h 기준 좌표
  const key = id + '|' + w + '|' + h + '|' + k + '|' + (opt.edge || '');
  let cv = cache.get(key);
  if (cv) return cv;
  const d = C[id] || { n: id, t: '', a: [], ic: 'miss', glow: [90, 30, 150] };
  cv = document.createElement('canvas');
  cv.width = Math.round(w * k); cv.height = Math.round(h * k);
  const g = cv.getContext('2d');
  g.scale(cv.width / w, cv.height / h);
  g.imageSmoothingEnabled = false; // 도트 글자 스프라이트는 확대해도 네모 도트 그대로
  const s = w / 260, S = v => Math.round(v * s);
  const enemy = (d.a || []).includes('적');
  // 색: 카드 데이터의 edge(테두리) / fill(바탕) / line(안쪽 선) / ink(이름)가 있으면 그것, 없으면 적 카드 보라·그 밖 빨강
  const E = opt.edge || d.edge || (enemy ? '#b25cff' : '#ff3322'), F = d.fill || (enemy ? '#1b0b26' : '#1c080b'), LN = d.line || (enemy ? '#4a2a66' : '#6a1a1f'), ink = d.ink || (enemy ? '#e2c0ff' : '#ffd27a');
  const n1 = Math.max(4, S(8)), n2 = Math.max(3, S(6)), n3 = Math.max(3, S(4));
  // 바깥 테두리 + 안쪽 선 + 네 모서리 금색 점
  pbox(g, 0, 0, w, h, F, E, n1);
  pbox(g, Math.max(3, S(4)), Math.max(3, S(4)), w - 2 * Math.max(3, S(4)), h - 2 * Math.max(3, S(4)), null, LN, n2);
  const dot = Math.max(2, S(4)), di = Math.max(5, S(9));
  for (const [x, y] of [[di, di], [w - di - dot, di], [di, h - di - dot], [w - di - dot, h - di - dot]]) pf(g, d.edge || '#ffd27a', x, y, dot, dot);

  // 저주 카드 등: 검은 바탕에 설명 없이 해골 그림만 크게 표시
  if (d.artOnly) {
    const ix = S(18), iy = S(18), iw = w - 2 * ix, ih = h - 2 * iy;
    pbox(g, ix, iy, iw, ih, '#050506', LN, n3);
    // 해골 본체(중심 x:12~23, y:3~19 → 12×17)가 카드 중앙을 크게 채우도록 도트 배율 확대
    const cell = Math.max(1, Math.floor(Math.min((iw - S(16)) / 15, (ih - S(24)) / 19)));
    art(g, Math.round(ix + (iw - GX * cell) / 2), Math.round(iy + (ih - GY * cell) / 2), cell, d.ic, d.glow || [30, 30, 35], d);
    if (cache.size > 120) cache.clear();
    cache.set(key, cv);
    return cv;
  }

  // 위: 그림 자리 (시안 18,18 / 224×146)
  const ix = S(18), iy = S(18), iw = w - 2 * ix, ih = S(146);
  pbox(g, ix, iy, iw, ih, d.fill ? '#000' : '#0a0204', LN, n3);
  const cw = Math.max(1, Math.floor((iw - 2 * Math.max(2, S(4))) / GX)), gh = Math.max(1, Math.floor((ih - 2 * Math.max(2, S(4))) / GY)), cell = Math.max(1, Math.min(cw, gh));
  art(g, Math.round(ix + (iw - GX * cell) / 2), Math.round(iy + (ih - GY * cell) / 2), cell, d.ic, d.glow || [160, 20, 20], d);
  // 아래: 속성 + 이름 + 설명 (시안 18,176 / 224×170)
  const bx = ix, by = S(176), bw = iw, bh = h - by - S(18);
  pbox(g, bx, by, bw, bh, 'rgba(0,0,0,.35)', LN, n3);
  // 가독성: 속성 아이콘·글자 1.3배 (이미지 영역은 그대로)
  const fsA = Math.round(Math.max(9, S(14)) * 1.3), box = Math.round(Math.max(14, S(22)) * 1.3), gap = Math.max(4, S(8)), ay = by + Math.max(3, S(6));
  const showLabel = s >= 0.55, lw = showLabel ? Math.ceil(measure('속성:', fsA, 1)) : 0;
  const attrs = (d.a || []).slice(0, 2), tot = lw + (showLabel ? gap : 0) + 2 * box + gap;
  let x0 = Math.round((w - tot) / 2);
  if (showLabel) pxText(g, '속성:', x0, ay + Math.round((box - fsA) / 2), fsA, '#f0d8d0', { bold: 1, w: lw + 4 });
  for (let i = 0; i < 2; i++) {
    const sx = x0 + lw + (showLabel ? gap : 0) + i * (box + gap), a = attrs[i];
    if (a) {
      const col = ATTR[a] || '#888';
      pbox(g, sx, ay, box, box, col + '66', col, 2);
      pxText(g, a[0], sx, ay + Math.round((box - fsA) / 2) - 1, fsA, '#fff', { bold: 1, w: box, center: 1 }); // 속성 첫 글자 (공·스·적)
    } else {
      for (let k = 0; k < box; k += 6) { pf(g, '#6a4a48', sx + k, ay, 3, 2); pf(g, '#6a4a48', sx + k, ay + box - 2, 3, 2); pf(g, '#6a4a48', sx, ay + k, 2, 3); pf(g, '#6a4a48', sx + box - 2, ay + k, 2, 3); }
    }
  }
  const tx = bx + Math.max(6, S(12)), tw = bw - 2 * Math.max(6, S(12));
  let ty = ay + box + Math.max(3, S(6));
  pf(g, LN, tx, ty, tw, 2);
  const gp = Math.max(3, S(6)), gN = Math.max(2, S(4)), gD = Math.max(3, S(7));
  ty += 2 + gp;
  // 이름 1.5배, 설명 1.6배가 목표. 카드 크기가 고정이라 넘치면 배율(m)을 단계적으로 낮춰 잘림·겹침이 없는 가장 큰 크기를 고른다
  const baseN = Math.max(10, S(16)), baseT = Math.max(9, S(13)), bottom = by + bh - gp;
  const sizes = m => { const fsN = Math.round(baseN * (1 + 0.5 * m)), fsT = Math.round(baseT * (1 + 0.6 * m)); return { fsN, fsT, lhT: Math.round(fsT * 1.3) }; };
  const wrapN = (str, fs) => wrapText(s => measure(s, fs, 0), str, tw, true).length; // pxText와 같은 단어 단위 줄바꿈으로 줄 수 계산
  let m = 1, z = sizes(m);
  for (; m >= 0; m = Math.round((m - 0.05) * 100) / 100) {
    z = sizes(m);
    if (measure(d.n, z.fsN, 1) <= tw && ty + z.fsN + gN + 2 + gD + wrapN(d.t, z.fsT) * z.lhT <= bottom) break;
  }
  if (m < 0) z = sizes(0); // 원래 크기로도 안 맞으면 기존 방식(줄 수 제한 + …)
  const { fsN, fsT, lhT } = z;
  pxText(g, d.n, tx, ty, fsN, ink, { bold: 1, w: tw, smooth: 1 });
  ty += fsN + gN;
  pf(g, E, tx, ty, Math.min(tw, Math.ceil(measure(d.n, fsN, 1)) + 4), 2); // 이름 밑줄
  ty += 2 + gD;
  const lines = Math.max(1, Math.floor((bottom - ty) / lhT));
  pxText(g, d.t, tx, ty, fsT, '#f0d8d0', { w: tw, lines, lh: lhT, smooth: 1, words: 1 });
  if (cache.size > 120) cache.clear();
  cache.set(key, cv);
  return cv;
}