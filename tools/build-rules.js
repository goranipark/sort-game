/* Firestore 보안 규칙 만들기: nicknames.js 의 별명 목록으로 firestore.rules 를 다시 씁니다.
   사용법: node tools/build-rules.js  그다음  firebase deploy --only firestore --project rail-puzzle-gorani */
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "nicknames.js"), "utf8"), ctx);
const N = ctx.window.RAIL_NICK;
const alt = l => "(" + l.join("|") + ")";
const NICK = `^${alt(N.a)} ${alt(N.b)} ${alt(N.c)}$`;

const rules = `rules_version = '2';

// 레일 주문 퍼즐: 학급 순위 보안 규칙
// tools/build-rules.js 가 만든 파일입니다. 별명 목록(nicknames.js)을 바꾸면 다시 만들어 올리세요.
//   node tools/build-rules.js
//   firebase deploy --only firestore --project rail-puzzle-gorani
service cloud.firestore {
  match /databases/{database}/documents {

    match /scores/{scoreId} {
      // 학급 코드를 아는 사람은 순위를 볼 수 있습니다 (로그인 없이 쓰는 교실용)
      allow read: if true;
      // 새 기록만 받습니다. 고치거나 지우는 것은 콘솔에서 선생님만 할 수 있습니다
      allow create: if validScore(request.resource.data);
      allow update, delete: if false;
    }

    // 그 밖의 모든 경로는 막습니다
    match /{document=**} {
      allow read, write: if false;
    }

    // 개인 정보 보호: 아래 필드만 받고, 그 밖의 필드(이름, 학번 등)가 있으면 거절합니다
    function validScore(d) {
      return d.keys().hasOnly(['nickname', 'room', 'theme', 'diff', 'rate', 'time', 'combo', 'stars', 'total', 'score', 'dayKey', 'weekKey', 'createdAt'])
        && d.keys().hasAll(['nickname', 'room', 'theme', 'diff', 'rate', 'time', 'combo', 'stars', 'total', 'score', 'dayKey', 'weekKey', 'createdAt'])
        // 게임이 만드는 별명만 받습니다 (아무 말이나 써 넣지 못하게)
        && d.nickname is string && d.nickname.matches('${NICK}')
        && d.room is string && d.room.matches('^[a-z0-9가-힣][a-z0-9가-힣-]{0,18}[a-z0-9가-힣]$')
        && d.theme is string && d.theme.matches('^[A-Za-z0-9가-힣_-]{1,40}$')
        && d.diff in ['practice', 'easy', 'normal', 'hard', 'challenge']
        && d.rate is int && d.rate >= 0 && d.rate <= 100
        && d.time is int && d.time >= 50 && d.time <= 99999        // 0.1초 단위, 5초 ~ 2시간 46분
        && d.combo is int && d.combo >= 0 && d.combo <= 999
        && d.stars is int && d.stars >= 1 && d.stars <= 3
        && d.total is int && d.total >= 4 && d.total <= 999
        && d.score is int && d.score == d.rate * 100000 + (99999 - d.time)
        && d.dayKey is string && d.dayKey.matches('^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
        && d.weekKey is string && d.weekKey.matches('^W[0-9]{4}-[0-9]{2}-[0-9]{2}$')
        && d.createdAt == request.time;                            // 서버 시각만 받습니다
    }
  }
}
`;
fs.writeFileSync(path.join(ROOT, "firestore.rules"), rules);

// 순위표 질의(학급, 테마, 난이도, 날짜 또는 주, 점수 순)에 필요한 색인
const idx = k => ({ collectionGroup: "scores", queryScope: "COLLECTION", fields: [
  { fieldPath: "room", order: "ASCENDING" }, { fieldPath: "theme", order: "ASCENDING" }, { fieldPath: "diff", order: "ASCENDING" },
  { fieldPath: k, order: "ASCENDING" }, { fieldPath: "score", order: "DESCENDING" }] });
fs.writeFileSync(path.join(ROOT, "firestore.indexes.json"), JSON.stringify({ indexes: [idx("dayKey"), idx("weekKey")], fieldOverrides: [] }, null, 2) + "\n");
console.log("firestore.rules, firestore.indexes.json · 별명", N.a.length * N.b.length * N.c.length, "가지");
