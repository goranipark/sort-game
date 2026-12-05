/* 학급 순위 (Firebase Firestore)
   - 서버에는 별명, 학급 코드, 기록만 올립니다. 이름이나 학번은 저장하지 않습니다.
   - 학급 코드에 참여하면 같은 반, 같은 날, 같은 테마와 난이도는 모두 같은 판을 풉니다.
   - 주 점수는 첫 바퀴 성공률, 같으면 시간이 짧은 쪽이 앞섭니다. 이긴 판만 올라갑니다.
   - 인터넷이 끊기면 기기에 모아 두었다가 다음에 다시 보냅니다 (같은 기록이 두 번 올라가지 않음). */
(() => {
const CONFIG = window.RAIL_FIREBASE, N = window.RAIL_NICK;
const SDK = "https://www.gstatic.com/firebasejs/13.4.0/";
const LS_ME = "railPuzzle.rank", LS_PEND = "railPuzzle.rankPending", LS_MINE = "railPuzzle.rankMine";
const TOP = 20, FETCH = 60;
const ROOM_RE = /^[a-z0-9가-힣][a-z0-9가-힣-]{0,18}[a-z0-9가-힣]$/;
const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const read = (k, f) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? f; } catch (e) { return f; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const okNick = n => { const p = String(n || "").split(" "); return p.length === 3 && N.a.includes(p[0]) && N.b.includes(p[1]) && N.c.includes(p[2]); };
const pickNick = () => [N.a, N.b, N.c].map(l => l[Math.random() * l.length | 0]).join(" ");
const cleanRoom = v => String(v || "").trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9가-힣-]/g, "").slice(0, 20);
// 테마 id에 서버가 받지 않는 글자가 있으면 바꿔 씁니다 (예전 'custom-이름 있는' 테마)
const themeKey = id => String(id || "").replace(/[^A-Za-z0-9가-힣_-]/g, "_").slice(0, 40) || "theme";
const pad = n => String(n).padStart(2, "0");
const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const weekKey = (d = new Date()) => { const m = new Date(d); m.setDate(d.getDate() - (d.getDay() + 6) % 7); return "W" + dayKey(m); };
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(15)), b => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
const mmss = ds => { const t = Math.round(ds / 10); return `${Math.floor(t / 60)}:${pad(t % 60)}`; };

let me = read(LS_ME, null);
if (!me || !ROOM_RE.test(me.room) || !okNick(me.nick)) me = null;
const online = !!(CONFIG && CONFIG.apiKey && CONFIG.projectId);

/* ---------- Firestore (필요할 때만 불러옵니다) ---------- */
let conn = null;
function db() {
  if (!conn) conn = Promise.all([import(SDK + "firebase-app.js"), import(SDK + "firebase-firestore.js")])
    .then(([app, fs]) => ({ d: fs.getFirestore(app.initializeApp(CONFIG)), fs }))
    .catch(e => { conn = null; throw e; });
  return conn;
}
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("timeout")), ms))]);

async function send(e) {
  const { d, fs } = await db();
  const { _id, ...data } = e;
  // 문서 id를 미리 정해 두면, 다시 보낼 때 같은 기록이 두 번 생기지 않습니다 (규칙이 덮어쓰기를 막음)
  await withTimeout(fs.setDoc(fs.doc(d, "scores", _id), { ...data, createdAt: fs.serverTimestamp() }), 10000);
}
const remember = id => write(LS_MINE, [id, ...read(LS_MINE, [])].slice(0, 100));
let flushing = null;
function flush() {
  if (flushing || !online) return flushing || Promise.resolve();
  flushing = (async () => {
    const rest = [];
    for (const e of read(LS_PEND, [])) {
      try { await send(e); remember(e._id); }
      catch (err) {
        // 규칙이 거절한 기록(이미 올라갔거나 형식이 틀림)은 버리고, 연결 문제만 다시 시도합니다
        if (err && err.code === "permission-denied") remember(e._id); else rest.push(e);
      }
    }
    write(LS_PEND, rest);
  })().finally(() => { flushing = null; });
  return flushing;
}

async function fetchTop(theme, diff, period) {
  const { d, fs } = await db();
  const field = period === "week" ? "weekKey" : "dayKey", key = period === "week" ? weekKey() : dayKey();
  const q = fs.query(fs.collection(d, "scores"),
    fs.where("room", "==", me.room), fs.where("theme", "==", themeKey(theme)), fs.where("diff", "==", diff),
    fs.where(field, "==", key), fs.orderBy("score", "desc"), fs.limit(FETCH));
  const snap = await withTimeout(fs.getDocs(q), 10000);
  // 한 사람이 여러 번 올렸으면 가장 좋은 기록만 남깁니다
  const best = new Map();
  snap.docs.forEach(doc => { const v = { id: doc.id, ...doc.data() }; if (!best.has(v.nickname)) best.set(v.nickname, v); });
  return [...best.values()].slice(0, TOP);
}

/* ---------- 화면 ---------- */
const G = () => window.RailGame;
function renderRow() {
  const el = $("#rk"); if (!el) return;
  el.innerHTML = me
    ? `<div class="rk-me"><span><b>${esc(me.room)}</b> · ${esc(me.nick)}</span><button class="sm" data-rank="board">순위</button><button class="sm" data-rank="join">바꾸기</button></div><small>학급 순위에 참여 중이에요. 오늘은 같은 반 친구들과 같은 판을 풀어요.</small>`
    : `<div class="rk-me"><span>학급 순위</span><button class="sm" data-rank="join">참여하기</button></div><small>학급 코드를 넣으면 같은 반 친구들과 같은 판으로 겨뤄요.</small>`;
}
let draftNick = "";
function openJoin() {
  draftNick = me ? me.nick : pickNick();
  $("#jRoom").value = me ? me.room : "";
  $("#jNick").textContent = draftNick;
  $("#jMsg").textContent = online ? "" : "지금은 순위 서버 설정이 없어 기록이 이 기기에만 남아요.";
  $("#jLeave").hidden = !me;
  $("#join").hidden = false;
  setTimeout(() => $("#jRoom").focus(), 50);
}
function join() {
  const room = cleanRoom($("#jRoom").value);
  if (!ROOM_RE.test(room)) { $("#jMsg").textContent = "학급 코드는 2~20자로, 한글, 영문 소문자, 숫자, - 만 쓸 수 있어요."; return; }
  me = { room, nick: draftNick }; write(LS_ME, me);
  $("#join").hidden = true; renderRow(); G() && G().refresh();
}
function leave() { me = null; localStorage.removeItem(LS_ME); $("#join").hidden = true; renderRow(); G() && G().refresh(); }

let period = "day", ctx = null;
async function openBoard(c) {
  if (!me) return openJoin();
  ctx = c || (G() && G().ctx()); if (!ctx) return;
  $("#bdSub").textContent = `${me.room} · ${G().themeName(ctx.themeId)} · ${G().diffLabel(ctx.diff)}`;
  document.querySelectorAll("#bdTabs button").forEach(b => b.setAttribute("aria-pressed", b.dataset.p === period));
  $("#board").hidden = false;
  $("#bdList").innerHTML = ""; $("#bdMsg").textContent = "불러오는 중…";
  if (!online) { $("#bdMsg").textContent = "순위 서버가 설정되지 않았어요."; return; }
  try {
    await flush();
    const rows = await fetchTop(ctx.themeId, ctx.diff, period), mine = new Set(read(LS_MINE, []));
    $("#bdList").innerHTML = rows.map((r, i) => `<li class="${mine.has(r.id) || r.nickname === me.nick ? "me" : ""}">
      <span class="n">${i + 1}</span><span class="nm">${esc(r.nickname)}</span>
      <span class="st" aria-label="별 ${r.stars}개">${"★".repeat(r.stars)}</span><span class="v">${r.rate}%</span><span class="v">${mmss(r.time)}</span></li>`).join("");
    $("#bdMsg").textContent = rows.length ? "" : (period === "week" ? "이번 주 기록이 아직 없어요." : "오늘 기록이 아직 없어요. 첫 번째로 올려 보세요.");
  } catch (e) {
    $("#bdMsg").textContent = navigator.onLine === false ? "인터넷에 연결되면 순위를 볼 수 있어요." : "순위를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.";
  }
}

document.addEventListener("click", e => {
  const b = e.target.closest("[data-rank]"); if (!b) return;
  const a = b.dataset.rank;
  if (a === "join") openJoin();
  else if (a === "reroll") { draftNick = pickNick(); $("#jNick").textContent = draftNick; }
  else if (a === "ok") join();
  else if (a === "cancel") $("#join").hidden = true;
  else if (a === "leave") leave();
  else if (a === "board") openBoard(b.closest("#end") && lastCtx ? lastCtx : null);
  else if (a === "close") $("#board").hidden = true;
});
document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "jRoom") join(); });
$("#bdTabs")?.addEventListener("click", e => { const b = e.target.closest("button"); if (b) { period = b.dataset.p; openBoard(ctx); } });
addEventListener("online", () => flush());

/* ---------- 게임이 부르는 곳 ---------- */
let lastCtx = null;
window.Rank = {
  // 참여 중이면 같은 판을 만드는 씨앗 문자열, 아니면 null
  seedFor: (themeId, diff) => me ? `${me.room}|${dayKey()}|${themeKey(themeId)}|${diff}` : null,
  joined: () => !!me,
  renderRow,
  onFinish(res) {
    const msg = t => { $("#eR").textContent = t; };
    $("#eBoard").hidden = !me;
    lastCtx = { themeId: res.themeId, diff: res.diff };
    if (!me) return;
    if (!res.seed) return msg("학급 순위에 참여한 뒤 시작한 판부터 올라가요.");
    if (!res.win) return msg("이긴 판만 학급 순위에 올라가요.");
    if (!online) return msg("순위 서버가 설정되지 않아 기록이 올라가지 않았어요.");
    const time = Math.min(99999, res.time);
    const e = { _id: newId(), nickname: me.nick, room: me.room, theme: themeKey(res.themeId), diff: res.diff,
      rate: res.rate, time, combo: Math.min(999, res.combo), stars: res.stars, total: res.total,
      score: res.rate * 100000 + (99999 - time), dayKey: dayKey(), weekKey: weekKey() };
    write(LS_PEND, [...read(LS_PEND, []), e]);
    msg("학급 순위에 올리는 중…");
    flush().then(async () => {
      if (read(LS_PEND, []).some(p => p._id === e._id)) return msg("인터넷에 연결되면 자동으로 올릴게요.");
      try {
        const rows = await fetchTop(res.themeId, res.diff, "day"), k = rows.findIndex(r => r.nickname === me.nick);
        msg(k >= 0 ? `학급 순위에 올렸어요. 오늘 ${k + 1}위예요.` : "학급 순위에 올렸어요.");
      } catch (err) { msg("학급 순위에 올렸어요."); }
    });
  }
};
renderRow();
if (me) setTimeout(flush, 3000);
})();
