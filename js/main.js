import { $, PRE, PL, S, CUR, setStage, stageIndexOfNode, ITEMS, STAGE_DEFS } from './config.js';
import { state, getActiveChart, intro, newRoundStems, isEnemyBeat } from './state.js';
import { updLat, hT, vT, buildMix, sched } from './audio/engine.js';
import { tickStemLoop } from './audio/stem.js';
import { getChartLoopPos, noteStepStart, chartOccurrences, doubleStateOf, isDoubleBeat } from './game/timing.js';
import { fireSlot, onBeat, onHalfBeat, newGame, purgeDis, pick, win } from './game/battle.js';
import { unimpl, showMap, mapKey, toMap } from './game/map.js';
import { jd, pop, ov, setMus, rsHtml, render, buildTrack, drawChartWindow, drawMeter } from './ui/render.js';
import { buildStemUI, clearRoundChart, previewFinale, loadPresetAudio, savePanel, restorePanel } from './ui/stemPanel.js';
import { initDeckUI, isDeckOpen, closeDeck } from './ui/deck.js';
import { initDevPanel } from './ui/devPanel.js';
import { resultKey } from './ui/result.js';
import { setRoomTheme, roomFrame } from './stage/room.js';
import { drawPxUI } from './stage/pxui.js';
import { enemyAnimFrame } from './stage/enemyAnim.js';
import { initTitle, titleKey, runIntro, stopTitleBgm } from './ui/title.js';
import { tutorialKey } from './ui/tutorial.js';
import { pauseKey, openSettings, settingsKey } from './ui/pause.js';
import { loadSettings, saveSettings } from './settings.js';
import { isKey, slotFromEvent, keyName, getKey, onKeysChange } from './keys.js';
import { rewardKey } from './ui/reward.js';
import { leaderboardKey, openLeaderboard } from './ui/leaderboard.js';
import { openModeSelect, modeKey, applyPlayMode } from './ui/modeSelect.js';

/* 박자 링: s = 2(다음 박까지 한 박 남음) → 1(박 순간). 화면에서는 플레이 박스 테두리가 이 역할을 한다
   (--beat = 2 − s: 0이면 바깥 테두리가 멀리, 1이면 박스 테두리와 겹침). 숨겨 둔 #apr에도 그대로 적용 */
let playBox = null;
function ringTo(s) {
  $('apr').style.transform = 'scale(' + s + ')';
  if (!playBox) playBox = $('playbox');
  if (playBox) playBox.style.setProperty('--beat', Math.max(0, Math.min(1, 2 - s)).toFixed(3));
}
/* 박자 테두리 색: 다가오는 단계(박 또는 노트) step이 내 턴이면 파랑, 적 턴이면 주황, 준비 페이즈면 회색 (playbox의 data-turn) */
let lastTurn = '';
function ringTurn(step) {
  const t = state.trk;
  // 더블 타임 구간은 적이 반 박마다 공격하므로 적 턴(주황)
  const turn = !t || step < t.off ? 'intro' : isEnemyBeat(step) || doubleStateOf(step) === 'in' ? 'enemy' : 'play';
  if (turn === lastTurn) return;
  lastTurn = turn;
  if (!playBox) playBox = $('playbox');
  if (playBox) playBox.dataset.turn = turn;
}
function schedTick() {
  if (!state.ctx) return;
  const lim = state.ctx.currentTime + 0.25;
  tickStemLoop();
  if (state.old) {
    while (state.old.t0 + state.old.nextN * state.old.dur < Math.min(lim, state.old.end - 1e-6)) {
      sched(state.old.nextN, state.old.t0 + state.old.nextN * state.old.dur, state.old);
      state.old.nextN++;
    }
    if (state.ctx.currentTime > state.old.end + 0.5) state.old = null;
  }
  if (state.trk) {
    while (state.trk.t0 + state.trk.nextN * state.trk.dur < Math.min(lim, state.trk.stopAt ?? 1e9) - 1e-6) {
      sched(state.trk.nextN, state.trk.t0 + state.trk.nextN * state.trk.dur, state.trk);
      state.trk.nextN++;
    }
  }
}

/* ===== 아이템: 간주 점프 (상점에서 구매, config.js의 ITEMS.jump) =====
   전투 중 Space로 사용 → 지금부터 4박(ITEMS.jump.beats) 동안 모든 노트를 오토파일럿처럼 Perfect로 자동 연주한다.
   더블 타임 구간에서는 그 4박 동안 반 박 노트까지 8박을 친다. 사용 중에는 키보드 입력을 무시한다 (keydown) */
const jumpActive = () => state.jumpEnd != null && state.trk && hT() < state.jumpEnd;
function useJump() {
  const it = ITEMS.jump, items = state.items || {};
  if (state.mode !== 'battle' || !state.trk || jumpActive()) return;
  if (!items.jump) {
    jd('⏭ 간주 점프가 없어요 (상점에서 구매)', 'm');
    return;
  }
  items.jump--;
  state.jumpEnd = hT() + it.beats * state.trk.dur;
  state.autoT = hT();
  jd(it.i + ' ' + it.n + '! ' + it.beats + '박 자동 연주', 'p');
  pop(it.i + ' ' + it.n + ' 발동');
  render();
}
function endJump() {
  state.jumpEnd = null;
  state.autoT = null;
  if (state.mode === 'battle') jd('간주 점프 끝', 'm');
}
/* 방 왼쪽 위 아이템 표시: "⏭ 간주 점프 ×n (Space)" / 사용 중이면 "⏭ 간주 점프 중…" */
let itemBarText = '';
function updItemBar() {
  const el = $('itembar');
  if (!el) return;
  const n = (state.items || {}).jump || 0, it = ITEMS.jump;
  const tx = jumpActive() ? it.i + ' ' + it.n + ' 중… (키 입력 무시)' : n ? it.i + ' ' + it.n + ' ×' + n + ' (' + keyName(getKey('jump')) + ')' : '';
  if (tx === itemBarText) return;
  itemBarText = tx;
  el.textContent = tx;
  el.classList.toggle('on', jumpActive());
  el.hidden = !tx;
}
/* ===== 오토파일럿 (개발자 도구 체크) =====
   노트 시각(채보가 있으면 채보 노트, 없으면 BPM 박 + 더블 타임 구간의 반 박)이 지나는 순간 카드를 한 장 낸다.
   입력 시각을 노트 시각과 똑같이 맞춰(fireSlot의 timeStamp를 거꾸로 계산) 항상 Perfect가 된다.
   고르는 카드: 헛박 → 타임업 → 공격·버프 카드 → 불협화음 순 (빈 칸은 누르지 않으므로 빈 칸 Miss 없음) */
const AUTO_ORDER = [c => c === 'noise', c => c === 'bomb', c => c && c !== 'noise' && c !== 'dis' && c !== 'bomb', c => c === 'dis'];
function autoSlot() {
  for (const ok of AUTO_ORDER) {
    const i = state.hand.findIndex(ok);
    if (i >= 0) return i;
  }
  return -1;
}
function autopilot(until = Infinity) {
  const t = state.trk, T = Math.min(hT(), until);
  if (state.autoT == null) state.autoT = T - 0.03;
  const from = state.autoT;
  state.autoT = T;
  let times = [];
  if (getActiveChart()) {
    times = chartOccurrences(from + 1e-4, T).map(o => o.t);
  } else {
    // 반 박 단위로 훑음: 짝수 = 정박, 홀수 = 더블 타임 구간의 반 박. 준비 페이즈 박은 건너뜀
    const hd = t.dur / 2;
    for (let h = Math.floor((from - t.t0) / hd) + 1; t.t0 + h * hd <= T; h++) {
      if (h < 2 * t.off) continue;
      if (h % 2 === 0 || isDoubleBeat((h - 1) / 2)) times.push(t.t0 + h * hd);
    }
  }
  for (const nt of times) {
    if (state.mode !== 'battle') break;
    const slot = autoSlot();
    if (slot < 0) continue;
    fireSlot(slot, performance.now() - Math.max(0, T - nt) * 1000);
  }
}
let loopFrame = 0;
function loop() {
  if (state.paused) { requestAnimationFrame(loop); return; } // ESC 일시정지 (js/ui/pause.js): 진행·그리기 모두 건너뜀
  if (state.trk) {
    updLat();
    while (state.lvQ.length && state.lvQ[0][0] <= hT() + 0.02) {
      setMus(state.lvQ.shift()[1]);
    }
    // 박 진행은 "들리는 시각"(hT), 링·트랙 표시는 링 타이밍을 반영한 화면 시각(vT)
    const vt = vT();
    const x = (vt - state.trk.t0) / state.trk.dur;
    const xr = (state.old && vt < state.old.end) ? (vt - state.old.t0) / state.old.dur : x;
    // 단계 진행: 보통은 BPM 박마다, 노트 사이클 모드(스테이지 2)는 채보 노트마다 (사이클 = 노트 12개)
    const nc = !!state.trk.noteCycle && !!getActiveChart();
    let L, Lv;
    if (nc) {
      const T = hT();
      let guard = 0;
      while (guard++ < 64 && noteStepStart(state.lastL + 1) <= T) {
        state.lastL++;
        if (state.lastL >= 0 && state.mode === 'battle') onBeat(state.lastL);
      }
      L = state.lastL;
      let s = Math.max(-1, state.lastL - 3);
      while (s < state.lastL + 3 && noteStepStart(s + 1) <= vt) s++;
      Lv = s;
    } else {
      L = Math.floor((hT() - state.trk.t0) / state.trk.dur + 0.5);
      Lv = Math.floor(x + 0.5);
      while (state.lastL < L) {
        state.lastL++;
        if (state.lastL >= 0 && state.mode === 'battle') onBeat(state.lastL);
      }
      // 반 박(박 사이): 더블 타임 구간의 적 공격 (battle.js의 onHalfBeat). 정박과 같은 기준(반 칸 앞에서 열림)
      const Hh = Math.floor((hT() - state.trk.t0) / (state.trk.dur / 2) + 0.5);
      if (state.lastH == null) state.lastH = Hh;
      while (state.lastH < Hh) {
        state.lastH++;
        if (state.lastH > 0 && state.lastH % 2 === 1 && state.mode === 'battle') onHalfBeat((state.lastH - 1) / 2);
      }
    }
    if ((loopFrame = (loopFrame + 1) % 20) === 0) {
      $('al').textContent = '자동 감지 지연 ' + Math.round(state.latEst * 1000) + 'ms · 내 입력 평균 ' + (state.bias > 0 ? '+' : '') + Math.round(state.bias) + 'ms(' + (state.bias > 8 ? '늦게 침' : state.bias < -8 ? '빠르게 침' : '정확') + ')';
    }
    const freezeRing = state.mode === 'muted' || state.mode === 'finale';
    const chart = getActiveChart();
    drawMeter(vt); // 가로 타이밍 미터 (모든 라운드)
    // 박자 테두리 색 = 다가오는 단계의 턴 (노트 사이클은 다음 노트 단계, 그 밖에는 다음 박)
    ringTurn(nc ? state.lastL + 1 : Math.floor(x) + 1);
    // 자동 연주: 개발자 도구 오토파일럿, 또는 아이템 '간주 점프' 사용 중 (점프는 끝나는 시각까지만)
    const jumping = jumpActive();
    if (state.jumpEnd != null && !jumping) endJump();
    if (state.mode === 'battle' && (($('autop') && $('autop').checked) || jumping)) autopilot($('autop') && $('autop').checked ? Infinity : state.jumpEnd);
    else state.autoT = null;
    updItemBar();
    if (chart && !nc) {
      const lp = getChartLoopPos(vt);
      const curEl = $('ctcur');
      if (lp && curEl && !freezeRing) {
        // 트랙 = 지금 전투 사이클(CY박) 구간. 사이클이 바뀌면 그 구간의 노트로 다시 그림
        const off = state.trk.off, CY = state.CY, d = state.trk.dur;
        const b0 = off + Math.floor((Lv - off) / CY) * CY;
        const Tc = state.trk.t0 + b0 * d, cycDur = CY * d;
        if (b0 !== state.chartWinKey) {
          const lpA = getChartLoopPos(Math.max(Tc, state.trk.t0));
          if (lpA) {
            state.chartWinKey = b0;
            drawChartWindow(lpA, cycDur);
          }
        }
        curEl.style.left = Math.max(0, Math.min(100, (vt - Tc) / cycDur * 100)).toFixed(2) + '%';
        let nextDist = chart.loopDurationSec;
        for (const cn of chart.notes) {
          let d = cn.relSec - lp.relSec;
          if (d < -0.05) d += lp.loopDur;
          if (d >= 0 && d < nextDist) nextDist = d;
        }
        const norm = Math.min(1, nextDist / state.trk.dur);
        ringTo(1 + norm);
      } else if (freezeRing) {
        ringTo(1);
      }
    } else {
      if (nc && !freezeRing) {
        // 노트 사이클: 링은 다음 노트까지 남은 시간만큼 커졌다가 노트 순간 원에 닿음
        const next = chartOccurrences(vt - 0.02, vt + 4)[0];
        const gap = next ? Math.max(0, next.t - vt) : state.trk.dur;
        ringTo(1 + Math.min(1, gap / state.trk.dur));
      } else {
        ringTo(freezeRing ? 1 : 2 - (xr - Math.floor(xr)));
      }
      const pr = state.trk.pre || 0;
      const c = freezeRing ? -1 : Lv < pr ? -1 : (Lv - pr) % state.CY;
      if (c !== state.curCell) {
        state.curCell = c;
        [...$('track').children].forEach((e, i) => e.classList.toggle('on', i === c));
      }
    }
  }
  // 스테이지 방 꾸미기(움직이는 효과)와 플레이어 하단 도트 UI (js/stage/)
  const tNow = (performance.now() - (state.pauseOff || 0)) / 1000; // 일시정지로 멈춰 있던 시간은 뺀다
  const fr = state.trk && (state.mode === 'battle' || state.mode === 'muted' || state.mode === 'finale') ? (vT() - state.trk.t0) / state.trk.dur : tNow * 1.5;
  roomFrame(tNow, fr);
  drawPxUI();
  document.body.classList.toggle('finale-lb', state.mode === 'finale'); // 피날레 레터박스 (모든 스테이지)
  enemyAnimFrame(fr); // 적 모션 (박자에 맞춰)
  requestAnimationFrame(loop);
}

export function ensureAudio() {
  if (!state.ctx) {
    state.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    state.ctx.resume();
    state.noiseBuf = state.ctx.createBuffer(1, state.ctx.sampleRate * 1.5, state.ctx.sampleRate);
    const d = state.noiseBuf.getChannelData(0);
    for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1;
    buildMix();
    state.timer = setInterval(schedTick, 25);
    requestAnimationFrame(loop);
  } else if (state.ctx.state === 'suspended' && !state.tutPause && !state.paused) {
    // 타이틀에서 입력 전에 만들어져 멈춰 있던 컨텍스트를 사용자 입력 때 다시 켠다
    state.ctx.resume();
  }
}

let booting = false;
export async function boot(i) {
  ensureAudio();
  if (booting) return; // 불러오는 동안 중복 입장 방지
  booting = true;
  jd('🎵 음원 불러오는 중…', 'm');
  try {
    await loadPresetAudio(); // 스테이지마다 처음 한 번만 실제로 불러옴
  } catch (e) {
    console.error('음원 불러오기 오류:', e);
  } finally {
    booting = false; // 오류가 나도 입장이 영영 막히지 않게
  }
  newGame(i);
}

/* 스테이지 바꾸기: 라운드 데이터·음원·패널을 그 스테이지 것으로 */
function switchStage(k) {
  if (CUR.idx === k) return;
  savePanel(CUR.idx);
  setStage(k);
  setRoomTheme(STAGE_DEFS[k].theme); // 스테이지마다 전투 방 꾸미기
  if (!state.stageStems[k]) state.stageStems[k] = newRoundStems(S.length);
  state.roundStems = state.stageStems[k];
  state.si = 0;
  buildStemUI(ensureAudio);
  restorePanel(k);
  $('rsbar').innerHTML = rsHtml();
  buildTrack();
  render();
  setMus(0);
}

/* 맵에서 칸(id)으로 입장 */
function enterNode(id) {
  const k = stageIndexOfNode(id);
  if (k < 0) return;
  switchStage(k);
  boot(0);
}

function setSfxVol(v) {
  v = Math.max(0, Math.min(150, Math.round(+v)));
  if (!isFinite(v)) return;
  state.sfxGainVal = v / 100;
  $('sfxvol').value = v;
  if (document.activeElement !== $('sfxvolv')) $('sfxvolv').value = v;
  if (state.DB && state.ctx) state.DB.gain.setTargetAtTime(state.sfxGainVal, state.ctx.currentTime, 0.01);
  saveSettings();
  setMus(state.mlvl);
}

function setGuideVol(v) {
  v = Math.max(0, Math.min(50, Math.round(+v)));
  if (!isFinite(v)) return;
  state.guideGainVal = v / 100;
  $('gdvol').value = v;
  if (document.activeElement !== $('gdvolv')) $('gdvolv').value = v;
  if (state.DG && state.ctx) state.DG.gain.setTargetAtTime(state.guideGainVal, state.ctx.currentTime, 0.03);
  setMus(state.mlvl);
}

function setLat(v) {
  v = Math.max(-100, Math.min(300, Math.round(+v)));
  if (!isFinite(v)) return;
  state.lat = v;
  $('lat').value = v;
  if (document.activeElement !== $('latv')) $('latv').value = v;
}

/* 눌린 키가 가리키는 카드 슬롯 (0~9). 키 지정은 설정(js/keys.js)에서 바꾼 값 (기본 1 2 … 9 0) */
function slotFromKeyEvent(e) {
  return slotFromEvent(e);
}

/* HTML 인라인 onclick 호환용 전역 바인딩 */
window.boot = boot;
window.newGame = newGame;
window.pick = pick;
window.toMap = toMap;
window.ov = ov;
window.clearRoundChart = clearRoundChart;
window.previewFinale = r => previewFinale(r, ensureAudio);

/* UI 및 이벤트 초기화 */
loadSettings(); // 저장된 볼륨 복원 (오디오 컨텍스트가 만들어질 때 이 값으로 시작)
$('sfxvol').value = $('sfxvolv').value = Math.round(state.sfxGainVal * 100);
buildTrack();
buildStemUI(ensureAudio);
initDeckUI();
initDevPanel(); // 개발자 도구 사이드 패널 (숨기기/보이기)
document.body.classList.add('pxui-on'); // 플레이어 하단 UI = 도트 UI (모든 스테이지 공통, js/stage/pxui.js)
setRoomTheme(STAGE_DEFS[CUR.idx].theme);
onKeysChange(() => { render(); }); // 키 설정이 바뀌면 카드 칸의 키 표시·안내 문구도 바로 갱신
initTitle({ ensureAudio });
runIntro();

$('sfxvol').oninput = e => setSfxVol(e.target.value);
$('sfxvolv').oninput = e => { if (e.target.value !== '') setSfxVol(e.target.value); };
$('sfxvolv').onchange = e => { setSfxVol(e.target.value === '' ? $('sfxvol').value : e.target.value); e.target.value = $('sfxvol').value; };

$('gdvol').oninput = e => setGuideVol(e.target.value);
$('gdvolv').oninput = e => { if (e.target.value !== '') setGuideVol(e.target.value); };
$('gdvolv').onchange = e => { setGuideVol(e.target.value === '' ? $('gdvol').value : e.target.value); e.target.value = $('gdvol').value; };

$('lat').oninput = e => setLat(e.target.value);
$('latv').oninput = e => { if (e.target.value !== '' && e.target.value !== '-') setLat(e.target.value); };
$('latv').onchange = e => { setLat(e.target.value === '' ? $('lat').value : e.target.value); e.target.value = state.lat; };

['nodis', 'noen'].forEach(id => {
  $(id).onchange = e => {
    const v = e.target.checked;
    e.target.blur();
    if (id === 'nodis') {
      if (v) purgeDis();
    } else if (state.mode === 'battle' && state.ctx) {
      boot(state.si);
      jd(v ? '적 턴 없음: 현재 라운드를 새로 시작' : '적 턴 복귀: 현재 라운드를 새로 시작', 'm');
    }
    render();
  };
});

$('rsbar').innerHTML = rsHtml();
$('instclr').onclick = e => {
  e.currentTarget.blur();
  if (state.mode !== 'battle' || !state.ctx) {
    jd('전투 중에만 쓸 수 있어요', 'm');
    return;
  }
  state.hp = 0;
  state.pending = 0;
  render();
  win();
};

addEventListener('keydown', e => {
  const t = e.target, tn = t && t.tagName;
  if (tn === 'TEXTAREA' || tn === 'SELECT' || (tn === 'INPUT' && (t.type === 'number' || t.type === 'text'))) {
    if (e.key === 'Enter' || e.key === 'Escape') t.blur();
    return;
  }
  if (settingsKey(e)) return; // 메인 화면 설정창
  if (modeKey(e)) return; // 타이틀 [플레이] 모드 선택 창
  if (leaderboardKey(e)) return; // 리더보드·기록 저장 창: Esc로 닫고 다른 키는 막음 (닉네임 칸 입력은 위에서 통과)
  if (resultKey(e)) return; // 스테이지 결과창: Enter·Space = 주 버튼, Esc = 닫기 (리더보드 창이 위에 있으면 그쪽이 먼저)
  if (titleKey(e)) return; // 타이틀: ↑↓로 버튼 이동
  if (rewardKey(e)) return; // 보상 카드 화면: 1~3으로 고르고 다른 키는 막음
  if (pauseKey(e)) return; // ESC 일시정지 메뉴 (전투 중). 일시정지 중에는 키를 모두 막음
  if (tutorialKey(e)) return; // 튜토리얼 중: 키 입력 막음 (덱 창 Esc만 통과)
  // 덱 창이 열려 있으면: Esc로 닫기. 맵에서는 뒤의 캐릭터가 움직이지 않게 키를 막는다 (전투 입력은 그대로 받음)
  if (isDeckOpen()) {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeDeck();
      return;
    }
    if ($('map').classList.contains('show')) {
      if (e.key === ' ' || e.key.startsWith('Arrow')) e.preventDefault();
      return;
    }
  }
  if (mapKey(e, enterNode)) return; // free roam 맵: 방향키 이동, Space 입장 (개발용 숫자키 바로 입장)
  // 간주 점프 사용 중: 전투 화면의 키보드 입력을 모두 무시
  if (state.mode === 'battle' && jumpActive()) {
    e.preventDefault();
    return;
  }
  // Space = 아이템 '간주 점프' 사용
  if (isKey('jump', e) && state.mode === 'battle') {
    e.preventDefault();
    if (!e.repeat) useJump();
    return;
  }
  if (e.repeat) return;
  const slot = slotFromKeyEvent(e);
  if (slot >= 0 && state.mode === 'battle') {
    e.preventDefault();
    fireSlot(slot, e.timeStamp);
  }
});

/* 마우스(터치) 클릭으로 카드 사용: 누른 칸의 숫자키와 똑같이 판정 (누르는 순간 pointerdown의 시각). 모든 스테이지.
   카드 그림은 #pxui 캔버스(클릭을 받지 않음)에 그려지고 DOM 칸(#hand .sl)은 자리만 잡고 있으므로, 칸 위치로 몇 번째 칸인지 찾는다 */
$('playbox').addEventListener('pointerdown', e => {
  if (e.button !== 0 || state.mode !== 'battle' || state.paused || jumpActive()) return;
  if (state.playMode === 'hardcore') return; // 사나이 클럽: 카드는 키보드로만
  const els = document.querySelectorAll('#hand .sl');
  for (let i = 0; i < els.length; i++) {
    const r = els[i].getBoundingClientRect();
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
      e.preventDefault();
      fireSlot(i, e.timeStamp);
      return;
    }
  }
});

addEventListener('change', e => {
  if (e.target && e.target.type === 'range') e.target.blur();
});

// [플레이] = 모드 선택 (겁쟁이들의 쉼터 / 사나이 클럽) → 맵. 개발 편의 기능·맵으로 버튼 없음 (js/ui/modeSelect.js)
$('tplay').onclick = e => {
  e.currentTarget.blur();
  openModeSelect(mode => {
    applyPlayMode(mode);
    stopTitleBgm();
    $('title').classList.add('hide');
    showMap();
  });
};
$('tset').onclick = e => {
  e.currentTarget.blur();
  openSettings(() => $('tset').focus()); // 닫으면 메인 화면(타이틀)으로 복귀
};
$('tlb').onclick = e => {
  e.currentTarget.blur();
  openLeaderboard();
};
$('tdev').onclick = () => {
  applyPlayMode(null); // 개발 모드: 제한 없음
  stopTitleBgm(); // 타이틀 BGM은 맵으로 가면 서서히 끔
  $('title').classList.add('hide');
  showMap();
};
$('tomap').onclick = e => {
  e.currentTarget.blur();
  if (state.playMode) return; // 플레이 모드에서는 쓸 수 없음 (버튼도 숨김)
  toMap();
};

$('tdev').focus();
render();
setMus(0);
