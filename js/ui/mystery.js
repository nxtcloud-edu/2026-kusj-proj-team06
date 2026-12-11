import { $, C, POOL, START_DECK, usable } from '../config.js';
import { state, shuffle } from '../state.js';
import { ov, jd, render } from './render.js';
import { openDeckForRemove } from './deck.js';
import { showReward } from './reward.js';
import { openShop } from './shop.js';

let activeDone = null;
let rouletteTimer = 0;

/* 런 시작 전(첫 스테이지 전)이면 START_DECK을 실제 런 덱 배열로 초기화 */
function ensureDeckInitialized() {
  const total = state.deck.length + state.discard.length + state.hand.filter(Boolean).length + (state.stash || []).filter(Boolean).length;
  if (total > 0) return;
  for (const k in START_DECK) {
    for (let j = 0; j < START_DECK[k]; j++) state.discard.push(k);
  }
}

/* 보유 중인 플레이어 카드 목록 */
function getOwnedPlayerCards() {
  ensureDeckInitialized();
  const all = [
    ...state.deck,
    ...state.discard,
    ...state.hand.filter(Boolean),
    ...(state.stash || []).filter(Boolean)
  ];
  return all.filter(usable);
}

/* 덱/버림더미/손패에서 특정 카드 1장 영구 제거 */
function removeCardFromRun(id) {
  let idx = state.deck.indexOf(id);
  if (idx >= 0) { state.deck.splice(idx, 1); return true; }
  idx = state.discard.indexOf(id);
  if (idx >= 0) { state.discard.splice(idx, 1); return true; }
  idx = state.hand.indexOf(id);
  if (idx >= 0) { state.hand[idx] = null; return true; }
  if (state.stash) {
    idx = state.stash.indexOf(id);
    if (idx >= 0) { state.stash[idx] = null; return true; }
  }
  return false;
}

/* 런 덱에 카드 1장 추가 */
function addCardToRun(id) {
  ensureDeckInitialized();
  state.discard.push(id);
}

function markSeen(id) {
  state.seenMysteries = state.seenMysteries || [];
  if (!state.seenMysteries.includes(id)) state.seenMysteries.push(id);
}

function finishMystery() {
  clearTimeout(rouletteTimer);
  ov();
  render();
  const f = activeDone;
  activeDone = null;
  if (f) f();
}

/* ===== 1. 무작위 카드 슬롯에 사용 불가 저주 카드 고정 ===== */
function applyCurseSlot() {
  state.cursedSlots = state.cursedSlots || [];
  const candidates = [];
  for (let i = 0; i < 10; i++) {
    if (!state.cursedSlots.includes(i)) candidates.push(i);
  }
  if (!candidates.length) {
    return '<p>이미 모든 카드 슬롯이 저주에 걸려 더 이상 저주가 걸리지 않았습니다.</p>' +
      '<button type="button" id="mys-ok">확인</button>';
  }
  const slot = candidates[(Math.random() * candidates.length) | 0];
  state.cursedSlots.push(slot);
  state.cursedSlots.sort((a, b) => a - b);
  const keyLabel = slot === 9 ? '0' : String(slot + 1);
  return '<p>💀 불길한 기운이 손패를 휘감습니다!<br><b>[' + keyLabel + '번 카드 슬롯]</b>에 사용 불가 <b>저주 카드</b>가 영구 고정되었습니다.</p>' +
    '<button type="button" id="mys-ok">확인</button>';
}

function openCurseEvent() {
  markSeen('curse');
  const html = applyCurseSlot();
  ov('<h2>❓ 미스터리 · 저주</h2>' + html);
  const ok = $('mys-ok');
  if (ok) { ok.onclick = finishMystery; ok.focus(); }
}

/* ===== 2. 덱에서 원하는 카드 삭제 (내 덱 창과 동일한 UI 사용) ===== */
function openRemoveCardEvent() {
  markSeen('remove');
  const owned = getOwnedPlayerCards();
  if (owned.length <= 5) {
    ov('<h2>❓ 미스터리 · 카드 정제</h2>' +
      '<p>덱이 너무 얇아(5장 이하) 더 이상 카드를 삭제할 수 없습니다.</p>' +
      '<button type="button" id="mys-ok">지나가기</button>');
    const ok = $('mys-ok');
    if (ok) { ok.onclick = finishMystery; ok.focus(); }
    return;
  }

  ov();
  openDeckForRemove(
    id => {
      removeCardFromRun(id);
      ov('<h2>❓ 미스터리 · 카드 삭제 완료</h2>' +
        '<p><b>' + C[id].n + '</b> 카드 1장을 덱에서 영구 삭제했습니다.</p>' +
        '<button type="button" id="mys-ok">확인</button>');
      const ok = $('mys-ok');
      if (ok) { ok.onclick = finishMystery; ok.focus(); }
    },
    () => {
      finishMystery();
    }
  );
}

/* ===== 3. 룰렛 돌리기 (저주카드 / 카드 보상 / 카드 삭제) ===== */
const ROULETTE_ITEMS = [
  { id: 'curse', icon: '💀', label: '저주 카드 고정', color: '#9b2c2c' },
  { id: 'reward', icon: '🃏', label: '카드 보상 (3택 1)', color: '#2b6cb0' },
  { id: 'remove', icon: '🔥', label: '덱 카드 삭제', color: '#2f855a' }
];

function openRouletteEvent() {
  markSeen('roulette');
  ov('<h2>❓ 미스터리 · 운명의 룰렛</h2>' +
    '<p>룰렛을 돌려 결과를 확인하세요!</p>' +
    '<div id="mys-rl-box" style="display:flex;gap:12px;justify-content:center;margin:18px 0">' +
    ROULETTE_ITEMS.map((it, i) =>
      '<div class="mys-rl-slot" data-i="' + i + '" style="width:130px;padding:16px 10px;border-radius:10px;border:2px solid rgba(255,255,255,0.2);background:rgba(0,0,0,0.4);text-align:center;transition:transform 0.08s">' +
      '<div style="font-size:28px;margin-bottom:6px">' + it.icon + '</div>' +
      '<div style="font-size:13px;font-weight:700">' + it.label + '</div></div>'
    ).join('') +
    '</div>' +
    '<button type="button" id="mys-spin">룰렛 돌리기</button>');

  const spinBtn = $('mys-spin');
  const slots = [...document.querySelectorAll('.mys-rl-slot')];

  const highlightSlot = idx => {
    slots.forEach((el, i) => {
      const on = i === idx;
      el.style.borderColor = on ? '#ffd166' : 'rgba(255,255,255,0.2)';
      el.style.background = on ? ROULETTE_ITEMS[i].color : 'rgba(0,0,0,0.4)';
      el.style.transform = on ? 'scale(1.06)' : 'scale(1)';
    });
  };

  spinBtn.onclick = () => {
    spinBtn.disabled = true;
    spinBtn.textContent = '회전 중...';

    // 이미 나온 curse/remove 결과는 룰렛 당첨 후보에서도 제외
    const seen = state.seenMysteries || [];
    const validTargets = ROULETTE_ITEMS
      .map((it, idx) => ({ it, idx }))
      .filter(({ it }) => it.id === 'reward' || !seen.includes(it.id));
    const pickedObj = validTargets[(Math.random() * validTargets.length) | 0];
    const target = pickedObj.idx;

    const totalSteps = 15 + target;
    let step = 0;

    const tick = () => {
      const cur = step % ROULETTE_ITEMS.length;
      highlightSlot(cur);
      if (step >= totalSteps) {
        rouletteTimer = setTimeout(() => {
          const picked = ROULETTE_ITEMS[target].id;
          if (picked === 'curse') {
            openCurseEvent();
          } else if (picked === 'remove') {
            openRemoveCardEvent();
          } else {
            ov();
            const r = shuffle(POOL).slice(0, 3);
            showReward(r, cardId => {
              addCardToRun(cardId);
              jd('🃏 ' + C[cardId].n + ' 획득!', 'p');
              finishMystery();
            });
          }
        }, 650);
        return;
      }
      step++;
      const delay = 55 + Math.pow(step / totalSteps, 2) * 210;
      rouletteTimer = setTimeout(tick, delay);
    };
    tick();
  };
  spinBtn.focus();
}

/* ===== 4. 상인 ===== */
function openMerchantEvent() {
  markSeen('merchant');
  openShop(() => {
    const f = activeDone;
    activeDone = null;
    if (f) f();
  });
}

const MYSTERY_EVENTS = [
  { id: 'curse', weight: 25, run: openCurseEvent },
  { id: 'remove', weight: 25, run: openRemoveCardEvent },
  { id: 'roulette', weight: 30, run: openRouletteEvent },
  { id: 'merchant', weight: 20, run: openMerchantEvent }
];

/* ===== 미스터리 방 진입 (한 번 나온 이벤트는 다음 미스터리 방에서 제외) ===== */
export function openMystery(done) {
  if (activeDone) return; // 중복 진입 방지
  activeDone = done;
  state.seenMysteries = state.seenMysteries || [];

  let pool = MYSTERY_EVENTS.filter(ev => !state.seenMysteries.includes(ev.id));
  if (!pool.length) {
    state.seenMysteries = [];
    pool = MYSTERY_EVENTS;
  }

  const totalWeight = pool.reduce((acc, ev) => acc + ev.weight, 0);
  let r = Math.random() * totalWeight;
  let chosen = pool[pool.length - 1];
  for (const ev of pool) {
    if ((r -= ev.weight) < 0) {
      chosen = ev;
      break;
    }
  }

  markSeen(chosen.id);
  chosen.run();
}

export function resetMysteries() {
  state.seenMysteries = [];
  state.cursedSlots = [];
  activeDone = null;
  clearTimeout(rouletteTimer);
}

export function mysteryKey(e) {
  if ($('deckov') && $('deckov').classList.contains('show')) return true;
  if (!$('ov').classList.contains('show')) return false;
  if ($('mys-spin') || $('mys-ok')) {
    if (e.key === 'Escape') {
      e.preventDefault();
      if ($('mys-ok')) $('mys-ok').click();
    }
    return true;
  }
  return false;
}