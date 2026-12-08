/* 선생님 페이지: Google 로그인, 학급 코드 만들기, 내 반 목록, 반 순위 보기와 기록 지우기, 반 닫기.
   보안은 firestore.rules 가 맡습니다 (반의 주인만 닫고 지울 수 있음). 이 페이지는 오프라인 저장에 넣지 않습니다. */
(() => {
const CONFIG = window.RAIL_FIREBASE;
const SDK = "https://www.gstatic.com/firebasejs/13.4.0/";
const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad = n => String(n).padStart(2, "0");
const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const weekKey = (d = new Date()) => { const m = new Date(d); m.setDate(d.getDate() - (d.getDay() + 6) % 7); return "W" + dayKey(m); };
const mmss = ds => { const t = Math.round(ds / 10); return `${Math.floor(t / 60)}:${pad(t % 60)}`; };
const DIFF = { practice: "연습", easy: "쉬움", normal: "보통", hard: "어려움", challenge: "도전" };
const DORDER = Object.keys(DIFF);
// 헷갈리는 글자(l, 1, o, 0)는 뺍니다
const ABC = "abcdefghijkmnpqrstuvwxyz23456789";
const rand3 = () => Array.from(crypto.getRandomValues(new Uint8Array(3)), b => ABC[b % ABC.length]).join("");

// 테마 이름: 순위의 테마 이름표는 '테마id_지문'. 기본 테마와 이 브라우저에 저장된 내 테마로 이름을 찾습니다
const safeId = id => String(id || "").replace(/[^A-Za-z0-9가-힣_-]/g, "_").slice(0, 40) || "theme";
const names = new Map(window.GameThemes.list.map(t => [safeId(t.id), t.name]));
try { (JSON.parse(localStorage.getItem("railPuzzle.customThemes")) || []).forEach(t => t && t.id && names.set(safeId(t.id), t.name + " (내 테마)")); } catch (e) {}
const themeName = key => { const k = String(key).slice(0, String(key).lastIndexOf("_")); return names.get(k) || "직접 만든 테마"; };

if (!CONFIG || !CONFIG.apiKey) { $("#inMsg").textContent = "Firebase 설정(firebase-config.js)이 없어요."; $("#bIn").disabled = true; return; }

let F = null;
const fb = () => F || (F = Promise.all([import(SDK + "firebase-app.js"), import(SDK + "firebase-auth.js"), import(SDK + "firebase-firestore.js")])
  .then(([app, au, fs]) => { const a = app.initializeApp(CONFIG); return { auth: au.getAuth(a), au, d: fs.getFirestore(a), fs }; })
  .catch(e => { F = null; throw e; }));
const errText = e => e && e.code === "resource-exhausted" ? "오늘은 서버 사용 한도를 넘었어요. 내일 다시 해 주세요."
  : navigator.onLine === false ? "인터넷에 연결되어 있지 않아요." : "잠시 뒤 다시 해 주세요." + (e && e.code ? ` (${e.code})` : "");

let user = null, rooms = [], cur = null, period = "day";

/* ---------- 로그인 ---------- */
$("#bIn").addEventListener("click", async () => {
  const m = $("#inMsg"); m.textContent = "로그인 창을 여는 중…";
  try {
    const { auth, au } = await fb(), p = new au.GoogleAuthProvider();
    try { await au.signInWithPopup(auth, p); }
    catch (e) {
      // 팝업이 막히면 페이지를 옮겨서 로그인합니다
      if (e && (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment")) return au.signInWithRedirect(auth, p);
      throw e;
    }
    m.textContent = "";
  } catch (e) {
    m.textContent = e && e.code === "auth/popup-closed-by-user" ? "" :
      e && e.code === "auth/unauthorized-domain" ? "이 주소에서는 로그인할 수 없게 설정되어 있어요. 관리자가 Firebase에서 이 주소를 허용해야 해요."
      : "로그인하지 못했어요. " + errText(e);
  }
});
$("#bOut").addEventListener("click", async () => { const { auth, au } = await fb(); au.signOut(auth); });

fb().then(({ auth, au }) => au.onAuthStateChanged(auth, u => {
  user = u;
  $("#sIn").hidden = !!u; $("#who").hidden = !u;
  ["#sNew", "#sRooms"].forEach(s => { $(s).hidden = !u; });
  $("#sBoard").hidden = true; cur = null;
  if (u) { $("#whoName").textContent = u.displayName || "로그인됨"; loadRooms(); }
})).catch(e => { $("#inMsg").textContent = "로그인 도구를 불러오지 못했어요. " + errText(e); });

/* ---------- 새 반 만들기 ---------- */
$("#nGrade").innerHTML = [1, 2, 3, 4, 5, 6].map(g => `<option value="${g}"${g === 5 ? " selected" : ""}>${g}학년</option>`).join("");
const cleanSchool = v => String(v || "").trim().toLowerCase().replace(/[^a-z0-9가-힣]/g, "").slice(0, 6);
$("#bMake").addEventListener("click", async () => {
  const m = $("#newMsg"), school = cleanSchool($("#nSchool").value), grade = +$("#nGrade").value, cls = Math.round(+$("#nClass").value);
  if (!(cls >= 1 && cls <= 20)) { m.textContent = "반은 1부터 20까지 넣어 주세요."; return; }
  const label = `${school ? school + " " : ""}${grade}학년 ${cls}반`;
  $("#bMake").disabled = true; m.textContent = "만드는 중…";
  try {
    const { d, fs } = await fb();
    let code = null;
    // 같은 코드가 이미 있으면(규칙이 덮어쓰기를 거절) 무작위 글자를 바꿔 다시 합니다
    for (let k = 0; k < 5 && !code; k++) {
      const c = [school, grade, cls, rand3()].filter(Boolean).join("-");
      try { await fs.setDoc(fs.doc(d, "rooms", c), { owner: user.uid, label, open: true, createdAt: fs.serverTimestamp() }); code = c; }
      catch (e) { if (!e || e.code !== "permission-denied") throw e; }
    }
    if (!code) throw new Error("no code");
    m.textContent = "";
    $("#madeLabel").textContent = label; $("#madeCode").textContent = code; $("#made").hidden = false;
    loadRooms();
  } catch (e) { m.textContent = "코드를 만들지 못했어요. " + errText(e); }
  finally { $("#bMake").disabled = false; }
});
$("#bCopy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText($("#madeCode").textContent); $("#bCopy").textContent = "복사했어요"; setTimeout(() => { $("#bCopy").textContent = "코드 복사"; }, 1500); } catch (e) {}
});

/* ---------- 내 반 ---------- */
async function loadRooms() {
  const m = $("#roomsMsg"); m.textContent = "불러오는 중…";
  try {
    const { d, fs } = await fb();
    const snap = await fs.getDocs(fs.query(fs.collection(d, "rooms"), fs.where("owner", "==", user.uid)));
    rooms = snap.docs.map(x => ({ code: x.id, ...x.data() }))
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    m.textContent = rooms.length ? "" : "아직 만든 반이 없어요. 위에서 학급 코드를 만들어 주세요.";
    renderRooms();
  } catch (e) { m.textContent = "반 목록을 불러오지 못했어요. " + errText(e); }
}
function renderRooms() {
  $("#rooms").innerHTML = rooms.map(r => `<li class="${r.open ? "" : "closed"} ${cur === r.code ? "sel" : ""}">
    <div class="nm"><b>${esc(r.code)}</b><small>${esc(r.label)}${r.open ? "" : " · 닫힘"}</small></div>
    <div class="act"><button class="sm" data-act="board" data-code="${esc(r.code)}">순위</button>
      <button class="sm" data-act="copy" data-code="${esc(r.code)}">복사</button>
      <button class="sm ${r.open ? "del" : ""}" data-act="${r.open ? "close" : "open"}" data-code="${esc(r.code)}">${r.open ? "닫기" : "다시 열기"}</button></div></li>`).join("");
}
$("#rooms").addEventListener("click", async e => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const r = rooms.find(x => x.code === b.dataset.code); if (!r) return;
  if (b.dataset.act === "board") { cur = r.code; renderRooms(); loadBoard(); return; }
  if (b.dataset.act === "copy") { try { await navigator.clipboard.writeText(r.code); b.textContent = "복사했어요"; setTimeout(() => { b.textContent = "복사"; }, 1500); } catch (err) {} return; }
  const open = b.dataset.act === "open";
  if (!open && !confirm(`${r.label} (${r.code}) 반을 닫을까요?\n닫으면 이 코드로는 더 기록이 올라가지 않아요. 다시 열 수 있어요.`)) return;
  b.disabled = true;
  try { const { d, fs } = await fb(); await fs.updateDoc(fs.doc(d, "rooms", r.code), { open }); r.open = open; renderRooms(); }
  catch (err) { $("#roomsMsg").textContent = "바꾸지 못했어요. " + errText(err); b.disabled = false; }
});

/* ---------- 반 순위 ---------- */
let rows = [];
async function loadBoard() {
  const r = rooms.find(x => x.code === cur); if (!r) return;
  $("#sBoard").hidden = false;
  $("#bdTitle").textContent = `${r.label} 순위`;
  document.querySelectorAll("#tabs [data-p]").forEach(b => b.setAttribute("aria-pressed", b.dataset.p === period));
  $("#bd").innerHTML = ""; $("#bdMsg").textContent = "불러오는 중…";
  const want = period, code = cur;
  try {
    const { d, fs } = await fb();
    const field = want === "week" ? "weekKey" : "dayKey", key = want === "week" ? weekKey() : dayKey();
    const snap = await fs.getDocs(fs.query(fs.collection(d, "rooms", code, "best"), fs.where(field, "==", key), fs.limit(500)));
    if (want !== period || code !== cur) return;
    rows = snap.docs.map(x => ({ id: x.id, ...x.data() }));
    renderBoard();
  } catch (e) { $("#bdMsg").textContent = "순위를 불러오지 못했어요. " + errText(e); }
}
function renderBoard() {
  // 테마, 난이도별로 나누고, 이번 주는 사람마다 가장 좋은 기록 하나만
  const groups = new Map();
  rows.slice().sort((a, b) => b.score - a.score).forEach(v => {
    const g = `${v.theme}|${v.diff}`;
    if (!groups.has(g)) groups.set(g, { theme: v.theme, diff: v.diff, list: [], seen: new Set() });
    const G = groups.get(g); if (G.seen.has(v.nickname)) return; G.seen.add(v.nickname); G.list.push(v);
  });
  const gs = [...groups.values()].sort((a, b) => themeName(a.theme).localeCompare(themeName(b.theme), "ko") || DORDER.indexOf(a.diff) - DORDER.indexOf(b.diff));
  $("#bd").innerHTML = gs.map(g => `<h3>${esc(themeName(g.theme))} · ${esc(DIFF[g.diff] || g.diff)} <span class="note">${g.list.length}명</span></h3>
    <table><thead><tr><th>#</th><th>별명</th><th>별</th><th class="r">성공률</th><th class="r">시간</th>${period === "week" ? "<th>날짜</th>" : ""}<th></th></tr></thead><tbody>
    ${g.list.map((v, i) => `<tr><td>${i + 1}</td><td>${esc(v.nickname)}</td><td class="st">${"★".repeat(v.stars)}</td><td class="r">${v.rate}%</td><td class="r">${mmss(v.time)}</td>${period === "week" ? `<td>${esc(v.dayKey.slice(5))}</td>` : ""}<td class="r"><button class="sm del" data-del="${esc(v.id)}">지우기</button></td></tr>`).join("")}
    </tbody></table>`).join("");
  $("#bdMsg").textContent = gs.length ? "" : period === "week" ? "이번 주 기록이 아직 없어요." : "오늘 기록이 아직 없어요.";
}
$("#tabs").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.p) period = b.dataset.p;
  loadBoard();
});
$("#bd").addEventListener("click", async e => {
  const b = e.target.closest("[data-del]"); if (!b) return;
  const v = rows.find(x => x.id === b.dataset.del); if (!v) return;
  if (!confirm(`${v.nickname}의 ${v.dayKey} 기록(${v.rate}%, ${mmss(v.time)})을 지울까요?\n지운 기록은 되살릴 수 없어요.`)) return;
  b.disabled = true;
  try { const { d, fs } = await fb(); await fs.deleteDoc(fs.doc(d, "rooms", cur, "best", v.id)); rows = rows.filter(x => x.id !== v.id); renderBoard(); }
  catch (err) { $("#bdMsg").textContent = "지우지 못했어요. " + errText(err); b.disabled = false; }
});
})();
