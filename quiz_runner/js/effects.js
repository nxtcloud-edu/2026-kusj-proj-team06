/* Brain Accel visuals and the fork hint. */
function brainLevel() { return Math.max(0, Math.min(1, (1 - S.scale) / (1 - S.cfg.slowScale))); }
// Brain Accel: the world slows down (the legs follow), but the head speeds up. These effects run on the real clock.
function drawBrainFx(hx, hy, u) {
  var a = brainLevel(); if (a < 0.03) return;
  var t = rt, i;
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,' + 0.5 * a + ')';   // concentration dashes around the head
  for (i = 0; i < 30; i++) {
    var an = i / 30 * 6.2832 + t * 0.8, r1 = (1.5 + (i % 4) * 0.2) * u, r2 = (1.2 + (i % 3) * 0.7) * u;
    ctx.fillRect(Math.round(hx + Math.cos(an) * (r1 + r2 * 0.5)), Math.round(hy + Math.sin(an) * (r1 + r2 * 0.5) * 0.8), 4, 4);
  }
  var k;
  for (k = 3; k >= 0; k--) {   // glow made of nested squares
    var half = u * (0.35 + k * 0.28) * (1 + 0.05 * Math.sin(t * 26));
    ctx.fillStyle = k === 0 ? 'rgba(255,250,170,' + 0.9 * a + ')' : 'rgba(255,224,90,' + (0.16 + 0.04 * (3 - k)) * a + ')';
    ctx.fillRect(Math.round(hx - half), Math.round(hy - half), Math.round(half * 2), Math.round(half * 2));
  }
  var seed = Math.floor(t * 28);
  for (i = 0; i < 9; i++) {   // flickering square sparks
    var ang = (i / 9) * 6.2832 + seed * 1.7, rad = (0.6 + 0.8 * hash(seed, i)) * u, sq = Math.max(3, Math.round(0.12 * u));
    ctx.fillStyle = i % 2 ? 'rgba(255,224,90,' + a + ')' : 'rgba(255,255,255,' + a + ')';
    ctx.fillRect(Math.round(hx + Math.cos(ang) * rad), Math.round(hy + Math.sin(ang) * rad), sq, sq);
  }
  var syms = ['π', '∑', '?', '!', 'x²', '+'];   // thoughts whirling around the head
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.globalAlpha = a;
  for (i = 0; i < 6; i++) {
    var ao = t * 7 + i * 1.0472, sx = hx + Math.cos(ao) * 1.05 * u, sy = hy + Math.sin(ao) * 0.42 * u - 0.1 * u;
    outlined(syms[i], sx, sy, Math.round(0.36 * u * (0.8 + 0.25 * Math.sin(ao))), '#fff', '#2a6cff');
  }
  ctx.restore();
}
function drawSlowFx() {
  var a = Math.min(1, (1 - S.scale) / (1 - S.cfg.slowScale));
  if (a <= 0.02) return;
  ctx.fillStyle = 'rgba(40,110,255,' + 0.14 * a + ')'; ctx.fillRect(-20, 0, VW + 40, VH);
  for (var i = 0; i < 4; i++) {   // stepped blue frame instead of a soft vignette
    ctx.fillStyle = 'rgba(40,120,255,' + 0.16 * a * (4 - i) + ')';
    ctx.fillRect(-20, i * 14, VW + 40, 14); ctx.fillRect(-20, VH - (i + 1) * 14, VW + 40, 14);
    ctx.fillRect(i * 14, 0, 14, VH); ctx.fillRect(VW - (i + 1) * 14, 0, 14, VH);
  }
  ctx.globalAlpha = Math.min(1, a * (0.75 + 0.25 * Math.sin(rt * 12)));
  outlined('브레인 악셀!', CX, 150, 30, '#fff7a8', '#1d4fd6'); ctx.globalAlpha = 1;
}
function drawForkHint() {   // O/X fork ahead and the player has not picked a branch yet
  var g = S.gates[S.cursor];
  if (!g || g.type !== 'ox' || S.phase !== 'running' || S.outcome || S.lane !== 1) return;
  var zr = g.G - S.z; if (zr > FORK + 14) return;
  var pulse = 0.6 + 0.4 * Math.sin(S.t * 10);
  ctx.globalAlpha = pulse; outlined('◀ ←  ' + g.opts[0] + '      ' + g.opts[2] + '  → ▶', CX, 300, 40, '#fff7a8', '#7a2d00'); ctx.globalAlpha = 1;
}
