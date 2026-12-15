/* Composes one frame: background, track, doors, player, effects. */
function draw() {
  var r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  var w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  ctx.setTransform(w / VW, 0, 0, h / VH, 0, 0);
  if (oxCount !== S.gates.length) { oxCount = S.gates.length; oxGates = S.gates.filter(function (g) { return g.type === 'ox' && g.i >= S.cursor - 2; }); }
  var f = sgn(visX / 2);
  camW = curve(S.z) + f * branchD(S.z) + 0.4 * visX;
  var sh = shake > 0 ? (Math.random() - 0.5) * shake * 14 : 0;
  ctx.translate(sh, 0);
  drawBackground(-pathLean() * 260);
  drawTrack();
  drawWeather();   // ground light and rain / snow, behind the doors and the runner
  var vis = S.gates.slice(Math.max(0, S.cursor - 3), S.cursor + 5).filter(function (g) { return g.G - S.z > -6 && g.G - S.z < 100; });
  var ahead = vis.filter(function (g) { return g.G - S.z > 0; }).reverse();
  var behind = vis.filter(function (g) { return g.G - S.z <= 0; });
  ahead.forEach(drawGate); behind.forEach(drawGate);
  drawPlayer(); drawFists();
  vis.forEach(drawPlanks);
  drawSlowFx(); drawForkHint(); drawAreaBanner();
  var fa = Math.max(0, 1 - (S.t - flash.t) / 0.45);
  if (fa > 0) { ctx.fillStyle = flash.c; ctx.globalAlpha = 0.28 * fa; ctx.fillRect(-20, 0, VW + 40, VH); ctx.globalAlpha = 1; }
}
