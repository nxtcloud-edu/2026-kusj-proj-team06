/* ===== 설정값 저장·복원 (메인 화면 설정 / 일시정지 메뉴가 같은 값을 쓴다) =====
   값은 state(masterVol, sfxGainVal)에 두고, 바뀔 때마다 localStorage에 저장해 새로 고침 뒤에도 유지한다. */
import { state } from './state.js';

const KEY = 'beathand.settings.v1';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function loadSettings() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (typeof o.master === 'number' && isFinite(o.master)) state.masterVol = clamp(o.master, 0, 1);
    if (typeof o.sfx === 'number' && isFinite(o.sfx)) state.sfxGainVal = clamp(o.sfx, 0, 1.5);
  } catch (_) {}
}

export function saveSettings() {
  try { localStorage.setItem(KEY, JSON.stringify({ master: state.masterVol, sfx: state.sfxGainVal })); } catch (_) {}
}
