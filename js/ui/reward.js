/* ===== 라운드 종료 뒤 보상 카드 선택 화면 =====
   투명도 있는 검은 배경 위에 제목 "카드를 고르세요"와 무작위 카드 3장(게임 카드와 같은 도트 그림, stage/card.js)만 보여 준다.
   카드를 클릭하거나 숫자키 1~3을 누르면 그 카드를 고른다 (battle.js의 win → pick). 열려 있는 동안 다른 키 입력은 막는다 */
import { C } from '../config.js';
import { cardSprite } from '../stage/card.js';

const CW = 220, CH = 308; // 카드 그림 크기 (5:7). 실제 표시 크기는 CSS가 맞춘다
let el = null, ids = [], onPick = null;

export const rewardOpen = () => !!(el && el.classList.contains('show'));

function ensure() {
  if (el) return;
  el = document.createElement('div');
  el.id = 'reward';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', '카드를 고르세요');
  el.innerHTML = '<h2 class="rw-title">카드를 고르세요</h2><div class="rw-cards"></div>';
  document.body.appendChild(el);
}

function cardButton(id, i) {
  const k = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
  const spr = cardSprite(id, CW, CH, { k });
  const cv = document.createElement('canvas');
  cv.width = spr.width;
  cv.height = spr.height;
  cv.getContext('2d').drawImage(spr, 0, 0);
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'rw-card';
  b.style.animationDelay = (i * 90) + 'ms';
  b.setAttribute('aria-label', (i + 1) + '번: ' + C[id].n + ' · ' + C[id].t);
  b.title = C[id].n + ' · ' + C[id].t + (C[id].x ? '\n' + C[id].x : '');
  b.appendChild(cv);
  const key = document.createElement('span');
  key.className = 'rw-key';
  key.textContent = i + 1;
  b.appendChild(key);
  b.onclick = () => choose(id);
  return b;
}

export function showReward(list, pickFn) {
  ensure();
  ids = list.slice();
  onPick = pickFn;
  const box = el.querySelector('.rw-cards');
  box.innerHTML = '';
  ids.forEach((id, i) => box.appendChild(cardButton(id, i)));
  el.classList.add('show');
}

export function hideReward() {
  if (el) el.classList.remove('show');
  ids = [];
  onPick = null;
}

function choose(id) {
  const f = onPick;
  hideReward();
  if (f) f(id);
}

/* 키 입력 (main.js keydown). 열려 있으면 1~3으로 고르고, 다른 키는 막는다 */
export function rewardKey(e) {
  if (!rewardOpen()) return false;
  e.preventDefault();
  const n = parseInt(e.key, 10);
  if (!e.repeat && n >= 1 && n <= ids.length) choose(ids[n - 1]);
  return true;
}
