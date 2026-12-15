import { $, C, PEN, PAS, S, PL, PRE, CUR, NP, TH, LN, comboMul, stageLabel } from '../config.js';
import { updateDeckUI } from './deck.js';
import { state, getPreviewDamage, intro, hasAnyStem, hasCustomFinale, getActiveChart, activeBpm, noteCycle, patternRound, enemyBeatsOf, isEnemyBeat, strikeCount } from '../state.js';
import { chartOccurrences, isDoubleBeat, doubleStateOf } from '../game/timing.js';
import { setEnemyAnim } from '../stage/enemyAnim.js';
import { isDefaultSlots, slotKeyCap, slotKeyName } from '../keys.js';
/* 안내 문구의 카드 키 이름: 기본이면 '숫자키', 바꿨으면 '지정한 키' */
const KW = () => (isDefaultSlots() ? '숫자키' : '지정한 키');
const KR = () => (isDefaultSlots() ? '숫자키(1~0)' : '지정한 키(' + slotKeyName(0) + '~' + slotKeyName(9) + ')');

export function jd(t, k) {
  const e = $('judge');
  e.textContent = t;
  e.className = k;
  e.style.animation = 'none';
  void e.offsetWidth;
  e.style.animation = k === 'p' ? 'pk .24s ease-out' : (k === 'g' || k === 'n') ? 'pk2 .16s ease-out' : (k === 'x' || k === 'b') ? 'pk3 .2s ease-out' : '';
}

export function pop(t) {
  const e = document.createElement('span');
  e.className = 'pop';
  e.textContent = t;
  $('en').appendChild(e);
  setTimeout(() => e.remove(), 900);
}

export function ov(h) {
  const o = $('ov');
  if (h) {
    o.firstElementChild.innerHTML = h;
    o.classList.add('show');
  } else {
    o.classList.remove('show');
    if (document.activeElement) document.activeElement.blur();
  }
}

export function setMus(l) {
  if (l < 0) {
    $('mus').textContent = '♪ 사운드 ▯▯▯▯▯ 무음 (L5만 재생) · 박자에 맞춰 치면 L0 복귀';
    return;
  }
  const nx = TH[l + 1];
  const chart = getActiveChart();
  const chartTag = chart ? ' · 📋채보(' + chart.notes.length + '노트)' : '';
  const finTag = hasCustomFinale(state.si) ? ' · 피날레전용음원 장착' : '';
  const modeTag = hasAnyStem(state.si) && state.stemLoop ? '[루프 ' + state.stemLoop.loopStart.toFixed(1) + '~' + state.stemLoop.loopEnd.toFixed(1) + 's] ' : '';
  const sfxTag = ' · 효과음 ' + Math.round(state.sfxGainVal * 100) + '%';
  const gdTag = state.guideGainVal > 0 ? ' · 가이드드럼 ' + Math.round(state.guideGainVal * 100) + '%' : '';
  $('mus').textContent = '♪ ' + modeTag + '사운드 ' + '▮'.repeat(l + 1) + '▯'.repeat(4 - l) + ' ' + LN[l] + (nx ? ' · 다음 레이어 콤보 ' + nx : ' · 풀 편성!') + chartTag + sfxTag + gdTag + finTag;
}

export const rsHtml = () => '<span class="rs">' + S.map((s, i) => '<button onmousedown="event.preventDefault()" onclick="boot(' + i + ')" title="' + s.e + ' · ' + s.g + ' · ' + s.bpm + ' BPM' + ' · HP ' + s.hp + '">' + s.n.replace('/2', '') + '</button>').join('') + '</span>';

export function phase() {
  if (state.mode === 'muted') return ['fin', '💥 적 치명타! 음악 정지 — 보상 카드를 고르면 피날레와 함께 적이 쓰러집니다'];
  if (state.mode === 'finale') return ['fin', (state.previewingRound >= 0 ? '🎧 [미리듣기] 라운드 ' + (state.previewingRound + 1) + ' 피날레 연출 테스트 중…' : '🎷 피날레 연주 중! ' + S[state.si].e + ' 격파 연출 진행 중…')];
  if (state.mode !== 'battle') return ['intro', '♪ 대기 중 (피날레 미리듣기는 언제든 바로 테스트할 수 있습니다)'];
  const L = state.lastL, o = state.trk.off;
  const pre = state.trk.pre || 0;
  const U = state.trk.noteCycle ? '노트' : '박'; // 노트 사이클 모드(스테이지 2)는 단계 = 노트
  const cyName = pre ? '연습 사이클' : '준비 사이클';
  if (L < 0 && state.trk.customOff) return ['intro', '🎧 ' + S[state.si].n + ' 곧 시작: 준비 페이즈 ' + o + U + ' (조작 불가·무적). 음악을 들어보세요'];
  if (L < 0) return o ? ['intro', pre ? '🎧 곧 시작: 준비와 연습 (조작 불가·무적). 음악을 들어보세요' : '🎧 ' + S[state.si].n + ' 곧 시작: 준비 사이클 (조작 불가·무적). 새 박자를 들어보세요'] : ['prep', '⏳ ' + S[state.si].n + ' 곧 시작 · 카드를 미리 골라 두세요'];
  if (L < o && state.trk.customOff) {
    // 곡마다 정한 플레이어 시작 박까지 준비 페이즈
    return ['intro', '🎧 준비 페이즈 ' + (L + 1) + '/' + o + U + ' · 조작 불가·무적 — ' + (o + 1) + U + '째부터 플레이어 차례'];
  }
  if (L < o) {
    if (L < pre) return ['intro', '📖 준비 ' + (L + 1) + '/' + pre + U + ' (게임 처음 한 번뿐) · 패와 카드 설명을 읽어보세요 (조작 불가·무적)'];
    const q = (L - pre) % state.CY;
    return ['intro', '🎧 ' + cyName + ' ' + (q + 1) + '/' + state.CY + U + ' · 조작 불가·무적 — ' + (q < PL ? '플레이어 차례 구경' : '적 차례 구경')];
  }
  const p = (L - o) % state.CY;
  const chart = getActiveChart();
  const cHint = chart ? ' [📋 채보 노트 타이밍]' : '';
  const eb = enemyBeatsOf(Math.floor((L - o) / state.CY));
  if (eb) {
    // 적 공격 패턴 라운드: 적 박 위치가 사이클마다 바뀜
    if (eb.includes(p)) return ['enemy', '⚔ 적 공격! 헛박 ' + strikeCount() + '장 · 헛박 카드도 박자에 맞춰 내서 치우세요'];
    const k = p - eb.filter(x => x < p).length;
    return ['play', '▶ 플레이어 ' + (k + 1) + '/' + PL + U + ' · 박자에 맞춰 ' + KW() + ' · 다음 적 공격: ' +
      (eb.find(x => x > p) != null ? (eb.find(x => x > p) - p) + U + ' 뒤' : '다음 사이클') + cHint];
  }
  if (p < PL) return ['play', '▶ 플레이어 ' + (p + 1) + '/' + PL + U + ' · 박자에 맞춰 ' + KW() + cHint];
  return ['enemy', '⚔ 적 차례 ' + (p - PL + 1) + '/' + state.EB + U + ' · 내 패는 보관 중(' + (state.stash ? state.stash.filter(Boolean).length : 0) + '장). 헛박 카드를 박자에 맞춰 지우세요'];
}

export function detail() {
  const o = state.hand.map((c, i) => c ? i : -1).filter(i => i >= 0);
  let i = -1, spot = -1;
  if (o.length && state.mode === 'battle' && intro()) {
    const q = Math.max(0, state.lastL) * o.length / state.trk.off | 0;
    spot = o[Math.min(o.length - 1, q)];
    i = spot;
  }
  if (i < 0) return [
    state.mode === 'battle' && state.trk && !patternRound() && isEnemyBeat(state.lastL)
      ? '<b>적이 꽂은 헛박 카드</b> <small>· 헛박 카드의 ' + KW() + '를 박자에 맞춰 눌러 삭제. 못 지운 카드는 내 패가 돌아올 때 남습니다.</small>'
      : '<small>박자에 맞춰 ' + KR() + '를 누르면 해당 슬롯의 카드를 즉시 사용합니다.</small>',
    -1
  ];
  const d = C[state.hand[i]];
  return ['<b>' + d.n + '</b> <small>· ' + d.t + '</small><br>' + d.x, spot];
}

/* 적 체력바 3겹 (index.html #hpbar): 어두운 배경 / 노란 예약 게이지(#hpy = 지금 실제 HP) / 초록 예상 잔여 게이지(#hpb = HP − getPreviewDamage()).
   render()마다 다시 계산하므로 판정 성공(play)이면 초록이 줄고, Miss로 콤보가 0이 되면 줄어든 예상 피해만큼 다시 차오른다.
   예상 잔여가 0 이하면 .lethal = 붉게 점멸 */
export function updateHpBar() {
  const bar = $('hpbar'), y = $('hpy'), g = $('hpb');
  if (!bar || !y || !g) return;
  const max = state.maxHp, hp = Math.max(0, state.hp), pre = getPreviewDamage();
  const pct = v => (max ? Math.max(0, Math.min(1, v / max)) * 100 : 0) + '%';
  y.style.width = pct(hp);
  g.style.width = pct(hp - pre);
  bar.classList.toggle('lethal', pre > 0 && hp > 0 && hp - pre <= 0);
}

/* 사이클 정산으로 실제 HP가 깎인 순간 (battle.js settle → 'hp-settle'): 깎인 구간(노란 예약 자리)에 하얀 섬광을 띄우고 사라지게 */
window.addEventListener('hp-settle', e => {
  updateHpBar();
  const fx = $('hpfx'), d = e.detail || {};
  if (!fx || !d.max || !(d.before > d.after)) return;
  fx.style.left = Math.max(0, d.after / d.max * 100) + '%';
  fx.style.width = Math.min(100, (Math.min(d.before, d.max) - d.after) / d.max * 100) + '%';
  fx.classList.remove('on');
  void fx.offsetWidth; // 애니메이션 다시 시작
  fx.classList.add('on');
});

export function render() {
  document.querySelectorAll('#rsbar button').forEach((b, k) => b.classList.toggle('cur', k === state.si));
  const activeR = state.previewingRound >= 0 ? state.previewingRound : state.si;
  const s = S[activeR] || S[0], m = comboMul(state.combo), n = state.hand.filter(Boolean).length, bpm = activeBpm(activeR);
  const chartTag = state.roundStems[activeR]?.chart ? ' · 📋채보' : '';
  $('sname').textContent = stageLabel() + ' · ' + s.n + ' / ' + (hasAnyStem(activeR) ? '멀티스템 R' + (activeR + 1) : s.g) + ' ' + bpm + ' BPM' + chartTag;

  const enBox = $('en'), enFig = $('enfig'), enTag = $('entag');
  enBox.classList.toggle('cracked', state.mode === 'muted');
  enBox.classList.toggle('defeating', state.mode === 'finale');
  enFig.textContent = s.e;
  // 적 그림(라운드 데이터 sprite): 있으면 머리·몸통 모양 대신 그 그림을 세운다
  const spr = $('enspr');
  if (spr) {
    const an = $('enanim');
    // 모션 시트(anim)가 있으면 움직이는 캔버스, 없으면 그림 한 장(sprite)
    if (s.anim && an) { spr.hidden = true; an.hidden = false; setEnemyAnim(s.anim, an); }
    else {
      if (an) an.hidden = true;
      setEnemyAnim(null);
      if (s.sprite) { if (spr.getAttribute('src') !== s.sprite) spr.src = s.sprite; spr.alt = s.e; spr.hidden = false; }
      else spr.hidden = true;
    }
    enBox.classList.toggle('sprite', !!(s.sprite || s.anim));
    enBox.classList.toggle('anim', !!s.anim);
  }
  if (state.mode === 'muted') enTag.textContent = '빈사 (뮤트)';
  else if (state.mode === 'finale') enTag.textContent = state.previewingRound >= 0 ? '격파 미리듣기!' : '격파!';
  else if (intro()) enTag.textContent = '무적';
  else enTag.textContent = '전투 중';

  $('ename').textContent = s.e; // 이름만 (무적·치명타·격파 같은 상태 글은 붙이지 않음)
  $('einfo').textContent = 'HP ' + state.hp + '/' + state.maxHp;
  updateHpBar();
  $('atk').textContent = (patternRound()
    ? '적 공격 패턴: 사이클(12박)마다 적 박 4번, 적 박마다 헛박 ' + strikeCount() + '장 (첫 사이클 마지막 4박 → 다음 사이클 2박 간격 → 이후 무작위), 쌓인 피해는 사이클 첫 박에 정산, 방해 카드 ' + s.pn + '장/사이클'
    : state.EB ? '적 차례: 내 패를 비우고 헛박 ' + NP + '장 삽입, 방해 카드 ' + s.pn + '장/턴 덱에 섞임' + ($('nodis').checked ? '(불협화음 제외)' : '') : '적 차례 없음: 플레이어 ' + PL + '박마다 쌓인 피해를 정산합니다') + (state.buff ? ', 카운트인 +' + state.buff : '');
  $('calc').innerHTML = '쌓인 피해 <b>' + state.pending + '</b> × 배율 <b>' + m.toFixed(1) + '</b> = 정산 예상 <b>' + getPreviewDamage() + '</b>';

  const ph = phase();
  $('phase').className = ph[0];
  $('phase').textContent = ph[1];
  $('cnt').innerHTML = '콤보 ' + state.combo + ', 패 <b style="color:' + (n >= 8 ? 'var(--warn)' : 'inherit') + '">' + n + '/10</b>';
  if (state.sel != null && !state.hand[state.sel]) state.sel = null;
  const dt = detail();
  $('pas').innerHTML = '<b>자동 패시브</b> 완벽 연속 <b>' + state.sp + '</b> · 좋음 이상 연속 <b>' + state.sg + '</b><br>' + PAS.map(q => q.n + ' [' + (q.k === 'g' ? '좋음' : '완벽') + ' 연속 ' + ((q.k === 'g' ? state.sg : state.sp) % q.need) + '/' + q.need + ' → ' + q.t + ']').join('  ');
  $('dt').innerHTML = dt[0];
  $('hand').innerHTML = state.hand.map((c, i) => {
    const sc = (dt[1] === i ? ' spot' : '');
    if (!c) return '<div class="sl em' + sc + '"><u>' + slotKeyCap(i) + '</u></div>';
    const d = C[c];
    return '<div class="sl' + (c === 'noise' || PEN(c) ? ' nz' : '') + sc + '" data-c="' + c + '"><u>' + slotKeyCap(i) + '</u><b>' + d.n + '</b><em>' + d.t + '</em></div>';
  }).join('');
  updateDeckUI();
}

/* 채보 트랙: 전투 사이클 하나(CY박) 구간 [Tc, Tc + cycDur)에 들어오는 채보 노트만 점으로 찍는다.
   채보 루프가 사이클보다 길면(osu! 맵 등 곡 전체) 사이클마다 다음 구간의 노트로 바뀐다.
   노트마다 data-k = "루프 회차:노트 번호" (판정 기록 chartHits와 같은 키) */
export function drawChartWindow(lpA, cycDur) {
  const box = $('ctdots'), chart = getActiveChart();
  if (!box || !chart || !lpA) return;
  const L = lpA.loopDur, absA = lpA.cyc * L + lpA.relSec, absB = absA + cycDur;
  const plFrac = PL / state.CY;
  let h = '', count = 0;
  for (let c = Math.floor(absA / L); c <= Math.floor(absB / L); c++) {
    for (const n of chart.notes) {
      const abs = c * L + n.relSec;
      if (abs < absA - 1e-6 || abs >= absB - 1e-6) continue;
      const f = (abs - absA) / cycDur, key = c + ':' + n.idx;
      const cls = 'ct-note' + (n.type === 'accent' ? ' acc' : '') + (state.EB > 0 && f >= plFrac ? ' en-n' : '') + (state.chartHits.has(key) ? ' hit' : '');
      h += '<i class="' + cls + '" data-k="' + key + '" style="left:' + Math.max(1, Math.min(99, f * 100)).toFixed(2) + '%"></i>';
      count++;
    }
  }
  box.innerHTML = h;
  const lbl = document.querySelector('#track .ct-zone-pl .ct-lbl');
  if (lbl) lbl.textContent = 'PLAYER (이번 사이클 ' + count + '노트)';
}

/* ===== 가로 타이밍 미터 =====
   모든 라운드에 표시. 가운데 원 = 타격 지점. 노트(채보가 있으면 채보 노트, 없으면 BPM 박마다 1개)가 양쪽 끝에서 가운데로 모여 원에 닿는 순간이 칠 타이밍.
   원 주변 띠 = 판정 폭 (진한 띠 Perfect ±50ms, 옅은 띠 Bad ±160ms). 플레이어 차례 노트는 청록, 적 차례(헛박 지우기)는 주황,
   준비 페이즈 노트는 없음(첫 노트는 준비 중에 미리 날아옴), 강박은 크고 분홍. 친 노트는 사라지고, 놓친 노트는 원을 지나 흐려진다. 세로 눈금 = 박 */
export const METER_AHEAD = 2.0; // 가운데에서 양쪽 끝까지 보이는 시간(초) (확대 전 기준)
export const METER_SCALE = 1.6; // 미터 내부(노트·타격 원·판정 띠·눈금) 확대 배율. 확대한 만큼 양쪽 끝이 잘려 실제로 보이는 시간은 2 ÷ 1.6 ≈ 1.25초
/* 미터에 그릴 내용 (캔버스 미터와 도트 UI(stage/pxui.js)가 함께 쓴다).
   { show, notes: [{ dt, type: 'normal'|'half'|'accent', enemy }], ticks: [{ dt, four }], flash: { a 0~1, perfect } }
   dt = 노트(눈금) 시각 − 지금(초). 준비 페이즈 노트는 넣지 않는다 */
export let meterModel = { show: false, notes: [], ticks: [], flash: { a: 0, perfect: false } };
function buildMeterModel(now) {
  const show = !!(state.trk && (state.mode === 'battle' || state.mode === 'muted'));
  const M = { show, notes: [], ticks: [], flash: { a: 0, perfect: false } };
  if (!show) return M;
  const chart = getActiveChart(), d = state.trk.dur, t0 = state.trk.t0;
  for (let b = Math.ceil((now - t0) / d); ; b++) {
    const dt = t0 + b * d - now;
    if (dt > METER_AHEAD + 0.05) break;
    if (dt >= 0) M.ticks.push({ dt, four: b % 4 === 0 });
  }
  const nc = !!state.trk.noteCycle, off = state.trk.off;
  const phaseOf = o => {
    const step = o.step != null ? o.step : nc && o.serial != null ? o.serial - (state.trk.n0 || 0) : Math.round((o.t - t0) / d);
    if (step < off) return 'intro';
    // 더블 타임 구간은 적이 반 박마다 공격하므로 노트를 모두 주황(적 차례 색)으로
    if (doubleStateOf(step) === 'in') return 'enemy';
    return isEnemyBeat(step) ? 'enemy' : 'play';
  };
  let notes;
  if (chart) {
    notes = chartOccurrences(now - 0.4, now + METER_AHEAD).filter(o => !state.chartHits.has(o.c + ':' + o.idx));
  } else {
    // 채보 없음: 박 n(전투 시작 t0 + n × 박 길이)마다 노트 1개. 판정(timing.js 기본 정박 판정)과 같은 격자
    // 더블 타임 구간(isDoubleBeat)의 박은 반 박 뒤에 작은 노트가 하나 더. 키 = 반 박 단위 번호 (timing.js와 같음)
    notes = [];
    for (let b = Math.max(0, Math.ceil((now - 0.9 - t0) / d)); t0 + b * d <= now + METER_AHEAD; b++) {
      if (!state.beatHits.has(2 * b)) notes.push({ t: t0 + b * d, step: b, type: 'normal' });
      if (isDoubleBeat(b) && !state.beatHits.has(2 * b + 1)) notes.push({ t: t0 + (b + 0.5) * d, step: b, type: 'half' });
    }
    notes = notes.filter(o => o.t >= now - 0.4);
  }
  // 준비 페이즈(준비 박·연습·준비 사이클)의 노트는 넣지 않는다. 준비가 끝난 뒤 첫 노트(예: 13박째)는
  // METER_AHEAD초 앞부터 보이므로, 준비 중에 날아오는 속도를 보고 대비할 수 있다
  for (const o of notes) {
    const ph = phaseOf(o);
    if (ph === 'intro') continue;
    M.notes.push({ dt: o.t - now, type: o.type === 'accent' ? 'accent' : o.type === 'half' ? 'half' : 'normal', enemy: ph === 'enemy' });
  }
  const fl = state.meterFlash;
  if (fl) M.flash = { a: Math.max(0, 1 - (performance.now() - fl.at) / 180), perfect: fl.g === 'p' };
  return M;
}

export function drawMeter(now) {
  meterModel = buildMeterModel(now);
  const cv = $('meter');
  if (!cv) return;
  const M = meterModel;
  cv.style.display = M.show ? 'block' : 'none';
  // 도트 UI(모든 스테이지 공통, stage/pxui.js)가 미터를 그리므로 캔버스 미터는 그리지 않는다 (자리만 차지)
  if (!M.show || document.body.classList.contains('pxui-on')) return;
  const dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
  }
  const g = cv.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  // 타격 지점 = 가운데. 노트는 양쪽 끝에서 가운데로 모여든다 (같은 노트를 왼쪽·오른쪽에 하나씩)
  const cx = w / 2, y = h / 2, pxs = (cx - 12) / METER_AHEAD;
  // 내부 UI 확대: 캔버스(컨테이너) 크기는 그대로 두고 가운데(타격 지점)를 기준으로 METER_SCALE배 키운다. 넘친 부분은 캔버스 밖이라 잘린다
  g.translate(cx, y);
  g.scale(METER_SCALE, METER_SCALE);
  g.translate(-cx, -y);
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || '#888';
  const cCy = css('--cy'), cWarn = css('--warn'), cHot = css('--hot'), cLine = css('--line'), cMut = css('--mut');
  g.fillStyle = cLine;
  g.fillRect(0, y - 1, w, 2);
  g.globalAlpha = 0.16;
  g.fillStyle = cCy;
  g.fillRect(cx - 0.16 * pxs, 4, 0.32 * pxs, h - 8);
  g.globalAlpha = 0.32;
  g.fillRect(cx - 0.05 * pxs, 4, 0.1 * pxs, h - 8);
  g.fillStyle = cMut;
  for (const t of M.ticks) {
    g.globalAlpha = t.four ? 0.5 : 0.22;
    for (const sx of [-1, 1]) g.fillRect(Math.round(cx + sx * t.dt * pxs), t.four ? 6 : 12, 1, t.four ? h - 12 : h - 24);
  }
  for (const o of M.notes) {
    const dt = o.dt, acc = o.type === 'accent', late = dt < -0.16, k = dt >= 0 ? 1 : Math.max(0, 1 + dt / 0.4);
    g.globalAlpha = late ? Math.max(0, 0.5 + dt) : 1;
    g.fillStyle = acc ? cHot : o.enemy ? cWarn : cCy;
    const r = (acc ? 9 : o.type === 'half' ? 5 : 7) * (dt >= 0 ? 1 : 0.5 + 0.5 * k);
    g.lineWidth = acc ? 2.5 : 1.5;
    g.strokeStyle = acc ? '#ffd43b' : '#ffffff';
    for (const sx of dt > 0 ? [-1, 1] : [0]) {
      g.beginPath();
      g.arc(cx + sx * dt * pxs, y, r, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
  }
  g.globalAlpha = 1;
  const fa = M.flash.a;
  g.lineWidth = 3;
  g.strokeStyle = fa > 0 ? (M.flash.perfect ? cHot : cCy) : cHot;
  g.beginPath();
  g.arc(cx, y, 13 + fa * 6, 0, Math.PI * 2);
  g.stroke();
}
/* 박자 트랙 12칸을 이번 사이클의 적 박 위치(enemy = [p, …])로 다시 칠한다 (적 공격 패턴 라운드).
   플레이어 칸은 1~8 번호, 적 칸은 "적" */
export function paintTrack(enemy) {
  const tr = $('track');
  if (!tr || !enemy || tr.classList.contains('chart-mode')) return;
  let k = 0;
  [...tr.children].forEach((cell, i) => {
    const en = enemy.includes(i);
    cell.classList.toggle('en2', en);
    cell.textContent = en ? '적' : String(++k);
  });
}

export function buildTrack() {
  const tr = $('track');
  const chart = getActiveChart();
  if (chart && !noteCycle()) {
    tr.className = 'track chart-mode';
    const plPct = (PL / state.CY) * 100;
    const enPct = (state.EB / state.CY) * 100;
    tr.innerHTML =
      '<div class="ct-zone-pl" style="width:' + plPct + '%"><span class="ct-lbl" style="left:0;color:var(--cy)">PLAYER</span></div>' +
      (state.EB > 0 ? '<div class="ct-zone-en" style="width:' + enPct + '%"><span class="ct-lbl" style="right:0;color:var(--warn)">ENEMY</span></div>' : '') +
      '<div id="ctdots"></div>' +
      '<div class="ct-cur" id="ctcur" style="left:0%"></div>';
    state.chartWinKey = null; // 다음 프레임에 현재 사이클의 노트를 그림
    return;
  }
  tr.className = 'track';
  tr.innerHTML = Array.from({ length: state.CY }, (_, i) => '<div class="' + (i >= PL ? 'en2' : '') + '">' + (i >= PL ? '적' : i + 1) + '</div>').join('');
}