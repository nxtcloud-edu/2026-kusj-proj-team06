/* ===== 스테이지별 전투 방 꾸미기 (tools/의 스테이지 스케치를 게임에 적용) =====
   STAGE_DEFS[k].theme 에 따라 #room 안에 도트 캔버스를 깔고(정적 배경 + 움직이는 효과), 방에 th-<테마> 클래스를 붙인다.
   - jazz  : stage_sketch_jazzbar.html     (재즈바: 붉은 발랑스, 전구 기둥, 간판, 체커 바닥, 의자 실루엣)
   - rap   : stage_sketch_rapbattle.html   (랩배틀: 청록 벽돌, 형광등, 박자에 맞춰 뛰는 관중)
   - rock  : stage_sketch_rock.html        (락 페스티벌: 트러스, LED 스크린, 장비, 박자 조명·불기둥)
   - demon : stage_sketch_demon_king_pixelui (1).html (마왕성 락 콘서트: 지옥 하늘, 붉은 조명, 불 파티클)
   방 크기가 바뀌면 배경을 다시 그리고, 매 프레임 roomFrame(지금 초, 박 수)으로 움직이는 효과를 그린다.
   테마가 없으면 예전 SVG 방(단색)을 그대로 쓴다 */
import { makeTheme as jazz } from './theme_jazz.js';
import { makeTheme as rap } from './theme_rap.js';
import { makeTheme as rock } from './theme_rock.js';
import { makeTheme as demon } from './theme_demon.js';

const THEMES = {
  jazz: { make: jazz, layers: ['bg'] },
  rap: { make: rap, layers: ['bg', 'crowd'] },
  rock: { make: rock, layers: ['bg', 'fx'] },
  demon: { make: demon, layers: ['bg', 'fx', 'em', 'emf'] }
};
let cur = null, ro = null, raf = 0;

export function setRoomTheme(key) {
  const room = document.getElementById('room');
  if (!room) return;
  if (cur && cur.key === key) return;
  if (cur) {
    cur.canvases.forEach(c => c.remove());
    room.classList.remove('th-' + cur.key, 'themed');
    cur = null;
  }
  const T = THEMES[key];
  if (!T) return;
  const el = { room }, canvases = [];
  const anchor = room.querySelector('.rm-svg');
  T.layers.forEach(id => {
    const c = document.createElement('canvas');
    c.className = 'rm-cv rm-' + id;
    c.setAttribute('aria-hidden', 'true');
    room.insertBefore(c, anchor ? anchor.nextSibling : room.firstChild);
    el[id] = c;
    canvases.push(c);
  });
  // 겹치는 순서: bg → fx(빛) → crowd → em(불씨, UI 뒤) → emf(앞 불씨). insertBefore로 역순이 되지 않게 다시 정렬
  canvases.forEach(c => room.insertBefore(c, room.querySelector('#phase')));
  room.classList.add('th-' + key, 'themed');
  cur = { key, canvases, api: T.make({ room, el }) };
  rebuild();
  if (!ro) {
    ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(rebuild);
    });
    ro.observe(room);
  }
}

function rebuild() {
  if (!cur) return;
  try { cur.api.build(); } catch (e) { console.warn('방 배경 그리기 실패:', cur.key, e); }
}

/* 매 프레임 (main.js loop): now = 지금(초), fr = 박 수(전투 박 시계, 소수) */
export function roomFrame(now, fr) {
  if (!cur || !cur.api.frame) return;
  const map = document.getElementById('map'), title = document.getElementById('title');
  if ((map && map.classList.contains('show')) || (title && !title.classList.contains('hide'))) return; // 맵·타이틀이 덮고 있으면 쉰다
  const room = cur.canvases[0] && cur.canvases[0].parentNode;
  if (!room || !room.offsetParent) return; // 전투 화면이 가려져 있으면(맵·타이틀) 쉰다
  try { cur.api.frame(now, fr, performance.now()); } catch (e) { console.warn('방 효과 오류:', cur.key, e); cur.api.frame = null; }
}
