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
// 로그인이 없습니다. 반을 만들 때 선생님 기기에 '관리 열쇠'(무작위 24자)를 하나 만들어 둡니다.
// rooms/{학급코드}              반 이름(label)과 열림 여부. 누구나 코드로 확인할 수 있습니다.
// rooms/{학급코드}/keys/{열쇠}  열쇠가 문서 이름입니다. 아무도 읽을 수 없고, 반을 만드는 그 순간에만 생깁니다.
// rooms/{학급코드}/proof/p      관리할 때 같은 묶음(batch)에 열쇠를 적어 보냅니다. 아무도 읽을 수 없습니다.
//                               규칙은 열쇠가 맞고 '바로 이 요청'에서 쓰였는지(at == request.time) 확인합니다.
// rooms/{학급코드}/best/{id}    아이 한 명의 하루 최고 기록. id = 날짜|테마|난이도|별명
//                               더 좋은 기록일 때만 덮어쓰고, 지우기와 반 닫기는 열쇠가 있어야 합니다.
// 학급 코드를 아는 사람만 그 반 기록을 읽고 쓸 수 있습니다 (모든 반을 한꺼번에 묻는 질의는 막힘).
service cloud.firestore {
  match /databases/{database}/documents {

    match /rooms/{room} {
      // 코드를 넣은 아이가 반이 있는지 확인합니다. 반 목록은 아무도 볼 수 없습니다
      allow get: if true;
      allow list: if false;
      allow create: if validRoom(room, request.resource.data);
      allow update: if admin(room)
        && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['open'])
        && request.resource.data.open is bool;
      allow delete: if false;

      match /keys/{key} {
        allow read: if false;
        // 반을 새로 만드는 묶음 안에서만 열쇠를 만들 수 있습니다 (남의 반에 열쇠를 더하지 못하게)
        allow create: if key.matches('^[a-z0-9]{24}$')
          && !exists(/databases/$(database)/documents/rooms/$(room))
          && getAfter(/databases/$(database)/documents/rooms/$(room)).data.createdAt == request.time
          && request.resource.data.keys().hasOnly(['at']) && request.resource.data.at == request.time;
        allow update, delete: if false;
      }

      match /proof/{p} {
        allow read: if false;
        allow create, update: if p == 'p'
          && request.resource.data.keys().hasOnly(['key', 'at'])
          && request.resource.data.key is string && request.resource.data.key.matches('^[a-z0-9]{24}$')
          && exists(/databases/$(database)/documents/rooms/$(room)/keys/$(request.resource.data.key))
          && request.resource.data.at == request.time;
        allow delete: if false;
      }

      match /best/{id} {
        allow get, list: if true;
        allow create: if roomOpen(room) && validScore(request.resource.data) && id == bestId(request.resource.data);
        // 같은 날 더 좋은 기록일 때만 바꿉니다
        allow update: if roomOpen(room) && validScore(request.resource.data) && id == bestId(request.resource.data)
          && request.resource.data.score > resource.data.score;
        allow delete: if admin(room);
      }
    }

    // 그 밖의 모든 경로(예전 scores 포함)는 막습니다
    match /{document=**} {
      allow read, write: if false;
    }

    // 같은 묶음에서 열쇠가 맞는 proof/p 를 방금 썼는지
    function admin(room) {
      return getAfter(/databases/$(database)/documents/rooms/$(room)/proof/p).data.at == request.time;
    }
    function roomOpen(room) { return get(/databases/$(database)/documents/rooms/$(room)).data.open == true; }
    function bestId(d) { return d.dayKey + '|' + d.theme + '|' + d.diff + '|' + d.nickname; }

    function validRoom(room, d) {
      return room.matches('^[a-z0-9가-힣][a-z0-9가-힣-]{0,18}[a-z0-9가-힣]$')
        && d.keys().hasOnly(['label', 'open', 'createdAt'])
        && d.keys().hasAll(['label', 'open', 'createdAt'])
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
        // 60일 뒤 시각. 무료 요금제에서는 TTL을 켤 수 없어 지금은 표시만 합니다 (요금제를 바꾸면 expireAt TTL을 켜면 됨)
        && d.expireAt is timestamp
        && d.expireAt > request.time + duration.value(59, 'd')
        && d.expireAt < request.time + duration.value(61, 'd');
    }
  }
}
`;
fs.writeFileSync(path.join(ROOT, "firestore.rules"), rules);

// 아이들 순위표 질의(테마, 난이도, 날짜 또는 주, 점수 순)에 필요한 색인. 마지막 하나는 끝 화면 등수 세기(score > 내 점수)용
const idx = (k, o = "DESCENDING") => ({ collectionGroup: "best", queryScope: "COLLECTION", fields: [
  { fieldPath: "theme", order: "ASCENDING" }, { fieldPath: "diff", order: "ASCENDING" },
  { fieldPath: k, order: "ASCENDING" }, { fieldPath: "score", order: o }] });
fs.writeFileSync(path.join(ROOT, "firestore.indexes.json"),
  JSON.stringify({ indexes: [idx("dayKey"), idx("weekKey"), idx("dayKey", "ASCENDING")], fieldOverrides: [] }, null, 2) + "\n");
console.log("firestore.rules, firestore.indexes.json · 별명", N.a.length * N.b.length * N.c.length, "가지");
