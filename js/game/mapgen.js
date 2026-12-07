/* mapgen.js — 스테이지(1,2,3,보스)는 고정 순서, 그 사이 노드만 판마다 랜덤.
   사용: const run = MapGen.createRun(seed);  MapGen.move(run, id);  게임오버 → MapGen.createRun(newSeed) */
(function (g) {
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const TYPES = [['battle', 40], ['event', 25], ['camp', 15], ['shop', 10], ['elite', 10]];
  const STAGES = ['stage1', 'stage2', 'stage3', 'boss'];

  function pickType(rnd, noElite) {
    const list = noElite ? TYPES.filter(t => t[0] !== 'elite') : TYPES;
    let r = rnd() * list.reduce((s, t) => s + t[1], 0);
    for (const [name, w] of list) { if ((r -= w) < 0) return name; }
    return 'battle';
  }

  function generate(seed, opt) {
    opt = opt || {};
    const W = opt.width || 480, GAP = opt.layerGap || 96, PAD = 90;
    const rnd = mulberry32(seed >>> 0);
    const nodes = [], edges = [];
    let layer = 0;
    const add = (kind, type, x, seg) => {
      const n = { id: nodes.length, kind, type, layer, x: Math.round(x), seg };
      nodes.push(n); return n;
    };
    const link = (a, b) => { if (!edges.some(e => e[0] === a.id && e[1] === b.id)) edges.push([a.id, b.id]); };

    function connect(prev, cur) {
      // 모든 cur는 입력 1개 이상, 모든 prev는 출력 1개 이상 (x가 가까운 순)
      const near = (n, arr) => arr.slice().sort((a, b) => Math.abs(a.x - n.x) - Math.abs(b.x - n.x));
      cur.forEach(c => link(near(c, prev)[0], c));
      prev.forEach(p => { if (!edges.some(e => e[0] === p.id)) link(p, near(p, cur)[0]); });
      // 가끔 갈림길 추가
      cur.forEach(c => { const s = near(c, prev)[1]; if (s && rnd() < 0.35) link(s, c); });
    }

    let prev = [add('start', 'start', W / 2, -1)];
    STAGES.forEach((sk, si) => {
      layer++;
      const segNodes = [];
      const segLayers = si === 3 ? 2 : 2 + (rnd() < 0.5 ? 1 : 0);   // 보스 전은 짧게
      for (let l = 0; l < segLayers; l++) {
        const n = 2 + (rnd() < 0.45 ? 1 : 0);
        const cur = [];
        for (let i = 0; i < n; i++) {
          const x = W * (i + 1) / (n + 1) + (rnd() - .5) * 50;
          cur.push(add('node', pickType(rnd, l === 0), x, si));
        }
        connect(prev, cur);
        segNodes.push(...cur);
        prev = cur; layer++;
      }
      // 구간마다 캠프 1개 보장
      if (!segNodes.some(n => n.type === 'camp')) {
        const cand = segNodes.filter(n => n.layer > segNodes[0].layer);
        (cand.length ? cand : segNodes)[Math.floor(rnd() * (cand.length || segNodes.length))].type = 'camp';
      }
      // 스테이지 노드: 이전 층 전부가 여기로 수렴 (우회 불가)
      const zig = (si % 2 ? -1 : 1) * 70;
      const st = add('stage', sk, W / 2 + zig, si);
      st.stageIdx = si;
      prev.forEach(p => link(p, st));
      prev = [st];
    });
    const H = PAD * 2 + (layer) * GAP;
    nodes.forEach(n => { n.y = Math.round(H - PAD - n.layer * GAP); });
    return { seed, width: W, height: H, nodes, edges, startId: 0, bossId: nodes[nodes.length - 1].id };
  }

  const next = (map, id) => map.edges.filter(e => e[0] === id).map(e => e[1]);

  function createRun(seed) {
    const map = generate(seed);
    return { seed, map, current: map.startId, cleared: new Set([map.startId]), stage: 0, over: false, won: false };
  }
  function reachable(run) { return run.over ? [] : next(run.map, run.current); }
  function canMove(run, id) {
    if (!reachable(run).includes(id)) return false;
    const n = run.map.nodes[id];
    if (n.kind === 'stage' && n.stageIdx !== run.stage) return false;   // 순서 강제
    return true;
  }
  function move(run, id) {
    if (!canMove(run, id)) return false;
    const n = run.map.nodes[id];
    run.current = id; run.cleared.add(id);
    if (n.kind === 'stage') { run.stage++; if (n.type === 'boss') { run.won = true; run.over = true; } }
    return true;
  }
  g.MapGen = { generate, createRun, reachable, canMove, move, STAGES };
})(typeof window !== 'undefined' ? window : globalThis);
