/* Grass, the paved road with its curbs and fence, fork islands and the roadside trees and flower beds. */
/* ---------- scene: a bright blocky road home ---------- */
var SKY = ['#3f9bef', '#58aef3', '#72bff7', '#8fd0fa', '#b0e0fc', '#d3f0ff'];
function cloud(x, y, s) {
  var u = 8 * s;
  R(x - 4 * u, y, 8 * u, 1.5 * u, '#ffffff'); R(x - 2.5 * u, y - 1.5 * u, 4 * u, 1.5 * u, '#ffffff');
  R(x + 0.5 * u, y - 2.5 * u, 2 * u, 1.5 * u, '#ffffff'); R(x - 4 * u, y + 1.5 * u, 8 * u, 0.7 * u, '#d5e4f2');
}
function blockTree(tx, base, s, leaf, leaf2) {   // far-away flat tree
  R(tx - 2 * s, base - 8 * s, 4 * s, 8 * s, '#6b4a2a');
  R(tx - 7 * s, base - 14 * s, 14 * s, 7 * s, leaf); R(tx - 4 * s, base - 19 * s, 8 * s, 5 * s, leaf2);
}
// drawBackground (sky, horizon, time of day) lives in js/weather.js.
var GRASS = ['#58a336', '#62ae3d', '#4f9830', '#5ba93a'], GSPECK = ['#4a8a2b', '#76c04c', '#3f7d25'];
var PATH = ['#b8694a', '#c4744f', '#ab5f43', '#bf6d4b'], PSPECK = ['#9a523a', '#d68a62', '#8e4a33'];
var STONE = ['#a0a0a0', '#8f8f8f', '#b0b0b0'];
// Distance fade: far tiles blend toward one mean colour and lose their grout/specks, so nothing shimmers at range.
function mix(c1, c2, t) {
  var a = parseInt(c1.slice(1), 16), b = parseInt(c2.slice(1), 16), o = 0;
  for (var sh = 16; sh >= 0; sh -= 8) o = o * 256 + Math.round(((a >> sh) & 255) * (1 - t) + ((b >> sh) & 255) * t);
  return '#' + ('000000' + o.toString(16)).slice(-6);
}
var GMEAN = '#5aa738', PMEAN = '#b8694a', SMEAN = '#9a9a9a', FADE = [], FL;
for (FL = 0; FL <= 4; FL++) FADE.push({
  grass: GRASS.map(function (c) { return mix(c, GMEAN, FL / 4); }), gmort: mix('#3f7d25', GMEAN, FL / 4),
  path: PATH.map(function (c) { return mix(c, PMEAN, FL / 4); }), pmort: mix('#7a4630', PMEAN, FL / 4),
  stone: STONE.map(function (c) { return mix(c, SMEAN, FL / 4); })
});
function fadeLevel(a) { return Math.max(0, Math.min(4, Math.round((a - 16) / 6))); }   // 0 = full detail (<=16 away), 4 = flat (>=40 away)
function drawTrack() {
  var cfg = S.cfg, w = 3.4, sz = 2.5, zs, a, b, i, c, L, F;
  R(-40, HY, VW + 80, VH - HY, GMEAN);              // grass base: the flat colour far tiles fade into
  // grass blocks: 2.5 x 2.5 squares in rows (detail fades out with distance)
  zs = Math.floor((S.z - 8) / sz) * sz;
  for (var gz = zs; gz < S.z + 95; gz += sz) {
    var row = Math.round(gz / sz), mid = gz - S.z + sz / 2; L = fadeLevel(mid); if (L >= 4) continue;
    F = FADE[L]; var ins = 0.04 * (1 - L / 4), ge0 = edge(gz - S.z), ge1 = edge(gz - S.z + sz);
    tile(-20, 20, ge0, ge1, 0, 0, F.gmort, 0, false);                 // mortar behind the row
    var g0 = edge(gz - S.z + ins), g1 = edge(gz - S.z + sz - ins);
    for (c = -8; c < 8; c++) {
      tile(c * sz + ins, c * sz + sz - ins, g0, g1, 0, 0, F.grass[(hash(c, row) * 4) | 0], c * 131 + row, L === 0, GSPECK);
    }
  }
  flushTiles();
  // the running track: 0.85-wide stone-brick tiles, one-block-deep rows
  var zt = Math.floor((S.z - 8) / 1.25) * 1.25, cols = 8, cw = 2 * w / cols;
  for (var z0 = zt; z0 < S.z + 80; z0 += 1.25) {
    var rr = Math.round(z0 / 1.25), te0, te1;
    L = fadeLevel(z0 - S.z + 0.6); F = FADE[L];
    var ti = 0.03 * (1 - L / 4);
    te0 = edge(z0 - S.z + ti); te1 = edge(z0 - S.z + 1.25 - ti);
    tile(-w, w, edge(z0 - S.z), edge(z0 - S.z + 1.25), -1, 1, F.pmort, 0, false);   // mortar under the tiles
    for (c = 0; c < cols; c++) {   // curb stones on both edges
      if (c !== 0 && c !== cols - 1) continue;
      var exl = -w + c * cw + ti, exr = -w + (c + 1) * cw - ti;
      tile(exl, exr, te0, te1, exl / w, exr / w, F.stone[(hash(c, rr) * 3) | 0], c * 977 + rr, L === 0, ['#7c7c7c', '#c8c8c8']);
    }
    if (L < 4) {                   // paving bricks laid in a running bond: every other row shifted by half a brick
      var in0 = -w + cw, in1 = w - cw, off = (rr & 1) ? cw / 2 : 0;
      for (var bx = in0 - off; bx < in1; bx += cw) {
        var xl = Math.max(in0, bx) + ti, xr = Math.min(in1, bx + cw) - ti;
        if (xr - xl < 0.05) continue;
        tile(xl, xr, te0, te1, xl / w, xr / w, F.path[(hash(Math.round(bx * 4) + 7, rr) * 4) | 0], Math.round(bx * 97) + rr * 13, L === 0, PSPECK);
      }
    }
  }
  flushTiles();
  // current lane tint
  var lx = (S.lane - 1) * LANE_W, sgL = sgn(lx / 2);
  var tint = new Path2D(), pa, pb, pc, pd;
  for (var z1 = Math.floor((S.z - 8) / 2.5) * 2.5; z1 < S.z + 60; z1 += 2.5) {
    var a1 = z1 - S.z; pa = P(lx - 1, 0, a1, sgL); pb = P(lx + 1, 0, a1, sgL); pc = P(lx + 1, 0, a1 + 2.5, sgL); pd = P(lx - 1, 0, a1 + 2.5, sgL);
    tint.moveTo(pa.x, pa.y); tint.lineTo(pb.x, pb.y); tint.lineTo(pc.x, pc.y); tint.lineTo(pd.x, pd.y); tint.closePath();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fill(tint);
  // lane dashes (hidden where the divider island has grown)
  var sp = Math.max(0, Math.min(1, (S.v / cfg.v0 - 1) / (cfg.maxMult - 1))), period = 5, len = 2 + sp * 2.5;
  var base = Math.floor(S.z / period) * period;
  ctx.globalAlpha = 0.65 + 0.3 * sp;
  for (var z = base - 8; z < base + 120; z += period) {
    if (islandT(z + len / 2) > 0.25) continue;
    var a2 = z - S.z;
    flatRect(-1.08, -0.92, a2, a2 + len, '#fff4c8', -1); flatRect(0.92, 1.08, a2, a2 + len, '#fff4c8', 1);
  }
  ctx.globalAlpha = 1;
  // grass island in the crotch of the Y before O/X doors
  oxGates.forEach(function (g) {
    var zf = g.G - FORK; if (g.G - S.z < -2 || zf - S.z > 120) return;
    for (var q = zf; q < g.G; q += 2) {
      var t0 = islandT(q + 0.01), t1 = islandT(Math.min(q + 2, g.G));
      var a3 = q - S.z, b3 = Math.min(q + 2, g.G) - S.z;
      quad([P(-t0, 0, a3, -t0), P(t0, 0, a3, t0), P(t1, 0, b3, t1), P(-t1, 0, b3, -t1)], GRASS[(Math.round(q / 2) % 2) ? 1 : 0]);
      flatRect(-t0 - 0.12, -t0, a3, b3, '#2f6f26', -t0); flatRect(t0, t0 + 0.12, a3, b3, '#2f6f26', t0);
    }
  });
  // floor signs pointing into each branch
  oxGates.forEach(function (g) {
    var zr = g.G - S.z - 14; if (zr < 1 || zr > 90) return;
    var shown = g.i <= S.shown || g.opts[0] === 'O';   // two-way choices stay hidden until their question is shown
    [[-1, '◀', '#7fd0ff', shown ? g.opts[0] : '?'], [1, '▶', '#ff8a8a', shown ? g.opts[2] : '?']].forEach(function (c) {
      var p = P(c[0] * 2, 0, zr, c[0]);
      if (p.k < 30) return;
      ctx.globalAlpha = 0.9; outlined(c[1] + ' ' + c[3], p.x, p.y, Math.round(p.k * (c[3].length > 1 ? 0.6 : 0.9)), c[2], '#1a1a1a'); ctx.globalAlpha = 1;
    });
  });
  // roadside, far to near: wooden fence along both edges of the road, then trees and flower beds further out
  var items = [], tb = Math.floor((S.z - 10) / 9) * 9, fb = Math.floor((S.z - 6) / FENCE_STEP) * FENCE_STEP;
  for (var tz = tb + 130; tz > tb; tz -= 9) {
    var r = tz - S.z; if (r < -8 || r > 90) continue;
    items.push({ z: r + 0.3, f: drawPropPair, tz: tz });
  }
  for (var fz = fb + 70; fz >= fb; fz -= FENCE_STEP) { var fr = fz - S.z; if (fr > -6 && fr < 64) items.push({ z: fr, f: drawFence, tz: fz }); }
  items.sort(function (p, q) { return q.z - p.z; });
  items.forEach(function (it) { it.f(it.tz); });
  // wind streaks for speed: short square-ended dashes (they slow down with the game clock)
  var n = 6 + Math.round(sp * 10), rate = S.v / cfg.v0;
  ctx.fillStyle = 'rgba(255,255,255,' + (0.1 + sp * 0.16) + ')';
  for (i = 0; i < n; i++) {
    var ph = ((S.t * (1.2 + rate * 1.2) + i * 0.173) % 1), sx2 = (i % 2 ? 1 : -1) * (150 + ((i * 97) % 300));
    var yy = HY + 20 + ph * 400, len2 = 14 + ph * 40 * rate;
    ctx.fillRect(Math.round(CX + sx2 * (0.4 + ph)), Math.round(yy), 4, Math.round(len2));
  }
}
function drawProp(tz, tx, r, sd, idx, seed) {   // roadside: block trees and flower beds
  var near = r < 30;
  if ((idx + (sd > 0 ? 0 : 1)) % 3 === 0) {  // flower bed
    if (r > 40) return;
    box(tx - 0.9, tx + 0.9, 0, 0.2, r, r + 1.4, sd, '#6b4a2a', '#5a3d22', '#4a321b', false);
    for (var f = 0; f < 5; f++) {
      var fx = tx + (f - 2) * 0.34;
      box(fx - 0.09, fx + 0.09, 0.2, 0.34, r + 0.1 + (f % 2) * 0.5, r + 0.3 + (f % 2) * 0.5, sd, '#3c8f2d', '#3c8f2d', '#2f7424', false);
      box(fx - 0.13, fx + 0.13, 0.34, 0.6, r + 0.07 + (f % 2) * 0.5, r + 0.33 + (f % 2) * 0.5, sd,
          ['#ffb3cf', '#fff08a', '#ffc08a', '#ffffff', '#d2b3ff'][f], ['#ff6fa5', '#ffd23f', '#ff8a3d', '#eeeeee', '#b07aff'][f], ['#d84a82', '#d9a800', '#d96a1a', '#c8c8c8', '#8a55d8'][f], false);
    }
  } else {                                   // block tree: log trunk + stacked leaf cubes
    box(tx - 0.25, tx + 0.25, 0, 1.7, r, r + 0.5, sd, '#8a6238', '#6e4b27', '#5a3d20', near);
    var lf = idx % 2 ? ['#6cc055', '#4a9a38', '#3a802b'] : ['#78cb5e', '#58ac43', '#438f33'];
    var l1 = box(tx - 1.15, tx + 1.15, 1.7, 2.7, r - 0.8, r + 1.4, sd, lf[0], lf[1], lf[2], near);
    if (near) speckle(l1, seed, [lf[2], lf[0]], 6);
    var l2 = box(tx - 0.7, tx + 0.7, 2.7, 3.4, r - 0.35, r + 0.95, sd, lf[0], lf[1], lf[2], near);
    if (near) speckle(l2, seed + 50, [lf[2], lf[0]], 4);
  }
}
function drawPropPair(tz) {
  var r = tz - S.z, idx = Math.round(tz / 9);
  for (var sd = -1; sd <= 1; sd += 2) {
    var xo = 5.6 + ((idx + (sd > 0 ? 1 : 0)) % 3) * 0.9;
    drawProp(tz, sd * xo, r, sd, idx, idx * 2 + (sd > 0 ? 1 : 0));
  }
}
var FENCE_STEP = 2.5, FENCE_X = 3.9;
function drawFence(fz) {   // one post per side and the two rails running to the next post (further away)
  var r = fz - S.z, near = r < 26;
  for (var sd = -1; sd <= 1; sd += 2) {
    var x = sd * FENCE_X;
    box(x - 0.05, x + 0.05, 0.42, 0.52, r + 0.12, r + FENCE_STEP, sd, '#c79a62', '#a8763f', '#8a5a2b', false);
    box(x - 0.05, x + 0.05, 0.78, 0.88, r + 0.12, r + FENCE_STEP, sd, '#c79a62', '#a8763f', '#8a5a2b', false);
    box(x - 0.11, x + 0.11, 0, 1.05, r, r + 0.22, sd, '#d2a873', '#9c6b3a', '#7d5026', near);
  }
}
