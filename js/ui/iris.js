/* ===== 아이리스 전환 (화면이 동그랗게 닫히고 열리는 연출) =====
   #iris = 크기가 바뀌는 투명한 원 + 바깥을 덮는 아주 큰 검은 그림자(box-shadow). 원이 0이면 화면 전체가 검다.
   irisClose(x, y): 화면 좌표 (x, y)를 중심으로 원이 줄어들며 닫힘 (아이리스 아웃)
   irisOpen(x, y): (x, y)를 중심으로 원이 커지며 열림 (아이리스 인) */
let el = null;
function ensure() {
  if (!el) {
    el = document.createElement('div');
    el.id = 'iris';
    el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el);
  }
  return el;
}
const diag = () => Math.hypot(window.innerWidth, window.innerHeight);
function setR(x, y, r) {
  el.style.left = x + 'px';
  el.style.top = y + 'px';
  el.style.width = el.style.height = Math.max(0, 2 * r).toFixed(1) + 'px';
}
/* ms 동안 f(u)를 매 프레임 부름 (u 0 → 1) */
export function tween(ms, f) {
  return new Promise(res => {
    const t0 = performance.now();
    const st = now => {
      const u = Math.min(1, (now - t0) / ms);
      f(u);
      if (u < 1) requestAnimationFrame(st);
      else res();
    };
    requestAnimationFrame(st);
  });
}
export const wait = ms => new Promise(r => setTimeout(r, ms));

export async function irisClose(x, y, ms = 550) {
  ensure();
  el.classList.add('show');
  const R = diag();
  await tween(ms, u => setR(x, y, R * (1 - u * u))); // 처음엔 천천히, 끝에서 빠르게 닫힘
  setR(x, y, 0);
}

export async function irisOpen(x = window.innerWidth / 2, y = window.innerHeight / 2, ms = 650) {
  ensure();
  el.classList.add('show');
  setR(x, y, 0);
  const R = diag();
  await tween(ms, u => setR(x, y, R * (1 - (1 - u) * (1 - u)))); // 처음엔 빠르게, 끝에서 천천히 열림
  el.classList.remove('show');
}
