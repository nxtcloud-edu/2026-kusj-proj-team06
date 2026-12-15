export const $ = id => document.getElementById(id);

/* 카드. n 이름, d 피해, t 효과(짧게), x 설명(길게)
   a = 속성 (ATTR: 공격 / 스킬 / 적), ic = 카드 그림(stage/card.js의 ICON), glow = 그림 배경 빛 색 [r,g,b] */
export const C = {
  dagger: { n: '탭', c: 1, d: 2, t: '2 피해', x: '가장 싼 연타 카드. 박자마다 한 장씩 이어 내며 콤보를 쌓는 기본기.', a: ['공격'], ic: 'dagger', glow: [160, 20, 20] },
  slash: { n: '크레셴도', c: 1, d: 2, t: '2 피해, 연속 사용마다 +1(최대 +4)', x: '크레셴도를 끊기지 않고 이어 낼수록 피해가 1씩 쌓입니다(최대 +4). 다른 카드를 끼우면 처음부터.', a: ['공격'], ic: 'cres', glow: [190, 90, 20] },
  stab: { n: '포르테', c: 1, d: 2, t: '2 피해, Perfect면 4', x: '정확히(Perfect) 누르면 피해가 2에서 4로 늘어납니다.', a: ['공격'], ic: 'stac', glow: [170, 120, 20], edge: '#ffc247' },
  focus: { n: '카운트인', c: 1, d: 0, t: '다음 피해 +3', x: '바로 다음에 내는 피해 카드의 피해 +3.', a: ['스킬'], ic: 'count', glow: [170, 60, 20] },
  noise: { n: '헛박', c: 1, d: 1, t: '1 피해, 사용하면 소멸', x: '박자를 틀리거나 타임업이 터지거나 적 차례가 되면 생깁니다. 쓰면 사라집니다.', a: ['적'], ic: 'miss', glow: [90, 30, 150] },
  dis: { n: '불협화음', c: 1, d: 0, t: '사용하면 콤보 0, 헛박 1장 추가', x: '적이 덱에 섞는 방해 카드. 내면 콤보가 0이 되고 헛박 카드 1장이 들어옵니다. 튜닝이나 클라이맥스로 치우는 것이 좋습니다.', a: ['적'], ic: 'diss', glow: [68, 70, 78],
    edge: '#9a9ca6', fill: '#26272c', line: '#4e505a', ink: '#e8e9ee', icon: ['#c4c6d0', '#ffffff', '#636570'] },
  bomb: { n: '타임업', c: 1, d: 0, t: '정산 때 패에 있으면 헛박 +2, 사용하면 해제', x: '적 차례가 시작될 때 패에 남아 있으면 헛박 카드가 2장 들어옵니다. 사용해서 해제하세요.', a: ['적'], ic: 'bomb', glow: [120, 40, 140] },
  curse: { n: '저주', c: 0, d: 0, t: '', x: '', a: ['적'], ic: 'skull', artOnly: true, glow: [35, 35, 42],
    edge: '#686874', fill: '#050506', line: '#27272e', ink: '#e2e2ea', icon: ['#d8d8e2', '#ffffff', '#52525e'] }
};
/* 카드 속성 색 (카드의 속성 칸) */
export const ATTR = { 공격: '#c4161c', 스킬: '#2f9e6b', 적: '#7a2fc2' };

export const PEN = c => c === 'dis' || c === 'bomb' || c === 'curse';
export const NODISC = c => c === 'noise' || PEN(c);
export const usable = c => c && c !== 'noise' && !PEN(c);

export const POOL = ['dagger', 'slash', 'stab', 'focus'];

export const ITEMS = {
  jump: { n: '간주 점프', i: '⏭', t: '4박 자동 Perfect 연주 (더블 타임 중엔 8박)', x: '전투 중 Space로 사용. 사용 중에는 키보드 입력이 무시됩니다.', beats: 4 }
};
/* 골드 (game/gold.js): 스테이지 클리어 보상 = base × 클리어 등급 배율. 상점 카드 가격(CARD_PRICE)에 맞춰 정한 값
   (B 등급 1회 = 60골드 ≈ 카드 1장, SS 1회 = 120골드 ≈ 카드 2~3장) */
export const GOLD = { base: 60, mult: { SS: 2, S: 1.5, A: 1.2, B: 1, F: 0 } };
/* 상점 카드 가격 (골드). 보상 풀(POOL) 카드만 판다 */
export const CARD_PRICE = { dagger: 40, focus: 50, slash: 60, stab: 60 };
export const START_DECK = { dagger: 4, slash: 4, stab: 3, focus: 2 };

export const PAS = [
  { n: '튜닝', k: 'g', need: 5, rm: 1, t: '헛박·방해 카드 1장 제거' },
  { n: '브레이크', k: 'g', need: 10, dmg: 12, t: '12 피해' },
  { n: '퍼펙트 크래시', k: 'p', need: 4, dmg: 15, t: '15 피해' },
  { n: '클라이맥스', k: 'p', need: 8, dmg: 25, rm: 1, t: '25 피해 + 헛박·방해 1장 제거' }
];

export const STAGE_DEFS = [
  {
    no: 1, name: '재즈', node: 'a', theme: 'jazz',
    rounds: [
      { n: '라운드 1/2', e: 'EPIC SAX GUY', bpm: 90, hp: 1000, pen: ['dis'], pn: 1, g: '페이즈 1 · 누아르 마이너', anim: 'sax' },
      { n: '라운드 2/2', e: '플레처', bpm: 120, hp: 1350, pen: ['dis', 'bomb'], pn: 1, g: '페이즈 2 · 다크 스윙', pc: 1, sprite: 'character/fletcher_kof_sprite.png', anim: 'fletcher' }
    ]
  },
  {
    no: 2, name: '이름 미정', node: 'd', theme: 'rap',
    rounds: [
      { n: '라운드 1/2', e: '래퍼', sprite: 'character/rapper_sprite.png', anim: 'rapper', bpm: 110, hp: 1700, pen: ['dis'], pn: 1, g: '페이즈 1 (임시)', pc: 1, pat: 'scatter', strike: 1 },
      { n: '라운드 2/2', e: 'DJ', bpm: 136, hp: 1700, pen: ['dis', 'bomb'], pn: 1, g: '페이즈 2 (임시)', pc: 1, hit: 'hat', pat: 'scatter', strike: 1, anim: 'dj' }
    ]
  },
  {
    no: 3, name: '이름 미정', node: 'c3', theme: 'rock',
    rounds: [
      { n: '라운드 1/2', e: '락커', bpm: 78, hp: 1900, pen: ['dis'], pn: 1, g: '페이즈 1 (임시)', pc: 1, pat: 'scatter', strike: 1, anim: 'rocker78' },
      { n: '라운드 2/2', e: '락커', bpm: 90, hp: 2100, pen: ['dis', 'bomb'], pn: 1, g: '페이즈 2 (임시)', pc: 1, pat: 'scatter', strike: 1, anim: 'rocker90' }
    ]
  },
  {
    no: 4, name: '보스', node: 'z', boss: true, theme: 'demon',
    cycle: 'notes',
    rounds: [
      { n: '보스전', e: '메탈 헤드', bpm: 140, hp: 3500, pen: ['dis'], pn: 1, g: '최종 보스', hit: 'nometal', pat: 'scatter', strike: 1, dblWarn: true, anim: 'devil' }
    ]
  }
];

export const S = [...STAGE_DEFS[0].rounds];
export const CUR = { no: 1, name: '재즈', node: 'a', idx: 0, boss: false };
export function setStage(k) {
  const d = STAGE_DEFS[k];
  S.length = 0;
  S.push(...d.rounds);
  CUR.no = d.no;
  CUR.name = d.name;
  CUR.node = d.node;
  CUR.idx = k;
  CUR.boss = !!d.boss;
}
export const stageLabel = () => (CUR.boss ? '☠ ' + CUR.name : '스테이지 ' + CUR.no + ' · ' + CUR.name);
export const stageIndexOfNode = id => STAGE_DEFS.findIndex(d => d.node === id);

export const PL = 8;
export const PRE = 4;
export const NP = 3;
export const PENCAP = 3;

export const JW = { p: 50, g: 80, n: 120, b: 160 };
export const TH = [0, 5, 10, 18, 25];
export const LAYER_GRACE = [6, 5, 4, 3, 2];
export const MULCAP = 10;
export const comboMul = c => 1 + 0.1 * Math.min(c, MULCAP);
export const LN = ['피아노 컴핑', '+워킹 베이스', '+비브라폰', '+색소폰 리드', '+호른 섹션(풀 편성)'];
export const STEM_LABELS = ['L0', 'L1', 'L2', 'L3', 'L4', 'L5'];

export const STAGE1_AUDIO = [
  {
    stems: ['audio/stage1/r1/L0.mp3', 'audio/stage1/r1/L1.mp3', 'audio/stage1/r1/L2.mp3', 'audio/stage1/r1/L3.mp3', 'audio/stage1/r1/L4.mp3', 'audio/stage1/r1/L5.mp3'],
    finale: { file: 'audio/stage1/r1/finale.mp3', start: 0, len: 2.9 },
    chart: 'audio/stage1/r1/chart.json',
    bpm: null, start: null, loop: null, double: null, playStart: null
  },
  {
    stems: ['audio/stage1/r2/L0.mp3', 'audio/stage1/r2/L1.mp3', 'audio/stage1/r2/L2.mp3', 'audio/stage1/r2/L3.mp3', 'audio/stage1/r2/L4.mp3', 'audio/stage1/r2/L5.mp3'],
    finale: { file: 'audio/stage1/r2/finale.mp3', start: 147.6, len: 9 },
    chart: 'audio/stage1/r2/chart.json',
    bpm: null, start: null, loop: null, double: null, playStart: null
  }
];

export const STAGE2_AUDIO = [
  {
    stems: ['audio/stage2/r1/L0.mp3', 'audio/stage2/r1/L1.mp3', 'audio/stage2/r1/L2.mp3', 'audio/stage2/r1/L3.mp3', 'audio/stage2/r1/L4.mp3', 'audio/stage2/r1/L5.mp3'],
    finale: { file: 'audio/stage2/r1/finale.mp3', start: 4, len: 6 },
    chart: 'audio/stage2/r1/chart.json',
    bpm: 110, start: null, loop: [17.15, 52.25], double: null, playStart: null
  },
  {
    stems: ['audio/stage2/r2/L0.mp3', 'audio/stage2/r2/L1.mp3', 'audio/stage2/r2/L2.mp3', 'audio/stage2/r2/L3.mp3', 'audio/stage2/r2/L4.mp3', 'audio/stage2/r2/L5.mp3'],
    finale: { file: 'audio/stage2/r2/finale.mp3', start: 154, len: 11 },
    chart: 'audio/stage2/r2/chart.json',
    bpm: 136, start: null, loop: [15, 135], double: null, playStart: null
  }
];

export const STAGE3_AUDIO = [
  {
    stems: ['audio/stage3/r1/L0.mp3', 'audio/stage3/r1/L1.mp3', 'audio/stage3/r1/L2.mp3', 'audio/stage3/r1/L3.mp3', 'audio/stage3/r1/L4.mp3', 'audio/stage3/r1/L5.mp3'],
    finale: { file: 'audio/stage3/r1/finale.mp3', start: 168, len: 10 },
    chart: 'audio/stage3/r1/chart.json',
    bpm: 78, start: null, loop: [38.95, 156.25], double: [[21, 25], [35, 40], [48]], playStart: 35
  },
  {
    stems: ['audio/stage3/r2/L0.mp3', 'audio/stage3/r2/L1.mp3', 'audio/stage3/r2/L2.mp3', 'audio/stage3/r2/L3.mp3', 'audio/stage3/r2/L4.mp3', 'audio/stage3/r2/L5.mp3'],
    finale: { file: 'audio/stage3/r2/finale.mp3', start: 165, len: 11 },
    chart: 'audio/stage3/r2/chart.json',
    bpm: 90, start: null, loop: [16, 160], double: [[7, 10], [27, 34], [51, 62]], playStart: null
  }
];

export const BOSS_AUDIO = [
  {
    stems: ['audio/boss/r1/L0.mp3', 'audio/boss/r1/L1.mp3', 'audio/boss/r1/L2.mp3', 'audio/boss/r1/L3.mp3', 'audio/boss/r1/L4.mp3', 'audio/boss/r1/L5.mp3'],
    finale: { file: 'audio/boss/r1/finale.mp3', start: 170, len: 8 },
    chart: 'audio/boss/r1/chart.json',
    bpm: 140, start: null, loop: [55, 170], double: [[17, 24], [33, 37], [55, 57], [71, 77], [80, 80]], playStart: 48
  }
];
export const STAGE_AUDIO = [STAGE1_AUDIO, STAGE2_AUDIO, STAGE3_AUDIO, BOSS_AUDIO];

export const TITLE_BGM = { file: 'audio/title/bgm.mp3', gap: 3, volume: 0.7, fadeOut: 0.6 };
export const MAP_BGM = { file: 'audio/map/bgm.mp3', start: 8, loopStart: 8, loopEnd: 0, volume: 0.6, fadeIn: 0.8, fadeOut: 0.6 };

export const BUILDINGS = {
  jazzbar: { sheet: 'buildings/jazzbar_iso_neon_sheet.png', fw: 152, fh: 190, frames: 2, anim: 'neon', litFrame: 0, scale: 1 },
  brooklyn: { sheet: 'buildings/brooklyn_iso_idle_sheet.png', fw: 244, fh: 336, frames: 8, anim: 'loop', fps: 4, scale: 0.565 },
  rockstage: { sheet: 'buildings/rock_stage_sprite_sheet.png', fw: 226, fh: 194, frames: 8, anim: 'loop', fps: 1000 / 130, scale: 0.8 },
  mystery: { sheet: 'buildings/question_mark_sprite_sheet.png', fw: 136, fh: 120, frames: 12, anim: 'loop', fps: 1000 / 90, scale: 0.8 },
  shop: { sheet: 'buildings/shop_building_1x.png', fw: 210, fh: 140, frames: 1, scale: 0.8 },
  castle: { sheet: 'buildings/castle_iso_flicker_sheet.png', fw: 316, fh: 340, frames: 12, anim: 'loop', fps: 1000 / 120, scale: 1.25, flip: true }
};

export const NODE_AMBIENCE = {
  a: { files: ['audio/stage1/r1/L0.mp3', 'audio/stage1/r1/L1.mp3', 'audio/stage1/r1/L2.mp3', 'audio/stage1/r1/L3.mp3', 'audio/stage1/r1/L5.mp3'], volume: 0.3, lowpass: 1200, duckMap: 0.25, fadeIn: 1.0, fadeOut: 0.6 },
  d: { files: ['audio/stage2/r1/L0.mp3', 'audio/stage2/r1/L1.mp3', 'audio/stage2/r1/L2.mp3', 'audio/stage2/r1/L5.mp3'], volume: 0.3, lowpass: 1200, duckMap: 0.25, fadeIn: 1.0, fadeOut: 0.6 },
  c3: { files: ['audio/stage3/r1/L0.mp3', 'audio/stage3/r1/L1.mp3', 'audio/stage3/r1/L2.mp3', 'audio/stage3/r1/L3.mp3', 'audio/stage3/r1/L4.mp3', 'audio/stage3/r1/L5.mp3'], volume: 0.3, lowpass: 1200, duckMap: 0.25, fadeIn: 1.0, fadeOut: 0.6 }
};

export const MT = {
  start: { i: '▶', n: '시작' },
  battle: { i: '⚔', n: '배틀' },
  mini: { i: '♪', n: '미니게임' },
  shop: { i: '$', n: '상점' },
  myst: { i: '?', n: '미스터리' },
  boss: { i: '☠', n: '보스' }
};

export const MN = [
  { id: 's', c: 1, r: 1, t: 'start', nx: ['a'] },
  { id: 'a', c: 2, r: 1, t: 'battle', impl: 1, lb: '스테이지 1 · 재즈', bld: 'jazzbar', nx: ['m1'] },
  { id: 'm1', c: 3, r: 1, t: 'myst', bld: 'mystery', nx: ['d'] },
  { id: 'd', c: 4, r: 1, t: 'battle', impl: 1, lb: '스테이지 2', bld: 'brooklyn', nx: ['m2'] },
  { id: 'm2', c: 4, r: 0, t: 'myst', bld: 'mystery', nx: ['sh'] },
  { id: 'sh', c: 3, r: 0, t: 'shop', bld: 'shop', nx: ['c3'] },
  { id: 'c3', c: 2, r: 0, t: 'battle', impl: 1, lb: '스테이지 3', bld: 'rockstage', nx: ['m3'] },
  { id: 'm3', c: 1, r: 0, t: 'myst', bld: 'mystery', nx: ['z'] },
  { id: 'z', c: 0, r: 0, t: 'boss', impl: 1, lb: '보스', bld: 'castle', nx: [] }
];