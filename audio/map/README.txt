Free roam(맵) BGM 폴더

이 폴더에 bgm.mp3 를 넣으면 맵 화면에서 재생됩니다.
처음에는 시작점(start)부터 재생하고, 그 뒤로는 반복 구간(loopStart ~ loopEnd)을 끊김 없이 무한 반복합니다.
스테이지에 들어가면 서서히 꺼지고, 맵으로 돌아오면 다시 시작점부터 재생합니다.

설정: js\config.js 의 MAP_BGM
  file       파일 경로 (기본 audio/map/bgm.mp3)
  start      처음 재생을 시작할 위치(초). 0 = 파일 처음
  loopStart  반복 구간 시작(초). 0 = 파일 처음
  loopEnd    반복 구간 끝(초). 0 = 파일 끝
  volume     음량 0~1 (기본 0.6)
  fadeIn / fadeOut   켤 때 / 끌 때 페이드(초)

예) 인트로 8초 뒤부터 곡 끝까지 반복:  start: 0, loopStart: 8, loopEnd: 0
예) 12.5초부터 시작해 12.5~76초 반복:  start: 12.5, loopStart: 12.5, loopEnd: 76

반복 이음매를 부드럽게 하려면 loopStart/loopEnd를 마디 첫 박에 맞추세요.
파일이 없으면 조용히 건너뜁니다.
