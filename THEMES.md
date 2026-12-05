# 테마 만들기

게임 규칙은 `game.js`에 있고, 화면에 나오는 내용은 모두 테마에 있습니다.
테마를 추가하는 방법은 두 가지입니다.

1. **파일로 추가**: `themes/내테마.js`를 만들고 `GameThemes.register({...})`를 호출합니다.
   그다음 `index.html`의 `game.js` 앞에 `<script src="themes/내테마.js"></script>`를 넣습니다.
2. **편집기로 추가**: ☰ 메뉴 → "테마 만들기"(`editor.html`)에서 칸을 채웁니다.
   기본 테마를 복사해서 시작할 수 있고, 만든 테마는 그 브라우저에만 저장됩니다.
   "파일로 내려받기"로 받은 `.json`은 아래 필드를 그대로 담고 있어, 다른 기기의 편집기에서 "파일 불러오기"로 넣을 수 있습니다.

파일로 추가했거나 그림을 바꿨다면 올리기 전에 아래를 실행하세요. 오프라인 저장 목록과 버전이 바뀌어야 기기들이 새 버전을 받습니다.

```
node tools/build-library.js   # 편집기 그림 모음 (tools/art/*.js 를 바꿨을 때)
node tools/build-sw.js        # 오프라인 저장 목록과 버전 (무엇이든 바꿨을 때)
```

## 필드

| 필드 | 필수 | 설명 |
|---|---|---|
| `id` | | 고유 이름. 같은 id로 다시 등록하면 기존 테마를 덮어씁니다. |
| `name` | ✔ | 메뉴와 상단에 보이는 이름 |
| `icon`, `description` | | 메뉴 카드에 보이는 아이콘과 한 줄 설명 |
| `need` | | 손님 한 명이 받아야 하는 개수 (기본 6, 2~12) |
| `columns` | | 아래 선반 줄 수 (기본 5, 3~6) |
| `colorTokensByCategory` | | `true`면 접시 색을 카테고리 색으로 칠합니다. 퀴즈형 테마는 색이 정답을 알려주므로 `false`로 두세요. `false`면 선반에 이름표도 보입니다. |
| `host` | | `{ icon, start, win, lose }`: 가운데 진행자 아이콘과 대사 |
| `palette` | | `stage, counter, belt, edge, plate, ink, accent, panel` 색상 |
| `customers` | | 손님 아이콘 목록 |
| `categories` | ✔ | 2개 이상. 손님이 주문하는 단위입니다. |
| `categories[].id`, `.name` | ✔ | 카테고리 id와 주문 말풍선에 나오는 이름 |
| `categories[].icon`, `.color` | | 말풍선 아이콘과 진행 막대 색 |
| `categories[].items` | ✔ | 레일에 올라가는 것들: `{ icon, name, fact?, color? }` |

`items[].fact`는 배달에 성공했을 때 가운데에 보여 줍니다. 과학 수업처럼 설명을 곁들이고 싶을 때 쓰세요.

## 그림 바꾸기

아이콘이 들어가는 자리에는 이모지 대신 그림을 넣을 수 있습니다.
해당 자리는 `items[].icon`, `categories[].icon`, `customers[]`, `host.icon`, 테마 `icon`입니다.

1. 그림 파일을 `assets/<테마이름>/` 폴더에 넣습니다. 예: `assets/bunsik/tteokbokki.webp`
2. 테마의 `icon`에 `index.html` 기준 경로를 씁니다. 예: `"icon": "assets/bunsik/tteokbokki.webp"`

### 같은 화풍으로 그림 만들기 (Gemini)

기본 테마 세 개의 그림은 모두 같은 화풍(갈색 잉크선, 색연필 질감, 흰 스티커 테두리)입니다.
게임 화면의 테두리와 종이 질감도 이 화풍에 맞춰져 있으니, 새 그림도 같은 방법으로 만드는 게 좋습니다.

1. 프로젝트 폴더에 `.env` 파일을 만들고 `GEMINI_API_KEY=...`를 넣습니다. (이 파일은 올리지 마세요)
2. `tools/art/<세트>.js`에 그릴 것을 적습니다. `kind`는 `object`(물건·동물), `character`(손님 얼굴), `host`(진행자).
3. `cd tools; npm install` 한 번, 그다음 프로젝트 폴더에서:
   - `node tools/gen-icons.js <세트>`: 아직 없는 그림만 생성 (분식 떡볶이·요리사를 화풍 참고 이미지로 씀)
   - `node tools/gen-icons.js <세트> mandu`: 특정 그림만 다시 생성
   - `node tools/gen-icons.js <세트> --sheet`: 한눈에 보는 시트 → `tools/raw/<세트>-sheet.png`
4. 결과는 배경이 지워진 256×256 WebP로 `assets/<폴더>/`에 저장됩니다. 원본은 `tools/raw/`에 남습니다.

이미지 한 장마다 API 요금이 듭니다.

- 형식: PNG, JPG, GIF, WebP, SVG
- 크기: 정사각형, 256×256 정도면 충분합니다. 배경은 투명하게 하세요. 둥근 접시 위에 84% 크기로 놓입니다.
- 파일 경로는 그 파일이 게임과 함께 올라가 있어야 보입니다. JSON으로만 불러오는 테마라면
  `"icon": "data:image/png;base64,..."`처럼 그림을 글자로 바꿔 넣는 방법(data URI)을 쓰세요.
- 이모지와 그림을 한 테마 안에서 섞어 써도 됩니다.

## 설계 팁

- **음식형**: 카테고리마다 아이템 1개. 모양 맞추기 퍼즐이 됩니다.
- **수업형**: 카테고리 = 개념(포유류, 고체…), 아이템 = 예시(고래, 얼음…).
  헷갈리기 쉬운 예시(박쥐, 펭귄, 꿀)를 넣으면 배울 거리가 생깁니다.
- 카테고리가 4개 이상이어야 손님 4명이 앉습니다. 3개 이하면 2명만 앉아서 고민할 거리가 유지됩니다.
- 난이도마다 카테고리를 쉬움 4개, 보통 5개, 어려움 6개까지 고릅니다. 카테고리가 6개 이상이면 판마다 구성이 달라집니다.

## 예시 (JSON)

```json
{
  "id": "sci-planets",
  "name": "태양계 탐험",
  "icon": "🪐",
  "colorTokensByCategory": false,
  "host": { "icon": "👩‍🚀", "start": "행성을 알맞은 무리로 보내요!", "win": "태양계 지도 완성!", "lose": "궤도가 막혔어요." },
  "categories": [
    { "id": "rocky", "name": "암석 행성", "icon": "🪨", "items": [
      { "icon": "🔴", "name": "화성", "fact": "화성은 표면의 산화철 때문에 붉게 보여요." },
      { "icon": "🌍", "name": "지구", "fact": "지구는 액체 상태의 물이 있는 암석 행성이에요." } ] },
    { "id": "gas", "name": "가스 행성", "icon": "🌫️", "items": [
      { "icon": "🪐", "name": "토성", "fact": "토성의 고리는 얼음과 돌 조각이에요." },
      { "icon": "🟠", "name": "목성", "fact": "목성은 태양계에서 가장 큰 행성이에요." } ] },
    { "id": "not", "name": "행성이 아님", "icon": "✖️", "items": [
      { "icon": "🌙", "name": "달", "fact": "달은 지구 주위를 도는 위성이에요." },
      { "icon": "☀️", "name": "태양", "fact": "태양은 스스로 빛을 내는 별이에요." } ] }
  ]
}
```
