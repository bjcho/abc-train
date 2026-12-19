# ABC 기차 (PWA)

아이패드 홈 화면에서 주소창 없이 앱처럼 열리는 알파벳 게임이에요.

## 처음 올리기 (GitHub Pages)

1. github.com에서 **New repository**를 누르고 이름을 `abc-train`으로 정해요. 무료 계정은 **Public**이어야 Pages를 쓸 수 있어요.
2. 저장소 화면의 **uploading an existing file**을 눌러 이 폴더 안의 파일 전체(`index.html`, `manifest.webmanifest`, `sw.js`, `icons` 폴더)를 끌어다 놓고 **Commit changes**를 눌러요.
3. 저장소 **Settings → Pages**에서 Source를 **Deploy from a branch**, Branch를 **main / (root)**로 고르고 **Save**를 눌러요.
4. 1~2분 뒤 `https://<내 GitHub 아이디>.github.io/abc-train/` 주소로 게임이 열려요.

## 아이패드에 설치

1. Safari에서 위 주소를 열어요.
2. 공유 버튼 → **홈 화면에 추가**를 눌러요.
3. 홈 화면의 ABC 기차 아이콘으로 열면 주소창 없이 전체 화면으로 실행돼요.
4. 한 번 열고 나면 인터넷이 없어도 플레이할 수 있어요.

## 업데이트할 때

1. 새 `index.html`과 `sw.js`를 저장소에 다시 올려요. 같은 이름으로 올리면 덮어써져요.
2. 아이패드에서 앱을 완전히 닫았다가 두 번 열면 새 버전이 적용돼요.

`sw.js` 맨 위 `VERSION` 값이 바뀌어야 아이패드가 새 파일을 받아요. 업데이트 파일을 받을 때는 이 값이 이미 바뀌어 있어요.

## 목소리

알파벳과 문장은 `audio/` 폴더의 녹음 파일(mp3)로 나와요. 아이패드 내장 음성은 홈 화면 앱에서 자주 멈춰서 바꿨어요.
`audio/voice.json`이 "문장 → 파일" 목록이에요. 목록에 없는 새 문장은 아이패드 내장 음성으로 읽어요.

### 새 문장 녹음하기

1. `pip install piper-tts`와 `winget install Gyan.FFmpeg`로 도구를 설치해요. 소리 다듬기(앞뒤 무음 자르기, 크기 -17 LUFS 맞추기, 44.1kHz 모노 64kbps mp3)는 ffmpeg가 해요.
2. [rhasspy/piper-voices](https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_US/amy/medium)에서 `en_US-amy-medium.onnx`와 `en_US-amy-medium.onnx.json`을 받아 `tools/.voices/`에 넣어요. 이 폴더는 저장소에 올리지 않아요.
3. `lc.js`의 `NEW_PHRASES`에 문장을 더해요.
4. `python tools/make_voice.py`를 실행해요. 아직 녹음이 없는 문장만 `a###.mp3`로 만들고, `audio/voice.json`과 `sw.js`(파일 목록, `VERSION`)를 고쳐요.
   - `--dry-run`을 붙이면 무엇을 만들지 목록만 보여 줘요.
   - `--only "small a"`처럼 쓰면 문장 하나만 다시 만들어요.
   - `--remake-new`를 붙이면 `NEW_PHRASES` 녹음을 모두 같은 파일 이름으로 다시 만들어요.

업데이트할 때는 `index.html`, `sw.js`와 함께 `logic.js`, `lc.js`, 새 녹음 파일도 같이 올려야 해요.

## 배경음악

`audio/bgm.mp3`를 반복 재생해요. 원곡은 "Happy Happy Kid"(nastelbom)이고, ffmpeg로 소리 크기를 -16 LUFS로 맞추고 끝의 무음을 잘라 96kbps로 줄였어요.
음악 놀이(실로폰 등)를 하는 동안에는 배경음악이 꺼졌다가, 놀이가 끝나면 다시 나와요. 다른 곡으로 바꾸려면 같은 이름으로 덮어쓰고 `sw.js`의 `VERSION`을 올리면 돼요.
