# 브레인 러너 (Brain Runner)

달리면서 퀴즈를 풀고, 정답이 적힌 문을 부수며 집까지 달려가는 블록 스타일 러너 게임입니다.
틀린 문에 한 번 부딪히면 끝나고, 몇 번째 문까지 갔는지에 따라 등급(초등학생 ~ 대학생)이 나옵니다.

- 게임: http://kusj-dl-30-s3.s3-website-us-east-1.amazonaws.com/quiz-runner/
- 소개 페이지: http://kusj-dl-30-s3.s3-website-us-east-1.amazonaws.com/quiz-runner/intro.html

## 플레이 방법

| 조작 | 키보드 | 모바일 |
|---|---|---|
| 레인 이동 | ← → | ◀ ▶ 버튼 |
| 브레인 악셀 (시간이 느려짐, 최대 5초) | S 꾹 누르기 | 악셀 버튼 |
| 소리 켜기/끄기 | M | 소리 버튼 |

- 정답 문 레인에 있으면 문 바로 앞에서 주먹이 자동으로 나가 문을 부숩니다.
- 갈림길(O/X, 두 갈래 선택)에서는 왼쪽 파란 유리문과 오른쪽 빨간 유리문 중 하나로 가야 합니다. 가운데 돌벽에 부딪히면 끝납니다.
- 문을 하나 통과할 때마다 브레인 악셀이 가득 찹니다.

## 진행 단계

| 문 | 문제 난이도 | 시간·날씨 |
|---|---|---|
| 1~3번째 | 쉬움 | 맑은 아침 |
| 4~7번째 | 보통 | 비 오는 오후 |
| 8~15번째 | 어려움 | 노을 |
| 16번째부터 | 어려움 | 눈 오는 밤 |

- 어려움 구간은 어려움 목록의 중간 50%에서 먼저 뽑고, 다 쓰면 나머지 어려움 문제를 씁니다.
- 한 판 안에서는 같은 문제가 다시 나오지 않습니다. 최근 3판에 나온 문제도 되도록 피합니다(브라우저에 저장).

## 실행 방법

빌드나 설치가 필요 없습니다. `index.html`을 브라우저로 열면 바로 실행됩니다.
`css/`, `js/` 폴더가 `index.html`과 같은 위치에 있어야 합니다.

## 파일 구조

```
quiz_runner/
├── index.html        화면 뼈대(HUD, 버튼)와 파일 불러오기
├── intro.html        게임 소개 페이지 (이미지 포함 단일 파일)
├── css/style.css     블록 스타일 UI
└── js/               아래 순서대로 불러옵니다 (index.html 참고)
    ├── questions.js  퀴즈 문제
    ├── core.js       게임 규칙: 문 생성, 레인, 자동 펀치, 속도, 점수, 등급, 문제 뽑기
    ├── config.js     공통 상수, 캔버스, 게임 상태
    ├── audio.js      효과음 (Web Audio, 음원 파일 없음)
    ├── geometry.js   도로 곡선, 갈림길(Y자), 3D→화면 변환, 글자 도우미
    ├── voxel.js      블록·타일 그리기 도구
    ├── scene.js      잔디, 포장도로, 울타리, 길가 나무·꽃밭
    ├── weather.js    하늘, 시간·날씨 변화, 끝에 보이는 집, 비·눈
    ├── pictures.js   그림 보기(태극기) 그리기
    ├── doors.js      돌 아치 문, 갈림길 유리문과 돌벽, 부서지는 조각
    ├── player.js     블록 캐릭터, 날아가는 주먹
    ├── effects.js    브레인 악셀 효과, 갈림길 안내
    ├── draw.js       한 프레임을 그리는 순서
    ├── hud.js        문제판, 안내 문구, 게이지, 시작·결과 화면
    ├── input.js      키보드, 터치 버튼, 소리 버튼
    └── main.js       게임 루프와 시작
```

## 문제 추가하기

모든 문제는 `js/questions.js`에 있습니다. 난이도별 목록(`EASY_*`, `NORMAL_*`, `HARD_*`)에 한 줄씩 넣으면 됩니다.
`e`(힌트)는 선택이고, 결과 화면에만 표시됩니다.

```js
// 객관식 (EASY_Q / NORMAL_Q / HARD_Q): 보기 3개, 첫 번째가 정답 (게임에서는 순서가 섞임)
{ q: '캐나다의 수도는?', o: ['오타와', '토론토', '밴쿠버'] },

// O/X (EASY_OX / NORMAL_OX / HARD_OX): 갈림길에서 왼쪽 O, 오른쪽 X
{ q: '앙부일구는 물시계이다.', a: 'X', e: '앙부일구는 해시계예요.' },

// 두 갈래 선택 (*_OX 목록): 보기 2개는 좌우에 무작위로 배치
{ q: '음식이 (　　　) 나왔네.', c: ['금세', '금새'], a: '금세' },

// 그림 보기: 'img:이름'은 js/pictures.js에서 그림으로 그리고, IMAGE_LABELS가 글자 이름을 정함
{ q: '올바른 태극기를 찾아라!', o: ['img:flag', 'img:flag-color', 'img:flag-mirror'] },
```

- 어려움 목록은 쉬운 것에서 어려운 순으로 대략 정렬해 두세요. 게임은 목록의 중간 부분(`core.js`의 `HARD_BAND`, 기본 25%~75%)을 먼저 씁니다.
- 빈칸은 HTML이 공백을 하나로 줄이므로 전각 공백(`　`)을 쓰세요.

## 자주 바꾸는 설정 (`js/core.js`의 `CFG`)

| 이름 | 기본값 | 뜻 |
|---|---|---|
| `v0` | 18 | 처음 달리는 속도 |
| `maxMult` | 1.5 | 10번째 문까지 올라가는 최대 속도 배수 |
| `spacing` | 54 | 문과 문 사이 거리 |
| `slowMax` | 5 | 브레인 악셀 최대 사용 시간(초) |
| `slowScale` | 0.35 | 브레인 악셀 중 시간 흐름 비율 |
| `autoRange` | 3 | 자동 펀치가 나가는 거리 |

갈림길 길이와 벌어지는 폭은 `js/config.js`의 `FORK`, `DMAX`입니다.

## S3 배포

`css/`, `js/` 폴더째 올려야 합니다. 한글이 깨지지 않게 UTF-8로 지정합니다.

```bash
cd quiz_runner
aws s3 cp js  s3://<버킷>/quiz-runner/js  --recursive --content-type "text/javascript; charset=utf-8"
aws s3 cp css s3://<버킷>/quiz-runner/css --recursive --content-type "text/css; charset=utf-8"
aws s3 cp index.html s3://<버킷>/quiz-runner/index.html --content-type "text/html; charset=utf-8"
aws s3 cp intro.html s3://<버킷>/quiz-runner/intro.html --content-type "text/html; charset=utf-8"
```

## 사용한 글꼴

- [Galmuri11](https://github.com/quiple/galmuri) (SIL Open Font License 1.1) — jsDelivr CDN에서 불러옵니다. 불러오지 못하면 시스템 한글 글꼴로 표시됩니다.
