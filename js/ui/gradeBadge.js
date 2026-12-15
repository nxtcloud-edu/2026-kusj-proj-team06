/* ===== 등급 이미지 (F · B · A · S · SS) =====
   5×7 도트 글자를 칸 단위로 찍은 도트 그림. 결과창과 추후 리더보드가 같이 쓴다.
     gradeCanvas(grade, cell)  → <canvas> (cell = 도트 한 칸의 화면 픽셀, 기본 8)
     gradeDataUrl(grade, cell) → PNG data URL (<img src>에 바로 사용, 캐시됨)
   색: F 회색 · B 파랑 · A 빨강 · S 금색 · SS 무지개 (rank.js의 GRADES.color) */
import { GRADES } from '../game/rank.js';

const GLYPH = {
  F: ['11111', '10000', '11110', '10000', '10000', '10000', '10000'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110']
};

const hsl = (h, s, l) => 'hsl(' + h + ',' + s + '%,' + l + '%)';

/* 칸 (글자 안 열 x, 행 y, 전체 열 수 w)의 색 */
function cellColor(grade, x, y, w) {
  if (grade === 'SS') return hsl(Math.round((x / (w - 1)) * 300), 95, y < 2 ? 70 : 58); // 왼쪽→오른쪽 무지개
  const base = GRADES[grade].color;
  if (grade === 'S') return ['#fff3a6', '#ffe066', '#ffc83a', '#ffc83a', '#f0a81c', '#e08e10', '#c97a08'][y]; // 금속 느낌 세로 그라데이션
  return y < 2 ? lighten(base) : base;
}
function lighten(hex) {
  const n = parseInt(hex.slice(1), 16), f = c => Math.min(255, Math.round(c + (255 - c) * 0.35));
  return 'rgb(' + f(n >> 16) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')';
}

const cache = new Map();

export function gradeCanvas(grade, cell = 8) {
  if (!GLYPH[grade[0]]) grade = 'B';
  const letters = grade.split(''), n = letters.length, gap = 1, pad = 2;
  const cols = n * 5 + (n - 1) * gap;
  const W = (cols + pad * 2) * cell, H = (7 + pad * 2) * cell;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const dots = [];
  letters.forEach((ch, li) => {
    GLYPH[ch].forEach((row, y) => [...row].forEach((v, x) => { if (v === '1') dots.push([li * (5 + gap) + x, y]); }));
  });
  const has = new Set(dots.map(([x, y]) => x + ',' + y));
  // 바깥 테두리(검정) → 그림자 → 글자 순서
  g.fillStyle = '#000';
  for (const [x, y] of dots) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    if (!has.has((x + dx) + ',' + (y + dy))) g.fillRect((x + dx + pad) * cell, (y + dy + pad) * cell, cell, cell);
  }
  g.fillStyle = 'rgba(0,0,0,.45)';
  for (const [x, y] of dots) g.fillRect((x + pad) * cell + Math.ceil(cell / 3), (y + pad) * cell + Math.ceil(cell / 3), cell, cell);
  for (const [x, y] of dots) {
    g.fillStyle = cellColor(grade, x, y, cols);
    g.fillRect((x + pad) * cell, (y + pad) * cell, cell, cell);
  }
  return cv;
}

export function gradeDataUrl(grade, cell = 8) {
  const key = grade + '|' + cell;
  let u = cache.get(key);
  if (!u) { u = gradeCanvas(grade, cell).toDataURL('image/png'); cache.set(key, u); }
  return u;
}
