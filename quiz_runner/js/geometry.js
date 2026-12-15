/* Track shape (winding road, O/X forks), 3D-to-screen projection and text helpers. */
/* ---------- track geometry: gentle winding + O/X forks ---------- */
function smooth(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
function curve(z) { return 2.2 * Math.sin(z * 0.035) + 1.2 * Math.sin(z * 0.09 + 1); }
var oxGates = [], oxCount = -1;
// How far the two branches have spread apart at absolute distance z (0 away from a fork).
function branchD(z) {
  for (var i = 0; i < oxGates.length; i++) {
    var g = oxGates[i], zf = g.G - FORK;
    if (z > zf && z < g.G + 17) return DMAX * (z <= g.G ? smooth((z - zf) / (FORK - 2)) : 1 - smooth((z - g.G) / 16));
  }
  return 0;
}
// 0..1: how fully the divider island has grown at z (only on the approach to an O/X door).
function islandT(z) {
  for (var i = 0; i < oxGates.length; i++) {
    var g = oxGates[i], zf = g.G - FORK;
    if (z > zf && z <= g.G) return smooth((z - zf) / 10);
  }
  return 0;
}
function sgn(f) { return Math.max(-1, Math.min(1, f)); }

/* ---------- projection ---------- */
// x is a track-relative lateral position; sg (-1..1) says how much of the fork spread applies to it.
function P(x, y, zr, sg) {
  var za = S.z + zr, xw = x + curve(za) + (sg ? sg * branchD(za) : 0), k = FOC / (zr + CAMD);
  return { x: CX + (xw - camW) * k, y: HY + (CAMH - y) * k, k: k };
}
function quad(pts, fill) {
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
  for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}
function flatRect(xl, xr, z0, z1, fill, sl, sr) {
  if (sr === undefined) sr = sl;
  quad([P(xl, 0, z0, sl), P(xr, 0, z0, sr), P(xr, 0, z1, sr), P(xl, 0, z1, sl)], fill);
}
function wallRect(xl, xr, y0, y1, zr, fill, sl, sr) {
  if (sr === undefined) sr = sl;
  var a = P(xl, y1, zr, sl), b = P(xr, y0, zr, sr);
  ctx.fillStyle = fill; ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
  return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y };
}
function fitText(txt, maxW, maxPx, minPx) {
  var px = maxPx; ctx.font = '900 ' + px + 'px ' + FONT;
  while (px > minPx && ctx.measureText(txt).width > maxW) { px -= 1; ctx.font = '900 ' + px + 'px ' + FONT; }
  return px;
}
function outlined(txt, x, y, px, fill, stroke) {
  ctx.font = '900 ' + px + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'miter'; ctx.lineWidth = Math.max(2, px * 0.14); ctx.strokeStyle = stroke || '#000'; ctx.strokeText(txt, x, y);
  ctx.fillStyle = fill; ctx.fillText(txt, x, y);
}
function hitY(action) { return action === 'slide' ? 0.45 : action === 'punch' ? 1.5 : 1.2; }
function laneSg(l) { return l - 1; }
