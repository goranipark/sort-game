/* 선생님 페이지: 반 만들기(여러 반 한꺼번에), 링크와 QR 코드, 인쇄, 반 순위 보기와 기록 지우기, 반 닫기.
   로그인이 없습니다. 반을 만들 때 이 브라우저에 '관리 열쇠'를 저장하고, 관리할 때 같은 묶음(batch)으로
   rooms/{코드}/proof/p 에 열쇠를 적어 보내면 규칙(firestore.rules)이 확인합니다.
   다른 기기에서는 관리 링크(teacher.html#room=…&key=…)로 열쇠를 옮깁니다. 이 페이지는 오프라인 저장에 넣지 않습니다. */
(() => {
const CONFIG = window.RAIL_FIREBASE;
const SDK = "https://www.gstatic.com/firebasejs/13.4.0/";
const LS = "railPuzzle.teacherRooms";
const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad = n => String(n).padStart(2, "0");
const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const weekKey = (d = new Date()) => { const m = new Date(d); m.setDate(d.getDate() - (d.getDay() + 6) % 7); return "W" + dayKey(m); };
const mmss = ds => { const t = Math.round(ds / 10); return `${Math.floor(t / 60)}:${pad(t % 60)}`; };
const DIFF = { practice: "연습", easy: "쉬움", normal: "보통", hard: "어려움", challenge: "도전" };
const DORDER = Object.keys(DIFF);
const ROOM_RE = /^[a-z0-9가-힣][a-z0-9가-힣-]{0,18}[a-z0-9가-힣]$/, KEY_RE = /^[a-z0-9]{24}$/;
// 코드 끝 무작위 글자: 헷갈리는 글자(l, 1, o, 0)는 뺍니다
const ABC = "abcdefghijkmnpqrstuvwxyz23456789";
const randStr = (n, abc) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => abc[b % abc.length]).join("");
const newKey = () => randStr(24, "abcdefghijklmnopqrstuvwxyz0123456789");

// 테마 이름: 순위의 테마 이름표는 '테마id_지문'. 기본 테마와 이 브라우저에 저장된 내 테마로 이름을 찾습니다
const safeId = id => String(id || "").replace(/[^A-Za-z0-9가-힣_-]/g, "_").slice(0, 40) || "theme";
const names = new Map(window.GameThemes.list.map(t => [safeId(t.id), t.name]));
try { (JSON.parse(localStorage.getItem("railPuzzle.customThemes")) || []).forEach(t => t && t.id && names.set(safeId(t.id), t.name + " (내 테마)")); } catch (e) {}
const themeName = key => { const k = String(key).slice(0, String(key).lastIndexOf("_")); return names.get(k) || "직접 만든 테마"; };

/* ---------- 이 브라우저에 저장한 반 ---------- */
let rooms = [];
try { rooms = (JSON.parse(localStorage.getItem(LS)) || []).filter(r => r && ROOM_RE.test(r.code) && KEY_RE.test(r.key)); } catch (e) {}
const saveRooms = () => { try { localStorage.setItem(LS, JSON.stringify(rooms)); } catch (e) {} };
const kidLink = code => new URL("./?room=" + encodeURIComponent(code), location.href).href;
const adminLink = r => new URL("teacher.html#" + new URLSearchParams({ room: r.code, key: r.key }), location.href).href;
// 화면과 인쇄물에는 한글이 그대로 보이게 (%ED%95… 대신). 복사와 QR 코드에는 원래 주소를 씁니다
const showLink = code => { try { return decodeURI(kidLink(code)); } catch (e) { return kidLink(code); } };
const qrURL = (text, cell) => { const q = qrcode(0, "M"); q.addData(text); q.make(); return q.createDataURL(cell, cell * 2); };

if (!CONFIG || !CONFIG.apiKey) { $("#newMsg").textContent = "Firebase 설정(firebase-config.js)이 없어요."; $("#bMake").disabled = true; return; }
let F = null;
const fb = () => F || (F = Promise.all([import(SDK + "firebase-app.js"), import(SDK + "firebase-firestore.js")])
  .then(([app, fs]) => ({ d: fs.getFirestore(app.initializeApp(CONFIG)), fs }))
  .catch(e => { F = null; throw e; }));
const errText = e => e && e.code === "resource-exhausted" ? "오늘은 서버 사용 한도를 넘었어요. 내일 다시 해 주세요."
  : e && e.code === "permission-denied" ? "관리 열쇠가 맞지 않아요. 이 반을 만든 기기나 관리 링크로 열어 주세요."
  : navigator.onLine === false ? "인터넷에 연결되어 있지 않아요." : "잠시 뒤 다시 해 주세요." + (e && e.code ? ` (${e.code})` : "");

// 관리 작업: 같은 묶음에 열쇠(proof/p)를 함께 보냅니다
async function adminWrite(r, fill) {
  const { d, fs } = await fb(), b = fs.writeBatch(d);
  b.set(fs.doc(d, "rooms", r.code, "proof", "p"), { key: r.key, at: fs.serverTimestamp() });
  fill(b, d, fs);
  await b.commit();
}

/* ---------- 관리 링크로 들어왔을 때: 열쇠를 이 브라우저에 옮깁니다 ---------- */
async function takeLink() {
  if (!location.hash) return;
  const q = new URLSearchParams(location.hash.slice(1)), code = q.get("room"), key = q.get("key");
  history.replaceState(null, "", location.pathname + location.search);
  if (!ROOM_RE.test(code || "") || !KEY_RE.test(key || "")) return;
  try {
    const { d, fs } = await fb(), s = await fs.getDoc(fs.doc(d, "rooms", code));
    if (!s.exists()) { $("#roomsMsg").textContent = "관리 링크의 반을 찾을 수 없어요."; return; }
    const v = s.data(), old = rooms.find(r => r.code === code);
    if (old) Object.assign(old, { key, label: v.label, open: v.open }); else rooms.unshift({ code, key, label: v.label, open: v.open, at: Date.now() });
    saveRooms(); renderRooms();
    $("#roomsMsg").textContent = `'${v.label}'을 이 브라우저에 가져왔어요.`;
  } catch (e) { $("#roomsMsg").textContent = "관리 링크를 확인하지 못했어요. " + errText(e); }
}

/* ---------- 반 만들기 (여러 반 한꺼번에) ---------- */
$("#nGrade").innerHTML = [1, 2, 3, 4, 5, 6].map(g => `<option value="${g}"${g === 5 ? " selected" : ""}>${g}학년</option>`).join("");
$("#nFrom").addEventListener("change", () => { if (+$("#nTo").value < +$("#nFrom").value) $("#nTo").value = $("#nFrom").value; });
const cleanSchool = v => String(v || "").trim().toLowerCase().replace(/[^a-z0-9가-힣]/g, "").slice(0, 6);
async function makeRoom(school, grade, cls) {
  const { d, fs } = await fb(), label = `${school ? school + " " : ""}${grade}학년 ${cls}반`;
  // 같은 코드가 이미 있으면(규칙이 거절) 무작위 글자를 바꿔 다시 합니다
  for (let k = 0; k < 5; k++) {
    const code = [school, grade, cls, randStr(3, ABC)].filter(Boolean).join("-"), key = newKey(), b = fs.writeBatch(d);
    b.set(fs.doc(d, "rooms", code), { label, open: true, createdAt: fs.serverTimestamp() });
    b.set(fs.doc(d, "rooms", code, "keys", key), { at: fs.serverTimestamp() });
    try { await b.commit(); return { code, key, label, open: true, at: Date.now() }; }
    catch (e) { if (!e || e.code !== "permission-denied") throw e; }
  }
  throw new Error("no code");
}
$("#bMake").addEventListener("click", async () => {
  const m = $("#newMsg"), school = cleanSchool($("#nSchool").value), grade = +$("#nGrade").value;
  const from = Math.round(+$("#nFrom").value), to = Math.round(+$("#nTo").value);
  if (!(from >= 1 && to <= 20 && from <= to)) { m.textContent = "반은 1부터 20까지, 앞의 수가 뒤의 수보다 작거나 같게 넣어 주세요."; return; }
  $("#bMake").disabled = true;
  const made = [];
  try {
    for (let c = from; c <= to; c++) {
      m.textContent = `만드는 중… (${c - from + 1}/${to - from + 1})`;
      const r = await makeRoom(school, grade, c);
      made.push(r); rooms.unshift(r); saveRooms();
    }
    m.textContent = `${made.length}개 반을 만들었어요. 아래에서 링크나 QR 코드를 나눠 주세요.`;
  } catch (e) { m.textContent = (made.length ? `${made.length}개 반까지 만들고 멈췄어요. ` : "반을 만들지 못했어요. ") + errText(e); }
  finally { $("#bMake").disabled = false; renderRooms(); }
});

/* ---------- 내 반 ---------- */
let cur = null;
function renderRooms() {
  // 같은 학교, 학년끼리 반 순서대로
  rooms.sort((a, b) => a.label.localeCompare(b.label, "ko", { numeric: true }) || a.code.localeCompare(b.code));
  $("#bPrintAll").hidden = !rooms.some(r => r.open);
  if (!rooms.length) { $("#rooms").innerHTML = ""; if (!$("#roomsMsg").textContent) $("#roomsMsg").textContent = "아직 만든 반이 없어요. 위에서 반을 만들어 주세요."; return; }
  $("#rooms").innerHTML = rooms.map(r => `<li class="room ${r.open ? "" : "closed"} ${cur === r.code ? "sel" : ""}">
    <img class="qr" src="${qrURL(kidLink(r.code), 3)}" alt="${esc(r.label)} 참여 QR 코드">
    <div class="info">
      <div class="lb">${esc(r.label)}${r.open ? "" : "<small>닫힘</small>"}</div>
      <div class="code">${esc(r.code)}</div>
      <div class="link">${esc(showLink(r.code))}</div>
      <div class="act">
        <button class="sm" data-act="board" data-code="${esc(r.code)}">순위</button>
        <button class="sm" data-act="copy" data-code="${esc(r.code)}">아이들 링크 복사</button>
        <button class="sm" data-act="print" data-code="${esc(r.code)}">인쇄</button>
        <button class="sm" data-act="admin" data-code="${esc(r.code)}">관리 링크 복사</button>
        <button class="sm ${r.open ? "del" : ""}" data-act="${r.open ? "close" : "open"}" data-code="${esc(r.code)}">${r.open ? "닫기" : "다시 열기"}</button>
        <button class="sm" data-act="forget" data-code="${esc(r.code)}">목록에서 빼기</button>
      </div>
    </div></li>`).join("");
}
async function copyTo(btn, text, done) {
  try { await navigator.clipboard.writeText(text); const t = btn.textContent; btn.textContent = done; setTimeout(() => { btn.textContent = t; }, 1500); }
  catch (e) { prompt("복사해 주세요", text); }
}
$("#rooms").addEventListener("click", async e => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const r = rooms.find(x => x.code === b.dataset.code); if (!r) return;
  const act = b.dataset.act;
  if (act === "board") { cur = r.code; renderRooms(); loadBoard(); $("#sBoard").scrollIntoView({ behavior: "smooth" }); return; }
  if (act === "copy") return copyTo(b, kidLink(r.code), "복사했어요");
  if (act === "admin") return copyTo(b, adminLink(r), "복사했어요");
  if (act === "print") return printRooms([r]);
  if (act === "forget") {
    if (!confirm(`${r.label} (${r.code})을 이 브라우저 목록에서 뺄까요?\n반과 기록은 서버에 그대로 남아요. 관리 링크가 없으면 다시 관리할 수 없어요.`)) return;
    rooms = rooms.filter(x => x !== r); saveRooms(); if (cur === r.code) { cur = null; $("#sBoard").hidden = true; } renderRooms(); return;
  }
  const open = act === "open";
  if (!open && !confirm(`${r.label} (${r.code}) 반을 닫을까요?\n닫으면 이 코드로는 더 기록이 올라가지 않아요. 다시 열 수 있어요.`)) return;
  b.disabled = true;
  try { await adminWrite(r, (bt, d, fs) => bt.update(fs.doc(d, "rooms", r.code), { open })); r.open = open; saveRooms(); renderRooms(); }
  catch (err) { $("#roomsMsg").textContent = "바꾸지 못했어요. " + errText(err); b.disabled = false; }
});
$("#bPrintAll").addEventListener("click", () => printRooms(rooms.filter(r => r.open)));

/* ---------- 인쇄: 반마다 한 장 ---------- */
function printRooms(list) {
  $("#print").innerHTML = list.map(r => `<div class="sheet">
    <h1>${esc(r.label)} 학급 순위</h1>
    <div class="code">${esc(r.code)}</div>
    <img src="${qrURL(kidLink(r.code), 8)}" alt="">
    <ol>
      <li>태블릿 카메라로 QR 코드를 찍거나 아래 주소를 열어요.</li>
      <li>별명을 고르고 <b>참여하기</b>를 눌러요.</li>
      <li>주소로 들어오지 못했다면 ☰ 메뉴 → 학급 순위 <b>참여하기</b>에서 위의 코드를 넣어요.</li>
    </ol>
    <div class="url">${esc(showLink(r.code))}</div></div>`).join("");
  setTimeout(() => window.print(), 50);
}

/* ---------- 반 순위 ---------- */
let rows = [], period = "day";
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
    <table><thead><tr><th>#</th><th>별명</th><th>별</th><th class="r">바로 배달</th><th class="r">시간</th>${period === "week" ? "<th>날짜</th>" : ""}<th></th></tr></thead><tbody>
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
  const v = rows.find(x => x.id === b.dataset.del), r = rooms.find(x => x.code === cur); if (!v || !r) return;
  if (!confirm(`${v.nickname}의 ${v.dayKey} 기록(${v.rate}%, ${mmss(v.time)})을 지울까요?\n지운 기록은 되살릴 수 없어요.`)) return;
  b.disabled = true;
  try { await adminWrite(r, (bt, d, fs) => bt.delete(fs.doc(d, "rooms", r.code, "best", v.id))); rows = rows.filter(x => x.id !== v.id); renderBoard(); }
  catch (err) { $("#bdMsg").textContent = "지우지 못했어요. " + errText(err); b.disabled = false; }
});

// 이 페이지가 열린 채로 관리 링크를 다시 열면 주소의 # 뒤만 바뀝니다
addEventListener("hashchange", takeLink);
/* ---------- 시작: 서버에서 반 이름과 열림 여부를 새로 받아 옵니다 ---------- */
renderRooms();
// 처음 온 선생님(이 브라우저에 반이 없음)에게는 사용법을 펼쳐 보여 줍니다
if (!rooms.length && !location.hash) $("#guide").open = true;
takeLink().then(async () => {
  if (!rooms.length) return;
  try {
    const { d, fs } = await fb();
    await Promise.all(rooms.map(async r => { const s = await fs.getDoc(fs.doc(d, "rooms", r.code)); if (s.exists()) { r.open = s.data().open; r.label = s.data().label; } }));
    saveRooms(); renderRooms();
  } catch (e) {}
});
})();
