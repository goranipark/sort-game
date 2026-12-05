/* 테마 편집기: 선생님이 테마를 만들어 이 브라우저에 저장하거나 .json 파일로 주고받습니다.
   저장 위치는 게임과 같은 localStorage "railPuzzle.customThemes" 입니다. */
{
const T = window.GameThemes, LIB = window.ART_LIBRARY || [];
const LS = "railPuzzle.customThemes";
const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const IMG = /^(data:image\/(png|jpeg|gif|webp|svg\+xml)[;,]|[\w\-./가-힣]+\.(png|jpe?g|gif|webp|svg)(\?.*)?$)/i;
const isImg = v => IMG.test(String(v || "")) && !String(v).includes("..");
const art = v => !v ? "" : isImg(v) ? `<img src="${esc(v)}" alt="" draggable="false">` : `<span class="emo">${esc(v)}</span>`;
const clone = o => JSON.parse(JSON.stringify(o));
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const SVG_PLUS = `<svg class="i" viewBox="0 0 24 24"><path d="M12.2 5c-.3 4.7-.2 9.4.1 14M5 12.3c4.7-.4 9.3-.3 14 .1"/></svg>`;
const SVG_X = `<svg class="i" viewBox="0 0 24 24"><path d="M6 6.4c4 3.6 8 7.4 12 11.2M18 6.2c-3.8 4-7.8 7.8-11.8 11.6"/></svg>`;

/* 분류 색: 서로 잘 구분되는 8가지 */
const COLORS = ["#e2462e", "#3b8fd9", "#8bbf3a", "#f2c037", "#8e6bd1", "#2bb3b1", "#d94f70", "#f08a24"];
/* 색 묶음: 기본 테마 셋 + 세 가지. 무대는 모두 밝게 두어 글자가 잘 보이게 */
const PALETTES = [
  { name: "분식집", p: { stage: "#f6e3c3", counter: "#8a4b2a", belt: "#e9ecef", edge: "#c9312b", plate: "#fffaf0", ink: "#3b2314", accent: "#e2462e", panel: "#ffffff" } },
  { name: "실험실", p: { stage: "#d9f0e6", counter: "#244b3c", belt: "#f3f1e8", edge: "#2f7d5b", plate: "#ffffff", ink: "#14281f", accent: "#f08a24", panel: "#ffffff" } },
  { name: "하늘",   p: { stage: "#dde8f7", counter: "#1d2f4f", belt: "#eef2f7", edge: "#3c6fd1", plate: "#ffffff", ink: "#13213a", accent: "#ff7a45", panel: "#ffffff" } },
  { name: "딸기",   p: { stage: "#fbe4e2", counter: "#6e2a33", belt: "#f6f0ee", edge: "#d6455d", plate: "#fffaf7", ink: "#3a1820", accent: "#e0603a", panel: "#ffffff" } },
  { name: "바다",   p: { stage: "#dcf0f2", counter: "#1f4a57", belt: "#eef6f7", edge: "#2a8fa6", plate: "#ffffff", ink: "#10303a", accent: "#ef8f2f", panel: "#ffffff" } },
  { name: "숲",     p: { stage: "#ece4cf", counter: "#4a3b22", belt: "#f3efe6", edge: "#6b8e3a", plate: "#fffdf6", ink: "#2b2414", accent: "#d9662b", panel: "#ffffff" } }
];
const PEOPLE = ["girl1", "boy1", "girl2", "boy2"].map(n => `assets/common/${n}.webp`);
const LIBNAME = new Map(LIB.flatMap(p => p.items).map(i => [i.src, i.name]));

/* ---------- 상태 ---------- */
let draft, savedId = null, dirty = false, srcVal = "new";
const mine = () => { try { const a = JSON.parse(localStorage.getItem(LS)); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
const newItem = () => ({ icon: "", name: "", fact: "" });
const newCat = k => ({ id: uid("c"), name: "", icon: "", color: COLORS[k % COLORS.length], items: [newItem()] });
const blank = () => ({
  id: uid("my-"), name: "", description: "", icon: "", colorTokensByCategory: false,
  host: { icon: "assets/common/teacher.webp", start: "손님이 원하는 것을 레일에 올려 주세요.", win: "모두 배달했어요!", lose: "레일이 꽉 찼어요." },
  customers: PEOPLE.slice(), palette: clone(PALETTES[0].p), need: 6, columns: 5,
  categories: [newCat(0), newCat(1)]
});
/* 어디서 왔든(파일, 기본 테마, 예전 JSON) 편집기가 다루는 모양으로 맞춥니다 */
function fit(t) {
  const s = v => String(v ?? "");
  return {
    id: s(t.id) || uid("my-"), name: s(t.name), description: s(t.description), icon: s(t.icon),
    colorTokensByCategory: !!t.colorTokensByCategory,
    host: Object.assign({ icon: "assets/common/teacher.webp", start: "", win: "", lose: "" }, t.host),
    customers: Array.isArray(t.customers) && t.customers.length ? t.customers.slice(0, 8).map(s) : PEOPLE.slice(),
    palette: Object.assign(clone(PALETTES[0].p), t.palette),
    need: +t.need || 6, columns: +t.columns || 5,
    categories: (Array.isArray(t.categories) ? t.categories : []).slice(0, 8).map((c, k) => ({
      id: s(c.id) || uid("c"), name: s(c.name), icon: s(c.icon),
      color: /^#[0-9a-f]{6}$/i.test(c.color) ? c.color : COLORS[k % COLORS.length],
      items: (Array.isArray(c.items) ? c.items : []).slice(0, 12).map(it => ({ icon: s(it.icon), name: s(it.name), fact: s(it.fact) }))
    }))
  };
}
/* 저장할 때: 앞뒤 빈칸을 지우고 숫자 범위를 맞춥니다 */
function tidy(d) {
  const t = clone(d), tr = v => String(v ?? "").trim();
  t.name = tr(t.name); t.description = tr(t.description);
  if (!t.icon) delete t.icon;
  ["start", "win", "lose"].forEach(k => { t.host[k] = tr(t.host[k]); if (!t.host[k]) delete t.host[k]; });
  t.customers = t.customers.filter(Boolean);
  t.need = Math.max(2, Math.min(12, Math.round(+t.need) || 6));
  t.columns = Math.max(3, Math.min(6, Math.round(+t.columns) || 5));
  const ids = new Set();
  t.categories.forEach((c, i) => {
    c.name = tr(c.name); if (!c.icon) delete c.icon;
    if (ids.has(c.id)) c.id = "c" + i + uid("");
    ids.add(c.id);
    c.items.forEach(it => { it.name = tr(it.name); it.fact = tr(it.fact); if (!it.fact) delete it.fact; });
  });
  return t;
}
const setP = (o, p, v) => { const k = p.split("."), last = k.pop(); k.forEach(x => { o = o[x]; }); o[last] = v; };
const getP = (o, p) => p.split(".").reduce((a, x) => a == null ? a : a[x], o);

/* ---------- 그리기 ---------- */
const pic = (p, label, kind = "thing", small = false, caption = true) => {
  const v = getP(draft, p);
  const b = `<button class="pic${small ? " s" : ""}${v ? "" : " empty"}" data-a="pick" data-p="${p}" data-kind="${kind}" aria-label="${esc(label)} 고르기">${v ? art(v) : SVG_PLUS}</button>`;
  return caption ? `<span class="pf">${b}<span>${esc(label)}</span></span>` : b;
};
const txt = (p, label, ph = "", max = 40) => `<label class="f">${esc(label)}<input type="text" data-p="${p}" value="${esc(getP(draft, p))}" placeholder="${esc(ph)}" maxlength="${max}"></label>`;
const samePal = (a, b) => Object.keys(a).every(k => String(a[k]).toLowerCase() === String(b[k] || "").toLowerCase());

function catHTML(c, i, quiz) {
  const n = draft.categories.length;
  return `<div class="cat" style="--cc:${esc(c.color)}">
    <div class="ch">
      <label class="clr" title="분류 색"><input type="color" data-p="categories.${i}.color" value="${esc(c.color)}" aria-label="${i + 1}번 분류 색"></label>
      ${pic(`categories.${i}.icon`, `${i + 1}번 분류 그림`, "thing", true, false)}
      <input type="text" data-p="categories.${i}.name" value="${esc(c.name)}" placeholder="분류 이름" maxlength="12" aria-label="${i + 1}번 분류 이름">
      ${n > 2 ? `<button class="x" data-a="delCat" data-i="${i}" aria-label="${i + 1}번 분류 빼기">${SVG_X}</button>` : ""}
    </div>
    <ol class="items">${c.items.map((it, j) => `<li>
      ${pic(`categories.${i}.items.${j}.icon`, `${j + 1}번 예시 그림`, "thing", true, false)}
      <div class="iv">
        <input type="text" data-p="categories.${i}.items.${j}.name" value="${esc(it.name)}" placeholder="예시 이름" maxlength="12" aria-label="${j + 1}번 예시 이름">
        ${quiz ? `<input type="text" data-p="categories.${i}.items.${j}.fact" value="${esc(it.fact)}" placeholder="배달하면 나오는 한 줄 설명 (안 써도 돼요)" maxlength="60" aria-label="${j + 1}번 예시 설명">` : ""}
      </div>
      ${c.items.length > 1 ? `<button class="x" data-a="delItem" data-i="${i}" data-j="${j}" aria-label="${j + 1}번 예시 빼기">${SVG_X}</button>` : ""}
    </li>`).join("")}</ol>
    ${c.items.length < 12 ? `<button class="sm add" data-a="addItem" data-i="${i}">예시 추가</button>` : ""}
  </div>`;
}

function render() {
  const d = draft, quiz = !d.colorTokensByCategory;
  const adv = $("#adv")?.open || false;
  $("#form").innerHTML = `
  <section class="box">
    <h2>기본 정보</h2>
    <div class="two">
      ${pic("icon", "메뉴 그림")}
      <div>${txt("name", "이름", "예: 분리배출 가게", 20)}${txt("description", "한 줄 소개", "메뉴에서 이름 아래 보여요", 40)}</div>
    </div>
  </section>
  <section class="box">
    <h2>게임 방식</h2>
    <div class="modes">
      <button data-a="mode" data-v="shape" aria-pressed="${!quiz}"><span>모양 맞추기</span><small>접시 색이 분류마다 달라요. 같은 그림끼리 모으면 돼요. 어린 학년이나 처음 할 때 좋아요.</small></button>
      <button data-a="mode" data-v="quiz" aria-pressed="${quiz}"><span>퀴즈</span><small>접시 색이 모두 같아요. 그림을 보고 어느 분류인지 생각해야 해요. 배달하면 한 줄 설명이 나와요.</small></button>
    </div>
  </section>
  <section class="box">
    <h2>분류 <span class="n">${d.categories.length}/8</span></h2>
    <p class="hint">손님은 분류 하나를 주문해요. 분류마다 레일에 올라올 예시를 넣어 주세요. 분류 그림을 안 고르면 첫 예시 그림이 쓰여요.</p>
    ${d.categories.map((c, i) => catHTML(c, i, quiz)).join("")}
    ${d.categories.length < 8 ? `<button class="sm add" data-a="addCat">분류 추가</button>` : ""}
  </section>
  <section class="box">
    <h2>안내자와 손님</h2>
    <div class="two">
      ${pic("host.icon", "안내자", "person")}
      <div>${txt("host.start", "시작할 때 하는 말", "", 60)}${txt("host.win", "이겼을 때", "", 30)}${txt("host.lose", "졌을 때", "", 30)}</div>
    </div>
    <div class="lab">손님 <span style="opacity:.6">${d.customers.length}/8 · 차례로 나와요</span></div>
    <div class="custs">${d.customers.map((s, j) => `<span class="cu">${pic("customers." + j, `손님 ${j + 1}`, "person", true, false)}${d.customers.length > 1 ? `<button class="x" data-a="delCust" data-j="${j}" aria-label="손님 ${j + 1} 빼기">${SVG_X}</button>` : ""}</span>`).join("")}
      ${d.customers.length < 8 ? `<button class="pic s empty" data-a="pick" data-p="customers.${d.customers.length}" data-kind="person" aria-label="손님 추가">${SVG_PLUS}</button>` : ""}</div>
  </section>
  <section class="box">
    <h2>색</h2>
    <div class="pals">${PALETTES.map((p, k) => `<button data-a="pal" data-k="${k}" aria-pressed="${samePal(p.p, d.palette)}"><span class="sw">${["stage", "edge", "accent"].map(x => `<i style="background:${p.p[x]}"></i>`).join("")}</span>${p.name}</button>`).join("")}</div>
  </section>
  <details class="box" id="adv"${adv ? " open" : ""}>
    <summary>고급 설정</summary>
    <label class="f">손님 한 명이 원하는 개수 (2~12, 기본 6)<input type="number" min="2" max="12" inputmode="numeric" data-p="need" data-num value="${esc(d.need)}"></label>
    <label class="f">선반 수 (3~6, 기본 5)<input type="number" min="3" max="6" inputmode="numeric" data-p="columns" data-num value="${esc(d.columns)}"></label>
  </details>`;
  renderSide();
}

function renderPreview() {
  const d = draft, p = d.palette, quiz = !d.colorTokensByCategory, pv = $("#pv");
  for (const k of Object.keys(p)) pv.style.setProperty("--" + k, p[k]);
  const toks = [];
  for (let r = 0; toks.length < 5 && r < 3; r++) d.categories.forEach(c => { const it = c.items[r]; if (it && it.icon && toks.length < 5) toks.push({ it, c }); });
  const cu = d.customers.filter(Boolean);
  pv.innerHTML = `<div class="ring"></div>
    <div class="tks">${toks.map(({ it, c }) => `<span class="tk" style="--c:${quiz ? "var(--plate)" : esc(c.color)}">${art(it.icon)}</span>`).join("")}</div>
    ${cu.length ? [0, 1, 2, 3].map(k => `<span class="pc c${k}">${art(cu[k % cu.length])}</span>`).join("") : ""}
    <div class="mid">${art(d.host.icon)}<p>${esc(d.host.start || "선반을 눌러 레일에 올려 주세요.")}</p></div>
    <b class="pt">${esc(d.name.trim() || "이름 없는 테마")}</b>`;
}

/* ---------- 확인: 막는 것(err), 살펴볼 것(warn), 알림(note) ---------- */
const hex2lab = h => {
  const n = parseInt(h.slice(1), 16), f = c => { c /= 255; return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92; };
  const [r, g, b] = [n >> 16 & 255, n >> 8 & 255, n & 255].map(f);
  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047, y = r * 0.2126 + g * 0.7152 + b * 0.0722, z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  const g3 = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  return [116 * g3(y) - 16, 500 * (g3(x) - g3(y)), 200 * (g3(y) - g3(z))];
};
const dE = (a, b) => { const p = hex2lab(a), q = hex2lab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };

function check(d) {
  const err = [], warn = [], note = [], quiz = !d.colorTokensByCategory;
  const nm = (c, i) => c.name.trim() ? `'${c.name.trim()}'` : `${i + 1}번 분류`;
  if (!d.name.trim()) err.push("테마 이름을 써 주세요.");
  if (d.categories.length < 2) err.push("분류가 2개 이상 있어야 해요.");
  d.categories.forEach((c, i) => {
    if (!c.name.trim()) err.push(`${i + 1}번 분류의 이름을 써 주세요.`);
    if (!c.items.length) err.push(`${nm(c, i)}에 예시를 하나 이상 넣어 주세요.`);
    const noPic = c.items.filter(it => !it.icon).length, noName = c.items.filter(it => !it.name.trim()).length;
    if (noPic) err.push(`${nm(c, i)}에 그림을 안 고른 예시가 ${noPic}개 있어요.`);
    if (noName) err.push(`${nm(c, i)}에 이름이 빈 예시가 ${noName}개 있어요.`);
    if (quiz && c.items.length === 1 && c.items[0].icon) note.push(`${nm(c, i)}는 예시가 1개라 같은 그림만 계속 나와요.`);
  });
  // 같은 그림이 여러 예시에 쓰였는지
  const seen = new Map();
  d.categories.forEach(c => c.items.forEach(it => { if (it.icon) { const a = seen.get(it.icon) || []; a.push(it.name.trim() || c.name.trim() || "이름 없음"); seen.set(it.icon, a); } }));
  for (const names of seen.values()) if (names.length > 1) warn.push(`같은 그림을 ${names.join(", ")}에 썼어요. 아이들이 헷갈릴 수 있어요.`);
  // 분류 색이 서로 비슷한지 (모양 맞추기에서는 접시 색, 퀴즈에서는 말풍선 색)
  for (let i = 0; i < d.categories.length; i++) for (let j = i + 1; j < d.categories.length; j++) {
    const a = d.categories[i], b = d.categories[j];
    if (dE(a.color, b.color) < 22) warn.push(`${nm(a, i)}와 ${nm(b, j)}의 색이 비슷해요.${quiz ? "" : " 접시 색으로 구분하기 어려워요."}`);
  }
  if (d.categories.length > 6) note.push("한 판에는 분류가 많아야 6개까지 나와요. 나머지는 판마다 바뀌어요.");
  const size = JSON.stringify(d).length;
  if (size > 1500000) warn.push(`사진이 많아 테마가 커요 (${(size / 1048576).toFixed(1)}MB). 저장이 안 되면 사진 수를 줄여 주세요.`);
  return { err, warn, note };
}
function renderChecks() {
  const { err, warn, note } = check(draft);
  const li = (cls, m) => `<li class="${cls}">${esc(m)}</li>`;
  $("#checks").innerHTML = err.map(m => li("err", m)).join("") + warn.map(m => li("warn", m)).join("") + note.map(m => li("note", m)).join("")
    || li("ok", "준비됐어요. 저장하고 해 보세요.");
}
const renderSide = () => { renderPreview(); renderChecks(); };
const say = m => { $("#msg").textContent = m; };

/* ---------- 고칠 테마 고르기 ---------- */
function fillSrc() {
  const my = mine();
  if (srcVal.startsWith("my:") && !my.some(t => "my:" + t.id === srcVal)) srcVal = "new";
  $("#src").innerHTML = `<option value="new">새 테마</option>`
    + (my.length ? `<optgroup label="내 테마">${my.map(t => `<option value="my:${esc(t.id)}">${esc(t.name || "이름 없음")}</option>`).join("")}</optgroup>` : "")
    + `<optgroup label="기본 테마를 복사해서 시작">${T.list.map(t => `<option value="copy:${esc(t.id)}">${esc(t.name)} 복사</option>`).join("")}</optgroup>`;
  $("#src").value = savedId ? "my:" + savedId : srcVal;
  $("#bDel").hidden = !savedId;
}
function load(v) {
  srcVal = v;
  if (v === "new") { draft = blank(); savedId = null; }
  else if (v.startsWith("my:")) { const t = mine().find(x => "my:" + x.id === v); draft = fit(clone(t)); savedId = t.id; }
  else { const t = clone(T.get(v.slice(5))); t.id = uid("my-"); t.name = t.name + " 복사본"; draft = fit(t); savedId = null; }
  dirty = false; fillSrc(); render(); say("");
  window.scrollTo({ top: 0 });
}
const sure = () => !dirty || confirm("고친 내용을 아직 저장하지 않았어요. 그래도 바꿀까요?");
$("#src").addEventListener("change", e => { if (sure()) load(e.target.value); else fillSrc(); });

/* ---------- 입력 ---------- */
$("#form").addEventListener("input", e => {
  const el = e.target, p = el.dataset.p; if (!p) return;
  setP(draft, p, "num" in el.dataset ? +el.value : el.value); dirty = true;
  if (p.endsWith(".color")) el.closest(".cat").style.setProperty("--cc", el.value);
  renderSide();
});
$("#form").addEventListener("click", e => {
  const b = e.target.closest("[data-a]"); if (!b) return;
  const a = b.dataset.a, i = +b.dataset.i, j = +b.dataset.j, d = draft;
  if (a === "pick") return openPicker(b.dataset.p, b.dataset.kind);
  if (a === "mode") d.colorTokensByCategory = b.dataset.v === "shape";
  else if (a === "addCat") d.categories.push(newCat(d.categories.length));
  else if (a === "delCat") {
    const c = d.categories[i], filled = c.name.trim() || c.items.some(it => it.icon || it.name.trim());
    if (filled && !confirm(`${c.name.trim() ? `'${c.name.trim()}'` : `${i + 1}번`} 분류와 예시 ${c.items.length}개를 뺄까요?`)) return;
    d.categories.splice(i, 1);
  }
  else if (a === "addItem") d.categories[i].items.push(newItem());
  else if (a === "delItem") d.categories[i].items.splice(j, 1);
  else if (a === "delCust") d.customers.splice(j, 1);
  else if (a === "pal") d.palette = clone(PALETTES[+b.dataset.k].p);
  else return;
  dirty = true; render();
  if (a === "addItem") $(`[data-p="categories.${i}.items.${d.categories[i].items.length - 1}.icon"]`)?.focus();
  if (a === "addCat") $(`[data-p="categories.${d.categories.length - 1}.name"]`)?.focus();
});

/* ---------- 그림 고르기 창 ---------- */
let pk = null;
function openPicker(path, kind) {
  pk = { path, kind, cur: getP(draft, path) || "" };
  $("#pkQ").value = ""; $("#pkE").value = isImg(pk.cur) ? "" : pk.cur; $("#pkMsg").textContent = ""; $("#pkF").value = "";
  $("#pkT").textContent = kind === "person" ? "인물 고르기" : "그림 고르기";
  tab("lib"); renderLib(); $("#pk").showModal();
}
function tab(t) {
  document.querySelectorAll(".tabs button").forEach(b => b.setAttribute("aria-selected", b.dataset.t === t));
  document.querySelectorAll(".tp").forEach(p => { p.hidden = p.dataset.t !== t; });
}
function renderLib() {
  const q = $("#pkQ").value.trim(), person = pk.kind === "person";
  const packs = LIB.map(p => ({ ...p, items: p.items.filter(i => i.person === person && (!q || i.name.includes(q))) })).filter(p => p.items.length);
  $("#pkLib").innerHTML = packs.map(p => `<h3>${esc(p.label)}</h3><div class="grid">${p.items.map(i =>
    `<button data-src="${esc(i.src)}" data-name="${esc(i.name)}" aria-current="${i.src === pk.cur}"><img src="${esc(i.src)}" alt="" loading="lazy">${esc(i.name)}</button>`).join("")}</div>`).join("")
    || `<p class="empty-lib">'${esc(q)}' 그림이 없어요. 이모지를 쓰거나 사진을 올려 보세요.</p>`;
}
function apply(v, name) {
  setP(draft, pk.path, v);
  // 이름 칸이 비어 있으면 그림 이름으로 채워 줍니다
  const m = pk.path.match(/^categories\.(\d+)(?:\.items\.(\d+))?\.icon$/);
  if (m && name) { const o = m[2] != null ? draft.categories[+m[1]].items[+m[2]] : draft.categories[+m[1]]; if (!o.name.trim()) o.name = name; }
  const focus = pk.path;
  dirty = true; $("#pk").close(); render();
  $(`[data-p="${focus}"]`)?.focus();
}
document.querySelector(".tabs").addEventListener("click", e => { const b = e.target.closest("button"); if (b) tab(b.dataset.t); });
$("#pkQ").addEventListener("input", renderLib);
$("#pkLib").addEventListener("click", e => { const b = e.target.closest("button[data-src]"); if (b) apply(b.dataset.src, b.dataset.name); });
$("#pkEOk").addEventListener("click", () => { const v = $("#pkE").value.trim(); if (v) apply(v, ""); });
$("#pkE").addEventListener("keydown", e => { if (e.key === "Enter") $("#pkEOk").click(); });
$("#pkX").addEventListener("click", () => $("#pk").close());
$("#pk").addEventListener("click", e => { if (e.target === $("#pk")) $("#pk").close(); });
/* 사진은 브라우저 안에서 256픽셀 WebP로 줄여 data URI로 넣습니다 (서버로 보내지 않음) */
function shrink(file) {
  return new Promise((ok, no) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const k = Math.min(1, 256 / Math.max(im.naturalWidth, im.naturalHeight));
      const w = Math.max(1, Math.round(im.naturalWidth * k)), h = Math.max(1, Math.round(im.naturalHeight * k));
      const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
      const g = cv.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(im, 0, 0, w, h);
      URL.revokeObjectURL(url);
      let d = cv.toDataURL("image/webp", 0.85);
      if (!d.startsWith("data:image/webp")) d = cv.toDataURL("image/png");
      ok(d);
    };
    im.onerror = () => { URL.revokeObjectURL(url); no(new Error("그림 파일을 열지 못했어요.")); };
    im.src = url;
  });
}
$("#pkF").addEventListener("change", async e => {
  const f = e.target.files[0]; if (!f) return;
  $("#pkMsg").textContent = "줄이는 중…";
  try { apply(await shrink(f), f.name.replace(/\.[^.]+$/, "").slice(0, 12)); }
  catch (err) { $("#pkMsg").textContent = err.message; }
});

/* ---------- 저장, 파일, 지우기 ---------- */
function save() {
  const { err } = check(draft);
  if (err.length) { say(`고칠 곳이 ${err.length}군데 있어요. 확인 목록을 봐 주세요.`); $("#checksBox").scrollIntoView({ behavior: "smooth", block: "nearest" }); return false; }
  const t = tidy(draft), list = mine(), k = list.findIndex(x => x.id === t.id);
  if (k >= 0) list[k] = t; else list.push(t);
  try { localStorage.setItem(LS, JSON.stringify(list)); }
  catch (e) { say("저장 공간이 모자라요. 사진 수를 줄이거나 안 쓰는 내 테마를 지워 주세요."); return false; }
  savedId = t.id; srcVal = "my:" + t.id; dirty = false; fillSrc();
  say(`'${t.name}' 테마를 저장했어요.`); return true;
}
$("#bSave").addEventListener("click", save);
$("#bPlay").addEventListener("click", () => { if (save()) location.href = "index.html?theme=" + encodeURIComponent(savedId); });
$("#bExp").addEventListener("click", () => {
  const { err } = check(draft);
  if (err.length) { say("고칠 곳을 먼저 고쳐 주세요. 확인 목록에 있어요."); return; }
  const t = tidy(draft), a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(t, null, 2)], { type: "application/json" }));
  a.download = (t.name.replace(/[\\/:*?"<>|]/g, "") || "테마") + ".json";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  say("파일을 내려받았어요. 다른 기기에서 '파일 불러오기'로 넣으면 돼요.");
});
$("#bImp").addEventListener("click", () => { if (sure()) $("#fImp").click(); });
$("#fImp").addEventListener("change", async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  let t;
  try { t = JSON.parse(await f.text()); } catch (err) { return say("JSON 파일이 아니에요."); }
  if (!t || typeof t !== "object" || !Array.isArray(t.categories)) return say("레일 주문 퍼즐 테마 파일이 아니에요.");
  draft = fit(t);
  if (T.list.some(b => b.id === draft.id)) draft.id = uid("my-");  // 기본 테마와 이름이 겹치면 새 id
  savedId = mine().some(x => x.id === draft.id) ? draft.id : null;
  srcVal = savedId ? "my:" + savedId : "new";
  dirty = true; fillSrc(); render();
  say(`'${draft.name || "이름 없음"}' 파일을 불러왔어요. 저장해야 게임에 나와요.`);
});
$("#bDel").addEventListener("click", () => {
  if (!savedId) return;
  const t = mine().find(x => x.id === savedId);
  if (!confirm(`'${t?.name || "이 테마"}' 테마를 지울까요? 되돌릴 수 없어요. 먼저 파일로 내려받아 두면 다시 불러올 수 있어요.`)) return;
  localStorage.setItem(LS, JSON.stringify(mine().filter(x => x.id !== savedId)));
  srcVal = "new"; load("new"); say("테마를 지웠어요.");
});
window.addEventListener("beforeunload", e => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });

/* ---------- 시작: ?edit=<id> 이면 그 내 테마를 엽니다 ---------- */
const want = new URLSearchParams(location.search).get("edit");
load(want && mine().some(t => t.id === want) ? "my:" + want : "new");
}
