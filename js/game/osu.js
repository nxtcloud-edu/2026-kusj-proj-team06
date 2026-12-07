/* osu! 맵(.osu) → 게임 채보 변환.
   - BPM·첫 박: [TimingPoints]의 첫 BPM 타이밍 포인트 (BPM = 60000 / beatLength, Offset = 첫 박)
   - 노트: [HitObjects]의 시각(ms). 위치·레인은 무시, 같은 시각(5ms 안)은 하나로 합침
   - 강박: 히트사운드 finish(4) 또는 clap(8)
   - 슬라이더·스피너·롱노트: 시작 시각만 노트로
   - 루프: loopStart(없으면 첫 박)부터 마지막 노트까지를 사이클(cycleBeats박) 단위로 올림. 음원 길이를 넘지 않게 자름 */

export function isOsuText(txt) {
  return /^\uFEFF?\s*osu file format/i.test(txt) || /\[HitObjects\]/.test(txt);
}

export function parseOsu(txt) {
  let sec = '', title = '', version = '';
  const tp = [], ho = [];
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('//')) continue;
    const m = line.match(/^\[(.+)\]$/);
    if (m) { sec = m[1]; continue; }
    if (sec === 'Metadata') {
      const i = line.indexOf(':'), k = line.slice(0, i).trim(), v = line.slice(i + 1).trim();
      if (k === 'Title') title = v;
      if (k === 'Version') version = v;
    } else if (sec === 'TimingPoints') {
      const p = line.split(',');
      const un = p.length < 7 ? 1 : +p[6];
      if (un === 1 && +p[1] > 0) tp.push({ time: +p[0], bl: +p[1] });
    } else if (sec === 'HitObjects') {
      const p = line.split(',');
      if (p.length >= 5) ho.push({ time: +p[2], type: +p[3], hs: +p[4] || 0 });
    }
  }
  if (!tp.length) throw new Error('BPM 타이밍 포인트가 없습니다');
  if (!ho.length) throw new Error('노트가 없습니다');
  ho.sort((a, b) => a.time - b.time);
  const notes = [];
  for (const o of ho) {
    const t = o.time / 1000, acc = !!(o.hs & 4 || o.hs & 8), last = notes[notes.length - 1];
    if (last && t - last.t < 0.005) last.acc = last.acc || acc;
    else notes.push({ t, acc });
  }
  return {
    title: (title || 'osu_map') + (version ? ' [' + version + ']' : ''),
    bpm: 60000 / tp[0].bl,
    offset: tp[0].time / 1000,
    notes,
    other: ho.filter(o => o.type & (2 | 8 | 128)).length,
    multiBpm: new Set(tp.map(x => Math.round(60000 / x.bl * 100))).size > 1
  };
}

/* opts: cycleBeats(사이클 박 수, 기본 12), loopStart(초, null이면 첫 박), audioDur(초, 음원 길이) */
export function osuToChart(txt, opts = {}) {
  const o = parseOsu(txt);
  const beat = 60 / o.bpm, cyc = (opts.cycleBeats || 12) * beat;
  const ls = opts.loopStart != null && opts.loopStart > 0 ? opts.loopStart : Math.max(0, o.offset);
  const inside = o.notes.filter(n => n.t >= ls - 0.001);
  if (!inside.length) throw new Error('루프 시작(' + ls.toFixed(2) + '초) 뒤에 노트가 없습니다');
  const last = inside[inside.length - 1].t - ls;
  let L = Math.max(cyc, Math.ceil((last + 0.05) / cyc) * cyc);
  if (opts.audioDur && ls + L > opts.audioDur - 0.05) L = Math.max(beat * 4, opts.audioDur - 0.05 - ls);
  const notes = inside.filter(n => n.t - ls < L - 0.001).map(n => ({ relSec: Math.max(0, n.t - ls), type: n.acc ? 'accent' : 'normal' }));
  if (o.multiBpm) console.warn('osu! 맵의 BPM이 중간에 바뀝니다. 첫 BPM만 씁니다.');
  if (o.other) console.info('osu! 슬라이더·스피너·롱노트 ' + o.other + '개는 시작 시각만 노트로 썼습니다.');
  return { track: o.title, bpm: Math.round(o.bpm * 1000) / 1000, loopStartSec: ls, loopDurationSec: L, notes };
}
