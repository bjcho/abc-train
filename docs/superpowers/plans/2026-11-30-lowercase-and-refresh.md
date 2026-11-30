# ABC 기차 2.0 (소문자 + 놀이 개편) 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 수업을 짧고 크고 한 번에 반응하게 바꾸고, 소문자 수업과 대소문자 짝짓기를 넣고, iPad mini 가로 화면을 꽉 채운다.

**Architecture:** 게임은 지금처럼 `index.html` 한 파일(IIFE) 안에 둔다. 다만 화면 없이 계산만 하는 로직(무대 크기 계산, 놀이 고르기, 보기 만들기, 틀린 글자 기록, 다음 수업 종류)은 `logic.js`로 빼서 `node --test`로 시험한다. 소문자 획 데이터는 `lc.js`에 둔다. 두 파일은 브라우저에서는 `window.ABC`로, Node에서는 `module.exports`로 읽힌다. 녹음은 `tools/make_voice.py`로 만든다.

**Tech Stack:** 순수 HTML/CSS/JS(빌드 없음), Node 22 `node:test`(시험만), Python 3.13 + `piper-tts`(en_US-amy-medium) + ffmpeg(녹음), GitHub Pages + service worker.

**Spec:** `docs/superpowers/specs/2026-11-30-lowercase-and-refresh-design.md`

## Global Constraints

- 대상 화면은 iPad mini 6/7 가로 1133×744pt다. 무대는 **1600×1050**이고, 기존 놀이 좌표(0~1000)는 세로 가운데(위로 25px 띄움)에 놓는다.
- 최소 크기(무대 px 기준): 누르는 대상 **150px 이상**, 고르는 카드의 글자 **높이 300px 이상**, 수업 주인공 글자 **높이 450px 이상**.
- 한 화면에 고를 글자는 **3개 이하**이고, 정답은 1개다.
- 모든 탭은 `pointerdown`에서 바로 소리와 움직임으로 응답한다. 문지르기나 오래 누르기는 없다. 한 대상을 2번보다 많이 눌러야 하는 동작도 없다.
- 수업 하나는 **3분 이하**다. 구성은 만나기 → 놀이 3개 → 축하다.
- 저장 키: 기존 `abc2-done`(대문자, 형식 그대로 유지), 새 키 `abc2-done-lc`(소문자 배열), `abc2-last3`(`{"A":"find","a":"choose"}`), `abc2-miss`(`{"A":2,"b":1}`).
- 새 녹음은 Piper `en_US-amy-medium` 목소리로 만든다. 파일 이름은 `a201.mp3`부터 이어 붙이고, 기존 `a000`~`a200`은 건드리지 않는다.
- 파일을 바꿀 때마다 `sw.js`의 `VERSION`을 올리고(`abc-train-v9`부터), 새 파일은 모두 `SHELL`에 넣는다.
- 빌드 도구와 npm 의존성은 넣지 않는다. 시험은 `node --test tests/`로만 돌린다.
- 아이에게 "틀렸다"는 표시는 보이지 않게 한다. 틀리면 살짝 흔들리고 글자 이름을 말해 주는 것까지만 한다.

## Review Focus

1. **기존 사용자의 기록**: 이미 `abc2-done`에 대문자 10개가 있고 새 키는 하나도 없는 상태에서 업데이트하면, 기차의 별 1개가 그대로 보이고 오류가 나지 않아야 한다. → Task 8 시험 `nextLessonKind handles missing lc store`.
2. **빠른 연속 탭**: 정답 카드를 0.1초 안에 두 번 누르면 판은 한 번만 넘어가고, 수업 단계가 건너뛰어지지 않아야 한다. → Task 3·4 브라우저 확인 단계.
3. **녹음 누락**: 코드에서 말하는 새 문장이 `voice.json`에 없으면 iPad 내장 음성으로 넘어가서 소리가 멈출 수 있다. 새 문장은 하나도 빠짐없이 녹음되어 있어야 한다. → Task 7 시험 `every NEW_PHRASES entry has a clip`.
4. **오프라인**: 새 `logic.js`, `lc.js`, mp3가 `SHELL`에 없으면 비행기 모드에서 앱이 깨진다. → Task 1 시험 `sw SHELL lists every local script and clip`(이후 모든 Task에서 계속 통과해야 함).
5. **다른 iPad / 화면 회전**: 1024×768(iPad mini 5)이나 1180×820에서는 비율을 유지하며 줄어들고 버튼이 잘리지 않아야 한다. → Task 1 시험 `stageFor letterboxes other ratios`.

---

## 파일 구조

| 파일 | 하는 일 |
|---|---|
| `logic.js` (새로) | 화면 없는 계산: `stageFor`, `pickLessonGames`, `buildChoices`, `bumpMiss`, `nextLessonKind`, `bdpqOk` |
| `lc.js` (새로) | `STROKES_LC`, `CONF_LC`, `NEW_PHRASES` |
| `tests/logic.test.js` (새로) | `logic.js` 시험 |
| `tests/assets.test.js` (새로) | `sw.js` SHELL, `voice.json`, `lc.js` 정합성 시험 |
| `tools/make_voice.py` (새로) | 새 문장 → mp3 + `voice.json`·`sw.js` 갱신 |
| `index.html` | 화면과 놀이 (아래 Task별로 수정) |
| `sw.js` | `VERSION`, `SHELL` |
| `README.md` | 녹음 도구 사용법 한 단락 추가 |

`logic.js`와 `lc.js`의 모양:

```js
(function (root) {
  const api = { /* functions */ };
  if (typeof module !== 'undefined') module.exports = api;
  else root.ABC = Object.assign(root.ABC || {}, api);
})(this);
```

`index.html`에서는 메인 `<script>`보다 먼저 `<script src="logic.js"></script><script src="lc.js"></script>`로 읽는다.

---

# 1단계 — 지금 게임 다듬기 (대문자)

### Task 1: iPad mini 화면 맞춤 (무대 1600×1050)

**Files:**
- Create: `logic.js`, `tests/logic.test.js`, `tests/assets.test.js`
- Modify: `index.html` (`#stage`/`#scene` CSS 39행 부근, `fit()` 454-458행, 모서리 버튼 CSS, `paintTheme`·`ground()`·`showTrain()`의 하늘과 땅 크기)
- Modify: `sw.js` (`VERSION` → `abc-train-v9`, `SHELL`에 `./logic.js` 추가)

**Interfaces:**
- Produces: `stageFor(W: number, H: number) -> { S: number, x: number, y: number }` (무대 1600×1050을 화면 W×H에 넣을 때의 배율과 왼쪽 위 위치). 상수 `STAGE_W = 1600`, `STAGE_H = 1050`, `PLAY_TOP = 25`.

- [ ] **Step 1: 실패하는 시험 작성** (`tests/logic.test.js`)

```js
const test = require('node:test'); const assert = require('node:assert');
const A = require('../logic.js');
test('stageFor fills iPad mini landscape', () => {
  const r = A.stageFor(1133, 744);
  assert.ok(Math.abs(r.S - 1133 / 1600) < 1e-6);
  assert.ok(Math.abs(r.y) < 1.5 && r.x === 0);   // 빈 띠 없음(1.5pt 미만)
});
test('stageFor letterboxes other ratios', () => {
  const r = A.stageFor(1024, 768);               // iPad mini 5
  assert.ok(r.S * 1600 <= 1024 && r.S * 1050 <= 768 && r.y > 0);
  const p = A.stageFor(1180, 820);
  assert.ok(p.S * 1050 <= 820 + 1e-6 && p.x >= 0);
});
```

`tests/assets.test.js`:

```js
test('sw SHELL lists every local script and clip', () => {
  // index.html의 <script src="..."> 중 로컬 파일 + voice.json의 모든 mp3가 sw.js SHELL에 './'+이름으로 있어야 한다
});
```

- [ ] **Step 2: 실패 확인** — `node --test tests/` 를 돌리면 FAIL(`Cannot find module '../logic.js'`)이 나와야 한다.
- [ ] **Step 3: `logic.js`에 `stageFor` 구현.** `S = min(W/1600, H/1050)`, `x = (W-1600S)/2`, `y = (H-1050S)/2`. `fit()`은 이 함수를 쓰도록 바꾼다.
- [ ] **Step 4: 화면 반영**
  - `#stage`는 1600×1050으로 하고, `#scene`은 `top:25px; height:1000px`로 둔다.
  - 하늘과 배경은 `top:-25px; height:1050px`로 넓히고, 땅은 무대 바닥까지 이어지게 한다.
  - 모서리 버튼(홈, 음악, 넘기기, 스티커북, 설정, `#dots`, `#badge`)은 무대 가장자리 기준으로 다시 놓고, `env(safe-area-inset-*)`를 `S`로 나눈 값만큼 안쪽으로 민다.
  - `pt()`는 `#scene` 기준 좌표(위 25px을 뺀 값)를 돌려주게 해서, 기존 놀이 좌표가 그대로 맞게 한다.
  - `logic.js`를 `<script>`로 넣고 `SHELL`에 추가한다.
- [ ] **Step 5: 시험 통과** — `node --test tests/` 를 돌리면 전부 PASS여야 한다.
- [ ] **Step 6: 브라우저 확인**
  - `python -m http.server 8080`을 띄우고, 내장 브라우저를 1133×744 크기로 연다.
  - 기차 화면과 A·D·M 수업 화면에서 위아래 빈 띠가 없는지, 모서리 버튼이 잘리지 않는지 확인한다.
  - 1024×768에서는 위아래 띠만 생기는지 확인한다.
  - 조각 맞추기에서 끌어다 놓은 조각이 제자리에 딱 붙는지 확인한다(좌표가 어긋나지 않았는지 보는 것).
- [ ] **Step 7: 커밋** — `git add logic.js tests index.html sw.js && git commit -m "Fit the stage to iPad mini landscape"`

### Task 2: 수업 = 만나기 → 놀이 3개 → 축하

**Files:**
- Modify: `logic.js`, `tests/logic.test.js`
- Modify: `index.html` (`STEPS` 809행, `startLesson`/`runStep` 811-825행, `meet` 841-863행)

**Interfaces:**
- Consumes: `store(k, v)` (index.html)
- Produces: `pickLessonGames(letter: string, last: string|null, rng: () => number) -> [string, string, string]`. 반환하는 이름은 `'signature' | 'puzzle' | 'choose' | 'find' | 'music' | 'trace'`이고, 항상 `['signature', 'puzzle', X]` 모양이다. X는 `['choose','find','music','trace']` 중 `last`가 아닌 것이다.

- [ ] **Step 1: 실패하는 시험 작성**

```js
test('pickLessonGames keeps signature+puzzle and varies the third', () => {
  for (let i = 0; i < 50; i++) {
    const g = A.pickLessonGames('A', 'find', Math.random);
    assert.deepStrictEqual(g.slice(0, 2), ['signature', 'puzzle']);
    assert.ok(['choose', 'music', 'trace'].includes(g[2]));
  }
  assert.strictEqual(A.pickLessonGames('B', null, () => 0)[2], 'choose');
});
```

- [ ] **Step 2: 실패 확인** — `node --test tests/` 를 돌리면 FAIL(`pickLessonGames is not a function`)이 나와야 한다.
- [ ] **Step 3: 구현**
  - `pickLessonGames`를 만든다.
  - `startLesson`에서 이 함수로 `cur.steps = [meet, ...3개, celebrate]`를 만든다. 고른 3번째 놀이는 `abc2-last3[l]`에 저장한다.
  - `runStep`과 `#dots`는 `cur.steps`를 쓰게 바꾼다(점 5개).
  - `meet`는 글자 그리기, "This is A", 날아가기까지 **2초 안쪽**으로 줄인다. `INTRO` 문장은 빼고, 대신 `celebrate`에서 말하게 한다.
- [ ] **Step 4: 시험 통과 + 브라우저 확인**
  - A 수업을 두 번 했을 때 3번째 놀이가 서로 다르게 나오는지 확인한다.
  - 넘기기 버튼을 연달아 눌러도 축하 화면까지 정상으로 가는지 확인한다.
  - 수업 한 번이 3분 안에 끝나는지 시간을 재서 확인한다.
- [ ] **Step 5: 커밋** — `"Shorten lessons to three games, vary the third"`

### Task 3: 찾기 = 큰 카드 3장 중 1장, 3판

**Files:**
- Modify: `logic.js`, `tests/logic.test.js`
- Modify: `index.html` (`find` 1088-1129행, `findThemed` 1405행~, 카드 CSS)

**Interfaces:**
- Produces: `buildChoices(target: string, conf: string[], pool: string[], miss: Record<string,number>, rng) -> string[]`. 길이 3, 정답 1개, 중복 없음. 헷갈리는 글자는 `miss`가 큰 것 → `conf` 순서 → `pool` 무작위 순서로 고르고, 마지막에 섞는다. 이 Task에서는 `miss`에 `{}`를 넘긴다.

- [ ] **Step 1: 실패하는 시험 작성**

```js
test('buildChoices gives 3 unique with one target', () => {
  const c = A.buildChoices('A', ['H', 'V', 'N', 'K'], [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'], {}, Math.random);
  assert.strictEqual(c.length, 3); assert.strictEqual(new Set(c).size, 3);
  assert.strictEqual(c.filter(x => x === 'A').length, 1);
});
test('buildChoices prefers missed letters', () => {
  const c = A.buildChoices('A', ['H', 'V'], [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'], { R: 3 }, Math.random);
  assert.ok(c.includes('R'));
});
```

- [ ] **Step 2: 실패 확인** — `node --test tests/` 를 돌리면 FAIL이 나와야 한다.
- [ ] **Step 3: 구현**
  - `find`: 카드 3장을 가로로 놓는다. 카드는 각각 누르는 영역 300px 이상, 글자 높이 300px 이상이다. 위치는 화면 가운데 줄이고, 2~3초 주기로 살짝 위아래로 둥실거린다(위치 이동은 없다).
  - 정답이면: 카드가 커지고 반짝이고 글자 이름을 말한다. 1.2초 뒤 다음 판으로 간다. 판이 넘어가는 동안은 탭을 잠근다.
  - 오답이면: 카드가 흔들리고 그 글자 이름을 말한다.
  - 3판을 하면 `flowers()`와 칭찬이 나오고 `next()`로 간다.
  - `findThemed`도 같은 규칙으로 바꾼다. 실려 오는 것(`CARRIER`)은 카드 3장을 싣고 들어와서 멈춘다.
- [ ] **Step 4: 시험 통과 + 브라우저 확인**
  - A(기본)와 E(테마) 찾기에서 카드 3장이 나오고 3판이면 끝나는지 확인한다.
  - 정답 카드를 빠르게 두 번 눌러도 판이 한 번만 넘어가는지 확인한다.
- [ ] **Step 5: 커밋** — `"Find game: three big cards, one answer, three rounds"`

### Task 4: 한 번에 반응하는 탭

**Files:**
- Modify: `index.html` (`digGame` 1267-1313, `rubGame`(W, X 놀이), `tapStates`(E, L, O, Q, S, U), `whackGame`(M), `choose` 1937-1961, `.ccard`·`.float` 등 대상 CSS)

**Interfaces:** 없음 (화면만 바뀜)

- [ ] **Step 1: 땅파기를 한 번 톡으로**: 흙더미 `pointerdown` 한 번이면 `dirt()`를 3번 튀기고 흙더미를 줄인 뒤 `reveal()`을 부른다. 문지르기 코드와 손가락 힌트의 좌우 흔들기는 없애고, 힌트는 톡 치는 모양으로 바꾼다.
- [ ] **Step 2: `rubGame`(W, X)도 같은 방식**으로 바꾼다. 덮개를 한 번 치면 걷히고, 아래 그림이 나온다.
- [ ] **Step 3: `tapStates`**: 대상마다 2번 넘게 누르지 않게 `states`를 줄인다. E는 `['🥚','🐣']`, S는 `['🌱','🌻']`처럼 바꾼다. 누를 때마다 소리와 통통 튀는 움직임이 꼭 나오게 한다.
- [ ] **Step 4: `whackGame`(M)**: 쥐가 올라와 있는 시간을 2초 이상으로 늘리고, 누르는 영역을 쥐 그림보다 크게(150px 이상) 잡는다.
- [ ] **Step 5: `choose`**: `click`을 `pointerdown`으로 바꾸고, 카드 크기를 Global Constraints의 최소 크기에 맞춘다.
- [ ] **Step 6: 남은 놀이 점검**: `index.html`에서 `addEventListener('click'`과 `pointermove`를 모두 찾는다. 아이가 누르는 대상에 걸린 것은 위 기준으로 바꾸고, 부모 화면(설정, 스티커북)은 그대로 둔다. 바꾼 목록은 커밋 메시지에 적는다.
- [ ] **Step 7: 브라우저 확인** (1133×744, 터치 흉내 켜고)
  - D, W, X, E, M 놀이를 각각 한 번씩 끝까지 해 본다. 모든 대상이 한 번(E, S는 두 번) 누르면 반응해야 한다.
  - 정답을 빠르게 두 번 눌러도 단계가 건너뛰어지지 않아야 한다.
- [ ] **Step 8: 커밋** — `"Every tap answers at once: one-tap dig and wash, bigger targets"`

### Task 5: 단순한 화면 + 1단계 배포

**Files:**
- Modify: `index.html` (`paintTheme` 1242행~, `THEME` 장식 목록, `celebrate`, 글자 크기 CSS), `sw.js`

- [ ] **Step 1: 수업 장식 줄이기**: `THEME[*].deco`는 글자마다 하늘 쪽 1개와 땅 쪽 1개만 남긴다. 장식이 놀이 영역(가운데 1000×700)을 가리지 않게 한다.
- [ ] **Step 2: 크기 점검**: 수업 주인공 글자(`meet`, `celebrate`, `puzzle`, `trace`)는 높이 450px 이상, 고르는 카드는 300px 이상이 되게 한다. 조각 맞추기는 `SZ`를 520 이상으로 키우고, 조각들이 놓이는 칸도 함께 넓힌다.
- [ ] **Step 3: `VERSION` 올림 + 시험** — `node --test tests/` 를 돌리면 PASS여야 한다.
- [ ] **Step 4: 브라우저 확인**: A부터 F까지 수업을 하나씩 해 보고 스크린샷을 남긴다. 사용자에게 보여 준다.
- [ ] **Step 5: 커밋 후 사용자에게 배포를 확인받는다** — `"Calmer lesson screens, bigger letters"`. push(GitHub Pages 배포)는 사용자가 허락한 뒤에만 한다.

> **1단계 체크포인트:** 은우가 iPad mini로 해 본 반응을 들은 뒤 2단계로 간다. 반응에 따라 이 계획을 고칠 수 있다.

---

# 2단계 — 소문자 준비

### Task 6: 소문자 획 데이터와 글자 표시

**Files:**
- Create: `lc.js`
- Modify: `tests/assets.test.js`, `index.html` (`letterSVG` 690행, `capHTML`, `puzzle`, `trace`), `sw.js`

**Interfaces:**
- Produces:
  - `STROKES_LC: Record<'a'..'z', string[]>`. SVG path 문자열이고, 좌표계는 대문자 `STROKES`와 같은 `-8..108`(viewBox `-8 -8 116 116`)이다. 기준선: 대문자 키(위) y=10, x-height y=40, 바닥선 y=90, 아래로 내려가는 획 끝 y≤106.
  - `CONF_LC: Record<'a'..'z', string[]>`. 예: `b:['d','p','h']`, `d:['b','q','a']`, `p:['q','b','d']`, `q:['p','g','d']`, `n:['u','h','m']`, `u:['n','v']`, `i:['l','j']`, `l:['i','t']`.
  - index.html의 `glyph(l: string) -> string`(대소문자를 가리지 않는 `capHTML` 대체), `strokesOf(l: string) -> string[]`(대문자면 `STROKES`, 소문자면 `STROKES_LC`).
  - `letterSVG`, `puzzle`, `trace`는 `strokesOf`를 쓴다.

- [ ] **Step 1: 실패하는 시험 작성**

```js
test('STROKES_LC covers a-z with 1..3 in-bounds paths', () => {
  const { STROKES_LC } = require('../lc.js');
  for (const c of 'abcdefghijklmnopqrstuvwxyz') {
    const ps = STROKES_LC[c]; assert.ok(ps && ps.length >= 1 && ps.length <= 3, c);
    for (const n of ps.join(' ').match(/-?\d+(\.\d+)?/g).map(Number)) assert.ok(n >= -8 && n <= 108, c + ' ' + n);
  }
});
test('CONF_LC entries are lowercase letters, not self', () => { /* 모든 키 a-z, 값에 자기 자신 없음 */ });
```

- [ ] **Step 2: 실패 확인** — `node --test tests/` 를 돌리면 FAIL이 나와야 한다.
- [ ] **Step 3: `lc.js` 작성**: 소문자 26개의 획을 만든다. 조각 맞추기는 획이 1개인 글자를 반으로 나누니까, 획 수는 아이가 끼우기 쉽게 1~3개로 맞춘다. a, g는 Baloo 2 글꼴 모양을 따른다. `index.html`과 `SHELL`에 추가한다.
- [ ] **Step 4: 눈으로 확인하는 화면**: `index.html?strokes`로 열면 52글자(대문자와 소문자) 획이 격자로 그려지는 개발용 화면을 띄운다. 이 화면은 아이가 볼 수 없다.
- [ ] **Step 5: 시험 통과 + 브라우저 확인**
  - `?strokes` 화면에서 소문자가 기준선에 맞는지, 대문자 옆에 놓았을 때 크기가 자연스러운지 스크린샷으로 확인한다.
  - 콘솔에서 `puzzle('b', ()=>{})`를 불러 조각 맞추기가 끝까지 되는지 확인한다.
- [ ] **Step 6: 커밋** — `"Add lowercase stroke data and case-aware letter drawing"`

### Task 7: 녹음 도구와 새 문장

**Files:**
- Create: `tools/make_voice.py`
- Modify: `lc.js` (`NEW_PHRASES` 추가), `audio/voice.json`, `audio/a201.mp3~`, `sw.js`, `README.md`, `tests/assets.test.js`

**Interfaces:**
- Produces: `NEW_PHRASES: string[]`(lc.js). 아래 목록을 그대로 넣는다.
  - `small a`부터 `small z`까지 26개
  - `big A`부터 `big Z`까지 26개
  - `Big A, small a!`부터 `Big Z, small z!`까지 26개
  - 고정 문장: `Find the small one!`, `Which one is small`, `Put it on the train!`, `Small letters!`, `Choo choo!`, `They match!`
  - 코드는 이 문장을 그대로 `speak()`에 넘긴다. 문장 하나만 넘기거나, `['Which one is small', 'a']`처럼 기존 글자 클립과 이어 붙인다.
- CLI: `python tools/make_voice.py [--dry-run]`. `lc.js`의 `NEW_PHRASES` 중 `voice.json`에 없는 문장만 만들고, `voice.json`과 `sw.js` `SHELL`을 고친다.

- [ ] **Step 1: 실패하는 시험 작성**

```js
test('every NEW_PHRASES entry has a clip', () => {
  const { NEW_PHRASES } = require('../lc.js'); const v = require('../audio/voice.json');
  for (const p of NEW_PHRASES) { assert.ok(v[p], p); assert.ok(fs.existsSync('audio/' + v[p]), v[p]); }
});
```

- [ ] **Step 2: 실패 확인** — `node --test tests/` 를 돌리면 FAIL(`small a`)이 나와야 한다.
- [ ] **Step 3: 도구 준비**
  - `pip install piper-tts`를 설치하고, `en_US-amy-medium.onnx`와 `.json` 모델 파일을 `tools/.voices/`에 받는다. 이 폴더는 `.gitignore`에 넣는다.
  - ffmpeg가 있는지 확인한다.
  - 다운로드는 사용자에게 파일 이름과 크기(약 60MB)를 말하고 허락받은 뒤에 한다.
- [ ] **Step 4: `make_voice.py` 구현**
  - Piper로 wav를 만들고, ffmpeg `loudnorm=I=-16:TP=-1.5`로 소리 크기를 맞춘 뒤, mono 22.05kHz mp3(VBR q5)로 바꾼다.
  - 번호는 `voice.json`의 가장 큰 번호 다음부터 붙인다.
  - `sw.js`에서는 `SHELL` 배열 끝에 추가하고, `VERSION`의 숫자를 1 올린다.
- [ ] **Step 5: 기존 목소리와 비교**: 기존 클립(`a037.mp3` "Good job!")과 새 클립 하나를 이어서 들어 보고, 목소리와 크기가 같은지 사용자에게 들려준다. 다르면 이 단계에서 멈추고 보고한다.
- [ ] **Step 6: 생성 + 시험 통과** — `python tools/make_voice.py` 후 `node --test tests/` 를 돌리면 PASS여야 한다.
- [ ] **Step 7: README에 녹음 도구 사용법을 한 단락 추가하고 커밋** — `"Add voice tool and lowercase phrases"`

---

# 3단계 — 소문자 수업과 짝짓기

### Task 8: 진행 기록과 기차 칸 `Aa`

**Files:**
- Modify: `logic.js`, `tests/logic.test.js`, `index.html` (`done` 751행, `showTrain` 771-801, `finishLesson` 826, `.car` CSS)

**Interfaces:**
- Produces: `nextLessonKind(L: string, done: Set<string>, doneLc: Set<string>, lastKind: 'uc'|'lc'|null) -> 'uc'|'lc'`. 대문자를 아직 못 끝냈으면 `'uc'`, 대문자만 끝냈으면 `'lc'`, 둘 다 끝냈으면 `lastKind`의 반대(없으면 `'lc'`)를 돌려준다. 여기서 `L`은 대문자 한 글자다.
- index.html: `startLesson(L, kind)`. `cur = { l, kind, steps, step }`이고, `kind==='lc'`이면 `cur.l`은 소문자다.

- [ ] **Step 1: 실패하는 시험 작성**

```js
test('nextLessonKind', () => {
  const s = a => new Set(a);
  assert.strictEqual(A.nextLessonKind('A', s([]), s([]), null), 'uc');
  assert.strictEqual(A.nextLessonKind('A', s(['A']), s([]), null), 'lc');
  assert.strictEqual(A.nextLessonKind('A', s(['A']), s(['a']), 'lc'), 'uc');
  assert.strictEqual(A.nextLessonKind('A', s(['A']), s(['a']), 'uc'), 'lc');
});
test('nextLessonKind handles missing lc store', () => {
  assert.strictEqual(A.nextLessonKind('B', new Set(['B']), new Set(), null), 'lc');
});
```

- [ ] **Step 2: 실패 확인** — `node --test tests/` 를 돌리면 FAIL이 나와야 한다.
- [ ] **Step 3: 구현**
  - `doneLc`는 `store('abc2-done-lc') || []`로 읽는다.
  - 칸 앞면은 `<big>A</big><small>a</small>`이고, 소문자는 대문자 높이의 60%로 한다.
  - 별 자리는 2개다. 대문자를 끝내면 1개, 소문자까지 끝내면 2개가 켜진다.
  - 칸을 누르면 `nextLessonKind`로 수업 종류를 정한다. 칸마다 마지막에 한 종류는 `abc2-last3`과 같은 방식의 `abc2-lastkind`에 저장한다.
  - `finishLesson`은 `kind`에 따라 맞는 기록에 넣는다.
  - `.next` 표시는 대문자를 아직 못 끝낸 첫 칸에 붙인다. 대문자 26개를 다 끝냈으면 소문자를 아직 못 끝낸 첫 칸에 붙인다.
- [ ] **Step 4: 시험 통과 + 브라우저 확인**
  - localStorage에 `abc2-done=["A","B"]`만 넣고 열었을 때, A와 B 칸에 별이 1개 있고 오류가 없는지 확인한다.
  - A 칸을 누르면 소문자 수업으로 가는지 확인한다.
- [ ] **Step 5: 커밋** — `"Train cars show Aa with two stars; pick upper or lower lesson"`

### Task 9: 소문자 수업과 "짝 태우기"

**Files:**
- Modify: `index.html` (`startLesson`, `meet`, `choose`, `find`, `trace`, `celebrate`, 새 함수 `matchTrain`)
- Modify: `logic.js` (`pickLessonGames`에 `kind` 추가), `tests/logic.test.js`

**Interfaces:**
- Consumes: `buildChoices`, `CONF_LC`, `NEW_PHRASES`, `strokesOf`, `glyph`
- Produces:
  - `pickLessonGames(letter, last, rng, kind='uc')`. `kind==='lc'`이면 `['match', 'puzzle', X]`이고, X는 `['choose','find','trace']` 중 `last`가 아닌 것이다.
  - `matchTrain(l: string /* 소문자 */, next: () => void)`

- [ ] **Step 1: 실패하는 시험 작성**: `pickLessonGames('a', 'trace', rng, 'lc')`는 `['match','puzzle',x]`이고 `x ∈ {choose, find}`여야 한다.
- [ ] **Step 2: 실패 확인 → 구현**
  - `meet`(소문자): 대문자가 왼쪽에 서 있고 소문자가 그려진다. `Big A, small a!`라고 말한다. 2초 안쪽이다.
  - `matchTrain`:
    - 왼쪽에서 기관차와 칸 하나가 들어온다. 칸에는 대문자가 300px 이상 크기로 타 있다.
    - 아래에 소문자 카드 3장(`buildChoices`)이 놓인다.
    - 정답 카드를 칸 근처(130px 이내)에 놓으면 딱 붙고, `They match!`라고 말한 뒤 `sfx.toot()`과 함께 기차가 오른쪽으로 떠난다.
    - 오답 카드는 흔들리며 제자리로 돌아가고 그 글자 이름을 말한다.
    - 3판을 하고 끝난다. 시작할 때 `Put it on the train!`이라고 말한다.
  - `choose`, `find`, `trace`, `celebrate`는 `cur.kind==='lc'`일 때 `glyph`, `strokesOf`, `CONF_LC`, `small x` 문장을 쓴다.
  - 소문자 수업에서는 글자 전용 놀이(`signature`)를 쓰지 않는다.
- [ ] **Step 3: 시험 통과 + 브라우저 확인**
  - b 소문자 수업을 처음부터 끝까지 해 본다. 3분 안에 끝나야 하고, 모든 문장이 녹음 클립으로 나와야 한다(콘솔에 speechSynthesis 대체 경고가 없어야 함).
  - 짝 태우기에서 카드를 끌다가 놓쳤을 때 제자리로 돌아오는지 확인한다.
- [ ] **Step 4: 커밋** — `"Lowercase lessons with the match-the-train game"`

### Task 10: 스티커북 두 자리

**Files:**
- Modify: `index.html` (`openBook` 1998-2008, `.cell` CSS)

- [ ] **Step 1: 구현**
  - 칸마다 대문자 스티커와 소문자 스티커 자리를 나란히 둔다.
  - 제목은 `스티커북 ${done.size + doneLc.size} / 52`로 바꾼다.
  - 소문자 스티커는 동물 그림 + 작은 소문자다. 누르면 `Big A, small a!`라고 말한다.
- [ ] **Step 2: 브라우저 확인**: 1133×744에서 52칸이 한 화면에 잘리지 않고 들어가는지 확인한다(스크롤은 허용).
- [ ] **Step 3: 커밋** — `"Sticker book holds upper and lower stickers"`

---

# 4단계 — 헷갈리는 글자 챙기기

### Task 11: 틀린 글자 기억과 b/d/p/q 단계

**Files:**
- Modify: `logic.js`, `tests/logic.test.js`, `index.html` (`choose`, `find`, `findThemed`, `matchTrain`의 보기 만들기와 오답 처리)

**Interfaces:**
- Produces:
  - `bumpMiss(miss: Record<string,number>, key: string, delta: 1|-1) -> Record<string,number>`. 새 객체를 돌려준다. 값은 0~5 범위로 묶고, 0이 되면 키를 지운다.
  - `bdpqOk(target: string, candidate: string, doneLc: Set<string>) -> boolean`. `target`과 `candidate`가 둘 다 `bdpq` 안에 있으면 **둘 다** `doneLc`에 있을 때만 true이고, 나머지는 항상 true다.
  - `buildChoices`의 헷갈리는 글자 후보는 `bdpqOk`를 통과한 것만 쓴다(소문자일 때). 이를 위해 인자 `doneLc`를 추가한다: `buildChoices(target, conf, pool, miss, rng, doneLc = null)`.

- [ ] **Step 1: 실패하는 시험 작성**

```js
test('bumpMiss clamps and clears', () => {
  let m = {}; for (let i = 0; i < 9; i++) m = A.bumpMiss(m, 'b', 1);
  assert.strictEqual(m.b, 5);
  for (let i = 0; i < 5; i++) m = A.bumpMiss(m, 'b', -1);
  assert.ok(!('b' in m));
});
test('bdpq stay apart until both are learned', () => {
  for (let i = 0; i < 30; i++) {
    const c = A.buildChoices('b', ['d', 'p', 'h'], [...'abcdefghijklmnopqrstuvwxyz'], {}, Math.random, new Set(['b']));
    assert.ok(!c.some(x => 'dpq'.includes(x)));
  }
  const c2 = A.buildChoices('b', ['d', 'h'], ['e', 'f', 'k'], {}, Math.random, new Set(['b', 'd']));
  assert.ok(c2.includes('d'));   // 둘 다 배운 뒤에는 conf 1순위인 d가 들어온다
});
```

- [ ] **Step 2: 실패 확인 → 구현**
  - 오답을 누르면 `bumpMiss(miss, target, 1)`과 `bumpMiss(miss, 누른 글자, 1)`을 기록한다.
  - 정답을 첫 시도에 맞히면 `bumpMiss(miss, target, -1)`을 기록한다.
  - 기록은 `store('abc2-miss')`에 저장한다.
  - 대문자와 소문자는 글자 자체(`A`/`a`)로 구분된다.
- [ ] **Step 3: 시험 통과 + 브라우저 확인**: `abc2-miss={"R":3}`을 넣고 A 고르기를 열었을 때 R이 자주 보기에 나오는지 확인한다. 화면에 틀린 횟수 같은 표시가 없어야 한다.
- [ ] **Step 4: 커밋** — `"Remember mixed-up letters and bring them back more often"`

### Task 12: 마무리

**Files:** `sw.js`, `README.md`

- [ ] **Step 1**: `VERSION`을 올리고 `node --test tests/`를 돌려 전부 PASS인지 확인한다.
- [ ] **Step 2**: 1133×744에서 처음 사용자(localStorage 비움)와 기존 사용자(`abc2-done` 26개) 두 경우로 각각 대문자 수업 1개와 소문자 수업 1개를 끝까지 해 본다.
- [ ] **Step 3**: 오프라인 확인. 서비스 워커가 설치된 뒤 개발자 도구에서 오프라인으로 바꾸고 새로고침해서, 소문자 수업의 소리가 나오는지 확인한다.
- [ ] **Step 4**: README "업데이트할 때" 절에 새 파일(`logic.js`, `lc.js`)도 함께 올려야 한다고 적는다. 커밋한다. push는 사용자 허락 후에 한다.
