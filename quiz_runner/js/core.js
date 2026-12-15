/* Game rules with no drawing: gates, lanes, auto punch, speed, Brain Accel, scoring. Uses js/questions.js. */
var Core = (function () {
  var POOLS = { easy: EASY_Q, normal: NORMAL_Q, hard: HARD_Q };
  var OXPOOLS = { easy: EASY_OX, normal: NORMAL_OX, hard: HARD_OX };
  var QUESTIONS = NORMAL_Q;
  var CFG = {
    ramp: 10, v0: 18, maxMult: 1.5, spacing: 54, accel: 4, brake: 14,
    outDelay: 2.2, finishDelay: 2.4,
    punchRange: 30, autoRange: 3, fistSpeed: 80, punchCd: 0.6, slideDur: 0.75, slideCd: 0.5,
    slowScale: 0.35, slowMax: 5, regen: 0.45, relock: 0.25
  };
  // Questions get harder as the run goes on: gates 1-3 easy, 4-7 normal, 8-10 hard. Each stage has exactly one O/X fork.
  var STAGES = [ { pool: 'easy', mc: 2, ox: 1 }, { pool: 'normal', mc: 3, ox: 1 }, { pool: 'hard', mc: 2, ox: 1 } ];
  // Result titles by number of correct answers (highest min first). Add more entries here to add more titles.
  var TIERS = [
    { min: 10, id: 'univ', icon: '', name: '대학생',   msg: '어려운 문제도 척척! 두뇌가 풀가동이에요.' },
    { min: 6, id: 'high',  icon: '', name: '고등학생', msg: '실력이 쑥쑥! 조금만 더 하면 대학생이에요.' },
    { min: 3, id: 'mid',   icon: '', name: '중학생',   msg: '꽤 똑똑한데요? 조금만 더 하면 고등학생!' },
    { min: 0, id: 'elem', icon: '', name: '초등학생', msg: '기본기는 탄탄해요. 한 번 더 달려 볼까요?' }
  ];
  function rank(score) {
    for (var i = 0; i < TIERS.length; i++) if (score >= TIERS[i].min) return TIERS[i];
    return TIERS[TIERS.length - 1];
  }

  function shuffle(a, rng) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  // n is the 1-based question number. Constant for 1..3, then rises per question up to maxMult at Q10.
  function speedMult(n, maxMult) {
    maxMult = maxMult || CFG.maxMult;
    return n <= 3 ? 1 : Math.min(maxMult, 1 + (n - 3) * (maxMult - 1) / (CFG.ramp - 3));
  }

  // Endless: gates are made on demand. Questions escalate - gates 1-3 easy, 4-7 normal, 8+ hard - and one gate in
  // every block of three is an O/X fork (never the first gate, never two in a row).
  var HARD_BAND = [0.25, 0.75];   // share of the hard list (ordered easiest to hardest) the hard stage draws from
  function poolFor(i) { return i < 3 ? 'easy' : i < 7 ? 'normal' : 'hard'; }
  // Draws the next question of a pool without repeating any question already used in this run.
  // Questions asked in the last few games (s.recent) are avoided too, as long as unseen ones are left.
  // Hard stage: the middle of the hard list (HARD_BAND) comes first, then the rest of the hard list.
  // Only when every candidate has been used does the pool start over (long endless runs).
  function drawQ(s, pool, kind) {
    var key = pool + kind, deck = s.decks[key];
    if (!deck || !deck.length) {
      var full = kind === 'mc' ? POOLS[pool] : OXPOOLS[pool], band = full;
      if (pool === 'hard') band = full.slice(Math.floor(full.length * HARD_BAND[0]), Math.ceil(full.length * HARD_BAND[1]));
      var fresh = function (list) { return list.filter(function (q) { return !s.used[q.q]; }); };
      var unseen = function (list) { return fresh(list).filter(function (q) { return !s.recent[q.q]; }); };
      var src = unseen(band);
      if (!src.length) src = unseen(full);
      if (!src.length) src = fresh(band);
      if (!src.length) src = fresh(full);
      if (!src.length) { full.forEach(function (q) { delete s.used[q.q]; }); src = band; }   // everything used: start this pool over
      deck = shuffle(src, s.rng); s.decks[key] = deck;
      if (deck.length > 1 && deck[deck.length - 1].q === s.lastText) { var t = deck[0]; deck[0] = deck[deck.length - 1]; deck[deck.length - 1] = t; }
    }
    var q = deck.pop(); s.used[q.q] = true; s.lastText = q.q; return q;
  }
  function makeGate(s, i) {
    var b = Math.floor(i / 3);
    if (s.oxPos[b] === undefined) s.oxPos[b] = 1 + Math.floor(s.rng() * 2);
    var G = s.cfg.firstGate + i * s.cfg.spacing, pool = poolFor(i);
    if (i % 3 === s.oxPos[b]) {   // lane 0 = O (left branch), lane 2 = X (right branch); the middle is a divider
      var qq = drawQ(s, pool, 'ox');
      var two = qq.c ? (s.rng() < 0.5 ? qq.c : [qq.c[1], qq.c[0]]) : ['O', 'X'];   // a two-way choice or plain O/X
      return { i: i, type: 'ox', text: qq.q, opts: [two[0], null, two[1]], answer: qq.a, correct: qq.a === two[0] ? 0 : 2,
               G: G, explain: qq.e || '', result: null, passT: -99 };
    }
    var q = drawQ(s, pool, 'mc'), order = shuffle([0, 1, 2], s.rng), opts = order.map(function (k) { return q.o[k]; });
    return { i: i, type: 'mc', text: q.q, opts: opts, answer: q.o[0], correct: order.indexOf(0),
             G: G, explain: q.e || '', result: null, passT: -99 };
  }
  function ensureGates(s) { while (s.gates.length < s.cursor + 8) s.gates.push(makeGate(s, s.gates.length)); }
  // recent: optional list of question texts asked in the last few games, tried last.
  function newGame(rng, recent) {
    rng = rng || Math.random;
    var rec = {}; (recent || []).forEach(function (t) { rec[t] = true; });
    var cfg = {}; Object.keys(CFG).forEach(function (k) { cfg[k] = CFG[k]; });
    cfg.firstGate = cfg.spacing + 8;
    var s = { cfg: cfg, rng: rng, decks: {}, used: {}, recent: rec, oxPos: {}, lastText: '', phase: 'ready', t: 0, z: 0, v: cfg.v0, vTarget: cfg.v0, lane: 1,
              readyAt: 0, fist: null, slide: null, energy: cfg.slowMax, slowActive: false, slowLock: false, scale: 1,
              gates: [], cursor: 0, shown: 0, score: 0, finishAt: 0, outcome: null, events: [] };
    ensureGates(s);
    return s;
  }
  function start(s) { s.phase = 'running'; }
  function ev(s, type, data) { s.events.push({ type: type, data: data }); }

  // The lane can change right up to the moment the player reaches the door.
  function moveLane(s, dir) {
    if (s.phase !== 'running' || s.outcome) return false;
    if (s.slide) return false;                         // no steering while sliding
    var cg = s.gates[s.cursor], nl;
    if (cg && cg.type === 'ox') nl = dir < 0 ? 0 : 2;   // at a fork you steer straight to the left or right branch
    else nl = Math.max(0, Math.min(2, s.lane + dir));
    if (nl === s.lane) return false;
    s.lane = nl; ev(s, 'lane'); return true;
  }
  // Pressing A throws a fist down the current lane right now; pressing Down starts a slide right now.
  // The fist smashes the door it reaches (if the door is within range) - but only the right door breaks; a wrong door
  // holds and the hand swells. A slide breaks the right door if the player crosses it while sliding.
  function setAction(s, a) {
    if (s.phase !== 'running' || s.outcome) return false;
    var cfg = s.cfg;
    if (s.t < s.readyAt) return false;                 // an action is still playing or recharging
    if (a === 'slide') {
      s.slide = { t0: s.t }; s.readyAt = s.t + cfg.slideDur + cfg.slideCd;
      ev(s, 'action', 'slide'); return true;
    }
    if (a === 'punch') {
      var g = s.gates[s.cursor], d = g ? g.G - s.z : -1;
      var f = { t0: s.t, z0: s.z, lane: s.lane, target: false, ok: false, done: false, G: g ? g.G : 0, gate: g ? g.i : -1, tHit: 0 };
      if (g && g.brokenLane === undefined && d > 0.5 && d <= cfg.punchRange) {
        f.target = true; f.tHit = s.t + d / cfg.fistSpeed;
        f.ok = g.type === 'ox' ? s.lane === g.correct : s.lane === g.correct;   // lane 1 of a fork is the stone wall: never ok
      }
      s.fist = f; s.readyAt = s.t + cfg.punchCd;
      ev(s, 'action', 'punch'); return true;
    }
    return false;
  }
  function autoPunch(s, g, d) {
    s.fist = { t0: s.t, z0: s.z, lane: s.lane, target: true, ok: true, done: false, G: g.G, gate: g.i, tHit: s.t + d / s.cfg.fistSpeed };
    ev(s, 'action', 'punch');
  }
  function knockOut(s, g, lane, reason, action) {
    var cfg = s.cfg;
    g.result = { lane: lane, correct: false, right: lane === g.correct, action: action, reason: reason };
    g.passT = s.t;
    if (s.cursor === g.i) s.cursor++;
    ensureGates(s);
    ev(s, 'door', g);
    s.v = 0; s.vTarget = 0; s.outcome = 'out'; s.finishAt = s.t + cfg.outDelay;
  }
  function step(s, dt) {
    if (s.phase !== 'running') return;
    var cfg = s.cfg;
    s.t += dt;
    var lim = (s.outcome === 'out' ? cfg.brake : cfg.accel) * dt, dv = s.vTarget - s.v;
    s.v += Math.max(-lim, Math.min(lim, dv));
    var pz = s.z; s.z += s.v * dt;
    if (s.slide && s.t > s.slide.t0 + cfg.slideDur) s.slide = null;
    // auto punch: once the player is lined up with the right door and close enough, a fist is thrown automatically
    var ag = s.gates[s.cursor];
    if (ag && !s.outcome && !(s.fist && s.fist.gate === ag.i) && ag.brokenLane === undefined && s.lane === ag.correct && !(ag.type === 'ox' && s.lane === 1)) {
      var ad = ag.G - s.z;
      if (ad > 0.5 && ad <= cfg.autoRange) autoPunch(s, ag, ad);
    }
    // a thrown fist reaching its door
    var f = s.fist;
    if (f && f.target && !f.done && !s.outcome && s.t >= f.tHit) {
      f.done = true;
      var fg = s.gates[f.gate];
      if (fg && !fg.result) {
        if (f.ok) { fg.brokenLane = f.lane; fg.brokenT = s.t; fg.brokenAct = 'punch'; ev(s, 'smash', fg); }
        else knockOut(s, fg, f.lane, fg.type === 'ox' && f.lane === 1 ? 'divider' : 'wrong', 'punch');
      }
    }
    var g = s.gates[s.cursor];
    if (g && !s.outcome && pz < g.G && s.z >= g.G) {
      var right = s.lane === g.correct, divider = g.type === 'ox' && s.lane === 1;
      var brokenHere = g.brokenLane === s.lane, sliding = !!s.slide;
      var ok = right && !divider;      // the right door is always smashed by the auto punch
      if (ok && !brokenHere) { g.brokenLane = s.lane; g.brokenT = s.t; g.brokenAct = 'punch'; }
      var action = ok ? g.brokenAct : 'charge';
      g.result = { lane: s.lane, correct: ok, right: right, action: action,
                   reason: ok ? null : (divider ? 'divider' : right ? 'noaction' : 'wrong') };
      g.passT = s.t;
      s.cursor++;
      ensureGates(s);
      ev(s, 'door', g);
      if (!ok) {                       // one collision ends the run: the door holds and the player is knocked out
        s.z = g.G - 0.25; s.v = 0; s.vTarget = 0;
        s.outcome = 'out'; s.finishAt = s.t + cfg.outDelay;
      } else {
        s.score++;
        if (s.energy < cfg.slowMax) ev(s, 'refill');       // clearing a door recharges Brain Accel to full
        s.energy = cfg.slowMax; s.slowLock = false;
        ensureGates(s);
        s.vTarget = cfg.v0 * speedMult(s.cursor + 1, cfg.maxMult);
        s.shown = s.cursor; ev(s, 'question', s.gates[s.cursor]);
      }
    }
    if (s.finishAt && s.t >= s.finishAt) { s.phase = 'done'; ev(s, 'done'); }
  }
  // Real-time update: handles the Brain Accel gauge, then advances the game by real*scale in small steps.
  function tick(s, real, wantSlow) {
    var cfg = s.cfg, active = false;
    if (s.phase === 'running') {
      if (wantSlow && !s.outcome && !s.slowLock && s.energy > 0) active = true;
      if (active) {
        s.energy = Math.max(0, s.energy - real);
        if (s.energy <= 0) { s.slowLock = true; active = false; }
      } else s.energy = Math.min(cfg.slowMax, s.energy + cfg.regen * real);
      if (s.slowLock && s.energy >= cfg.slowMax * cfg.relock) s.slowLock = false;
    }
    if (active !== s.slowActive) { s.slowActive = active; ev(s, active ? 'slowOn' : 'slowOff'); }
    var targetScale = active ? cfg.slowScale : 1;
    s.scale += (targetScale - s.scale) * Math.min(1, real * 12);
    var dt = real * s.scale, n = Math.max(1, Math.ceil(dt / (1 / 120)));
    for (var i = 0; i < n; i++) step(s, dt / n);
  }
  return { QUESTIONS: QUESTIONS, POOLS: POOLS, OXPOOLS: OXPOOLS, CFG: CFG, STAGES: STAGES, TIERS: TIERS, rank: rank,
           newGame: newGame, start: start, step: step, tick: tick,
           moveLane: moveLane, setAction: setAction, speedMult: speedMult, shuffle: shuffle };
})();
