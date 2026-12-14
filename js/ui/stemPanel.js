import { $, S, STEM_LABELS, STAGE_AUDIO, CUR, PL } from '../config.js';
import { state, hasCustomFinale, activeBpm, hasAnyStem } from '../state.js';
import { getStemLoopSpec, playRoundFinale, stopPreview, finaleWindow, startLoopPreview, stopLoopPreview, setLoopPreviewMetro, setLoopPreviewLayers, loopPreviewRound, loopPreviewPosAt, setLoopPreviewAnchor, loopPreviewHeardPos } from '../audio/stem.js';
import { evT } from '../audio/engine.js';
import { doubleBars, formatBars } from '../game/timing.js';
import { buildTrack, setMus, render, jd, pop, ov } from './render.js';
import { startBattle } from '../game/battle.js';
import { isOsuText, osuToChart } from '../game/osu.js';

const uiCallbacks = { jd, pop, ov, render, setMus };

function guessLayerFromName(fname, fallbackIdx) {
  const n = fname.toLowerCase();
  if (/drum|perc|kit|beat/.test(n)) return 5;
  if (/bass/.test(n)) return 1;
  if (/vib|pad|chord|synth/.test(n)) return 2;
  if (/sax|vocal|lead|melody/.test(n)) return 3;
  if (/horn|brass|trumpet|trombone/.test(n)) return 4;
  if (/piano|ep|rhodes|other|rhythm/.test(n)) return 0;
  return fallbackIdx;
}

export function updateFinaleBadge(r) {
  const badge = $('rfin_' + r);
  if (!badge) return;
  const w = finaleWindow(r, 60 / activeBpm(r));
  const fx = w.fixed ? ' · 고정' : '';
  if (w.kind === 'custom') {
    badge.textContent = '적용: 전용 피날레 (' + w.start.toFixed(1) + 's부터 ' + w.len.toFixed(1) + 's' + fx + ')';
  } else if (w.kind === 'stem') {
    badge.textContent = '적용: 스템 엔딩 (' + w.start.toFixed(1) + '~' + (w.start + w.len).toFixed(1) + 's' + fx + ')';
  } else {
    badge.textContent = '적용: 피날레 음원 없음 (소리 없이 진행)';
  }
}

/* config.js에서 고정한 피날레 시작·길이: 패널 입력칸에 표시하고 잠근다 */
function applyFinaleFix(r, fin) {
  if (!fin) return;
  const fix = {};
  if (fin.start != null && isFinite(+fin.start)) fix.start = Math.max(0, +fin.start);
  if (fin.len != null && isFinite(+fin.len)) fix.len = Math.max(0, +fin.len);
  if (fix.start == null && fix.len == null) return;
  state.roundStems[r].finFix = fix;
  const lock = (id, v) => {
    const el = $(id);
    if (!el || v == null) return;
    el.value = v;
    el.disabled = true;
    el.title = 'js/config.js의 STAGE1_AUDIO에서 고정됨';
  };
  lock('rfin_off_' + r, fix.start);
  lock('rfin_len_' + r, fix.len);
}

function initDefaultLoopBounds(r, bufDur) {
  if (state.roundStems[r].chart) return;
  const bpm = activeBpm(r);
  const bar = 4 * (60 / bpm);
  const l0 = +$('rloop0_' + r).value;
  const l1 = +$('rloop1_' + r).value;
  if (l0 === 0 && l1 === 0 && bufDur > bar * 6) {
    const defStart = Math.round((Math.min(24, Math.floor((bufDur * 0.14) / bar) * bar)) * 10) / 10;
    const defEnd = Math.round((Math.max(defStart + bar * 4, Math.floor((bufDur - bar * 2) / bar) * bar)) * 10) / 10;
    $('rloop0_' + r).value = defStart;
    $('rloop1_' + r).value = defEnd;
  }
  updateFinaleBadge(r);
}

export function applyChartToRound(r, jsonObj) {
  if (!jsonObj || !Array.isArray(jsonObj.notes) || !jsonObj.notes.length) {
    throw new Error('유효한 notes 배열이 없습니다.');
  }
  const loopStartSec = Math.max(0, Number(jsonObj.loopStartSec) || 0);
  const loopDurationSec = Number(jsonObj.loopDurationSec) || (Number(jsonObj.loopEndSec) - loopStartSec);
  if (loopDurationSec <= 0.1) throw new Error('loopDurationSec 값이 올바르지 않습니다.');
  const loopEndSec = loopStartSec + loopDurationSec;

  const chart = {
    track: jsonObj.track || 'custom_chart',
    bpm: Number(jsonObj.bpm) || activeBpm(r),
    loopStartSec,
    loopEndSec,
    loopDurationSec,
    notes: jsonObj.notes.map((n, idx) => ({
      idx,
      relSec: Math.max(0, Math.min(loopDurationSec, Number(n.relSec) || 0)),
      type: n.type === 'accent' ? 'accent' : 'normal'
    })).sort((a, b) => a.relSec - b.relSec)
  };
  state.roundStems[r].chart = chart;

  $('rbpm' + r).value = chart.bpm;
  $('roff' + r).value = chart.loopStartSec.toFixed(2);
  $('rloop0_' + r).value = chart.loopStartSec.toFixed(2);
  $('rloop1_' + r).value = chart.loopEndSec.toFixed(2);
  $('chartname_' + r).textContent = chart.track + ' (' + chart.notes.length + '노트 · ' + chart.loopDurationSec.toFixed(2) + 's)';
  $('chartclr_' + r).style.display = 'inline-block';
  updateFinaleBadge(r);

  if (state.si === r) {
    buildTrack();
    setMus(state.mlvl);
    if (state.mode === 'battle') startBattle();
    else render();
  }
}

/* 채보 파일 내용(JSON 또는 osu! 맵)을 라운드에 적용. osu! 맵이면 곡 전체를 사이클(12박) 단위 루프로 변환 */
function stemDur(r) {
  const st = state.roundStems[r];
  return Math.max(0, ...st.bufs.filter(Boolean).map(b => b.duration));
}
export function applyChartText(r, txt, name, audioDur, loopStart) {
  if (isOsuText(txt)) {
    const chart = osuToChart(txt, { cycleBeats: PL + 4, loopStart, audioDur: audioDur || stemDur(r) || null });
    applyChartToRound(r, chart);
    $('chartname_' + r).textContent = '🎯 ' + chart.track + ' (osu! · ' + chart.notes.length + '노트 · ' + chart.loopDurationSec.toFixed(1) + 's)';
    return;
  }
  applyChartToRound(r, JSON.parse(txt));
}

export function clearRoundChart(r) {
  state.roundStems[r].chart = null;
  $('chartname_' + r).textContent = '미적용 (기본 정박 판정)';
  $('chartclr_' + r).style.display = 'none';
  if ($('chartfile_' + r)) $('chartfile_' + r).value = '';
  if (state.si === r) {
    buildTrack();
    setMus(state.mlvl);
    if (state.mode === 'battle') startBattle();
    else render();
  }
}

/* ===== 스테이지 1 기본 음원 자동 불러오기 ===== */
async function fetchFile(url) {
  if (!url) return null;
  try {
    // cache: 'reload' = 브라우저 캐시를 쓰지 않고 항상 새로 받음. 'no-cache'는 서버에 '바뀌었나?'만 묻는데,
    // 파일을 복사해 바꾸면 수정 시각이 원본 그대로(예전 시각)라 python http.server가 '안 바뀜(304)'으로 답해 예전 소리가 나왔다
    const res = await fetch(url, { cache: 'reload' });
    return res.ok ? res : null;
  } catch (_) {
    return null;
  }
}

async function fetchAudio(url) {
  const res = await fetchFile(url);
  if (!res) return null;
  try {
    return await state.ctx.decodeAudioData(await res.arrayBuffer());
  } catch (e) {
    console.warn('음원 디코딩 실패:', url, e);
    return null;
  }
}

const baseName = p => p.split('/').pop();

async function loadRoundPreset(r, p) {
  if (!p) return 0;
  const st = state.roundStems[r];
  if (p.bpm) $('rbpm' + r).value = p.bpm;
  if (p.start != null) $('roff' + r).value = p.start;
  if (p.double) $('rdbl' + r).value = formatBars(p.double); // 더블 타임 마디
  if (p.playStart) $('rps' + r).value = p.playStart; // 플레이어 시작 박
  if (p.loop) {
    $('rloop0_' + r).value = p.loop[0];
    $('rloop1_' + r).value = p.loop[1];
  }

  let count = 0, maxDur = 0;
  await Promise.all((p.stems || []).map(async (url, l) => {
    if (!url || st.bufs[l]) return; // 직접 올린 음원은 덮어쓰지 않음
    const buf = await fetchAudio(url);
    if (!buf) return;
    st.bufs[l] = buf;
    st.names[l] = baseName(url);
    $('stname_' + r + '_' + l).textContent = baseName(url) + ' (기본)';
    maxDur = Math.max(maxDur, buf.duration);
    count++;
  }));

  const fin = p.finale;
  if (fin && fin.file && !st.finBuf) {
    const buf = await fetchAudio(fin.file);
    if (buf) {
      st.finBuf = buf;
      st.finName = baseName(fin.file);
      $('finname_' + r).textContent = baseName(fin.file) + ' (' + buf.duration.toFixed(1) + 's, 기본)';
      if (buf.duration <= 3.5) {
        $('rfin_off_' + r).value = 0;
        $('rfin_len_' + r).value = 0;
      }
      count++;
    }
  }
  // 고정 구간은 전용 음원이 없어도 적용된다 (그때는 멀티스템 엔딩 구간에 적용)
  applyFinaleFix(r, fin);

  // 채보: chart.json이 없으면 같은 폴더의 chart.osu(osu! 맵)를 찾아 바로 변환한다
  if (p.chart && !st.chart) {
    const tries = [p.chart];
    if (/\.json$/i.test(p.chart)) tries.push(p.chart.replace(/\.json$/i, '.osu'));
    for (const url of tries) {
      const res = await fetchFile(url);
      if (!res) continue;
      try {
        const txt = await res.text();
        applyChartText(r, txt, baseName(url), maxDur, p.loop ? p.loop[0] : null);
        count++;
        break;
      } catch (e) {
        console.warn('채보 오류:', url, e);
      }
    }
  }

  if (maxDur > 0) initDefaultLoopBounds(r, maxDur);
  updateFinaleBadge(r);
  return count;
}

/* ===== 스테이지를 바꿀 때 패널 입력값(BPM·루프·피날레·타격음·파일 이름 표시 등) 보관/복원 ===== */
export function savePanel(k) {
  const snap = {};
  document.querySelectorAll('#stemgrid [id]').forEach(el => {
    if (el.type === 'file') return;
    snap[el.id] = 'value' in el && el.tagName !== 'BUTTON' && el.tagName !== 'SPAN'
      ? { v: el.value, d: el.disabled, t: el.title }
      : { tx: el.textContent, s: el.style.display };
  });
  state.stagePanel[k] = snap;
}
export function restorePanel(k) {
  const snap = state.stagePanel[k];
  if (!snap) return;
  for (const id in snap) {
    const el = $(id), o = snap[id];
    if (!el) continue;
    if ('v' in o) {
      el.value = o.v;
      el.disabled = o.d;
      if (o.t) el.title = o.t;
    } else {
      el.textContent = o.tx;
      el.style.display = o.s;
    }
  }
  S.forEach((_, r) => updateFinaleBadge(r));
}

const presetPromises = [];
/* 스테이지마다 처음 한 번만 불러오고, 이후 호출은 같은 결과를 기다린다 */
export function loadPresetAudio() {
  const k = CUR.idx;
  if (!presetPromises[k]) {
    presetPromises[k] = Promise.all((STAGE_AUDIO[k] || []).map((p, r) => loadRoundPreset(r, p)))
      .then(counts => counts.reduce((a, b) => a + b, 0))
      .catch(e => {
        console.warn('기본 음원 불러오기 실패:', e);
        return 0;
      });
  }
  return presetPromises[k];
}

export function previewFinale(r, ensureAudioFn) {
  ensureAudioFn();
  if (state.previewingRound === r) {
    stopPreview(true, uiCallbacks);
    return;
  }
  playRoundFinale(r, { preview: true }, uiCallbacks);
}

/* ===== 탭으로 시작 위치(1박) 정하기 =====
   루프 확인 재생 중에 곡의 1박이 들리는 순간 [🎯 여기가 1박]을 누르거나 T 키를 누르면,
   그때 들리던 파일 위치가 이 라운드의 "시작"이 된다. 메트로놈이 켜지고 그 위치부터 박을 센다.
   전투도 이 위치에서 1박을 시작하고, 루프 시작은 이 박 격자에 맞춰진다 (getStemLoopSpec) */
const tapNote = [];
function tapStart(r, ts) {
  const st = $('lpstat_' + r);
  if (loopPreviewRound() !== r) {
    if (st) st.textContent = '먼저 ▶ 시작 위치부터 / ⏭ 이음매 직전으로 재생한 뒤, 1박에 맞춰 누르세요';
    return;
  }
  if (state.roundStems[r].chart) {
    tapNote[r] = { text: '🎯 채보가 적용된 라운드는 채보의 시작 위치를 씁니다', until: performance.now() + 2500 };
    return;
  }
  const p = loopPreviewPosAt(evT(ts));
  if (!p) return;
  const pos = Math.round(p.pos * 100) / 100;
  $('roff' + r).value = pos;
  setLoopPreviewAnchor(pos, p.n);
  $('lpmet_' + r).checked = true;
  updateFinaleBadge(r);
  const sp = getStemLoopSpec(r, 60 / activeBpm(r));
  tapNote[r] = { text: '🎯 시작 ' + pos.toFixed(2) + 's로 설정 (루프 시작 → ' + sp.loopStart.toFixed(2) + 's)', until: performance.now() + 2500 };
  const list = CUR.boss ? 'BOSS_AUDIO' : 'STAGE' + CUR.no + '_AUDIO';
  console.info('라운드 ' + (r + 1) + ' 시작 위치(1박): ' + pos.toFixed(2) + 's — 고정하려면 js/config.js의 ' + list + ' 라운드 ' + (r + 1) + '에 start: ' + pos.toFixed(2));
}
addEventListener('keydown', e => {
  if (e.code !== 'KeyT' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target, tn = t && t.tagName;
  if (tn === 'TEXTAREA' || (tn === 'INPUT' && (t.type === 'number' || t.type === 'text'))) return;
  const r = loopPreviewRound();
  if (r < 0) return;
  e.preventDefault();
  tapStart(r, e.timeStamp);
});

/* ===== 루프 확인: 일시정지·이어서 재생, 마디·박 표시 ===== */
const lpPaused = [];   // 라운드별 일시정지한 파일 위치(초). null = 일시정지 아님
const lpToggle = [];   // 라운드별 일시정지/이어서 함수 (P 키)
/* 박 세기의 기준 = 그 라운드의 시작 위치(1박) */
const startPos = r => getStemLoopSpec(r, 60 / activeBpm(r)).initPos;
const isDblBar = (r, bar) => doubleBars(r).some(([a, z]) => bar >= a && bar <= z);
/* 파일 위치 pos가 시작 위치부터 몇 번째 박인지 (0부터, 시작 전이면 -1) */
function beatAt(r, pos) {
  const d = 60 / activeBpm(r), s0 = startPos(r);
  return pos < s0 - 0.02 ? -1 : Math.floor((pos - s0 + 0.02) / d);
}
/* 큰 글씨 표시: "마디 m · 박 b/4 (n박째)" + 박 점 4개 + 더블 타임 여부 */
function showReadout(r, pos, paused) {
  const el = $('lpread_' + r);
  if (!el) return;
  const dots = el.querySelectorAll('.lp-dots i');
  if (pos == null) {
    el.querySelector('.lp-bar').textContent = '마디 -';
    el.querySelector('.lp-dbl').textContent = '';
    dots.forEach(d => d.classList.remove('on'));
    el.classList.remove('dbl', 'paused');
    return;
  }
  const b = beatAt(r, pos);
  const bar = Math.floor(b / 4) + 1, beat = (b % 4) + 1;
  const dbl = b >= 0 && isDblBar(r, bar);
  el.querySelector('.lp-bar').textContent = (paused ? '⏸ ' : '') + (b < 0 ? '시작 전 (' + pos.toFixed(2) + 's)' : '마디 ' + bar + ' · 박 ' + beat + '/4 (' + (b + 1) + '박째)');
  el.querySelector('.lp-dbl').textContent = dbl ? '⚡ 더블 타임' : '';
  dots.forEach((d, i) => d.classList.toggle('on', b >= 0 && i === beat - 1));
  el.classList.toggle('dbl', dbl);
  el.classList.toggle('paused', !!paused);
}
function showPaused(r) {
  const pos = lpPaused[r], st = $('lpstat_' + r);
  if (pos == null) return;
  showReadout(r, pos, true);
  if (st) {
    st.textContent = '⏸ 일시정지 ' + pos.toFixed(2) + 's · ▶ 이어서(P)로 이 자리부터 다시 재생';
    st.classList.remove('lp-flash');
  }
}
function setPauseBtn(r, paused) {
  const b = $('lppause_' + r);
  if (b) b.textContent = paused ? '▶ 이어서 (P)' : '⏸ 일시정지 (P)';
}
addEventListener('keydown', e => {
  if (e.code !== 'KeyP' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target, tn = t && t.tagName;
  if (tn === 'TEXTAREA' || (tn === 'INPUT' && (t.type === 'number' || t.type === 'text'))) return;
  let r = loopPreviewRound();
  if (r < 0) r = lpPaused.findIndex(p => p != null);
  if (r < 0 || !lpToggle[r]) return;
  e.preventDefault();
  lpToggle[r]();
});
/* ===== 플레이어 시작 박 정하기 (▶ 여기가 플레이어 시작 / 키보드 Y) =====
   루프 확인 재생 중(또는 일시정지 중)에 누르면 지금 들리는(멈춘) 위치의 박 번호(시작 위치 = 1박, "n박째"와 같은 번호)를
   "플레이어 시작" 칸에 넣는다. 시작 위치(🎯 여기가 1박)는 건드리지 않는다 */
function tapPlayerStart(r) {
  const st = $('lpstat_' + r);
  const pos = loopPreviewRound() === r ? loopPreviewHeardPos() : lpPaused[r];
  if (pos == null) {
    if (st) st.textContent = '먼저 ▶ 시작 위치부터로 재생(또는 일시정지)한 뒤, 플레이어가 들어올 박에서 누르세요';
    return;
  }
  const b = beatAt(r, pos);
  if (b < 0) {
    tapNote[r] = { text: '▶ 시작 위치(1박)보다 앞이라 정할 수 없어요', until: performance.now() + 2500 };
    if (st && loopPreviewRound() !== r) st.textContent = tapNote[r].text;
    return;
  }
  $('rps' + r).value = b + 1;
  tapNote[r] = { text: '▶ 플레이어 시작 ' + (b + 1) + '박째로 설정 (시작 위치는 그대로)', until: performance.now() + 2500 };
  if (st && loopPreviewRound() !== r) st.textContent = tapNote[r].text;
  const list = CUR.boss ? 'BOSS_AUDIO' : 'STAGE' + CUR.no + '_AUDIO';
  console.info('라운드 ' + (r + 1) + ' 플레이어 시작 박: ' + (b + 1) + ' — 고정하려면 js/config.js의 ' + list + ' 라운드 ' + (r + 1) + '에 playStart: ' + (b + 1));
}
addEventListener('keydown', e => {
  if (e.code !== 'KeyY' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target, tn = t && t.tagName;
  if (tn === 'TEXTAREA' || (tn === 'INPUT' && (t.type === 'number' || t.type === 'text'))) return;
  let r = loopPreviewRound();
  if (r < 0) r = lpPaused.findIndex(p => p != null);
  if (r < 0) return;
  e.preventDefault();
  tapPlayerStart(r);
});
export function buildStemUI(ensureAudioFn) {
  const grid = $('stemgrid');
  grid.innerHTML = S.map((_, r) => {
    const s = S[r];
    const rows = STEM_LABELS.map((lbl, l) => `
      <div class="stem-row">
        <span title="${lbl}">${lbl}</span>
        <span class="mut" id="stname_${r}_${l}">-</span>
        <input type="file" id="stfile_${r}_${l}" accept="audio/*">
      </div>`).join('');
    return `<div class="stem-card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;flex-wrap:wrap">
        <b>라운드 ${r + 1} (${s.e})</b>
        <div style="display:flex;align-items:center;gap:6px">
          <span>BPM <input type="number" id="rbpm${r}" min="50" max="240" value="${s.bpm}" style="width:46px"></span>
          <button type="button" class="fin-btn" id="finprev_${r}" onclick="previewFinale(${r})">▶ 피날레 미리듣기</button>
        </div>
      </div>
      <div class="chart-box">
        <div class="stem-row">
          <b style="color:var(--ok)">📋 채보 (JSON / .osu)</b>
          <span class="mut" id="chartname_${r}">미적용 (기본 정박 판정)</span>
          <div style="display:flex;align-items:center;gap:3px">
            <button type="button" class="clr-btn" id="chartclr_${r}" style="display:none" onclick="clearRoundChart(${r})">해제</button>
            <input type="file" id="chartfile_${r}" accept=".json,.osu,application/json" title="채보 JSON 또는 osu! 맵(.osu)">
          </div>
        </div>
      </div>
      <div class="loop-box">
        <span>시작 <input type="number" id="roff${r}" min="0" max="180" step="0.05" value="0">s</span>
        <span>루프 <input type="number" id="rloop0_${r}" min="0" max="180" step="0.05" value="0">~<input type="number" id="rloop1_${r}" min="0" max="300" step="0.05" value="0">s</span>
        <span title="플레이어 차례가 시작되는 박 (시작 위치 = 1박, 루프 확인의 &quot;n박째&quot; 표시와 같은 번호). 그 전까지는 준비 페이즈(조작 불가·무적). 비우면 기본 규칙(준비 4박 + 연습 1사이클 / 준비 사이클)">플레이어 시작 <input type="number" id="rps${r}" min="1" max="999" step="1" placeholder="자동" style="width:52px">박</span>
        <span title="마디 번호(시작 위치 = 마디 1, 4박 = 1마디). 이 마디들에서는 반 박마다 노트가 나옵니다 (BPM 2배, 사이클·적 박은 그대로). 루프를 돌아도 같은 마디에서 반복. 채보가 적용된 라운드에는 적용되지 않음">더블 타임 마디 <input type="text" id="rdbl${r}" placeholder="예: 17-24, 33-40" style="width:110px"></span>
      </div>
      <div class="loop-box lp-box" title="전투 없이 이 라운드 음원을 게임과 같은 루프 규칙으로 재생합니다. 전투 중에 누르면 전투가 멈춥니다">
        <b>🔁 루프 확인</b>
        <button type="button" class="clr-btn" id="lpplay_${r}">▶ 시작 위치부터</button>
        <button type="button" class="clr-btn" id="lpseam_${r}" title="루프 끝 4초 전부터 재생해 이음매를 바로 들어 봅니다">⏭ 이음매 직전</button>
        <button type="button" class="clr-btn" id="lppause_${r}" title="멈춘 자리에서 다시 재생합니다 (키보드 P)">⏸ 일시정지 (P)</button>
        <button type="button" class="clr-btn" id="lpprev_${r}" title="1마디 앞으로 (일시정지 중이면 위치만 옮김)">⏪ 1마디</button>
        <button type="button" class="clr-btn" id="lpnext_${r}" title="1마디 뒤로 (일시정지 중이면 위치만 옮김)">1마디 ⏩</button>
        <button type="button" class="clr-btn" id="lpstop_${r}">■ 정지</button>
        <label><input type="checkbox" id="lpmet_${r}"> 메트로놈</label>
        <label><input type="checkbox" id="lpall_${r}" checked> L0~L4 모두</label>
        <button type="button" class="clr-btn tap-btn" id="lptap_${r}" title="재생 중에 곡의 1박(마디 첫 박)이 들리는 순간 누르세요 (키보드 T). 그 위치가 시작이 되고 그때부터 박을 셉니다">🎯 시작 위치(1박) = 여기 (T)</button>
        <button type="button" class="clr-btn tap-btn ps-btn" id="lpps_${r}" title="재생(또는 일시정지) 중에 플레이어가 들어올 박에서 누르세요 (키보드 Y). 지금 박 번호가 &quot;플레이어 시작&quot; 칸에 들어갑니다. 시작 위치(🎯)는 바꾸지 않습니다">▶ 여기가 플레이어 시작 (Y)</button>
        <span class="mut lp-stat" id="lpstat_${r}">정지</span>
        <div class="lp-read" id="lpread_${r}" aria-live="off"><span class="lp-bar">마디 -</span><span class="lp-dots"><i></i><i></i><i></i><i></i></span><span class="lp-dbl"></span></div>
      </div>
      <div class="stem-row">
        <span>일괄 선택(다중)</span>
        <input type="file" id="stbulk_${r}" accept="audio/*" multiple>
      </div>
      ${rows}
      <div class="fin-box">
        <div class="stem-row">
          <b style="color:var(--hot)">🎷 피날레 전용 음원</b>
          <span class="mut" id="finname_${r}">미선택(기본음)</span>
          <input type="file" id="finfile_${r}" accept="audio/*">
        </div>
        <div class="loop-box">
          <span>시작 <input type="number" id="rfin_off_${r}" min="0" max="300" step="0.1" value="0">s</span>
          <span>길이 <input type="number" id="rfin_len_${r}" min="0" max="30" step="0.1" value="3.0" title="0 입력 시 끝까지 재생">s</span>
          <span class="mut" id="rfin_${r}">적용: 피날레 음원 없음 (소리 없이 진행)</span>
        </div>
      </div>
    </div>`;
  }).join('');

  S.forEach((_, r) => {
    $('rbpm' + r).onchange = () => updateFinaleBadge(r);
    $('rloop0_' + r).onchange = () => updateFinaleBadge(r);
    $('rloop1_' + r).onchange = () => updateFinaleBadge(r);
    $('rfin_off_' + r).onchange = () => updateFinaleBadge(r);
    $('rfin_len_' + r).onchange = () => updateFinaleBadge(r);

    $('chartfile_' + r).onchange = async e => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try {
        applyChartText(r, await f.text(), f.name);
      } catch (err) {
        alert('채보 오류 (JSON 또는 .osu): ' + err.message);
      }
    };

    $('finfile_' + r).onchange = async e => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      ensureAudioFn();
      const arr = await f.arrayBuffer();
      const decoded = await state.ctx.decodeAudioData(arr);
      state.roundStems[r].finBuf = decoded;
      state.roundStems[r].finName = f.name;
      $('finname_' + r).textContent = f.name + ' (' + decoded.duration.toFixed(1) + 's)';
      if (decoded.duration <= 3.5) {
        $('rfin_off_' + r).value = 0;
        $('rfin_len_' + r).value = 0;
      }
      updateFinaleBadge(r);
      if (state.si === r) setMus(state.mlvl);
    };

    $('stbulk_' + r).onchange = async e => {
      const files = [...(e.target.files || [])];
      if (!files.length) return;
      ensureAudioFn();
      let nextFallback = 0;
      for (const f of files) {
        let l = guessLayerFromName(f.name, nextFallback);
        if (state.roundStems[r].bufs[l] && files.length > 1) {
          const empty = state.roundStems[r].bufs.findIndex(x => !x);
          if (empty >= 0) l = empty;
        }
        nextFallback = (l + 1) % 6;
        const arr = await f.arrayBuffer();
        const decoded = await state.ctx.decodeAudioData(arr);
        state.roundStems[r].bufs[l] = decoded;
        state.roundStems[r].names[l] = f.name;
        $('stname_' + r + '_' + l).textContent = f.name;
        initDefaultLoopBounds(r, decoded.duration);
      }
      if (state.si === r) {
        setMus(state.mlvl);
        if (state.mode === 'battle') startBattle();
        else render();
      }
    };

    /* 루프 확인 플레이어 */
    /* from = 시작 파일 위치(초). null이면 seam에 따라 시작 위치 / 이음매 직전 */
    const lpStart = (seam, from = null) => {
      ensureAudioFn();
      const st = $('lpstat_' + r);
      if (!hasAnyStem(r)) {
        st.textContent = '음원이 없습니다 (L0~L5를 먼저 넣으세요)';
        return;
      }
      if (state.mode === 'battle' || state.mode === 'finale' || state.mode === 'muted') {
        // 전투를 멈추고 재생 (다시 하려면 라운드 버튼)
        state.mode = 'idle';
        if (state.trk) state.trk.stopAt = state.ctx.currentTime;
        ov();
        jd('⏸ 전투 정지: 루프 확인 중 (라운드 버튼으로 다시 시작)', 'm');
        render();
      }
      const spec = getStemLoopSpec(r, 60 / activeBpm(r));
      if (from == null && seam) from = Math.max(spec.loopStart, spec.loopEnd - 4);
      let lastN = 0, flashUntil = 0;
      tapNote[r] = null;
      lpPaused[r] = null;
      setPauseBtn(r, false);
      startLoopPreview(r, from, {
        all: $('lpall_' + r).checked,
        metro: $('lpmet_' + r).checked,
        isDouble: bar => isDblBar(r, bar),
        onTick: ({ pos, n, spec: sp }) => {
          if (n !== lastN) {
            lastN = n;
            flashUntil = performance.now() + 700;
          }
          const fl = performance.now() < flashUntil ? '  ↺ 루프 이음매!' : '';
          const tn = tapNote[r] && performance.now() < tapNote[r].until ? '  ' + tapNote[r].text : '';
          st.textContent = '▶ ' + pos.toFixed(2) + 's · 루프 ' + sp.loopStart.toFixed(2) + '~' + sp.loopEnd.toFixed(2) + 's (' +
            Math.round((sp.loopEnd - sp.loopStart) / (60 / activeBpm(r))) + '박) · 반복 ' + n + '회' + fl + tn;
          st.classList.toggle('lp-flash', !!(fl || tn));
          showReadout(r, pos, false);
        },
        onStop: () => {
          if (lpPaused[r] != null) return; // 일시정지는 따로 표시
          st.textContent = '정지';
          st.classList.remove('lp-flash');
          showReadout(r, null, false);
        }
      });
    };
    $('lpplay_' + r).onclick = e => { e.currentTarget.blur(); lpStart(false); };
    $('lpseam_' + r).onclick = e => { e.currentTarget.blur(); lpStart(true); };
    $('lpstop_' + r).onclick = e => {
      e.currentTarget.blur();
      lpPaused[r] = null;
      setPauseBtn(r, false);
      stopLoopPreview();
      showReadout(r, null, false);
      $('lpstat_' + r).textContent = '정지';
    };
    lpToggle[r] = () => {
      if (loopPreviewRound() === r) {
        // 일시정지: 지금 들리는 위치를 기억하고 멈춤
        const pos = loopPreviewHeardPos();
        lpPaused[r] = pos;
        stopLoopPreview();
        setPauseBtn(r, true);
        showPaused(r);
      } else if (lpPaused[r] != null) {
        lpStart(false, lpPaused[r]); // 멈춘 자리에서 다시 재생
      } else {
        lpStart(false);
      }
    };
    $('lppause_' + r).onclick = e => { e.currentTarget.blur(); lpToggle[r](); };
    // 1마디씩 옮기기: 재생 중이면 그 위치에서 다시 재생, 일시정지 중이면 위치만 옮김
    const stepBar = k => {
      const bar = 4 * 60 / activeBpm(r);
      const playing = loopPreviewRound() === r;
      const cur = playing ? loopPreviewHeardPos() : lpPaused[r];
      if (cur == null) return;
      const start = startPos(r);
      // 지금 마디의 첫 박으로 맞춘 뒤 k마디 이동 (마디 경계에 딱 맞게)
      const b0 = Math.floor((cur - start) / bar + 1e-3);
      const np = Math.max(0, start + (b0 + k) * bar);
      if (playing) lpStart(false, np);
      else {
        lpPaused[r] = np;
        showPaused(r);
      }
    };
    $('lpprev_' + r).onclick = e => { e.currentTarget.blur(); stepBar(-1); };
    $('lpnext_' + r).onclick = e => { e.currentTarget.blur(); stepBar(1); };    // 누르는 순간(pointerdown)을 쓴다: click은 손을 뗄 때라 늦다
    $('lptap_' + r).onpointerdown = e => {
      e.preventDefault();
      tapStart(r, e.timeStamp);
    };
    $('lpps_' + r).onpointerdown = e => {
      e.preventDefault();
      tapPlayerStart(r);
    };
    $('lpmet_' + r).onchange = e => { e.target.blur(); if (loopPreviewRound() === r) setLoopPreviewMetro(e.target.checked); };
    $('lpall_' + r).onchange = e => { e.target.blur(); if (loopPreviewRound() === r) setLoopPreviewLayers(e.target.checked); };

    [0, 1, 2, 3, 4, 5].forEach(l => {
      $('stfile_' + r + '_' + l).onchange = async e => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        ensureAudioFn();
        const arr = await f.arrayBuffer();
        const decoded = await state.ctx.decodeAudioData(arr);
        state.roundStems[r].bufs[l] = decoded;
        state.roundStems[r].names[l] = f.name;
        $('stname_' + r + '_' + l).textContent = f.name;
        initDefaultLoopBounds(r, decoded.duration);
        if (state.si === r) {
          setMus(state.mlvl);
          if (state.mode === 'battle') startBattle();
          else render();
        }
      };
    });
  });
}
