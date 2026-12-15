/* Block drawing helpers: cubes, pixel noise and batched floor tiles. */
/* ---------- voxel helpers ---------- */
function hash(a, b) {   // deterministic 0..1 noise so textures stay put while the world scrolls
  var h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function R(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); }
// A cuboid: z0 is the near face, z1 the far face (both relative to the player). Draws side, top, then front.
function box(xl, xr, y0, y1, z0, z1, sg, cT, cF, cS, edge) {
  var cc = P((xl + xr) / 2, 0, z0, sg), xs = cc.x < CX ? xr : xl;
  quad([P(xs, y1, z0, sg), P(xs, y1, z1, sg), P(xs, y0, z1, sg), P(xs, y0, z0, sg)], cS);
  if (y1 < CAMH) quad([P(xl, y1, z0, sg), P(xr, y1, z0, sg), P(xr, y1, z1, sg), P(xl, y1, z1, sg)], cT);
  var a = P(xl, y1, z0, sg), b = P(xr, y0, z0, sg), x0 = Math.round(a.x), y0r = Math.round(a.y);
  var r = { x: x0, y: y0r, w: Math.max(1, Math.round(b.x) - x0), h: Math.max(1, Math.round(b.y) - y0r) };
  ctx.fillStyle = cF; ctx.fillRect(r.x, r.y, r.w, r.h);
  if (edge !== false && r.w > 14) { ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1); }
  return r;
}
function speckle(r, seed, cols, n) {   // chunky pixel noise on a flat face
  if (r.w < 40 || r.h < 8) return;
  var s = Math.max(2, Math.round(r.w / 9)), cx = Math.max(1, Math.floor(r.w / s)), cy = Math.max(1, Math.floor(r.h / s));
  for (var i = 0; i < n; i++) {
    ctx.fillStyle = cols[i % cols.length];
    ctx.fillRect(Math.round(r.x + Math.floor(hash(seed, i * 2) * cx) * s), Math.round(r.y + Math.floor(hash(seed, i * 2 + 1) * cy) * s), s, s);
  }
}
// Flat floor tiles with a hairline gap around each (the dark base shows through) and a couple of pixel specks.
// Tiles are batched per colour into one Path2D each, so a whole field costs a handful of fills.
var batch = {}, batchS = {};
function edge(zr) { var za = S.z + zr; return { c: curve(za), d: branchD(za), k: FOC / (zr + CAMD) }; }   // per-row projection, shared by every tile in the row
function tile(xl, xr, e0, e1, sl, sr, col, seed, specks, sp) {
  var ax = CX + (xl + e0.c + sl * e0.d - camW) * e0.k, bx = CX + (xr + e0.c + sr * e0.d - camW) * e0.k;
  var cx = CX + (xr + e1.c + sr * e1.d - camW) * e1.k, dx = CX + (xl + e1.c + sl * e1.d - camW) * e1.k;
  if (Math.max(ax, bx) < -30 || Math.min(cx, dx) > VW + 30) return;
  var y0 = HY + CAMH * e0.k, y1 = HY + CAMH * e1.k;
  var pth = batch[col] || (batch[col] = new Path2D());
  pth.moveTo(ax, y0); pth.lineTo(bx, y0); pth.lineTo(cx, y1); pth.lineTo(dx, y1); pth.closePath();
  if (specks && e0.k > 70) {
    var w = bx - ax, h = y0 - y1, s = Math.max(3, Math.round(w / 8));
    for (var i = 0; i < 2; i++) {
      var sc = sp[(seed + i) % sp.length], sp2 = batchS[sc] || (batchS[sc] = new Path2D());
      sp2.rect(Math.round(ax + (0.12 + 0.7 * hash(seed, i)) * w), Math.round(y0 - (0.2 + 0.6 * hash(seed, i + 9)) * h), s, Math.max(2, s >> 1));
    }
  }
}
function flushTiles() {   // tiles first, then their specks on top
  [batch, batchS].forEach(function (m) {
    Object.keys(m).forEach(function (k) { ctx.fillStyle = k; ctx.fill(m[k]); });
  });
  batch = {}; batchS = {};
}
