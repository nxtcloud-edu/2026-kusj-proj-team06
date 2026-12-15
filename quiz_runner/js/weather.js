/* Time of day and weather on the way home: the house waits at the end of the road while the sky changes.
   Doors 1-3 clear morning -> 4-7 rainy afternoon -> 8-15 sunset -> 16+ snowy night.
   Changes cross-fade over a few seconds. Rain and snow are drawn behind the doors and the runner so they never
   cover an answer, and they move with the game clock (Brain Accel slows them down too). */
var TIMES = [
  { name: '맑은 아침', sky: ['#3f9bef', '#58aef3', '#72bff7', '#8fd0fa', '#b0e0fc', '#d3f0ff'], cloud: ['#ffffff', '#d5e4f2'], clouds: 3,
    tint: [0, 0, 0, 0], rain: 0, snow: 0 },
  { name: '비 오는 오후', sky: ['#5d7590', '#6c849e', '#7d93ab', '#8fa3b8', '#a3b4c6', '#b8c6d4'], cloud: ['#9aa6b4', '#7d8a99'], clouds: 7,
    tint: [60, 75, 100, 0.16], rain: 1, snow: 0 },
  { name: '노을', sky: ['#3a2f73', '#5d3c86', '#93488d', '#d0607a', '#f08a62', '#f9b872'], cloud: ['#ffc2b8', '#d98a95'], clouds: 3,
    tint: [255, 120, 60, 0.12], rain: 0, snow: 0 },
  { name: '눈 오는 밤', sky: ['#060b24', '#0b1534', '#122046', '#1a2b57', '#233766', '#2e4473'], cloud: ['#3a4a6e', '#2c3a5a'], clouds: 2,
    tint: [10, 20, 60, 0.38], rain: 0, snow: 1 }
];
function timeOfGate(i) { return i < 3 ? 0 : i < 7 ? 1 : i < 15 ? 2 : 3; }

var tmNow = 0, tmFrom = 0, tmT = -9, bannerT = -9;
function timeMix() {   // 0..1 progress of the current cross-fade
  var want = timeOfGate(S.cursor);
  if (want !== tmNow) {
    if (want < tmNow) { tmFrom = want; tmT = -9; }               // a new game: straight back to the morning
    else { tmFrom = tmNow; tmT = rt; bannerT = rt + 1.2; }       // banner waits until the "정답" toast is gone
    tmNow = want;
  }
  return Math.min(1, (rt - tmT) / 3);
}
function lerpTint(a, b, f) {
  var c = [0, 1, 2].map(function (k) { return Math.round(a[k] + (b[k] - a[k]) * f); }), al = a[3] + (b[3] - a[3]) * f;
  return 'rgba(' + c.join(',') + ',' + al.toFixed(3) + ')';
}

/* ---------- sky and horizon ---------- */
function drawBackground(sh) {
  var f = timeMix();
  if (f < 1) { drawBackdrop(tmFrom, sh); ctx.globalAlpha = f; }
  drawBackdrop(tmNow, sh);
  ctx.globalAlpha = 1;
}
function drawBackdrop(a, sh) {
  var T = TIMES[a], i, t = S.t, bh = (HY + 4) / T.sky.length, base = ctx.globalAlpha;
  for (i = 0; i < T.sky.length; i++) R(-40, i * bh, VW + 80, bh + 1, T.sky[i]);
  var sx = Math.round(820 + sh * 0.2);
  if (a === 0) { R(sx - 34, 22, 68, 68, '#fff3a8'); R(sx - 24, 32, 48, 48, '#ffe14a'); R(sx - 24, 32, 48, 8, '#fff08a'); }
  else if (a === 1) { R(sx - 24, 30, 48, 48, '#c9d2dc'); }                                          // pale sun behind the rain clouds
  else if (a === 2) { R(sx - 50, HY - 70, 100, 70, '#ffd08a'); R(sx - 38, HY - 58, 76, 58, '#ff9a4a'); }

  var speeds = [5, 3, 4, 6, 2, 7, 3.5];
  for (i = 0; i < T.clouds; i++) cloudC(((120 + i * 157 + t * speeds[i]) % 1100) - 80 + sh * 0.3, 30 + (i * 23) % 56, 0.8 + (i % 3) * 0.12, T.cloud);
  for (var x = -40; x <= VW + 40; x += 20) {   // far hills from 20px columns
    var hh = 10 + Math.round((10 * Math.sin(x * 0.011 + 1) + 6 * Math.sin(x * 0.03)) / 8) * 8 / 2 + 12;
    R(x, HY - hh, 20, hh + 2, '#6fba52'); R(x, HY - hh, 20, 6, '#86cf66');
  }
  var hx = Math.round(450 + sh * 0.6);
  farTrees(sh);
  homeSkyline(hx, sh);
  if (T.tint[3] > 0) { ctx.fillStyle = lerpTint(T.tint, T.tint, 0); ctx.fillRect(-40, 0, VW + 80, HY + 4); }   // dim the whole horizon
  if (a === 3) {   // drawn after the tint so they stay bright: lit windows, the moon and stars
    homeLights(hx);   // warm windows, drawn on top of the night tint
    for (i = 0; i < 22; i++) {
      var stx = Math.round(hash(i, 3) * VW); if (stx > hx - 110 && stx < hx + 140) continue;   // keep clear of the house and its smoke
      R(stx, Math.round(4 + hash(i, 7) * 36), 3, 3, 'rgba(255,255,255,' + ((0.55 + 0.3 * Math.sin(rt * 1.2 + i)) * base).toFixed(3) + ')');
    }
    R(sx - 28, 24, 56, 56, '#f4f1dc'); R(sx - 14, 34, 12, 12, '#d8d4bc'); R(sx + 6, 54, 10, 10, '#d8d4bc');
  }
}
function cloudC(x, y, s, c) {
  var u = 8 * s;
  R(x - 4 * u, y, 8 * u, 1.5 * u, c[0]); R(x - 2.5 * u, y - 1.5 * u, 4 * u, 1.5 * u, c[0]);
  R(x + 0.5 * u, y - 2.5 * u, 2 * u, 1.5 * u, c[0]); R(x - 4 * u, y + 1.5 * u, 8 * u, 0.7 * u, c[1]);
}
// Home at the end of the road: it starts small on the horizon and grows as the run goes on (you are getting closer).
function homeScale() { return 0.72 + 0.33 * Math.min(1, Math.max(0, S.z / (S.cfg.firstGate + 16 * S.cfg.spacing))); }
function homeSkyline(hx, sh) {
  var k = homeScale(), i;
  function Q(x, y, w, h, c) { R(hx + x * k, HY + y * k, w * k, h * k, c); }   // y is measured up from the horizon (negative)
  var win = '#7fd0ff', winHi = '#cdeeff';
  // smoke from the chimney: a few square puffs rising slowly
  for (i = 0; i < 4; i++) {
    var ph = (rt * 0.22 + i / 4) % 1, sz = 7 + ph * 9;
    Q(44 + ph * 16 + Math.sin(rt + i) * 3, -104 - ph * 46, sz, sz, 'rgba(235,235,240,' + (0.75 * (1 - ph)).toFixed(3) + ')');
  }
  Q(40, -98, 16, 30, '#9a4a3a'); Q(37, -102, 22, 5, '#7a3a2e');                                    // chimney
  [[-96, -58, 192], [-82, -66, 164], [-66, -74, 132], [-48, -82, 96], [-28, -90, 56]].forEach(function (st, n) {   // stepped roof
    Q(st[0], st[1], st[2], 8, n % 2 ? '#b5523b' : '#c4603f');
  });
  Q(-96, -52, 192, 2, '#7a3a2e');
  Q(-10, -84, 20, 14, '#5a4630'); Q(-7, -81, 14, 9, win);                                          // attic window
  Q(-84, -50, 168, 50, '#f0dcb4');                                                                 // walls
  for (i = 0; i < 4; i++) Q(-84, -42 + i * 10, 168, 2, '#dcc396');
  [[-70], [-40], [22], [52]].forEach(function (wx) { Q(wx[0], -40, 20, 18, '#5a4630'); Q(wx[0] + 2, -38, 16, 14, win); Q(wx[0] + 2, -38, 6, 5, winHi); });
  Q(-11, -34, 22, 34, '#5a3a1c'); Q(-9, -32, 18, 32, '#8a5a2b'); Q(4, -18, 3, 3, '#ffd86b');   // front door
  Q(-20, -3, 40, 3, '#9a9aa3');                                                                    // doorstep
  for (i = -5; i <= 5; i++) if (i < -1 || i > 1) Q(i * 18 - 3, -12, 5, 12, '#f4f4f4');           // little white fence
  Q(-96, -8, 76, 3, '#f4f4f4'); Q(20, -8, 76, 3, '#f4f4f4');
  Q(110, -14, 10, 14, '#6b4a2a'); Q(98, -38, 34, 26, '#4fa63a'); Q(106, -50, 18, 12, '#5fba49');   // yard tree
}
function homeLights(hx) {
  var k = homeScale();
  function Q(x, y, w, h, c) { R(hx + x * k, HY + y * k, w * k, h * k, c); }
  [-70, -40, 22, 52].forEach(function (wx) { Q(wx + 2, -38, 16, 14, '#ffd86b'); Q(wx + 2, -38, 6, 5, '#fff3c0'); });
  Q(-7, -81, 14, 9, '#ffd86b');
}
function farTrees(sh) {
  for (var i = 0; i < 9; i++) {
    var tx = Math.round((i < 4 ? 40 + i * 70 : 700 + (i - 4) * 55) + sh * 0.5);
    blockTree(tx, HY, 1.1, i % 2 ? '#3f8f2e' : '#4fa63a', i % 2 ? '#4fa63a' : '#5fba49');
  }
}

/* ---------- ground light and weather (drawn after the track, before doors and the runner) ---------- */
function drawWeather() {
  var f = timeMix(), A = TIMES[tmFrom], B = TIMES[tmNow];
  var tint = lerpTint(f < 1 ? A.tint : B.tint, B.tint, f < 1 ? f : 1);
  ctx.fillStyle = tint; ctx.fillRect(-40, HY, VW + 80, VH - HY);
  var rain = (f < 1 ? A.rain * (1 - f) : 0) + B.rain * f, snow = (f < 1 ? A.snow * (1 - f) : 0) + B.snow * f, i, t = S.t;
  if (rain > 0.02) {   // light rain: thin pale streaks, evenly spread
    ctx.fillStyle = 'rgba(205,222,255,' + (0.32 * rain).toFixed(3) + ')';
    for (i = 0; i < 70; i++) {
      var rx = (hash(i, 11) * (VW + 120) + t * 70) % (VW + 120) - 60, ry = (hash(i, 12) * VH + t * (520 + 120 * hash(i, 13))) % VH;
      ctx.fillRect(Math.round(rx), Math.round(ry), 2, 14);
    }
  }
  if (snow > 0.02) {   // snow: small square flakes drifting down and sideways
    ctx.fillStyle = 'rgba(255,255,255,' + (0.8 * snow).toFixed(3) + ')';
    for (i = 0; i < 80; i++) {
      var s = 3 + (hash(i, 21) * 3 | 0), sy = (hash(i, 22) * VH + t * (28 + 30 * hash(i, 23))) % VH;
      var sx = (hash(i, 24) * (VW + 80) + Math.sin(t * 0.8 + i) * 18) % (VW + 80) - 40;
      ctx.fillRect(Math.round(sx), Math.round(sy), s, s);
    }
  }
}
function drawAreaBanner() {   // the new time / weather name, shown for a moment
  var a = rt - bannerT; if (a < 0 || a > 2.2 || S.phase !== 'running') return;
  ctx.globalAlpha = Math.min(1, a / 0.3, (2.2 - a) / 0.4);
  outlined(TIMES[tmNow].name, CX, 205, 38, '#fff7c2', '#3a2a10');
  ctx.globalAlpha = 1;
}
