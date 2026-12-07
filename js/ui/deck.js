import { $, C, PEN, START_DECK } from '../config.js';
import { state } from '../state.js';

/* 내 덱 보기: 화면 오른쪽 위 버튼 + 전용 창 (#deckov).
   보상·패배·미구현 창(#ov)과 따로 떠서 그 내용을 덮어쓰지 않는다. 전투는 멈추지 않는다. */

const ORDER = ['dagger', 'slash', 'stab', 'focus', 'noise', 'dis', 'bomb'];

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

export const isDeckOpen = () => $('deckov').classList.contains('show');

export function openDeck() {
  renderDeck();
  $('deckov').classList.add('show');
}

export function closeDeck() {
  $('deckov').classList.remove('show');
}

export function toggleDeck() {
  if (isDeckOpen()) closeDeck();
  else openDeck();
}

function row(id, n, cells, cls) {
  const d = C[id];
  return '<tr class="' + cls + '"><td><b>' + d.n + '</b><br><small>' + d.t + '</small></td>' +
    '<td class="num tot">' + n + '</td>' + cells.map(v => '<td class="num">' + (v || '·') + '</td>').join('') + '</tr>';
}

export function renderDeck() {
  const box = $('deckov').firstElementChild;
  const total = totalCards();
  let h;
  if (!total) {
    // 런 시작 전: 시작 덱 구성을 보여 준다
    const ids = ORDER.filter(id => START_DECK[id]);
    const sum = ids.reduce((a, id) => a + START_DECK[id], 0);
    h = '<h2>내 덱 <small class="mut">· 시작 덱 ' + sum + '장</small></h2>' +
      '<p class="mut">아직 전투를 시작하지 않았어요. 스테이지에 들어가면 이 덱으로 시작합니다.</p>' +
      '<table class="dk"><thead><tr><th>카드</th><th class="num">장수</th></tr></thead><tbody>' +
      ids.map(id => '<tr><td><b>' + C[id].n + '</b><br><small>' + C[id].t + '</small></td><td class="num tot">' + START_DECK[id] + '</td></tr>').join('') +
      '</tbody></table>';
  } else {
    const p = piles();
    const all = [...p.hand, ...p.stash, ...p.deck, ...p.discard];
    const ids = ORDER.filter(id => count(all, id) > 0);
    const usableN = all.filter(c => c !== 'noise' && !PEN(c)).length;
    h = '<h2>내 덱 <small class="mut">· 총 ' + total + '장 (쓸 수 있는 카드 ' + usableN + '장)</small></h2>' +
      '<table class="dk"><thead><tr><th>카드</th><th class="num">전체</th><th class="num">패</th>' +
      (p.stash.length ? '<th class="num">보관</th>' : '') + '<th class="num">덱</th><th class="num">버림</th></tr></thead><tbody>' +
      ids.map(id => {
        const cells = [count(p.hand, id)];
        if (p.stash.length) cells.push(count(p.stash, id));
        cells.push(count(p.deck, id), count(p.discard, id));
        return row(id, count(all, id), cells, (id === 'noise' || PEN(id)) ? 'pen' : '');
      }).join('') +
      '</tbody><tfoot><tr><td>합계</td><td class="num tot">' + total + '</td><td class="num">' + p.hand.length + '</td>' +
      (p.stash.length ? '<td class="num">' + p.stash.length + '</td>' : '') +
      '<td class="num">' + p.deck.length + '</td><td class="num">' + p.discard.length + '</td></tr></tfoot></table>' +
      '<p class="mut">패 = 지금 손에 든 카드' + (p.stash.length ? ', 보관 = 적 차례 동안 보관 중인 패' : '') +
      ', 덱 = 아직 뽑지 않은 카드(순서는 비공개), 버림 = 사용한 카드. 헛박·방해 카드는 주황색입니다.</p>';
  }
  box.innerHTML = h + '<div style="text-align:right;margin-top:10px"><button type="button" id="deckclose">닫기 (Esc)</button></div>';
  $('deckclose').onclick = closeDeck;
}

/* render()마다 호출: 버튼의 장수 표시와 열린 창 내용을 갱신 */
export function updateDeckUI() {
  const n = totalCards();
  const el = $('deckcnt');
  if (el) el.textContent = n ? n + '장' : '';
  if (isDeckOpen()) renderDeck();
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
