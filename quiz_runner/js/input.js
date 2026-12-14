/* Keyboard, touch buttons and the mute button. */
/* ---------- input ---------- */
function act(a) {
  if (S.phase !== 'running') return;
  audioInit();
  if (a === 'left') Core.moveLane(S, -1);
  else if (a === 'right') Core.moveLane(S, 1);
}
document.addEventListener('keydown', function (e) {
  var k = e.key;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].indexOf(k) >= 0) e.preventDefault();
  if (e.code === 'KeyM') { muted = !muted; $('mute').textContent = muted ? '소리 꺼짐' : '소리 켜짐'; return; }
  if (S.phase === 'ready' || S.phase === 'done') {
    if (k === 'Enter' || (k === ' ' && (S.phase === 'ready' || performance.now() - doneAt > 1200))) begin();
    return;
  }
  if (e.code === 'KeyS') { wantSlow = true; return; }
  if (e.repeat) return;
  if (k === 'ArrowLeft') act('left');
  else if (k === 'ArrowRight') act('right');
});
document.addEventListener('keyup', function (e) { if (e.code === 'KeyS') wantSlow = false; });
window.addEventListener('blur', function () { wantSlow = false; });
Array.prototype.forEach.call(document.querySelectorAll('#touch button'), function (b) {
  var a = b.dataset.act;
  b.addEventListener('pointerdown', function (e) { e.preventDefault(); if (a === 'slow') { wantSlow = true; b.classList.add('on'); } else act(a); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) {
    b.addEventListener(ev, function () { if (a === 'slow') { wantSlow = false; b.classList.remove('on'); } });
  });
});
wrap.addEventListener('pointerdown', function (e) {
  if (e.pointerType !== 'touch' || S.phase !== 'running' || e.target.id === 'mute') return;
  var r = wrap.getBoundingClientRect(); act(e.clientX < r.left + r.width / 2 ? 'left' : 'right');
});
$('mute').onclick = function () { muted = !muted; this.textContent = muted ? '소리 꺼짐' : '소리 켜짐'; this.blur(); };
