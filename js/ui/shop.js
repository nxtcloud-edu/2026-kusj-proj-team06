import { $, C, POOL, ITEMS } from '../config.js';
import { shuffle, state } from '../state.js';
import { cardSprite } from '../stage/card.js';
import { getKey, keyName } from '../keys.js';

/* ===== 상점 화면 (indicator/ 시안: shop_preview.png · layout.json) =====
   배경 = indicator/shop_bg.png (시안 그대로, 상인이 움직일 때 비치던 가장자리만 지운 사본). 그 위에
   왼쪽 돗자리(layout.json mats) = 판매 아이템 3×2, 오른쪽 = 상인 대기 모션(character/merchant_idle_sheet.png, 4칸 170ms),
   오른쪽 아래 빨간 화살표 = [진행하기](indicator/proceed_button_sheet.png 3칸 = 기본/선택·hover/눌림, 맵으로 나감).
   카드 아이템은 게임 카드와 같은 도트 그림(stage/card.js), 아래에 가격표.
   첫 칸 '간주 점프'(ITEMS.jump)는 구매할 수 있다 (재화가 없어 지금은 무료, 들를 때마다 1개). 카드 구매는 미구현: 고르면 "구매는 아직 준비 중"이라고만 알린다.
   조작: ← → ↑ ↓ 로 아이템·진행하기 버튼 선택, Space / Enter로 실행 (마우스로 눌러도 됨) */
const ITEM_COUNT = 6;   // 판매 아이템 수 (3 × 2)
const COLS = 3;
let items = [], sel = 0, onDone = null, toastTimer = 0, sold = {};

export const isShopOpen = () => $('shop').classList.contains('show');

/* 상점 열기. done() = [진행하기]를 눌렀을 때 (맵으로 돌아가며 그 칸을 클리어 처리) */
export function openShop(done) {
  onDone = done;
  // 판매 목록: 첫 칸 = 아이템 '간주 점프'(구매 가능), 나머지 5칸 = 보상 카드 풀(POOL)을 섞어 채움 (카드 구매는 미구현)
  const cards = [];
  while (cards.length < ITEM_COUNT - 1) cards.push(...shuffle([...POOL]));
  items = ['item:jump', ...cards.slice(0, ITEM_COUNT - 1)];
  sold = {};
  $('shgrid').innerHTML = items.map((id, i) => {
    if (id.startsWith('item:')) {
      const it = ITEMS[id.slice(5)];
      return '<button type="button" class="sh-item sh-thing" data-i="' + i + '" aria-label="' + it.n + ' · ' + it.t + '" title="' + it.x.replace('Space', keyName(getKey('jump'))) + '">' +
        '<span class="sh-tile"><span class="sh-ico">' + it.i + '</span><b>' + it.n + '</b><em>' + it.t + '</em></span><span class="sh-price">무료</span></button>';
    }
    const d = C[id];
    return '<button type="button" class="sh-item sh-card" data-i="' + i + '" data-c="' + id + '" aria-label="' + d.n + ' · ' + d.t + ' (구매 미구현)" title="' + d.n + ' · ' + d.t + '">' +
      '<span class="sh-art"></span><span class="sh-price">가격 미정</span></button>';
  }).join('');
  // 카드 그림 (덱 창·보상 화면과 같은 도트 카드)
  const k = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
  $('shgrid').querySelectorAll('.sh-card').forEach(el => {
    const spr = cardSprite(el.dataset.c, 220, 308, { k }), cv = document.createElement('canvas');
    cv.width = spr.width;
    cv.height = spr.height;
    cv.getContext('2d').drawImage(spr, 0, 0);
    el.querySelector('.sh-art').appendChild(cv);
  });
  $('shgrid').querySelectorAll('.sh-item').forEach(el => {
    const i = +el.dataset.i;
    el.onclick = () => { select(i); activate(); };
    el.onmouseenter = () => select(i);
  });
  $('shgo').onclick = () => { select(ITEM_COUNT); activate(); };
  $('shgo').onmouseenter = () => select(ITEM_COUNT);
  $('shtoast').textContent = '';
  $('shop').classList.add('show');
  select(0);
}

function closeShop() {
  $('shop').classList.remove('show');
  clearTimeout(toastTimer);
  const f = onDone;
  onDone = null;
  if (f) f();
}

/* sel: 0~5 = 아이템, 6 = 진행하기 */
function select(i) {
  sel = Math.max(0, Math.min(ITEM_COUNT, i));
  $('shgrid').querySelectorAll('.sh-item').forEach(el => el.classList.toggle('sel', +el.dataset.i === sel));
  $('shgo').classList.toggle('sel', sel === ITEM_COUNT);
}

function toast(text) {
  const t = $('shtoast');
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
}

function activate() {
  if (sel === ITEM_COUNT) return closeShop();
  const id = items[sel];
  if (id.startsWith('item:')) {
    // 아이템 구매: 상점에 들를 때마다 1개 (재화가 아직 없어 지금은 무료)
    const k = id.slice(5), it = ITEMS[k];
    if (sold[sel]) return toast('이미 구매했습니다 (보유 ' + ((state.items || {})[k] || 0) + '개)');
    sold[sel] = true;
    state.items = state.items || {};
    state.items[k] = (state.items[k] || 0) + 1;
    const el = $('shgrid').querySelector('[data-i="' + sel + '"]');
    if (el) { el.classList.add('sold'); el.querySelector('.sh-price').textContent = '구매 완료'; }
    return toast(it.i + ' ' + it.n + ' 구매! (보유 ' + state.items[k] + '개) — 전투 중 ' + keyName(getKey('jump')) + ' 키로 사용');
  }
  const t = $('shtoast');
  t.textContent = '🚧 ' + C[id].n + ' — 구매는 아직 준비 중입니다';
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 1600);
}

/* 상점이 열려 있을 때의 키 입력. 처리했으면 true */
export function shopKey(e) {
  if (!isShopOpen()) return false;
  const k = e.key;
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Enter'].includes(k)) return true; // 다른 키는 무시 (맵으로 새지 않게)
  e.preventDefault();
  if (e.repeat && (k === ' ' || k === 'Enter')) return true;
  if (k === ' ' || k === 'Enter') {
    activate();
    return true;
  }
  if (sel === ITEM_COUNT) {
    // 진행하기에서: ← 또는 ↑ 로 아이템 쪽(오른쪽 위 칸)으로 돌아감
    if (k === 'ArrowLeft' || k === 'ArrowUp') select(ITEM_COUNT - 1);
    return true;
  }
  const r = Math.floor(sel / COLS), c = sel % COLS, rows = Math.ceil(ITEM_COUNT / COLS);
  if (k === 'ArrowLeft') select(c > 0 ? sel - 1 : sel);
  else if (k === 'ArrowRight') select(c < COLS - 1 ? sel + 1 : ITEM_COUNT); // 맨 오른쪽에서 → = 진행하기
  else if (k === 'ArrowUp') select(r > 0 ? sel - COLS : sel);
  else if (k === 'ArrowDown') select(r < rows - 1 ? sel + COLS : ITEM_COUNT); // 맨 아래에서 ↓ = 진행하기
  return true;
}
