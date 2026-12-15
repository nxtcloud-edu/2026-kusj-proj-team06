/* Game loop and start-up. */
/* ---------- loop ---------- */
var last = 0;
function frame(ts) {
  var dt = Math.min(0.05, (ts - (last || ts)) / 1000); last = ts;
  rt += dt;
  if (S.phase === 'running') {
    var before = S.t;
    Core.tick(S, dt, wantSlow);
    var gdt = S.t - before;
    if (S.v > 1) {
      stepAcc += gdt * (4.5 * S.v / S.cfg.v0);
      if (stepAcc >= 1) { stepAcc -= 1; SFX.step(S.v / S.cfg.v0); }
    }
    shake = Math.max(0, shake - gdt);
    if (S.slowActive) { brainTick += dt; if (brainTick > 0.07) { brainTick = 0; SFX.brain(); } }
  } else shake = Math.max(0, shake - dt);
  handleEvents();
  updateGauge();
  var tgt = (S.lane - 1) * LANE_W;
  visX += (tgt - visX) * Math.min(1, dt * (S.gates[S.cursor] && S.gates[S.cursor].type === 'ox' ? 12 : 22));
  draw();
  requestAnimationFrame(frame);
}
$('question').textContent = '준비';
newRun();
showReady();
requestAnimationFrame(frame);
window.__game = { get state() { return S; } };
