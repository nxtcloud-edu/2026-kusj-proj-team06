import { $, C, POOL, ITEMS } from '../config.js';
import { shuffle, state } from '../state.js';
import { cardSprite } from '../stage/card.js';
import { getKey, keyName } from '../keys.js';
import { goldOf, priceOf, spendGold } from '../game/gold.js';

/* ===== 상점 화면 (indicator/ 시안: shop_preview.png · layout.json) =====
   배경 = indicator/shop_bg.png (시안 그대로, 상인이 움직일 때 비치던 가장자리만 지운 사본). 그 위에
   왼쪽 돗자리(layout.json mats) = 판매 아이템 3×2, 오른쪽 = 상인 대기 모션(character/merchant_idle_sheet.png, 4칸 170ms),
   오른쪽 아래 빨간 화살표 = [진행하기](indicator/proceed_button_sheet.png 3칸 = 기본/선택·hover/눌림, 맵으로 나감).
   왼쪽 위 = 보유 골드 (game/gold.js, 스테이지 클리어 등급에 따라 받음).
   판매 목록: 첫 칸 '간주 점프'(ITEMS.jump, 무료, 들를 때마다 1개) + 보상 카드 풀(POOL)의 서로 다른 카드 한 장씩(효과가 모두 다름).
   카드는 게임 카드와 같은 도트 그림(stage/card.js, 그림 안에 이름·효과), 아래에 가격(config.js의 CARD_PRICE).
   카드 구매: 골드를 차감하고 버림더미에 넣는다 (보상 카드와 같은 방식 → 다음 전투 시작 때 덱에 섞임, 런 동안 유지). 칸마다 한 번, 골드가 모자라면 살 수 없다.
   조작: ← → ↑ ↓ 로 아이템·진행하기 버튼 선택, Space / Enter로 실행 (마우스로 눌러도 됨) */
const COLS = 3;
let items = [], sel = 0, onDone = null, toastTimer = 0, sold = {};
const count = () => items.length; // 판매 아이템 수 (sel === count() 이면 진행하기)

export const isShopOpen = () => $('shop').classList.contains('show');

/* 보유 골드 표시와, 살 수 없는(골드 부족) 카드 표시를 갱신 */
function refreshGold() {
  const g = $('shgold');
  if (g) g.textContent = '💰 보유 골드 ' + goldOf().toLocaleString('ko-KR') + 'G';
  $('shgrid').querySelectorAll('.sh-card').forEach(el => {
    const p = priceOf(el.dataset.c);
    el.classList.toggle('poor', !sold[+el.dataset.i] && p != null && goldOf() < p);
  });
}

/* 상점 열기. done() = [진행하기]를 눌렀을 때 (맵으로 돌아가며 그 칸을 클리어 처리) */
export function openShop(done) {
  onDone = done;
  // 판매 목록: 첫 칸 = 아이템 '간주 점프', 그 뒤 = 보상 카드 풀의 서로 다른 카드 (순서는 무작위)
  const cards = shuffle([...new Set(POOL)]).filter(id => C[id] && priceOf(id) != null).slice(0, COLS * 2 - 1);
  items = ['item:jump', ...cards];
  sold = {};
  $('shgrid').innerHTML = items.map((id, i) => {
    if (id.startsWith('item:')) {
      const it = ITEMS[id.slice(5)];
      return '<button type="button" class="sh-item sh-thing" data-i="' + i + '" aria-label="' + it.n + ' · ' + it.t + '" title="' + it.x.replace('Space', keyName(getKey('jump'))) + '">' +
        '<span class="sh-tile"><span class="sh-ico">' + it.i + '</span><b>' + it.n + '</b><em>' + it.t + '</em></span><span class="sh-price">무료</span></button>';
    }
    const d = C[id], p = priceOf(id);
    return '<button type="button" class="sh-item sh-card" data-i="' + i + '" data-c="' + id + '" aria-label="' + d.n + ' · ' + d.t + ' · ' + p + '골드" title="' + d.n + ' · ' + d.t + (d.x ? '\n' + d.x : '') + '">' +
      '<span class="sh-art"></span><span class="sh-price">' + p + 'G</span></button>';
  }).join('');
  // 카드 그림 (덱 창·보상 화면과 같은 도트 카드: 이름·효과가 그림 안에 있음)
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
  $('shgo').onclick = () => { select(count()); activate(); };
  $('shgo').onmouseenter = () => select(count());
  $('shtoast').textContent = '';
  refreshGold();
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

/* sel: 0 ~ count()-1 = 아이템, count() = 진행하기 */
function select(i) {
  sel = Math.max(0, Math.min(count(), i));
  $('shgrid').querySelectorAll('.sh-item').forEach(el => el.classList.toggle('sel', +el.dataset.i === sel));
  $('shgo').classList.toggle('sel', sel === count());
}

function toast(text) {
  const t = $('shtoast');
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
}

function markSold(i, label) {
  const el = $('shgrid').querySelector('[data-i="' + i + '"]');
  if (el) { el.classList.add('sold'); el.classList.remove('poor'); el.querySelector('.sh-price').textContent = label; }
}

function activate() {
  if (sel === count()) return closeShop();
  const id = items[sel];
  if (!id) return;
  if (id.startsWith('item:')) {
    // 아이템 구매: 상점에 들를 때마다 1개 (무료)
    const k = id.slice(5), it = ITEMS[k];
    if (sold[sel]) return toast('이미 구매했습니다 (보유 ' + ((state.items || {})[k] || 0) + '개)');
    sold[sel] = true;
    state.items = state.items || {};
    state.items[k] = (state.items[k] || 0) + 1;
    markSold(sel, '구매 완료');
    return toast(it.i + ' ' + it.n + ' 구매! (보유 ' + state.items[k] + '개) — 전투 중 ' + keyName(getKey('jump')) + ' 키로 사용');
  }
  // 카드 구매: 골드 차감 → 버림더미에 추가 (다음 전투에서 덱에 섞임)
  const d = C[id], p = priceOf(id);
  if (sold[sel]) return toast('이미 구매한 카드입니다');
  if (p == null) return toast(d.n + ' — 판매하지 않는 카드입니다');
  if (!spendGold(p)) return toast('💰 골드가 부족합니다 (' + d.n + ' ' + p + 'G · 보유 ' + goldOf() + 'G)');
  sold[sel] = true;
  state.discard.push(id);
  markSold(sel, '구매 완료');
  refreshGold();
  toast('🃏 ' + d.n + ' 구매! 덱에 추가 (-' + p + 'G · 남은 골드 ' + goldOf() + 'G)');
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
  const N = count();
  if (sel === N) {
    // 진행하기에서: ← 또는 ↑ 로 아이템 쪽(마지막 칸)으로 돌아감
    if (k === 'ArrowLeft' || k === 'ArrowUp') select(N - 1);
    return true;
  }
  const r = Math.floor(sel / COLS), c = sel % COLS, rows = Math.ceil(N / COLS);
  if (k === 'ArrowLeft') select(c > 0 ? sel - 1 : sel);
  else if (k === 'ArrowRight') select(c < COLS - 1 && sel + 1 < N ? sel + 1 : N); // 맨 오른쪽(또는 마지막 칸)에서 → = 진행하기
  else if (k === 'ArrowUp') select(r > 0 ? sel - COLS : sel);
  else if (k === 'ArrowDown') select(r < rows - 1 && sel + COLS < N ? sel + COLS : N); // 아래 칸이 없으면 ↓ = 진행하기
  return true;
}
