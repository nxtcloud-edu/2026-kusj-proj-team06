/* ===== 전투 키 설정 (카드 슬롯 1~10 / 간주 점프 / 일시정지) =====
   설정 화면(ui/pause.js, 타이틀·일시정지 공용)에서 바꾸고, main.js의 keydown이 여기서 판정한다.
   키는 물리 키 코드(KeyboardEvent.code)로 저장해 입력 언어·Shift와 무관하게 같은 키로 동작하고, localStorage에 남아 다시 접속해도 유지된다.
   기본값은 예전 고정 키 그대로: 슬롯 = 1 2 3 4 5 6 7 8 9 0, 간주 점프 = Space, 일시정지 = Esc.
   기본 숫자키 슬롯은 예전처럼 숫자패드·e.key 숫자도 함께 받는다 (사용자가 다른 키로 바꾸면 그 키만 받음).
   난이도(겁쟁이들의 쉼터 / 사나이 클럽)는 같은 키를 쓴다. 사나이 클럽은 마우스로 카드를 못 쓰고 키로만 쓴다 (main.js, tutorial.js).
   Esc·Enter·Tab·방향키 등 메뉴 조작 키는 다른 화면(덱·상점·맵·일시정지 메뉴)이 고정으로 쓰므로 일부는 지정할 수 없게 막는다. */

const STORE = 'beathand.keys.v1';

export const SLOT_COUNT = 10;
const slotId = i => 'slot' + i;
export const ACTIONS = [
  ...Array.from({ length: SLOT_COUNT }, (_, i) => ({ id: slotId(i), name: '카드 슬롯 ' + (i + 1) })),
  { id: 'jump', name: '간주 점프' },
  { id: 'pause', name: '일시정지 / 재개' }
];

export const DEFAULTS = (() => {
  const d = { jump: 'Space', pause: 'Escape' };
  for (let i = 0; i < SLOT_COUNT; i++) d[slotId(i)] = 'Digit' + ((i + 1) % 10);
  return d;
})();

/* 지정할 수 있는 키: 숫자·영문자·Space·방향키·기호 (모두 한 글자로 표시 가능). Esc는 일시정지에만 */
const EXTRA = {
  Space: ['Space', '_'], ArrowLeft: ['←', '←'], ArrowRight: ['→', '→'], ArrowUp: ['↑', '↑'], ArrowDown: ['↓', '↓'],
  Minus: ['-', '-'], Equal: ['=', '='], BracketLeft: ['[', '['], BracketRight: [']', ']'], Backslash: ['\\', '\\'],
  Semicolon: [';', ';'], Quote: ["'", "'"], Comma: [',', ','], Period: ['.', '.'], Slash: ['/', '/']
};
const isPlain = c => /^(Digit\d|Key[A-Z])$/.test(c);
export function canAssign(action, code) {
  if (code === 'Escape') return action === 'pause';
  return isPlain(code) || Object.prototype.hasOwnProperty.call(EXTRA, code);
}

/* 화면에 보일 이름 (설정 화면·안내 문구) / 카드 칸의 작은 키 표시 (한 글자) */
export function keyName(code) {
  if (code === 'Escape') return 'Esc';
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  return EXTRA[code] ? EXTRA[code][0] : code;
}
export function keyCap(code) {
  if (EXTRA[code]) return EXTRA[code][1];
  return keyName(code).slice(0, 1);
}

let bind = { ...DEFAULTS };
const listeners = [];
const emit = () => listeners.forEach(f => { try { f(); } catch (_) {} });
export const onKeysChange = f => { listeners.push(f); };

export const getKey = action => bind[action];
export const isDefault = () => ACTIONS.every(a => bind[a.id] === DEFAULTS[a.id]);
export const isDefaultSlots = () => ACTIONS.every(a => !a.id.startsWith('slot') || bind[a.id] === DEFAULTS[a.id]);

/* 이 동작이 실제로 받는 키 코드들 (기본 숫자키면 숫자패드도 같이) */
function codesOf(action, code) {
  const list = [code];
  if (code === DEFAULTS[action] && /^Digit\d$/.test(code)) list.push('Numpad' + code.slice(5));
  return list;
}

export function isKey(action, e) {
  const code = bind[action];
  if (!code) return false;
  if (codesOf(action, code).includes(e.code)) return true;
  return code === DEFAULTS[action] && /^Digit\d$/.test(code) && e.key === code.slice(5); // 예전처럼 e.key 숫자도 허용
}
/* 눌린 키가 가리키는 카드 슬롯 (0~9), 없으면 -1 */
export function slotFromEvent(e) {
  for (let i = 0; i < SLOT_COUNT; i++) if (isKey(slotId(i), e)) return i;
  return -1;
}
export const slotKeyName = i => keyName(bind[slotId(i)]);
export const slotKeyCap = i => keyCap(bind[slotId(i)]);

/* 다른 동작과 겹치는지. 겹치는 동작 이름 (없으면 null) */
function conflictWith(action, code) {
  const mine = codesOf(action, code);
  for (const a of ACTIONS) {
    if (a.id === action) continue;
    if (codesOf(a.id, bind[a.id]).some(c => mine.includes(c))) return a.name;
  }
  return null;
}

/* 키 지정. 성공 { ok: true }, 실패 { ok: false, msg } */
export function setKey(action, code) {
  if (!(action in DEFAULTS)) return { ok: false, msg: '알 수 없는 동작입니다.' };
  if (!canAssign(action, code)) return { ok: false, msg: '이 키는 지정할 수 없습니다. 숫자·영문자·Space·방향키·기호 키를 눌러 주세요.' };
  if (bind[action] === code) return { ok: true };
  const other = conflictWith(action, code);
  if (other) return { ok: false, msg: "'" + keyName(code) + "' 키는 이미 '" + other + "'에 지정되어 있습니다." };
  bind[action] = code;
  save();
  emit();
  return { ok: true };
}

export function resetKeys() {
  bind = { ...DEFAULTS };
  save();
  emit();
}

function save() {
  try { localStorage.setItem(STORE, JSON.stringify(bind)); } catch (_) {}
}

/* 저장된 값을 불러온다. 형식이 틀렸거나 키가 겹치면 통째로 기본값을 쓴다 */
function load() {
  try {
    const o = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (!o || typeof o !== 'object') return;
    const next = { ...DEFAULTS };
    for (const a of ACTIONS) if (typeof o[a.id] === 'string' && canAssign(a.id, o[a.id])) next[a.id] = o[a.id];
    const prev = bind;
    bind = next;
    if (ACTIONS.some(a => conflictWith(a.id, bind[a.id]))) bind = prev;
  } catch (_) {}
}
load();
