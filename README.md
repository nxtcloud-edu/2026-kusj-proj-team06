<div align="center">

<img src="title2.png" alt="비트 핸드 타이틀" width="360">

# 🥁 BEAT HAND · 비트 핸드

### 박자에 맞춰 카드를 내리찍는 리듬 덱빌딩 로그라이트

<p>
  <img alt="HTML5" src="https://img.shields.io/badge/HTML5-Canvas%20%2B%20Web%20Audio-e34f26?style=for-the-badge&logo=html5&logoColor=white">
  <img alt="JavaScript" src="https://img.shields.io/badge/Vanilla%20JS-ES%20Modules-f7df1e?style=for-the-badge&logo=javascript&logoColor=black">
  <img alt="No build" src="https://img.shields.io/badge/Build-None-2f9e6b?style=for-the-badge">
  <img alt="Offline" src="https://img.shields.io/badge/Offline-100%25-7a2fc2?style=for-the-badge">
</p>

<img src="character/preview_green_walk.gif" alt="green" height="96">
<img src="character/preview_black_walk.gif" alt="black" height="96">
<img src="character/preview_blue_walk.gif" alt="blue" height="96">

**세 명의 밴드가 재즈바에서 마왕성까지, 드럼 하나로 무대를 부순다.**

</div>

---

## ⚡ 한 줄 소개

음악이 흐르는 동안 **숫자키 1~0을 박자에 맞춰** 눌러 손패의 카드를 낸다.
정확할수록 피해가 커지고, 콤보가 쌓일수록 **곡의 악기 레이어가 하나씩 살아난다.**
틀리면 손패가 `헛박`으로 막히고, 패가 가득 차면 끝이다.

> 리듬 게임의 손맛 × 덱빌딩의 수 싸움 × 도트 아트 무대 연출

---

## 🎸 특징

| | |
| --- | --- |
| 🥁 **박자 = 행동** | 카드는 누르는 순간 즉시 발동. 판정(Perfect / Good / Normal / Bad / Miss)이 곧 피해와 콤보 |
| 🎼 **살아나는 음악** | 멀티스템 L0~L5. 콤보 5·10·18·25마다 레이어가 붙고, 끊기면 위에서부터 한 겹씩 꺼진다 |
| ⚔️ **섞여 오는 적 박** | 스테이지 2부터 플레이어 박과 적 박이 사이클마다 다른 위치로 섞여 나온다 |
| ⚡ **더블 타임** | 곡의 지정 마디에서 노트가 2배. 적은 반 박마다 헛박을 꽂고, 보스는 칸을 점멸시켜 예고한다 |
| 🗺️ **역ㄷ자 월드맵** | 굽이진 길, 절벽, 구름 띠, 반딧불과 불씨. 카메라가 캐릭터를 따라가고 마왕성에서 전체가 열린다 |
| 🏟️ **스테이지별 무대** | 재즈바 · 랩배틀 · 락 페스티벌 · 마왕성 락 콘서트 — 박자에 맞춰 움직이는 도트 무대 |
| 🃏 **도트 카드 UI** | 5:7 카드, 속성(공격 · 스킬 · 적), 도트 그림, 박자 링이 된 테두리 |
| 🛠️ **제작 도구 내장** | 탭으로 1박·플레이어 시작 박 찍기, 루프 확인, 마디 표시, 오토파일럿, osu! 채보 읽기 |

---

## 🗺️ 스테이지

<div align="center">

| | 스테이지 | 무대 | 적 |
| :-: | --- | --- | --- |
| <img src="buildings/jazzbar_iso.png" height="72"> | **1 · 재즈** | 붉은 발랑스와 전구 기둥의 재즈바 | 네온 쥐 → <img src="character/fletcher_kof_sprite_1x.png" height="40"> 플레처 |
| <img src="buildings/brooklyn_iso_idle.gif" height="72"> | **2 · 브루클린** | 청록 벽돌, 형광등, 뛰는 관중의 랩배틀 | <img src="character/rapper_sprite.png" height="40"> 래퍼 → ? |
| <img src="buildings/rock_stage_blink.gif" height="72"> | **3 · 락 페스티벌** | 트러스, LED 스크린, 박자 조명과 불기둥 | ? |
| <img src="buildings/castle_iso.gif" height="72"> | **☠ 마왕성** | 지옥 하늘 아래 붉은 악마의 락 콘서트 | 마왕 |

<img src="buildings/question_mark_float.gif" height="56"> 미스터리 · <img src="buildings/shop_building_1x.png" height="48"> 상점 (아이템 ⏭ 간주 점프)

</div>

---

## 🚀 실행

빌드도, 설치도, 인터넷도 필요 없다. 정적 서버만 있으면 된다.

```bash
# Windows: 더블클릭
실행.bat

# 또는 직접 (Python 3)
python -m http.server 8000 --bind 127.0.0.1
# → http://127.0.0.1:8000
```

> `index.html`을 파일로 바로 열면 ES 모듈이 막힌다. 꼭 로컬 서버로 열 것.

---

## 🎮 조작

| 키 | 동작 |
| :-: | --- |
| `1` ~ `0` | 그 칸의 카드를 **지금 박자에** 낸다 |
| `Space` | 전투: ⏭ 간주 점프 사용 · 맵: 스테이지 입장 |
| `← → ↑ ↓` | 맵에서 이동 (굽이진 길을 따라 걷는다) |
| `` ` `` | 개발자 도구 사이드 패널 열기/닫기 |
| `T` / `Y` / `P` | (루프 확인 중) 1박 찍기 / 플레이어 시작 박 찍기 / 일시정지 |

---

## 🃏 카드

| 카드 | 속성 | 효과 |
| --- | :-: | --- |
| **탭** | 🟥 공격 | 2 피해 |
| **크레셴도** | 🟥 공격 | 2 피해, 이어 낼수록 +1 (최대 +4) |
| **포르테** | 🟥 공격 | 2 피해, Perfect면 4 |
| **카운트인** | 🟩 스킬 | 다음 피해 +3 |
| **헛박** | 🟪 적 | 1 피해, 쓰면 소멸 — 패를 막는 주범 |
| **불협화음** | ⬛ 적 | 콤보 0 + 헛박 1장 |
| **타임업** | 🟪 적 | 정산 때 패에 있으면 헛박 +2 |

콤보 배율 `×(1 + 0.1 × 콤보)` 최대 ×2.0 · 연속 판정 패시브: 튜닝 · 브레이크 · 퍼펙트 크래시 · 클라이맥스

---

## 🧱 구조

```text
beat-hand/
├── index.html · 실행.bat · 명세서.md      # 진입점 · 실행기 · 전체 설계 문서
├── css/style.css
├── js/
│   ├── main.js · config.js · state.js      # 루프 · 데이터(스테이지·카드·음원) · 상태
│   ├── audio/    engine · stem · sfx · mapAudio · titleAudio
│   ├── game/     battle · timing · map · mapArt · osu
│   ├── stage/    room · pxui · card · pixel · theme_jazz/rap/rock/demon
│   └── ui/       render · stemPanel · deck · shop · title · cutscene · iris · devPanel
├── audio/        stage1 · stage2 · stage3 · boss · map · title   # 멀티스템 L0~L5 + finale
├── buildings/ · character/ · intro/                             # 도트 에셋
└── tools/        chart-maker.html · stage_sketch_*.html · card_layout_demon.html
```

- **Web Audio**로 스템을 샘플 단위로 이어 붙여 루프하고, 출력 지연을 측정해 판정과 화면을 맞춘다.
- 무대와 UI는 **도트 캔버스**로 그린다 (방 높이 약 220칸 해상도 → 픽셀 그대로 확대).
- 모든 규칙과 수치는 [`명세서.md`](명세서.md)에 정리되어 있다.

---

<div align="center">

**🥁 박자를 놓치면, 손이 막힌다.**

<sub>Made with Canvas, Web Audio and too many drum hits.</sub>

</div>
