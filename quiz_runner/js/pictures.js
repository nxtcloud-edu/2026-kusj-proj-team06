/* Pictures that can stand in for answer text on a door ('img:<name>' options). Each is drawn once
   into a small offscreen canvas and scaled up without smoothing, so it reads as pixel art. */
var PICTURES = {};
function flagPicture(swapColors, mirror) {
  var W = 72, H = 48, c = document.createElement('canvas'); c.width = W; c.height = H;
  var g = c.getContext('2d'), cx = W / 2, cy = H / 2, R = H / 4;
  var red = swapColors ? '#0047a0' : '#cd2e3a', blue = swapColors ? '#cd2e3a' : '#0047a0';
  if (mirror) { g.translate(W, 0); g.scale(-1, 1); }
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
  // taeguk: split along the top-left to bottom-right diagonal, red on top with its round head on the left
  var dl = Math.hypot(W, H), dx = W / dl, dy = H / dl, ang = Math.atan2(dy, dx);
  g.fillStyle = blue; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
  g.fillStyle = red; g.beginPath(); g.arc(cx, cy, R, ang + Math.PI, ang + 2 * Math.PI); g.fill();
  g.fillStyle = red; g.beginPath(); g.arc(cx - dx * R / 2, cy - dy * R / 2, R / 2, 0, 7); g.fill();
  g.fillStyle = blue; g.beginPath(); g.arc(cx + dx * R / 2, cy + dy * R / 2, R / 2, 0, 7); g.fill();
  // trigrams (1 = solid bar, 0 = broken bar), listed from the bar nearest the taeguk outward
  var tri = [[-1, -1, [1, 1, 1]], [1, -1, [0, 1, 0]], [-1, 1, [1, 0, 1]], [1, 1, [0, 0, 0]]];   // 건 감 리 곤
  var bl = R, bt = R / 6, gap = R / 12;
  g.fillStyle = '#000000';
  tri.forEach(function (t) {
    var vx = t[0] * W, vy = t[1] * H, vl = Math.hypot(vx, vy); vx /= vl; vy /= vl;
    g.save(); g.translate(cx + vx * R * 1.6, cy + vy * R * 1.6); g.rotate(Math.atan2(vy, vx));
    t[2].forEach(function (solid, k) {
      var off = (k - 1) * (bt + gap);
      if (solid) g.fillRect(off - bt / 2, -bl / 2, bt, bl);
      else { g.fillRect(off - bt / 2, -bl / 2, bt, bl * 0.45); g.fillRect(off - bt / 2, bl * 0.05, bt, bl * 0.45); }
    });
    g.restore();
  });
  return c;
}
function picture(name) {
  if (!PICTURES[name]) {
    if (name === 'img:flag') PICTURES[name] = flagPicture(false, false);
    else if (name === 'img:flag-color') PICTURES[name] = flagPicture(true, false);
    else if (name === 'img:flag-mirror') PICTURES[name] = flagPicture(false, true);
  }
  return PICTURES[name];
}
function optLabel(o) { return IMAGE_LABELS[o] || o; }   // text for an option (pictures get their name)
