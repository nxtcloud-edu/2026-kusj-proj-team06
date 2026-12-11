import { $, C, POOL, PEN, START_DECK } from '../config.js';
import { state } from '../state.js';
import { cardSprite } from '../stage/card.js';

const ORDER = [...new Set([...Object.keys(START_DECK || {}), ...POOL, 'noise', 'dis', 'bomb'])];
const CW = 200, CH = 280;

// 방해 카드('noise', 'dis', 'bomb')와 'curse'를 제외한 모든 플레이어 카드 판별
const isPlayerCard = id => !!id && id !== 'noise' && id !== 'curse' && !PEN(id);

let removeModeHandler = null;
let removeModeCancel = null;

function getDeckBox() {
  return document.querySelector('#deckov .deckbox') || $('deckbox');
}

export const isDeckOpen = () => {
  const box = $('deckov');
  return !!(box && box.classList.contains('show'));
};

function counts() {
  const m = {}, add = (id, k) => {
    if (!id || id === 'curse') return;
    const o = m[id] || (m[id] = { tot: 0, h: 0, st: 0, d: 0, g: 0 });
    o[k]++; o.tot++;
  };
  if (state.mode === 'idle' && !state.deck.length && !state.discard.length && !state.hand.some(Boolean) && !state.stash) {
    for (const id in START_DECK) for (let i = 0; i < START_DECK[id]; i++) add(id, 'd');
    return m;
  }
  state.hand.forEach(c => add(c, 'h'));
  (state.stash || []).forEach(c => add(c, 'st'));
  state.deck.forEach(c => add(c, 'd'));
  state.discard.forEach(c => add(c, 'g'));
  return m;
}

export function totalCards() {
  const m = counts();
  let n = 0;
  for (const id in m) if (isPlayerCard(id)) n += m[id].tot;
  return n;
}

export function updateDeckUI() {
  const b = $('deckcnt');
  if (b) b.textContent = totalCards();
}

export function renderDeck(animate = false) {
  updateDeckUI();
  const box = getDeckBox();
  if (!box) return;

  const isRemoveMode = typeof removeModeHandler === 'function';
  const m = counts();
  let sum = 0, use = 0;
  for (const id in m) {
    if (isPlayerCard(id)) sum += m[id].tot;
    if (id !== 'noise' && !PEN(id)) use += m[id].tot;
  }

  const allIds = [...ORDER, ...Object.keys(m).filter(id => !ORDER.includes(id))];
  const ids = allIds.filter(id => m[id] && C[id]);

  const titleHtml = isRemoveMode
    ? '<h2>카드 삭제 <small>삭제할 카드를 클릭하세요 · 총 ' + sum + '장</small></h2>'
    : '<h2>내 덱 <small>총 ' + sum + '장 · 쓸 수 있는 카드 ' + use + '장' +
      (state.mode === 'idle' && !state.deck.length && !state.discard.length ? ' (시작 덱)' : '') + '</small></h2>';
  const closeLabel = isRemoveMode ? '삭제 안 함' : '닫기';

  box.innerHTML =
    '<div class="dk-top">' + titleHtml + '<button type="button" id="deckclose">' + closeLabel + '</button></div>' +
    (ids.length
      ? '<div class="dk-grid' + (animate ? ' dk-anim' : '') + '"></div>'
      : '<div class="dk-empty">카드가 없습니다.</div>') +
    (isRemoveMode ? '<p class="dk-note">삭제하고 싶은 카드를 클릭하면 덱에서 1장이 영구 제거됩니다.</p>' : '');

  const closeBtn = $('deckclose');
  if (closeBtn) closeBtn.onclick = () => closeDeck();

  const grid = box.querySelector('.dk-grid');
  if (!grid) return;

  const k = Math.min(2, Math.max(1, window.devicePixelRatio || 1));

  ids.forEach((id, idx) => {
    const o = m[id];
    const selectable = isRemoveMode && isPlayerCard(id);

    const item = document.createElement('div');
    item.className = 'dk-item';
    if (isRemoveMode && !selectable) item.style.opacity = '0.35';

    const cardWrap = document.createElement('div');
    cardWrap.className = 'dk-card';
    if (animate) cardWrap.style.animationDelay = (idx * 35) + 'ms';
    if (selectable) {
      cardWrap.style.cursor = 'pointer';
      cardWrap.tabIndex = 0;
      cardWrap.setAttribute('role', 'button');
      cardWrap.setAttribute('aria-label', C[id].n + ' 삭제');
    }

    const spr = cardSprite(id, CW, CH, { k });
    const cv = document.createElement('canvas');
    cv.width = spr.width;
    cv.height = spr.height;
    cv.getContext('2d').drawImage(spr, 0, 0);
    cardWrap.appendChild(cv);

    if (o.tot > 1 || isRemoveMode) {
      const badge = document.createElement('span');
      badge.className = 'dk-n';
      badge.textContent = '×' + o.tot;
      cardWrap.appendChild(badge);
    }

    const p = [];
    if (o.h) p.push('패 <b>' + o.h + '</b>');
    if (o.st) p.push('보관 <b>' + o.st + '</b>');
    if (o.d) p.push('덱 <b>' + o.d + '</b>');
    if (o.g) p.push('버림 <b>' + o.g + '</b>');

    const where = document.createElement('div');
    where.className = 'dk-where';
    where.innerHTML = p.join(' · ');

    item.appendChild(cardWrap);
    item.appendChild(where);
    grid.appendChild(item);

    if (selectable) {
      const pickDel = () => {
        const handler = removeModeHandler;
        removeModeHandler = null;
        removeModeCancel = null;
        const ovEl = $('deckov');
        if (ovEl) {
          ovEl.classList.remove('closing');
          ovEl.classList.remove('show');
        }
        if (handler) handler(id);
      };
      cardWrap.onclick = pickDel;
      cardWrap.onkeydown = e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          pickDel();
        }
      };
    }
  });
}

export function openDeck() {
  removeModeHandler = null;
  removeModeCancel = null;
  const ovEl = $('deckov');
  if (ovEl) {
    ovEl.classList.remove('closing');
    ovEl.classList.add('show');
  }
  renderDeck(true);
  const x = $('deckclose');
  if (x) x.focus();
}

export function openDeckForRemove(onSelect, onCancel) {
  removeModeHandler = onSelect;
  removeModeCancel = onCancel || null;
  const ovEl = $('deckov');
  if (ovEl) {
    ovEl.classList.remove('closing');
    ovEl.classList.add('show');
  }
  renderDeck(true);
  const box = getDeckBox();
  const first = (box && box.querySelector('.dk-card[role="button"]')) || $('deckclose');
  if (first) first.focus();
}

export function closeDeck() {
  const ovEl = $('deckov');
  if (!ovEl || !ovEl.classList.contains('show')) return;
  const wasRemove = typeof removeModeHandler === 'function';
  const cancelCb = removeModeCancel;
  removeModeHandler = null;
  removeModeCancel = null;
  ovEl.classList.remove('closing');
  ovEl.classList.remove('show');
  if (wasRemove && cancelCb) cancelCb();
}

export function toggleDeck() {
  if (typeof removeModeHandler === 'function') return;
  isDeckOpen() ? closeDeck() : openDeck();
}

export function initDeckUI() {
  const btn = $('deckbtn');
  if (btn) btn.onclick = toggleDeck;
  const ovEl = $('deckov');
  if (ovEl) {
    ovEl.onclick = e => {
      if (e.target === ovEl) closeDeck();
    };
  }
  updateDeckUI();
}