/* Firestore 보안 규칙과 색인 만들기: nicknames.js 의 별명 목록으로 firestore.rules 와 firestore.indexes.json 을 다시 씁니다.
   사용법: node tools/build-rules.js  그다음  firebase deploy --only firestore --project rail-puzzle-gorani */
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "nicknames.js"), "utf8"), ctx);
const N = ctx.window.RAIL_NICK;
const alt = l => "(" + l.join("|") + ")";
const NICK = `^${alt(N.a)} ${alt(N.b)} ${alt(N.c)}$`;
const FIELDS = "['nickname', 'theme', 'diff', 'rate', 'time', 'combo', 'stars', 'total', 'score', 'dayKey', 'weekKey', 'createdAt', 'expireAt']";

const rules = `rules_version = '2';

// 레일 주문 퍼즐: 학급 순위 보안 규칙
// tools/build-rules.js 가 만든 파일입니다. 별명 목록(nicknames.js)을 바꾸면 다시 만들어 올리세요.
//   node tools/build-rules.js
//   firebase deploy --only firestore --project rail-puzzle-gorani
//
// rooms/{학급코드}            선생님이 Google 로그인으로 만든 반. 주인(owner)만 닫고 열 수 있습니다.
// rooms/{학급코드}/best/{id}  아이 한 명의 하루 최고 기록. id = 날짜|테마|난이도|별명
//                             더 좋은 기록일 때만 덮어쓰고, 지우기는 그 반 선생님만 합니다.
// 학급 코드를 아는 사람만 그 반 기록을 읽고 쓸 수 있습니다 (모든 반을 한꺼번에 묻는 질의는 막힘).
service cloud.firestore {
  match /databases/{database}/documents {

    match /rooms/{room} {
      // 코드를 넣은 아이가 반이 있는지 확인합니다. 반 목록은 주인 선생님만 봅니다
      allow get: if true;
      allow list: if signedIn() && resource.data.owner == request.auth.uid;
      allow create: if signedIn() && validRoom(room, request.resource.data);
      allow update: if signedIn() && resource.data.owner == request.auth.uid
        && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['open'])
        && request.resource.data.open is bool;
      allow delete: if false;

      match /best/{id} {
        allow get, list: if true;
        allow create: if roomOpen(room) && validScore(request.resource.data) && id == bestId(request.resource.data);
        // 같은 날 더 좋은 기록일 때만 바꿉니다
        allow update: if roomOpen(room) && validScore(request.resource.data) && id == bestId(request.resource.data)
          && request.resource.data.score > resource.data.score;
        allow delete: if signedIn() && get(/databases/$(database)/documents/rooms/$(room)).data.owner == request.auth.uid;
      }
    }

    // 그 밖의 모든 경로(예전 scores 포함)는 막습니다
    match /{document=**} {
      allow read, write: if false;
    }

    function signedIn() { return request.auth != null; }
    function roomOpen(room) { return get(/databases/$(database)/documents/rooms/$(room)).data.open == true; }
    function bestId(d) { return d.dayKey + '|' + d.theme + '|' + d.diff + '|' + d.nickname; }

    function validRoom(room, d) {
      return room.matches('^[a-z0-9가-힣][a-z0-9가-힣-]{0,18}[a-z0-9가-힣]$')
        && d.keys().hasOnly(['owner', 'label', 'open', 'createdAt'])
        && d.keys().hasAll(['owner', 'label', 'open', 'createdAt'])
        && d.owner == request.auth.uid
        && d.label is string && d.label.matches('^[A-Za-z0-9가-힣 ]{1,30}$')
        && d.open == true
        && d.createdAt == request.time;
    }

    // 개인 정보 보호: 아래 필드만 받고, 그 밖의 필드(이름, 학번 등)가 있으면 거절합니다
    function validScore(d) {
      return d.keys().hasOnly(${FIELDS})
        && d.keys().hasAll(${FIELDS})
        // 게임이 만드는 별명만 받습니다 (아무 말이나 써 넣지 못하게)
        && d.nickname is string && d.nickname.matches('${NICK}')
        && d.theme is string && d.theme.matches('^[A-Za-z0-9가-힣_-]{1,48}$')
        && d.diff in ['practice', 'easy', 'normal', 'hard', 'challenge']
        && d.rate is int && d.rate >= 0 && d.rate <= 100
        && d.time is int && d.time >= 50 && d.time <= 99999        // 0.1초 단위, 5초 ~ 2시간 46분
        && d.combo is int && d.combo >= 0 && d.combo <= 999
        && d.stars is int && d.stars >= 1 && d.stars <= 3
        && d.total is int && d.total >= 4 && d.total <= 999
        && d.score is int && d.score == d.rate * 100000 + (99999 - d.time)
        && d.dayKey is string && d.dayKey.matches('^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
        && d.weekKey is string && d.weekKey.matches('^W[0-9]{4}-[0-9]{2}-[0-9]{2}$')
        && d.createdAt == request.time                             // 서버 시각만 받습니다
        // 60일 뒤 자동으로 지워집니다 (TTL). 기기 시계가 조금 틀려도 되게 하루 여유를 둡니다
        && d.expireAt is timestamp
        && d.expireAt > request.time + duration.value(59, 'd')
        && d.expireAt < request.time + duration.value(61, 'd');
    }
  }
}
`;
fs.writeFileSync(path.join(ROOT, "firestore.rules"), rules);

// 아이들 순위표 질의(테마, 난이도, 날짜 또는 주, 점수 순)에 필요한 색인과 60일 자동 삭제(TTL)
const idx = k => ({ collectionGroup: "best", queryScope: "COLLECTION", fields: [
  { fieldPath: "theme", order: "ASCENDING" }, { fieldPath: "diff", order: "ASCENDING" },
  { fieldPath: k, order: "ASCENDING" }, { fieldPath: "score", order: "DESCENDING" }] });
const ttl = { collectionGroup: "best", fieldPath: "expireAt", ttl: true, indexes: [] };
fs.writeFileSync(path.join(ROOT, "firestore.indexes.json"),
  JSON.stringify({ indexes: [idx("dayKey"), idx("weekKey")], fieldOverrides: [ttl] }, null, 2) + "\n");
console.log("firestore.rules, firestore.indexes.json · 별명", N.a.length * N.b.length * N.c.length, "가지");
