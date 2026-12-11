import { $ } from '../config.js';

/* 개발자 도구 사이드 패널 (index.html의 #devpanel)
   전투 화면 오른쪽에 숨겨 두고, 탭 버튼(🛠) 또는 ` 키로 열고 닫는다. 닫혀 있으면 화면은 플레이어용만 남는다.
   열림 상태는 브라우저에 기억한다 (localStorage). 닫혀 있는 동안 패널 안의 입력은 포커스되지 않는다 (inert) */
const KEY = 'beathand.devpanel';

export function initDevPanel() {
  const p = $('devpanel'), b = $('devbtn');
  if (!p || !b) return;
  const inner = p.querySelector('.devin');
  const set = open => {
    p.classList.toggle('open', open);
    b.setAttribute('aria-expanded', String(open));
    if (inner) inner.inert = !open;
    try { localStorage.setItem(KEY, open ? '1' : '0'); } catch (_) {}
  };
  let open = false;
  try { open = localStorage.getItem(KEY) === '1'; } catch (_) {}
  set(open);
  b.onclick = e => {
    e.currentTarget.blur();
    set(!p.classList.contains('open'));
  };
  addEventListener('keydown', e => {
    if (e.code !== 'Backquote' || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    if (document.body.classList.contains('play-mode')) return; // 플레이 모드(쉼터·사나이 클럽)에서는 개발자 도구 없음
    const t = e.target, tn = t && t.tagName;
    if (tn === 'TEXTAREA' || (tn === 'INPUT' && (t.type === 'number' || t.type === 'text'))) return;
    // 타이틀·맵 화면에서는 쓰지 않는다 (전투 화면 전용)
    const title = $('title');
    if (title && !title.classList.contains('hide')) return;
    if ($('map') && $('map').classList.contains('show')) return;
    e.preventDefault();
    set(!p.classList.contains('open'));
  });
}
