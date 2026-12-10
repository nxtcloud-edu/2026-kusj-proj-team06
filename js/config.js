export const $ = id => document.getElementById(id);

/* 카드. n 이름, d 피해, t 효과(짧게), x 설명(길게)
   a = 속성 (ATTR: 공격 / 스킬 / 적), ic = 카드 그림(stage/card.js의 ICON), glow = 그림 배경 빛 색 [r,g,b] */
export const C = {
  dagger: { n: '탭', c: 1, d: 2, t: '2 피해', x: '가장 싼 연타 카드. 박자마다 한 장씩 이어 내며 콤보를 쌓는 기본기.', a: ['공격'], ic: 'dagger', glow: [160, 20, 20] },
  slash: { n: '크레셴도', c: 1, d: 2, t: '2 피해, 연속 사용마다 +1(최대 +4)', x: '크레셴도를 끊기지 않고 이어 낼수록 피해가 1씩 쌓입니다(최대 +4). 다른 카드를 끼우면 처음부터.', a: ['공격'], ic: 'cres', glow: [190, 90, 20] },
  stab: { n: '포르테', c: 1, d: 2, t: '2 피해, Perfect면 4', x: '정확히(Perfect) 누르면 피해가 2에서 4로 늘어납니다.', a: ['공격'], ic: 'stac', glow: [170, 120, 20], edge: '#ffc247' },
  focus: { n: '카운트인', c: 1, d: 0, t: '다음 피해 +3', x: '바로 다음에 내는 피해 카드의 피해 +3.', a: ['스킬'], ic: 'count', glow: [170, 60, 20] },
  noise: { n: '헛박', c: 1, d: 1, t: '1 피해, 사용하면 소멸', x: '박자를 틀리거나 타임업이 터지거나 적 차례가 되면 생깁니다. 쓰면 사라집니다.', a: ['적'], ic: 'miss', glow: [90, 30, 150] },
  dis: { n: '불협화음', c: 1, d: 0, t: '사용하면 콤보 0, 헛박 1장 추가', x: '적이 덱에 섞는 방해 카드. 내면 콤보가 0이 되고 헛박 카드 1장이 들어옵니다. 튜닝이나 클라이맥스로 치우는 것이 좋습니다.', a: ['적'], ic: 'diss', glow: [44, 44, 50], // 검은 카드
    edge: '#c8c8d0', fill: '#050506', line: '#3a3a42', ink: '#f0f0f4', icon: ['#d8d8e0', '#ffffff', '#6a6a74'] },
  bomb: { n: '타임업', c: 1, d: 0, t: '정산 때 패에 있으면 헛박 +2, 사용하면 해제', x: '적 차례가 시작될 때 패에 남아 있으면 헛박 카드가 2장 들어옵니다. 사용해서 해제하세요.', a: ['적'], ic: 'bomb', glow: [120, 40, 140] }
};
/* 카드 속성 색 (카드의 속성 칸) */
export const ATTR = { 공격: '#c4161c', 스킬: '#2f9e6b', 적: '#7a2fc2' };

export const PEN = c => c === 'dis' || c === 'bomb';
export const NODISC = c => c === 'noise' || PEN(c);
export const usable = c => c && c !== 'noise' && !PEN(c);

export const POOL = ['dagger', 'slash', 'stab', 'focus'];

/* 상점 아이템 (카드가 아닌 소모품). 보유 수는 state.items[id]
   jump = 간주 점프: 전투 중 Space로 사용 → 4박(더블 타임 구간이면 그 4박 동안의 8박) 동안 모든 노트를 Perfect로 자동 연주. 그동안 키보드 입력은 무시 */
export const ITEMS = {
  jump: { n: '간주 점프', i: '⏭', t: '4박 자동 Perfect 연주 (더블 타임 중엔 8박)', x: '전투 중 Space로 사용. 사용 중에는 키보드 입력이 무시됩니다.', beats: 4 }
};
/* 시작 덱 구성 (13장): 탭 4, 크레셴도 4, 포르테 3, 카운트인 2 */
export const START_DECK = { dagger: 4, slash: 4, stab: 3, focus: 2 };

export const PAS = [
  { n: '튜닝', k: 'g', need: 5, rm: 1, t: '헛박·방해 카드 1장 제거' },
  { n: '브레이크', k: 'g', need: 10, dmg: 12, t: '12 피해' },
  { n: '퍼펙트 크래시', k: 'p', need: 4, dmg: 15, t: '15 피해' },
  { n: '클라이맥스', k: 'p', need: 8, dmg: 25, rm: 1, t: '25 피해 + 헛박·방해 1장 제거' }
];

/* ===== 스테이지 =====
   STAGES[k].rounds = 그 스테이지의 라운드 데이터 (n 이름, e 적, bpm, hp, pen 방해 카드, pn 장수, g 분위기, pc 준비 사이클 수)
   node = 맵(MN)의 칸 id, audio = 기본 음원 목록 (STAGE1_AUDIO / STAGE2_AUDIO, 아래)
   지금 들어가 있는 스테이지의 라운드는 S, 스테이지 정보는 CUR (setStage로 바꿈) */
export const STAGE_DEFS = [
  {
    no: 1, name: '재즈', node: 'a', theme: 'jazz', // theme = 전투 방 꾸미기 (js/stage/room.js, tools/stage_sketch_jazzbar.html)
    rounds: [
      { n: '라운드 1/2', e: '네온 쥐', bpm: 90, hp: 1000, pen: ['dis'], pn: 1, g: '페이즈 1 · 누아르 마이너', anim: 'sax' },
      { n: '라운드 2/2', e: '플레처', bpm: 120, hp: 1350, pen: ['dis', 'bomb'], pn: 1, g: '페이즈 2 · 다크 스윙', pc: 1, sprite: 'character/fletcher_kof_sprite.png', anim: 'fletcher' } // sprite = 적 그림 (없으면 머리·몸통 모양)
    ]
  },
  {
    // 스테이지 2 (맵: 아래 줄 오른쪽 끝 칸 d, 2라운드). 스테이지 1과 같은 박 기준·드럼.
    // 음원은 audio/stage2/r1/, r2/. ※ 이름(name)·적 이름(e)·분위기(g)·BPM·체력은 임시값
    no: 2, name: '이름 미정', node: 'd', theme: 'rap', // tools/stage_sketch_rapbattle.html
    rounds: [
      // pat: 'scatter' = 적 공격 패턴 (state.js의 enemyBeatsOf): 적 박마다 헛박 2장, 사이클마다 적 박 위치가 바뀜
      // anim = 적 모션 시트 (idle·hit·down·attack_ready·attack, js/stage/enemyAnim.js)
      { n: '라운드 1/2', e: '래퍼', sprite: 'character/rapper_sprite.png', anim: 'rapper', bpm: 110, hp: 1700, pen: ['dis'], pn: 1, g: '페이즈 1 (임시)', pc: 1, pat: 'scatter', strike: 1 }, // strike = 적 박마다 헛박 장수
      // hit: 'hat' = 이 라운드의 카드 타격음은 모두 하이햇 (sfx.js의 hatHit)
      // pat: 'scatter' + strike: 1 = 라운드 1과 같은 적 공격 패턴, 적 박마다 헛박 1장
      { n: '라운드 2/2', e: '적 B (임시)', bpm: 136, hp: 1700, pen: ['dis', 'bomb'], pn: 1, g: '페이즈 2 (임시)', pc: 1, hit: 'hat', pat: 'scatter', strike: 1, anim: 'dj' }
    ]
  },
  {
    // 스테이지 3 (맵: 위 줄 가운데 칸 c3, 2라운드). 규칙은 스테이지 2와 같게 시작 (준비 사이클, scatter 패턴, 적 박마다 헛박 1장).
    // 음원은 audio/stage3/r1/, r2/. ※ 이름(name)·적 이름(e)·분위기(g)·BPM·체력은 임시값
    no: 3, name: '이름 미정', node: 'c3', theme: 'rock', // tools/stage_sketch_rock.html
    rounds: [
      { n: '라운드 1/2', e: '적 C (임시)', bpm: 78, hp: 1900, pen: ['dis'], pn: 1, g: '페이즈 1 (임시)', pc: 1, pat: 'scatter', strike: 1, anim: 'rocker78' },
      { n: '라운드 2/2', e: '적 D (임시)', bpm: 90, hp: 2100, pen: ['dis', 'bomb'], pn: 1, g: '페이즈 2 (임시)', pc: 1, pat: 'scatter', strike: 1, anim: 'rocker90' }
    ]
  },
  {
    // 보스 스테이지 (맵 위 줄 왼쪽 끝 ☠ 칸, 1라운드). 플레이어 악기는 다른 스테이지와 같이 드럼.
    // 음원은 audio/boss/r1/ — L0~L5 + chart.osu 또는 chart.json. 이기면 런 클리어
    // ※ 적 이름(e)·분위기(g)는 임시값
    no: 4, name: '보스', node: 'z', boss: true, theme: 'demon', // tools/stage_sketch_demon_king_pixelui (1).html
    cycle: 'notes', // 사이클 12단계 = 채보 노트 12개 (플레이어 노트 8개 + 적 노트 4개). 채보가 없으면 박 기준
    rounds: [
      // hit: 'nometal' = 카드 타격음에서 금속 소리(라이드 심벌·금속음)만 빼고 북소리는 모두 (sfx.js의 drum)
      // pat: 'scatter' + strike: 1 = 적 공격 페이즈 없이 플레이어 박과 적 박이 섞여 나옴 (스테이지 2·3과 같음), 적 박마다 헛박 1장
      // dblWarn = 더블 타임 구간: 공격 박마다 점멸해 둔 칸에 헛박 생성 + 동시에 다른 칸 점멸 (반복)
      { n: '보스전', e: '보스', bpm: 140, hp: 3500, pen: ['dis'], pn: 1, g: '최종 보스', hit: 'nometal', pat: 'scatter', strike: 1, dblWarn: true, anim: 'devil' }
    ]
  }
];
/* pc = 라운드 시작 시 준비 사이클 수 (조작 불가·무적). 게임 첫 입장의 준비 4박 + 연습 1사이클과는 별개 */

export const S = [...STAGE_DEFS[0].rounds];        // 지금 스테이지의 라운드 (배열 자체는 유지하고 내용만 바꿈)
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
/* 화면 표시용 스테이지 이름: "스테이지 1 · 재즈" / 보스는 "☠ 보스" */
export const stageLabel = () => (CUR.boss ? '☠ ' + CUR.name : '스테이지 ' + CUR.no + ' · ' + CUR.name);
export const stageIndexOfNode = id => STAGE_DEFS.findIndex(d => d.node === id);

export const PL = 8;
export const PRE = 4;
export const NP = 3;
export const PENCAP = 3;

export const JW = { p: 50, g: 80, n: 120, b: 160 };
/* 레이어 L0~L4가 켜지는 콤보 수 */
export const TH = [0, 5, 10, 18, 25];
/* 레이어 유예(박): 그 레이어를 받쳐 주는 타격(콤보 ≥ TH[k]인 Perfect/Good/Normal)이 이 박 수만큼 없으면 그 레이어가 꺼진다.
   L0=6, L1=5, L2=4, L3=3, L4=2. L5(가이드 드럼)는 무제한(항상 재생)이라 여기에 없다. */
export const LAYER_GRACE = [6, 5, 4, 3, 2];
/* 콤보 피해 배율 상한: 배율 = 1 + 0.1 × min(콤보, MULCAP) → 최대 ×2.0 */
export const MULCAP = 10;
export const comboMul = c => 1 + 0.1 * Math.min(c, MULCAP);
export const LN = ['피아노 컴핑', '+워킹 베이스', '+비브라폰', '+색소폰 리드', '+호른 섹션(풀 편성)'];
export const STEM_LABELS = ['L0', 'L1', 'L2', 'L3', 'L4', 'L5'];

/* 스테이지 1 기본 음원: 스테이지 입장 시 자동으로 불러온다.
   경로는 index.html 기준. 파일이 없으면(404) 그 슬롯은 건너뛴다. 쓰지 않는 슬롯은 null.
   bpm / start / loop 가 null이면 패널 입력칸 값을 그대로 쓴다.
   finale.start / finale.len (초) 을 적으면 피날레 구간이 고정되고 패널 입력칸이 잠긴다.
     - finale.mp3가 있으면: 그 파일 안의 시작 위치와 재생 길이
     - finale.mp3가 없으면: 멀티스템 파일 안의 엔딩 시작 위치와 재생 길이 (L0~L5 동시 재생)
     - len 0 = 파일 끝까지. 둘 중 하나만 적어도 된다 (나머지는 기존 규칙).
   예: finale: { file: 'audio/stage1/r1/finale.mp3', start: 2.5, len: 4.0 }
   double = 더블 타임 마디 (마디 1 = 시작 위치부터의 첫 마디, 4박 = 1마디). 예: double: [[17, 24], [33, 40]] 또는 '17-24, 33-40'.
     그 마디들에서는 반 박마다 노트가 나온다 (BPM 2배, 사이클·적 박·보충은 원래 박). 루프를 돌아도 같은 마디에서 반복. null = 패널 값
   playStart = 플레이어 시작 박 (1부터, 시작 위치 = 1박). 그 전까지가 준비 페이즈. null = 기본 규칙(준비 4박 + 연습 1사이클 / 준비 사이클 pc) */
export const STAGE1_AUDIO = [
  { // 라운드 1
    stems: ['audio/stage1/r1/L0.mp3', 'audio/stage1/r1/L1.mp3', 'audio/stage1/r1/L2.mp3', 'audio/stage1/r1/L3.mp3', 'audio/stage1/r1/L4.mp3', 'audio/stage1/r1/L5.mp3'],
    finale: { file: 'audio/stage1/r1/finale.mp3', start: 0, len: 2.9 },
    chart: 'audio/stage1/r1/chart.json',
    bpm: null,
    start: null,
    loop: null, // 예: [12.0, 44.0]
    double: null,
    playStart: null
  },
  { // 라운드 2
    stems: ['audio/stage1/r2/L0.mp3', 'audio/stage1/r2/L1.mp3', 'audio/stage1/r2/L2.mp3', 'audio/stage1/r2/L3.mp3', 'audio/stage1/r2/L4.mp3', 'audio/stage1/r2/L5.mp3'],
    finale: { file: 'audio/stage1/r2/finale.mp3', start: 147.6, len: 9 },
    chart: 'audio/stage1/r2/chart.json',
    bpm: null,
    start: null,
    loop: null,
    double: null,
    playStart: null
  }
];

/* 스테이지 2 기본 음원: audio/stage2/r1/, r2/ (스테이지 1과 같은 규칙: L0~L5, finale.mp3, chart.json 또는 chart.osu) */
export const STAGE2_AUDIO = [
  { // 라운드 1
    stems: ['audio/stage2/r1/L0.mp3', 'audio/stage2/r1/L1.mp3', 'audio/stage2/r1/L2.mp3', 'audio/stage2/r1/L3.mp3', 'audio/stage2/r1/L4.mp3', 'audio/stage2/r1/L5.mp3'],
    finale: { file: 'audio/stage2/r1/finale.mp3', start: 1, len: 7 },
    chart: 'audio/stage2/r1/chart.json',
    bpm: 110,
    start: null,
    loop: [17.15, 52.25],
    double: null,
    playStart: null
  },
  { // 라운드 2
    stems: ['audio/stage2/r2/L0.mp3', 'audio/stage2/r2/L1.mp3', 'audio/stage2/r2/L2.mp3', 'audio/stage2/r2/L3.mp3', 'audio/stage2/r2/L4.mp3', 'audio/stage2/r2/L5.mp3'],
    finale: { file: 'audio/stage2/r2/finale.mp3', start: 154, len: 25.9 },
    chart: 'audio/stage2/r2/chart.json',
    bpm: 136,
    start: null,
    loop: [15, 135],
    double: null,
    playStart: null
  }
];

/* 스테이지 3 기본 음원: audio/stage3/r1/, r2/ (스테이지 1·2와 같은 규칙). bpm·start·loop는 음원을 넣은 뒤 맞춘다 (null = 패널 값/자동) */
export const STAGE3_AUDIO = [
  { // 라운드 1
    stems: ['audio/stage3/r1/L0.mp3', 'audio/stage3/r1/L1.mp3', 'audio/stage3/r1/L2.mp3', 'audio/stage3/r1/L3.mp3', 'audio/stage3/r1/L4.mp3', 'audio/stage3/r1/L5.mp3'],
    finale: { file: 'audio/stage3/r1/finale.mp3', start: null, len: null },
    chart: 'audio/stage3/r1/chart.json',
    bpm: 78,
    start: null,
    loop: [38.95, 156.25],
    double: [[21, 25], [35, 40], [48]],
    playStart: 35
  },
  { // 라운드 2
    stems: ['audio/stage3/r2/L0.mp3', 'audio/stage3/r2/L1.mp3', 'audio/stage3/r2/L2.mp3', 'audio/stage3/r2/L3.mp3', 'audio/stage3/r2/L4.mp3', 'audio/stage3/r2/L5.mp3'],
    finale: { file: 'audio/stage3/r2/finale.mp3', start: null, len: null },
    chart: 'audio/stage3/r2/chart.json',
    bpm: 90,
    start: null,
    loop: [16, 160],
    double: [[7, 10], [27, 34], [51, 62]],
    playStart: null
  }
];

/* 보스 기본 음원: audio/boss/r1/ (L0~L5, finale.mp3, chart.osu 또는 chart.json. 보스전은 노트 사이클) */
export const BOSS_AUDIO = [
  { // 라운드 1
    stems: ['audio/boss/r1/L0.mp3', 'audio/boss/r1/L1.mp3', 'audio/boss/r1/L2.mp3', 'audio/boss/r1/L3.mp3', 'audio/boss/r1/L4.mp3', 'audio/boss/r1/L5.mp3'],
    finale: { file: 'audio/boss/r1/finale.mp3', start: null, len: null },
    chart: 'audio/boss/r1/chart.json',
    bpm: 140,
    start: null,
    loop: [55, 170],
    double: [[17, 24], [33, 37], [55, 57], [71, 77], [80, 80]],
    playStart: 48
  }
];
/* STAGE_DEFS와 같은 순서 */
export const STAGE_AUDIO = [STAGE1_AUDIO, STAGE2_AUDIO, STAGE3_AUDIO, BOSS_AUDIO];

/* 메인 타이틀 BGM: audio/title/ 폴더에 파일을 넣는다. 끝나면 gap초 쉬고 처음부터 다시 재생.
   파일이 없으면 조용히 건너뛴다. 브라우저 자동재생 정책 때문에 첫 클릭·키 입력 전에는 막힐 수 있다 (그때 시작). */
export const TITLE_BGM = { file: 'audio/title/bgm.mp3', gap: 3, volume: 0.7, fadeOut: 0.6 };

/* Free roam(맵) BGM: audio/map/ 폴더에 파일을 넣는다. 맵 화면에서만 재생하고, 스테이지에 들어가면 서서히 끈다.
   start = 처음 재생을 시작할 위치(초)
   loopStart ~ loopEnd = 무한 반복 구간(초). loopEnd가 0이면 파일 끝까지. 이음매 없이(샘플 단위) 반복한다
   volume 0~1, fadeIn / fadeOut 초. 파일이 없으면 조용히 건너뛴다 */
export const MAP_BGM = { file: 'audio/map/bgm.mp3', start: 8, loopStart: 8, loopEnd: 0, volume: 0.6, fadeIn: 0.8, fadeOut: 0.6 };

/* 맵 건물 (칸의 bld 값으로 지정). sheet = 가로로 프레임이 붙은 시트, litFrame = 네온이 켜진 프레임 번호.
   scale = 맵 설계 크기(1000×680) 기준 배율. 1 = 원본 152×190 (캐릭터 무리 92×57보다 큼).
   1보다 키우면 위 칸(행 간격 238px)과 겹칠 수 있다 */
export const BUILDINGS = {
  // anim: 'neon' = 켜짐(litFrame)/꺼짐 프레임을 불규칙하게 깜빡임, 'loop' = 모든 프레임을 fps로 순서대로 반복
  jazzbar: { sheet: 'buildings/jazzbar_iso_neon_sheet.png', fw: 152, fh: 190, frames: 2, anim: 'neon', litFrame: 0, scale: 1 },
  // 브루클린: 244×336 프레임 8장(창문 불빛이 바뀌는 대기 애니메이션). 재즈바와 높이를 맞춰 0.565배 ≈ 138×190
  brooklyn: { sheet: 'buildings/brooklyn_iso_idle_sheet.png', fw: 244, fh: 336, frames: 8, anim: 'loop', fps: 4, scale: 0.565 },
  // 락 스테이지(스테이지 3): 226×194 프레임 8장(조명 깜빡임, GIF와 같은 프레임당 130ms ≈ 7.7fps). 옆 칸(열 간격 125px)을 가리지 않게 0.8배 ≈ 181×155
  rockstage: { sheet: 'buildings/rock_stage_sprite_sheet.png', fw: 226, fh: 194, frames: 8, anim: 'loop', fps: 1000 / 130, scale: 0.8 },
  // 미스터리 칸: 떠다니는 ? (136×120 프레임 12장, GIF와 같은 프레임당 90ms ≈ 11fps). 0.8배 ≈ 109×96
  mystery: { sheet: 'buildings/question_mark_sprite_sheet.png', fw: 136, fh: 120, frames: 12, anim: 'loop', fps: 1000 / 90, scale: 0.8 },
  // 상점 칸: 210×140 한 장(애니메이션 없음). 0.8배 ≈ 168×112
  shop: { sheet: 'buildings/shop_building_1x.png', fw: 210, fh: 140, frames: 1, scale: 0.8 },
  // 보스 칸: 성 (316×340 프레임 12장, 불빛 깜빡임, GIF와 같은 프레임당 120ms ≈ 8.3fps). 1.25배 ≈ 395×425 (가장 큰 건물, 능선 끝의 마왕성). flip = 좌우 반전
  castle: { sheet: 'buildings/castle_iso_flicker_sheet.png', fw: 316, fh: 340, frames: 12, anim: 'loop', fps: 1000 / 120, scale: 1.25, flip: true }
};

/* 칸 앰비언스: 캐릭터가 그 칸에 서 있으면 그 스테이지 음원을 작고 먹먹하게(건물 밖에서 들리듯) 반복 재생하고 맵 BGM을 낮춘다.
   files = 함께 재생할 파일 (여러 개면 레이어를 그대로 합쳐 풀 믹스), volume 0~1, lowpass = 저역 통과(Hz, 먹먹함), duckMap = 그동안 맵 BGM 배율 */
export const NODE_AMBIENCE = {
  a: { files: ['audio/stage1/r1/L0.mp3', 'audio/stage1/r1/L1.mp3', 'audio/stage1/r1/L2.mp3', 'audio/stage1/r1/L3.mp3', 'audio/stage1/r1/L5.mp3'], volume: 0.3, lowpass: 1200, duckMap: 0.25, fadeIn: 1.0, fadeOut: 0.6 },
  // 스테이지 2 (브루클린): 라운드 1 음원. 파일이 아직 없으면 조용히 건너뛰고 맵 BGM도 낮추지 않음
  d: { files: ['audio/stage2/r1/L0.mp3', 'audio/stage2/r1/L1.mp3', 'audio/stage2/r1/L2.mp3', 'audio/stage2/r1/L5.mp3'], volume: 0.3, lowpass: 1200, duckMap: 0.25, fadeIn: 1.0, fadeOut: 0.6 },
  // 스테이지 3 (락 스테이지): 라운드 1 전 레이어. 아직 없는 파일은 건너뜀 (하나도 없으면 소리 없음, 맵 BGM도 그대로)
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

/* Free roam 맵 (데모용 고정 배치, 5열 c × 2행 r). 연결(nx)은 같은 행(← →) 또는 같은 열(↑/↓)끼리만 — 대각선 금지.
   방향키 방향이 곧 연결 방향이다. 아래 줄은 오른쪽으로, 스테이지 2에서 위로 올라가 위 줄은 왼쪽으로 간다.
   id는 STAGE_DEFS의 node·NODE_AMBIENCE와 같아야 한다 (스테이지 1 a, 스테이지 2 d, 스테이지 3 c3, 보스 z).

   r0:  ☠z ── ?m3 ── ⚔c3 ── $sh ── ?m2
                                    │
   r1:         ▶s ── ⚔a ── ?m1 ── ⚔d          */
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