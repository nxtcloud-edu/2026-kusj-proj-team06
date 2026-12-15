/* 도트 UI 공용 그리기 도구 (pxui.js, card.js가 함께 쓴다) */
export const PXF = '"DotGothic16","Galmuri11","Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif';

export const pf = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
export const ra = (h, a) => {
  h = String(h).replace('#', '').trim();
  if (h.length === 3) h = h.split('').map(x => x + x).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) return 'rgba(0,0,0,' + a + ')';
  return 'rgba(' + parseInt(h.slice(0, 2), 16) + ',' + parseInt(h.slice(2, 4), 16) + ',' + parseInt(h.slice(4, 6), 16) + ',' + a + ')';
};
/* 반투명 칠 + 모서리 깎인 테두리 (칠과 테두리가 겹치지 않게 따로 그린다). n = 모서리 깎는 크기 */
export function pbox(g, x, y, w, h, fill, edge, n) {
  if (fill) { pf(g, fill, x + n, y + 2, w - 2 * n, n - 2); pf(g, fill, x + 2, y + n, w - 4, h - 2 * n); pf(g, fill, x + n, y + h - n, w - 2 * n, n - 2); }
  pf(g, edge, x + n, y, w - 2 * n, 2); pf(g, edge, x + n, y + h - 2, w - 2 * n, 2); pf(g, edge, x, y + n, 2, h - 2 * n); pf(g, edge, x + w - 2, y + n, 2, h - 2 * n);
  if (n > 2) { const m = n - 2; pf(g, edge, x + 2, y + 2, m, m); pf(g, edge, x + w - n, y + 2, m, m); pf(g, edge, x + 2, y + h - n, m, m); pf(g, edge, x + w - n, y + h - n, m, m); }
}
/* 글자 폭 (도트 글꼴 기준) */
const mctx = document.createElement('canvas').getContext('2d');
export const measure = (s, fs, bold) => { mctx.font = (bold ? '700 ' : '') + fs + 'px ' + PXF; return mctx.measureText(s).width; };

/* 도트 글자: 작은 캔버스에 그린 뒤 알파 임계값으로 1비트 도트로 찍은 결과를 캐시해 둔다 (같은 글자는 다시 만들지 않음).
   o = { w 줄 폭, lh 줄 높이, lines 최대 줄 수(넘치면 …), bold, center, sh 그림자 색, o4 사방 외곽선 } */
const textCache = new Map();
export function textSprite(str, fs, col, o = {}) {
  const key = [str, fs, col, o.w, o.lh, o.lines, o.bold, o.center, o.sh, o.o4].join('|');
  let hit = textCache.get(key);
  if (hit) return hit;
  const mw = o.w || 160, lh = o.lh || fs + 3, ml = o.lines || 1, f = (o.bold ? '700 ' : '') + fs + 'px ' + PXF;
  const t = document.createElement('canvas'), c = t.getContext('2d', { willReadFrequently: true });
  c.font = f;
  const L = [];
  let cur = '';
  for (const ch of String(str)) {
    if (cur && c.measureText(cur + ch).width > mw) { L.push(cur); cur = ch; } else cur += ch;
  }
  L.push(cur);
  if (L.length > ml) { L.length = ml; L[ml - 1] = L[ml - 1].slice(0, -1) + '…'; }
  t.width = mw + 4; t.height = lh * L.length + 4;
  c.font = f; c.textBaseline = 'top'; c.fillStyle = '#fff';
  L.forEach((q, i) => c.fillText(q, o.center ? (mw - c.measureText(q).width) / 2 + 1 : 1, i * lh + 1));
  const out = document.createElement('canvas');
  out.width = t.width + 2; out.height = t.height + 2;
  const g = out.getContext('2d');
  const d = c.getImageData(0, 0, t.width, t.height).data;
  const P = o.o4 ? [[-1, 0, o.sh], [1, 0, o.sh], [0, -1, o.sh], [0, 1, o.sh], [0, 0, col]] : o.sh ? [[1, 1, o.sh], [0, 0, col]] : [[0, 0, col]];
  for (const [ox, oy, k] of P) {
    g.fillStyle = k;
    for (let j = 0; j < t.height; j++) for (let i = 0; i < t.width; i++) if (d[(j * t.width + i) * 4 + 3] > 80) g.fillRect(i + ox + 1, j + oy + 1, 1, 1);
  }
  hit = { cv: out, lines: L.length };
  if (textCache.size > 600) textCache.clear();
  textCache.set(key, hit);
  return hit;
}
/* 도트 글자 찍기. 돌려주는 값 = 실제 줄 수 */
/* 줄바꿈: words면 공백(단어) 단위로 나누고, 한 단어가 한 줄보다 길 때만 글자 단위로 끊는다. 아니면 글자 단위 */
export function wrapText(width, str, mw, words) {
  const L = [];
  let cur = '';
  const chars = s => { for (const ch of s) { if (cur && width(cur + ch) > mw) { L.push(cur); cur = ch; } else cur += ch; } };
  if (!words) chars(String(str));
  else for (const tok of String(str).split(/(?<= )/)) {
    if (!cur || width((cur + tok).trimEnd()) <= mw) { if (width(tok.trimEnd()) > mw && !cur) chars(tok); else cur += tok; }
    else { L.push(cur.trimEnd()); cur = ''; if (width(tok.trimEnd()) > mw) chars(tok); else cur = tok; }
  }
  L.push(cur.trimEnd());
  return L;
}
export function pxText(g, str, x, y, fs, col, o = {}) {
  if (o.smooth) { // 도트 필터 없이 캔버스에 직접 그린다 (캔버스 변환 배율만큼 선명)
    const mw = o.w || 160, lh = o.lh || fs + 3, ml = o.lines || 1;
    g.save();
    g.font = (o.bold ? '700 ' : '') + fs + 'px ' + PXF; g.textBaseline = 'top'; g.fillStyle = col;
    const L = wrapText(s => g.measureText(s).width, str, mw, o.words);
    if (L.length > ml) { L.length = ml; L[ml - 1] = L[ml - 1].slice(0, -1) + '…'; }
    L.forEach((q, i) => g.fillText(q, x + (o.center ? (mw - g.measureText(q).width) / 2 : 0), y + i * lh));
    g.restore();
    return L.length;
  }
  const s = textSprite(str, fs, col, o);
  g.drawImage(s.cv, x - 1, y - 1);
  return s.lines;
}
