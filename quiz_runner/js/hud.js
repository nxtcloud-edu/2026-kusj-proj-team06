/* HUD text, toasts, gauge, game events, start and result screens. */
/* ---------- HUD / flow ---------- */
function setQuestion(g, pop) {
  if (g.type === 'ox') { $('question').textContent = g.text; var hint = document.createElement('small'); hint.textContent = '← ' + g.opts[0] + ' / ' + g.opts[2] + ' →'; $('question').appendChild(hint); }
  else $('question').textContent = g.text;
  $('question').className = (pop ? 'pop ' : '') + (g.text.length > 22 ? 'long' : '');
  void $('question').offsetWidth;
  $('qn').textContent = (g.i + 1) + '번째 문';
}
function toast(msg, cls, sub) {
  var t = $('toast'); t.textContent = msg;
  if (sub) { var d = document.createElement('div'); d.className = 'sub'; d.textContent = '힌트: ' + sub; t.appendChild(d); }
  t.className = 'show ' + cls;
  clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.className = ''; }, sub ? 3800 : 1300);
}
function updateGauge() {
  var f = S.energy / S.cfg.slowMax;
  $('gfill').style.width = Math.round(f * 100) + '%';
  $('gauge').className = (S.slowActive ? 'active ' : '') + (S.slowLock ? 'locked ' : '') + (rt - refillT < 0.7 ? 'refill' : '');
}
function handleEvents() {
  var evs = S.events; S.events = [];
  evs.forEach(function (e) {
    if (e.type === 'lane') { var cg = S.gates[S.cursor]; if (cg && cg.type === 'ox') SFX.turn(); else SFX.lane(); }
    else if (e.type === 'action') { if (e.data === 'slide') SFX.slideStart(); else SFX.throwFist(); }
    else if (e.type === 'smash') { SFX.punch(); SFX.crash(); shake = 0.3; flash = { c: '#fff3a0', t: S.t }; }
    else if (e.type === 'refill') { refillT = rt; SFX.refill(); }
    else if (e.type === 'slowOn') SFX.slowOn();
    else if (e.type === 'slowOff') SFX.slowOff();
    else if (e.type === 'door') {
      var g = e.data, res = g.result;
      $('sc').textContent = '점수 ' + S.score;
      $('question').classList.add('answered');
      if (res.correct) {
        SFX.ok(); shake = 0.25; flash = { c: '#40ff80', t: S.t }; toast('정답! +1', 'ok');
      } else {
        SFX.thud(); SFX.ouch(); shake = 0.6; flash = { c: '#ff4040', t: S.t };
        injury = { type: res.reason === 'wrong' ? res.action : 'charge', t: S.t };
        toast(res.reason === 'divider' ? '갈림길에서 방향을 못 골랐어요! 쾅!' : '쾅! 정답은 ' + optLabel(g.answer), 'bad');
      }
    }
    else if (e.type === 'question') setQuestion(e.data, true);
    else if (e.type === 'done') { SFX.over(); showResult(); }
  });
}
function bestScore(score) {
  var best = 0;
  try { best = +localStorage.getItem('brainRunnerBest') || 0; if (score > best) { best = score; localStorage.setItem('brainRunnerBest', best); } }
  catch (e) { best = Math.max(best, score); }
  return best;
}
var REASON_TXT = { wrong: '오답', noaction: '문을 못 깼어요(타이밍!)', divider: '방향을 못 골랐어요' };
function showResult() {
  rememberGame();
  var tier = Core.rank(S.score), best = bestScore(S.score), out = S.outcome === 'out';
  var ladder = Core.TIERS.slice().reverse().map(function (t) {
    var hi = Core.TIERS.filter(function (o) { return o.min > t.min; }).map(function (o) { return o.min; });
    var range = hi.length ? t.min + '~' + (Math.min.apply(null, hi) - 1) : t.min + '+';
    return '<span class="rung' + (t.id === tier.id ? ' on' : '') + '">' + t.name + ' <small>' + range + '</small></span>';
  }).join('');
  var rows = S.gates.filter(function (g) { return g.result; }).map(function (g) {
    var ok = g.result.correct;
    return '<li><span class="tag ' + (ok ? 'ok' : 'no') + '">' + (ok ? '정답' : '오답') + '</span> ' + (g.i + 1) + '. ' + g.text + ' → <b>' + optLabel(g.answer) + '</b>' +
      (ok ? '' : ' <small style="opacity:.8">(' + REASON_TXT[g.result.reason] + ')</small>') +
      (g.explain ? '<br><small>힌트: ' + g.explain + '</small>' : '') + '</li>';
  }).join('');
  var head = '<p style="font-size:1.15em;font-weight:700;color:#ff9a9a">' + S.cursor + '번째 문에 부딪혀 쓰러졌어요!</p>';
  $('card').innerHTML = '<h1>당신은 ' + tier.name + '!</h1>' + head + '<p style="font-weight:700;color:#ffe066">' + tier.msg + '</p>' +
    '<div class="score">' + S.score + '<span style="font-size:.4em"> 문 돌파</span></div>' +
    '<div style="margin:4px 0">' + ladder + '</div>' +
    '<ul>' + rows + '</ul>' +
    '<p style="opacity:.7">최고 기록 ' + best + '점</p><button class="go" id="again">다시 달리기</button>';
  $('overlay').classList.remove('hidden'); var ul = $('card').querySelector('ul'); if (ul) ul.scrollTop = 0; doneAt = performance.now(); $('again').onclick = begin;
}
function showReady() {
  $('card').innerHTML = '<h1>브레인 러너</h1>' +
    '<p style="font-size:min(3.4vw,22px);font-weight:800">정답 문을 부수고 집까지 달려라!<br><span style="color:#ff8a8a">한 번 부딪히면 끝</span></p>' +
    '<p class="keys" style="line-height:2.1;font-size:min(3vw,18px)">' +
    '<span>←</span><span>→</span> 이동<br>' +
    '<span>S</span> 꾹 누르면 브레인 악셀 (시간 느리게)<br><small style="opacity:.8">문을 하나 통과할 때마다 가득 충전돼요</small></p>' +
    '<button class="go" id="go">시작</button>';
  $('overlay').classList.remove('hidden'); $('go').onclick = begin;
}
// Questions from the last RECENT_GAMES games are kept (also across page reloads) so a new game starts with different ones.
var RECENT_GAMES = 3, RECENT_KEY = 'brainRunnerRecent';
function recentGames() { try { return JSON.parse(localStorage.getItem(RECENT_KEY)) || []; } catch (e) { return []; } }
var recentMem = recentGames();
function rememberGame() {
  var asked = S.gates.filter(function (g) { return g.i < S.cursor; }).map(function (g) { return g.text; });
  if (!asked.length) return;
  recentMem = recentMem.concat([asked]).slice(-RECENT_GAMES);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(recentMem)); } catch (e) { }
}
function newRun() { S = Core.newGame(null, [].concat.apply([], recentMem)); oxCount = -1; }
function begin() {
  audioInit(); newRun(); visX = 0; flash = { c: '', t: -9 }; shake = 0; injury = null; wantSlow = false;
  Core.start(S);
  $('overlay').classList.add('hidden'); $('sc').textContent = '점수 0'; $('toast').className = '';
  setQuestion(S.gates[0], true); stepAcc = 0;
}
