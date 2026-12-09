/* 학급 순위 (Firebase Firestore)
   - 선생님이 teacher.html 에서 만든 학급 코드로만 참여합니다. 서버에는 별명과 기록만 올립니다.
   - 학급 코드에 참여하면 같은 반, 같은 날, 같은 테마와 난이도는 모두 같은 판을 풉니다.
   - 기록은 rooms/{코드}/best/{날짜|테마|난이도|별명} 에 아이마다 하루 하나. 더 좋은 기록일 때만 바뀝니다.
   - 주 점수는 바로 배달 비율(한 바퀴 안에 가져간 접시), 같으면 시간이 짧은 쪽이 앞섭니다. 이긴 판만 올라갑니다.
   - expireAt(60일 뒤)을 함께 적어 두어, 나중에 요금제를 바꾸면 TTL 자동 삭제를 켤 수 있습니다.
   - 인터넷이 끊기거나 서버가 하루 한도를 넘으면 기기에 모아 두었다가 다음에 다시 보냅니다. */
(() => {
const CONFIG = window.RAIL_FIREBASE, N = window.RAIL_NICK;
const SDK = "https://www.gstatic.com/firebasejs/13.4.0/";
const LS_ME = "railPuzzle.rank", LS_PEND = "railPuzzle.rankPending2";
const TOP = 20, CACHE_MS = 2 * 60 * 1000, KEEP_MS = 60 * 24 * 3600 * 1000;
const ROOM_RE = /^[a-z0-9가-힣][a-z0-9가-힣-]{0,18}[a-z0-9가-힣]$/;
const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const read = (k, f) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? f; } catch (e) { return f; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const okNick = n => { const p = String(n || "").split(" "); return p.length === 3 && N.a.includes(p[0]) && N.b.includes(p[1]) && N.c.includes(p[2]); };
const pickNick = () => [N.a, N.b, N.c].map(l => l[Math.random() * l.length | 0]).join(" ");
const cleanRoom = v => String(v || "").trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9가-힣-]/g, "").slice(0, 20);
const pad = n => String(n).padStart(2, "0");
const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const weekKey = (d = new Date()) => { const m = new Date(d); m.setDate(d.getDate() - (d.getDay() + 6) % 7); return "W" + dayKey(m); };
const mmss = ds => { const t = Math.round(ds / 10); return `${Math.floor(t / 60)}:${pad(t % 60)}`; };
const G = () => window.RailGame;
const tkey = id => G().rankKey(id);
const MSG = {
  quota: "오늘은 순위 서버가 쉬는 중이에요. 기록은 이 기기에 두었다가 내일 올릴게요.",
  later: "인터넷에 연결되면 자동으로 올릴게요."
};

// 예전 방식(scores)의 기다리던 기록은 새 서버에 맞지 않아 버립니다
try { localStorage.removeItem("railPuzzle.rankPending"); localStorage.removeItem("railPuzzle.rankMine"); } catch (e) {}
// me = { room, nick, label?, ok: 서버에서 반을 확인했는지, bad?: "missing" | "closed" }
let me = read(LS_ME, null);
if (!me || !ROOM_RE.test(me.room) || !okNick(me.nick)) me = null;
else if (me.ok === undefined) me.ok = false;   // 예전 방식으로 참여한 기기: 코드를 다시 확인합니다
const online = !!(CONFIG && CONFIG.apiKey && CONFIG.projectId);
const saveMe = () => me ? write(LS_ME, me) : localStorage.removeItem(LS_ME);

/* ---------- Firestore (필요할 때만 불러옵니다) ---------- */
let conn = null;
function db() {
  if (!conn) conn = Promise.all([import(SDK + "firebase-app.js"), import(SDK + "firebase-firestore.js")])
    .then(([app, fs]) => ({ d: fs.getFirestore(app.initializeApp(CONFIG)), fs }))
    .catch(e => { conn = null; throw e; });
  return conn;
}
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("timeout")), ms))]);
const isQuota = err => err && err.code === "resource-exhausted";
const bestCol = (c, room) => c.fs.collection(c.d, "rooms", room, "best");
const bestId = e => `${e.dayKey}|${e.theme}|${e.diff}|${e.nickname}`;

// 학급 코드 확인: { state: "ok" | "missing" | "closed", label }
async function roomInfo(code) {
  const c = await db();
  const s = await withTimeout(c.fs.getDoc(c.fs.doc(c.d, "rooms", code)), 10000);
  if (!s.exists()) return { state: "missing" };
  const v = s.data();
  return { state: v.open ? "ok" : "closed", label: v.label };
}
let verifying = null;
// force: 이미 확인한 반도 다시 봅니다 (선생님이 그 사이 반을 닫았을 수 있음)
function verify(force) {
  if (!me || (me.ok && !force) || !online || verifying) return verifying || Promise.resolve();
  const m = me;
  verifying = roomInfo(m.room).then(r => {
    if (me !== m) return;
    if (r.state === "ok") { me.ok = true; me.label = r.label; delete me.bad; } else { me.ok = false; me.bad = r.state; }
    saveMe(); renderRow();
  }).catch(() => {}).finally(() => { verifying = null; });
  return verifying;
}

/* 기록 보내기: 같은 문서 이름이라 두 번 올라가지 않고, 더 나쁜 기록은 규칙이 거절합니다 */
async function send(p) {
  const c = await db(), { fs } = c;
  await withTimeout(fs.setDoc(fs.doc(bestCol(c, p.room), bestId(p.data)),
    { ...p.data, createdAt: fs.serverTimestamp(), expireAt: fs.Timestamp.fromMillis(Date.now() + KEEP_MS) }), 10000);
}
let flushing = null, quotaDay = null;
const outcome = {};   // 보낸 기록 id → "sent" | "denied"
function flush() {
  if (flushing || !online) return flushing || Promise.resolve();
  flushing = (async () => {
    const all = read(LS_PEND, []), rest = [];
    for (let i = 0; i < all.length; i++) {
      const p = all[i];
      // 한도를 넘은 날에는 더 보내지 않습니다
      if (quotaDay === dayKey()) { rest.push(...all.slice(i)); break; }
      try { await send(p); outcome[p.id] = "sent"; cache.clear(); }
      catch (err) {
        // 규칙이 거절한 기록(오늘 더 좋은 기록이 있거나, 반이 닫힘)은 버리고, 연결 문제만 다시 시도합니다
        if (err && err.code === "permission-denied") outcome[p.id] = "denied";
        else { if (isQuota(err)) quotaDay = dayKey(); rest.push(p); }
      }
    }
    write(LS_PEND, rest);
  })().finally(() => { flushing = null; });
  return flushing;
}

/* 순위 불러오기: 같은 화면을 2분 안에 다시 열면 기기에 기억한 것을 씁니다 */
const cache = new Map();
async function fetchTop(theme, diff, period) {
  const field = period === "week" ? "weekKey" : "dayKey", key = period === "week" ? weekKey() : dayKey();
  const ck = [me.room, theme, diff, key].join("|"), hit = cache.get(ck);
  if (hit && Date.now() - hit.t < CACHE_MS) return hit.rows;
  const c = await db(), { fs } = c;
  // 오늘: 한 사람에 문서 하나. 이번 주: 하루 최고 기록들 가운데 사람마다 가장 좋은 것
  const q = fs.query(bestCol(c, me.room), fs.where("theme", "==", theme), fs.where("diff", "==", diff),
    fs.where(field, "==", key), fs.orderBy("score", "desc"), fs.limit(period === "week" ? 300 : 60));
  const snap = await withTimeout(fs.getDocs(q), 10000);
  const best = new Map();
  snap.docs.forEach(doc => { const v = { id: doc.id, ...doc.data() }; if (!best.has(v.nickname)) best.set(v.nickname, v); });
  const rows = [...best.values()].slice(0, TOP);
  cache.set(ck, { t: Date.now(), rows });
  return rows;
}
// 오늘 내 최고 기록과 등수: 내 문서 하나 + 나보다 높은 사람 수 세기 (읽기가 거의 들지 않음)
async function myToday(theme, diff) {
  const c = await db(), { fs } = c;
  const mine = await withTimeout(fs.getDoc(fs.doc(bestCol(c, me.room), bestId({ dayKey: dayKey(), theme, diff, nickname: me.nick }))), 10000);
  if (!mine.exists()) return null;
  const v = mine.data();
  const q = fs.query(bestCol(c, me.room), fs.where("theme", "==", theme), fs.where("diff", "==", diff),
    fs.where("dayKey", "==", dayKey()), fs.where("score", ">", v.score));
  const n = (await withTimeout(fs.getCountFromServer(q), 10000)).data().count;
  return { score: v.score, rank: n + 1 };
}

/* ---------- 화면 ---------- */
function renderRow() {
  const el = $("#rk"); if (!el) return;
  if (!me) {
    el.innerHTML = `<div class="rk-me"><span>학급 순위</span><button class="sm" data-rank="join">참여하기</button></div><small>선생님이 알려 준 학급 코드를 넣으면 같은 반 친구들과 같은 판으로 겨뤄요.</small>`;
    return;
  }
  const where = me.label ? `${esc(me.label)} <small class="code">${esc(me.room)}</small>` : esc(me.room);
  const note = me.bad === "missing" ? "이 학급 코드를 찾을 수 없어요. 바꾸기를 눌러 코드를 다시 넣어 주세요."
    : me.bad === "closed" ? "선생님이 이 반을 닫았어요. 새 학급 코드를 받으면 바꾸기를 눌러 넣어 주세요."
    : !me.ok ? "인터넷에 연결되면 학급 코드를 확인할게요."
    : "학급 순위에 참여 중이에요. 오늘은 같은 반 친구들과 같은 판을 풀어요.";
  el.innerHTML = `<div class="rk-me"><span><b>${where}</b><br>${esc(me.nick)}</span><button class="sm" data-rank="board">순위</button><button class="sm" data-rank="join">바꾸기</button></div><small>${note}</small>`;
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
let joining = false;
async function join() {
  if (joining) return;
  const room = cleanRoom($("#jRoom").value), msg = t => { $("#jMsg").textContent = t; };
  if (!ROOM_RE.test(room)) return msg("학급 코드는 2~20자로, 한글, 영문 소문자, 숫자, - 만 쓸 수 있어요.");
  let info = null;
  if (online && navigator.onLine !== false) {
    joining = true; msg("학급 코드를 확인하는 중…");
    try { info = await roomInfo(room); } catch (e) { info = null; } finally { joining = false; }
    if (info && info.state === "missing") return msg("그런 학급 코드가 없어요. 선생님께 코드를 다시 확인해 주세요.");
    if (info && info.state === "closed") return msg("선생님이 닫은 반이에요. 새 학급 코드를 받아 주세요.");
  }
  // 확인하지 못했으면(인터넷 없음) 일단 참여하고, 연결되면 다시 확인합니다
  me = info ? { room, nick: draftNick, label: info.label, ok: true } : { room, nick: draftNick, ok: false };
  saveMe(); cache.clear();
  $("#join").hidden = true; renderRow(); G() && G().refresh();
}
function leave() { me = null; saveMe(); $("#join").hidden = true; renderRow(); G() && G().refresh(); }

let period = "day", ctx = null;
async function openBoard(c) {
  if (!me) return openJoin();
  ctx = c || (G() && G().ctx()); if (!ctx) return;
  $("#bdSub").textContent = `${me.label || me.room} · ${G().themeName(ctx.themeId)} · ${G().diffLabel(ctx.diff)}`;
  document.querySelectorAll("#bdTabs button").forEach(b => b.setAttribute("aria-pressed", b.dataset.p === period));
  $("#board").hidden = false;
  $("#bdList").innerHTML = ""; $("#bdMsg").textContent = "불러오는 중…";
  if (!online) { $("#bdMsg").textContent = "순위 서버가 설정되지 않았어요."; return; }
  const want = period;
  try {
    await verify(); await flush();
    const rows = await fetchTop(tkey(ctx.themeId), ctx.diff, want);
    if (want !== period) return;
    $("#bdList").innerHTML = rows.map((r, i) => `<li class="${r.nickname === me.nick ? "me" : ""}">
      <span class="n">${i + 1}</span><span class="nm">${esc(r.nickname)}</span>
      <span class="st" aria-label="별 ${r.stars}개">${"★".repeat(r.stars)}</span><span class="v">${r.rate}%</span><span class="v">${mmss(r.time)}</span></li>`).join("");
    $("#bdMsg").textContent = rows.length ? "" : (want === "week" ? "이번 주 기록이 아직 없어요." : "오늘 기록이 아직 없어요. 첫 번째로 올려 보세요.");
  } catch (e) {
    if (want !== period) return;
    $("#bdMsg").textContent = isQuota(e) ? "오늘은 순위 서버가 쉬는 중이에요. 내일 다시 열어 주세요."
      : navigator.onLine === false ? "인터넷에 연결되면 순위를 볼 수 있어요." : "순위를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.";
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
  else if (a === "priv") $("#priv").hidden = false;
  else if (a === "privClose") $("#priv").hidden = true;
});
document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "jRoom") join(); });
$("#bdTabs")?.addEventListener("click", e => { const b = e.target.closest("button"); if (b) { period = b.dataset.p; openBoard(ctx); } });
addEventListener("online", () => verify().then(flush));

/* ---------- 게임이 부르는 곳 ---------- */
let lastCtx = null;
window.Rank = {
  // 참여 중이면 같은 판을 만드는 씨앗 문자열, 아니면 null
  seedFor: (themeId, diff) => me && !me.bad ? `${me.room}|${dayKey()}|${tkey(themeId)}|${diff}` : null,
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
    if (me.bad) return msg("학급 코드를 다시 확인해야 순위에 올라가요.");
    const time = Math.max(50, Math.min(99999, res.time)), theme = tkey(res.themeId);
    const data = { nickname: me.nick, theme, diff: res.diff,
      rate: res.rate, time, combo: Math.min(999, res.combo), stars: res.stars, total: res.total,
      score: res.rate * 100000 + (99999 - time), dayKey: dayKey(), weekKey: weekKey() };
    const p = { id: Math.random().toString(36).slice(2), room: me.room, data };
    write(LS_PEND, [...read(LS_PEND, []), p]);
    msg("학급 순위에 올리는 중…");
    verify().then(flush).then(async () => {
      if (read(LS_PEND, []).some(x => x.id === p.id)) return msg(quotaDay === dayKey() ? MSG.quota : MSG.later);
      let t = null;
      try { t = await myToday(theme, res.diff); } catch (err) {}
      if (outcome[p.id] === "sent") msg(t ? `학급 순위에 올렸어요. 오늘 ${t.rank}위예요.` : "학급 순위에 올렸어요.");
      else if (t && t.score >= data.score) msg(`오늘 더 좋은 기록이 이미 올라가 있어요. 오늘 ${t.rank}위예요.`);
      else {
        await verify(true);
        msg(me && me.bad === "closed" ? "선생님이 이 반을 닫아서 순위에 올라가지 않았어요." : "학급 순위에 올리지 못했어요. 선생님께 반이 열려 있는지 여쭤 보세요.");
      }
    });
  }
};
renderRow();
/* 선생님이 나눠 준 링크(index.html?room=코드)로 들어오면 코드를 넣은 참여 창을 바로 엽니다.
   game.js 가 주소의 ?뒷부분을 지우기 전에 읽어야 해서 여기(rank.js가 먼저 실행)에서 합니다. */
{
  const q = cleanRoom(new URLSearchParams(location.search).get("room"));
  if (q && ROOM_RE.test(q) && !(me && me.room === q && !me.bad)) {
    setTimeout(() => { openJoin(); $("#jRoom").value = q; $("#jMsg").textContent = "선생님이 보낸 반 링크예요. 별명을 고르고 참여하기를 누르세요."; }, 0);
  }
}
if (me) setTimeout(() => verify(true).then(flush), 3000);
})();
