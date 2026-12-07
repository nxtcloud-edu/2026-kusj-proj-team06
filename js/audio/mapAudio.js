import { MAP_BGM, NODE_AMBIENCE } from '../config.js';
import { state } from '../state.js';

/* ===== 칸 앰비언스 (캐릭터가 건물 칸에 서 있을 때, 건물 안 음악이 작고 먹먹하게 새어 나오는 연출) ===== */
const ambBufs = {};          // 파일 → 디코딩된 버퍼 (Promise)
let amb = null;              // { id, nodes:[src], gain }
let ambWant = null;          // 지금 들려야 하는 칸 id
let duck = 1;                // 맵 BGM 배율

function ambLoad(url) {
  if (!ambBufs[url]) {
    ambBufs[url] = fetch(url, { cache: 'no-cache' })
      .then(r => (r.ok ? r.arrayBuffer() : null))
      .then(ab => (ab ? state.ctx.decodeAudioData(ab) : null))
      .catch(() => null);
  }
  return ambBufs[url];
}

function setDuck(v, sec) {
  duck = v;
  if (gain && state.ctx) {
    const t = state.ctx.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(Math.max(0.0001, MAP_BGM.volume * duck), t + sec);
  }
}

/* 캐릭터가 선 칸(id)에 맞춰 앰비언스를 켜고 끈다 (앰비언스가 없는 칸이면 끔) */
export async function setNodeAmbience(id) {
  const cfg = id && NODE_AMBIENCE[id];
  ambWant = cfg ? id : null;
  if (amb && amb.id !== ambWant) stopNodeAmbience();
  if (!cfg || amb || !state.ctx) return;
  const bufs = (await Promise.all(cfg.files.map(ambLoad))).filter(Boolean);
  if (ambWant !== id || amb || !bufs.length) return; // 불러오는 사이 다른 칸으로 갔거나 파일 없음
  const c = state.ctx, t = c.currentTime + 0.03;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(cfg.volume, t + cfg.fadeIn);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = cfg.lowpass || 1200;
  lp.Q.value = 0.5;
  lp.connect(g).connect(state.MG || c.destination);
  const nodes = bufs.map(b => {
    const s = c.createBufferSource();
    s.buffer = b;
    s.loop = true;
    const sg = c.createGain();
    sg.gain.value = 1; // 배틀과 같게 레이어(스템)를 그대로 합쳐 풀 믹스로 재생
    s.connect(sg).connect(lp);
    s.start(t);
    return s;
  });
  amb = { id, nodes, gain: g, cfg };
  setDuck(cfg.duckMap == null ? 0.25 : cfg.duckMap, cfg.fadeIn);
}

export function stopNodeAmbience() {
  ambWant = null;
  if (amb && state.ctx) {
    const c = state.ctx, t = c.currentTime, f = Math.max(0.02, amb.cfg.fadeOut);
    try {
      amb.gain.gain.cancelScheduledValues(t);
      amb.gain.gain.setValueAtTime(amb.gain.gain.value, t);
      amb.gain.gain.linearRampToValueAtTime(0.0001, t + f);
      amb.nodes.forEach(s => s.stop(t + f + 0.02));
    } catch (_) {}
  }
  amb = null;
  setDuck(1, 0.6);
}

/* Free roam(맵) BGM: start 위치부터 재생한 뒤 loopStart ~ loopEnd 구간을 무한 반복한다.
   AudioBufferSourceNode의 loop를 써서 반복 이음매에 빈틈이 없다. 처음 맵에 들어갈 때 한 번 불러와 디코딩한다 */

let buf = null, loadP = null, src = null, gain = null, want = false;

function load() {
  if (!loadP) {
    loadP = fetch(MAP_BGM.file, { cache: 'no-cache' })
      .then(r => (r.ok ? r.arrayBuffer() : null))
      .then(ab => (ab ? state.ctx.decodeAudioData(ab) : null))
      .then(b => (buf = b))
      .catch(e => {
        console.info('맵 BGM 없음 또는 재생 불가:', MAP_BGM.file, e && e.message);
        return null;
      });
  }
  return loadP;
}

/* 반복 구간 계산: loopEnd 0 = 파일 끝. 구간이 이상하면 파일 전체 */
export function mapLoopRange(b = buf) {
  if (!b) return null;
  const D = b.duration;
  let ls = Math.max(0, +MAP_BGM.loopStart || 0);
  let le = +MAP_BGM.loopEnd > 0 ? Math.min(D, +MAP_BGM.loopEnd) : D;
  if (le - ls < 0.05) { ls = 0; le = D; }
  let st = Math.max(0, +MAP_BGM.start || 0);
  if (st >= le) st = ls;
  return { start: st, loopStart: ls, loopEnd: le };
}

export async function startMapBgm() {
  want = true;
  const c = state.ctx;
  if (!c) return;
  if (c.state === 'suspended') c.resume();
  await load();
  if (!buf || !want || src) return;
  const R = mapLoopRange();
  const s = c.createBufferSource();
  s.buffer = buf;
  s.loop = true;
  s.loopStart = R.loopStart;
  s.loopEnd = R.loopEnd;
  const g = c.createGain();
  const t = c.currentTime + 0.02;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(Math.max(0.0001, MAP_BGM.volume * duck), t + Math.max(0.02, MAP_BGM.fadeIn));
  s.connect(g).connect(state.MG || c.destination);
  s.start(t, R.start);
  src = s;
  gain = g;
}

export function stopMapBgm() {
  want = false;
  if (!src || !state.ctx) return;
  const c = state.ctx, t = c.currentTime, f = Math.max(0.02, MAP_BGM.fadeOut);
  try {
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(0.0001, t + f);
    src.stop(t + f + 0.02);
  } catch (_) {}
  src = null;
  gain = null;
}
