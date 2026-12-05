/* 서비스 워커 만들기: 게임에 필요한 파일 목록과 버전(내용 해시)을 sw.js 에 적습니다.
   사용법: node tools/build-sw.js  (게임 파일, 테마, 그림을 고친 뒤 올리기 전에 꼭 실행)
   버전이 바뀌어야 기기들이 '새 버전이 있어요' 알림을 받습니다. */
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const ROOT = path.resolve(__dirname, "..");
const walk = d => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? walk(d + "/" + e.name) : [d + "/" + e.name]);

const files = [
  "index.html", "editor.html", "game.js", "editor.js", "pwa.js", "manifest.webmanifest",
  "rank.js", "nicknames.js", "firebase-config.js",
  ...walk("themes").filter(f => f.endsWith(".js")),
  "assets/library.js",
  ...walk("assets").filter(f => f.endsWith(".webp")),   // 원본 png, svg는 빼고
  ...walk("fonts").filter(f => f.endsWith(".woff2")),
  ...walk("icons").filter(f => f.endsWith(".png"))
].sort();

const h = crypto.createHash("sha1");
for (const f of files) h.update(f).update(fs.readFileSync(path.join(ROOT, f)));
const VERSION = "rail-" + h.digest("hex").slice(0, 10);
const kb = Math.round(files.reduce((n, f) => n + fs.statSync(path.join(ROOT, f)).size, 0) / 1024);

const sw = `/* tools/build-sw.js 가 만든 파일입니다. 직접 고치지 말고 다시 실행하세요. */
const VERSION = ${JSON.stringify(VERSION)};
const FILES = ${JSON.stringify(["./", ...files])};
self.addEventListener("install", e => e.waitUntil(
  caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" }))))
));
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("rail-") && k !== VERSION).map(k => caches.delete(k))))
));
self.addEventListener("message", e => { if (e.data === "skip") self.skipWaiting(); });
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(r, { ignoreSearch: true }).then(hit => hit || fetch(r))));
});
`;
fs.writeFileSync(path.join(ROOT, "sw.js"), sw);
console.log(`sw.js ${VERSION} · 파일 ${files.length + 1}개 · ${kb}KB`);
