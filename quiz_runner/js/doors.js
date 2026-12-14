/* Answer doors in stone arches (wood for multiple choice, coloured glass at O/X forks), the stone wall in the fork, impact bursts and flying chips. */
/* ---------- doors: a stone gateway with an oak plank door and a sign plaque above it ---------- */
var DH = 2.6, WOOD = ['#9c6b3a', '#8a5a2b', '#a8763f', '#7d5026'];
// Multiple-choice gateway: stone block wall 2.0 wide (neighbouring gateways touch and read as one wall),
// a wooden door in the lower opening and the answer sign set into the stone above it.
var GW = 1.0, GH = 3.0, OPW = 0.74, ARCH_S = 1.0, OPH = ARCH_S + OPW, RING = 0.2, SIGN0 = 1.99, SIGN1 = 2.84;
// Stepped (pixel) round-arch outline: straight sides up to ARCH_S, then a half circle of radius hw, in 7 steps.
// cx / by are the screen position of the arch centre at ground level, k = pixels per world unit at that depth.
function archPath(cx, by, k, hw, sh) {
  var n = 7, i, v0, v1, w, pts = [];
  pts.push([cx - hw * k, by], [cx - hw * k, by - sh * k]);
  for (i = 0; i < n; i++) {   // left half of the staircase, bottom to top
    v0 = hw * i / n; v1 = hw * (i + 1) / n; w = Math.sqrt(Math.max(0, hw * hw - ((v0 + v1) / 2) * ((v0 + v1) / 2)));
    pts.push([cx - w * k, by - (sh + v0) * k], [cx - w * k, by - (sh + v1) * k]);
  }
  var p = new Path2D(), m = pts.length;
  p.moveTo(Math.round(pts[0][0]), Math.round(pts[0][1]));
  for (i = 1; i < m; i++) p.lineTo(Math.round(pts[i][0]), Math.round(pts[i][1]));
  for (i = m - 1; i >= 0; i--) p.lineTo(Math.round(2 * cx - pts[i][0]), Math.round(pts[i][1]));   // mirrored right half, top to bottom
  p.closePath();
  return p;
}
var COBBLE = ['#8e8e96', '#9e9ea6', '#7f7f88', '#a9a9b1'];
function stoneTexture(r, seed, rows, n) {   // cobblestone courses on a wall face, staggered like real masonry
  if (r.w <= 16) return;
  var ch = r.h / rows, cw = r.w / n, cy, cx, gp = r.w > 60 ? 2 : 1;
  for (cy = 0; cy < rows; cy++) {
    var off = cy % 2 ? cw / 2 : 0;
    for (cx = -1; cx < n; cx++) {
      var X0 = Math.max(r.x, Math.floor(r.x + off + cx * cw)), X1 = Math.min(r.x + r.w, Math.floor(r.x + off + (cx + 1) * cw));
      if (X1 - X0 < 1) continue;
      ctx.fillStyle = COBBLE[(hash(seed, cy * 11 + cx + 1) * 4) | 0];
      ctx.fillRect(X0 + gp, Math.floor(r.y + cy * ch) + gp, X1 - X0 - gp, Math.ceil(ch) - gp);
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(r.x, r.y, r.w, Math.max(2, Math.round(ch * 0.25)));   // lit top edge
}
function drawStoneFrame(g, l, zr, alpha) {   // stays standing even after its door is smashed
  var x = (l - 1) * LANE_W, sg = laneSg(l);
  ctx.globalAlpha = alpha;
  var r = box(x - GW, x + GW, 0, GH, zr, zr + 0.6, sg, '#b4b4bc', '#5e5e66', '#6c6c74');   // dark front = mortar between stones
  stoneTexture(r, g.i * 3 + l, 8, 5);
  // arch: a ring of lighter dressed stones (voussoirs) with a keystone, around a dark arched opening
  var b0 = P(x, 0, zr, sg), k = b0.k, cxs = b0.x, bys = b0.y;
  ctx.fillStyle = '#b9b9c2'; ctx.fill(archPath(cxs, bys, k, OPW + RING, ARCH_S));
  if (k > 20) {   // joints between the ring stones: radial on the curve, level on the straight sides
    ctx.fillStyle = '#5e5e66';
    var jw = Math.max(1, Math.round(k * 0.035)), ay = bys - ARCH_S * k, j, an;
    for (j = 1; j < 6; j++) {
      an = Math.PI * j / 6;
      for (var t = 0; t <= 1; t += 0.25) {
        var rr = (OPW + RING * t) * k;
        ctx.fillRect(Math.round(cxs - Math.cos(an) * rr), Math.round(ay - Math.sin(an) * rr), jw, jw);
      }
    }
    for (j = 1; j * 0.34 < ARCH_S; j++) {
      ctx.fillRect(Math.round(cxs - (OPW + RING) * k), Math.round(bys - j * 0.34 * k), Math.round(RING * k), jw);
      ctx.fillRect(Math.round(cxs + OPW * k), Math.round(bys - j * 0.34 * k), Math.round(RING * k), jw);
    }
    ctx.fillStyle = '#d4d4dc';   // keystone at the top of the arch
    ctx.fillRect(Math.round(cxs - 0.13 * k), Math.round(ay - (OPW + RING + 0.06) * k), Math.round(0.26 * k), Math.round((RING + 0.1) * k));
    ctx.fillStyle = '#5e5e66'; ctx.fillRect(Math.round(cxs - 0.13 * k), Math.round(ay - (OPW - 0.04) * k), Math.round(0.26 * k), jw);
  }
  ctx.fillStyle = '#1a1410'; ctx.fill(archPath(cxs, bys, k, OPW, ARCH_S));   // dark opening (seen once the door is gone)
  ctx.globalAlpha = 1;
}
function drawDoor(g, l, zr, alpha) {
  var x = (l - 1) * LANE_W, xl = x - OPW, xr = x + OPW, sg = laneSg(l);
  var passed = !!g.result, revealed = g.i <= S.shown, age = S.t - g.passT, ox = g.type === 'ox';
  var good = passed && l === g.correct, bad = passed && l === g.result.lane && !g.result.correct;
  ctx.globalAlpha = alpha;
  var a0 = P(xl, OPH, zr - 0.01, sg), a1 = P(xr, 0, zr - 0.01, sg), bp = P(x, 0, zr - 0.01, sg);
  var r = { x: Math.round(a0.x), y: Math.round(a0.y), w: Math.round(a1.x) - Math.round(a0.x), h: Math.round(a1.y) - Math.round(a0.y) };
  var arch = archPath(bp.x, bp.y, bp.k, OPW, ARCH_S);
  ctx.save(); ctx.clip(arch);   // the door fills the arched opening
  var cw = r.w / 6, ch = r.h / 9, cx, cy;
  if (ox) drawGlass(r, l);      // fork doors: blue glass on the left branch, red glass on the right
  else ctx.fillStyle = '#8a5a2b', ctx.fillRect(r.x, r.y, r.w, r.h);
  // plank texture: 6 x 9 pixel cells in four wood tones, darker seams between planks
  if (!ox && r.w > 16) {
    for (cx = 0; cx < 6; cx++) for (cy = 0; cy < 9; cy++) {
      ctx.fillStyle = (cx % 2 === 0 && cy % 3 === 2) ? '#6b4220' : WOOD[(hash(g.i * 3 + l, cx * 17 + cy) * 4) | 0];
      ctx.fillRect(Math.floor(r.x + cx * cw), Math.floor(r.y + cy * ch), Math.ceil(cw), Math.ceil(ch));
    }
    ctx.fillStyle = '#5a3a1c';
    for (cx = 2; cx < 6; cx += 2) ctx.fillRect(Math.floor(r.x + cx * cw), r.y, Math.max(1, Math.round(cw * 0.25)), r.h);
    ctx.fillStyle = '#3a3a40';   // iron bands
    ctx.fillRect(r.x, Math.round(r.y + r.h * 0.2), r.w, Math.max(2, Math.round(ch * 0.35))); ctx.fillRect(r.x, Math.round(r.y + r.h * 0.72), r.w, Math.max(2, Math.round(ch * 0.35)));
    ctx.fillStyle = '#ffd86b'; ctx.fillRect(Math.round(r.x + r.w - 1.4 * cw), Math.round(r.y + 5 * ch), Math.ceil(cw * 0.8), Math.ceil(ch * 0.8));   // handle
  }
  if (good) {
    var pulse = 0.5 + 0.5 * Math.sin(age * 30);
    ctx.fillStyle = 'rgba(80,255,140,' + (0.25 + 0.2 * pulse) + ')'; ctx.fillRect(r.x, r.y, r.w, r.h);
  }
  ctx.restore();
  if (good || bad) { ctx.strokeStyle = good ? '#3dff7a' : '#ff4a4a'; ctx.lineWidth = Math.max(3, r.w * 0.05); ctx.stroke(arch); }
  // sign plaque set into the stone above the door: thick two-tone border, dark panel
  var pt = P(x - 0.86, SIGN1, zr - 0.01, sg), pb = P(x + 0.86, SIGN0, zr - 0.01, sg);
  var s2 = { x: pt.x, y: pt.y, w: pb.x - pt.x, h: pb.y - pt.y }, bw = Math.max(2, s2.w * 0.04);
  ctx.fillStyle = '#1b0f06'; ctx.fillRect(s2.x - bw, s2.y - bw, s2.w + 2 * bw, s2.h + 2 * bw);
  ctx.fillStyle = '#c9a36a'; ctx.fillRect(s2.x - bw * 0.5, s2.y - bw * 0.5, s2.w + bw, s2.h + bw);
  ctx.fillStyle = revealed ? '#14102e' : '#2b2850'; ctx.fillRect(s2.x, s2.y, s2.w, s2.h);
  var txt = revealed ? g.opts[l] : '?', pic = revealed && picture(txt);
  if (pic) {   // a picture answer: fit it into the sign, keep its aspect, no smoothing (pixel look)
    var sc = Math.min(s2.w * 0.92 / pic.width, s2.h * 0.9 / pic.height), pw = Math.round(pic.width * sc), ph = Math.round(pic.height * sc);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(pic, Math.round(s2.x + (s2.w - pw) / 2), Math.round(s2.y + (s2.h - ph) / 2), pw, ph);
    ctx.imageSmoothingEnabled = true;
  } else {
    var px = fitText(txt, s2.w * 0.88, Math.min(s2.h * (ox ? 1.0 : 0.72), ox ? 130 : 90), 12);
    var tcol = !revealed ? '#8a88b8' : ox ? (l === 0 ? '#7fd0ff' : '#ff8a8a') : '#fff';
    outlined(txt, s2.x + s2.w / 2, s2.y + s2.h / 2 + px * 0.04, px, tcol, '#000');
  }
  if (bad) {
    var c = P(x, Math.min(hitY(g.result.action), ARCH_S + 0.2), zr, sg), u = c.k, q = Math.max(3, u * 0.13);
    ctx.fillStyle = '#2a1608';   // blocky cracks
    [[0, 0], [-1, -1], [-2, -1], [-3, 0], [1, -1], [1, -2], [2, -3], [3, -3], [3, -2], [-1, 1], [-1, 2]].forEach(function (d) { ctx.fillRect(Math.round(c.x + d[0] * q), Math.round(c.y + d[1] * q), Math.ceil(q), Math.ceil(q)); });
    var rr = Math.min(1, age / 0.5), half = (0.3 + rr * 1.3) * u;
    ctx.globalAlpha = alpha * (1 - rr); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.strokeRect(c.x - half, c.y - half, half * 2, half * 2);
    ctx.globalAlpha = 1;
    if (g.result.action === 'punch') drawBurst(c, Math.min(1, age / 0.5), '퉁!', '#cfd8ff', '#5a6bd8');
  }
  ctx.globalAlpha = 1;
}
/* ---------- O/X fork gates: the same stone arch, with a coloured glass door ---------- */
var GLASS = [['#2a63c9', '#3d7fe0', '#5c9cf0', '#1d4a9e'], null, ['#c33a3a', '#e04a4a', '#f06a6a', '#9e2a2a']];
var GLASS_CHIPS = [['#9cc8ff', '#3d7fe0', '#d6ebff', '#2a5fb0'], null, ['#ffb0b0', '#e04a4a', '#ffdada', '#a83030']];
function drawGlass(r, l) {   // stained-glass panes: soft colour bands, a dark lead grid and a diagonal shine
  var G = GLASS[l], cols = 4, rows = 6, cw = r.w / cols, ch = r.h / rows, cx, cy;
  ctx.fillStyle = G[1]; ctx.fillRect(r.x, r.y, r.w, r.h);
  if (r.w < 16) return;
  for (cx = 0; cx < cols; cx++) for (cy = 0; cy < rows; cy++) {
    ctx.fillStyle = G[(cx + cy) % 3]; ctx.fillRect(Math.floor(r.x + cx * cw), Math.floor(r.y + cy * ch), Math.ceil(cw), Math.ceil(ch));
  }
  var q = Math.max(2, Math.round(r.w / 9));
  ctx.fillStyle = 'rgba(255,255,255,0.55)';   // shine: a pixel staircase from lower left to upper right
  for (var i = 0; i < 5; i++) ctx.fillRect(Math.round(r.x + r.w * (0.14 + i * 0.12)), Math.round(r.y + r.h * (0.78 - i * 0.12)), q, q);
  ctx.fillStyle = G[3];   // lead lines between the panes
  var lw = Math.max(1, Math.round(r.w / 40));
  for (cx = 1; cx < cols; cx++) ctx.fillRect(Math.round(r.x + cx * cw), r.y, lw, r.h);
  for (cy = 1; cy < rows; cy++) ctx.fillRect(r.x, Math.round(r.y + cy * ch), r.w, lw);
}
var ROCK = ['#8a8a8a', '#9c9c9c', '#767676', '#6f9a5a'];
// Between the two fork doors: a solid stone wall joining both arches, a little taller and topped with battlements,
// so the middle clearly cannot be passed and the road beyond is hidden. Running into it still ends the run.
function drawDivider(g, zr, alpha) {
  var passed = !!g.result, hit = passed && g.result.lane === 1, age = S.t - g.passT;
  var half = 1 + branchD(S.z + zr), WH = GH + 0.25;   // reaches the inner edge of each arch
  ctx.globalAlpha = alpha;
  var w = box(-half, half, 0, WH, zr + 0.02, zr + 0.7, 0, '#b4b4bc', '#5e5e66', '#6c6c74');
  stoneTexture(w, g.i * 7 + 1, 9, 9);
  var mw = (2 * half) / 7;   // battlements along the top
  for (var m = 0; m < 7; m += 2) box(-half + m * mw, -half + (m + 1) * mw, WH, WH + 0.35, zr + 0.02, zr + 0.7, 0, '#c2c2ca', '#8e8e96', '#6c6c74', w.w > 40);
  if (w.w > 40) {   // a dark iron-studded band across the middle reads as "closed"
    var by = P(0, 1.2, zr, 0), bt = P(0, 0.95, zr, 0);
    ctx.fillStyle = '#3a3a40'; ctx.fillRect(w.x, Math.round(by.y), w.w, Math.max(3, Math.round(bt.y - by.y)));
    ctx.fillStyle = '#9a9aa3';
    for (var st = 0.5; st < 12; st += 1.5) ctx.fillRect(Math.round(w.x + w.w * st / 12), Math.round(by.y + (bt.y - by.y) * 0.3), Math.max(2, Math.round(w.w / 90)), Math.max(2, Math.round((bt.y - by.y) * 0.4)));
  }
  if (hit) {
    var mid = P(0, 0.75, zr, 0), u = mid.k, rr = Math.min(1, age / 0.5), hh = (0.3 + rr * 1.3) * u;
    ctx.globalAlpha = alpha * (1 - rr); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.strokeRect(mid.x - hh, mid.y - hh, hh * 2, hh * 2);
  }
  ctx.globalAlpha = 1;
}
function drawBurst(c, t, word, fill, edge) {   // pixel impact star at screen point c, t = 0..1
  if (t >= 1) return;
  var Rr = c.k * (0.55 + 1.5 * Math.min(1, t * 2.2)), n = 16, i;
  ctx.save(); ctx.globalAlpha = Math.max(0, 1 - t * t);
  for (i = 0; i < n; i++) {
    var an = i / n * 6.2832 + (i % 2 ? 0.1 : 0), rr = Rr * (i % 2 ? 0.62 : 1), s = Math.max(4, c.k * (i % 2 ? 0.16 : 0.26));
    var px = Math.round(c.x + Math.cos(an) * rr - s / 2), py = Math.round(c.y + Math.sin(an) * rr * 0.9 - s / 2);
    ctx.fillStyle = edge; ctx.fillRect(px - 2, py - 2, s + 4, s + 4); ctx.fillStyle = fill; ctx.fillRect(px, py, s, s);
  }
  var cs = Rr * 0.7; ctx.fillStyle = edge; ctx.fillRect(Math.round(c.x - cs / 2 - 3), Math.round(c.y - cs / 2 - 3), cs + 6, cs + 6);
  ctx.fillStyle = fill; ctx.fillRect(Math.round(c.x - cs / 2), Math.round(c.y - cs / 2), cs, cs);
  outlined(word, c.x, c.y, Math.max(14, Math.round(c.k * 0.7)), '#fff', edge);
  ctx.restore();
}
function drawPlanks(g) {   // square wood chips fly off a smashed (or crashed-into) door
  var lane, t0, act;
  if (g.brokenLane !== undefined) { lane = g.brokenLane; t0 = g.brokenT; act = g.brokenAct; }
  else if (g.result && !g.result.correct) { lane = g.result.lane; t0 = g.passT; act = g.result.action; }
  else return;
  var age = S.t - t0, zr = g.G - S.z;
  if (age < 0 || age > 1.0 || zr < -6 || zr > 100) return;
  var x = (lane - 1) * LANE_W, sg = laneSg(lane), hedge = g.type === 'ox' && lane === 1;
  var pal = hedge ? ROCK : g.type === 'ox' ? GLASS_CHIPS[lane] : WOOD, i;
  ctx.globalAlpha = age > 0.7 ? Math.max(0, 1 - (age - 0.7) / 0.3) : 1;
  for (i = 0; i < 26; i++) {
    var h1 = hash(g.i * 5 + 3, i), h2 = hash(g.i * 5 + 4, i + 40), h3 = hash(g.i * 5 + 5, i + 80), h4 = hash(g.i * 5 + 6, i + 120), h5 = hash(g.i * 5 + 7, i + 160);
    var px = x + (h1 - 0.5) * 1.7 + (h1 - 0.5) * 4.5 * age;
    var py = 0.2 + h2 * 2.2 + (1.2 + h3 * 3.2) * age - 9 * age * age;
    if (py < 0.05) py = 0.05;
    var pz = Math.max(-9, zr - 0.2 - h4 * 5 * age + (h5 - 0.5) * 1.5 * age);
    var pc = P(px, py, pz, sg), s = Math.max(3, Math.round(pc.k * (0.1 + h5 * 0.13)));
    ctx.fillStyle = pal[i % 4]; ctx.fillRect(Math.round(pc.x - s / 2), Math.round(pc.y - s / 2), s, s);
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(Math.round(pc.x - s / 2), Math.round(pc.y - s / 2), s, Math.max(1, s >> 2));
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(Math.round(pc.x + s / 2 - Math.max(1, s >> 2)), Math.round(pc.y - s / 2), Math.max(1, s >> 2), s);
  }
  ctx.globalAlpha = 1;
  if (age < 0.45 && g.brokenLane !== undefined) drawBurst(P(x, hitY(act), zr, sg), age / 0.45, '', '#ffd23f', '#ff6a00');
}
function drawGate(g) {
  var zr = g.G - S.z;
  if (zr > 100 || zr < -4) return;
  var fog = zr > 60 ? Math.max(0.3, 1 - (zr - 60) / 40) : 1;
  var alpha = fog * (zr < 0 ? Math.max(0, 1 + zr / 4) : 1);
  // stone gateways first, outer ones before the middle so their side faces do not cover the middle front face;
  // they stay standing even when a door is smashed
  (g.type === 'ox' ? [0, 2] : [0, 2, 1]).forEach(function (l) { drawStoneFrame(g, l, zr, alpha); });
  for (var l = 0; l < 3; l++) {
    if (g.type === 'ox' && l === 1) { drawDivider(g, zr, alpha); continue; }
    if (g.brokenLane === l) continue;   // smashed: only the flying chips remain
    drawDoor(g, l, zr, alpha);
    if (zr > 0.3) { var x = (l - 1) * LANE_W; flatRect(x - OPW, x + OPW, zr - 0.5, zr, g.type !== 'ox' ? 'rgba(255,255,255,0.4)' : l === 0 ? 'rgba(90,150,255,0.4)' : 'rgba(255,90,90,0.4)', laneSg(l)); }
  }
}
