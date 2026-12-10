import { $, C, PEN, START_DECK } from '../config.js';
import { state } from '../state.js';
import { cardSprite } from '../stage/card.js';

/* 내 덱 보기: 화면 오른쪽 위 버튼 + 전용 창 (#deckov).
   검은 반투명 배경 위에 플레이어 카드(공격·스킬)만 5열로 정렬해 보여 준다. 헛박·방해 카드는 카드 목록에서 뺀다.
   같은 카드는 한 장만 그리고 오른쪽 위에 장수(×N)를 붙인다. 전투 중에는 카드 아래에 패·덱·버림 장수를 적는다.
   보상·패배·미구현 창(#ov)과 따로 떠서 그 내용을 덮어쓰지 않는다. 전투는 멈추지 않는다. */

const ORDER = ['dagger', 'slash', 'stab', 'focus', 'noise', 'dis', 'bomb'];
const isPlayerCard = id => !!C[id] && !(C[id].a || []).includes('적');
const CW = 220, CH = 308; // 카드 그림 크기 (5:7). 실제 표시 크기는 CSS가 맞춘다

function piles() {
  return {
    hand: state.hand.filter(Boolean),
    stash: (state.stash || []).filter(Boolean),
    deck: state.deck.filter(Boolean),
    discard: state.discard.filter(Boolean)
  };
}

const count = (arr, id) => arr.reduce((a, c) => a + (c === id ? 1 : 0), 0);

function totalCards() {
  const p = piles();
  return p.hand.length + p.stash.length + p.deck.length + p.discard.length;
}

export const isDeckOpen = () => { const c = $('deckov').classList; return c.contains('show') && !c.contains('closing'); };

let closeTimer = 0;

/* 열 때 화면 위에서 아래로 내려오고, 닫을 때 위로 올라간다 (css의 dkdrop / dkrise) */
export function openDeck() {
  clearTimeout(closeTimer);
  const el = $('deckov');
  el.classList.remove('show', 'closing');
  renderDeck(true);
  void el.offsetWidth; // 애니메이션을 처음부터 다시 시작
  el.classList.add('show');
}

export function closeDeck() {
  const el = $('deckov');
  if (!isDeckOpen()) return;
  el.classList.add('closing');
  closeTimer = setTimeout(() => el.classList.remove('show', 'closing'), 240);
}

export function toggleDeck() {
  if (isDeckOpen()) closeDeck();
  else openDeck();
}

/* 카드 한 장: 게임 카드와 같은 도트 디자인(stage/card.js)을 그대로 쓴다 */
function cardEl(id, n, where, delay) {
  const k = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
  const spr = cardSprite(id, CW, CH, { k });
  const cv = document.createElement('canvas');
  cv.width = spr.width; cv.height = spr.height;
  cv.getContext('2d').drawImage(spr, 0, 0);
  const item = document.createElement('div');
  item.className = 'dk-item';
  const card = document.createElement('div');
  card.className = 'dk-card';
  card.style.animationDelay = delay + 'ms';
  card.appendChild(cv);
  if (n > 1) {
    const b = document.createElement('div');
    b.className = 'dk-n';
    b.textContent = '×' + n;
    card.appendChild(b);
  }
  item.appendChild(card);
  if (where) {
    const w = document.createElement('div');
    w.className = 'dk-where';
    w.innerHTML = where;
    item.appendChild(w);
  }
  return item;
}

export function renderDeck(anim) {
  const box = $('deckov').firstElementChild;
  const total = totalCards();
  const p = piles();
  const battle = total > 0;
  // 런 시작 전에는 시작 덱 구성, 전투 중에는 실제 덱 상태
  const all = battle ? [...p.hand, ...p.stash, ...p.deck, ...p.discard] : ORDER.flatMap(id => Array(START_DECK[id] || 0).fill(id));
  const ids = ORDER.filter(id => isPlayerCard(id) && count(all, id) > 0);

  box.innerHTML = '<div class="dk-top"><h2>내 덱</h2>' +
    '<button type="button" id="deckclose">닫기 (Esc)</button></div>' +
    '<div class="dk-grid' + (anim ? ' dk-anim' : '') + '" id="dkgrid"></div>';
  $('deckclose').onclick = closeDeck;

  const grid = $('dkgrid');
  ids.forEach((id, i) => grid.appendChild(cardEl(id, count(all, id), '', i * 40)));
}

/* render()마다 호출: 버튼의 장수 표시와 열린 창 내용을 갱신 */
export function updateDeckUI() {
  const n = totalCards();
  const el = $('deckcnt');
  if (el) el.textContent = n ? n + '장' : '';
  if (isDeckOpen()) renderDeck(false);
}

export function initDeckUI() {
  $('deckbtn').onclick = e => {
    e.currentTarget.blur(); // Space·숫자키가 버튼을 다시 누르지 않게
    toggleDeck();
  };
  $('deckov').onclick = e => {
    if (e.target === $('deckov')) closeDeck(); // 바깥 클릭으로 닫기
  };
}
