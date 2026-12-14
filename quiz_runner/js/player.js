/* The blocky runner (run / punch / hurt poses) and the flying fist. */
/* ---------- player: a blocky runner seen from behind ---------- */
function curPose() {
  if (injury && S.outcome !== 'out' && S.t - injury.t > 1.6) injury = null;
  if (injury) return { k: 'hurt', type: injury.type };
  if (S.fist && S.t - S.fist.t0 < 0.4) return { k: 'punch', p: (S.t - S.fist.t0) / 0.4 };
  return { k: 'run' };
}
function part(x, y, w, h, c, dk, lt, u) {   // one block of the body in character units (u = pixels per unit)
  var X = Math.round(x * u), Y = Math.round(y * u), W = Math.max(2, Math.round(w * u)), H = Math.max(2, Math.round(h * u)), e = Math.max(1, Math.round(W * 0.22));
  ctx.fillStyle = c; ctx.fillRect(X, Y, W, H);
  ctx.fillStyle = dk; ctx.fillRect(X + W - e, Y, e, H);
  ctx.fillStyle = lt; ctx.fillRect(X, Y, W - e, Math.max(1, Math.round(H * 0.1)));
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = Math.max(1, u * 0.025); ctx.strokeRect(X + 0.5, Y + 0.5, W - 1, H - 1);
}
function blockMan(u, run, armL, armR, headY) {   // armL / armR: [offsetY, lift]; origin at the feet, y goes up as negative
  var liftL = Math.max(0, -run) * 0.2, liftR = Math.max(0, run) * 0.2;
  part(-0.3, -0.72 - liftL, 0.27, 0.72, '#3a3fa8', '#2b2f86', '#5257c4', u);
  part(0.03, -0.72 - liftR, 0.27, 0.72, '#3a3fa8', '#2b2f86', '#5257c4', u);
  part(-0.3, -0.12 - liftL, 0.27, 0.12, '#4a4a4a', '#333', '#666', u);
  part(0.03, -0.12 - liftR, 0.27, 0.12, '#4a4a4a', '#333', '#666', u);
  part(-0.3, -1.32, 0.6, 0.64, '#2eb8c9', '#1e8f9e', '#6fe0ee', u);
  ctx.fillStyle = '#ffd23f'; ctx.fillRect(Math.round(-0.3 * u), Math.round(-0.86 * u), Math.round(0.6 * u), Math.max(2, Math.round(0.07 * u)));   // belt
  part(-0.52, -1.3 + armL[0], 0.22, 0.62 + armL[1], '#2eb8c9', '#1e8f9e', '#6fe0ee', u);
  part(-0.52, -0.76 + armL[0] + armL[1], 0.22, 0.2, '#e8b68a', '#c4916a', '#f6d0ac', u);
  part(0.3, -1.3 + armR[0], 0.22, 0.62 + armR[1], '#2eb8c9', '#1e8f9e', '#6fe0ee', u);
  part(0.3, -0.76 + armR[0] + armR[1], 0.22, 0.2, '#e8b68a', '#c4916a', '#f6d0ac', u);
  var hy = headY === undefined ? -1.9 : headY;
  part(-0.29, hy, 0.58, 0.6, '#4b3220', '#35220f', '#6a4a2e', u);                       // hair (back of the head)
  ctx.fillStyle = '#e8b68a'; ctx.fillRect(Math.round(-0.29 * u), Math.round((hy + 0.52) * u), Math.round(0.58 * u), Math.max(2, Math.round(0.08 * u)));   // neck
  [[-0.2, 0.12, '#5e4129'], [0.05, 0.2, '#3a2616'], [-0.08, 0.34, '#5e4129'], [0.15, 0.38, '#3a2616'], [-0.22, 0.4, '#3a2616']].forEach(function (s) {
    ctx.fillStyle = s[2]; ctx.fillRect(Math.round(s[0] * u), Math.round((hy + s[1]) * u), Math.max(2, Math.round(0.12 * u)), Math.max(2, Math.round(0.1 * u)));
  });
  ctx.fillStyle = '#ffd23f'; ctx.fillRect(Math.round(-0.29 * u), Math.round((hy + 0.28) * u), Math.round(0.58 * u), Math.max(2, Math.round(0.08 * u)));   // headband
}
function drawHurt(gp, u, type) {
  var a = S.t - injury.t, pop = Math.min(1, a / 0.18), pulse = 1 + 0.07 * Math.sin(a * 18), i;
  var lean = Math.sin(a * 50) * 0.03 * Math.max(0, 1 - a);
  ctx.save(); ctx.translate(gp.x, gp.y); ctx.rotate(lean);
  blockMan(u, 0, [-0.5, 0], [type === 'punch' ? -0.55 : -0.5, 0], undefined);
  if (type === 'punch') {   // a swollen red block fist
    var fr = 0.5 * u * pop * pulse; ctx.fillStyle = '#7a1a1a'; ctx.fillRect(0.4 * u - 2, -1.95 * u - 2, fr + 4, fr + 4);
    ctx.fillStyle = '#e03a3a'; ctx.fillRect(0.4 * u, -1.95 * u, fr, fr); ctx.fillStyle = '#ff8a8a'; ctx.fillRect(0.4 * u, -1.95 * u, fr, fr * 0.2);
  } else {                  // a lump on the head and square stars circling it
    var hr = 0.36 * u * pop * pulse; ctx.fillStyle = '#7a2a1a'; ctx.fillRect(0.12 * u - 2, -2.2 * u - 2, hr + 4, hr + 4);
    ctx.fillStyle = '#ff7a5a'; ctx.fillRect(0.12 * u, -2.2 * u, hr, hr); ctx.fillStyle = '#ff4a4a'; ctx.fillRect(0.12 * u + hr * 0.3, -2.2 * u + hr * 0.3, hr * 0.4, hr * 0.4);
    for (i = 0; i < 3; i++) {
      var ang = a * 6 + i * 2.1, s = Math.max(3, 0.14 * u);
      ctx.fillStyle = '#7a5a00'; ctx.fillRect(Math.cos(ang) * 0.6 * u - 1, -2.3 * u + Math.sin(ang) * 0.18 * u - 1, s + 2, s + 2);
      ctx.fillStyle = '#ffe066'; ctx.fillRect(Math.cos(ang) * 0.6 * u, -2.3 * u + Math.sin(ang) * 0.18 * u, s, s);
    }
  }
  outlined(type === 'charge' ? '띠용!' : '아야!', 0, -2.75 * u, Math.round(0.5 * u * Math.min(1, 0.4 + pop)), '#ff5a5a', '#fff');
  ctx.restore();
}
function pathLean() {   // how sharply the runner's path is turning right now (for leaning into bends)
  var f = sgn(visX / 2);
  var x0 = curve(S.z) + f * branchD(S.z), x1 = curve(S.z + 6) + f * branchD(S.z + 6);
  return (x1 - x0) / 6;
}
function drawPlayer() {
  var f = sgn(visX / 2), gp = P(visX, 0, 0, f), u = gp.k, po = curPose();
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(Math.round(gp.x - 0.5 * u), Math.round(gp.y - 0.08 * u), Math.round(1.0 * u), Math.max(2, Math.round(0.16 * u)));   // square shadow
  if (po.k === 'hurt') { drawHurt(gp, u, po.type); drawBrainFx(gp.x, gp.y - 1.9 * u, u); return; }
  var run = Math.sin(S.z / S.cfg.v0 * 15.7), bob = Math.abs(run) * 0.06, lean = Math.max(-0.25, Math.min(0.25, pathLean() * 0.9));
  ctx.save(); ctx.translate(gp.x, gp.y - bob * u); ctx.rotate(lean);
  if (po.k === 'punch') {          // the throw: right arm snaps up and forward as a block
    var e = Math.min(1, po.p * 4);
    blockMan(u, run, [-run * 0.1, 0], [-0.5 * e, 0.05]);
    var fy = (-1.3 - 0.75 * e) * u; ctx.fillStyle = '#7a1a1a'; ctx.fillRect(0.28 * u - 2, fy - 2, 0.3 * u + 4, 0.3 * u + 4);
    ctx.fillStyle = '#e03a3a'; ctx.fillRect(0.28 * u, fy, 0.3 * u, 0.3 * u);
  } else blockMan(u, run, [-run * 0.12, 0], [run * 0.12, 0]);
  ctx.restore();
  drawBrainFx(gp.x, gp.y - (1.9 + bob) * u, u);
}
function fistGlyph(x, y, r, alpha) {   // a big cube boxing glove seen from behind
  ctx.save(); ctx.globalAlpha = alpha;
  var X = Math.round(x), Y = Math.round(y), lw = Math.max(2, Math.round(0.08 * r));
  ctx.fillStyle = '#4a0a0a'; ctx.fillRect(X - 0.9 * r, Y - 0.85 * r, 1.8 * r, 2.0 * r);
  ctx.fillStyle = '#e8e8e8'; ctx.fillRect(X - 0.62 * r, Y + 0.55 * r, 1.24 * r, 0.52 * r);
  ctx.fillStyle = '#2f6df6'; ctx.fillRect(X - 0.62 * r, Y + 0.7 * r, 1.24 * r, 0.14 * r);
  ctx.fillStyle = '#d62a2a'; ctx.fillRect(X - 0.85 * r + lw, Y - 0.8 * r + lw, 1.7 * r - 2 * lw, 1.4 * r);
  ctx.fillStyle = '#8f1515'; ctx.fillRect(X + 0.45 * r, Y - 0.8 * r + lw, 0.4 * r - lw, 1.4 * r);
  ctx.fillStyle = '#ff7b7b'; ctx.fillRect(X - 0.85 * r + lw, Y - 0.8 * r + lw, 1.3 * r, 0.22 * r);
  for (var i = 0; i < 4; i++) { ctx.fillStyle = '#ff5a5a'; ctx.fillRect(X - 0.78 * r + i * 0.42 * r, Y - 0.78 * r, 0.36 * r, 0.3 * r); ctx.fillStyle = '#8f1515'; ctx.fillRect(X - 0.78 * r + i * 0.42 * r, Y - 0.5 * r, 0.36 * r, lw); }
  ctx.restore();
}
function drawFists() {   // the thrown fist flying down its lane toward the door
  var f = S.fist; if (!f) return;
  var el = S.t - f.t0, Vf = S.cfg.fistSpeed, zAbs, alpha = 1, spin = false;
  if (f.target) {
    if (S.t < f.tHit) zAbs = f.z0 + Vf * el;
    else if (f.ok) return;
    else { var rb = S.t - f.tHit; if (rb > 0.6) return; zAbs = f.G - 0.5 - 28 * rb; alpha = 1 - rb / 0.6; spin = true; }
  } else {
    var maxEl = S.cfg.punchRange / Vf; if (el > maxEl + 0.4) return;
    zAbs = f.z0 + Vf * Math.min(el, maxEl); alpha = el > maxEl ? 1 - (el - maxEl) / 0.4 : 1;
  }
  var zr = zAbs - S.z; if (zr < 0) return;
  var sg = laneSg(f.lane), x = (f.lane - 1) * LANE_W + 0.45 * (1 - Math.min(1, el / 0.15));
  for (var i = 3; i >= 1; i--) {   // afterimages trailing back toward the runner
    var gz = Math.max(0, zr - i * 1.6), gc = P(x, 1.3, gz, sg);
    fistGlyph(gc.x, gc.y, 0.5 * gc.k, alpha * (0.22 - i * 0.04));
  }
  var c = P(x, 1.3, zr, sg);
  if (spin) { ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(Math.round(rb * 14) * 1.5708); ctx.translate(-c.x, -c.y); fistGlyph(c.x, c.y, 0.5 * c.k, alpha); ctx.restore(); }
  else fistGlyph(c.x, c.y, 0.5 * c.k, alpha);
}
