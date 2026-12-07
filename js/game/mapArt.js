/* ===== Free Roam 맵 배경 (buildings/레퍼런스.html "월드맵 – 역ㄷ자 능선 v5"를 게임에 이식) =====
   세계 크기 2600×1700. 아래쪽 저지대를 왼쪽 → 오른쪽으로 굽이진 길이 지나고, 오른쪽 비탈(계단)을 올라
   높은 능선 위를 오른쪽 → 왼쪽으로 지나 마왕성(왼쪽 위)에 닿는다. 저지대와 능선 사이는 큰 바위 절벽이라
   저지대에 서 있으면 위로는 절벽만 보인다.
   - 정적 지형(하늘·땅 블록·나무·절벽·비탈·길·계단)은 SVG로 한 번 만들어 canvas에 래스터화한다
     (카메라 확대·이동 중에 무거운 SVG 필터를 다시 그리지 않도록). 해상도 = 세계 × RASTER
   - 구름·안개, 불씨·반딧불, 앞쪽 소나무는 움직이므로 SVG(DOM)로 위에 겹친다
   도트 에셋: buildings/map/*.png (레퍼런스에 들어 있던 그림을 파일로 꺼낸 것) */

export const WORLD_W = 2600, WORLD_H = 1700;
const RASTER = 1.5; // 정적 지형 canvas 해상도 배율 (1.5 = 3900×2550)
const SPR = ['tree', 'dead_tree', 'cloud', 'ember', 'firefly', 'flower', 'shadow', 'moon', 'pine', 'mountains', 'spk', 'gsp', 'rock'];
const DIR = 'buildings/map/';

/* ---------- 길 (레퍼런스와 같은 점, Catmull-Rom 곡선) ---------- */
const PTS = [[220, 1500], [460, 1570], [700, 1430], [980, 1330], [1220, 1500], [1460, 1420], [1740, 1290], [2000, 1450], [2250, 1360], [2450, 1200], [2290, 1030], [2460, 860], [2310, 800], [2150, 730], [1960, 650], [1780, 570], [1590, 610], [1400, 510], [1200, 550], [1000, 470], [800, 510], [600, 455], [330, 528]];
/* 칸 id → 길 위 점 번호 (시작 → 스테이지1 → 미스터리 → 스테이지2 → 미스터리 → 상점 → 스테이지3 → 미스터리 → 마왕성) */
const NODE_PT = { s: 0, a: 2, m1: 5, d: 8, m2: 12, sh: 15, c3: 17, m3: 20, z: 22 };

let PATH_D = 'M' + PTS[0];
for (let i = 0; i < PTS.length - 1; i++) {
  const p0 = PTS[i - 1] || PTS[i], p1 = PTS[i], p2 = PTS[i + 1], p3 = PTS[i + 2] || p2;
  PATH_D += 'C' + (p1[0] + (p2[0] - p0[0]) / 6) + ',' + (p1[1] + (p2[1] - p0[1]) / 6) + ' ' + (p2[0] - (p3[0] - p1[0]) / 6) + ',' + (p2[1] - (p3[1] - p1[1]) / 6) + ' ' + p2;
}
const NS = 'http://www.w3.org/2000/svg';
const tmp = document.createElementNS(NS, 'path');
tmp.setAttribute('d', PATH_D);
const L = tmp.getTotalLength();
const samp = [];
for (let l = 0; l <= L; l += 12) { const p = tmp.getPointAtLength(l); samp.push([p.x, p.y, l]); }
const nodeLen = {};
for (const id in NODE_PT) {
  const q = PTS[NODE_PT[id]];
  nodeLen[id] = samp.reduce((m, p) => { const e = Math.hypot(p[0] - q[0], p[1] - q[1]); return e < m[0] ? [e, p[2]] : m; }, [1e9, 0])[1];
}
/* 칸의 세계 좌표 */
export const nodePos = id => (NODE_PT[id] != null ? PTS[NODE_PT[id]] : [0, 0]);
/* 길 위 거리 l의 좌표 */
export const pointAt = l => { const p = tmp.getPointAtLength(Math.max(0, Math.min(L, l))); return [p.x, p.y]; };
/* 칸 id의 길 위 거리 */
export const lenOf = id => nodeLen[id] || 0;

/* ---------- 레퍼런스 지형 함수 ---------- */
const W = WORLD_W, H = WORLD_H;
function nr(x, y) { let m = 1e9, l = 0; for (const p of samp) { const e = Math.hypot(p[0] - x, p[1] - y); if (e < m) { m = e; l = p[2]; } } return [m, l / L]; }
const stops = [[0, '#6bbf4e'], [0.3, '#4e7d3a'], [0.55, '#4d4a30'], [0.75, '#2c2530'], [0.9, '#1d1424'], [1, '#0d0a14']];
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function col(t, k = 1) {
  let i = 0; while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
  const a = stops[i], b = stops[i + 1], u = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])));
  const A = hex(a[1]), B = hex(b[1]);
  return 'rgb(' + A.map((v, j) => Math.min(255, Math.round((v + (B[j] - v) * u) * k))).join(',') + ')';
}
const sm = (a, b, x) => Math.min(1, Math.max(0, (x - a) / (b - a)));
const A = x => 180 + 85 * Math.pow((x - 1300) / 1300, 2);
const ARCB = (() => { const q = []; for (let x = 2600; x >= 0; x -= 40) q.push(x + ',' + (A(x) + 40)); return q.join(' '); })();
const ARCP = (() => { const q = []; for (let x = 2600; x >= 0; x -= 40) q.push(x + ',' + A(x)); return q.join(' '); })();
const ridgeTop = x => 640 + 260 * Math.pow(sm(400, 2140, x), 1.3) + Math.sin(x / 120) * 8 * (1 - sm(1800, 2140, x));
const ridgeBase = x => (x <= 2140 ? 1285 - 335 * Math.pow(sm(700, 2140, x), 1.4) + Math.sin(x / 53) * 8 * (1 - sm(700, 2140, x)) : 950 + 400 * Math.pow(sm(2140, 2640, x), 0.9));
const edgeY = (k, x) => [1270, 1090, 900][k] + Math.sin(x / 110 + k * 2) * 14;
const E = (k, x) => (k === 2 ? ridgeTop(x) : edgeY(k, x));
const ridgeBase2 = x => (x <= 2140 ? ridgeBase(x) : ridgeTop(x) + 50 * (1 - sm(2140, 2260, x)));
const lvlAt = (x, y) => (y < ridgeTop(x) + 30 ? 3 : 0);
const isHigh = (x, y) => lvlAt(x, y) === 3;
const rgbA = q => q.match(/\d+/g).map(Number), mixa = (P, Q, u) => P.map((v, j) => v + (Q[j] - v) * u);
function gc(x, y, k) {
  const p = nr(x, y)[1], l = lvlAt(x, y); let c;
  if (l === 3) { const t = Math.pow(Math.min(1, Math.max(0, 1 - (x - 330) / 2070)), 1.5); c = t < 0.5 ? mixa(hex('#6e7448'), hex('#4e4a50'), t * 2) : mixa(hex('#4e4a50'), hex('#201628'), (t - 0.5) * 2); }
  else { c = rgbA(col(Math.min(p, 0.3))); if (x > 2140) c = mixa(c, hex('#6e7448'), sm(2140, 2330, x) * Math.pow(1 - sm(900, 1330, y), 0.8)); }
  return 'rgb(' + c.map(v => Math.min(255, Math.round(v * k))).join(',') + ')';
}
function mix(a, b, u) { const P = hex(a), Q = hex(b); return 'rgb(' + P.map((v, j) => Math.round(v + (Q[j] - v) * u)).join(',') + ')'; }
const lcg = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

/* 건물·칸 자리 (소품을 두지 않음) */
const nearNode = (x, y, r = 150) => Object.keys(NODE_PT).some(id => { const [nx, ny] = nodePos(id); return Math.abs(x - nx) < r && y > ny - r * 1.6 && y < ny + 50; });
const IMGR = 'style="image-rendering:pixelated"';
/* 나무·고목 크기 배율 (레퍼런스 크기는 캐릭터에 비해 작아서 1.8배) */
const TREE_K = 1.8;

/* ---------- 정적 지형 SVG (레퍼런스와 같은 구성, 노드·성·플레이어 그림만 뺌: 게임의 건물·캐릭터를 씀) ---------- */
function staticSvg(SP) {
  const rnd = lcg(11);
  let ter = '';
  for (let y = 0; y < H; y += 50) for (let x = 0; x < W; x += 50) ter += `<rect x="${x}" y="${y}" width="51" height="51" fill="${gc(x + 25, y + 25, 1 + (rnd() - 0.5) * 0.1)}"/>`;
  ter += `<rect width="${W}" height="${H}" fill="url(#cg2)"/><pattern id="gsp" width="64" height="64" patternUnits="userSpaceOnUse"><image href="${SP.gsp}" width="64" height="64" ${IMGR}/></pattern><rect width="${W}" height="${H}" fill="url(#gsp)"/>`;
  { let a = '', b = '', tp = ''; for (let x = 0; x <= W; x += 12) { const h = 14 + rnd() * 30; tp += `${x},${A(x)} ${x + 6},${A(x) - h} `; }
    const tl = `<polygon points="0,${A(0) + 40} ${tp}${W},${A(W)} ${ARCB}" fill="#0d0714"/>`;
    for (let x = -900; x <= W; x += 70) { a += `${x},${30 + rnd() * 70} `; b += `${x + 35},${70 + rnd() * 60} `; }
    // 별: 하늘에 작은 점
    let stars = ''; for (let n = 0; n < 160; n++) { const x = rnd() * W, y = rnd() * 260, s = rnd() < 0.12 ? 3 : 2; stars += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${s}" height="${s}" fill="#fff" opacity="${(0.25 + rnd() * 0.6).toFixed(2)}"/>`; }
    ter += `<clipPath id="skc"><polygon points="0,-50 ${W},-50 ${ARCP}"/></clipPath><g clip-path="url(#skc)"><rect width="${W}" height="285" fill="url(#sk)"/>${stars}<g><image href="${SP.moon}" x="1870" y="34" width="60" height="60" preserveAspectRatio="none" ${IMGR}/>${[...Array(8)].map((_, i) => `<image href="${SP.mountains}" x="${-900 + i * 512}" y="112" width="512" height="176" ${IMGR}/>`).join('')}<rect x="-900" y="286" width="4400" height="60" fill="#261632"/></g></g>${tl}`; }
  // 나무·꽃
  for (let n = 0; n < 420; n++) {
    const x = rnd() * W, y = 150 + n * 3.7 + rnd() * 3; const [m, p0] = nr(x, y); const hi = isHigh(x, y);
    const p = hi ? 0.3 + 0.7 * Math.pow(Math.min(1, Math.max(0, 1 - (x - 330) / 2070)), 1.5) : Math.min(p0, 0.3);
    if (m < 80 || (y > ridgeTop(x) - 10 && y < ridgeBase(x) + 70) || (x > 100 && x < 560 && y > 180 && y < 600) || nearNode(x, y)) continue;
    const s = TREE_K * 1.05 * (0.8 + rnd() * 0.4); if (y < A(x) + 70) continue;
    ter += `<image href="${SP.shadow}" x="${x - 10 * s}" y="${y + 8 * s}" width="${48 * s}" height="${16 * s}" preserveAspectRatio="none" ${IMGR}/>`;
    if (p < 0.5) ter += `<image href="${SP.tree}" x="${x - 27 * s}" y="${y - 44 * s}" width="${55 * s}" height="${65 * s}" preserveAspectRatio="none" ${IMGR}/>`;
    else ter += `<image href="${SP.dead_tree}" x="${x - 21.5 * s}" y="${y - 47 * s}" width="${43 * s}" height="${67 * s}" preserveAspectRatio="none" ${IMGR}/>`;
  }
  for (let n = 0; n < 110; n++) { const x = rnd() * W, y = 1100 + rnd() * 600; const [m, p] = nr(x, y); if (m < 50 || p > 0.3 || nearNode(x, y, 90)) continue; ter += `<image href="${SP.flower}" x="${x - 9}" y="${y - 14}" width="18" height="28" preserveAspectRatio="none" ${IMGR}/>`; }
  // 산 그늘(아치 아래 띠)
  ter += `<defs><linearGradient id="hf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c1026" stop-opacity="1"/><stop offset=".45" stop-color="#1c1026" stop-opacity=".55"/><stop offset="1" stop-color="#1c1026" stop-opacity="0"/></linearGradient></defs>${(() => { let s = ''; for (let i = 0; i < 70; i++) { const pts = []; for (let x = 0; x <= W; x += 100) pts.push(x + ',' + (A(x) + 20)); for (let x = W; x >= 0; x -= 100) pts.push(x + ',' + (A(x) + 20 + (i + 1) * 3.6)); s += `<polygon points="${pts.join(' ')}" fill="#1c1026" opacity=".036"/>`; } return s; })()}`;
  // 능선 위 바위: 게임에서는 쓰지 않음. 아래 절벽 등의 무작위 배치가 바뀌지 않도록 난수만 같은 순서로 소비한다
  for (let n = 0; n < 70; n++) {
    const x = rnd() * W, y = 230 + rnd() * 650; if (!isHigh(x, y) || nr(x, y)[0] < 80 || (x > 150 && x < 560 && y > 230 && y < 680) || nearNode(x, y)) continue;
    rnd();
  }
  // 절벽: 능선 쐐기 + 오른쪽 비탈을 한 덩어리 바위로
  { const T = [], B = []; for (let x = -20; x <= 2640; x += 20) { T.push([x, ridgeTop(x) + Math.sin(x / 17) * 4 + (rnd() - 0.5) * 10]); B.push([x, ridgeBase2(x) + Math.sin(x / 23) * 8 + (rnd() - 0.5) * 14]); }
    const N = T.length, P = T.concat(B.slice().reverse()).map(p => p.join(',')).join(' ');
    ter += `<clipPath id="wc"><polygon points="${P}"/></clipPath><polygon points="${P}" fill="#000" opacity=".5" filter="url(#bl)" transform="translate(40,60)"/><polygon points="${P}" fill="url(#wf)"/><image href="${SP.rock}" x="-40" y="560" width="2760" height="780" preserveAspectRatio="none" clip-path="url(#wc)" style="mix-blend-mode:multiply;image-rendering:pixelated"/><g clip-path="url(#wc)">`;
    for (let n = 0; n < 50; n++) { const x = rnd() * 2600, i = Math.round((x + 20) / 20), t = T[i][1], h = B[i][1] - t, hh = h * (0.35 + rnd() * 0.6), cy2 = t + hh / 2 + rnd() * h * 0.15; ter += `<ellipse cx="${x}" cy="${cy2}" rx="${4 + rnd() * 10}" ry="${hh / 2}" fill="#0b0612" opacity="${0.18 + rnd() * 0.15}" filter="url(#bl2)" transform="rotate(${(rnd() - 0.5) * 10} ${x} ${cy2})"/>`; }
    for (let n = 0; n < 170; n++) { const x = rnd() * 2580, i = Math.round((x + 20) / 20), t = T[i][1], h = B[i][1] - t; if (h < 30) continue; const y = t + h * (0.08 + rnd() * 0.85), w = 40 + rnd() * 110, d = 5 + rnd() * 7;
      ter += `<polygon points="${x},${y} ${x + w * 0.3},${y - 2} ${x + w},${y + rnd() * 3} ${x + w * 0.9},${y + d} ${x + w * 0.4},${y + d + 3} ${x + 4},${y + d - 1}" fill="#d2c4da" opacity=".24"/><polygon points="${x + 4},${y + d - 1} ${x + w * 0.4},${y + d + 3} ${x + w * 0.9},${y + d} ${x + w * 0.9},${y + d + 9} ${x + w * 0.4},${y + d + 12} ${x + 6},${y + d + 7}" fill="#0b0612" opacity=".3"/>`; }
    ter += `<polygon points="${B.map(p => p[0] + ',' + p[1]).join(' ')} ${B.slice().reverse().map(p => p[0] + ',' + (p[1] - 80)).join(' ')}" fill="#4e8a3a" opacity=".5" filter="url(#bl)"/>`;
    const pl = samp.map(p => p[0] + ',' + p[1]).join(' ');
    ter += `<polyline points="${pl}" fill="none" stroke="#0b0612" stroke-opacity=".5" stroke-width="66" stroke-linecap="round" stroke-linejoin="round" transform="translate(0,16)"/><polyline points="${pl}" fill="none" stroke="#6b5a62" stroke-width="56" stroke-linecap="round" stroke-linejoin="round" transform="translate(0,9)"/><polyline points="${pl}" fill="none" stroke="#b3a392" stroke-width="52" stroke-linecap="round" stroke-linejoin="round" transform="translate(0,2)"/></g>`;
    ter += `<polyline points="${T.filter(p => p[0] <= 2260).map(p => p[0] + ',' + (p[1] + 7)).join(' ')}" fill="none" stroke="#6a5846" stroke-width="14" stroke-linejoin="round"/><polyline points="${T.filter(p => p[0] <= 2260).map(p => p.join(',')).join(' ')}" fill="none" stroke="#a89a78" stroke-width="5" stroke-linejoin="round"/>`;
    for (let n = 0; n < 170; n++) { const i = rnd() * (N - 2) | 0, x = B[i][0] + rnd() * 20, y = B[i][1] + rnd() * 14, r = 3 + rnd() * 7; ter += `<polygon points="${x - r},${y} ${x - r * 0.4},${y - r * 0.9} ${x + r * 0.6},${y - r * 0.7} ${x + r},${y}" fill="#5b4f66"/><polygon points="${x + r * 0.2},${y - r * 0.75} ${x + r * 0.6},${y - r * 0.7} ${x + r},${y} ${x + r * 0.1},${y}" fill="#2b2233"/>`; } }
  // 오른쪽 비탈: 계단식 둔덕 + 나무
  { let gg = ''; const r2 = lcg(5);
    const tl = []; for (let n = 0; n < 16; n++) { const k = n % 2, x = 2160 + r2() * 470; const y0 = (k ? E(2, x) : E(1, x)) + 104, y1 = (k ? E(1, x) : E(0, x)) - 26; if (y1 - y0 < 14) continue; const y = y0 + r2() * (y1 - y0); if (nr(x, y)[0] < 80 || nearNode(x, y)) continue; tl.push([x, y, TREE_K * (0.95 + r2() * 0.3)]); }
    tl.sort((a, b) => a[1] - b[1]).forEach(([x, y, s]) => { gg += `<image href="${SP.shadow}" x="${x - 10 * s}" y="${y + 8 * s}" width="${48 * s}" height="${16 * s}" preserveAspectRatio="none" ${IMGR}/><image href="${SP.tree}" x="${x - 27 * s}" y="${y - 44 * s}" width="${55 * s}" height="${65 * s}" preserveAspectRatio="none" ${IMGR}/>`; });
    for (let k = 0; k < 2; k++) { const q = []; for (let x = 2150; x <= 2660; x += 20) q.push(x + ',' + E(k, x)); const s = q.join(' '); for (const [w, o] of [[44, 0.04], [30, 0.04], [16, 0.04]]) gg += `<polyline points="${s}" fill="none" stroke="#fff" stroke-opacity="${o}" stroke-width="${w}" stroke-linecap="round"/><polyline points="${s}" fill="none" stroke="#10081a" stroke-opacity="${o * 1.6}" stroke-width="${w}" stroke-linecap="round" transform="translate(0,${w * 0.9})"/>`; }
    ter += gg; }
  // 마왕성 둘레 붉은 빛
  const [cx, cy] = nodePos('z');
  ter += `<ellipse cx="${cx}" cy="${cy - 80}" rx="280" ry="200" fill="url(#cg)"/>`;
  // 길 (진행할수록 모래색 → 어두운 흙색, 모래 질감 필터)
  let sh = `<polyline points="${samp.map(p => p[0] + ',' + p[1]).join(' ')}" fill="none" stroke="#0007" stroke-width="50" stroke-linecap="round" stroke-linejoin="round" transform="translate(0,6)"/>`, sg = '';
  for (let i = 0; i < samp.length - 1; i += 4) { const seg = samp.slice(i, i + 5); const t = seg[0][2] / L; sg += `<polyline points="${seg.map(p => p[0] + ',' + p[1]).join(' ')}" fill="none" stroke="${t < 0.5 ? mix('#e8d197', '#a58c64', t * 2) : mix('#a58c64', '#5e5058', (t - 0.5) * 2)}" stroke-width="42" stroke-linecap="round" stroke-linejoin="round"/>`; }
  // 비탈 계단 (길이 둔덕 경계를 넘는 곳)
  let stp = '';
  [0, 1, 2].forEach(k => { const h = [60, 70, 70][k]; samp.forEach((p, i) => { if (p[0] < 2200 || i < 1) return; const e = E(k, p[0]); if (p[1] < e || p[1] > e + h) return; const q = samp[i - 1], dx = p[0] - q[0], dy = p[1] - q[1], m = Math.hypot(dx, dy) || 1, nx = -dy / m * 22, ny = dx / m * 22;
    stp += `<line x1="${p[0] - nx}" y1="${p[1] - ny}" x2="${p[0] + nx}" y2="${p[1] + ny}" stroke="#000" stroke-opacity=".5" stroke-width="3"/><line x1="${p[0] - nx}" y1="${p[1] - ny - 3}" x2="${p[0] + nx}" y2="${p[1] + ny - 3}" stroke="#eadfc4" stroke-opacity=".85" stroke-width="3"/>`; }); });
  const path = `<g filter="url(#sand)">${sh}<polyline points="${samp.map(p => p[0] + ',' + p[1]).join(' ')}" fill="none" stroke="#2a1a10" stroke-opacity=".6" stroke-width="51" stroke-linecap="round" stroke-linejoin="round"/>${sg}<polyline points="${samp.map(p => p[0] + ',' + p[1]).join(' ')}" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="30" stroke-linecap="round" stroke-linejoin="round" transform="translate(0,-4)"/><pattern id="spk" width="32" height="32" patternUnits="userSpaceOnUse"><image href="${SP.spk}" width="32" height="32" ${IMGR}/></pattern><polyline points="${samp.map(p => p[0] + ',' + p[1]).join(' ')}" fill="none" stroke="url(#spk)" stroke-width="42" stroke-linecap="round" stroke-linejoin="round"/></g><g>${stp}</g>`;

  const defs = `<defs><linearGradient id="hz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1a38" stop-opacity="0"/><stop offset=".35" stop-color="#3a2848" stop-opacity=".55"/><stop offset="1" stop-color="#3a2848" stop-opacity="0"/></linearGradient>
<filter id="bl2" x="-50%" y="-20%" width="200%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>
<filter id="bl" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="14"/></filter><linearGradient id="wf" x1="-20" x2="2640" y1="0" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ab969c"/><stop offset=".4" stop-color="#86747f"/><stop offset="1" stop-color="#4a3c52"/></linearGradient><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05030a"/><stop offset="1" stop-color="#2a1230"/></linearGradient><radialGradient id="cg"><stop offset="0" stop-color="#ff3a1a" stop-opacity=".55"/><stop offset="1" stop-color="#ff3a1a" stop-opacity="0"/></radialGradient>
<radialGradient id="cg2" cx="330" cy="420" r="800" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#14060c" stop-opacity=".6"/><stop offset="1" stop-color="#14060c" stop-opacity="0"/></radialGradient>
<filter id="sand" x="-3%" y="-3%" width="106%" height="106%"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="2" result="w"/><feDisplacementMap in="SourceGraphic" in2="w" scale="14" result="d"/><feTurbulence type="fractalNoise" baseFrequency=".9" result="n"/><feColorMatrix in="n" values="0 0 0 0 .35 0 0 0 0 .27 0 0 0 0 .14 0 0 0 1.2 -.45" result="sp"/><feComposite in="sp" in2="d" operator="in" result="k"/><feMerge><feMergeNode in="d"/><feMergeNode in="k"/></feMerge></filter></defs>`;
  return `<svg xmlns="${NS}" width="${W * RASTER}" height="${H * RASTER}" viewBox="0 0 ${W} ${H}">${defs}<g>${ter}</g>${path}</svg>`;
}

/* ---------- 움직이는 층: 구름·안개(절벽 중턱의 큰 구름 띠), 불씨·반딧불, 앞쪽 소나무 ---------- */
function liveSvg() {
  const rnd = lcg(23), I = n => DIR + n + '.png';
  let fog = `<rect width="${W}" height="${H}" fill="url(#mfg)"/>`;
  // 상층(능선 위) 스모그: 구름 띠와 같은 구름 그림(cloud.png)으로, 더 옅게
  for (let n = 0; n < 14; n++) {
    const x = rnd() * 2400, y = 90 + rnd() * 620, k = 2 + (rnd() * 3 | 0), w = 160 + rnd() * 260; let g = '';
    for (let i = 0; i < k; i++) {
      const sc = 2 + rnd() * 2, px = x + (rnd() - 0.5) * w, py = y + (rnd() - 0.5) * 40;
      g += `<image href="${I('cloud')}" x="${px - 35 * sc}" y="${py - 15 * sc}" width="${70 * sc}" height="${30 * sc}" opacity="${(0.08 + rnd() * 0.12).toFixed(2)}" ${IMGR}/>`;
    }
    fog += `<g class="fog" style="animation-delay:${-rnd() * 18}s">${g}</g>`;
  }
  { const cr = lcg(29);
    for (let n = 0; n < 110; n++) {
      const x = -50 + cr() * 2730, yc = 1040 + 50 * Math.sin(x / 330) + 30 * Math.sin(x / 140 + 1), y = yc + (cr() + cr() - 1) * 150, k = 2 + (cr() * 3 | 0), w = 90 + cr() * 260, h = 22 + cr() * 50; let g = '';
      for (let i = 0; i < k; i++) { const px = x + (cr() - 0.5) * w * 1.1, py = y + (cr() - 0.5) * h * 0.9; cr(); cr(); const sc = 2 + cr() * 2; g += `<image href="${I('cloud')}" x="${px - 35 * sc}" y="${py - 15 * sc}" width="${70 * sc}" height="${30 * sc}" opacity="${(0.16 + cr() * 0.2).toFixed(2)}" ${IMGR}/>`; }
      fog += `<g class="fog" style="animation-delay:${-cr() * 18}s">${g}</g>`;
    } }
  for (let n = 0; n < 16; n++) fog += `<ellipse class="fog" cx="${rnd() * 2200}" cy="${900 + rnd() * 480}" rx="${220 + rnd() * 200}" ry="${26 + rnd() * 20}" fill="#d9cbee" opacity="${0.07 + rnd() * 0.1}" style="animation-delay:${-rnd() * 18}s"/>`;
  let fx = '';
  for (let n = 0; n < 45; n++) fx += `<image class="em" href="${I('ember')}" x="${60 + rnd() * 800}" y="${100 + rnd() * 500}" width="8" height="8" ${IMGR.slice(0, -1)};animation-delay:${-rnd() * 3.5}s"/>`;
  for (let n = 0; n < 36; n++) fx += `<image class="ff" href="${I('firefly')}" x="${rnd() * 1500}" y="${1150 + rnd() * 500}" width="12" height="12" ${IMGR.slice(0, -1)};animation-delay:${-rnd() * 4}s"/>`;
  let fgs = '';
  for (let n = 0; n < 70; n++) { const x = rnd() * (W + 200) - 100, h = 40 + rnd() * 90; if (nearNode(x + h * 0.32, 1500, 110)) continue; fgs += `<image href="${I('pine')}" x="${x}" y="${1712 - h * 1.3}" width="${h * 0.65}" height="${h * 1.3}" preserveAspectRatio="none" ${IMGR}/>`; }
  const defs = `<defs><radialGradient id="mfg" cx="330" cy="400" r="900" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#201030" stop-opacity=".6"/><stop offset="1" stop-color="#201030" stop-opacity="0"/></radialGradient></defs>`;
  return {
    mid: `<svg class="mart-live" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${defs}<g>${fog}</g><g>${fx}</g></svg>`,
    fg: `<svg class="mart-fg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${fgs}</svg>`
  };
}

/* ---------- 조립 ---------- */
const toDataURL = url => fetch(url).then(r => r.blob()).then(b => new Promise(res => { const f = new FileReader(); f.onload = () => res(f.result); f.readAsDataURL(b); })).catch(() => '');
let art = null;
/* 맵 배경 요소를 만들어(처음 한 번) 돌려준다: { ground: canvas, live: div(구름·효과), fg: div(앞쪽 소나무) } */
export function mapArt() {
  if (art) return art;
  const ground = document.createElement('canvas');
  ground.className = 'mart-ground';
  ground.width = W * RASTER;
  ground.height = H * RASTER;
  ground.setAttribute('aria-hidden', 'true');
  const lv = liveSvg();
  const live = document.createElement('div');
  live.className = 'mart-livewrap';
  live.innerHTML = lv.mid;
  const fg = document.createElement('div');
  fg.className = 'mart-fgwrap';
  fg.innerHTML = lv.fg;
  art = { ground, live, fg };
  // 정적 지형: 에셋을 data URL로 넣은 SVG를 이미지로 그려 canvas에 한 번 래스터화
  Promise.all(SPR.map(n => toDataURL(DIR + n + '.png'))).then(urls => {
    const SP = {};
    SPR.forEach((n, i) => (SP[n] = urls[i]));
    const blob = new Blob([staticSvg(SP)], { type: 'image/svg+xml' });
    const u = URL.createObjectURL(blob), im = new Image();
    im.onload = () => {
      const g = ground.getContext('2d');
      g.drawImage(im, 0, 0, ground.width, ground.height);
      URL.revokeObjectURL(u);
    };
    im.onerror = e => console.warn('맵 배경 그리기 실패', e);
    im.src = u;
  });
  return art;
}
