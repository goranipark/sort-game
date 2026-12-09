/* 레일 주문 퍼즐 엔진. 테마 내용은 모두 themes/*.js 또는 불러온 JSON에서 옵니다. */
{
const T = window.GameThemes;
const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
/* 아이콘: 이모지 같은 글자, 또는 그림 파일 경로(assets/…png|jpg|gif|webp|svg), 또는 data:image URI */
const IMG = /^(data:image\/(png|jpeg|gif|webp|svg\+xml)[;,]|[\w\-./가-힣]+\.(png|jpe?g|gif|webp|svg)(\?.*)?$)/i;
const art = v => { v = String(v ?? ""); return IMG.test(v) && !v.includes("..") ? `<img class="art" src="${esc(v)}" alt="" draggable="false">` : esc(v); };
/* 다섯 단계. 수치는 tools/sim-difficulty.js 로 확인합니다 (아무거나 누르는 봇 / 주문을 보는 봇의 이긴 비율) */
const DIFFS = {
  practice:  { label: "연습",   orders: 6,  cats: 3, rail: 16, speed: 0.07 },
  easy:      { label: "쉬움",   orders: 8,  cats: 4, rail: 10, speed: 0.09 },
  normal:    { label: "보통",   orders: 12, cats: 5, rail: 7,  speed: 0.11 },
  hard:      { label: "어려움", orders: 16, cats: 5, rail: 6,  speed: 0.13 },
  challenge: { label: "도전",   orders: 20, cats: 6, rail: 5,  speed: 0.15 }
};
const SEATS = ["t l", "t r", "b r", "b l"];
const DANGER = 5;
const LS = "railPuzzle.customThemes";
let S = null, theme = null, geo = null, uid = 1, last = 0;
/* 마지막으로 고른 테마와 단계는 이 브라우저에만 기억합니다 (개인 정보는 저장하지 않음) */
const LS_PICK = "railPuzzle.pick";
let pick = (() => { try { const p = JSON.parse(localStorage.getItem(LS_PICK)); if (p && DIFFS[p.diff]) return { themeId: p.themeId || null, diff: p.diff }; } catch (e) {} return { themeId: null, diff: "easy" }; })();
/* 난이도 열기: 연습과 쉬움은 처음부터, 그다음은 바로 앞 난이도를 한 번 이기면 열립니다 (모든 테마 공통, 이 브라우저에만 저장) */
const LS_OPEN = "railPuzzle.open", ORDER = Object.keys(DIFFS);
let opened = (() => { try { const n = parseInt(localStorage.getItem(LS_OPEN), 10); return n >= 1 ? Math.min(n, ORDER.length - 1) : 1; } catch (e) { return 1; } })();
const isOpen = k => ORDER.indexOf(k) <= opened;
if (!isOpen(pick.diff)) pick.diff = "easy";
const savePick = () => { try { localStorage.setItem(LS_PICK, JSON.stringify(pick)); } catch (e) {} };
const toks = new Map();

/* ---------- 소리: 파일 없이 WebAudio로 짧게 만듭니다. 교실을 생각해 기본은 꺼짐 ---------- */
const LS_SND = "railPuzzle.sound";
let sndOn = (() => { try { return localStorage.getItem(LS_SND) === "on"; } catch (e) { return false; } })();
let ac = null;
function beep(notes, type = "triangle", vol = 0.12) {
  if (!sndOn) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === "suspended") ac.resume();
    const t0 = ac.currentTime + 0.01;
    notes.forEach(([f, at, len]) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t0 + at);
      g.gain.setValueAtTime(0.0001, t0 + at);
      g.gain.exponentialRampToValueAtTime(vol, t0 + at + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len);
      o.connect(g).connect(ac.destination); o.start(t0 + at); o.stop(t0 + at + len + 0.02);
    });
  } catch (e) {}
}
const SND = {
  tap:  () => beep([[520, 0, 0.06]], "sine", 0.06),
  give: () => beep([[660, 0, 0.08], [880, 0.06, 0.1]]),
  done: () => beep([[523, 0, 0.1], [659, 0.08, 0.1], [784, 0.16, 0.18]]),
  full: () => beep([[196, 0, 0.16], [185, 0.12, 0.2]], "square", 0.04),
  win:  () => beep([[523, 0, 0.12], [659, 0.12, 0.12], [784, 0.24, 0.12], [1047, 0.36, 0.32]]),
  lose: () => beep([[440, 0, 0.18], [370, 0.18, 0.18], [294, 0.36, 0.36]], "triangle", 0.1)
};
function renderSnd() { const b = $("#bSnd"); b.setAttribute("aria-pressed", sndOn); b.setAttribute("aria-label", sndOn ? "소리 끄기" : "소리 켜기"); }

/* ---------- 테마 검사와 저장 ---------- */
function normTheme(t) {
  if (!t || typeof t !== "object") throw new Error("JSON 객체가 아니에요.");
  if (!t.name) throw new Error("name이 필요해요.");
  if (!Array.isArray(t.categories) || t.categories.length < 2) throw new Error("categories가 2개 이상 필요해요.");
  t.categories.forEach((c, i) => {
    if (!c.name) throw new Error(`categories[${i}]에 name이 없어요.`);
    c.id = String(c.id || "c" + i);
    if (!Array.isArray(c.items) || !c.items.length) throw new Error(`'${c.name}'에 items가 없어요.`);
    c.items.forEach((it, j) => { if (!it.icon) throw new Error(`'${c.name}'의 items[${j}]에 icon이 없어요.`); it.name = it.name || c.name; });
  });
  t.id = String(t.id || "custom-" + t.name);
  t.need = Math.max(2, Math.min(12, +t.need || 6));
  t.columns = Math.max(3, Math.min(6, +t.columns || 5));
  t.host = Object.assign({ icon: "🙂", start: "선반을 눌러 레일에 올려 주세요.", win: "모두 배달했어요!", lose: "레일이 꽉 찼어요." }, t.host);
  t.palette = Object.assign({}, T.list[0]?.palette, t.palette);
  t.customers = Array.isArray(t.customers) && t.customers.length ? t.customers : ["🙂", "😀", "🤓", "😎"];
  return t;
}
function loadCustom() { try { (JSON.parse(localStorage.getItem(LS)) || []).forEach(t => T.register(Object.assign(normTheme(t), { custom: true }))); } catch (e) {} }
function saveCustom() { try { localStorage.setItem(LS, JSON.stringify(T.list.filter(t => t.custom))); } catch (e) {} }

function applyTheme(t) {
  theme = t;
  const p = t.palette, r = document.documentElement.style;
  for (const k of ["stage", "counter", "belt", "edge", "plate", "ink", "accent", "panel"]) if (p[k]) r.setProperty("--" + k, p[k]);
  $("#title").textContent = t.name;
  $("#host").innerHTML = art(t.host.icon);
}
const cat = id => theme.categories.find(c => c.id === id);
const itemOf = it => cat(it.c).items[it.i] || cat(it.c).items[0];
const tokColor = it => itemOf(it).color || (theme.colorTokensByCategory ? cat(it.c).color : "") || "var(--plate)";
const tokHTML = (it, cls = "") => `<div class="tok ${cls}" style="--c:${esc(tokColor(it))}">${art(itemOf(it).icon)}</div>`;

/* ---------- 새 게임 ---------- */
/* 학급 순위에 참여 중이면 같은 반, 같은 날, 같은 테마·난이도는 모두 같은 판이 나옵니다 (씨앗 난수) */
let rnd = Math.random;
const seeded = str => { let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
  let a = h >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
function newGame(themeId, diff) {
  const t = T.get(themeId); applyTheme(t);
  const seed = window.Rank && window.Rank.seedFor(t.id, diff); rnd = seed ? seeded(seed) : Math.random;
  const d = DIFFS[diff], need = t.need, nc = t.columns;
  const cats = shuffle(t.categories.slice()).slice(0, Math.min(t.categories.length, d.cats));
  const items = [];
  for (let k = 0; k < d.orders; k++) {
    const c = cats[k % cats.length];
    for (let n = 0; n < need; n++) items.push({ c: c.id, i: rnd() * c.items.length | 0, u: uid++ });
  }
  shuffle(items);
  const cols = Array.from({ length: nc }, () => []);
  items.forEach((it, k) => cols[k % nc].push(it));
  const depth = new Map(); cols.forEach(col => col.forEach((it, k) => depth.set(it.u, k)));
  // 주문 순서: 해당 재료가 선반 위쪽에 있는 주문부터 (조금 섞어서)
  const orders = [];
  cats.forEach(c => {
    const mine = items.filter(it => it.c === c.id).sort((a, b) => depth.get(a.u) - depth.get(b.u));
    for (let k = 0; k < mine.length; k += need) orders.push({ c: c.id, key: depth.get(mine[k + need - 1].u) + rnd() * 3 });
  });
  orders.sort((a, b) => a.key - b.key);
  const queue = orders.map(o => o.c);
  S = {
    themeId: t.id, diff, cols, slots: Array(d.rail).fill(null),
    seats: SEATS.map((_, k) => (cats.length >= 4 || k % 2 === 0) && queue.length ? mkSeat(queue.shift(), k) : null),
    danger: 0, seed: seed || null,
    run: 0, time: 0, first: 0, combo: 0, maxCombo: 0,  // run: 레일이 돈 거리(바퀴), first: 한 바퀴 안에 배달된 접시
    queue, offset: 0, delivered: 0, total: items.length, status: "play", endIn: 0, av: 4,
    say: t.host.start
  };
  toks.forEach(el => el.remove()); toks.clear();
  layout(); renderAll();
}
function mkSeat(c, k) { return { c, got: 0, need: theme.need, av: k % theme.customers.length, done: false, wait: 0 }; }

/* ---------- 레일 모양 ---------- */
function layout() {
  const st = $("#stage"), W = st.clientWidth, H = st.clientHeight;
  const mx = 22, my = Math.min(140, H * 0.24);
  const b = Math.max(34, Math.min(50, Math.min(W, H) * 0.12));
  const x0 = mx, y0 = my, w = W - 2 * mx, h = Math.max(120, H - 2 * my);
  const R = Math.min(w, h) * 0.26;
  const belt = $("#belt");
  Object.assign(belt.style, { left: x0 + "px", top: y0 + "px", width: w + "px", height: h + "px", borderWidth: b + "px", borderRadius: R + "px" });
  belt.style.setProperty("--b", b + "px"); belt.style.setProperty("--R", R + "px");
  Object.assign($("#inner").style, { left: x0 + b + "px", top: y0 + b + "px", width: w - 2 * b + "px", height: h - 2 * b + "px" });
  const px = x0 + b / 2, py = y0 + b / 2, pw = w - b, ph = h - b, pr = Math.max(4, R - b / 2);
  const a = pw - 2 * pr, v = ph - 2 * pr, c = pr * Math.PI / 2, L = 2 * a + 2 * v + 4 * c;
  geo = { px, py, pw, ph, pr, a, v, c, L, b, entry: a + c + v + c + a / 2, W, H, x0, y0, w, h, R };
  // 손님 자리: 레일 모서리 바깥
  const ro = R * (1 - Math.SQRT1_2);
  const pts = [[x0 + ro, y0 + ro], [x0 + w - ro, y0 + ro], [x0 + w - ro, y0 + h - ro], [x0 + ro, y0 + h - ro]];
  geo.q = [L - c / 2, a + c / 2, a + c + v + c / 2, a + c + v + c + a + c / 2];
  geo.seatXY = pts.map(([x, y], k) => [x + (k === 0 || k === 3 ? -6 : 6), y + (k < 2 ? -6 : 6)]);
  const K = S ? S.slots.length : 14;
  geo.sp = L / K;
  geo.t = Math.max(26, Math.min(b - 6, geo.sp * 0.86));
  renderSeats();
}
function at(s) {
  const { px, py, pw, ph, pr, a, v, c, L } = geo; s = ((s % L) + L) % L;
  const arc = (cx, cy, a0, d) => { const an = a0 + d / pr; return [cx + pr * Math.cos(an), cy + pr * Math.sin(an)]; };
  if (s < a) return [px + pr + s, py]; s -= a;
  if (s < c) return arc(px + pw - pr, py + pr, -Math.PI / 2, s); s -= c;
  if (s < v) return [px + pw, py + pr + s]; s -= v;
  if (s < c) return arc(px + pw - pr, py + ph - pr, 0, s); s -= c;
  if (s < a) return [px + pw - pr - s, py + ph]; s -= a;
  if (s < c) return arc(px + pr, py + ph - pr, Math.PI / 2, s); s -= c;
  if (s < v) return [px, py + ph - pr - s]; s -= v;
  return arc(px + pr, py + pr, Math.PI, s);
}
const slotPos = (i, ahead = 0) => ((S.offset + ahead + i / S.slots.length) % 1) * geo.L;
/* 손으로 그린 듯한 작은 그림 (이모지 대신) */
const SVG_CHECK = `<svg viewBox="0 0 24 24"><path d="M4.5 12.8c1.8 1.6 3.3 3.3 4.6 5.2 2.6-4.6 6-8.6 10.4-11.6"/></svg>`;
const SVG_LOCK = `<svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V7.8a3.5 3.5 0 0 1 7 0v2.7"/></svg>`;
const SVG_STOOL = `<svg viewBox="0 0 32 32"><path d="M7 11.5c5.6-1.4 12.2-1.3 18 .1M7.4 11.6c-.3 1.6 0 2.6 1 3.1 4.6 1.2 10.2 1.2 14.6.1 1-.5 1.3-1.6 1-3.2M10 15l-2 12M22 15l2 12M16 15.6v11.6M9 21.6c4.6.7 9.4.7 14 0"/></svg>`;
/* 줄바꿈 다듬기: 의존 명사(수, 것, 때, 거, 뿐, 줄)와 보조 표현(않는, 못하는, 따라, 위해, 대해)은 앞말과,
   한 글자 낱말(언, 된, 컵…)은 뒷말과 같은 줄에 */
const glue = s => String(s)
  .replace(/ (?=(않|못하|따라|위해|대해))/g, " ")
  .replace(/ (?=(수|것|때|거|뿐|줄)(?=[ .,!?이가을를은는도예]|$))/g, " ")
  .replace(/(^|\s)([가-힣]) (?=[가-힣])/g,"$1$2 ");
const cdist = (p, q) => { const d = Math.abs(p - q) % geo.L; return Math.min(d, geo.L - d); };

/* ---------- 그리기 ---------- */
function renderSeats() {
  const st = $("#stage");
  st.querySelectorAll(".seat").forEach(e => e.remove());
  if (!S || !geo) return;
  SEATS.forEach((cls, k) => {
    const el = document.createElement("div");
    el.className = "seat " + cls; el.id = "seat" + k;
    const [x, y] = geo.seatXY[k];
    el.style.left = x - 30 + "px"; el.style.top = y - 30 + "px";
    st.appendChild(el); renderSeat(k);
  });
}
function renderSeat(k) {
  const el = $("#seat" + k); if (!el) return;
  const s = S.seats[k];
  el.classList.toggle("empty", !s); el.classList.toggle("done", !!s?.done);
  if (!s) { el.innerHTML = `<div class="av">${SVG_STOOL}</div>`; return; }
  const c = cat(s.c), icon = c.icon || c.items[0].icon;
  el.innerHTML = `<div class="av">${art(theme.customers[s.av])}</div>
    <div class="bub" style="--cc:${esc(c.color || "var(--accent)")}"><span class="ic">${s.done ? SVG_CHECK : art(icon)}</span><span class="nm">${esc(c.name)}</span>
    <span class="ct"><span class="bar"><i style="width:${s.got / s.need * 100}%"></i></span>${s.got}/${s.need}</span></div>`;
}
function renderCols() {
  const box = $("#cols"); box.style.setProperty("--n", S.cols.length);
  box.innerHTML = S.cols.map((col, k) => `<button class="col" data-k="${k}" aria-label="${k + 1}번 선반${col.length ? ", 맨 위 " + esc(itemOf(col[0]).name) : ", 비었음"}">${
    col.slice(0, 8).map(it => `<div class="it">${tokHTML(it)}${theme.colorTokensByCategory ? "" : `<span class="lb">${esc(itemOf(it).name)}</span>`}</div>`).join("")}</button>`).join("");
}
function renderHud() {
  $("#pBar").style.width = (S.delivered / S.total * 100) + "%";
  $("#pTxt").textContent = `배달 ${S.delivered}/${S.total}`;
  const n = S.slots.filter(Boolean).length, cap = $("#cap");
  const full = n >= S.slots.length;
  cap.textContent = full ? `레일이 꽉 찼어요 · ${Math.max(1, Math.ceil(DANGER - S.danger))}초` : `레일 ${n}/${S.slots.length}`;
  cap.classList.toggle("full", n >= S.slots.length - 2);
  $("#belt").classList.toggle("warn", full);
  $("#say").innerHTML = glue(S.say).split("\n").map(l => `<span>${esc(l)}</span>`).join("");
}
function renderAll() { renderCols(); renderSeats(); renderHud(); drawRail(); }
function drawRail() {
  if (!S || !geo) return;
  const rail = $("#rail"), live = new Set();
  S.slots.forEach((it, i) => {
    if (!it) return; live.add(it.u);
    let el = toks.get(it.u);
    if (!el) { rail.insertAdjacentHTML("beforeend", tokHTML(it, it.fresh ? "new" : "")); el = rail.lastElementChild; toks.set(it.u, el); delete it.fresh; }
    const [x, y] = at(slotPos(i));
    el.style.setProperty("--t", geo.t + "px");
    el.style.transform = `translate(${x - geo.t / 2}px,${y - geo.t / 2}px)`;
  });
  toks.forEach((el, u) => { if (!live.has(u)) { el.remove(); toks.delete(u); } });
}
function fly(it, from, to, size, ms = 360) {
  const el = document.createElement("div"); el.innerHTML = tokHTML(it); const tk = el.firstChild;
  tk.style.setProperty("--t", size + "px"); $("#fx").appendChild(tk);
  const kf = [{ transform: `translate(${from[0] - size / 2}px,${from[1] - size / 2}px)` }, { transform: `translate(${to[0] - size / 2}px,${to[1] - size / 2}px) scale(.8)` }];
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) ms = 1;
  tk.animate(kf, { duration: ms, easing: "cubic-bezier(.3,.7,.4,1)", fill: "forwards" }).onfinish = () => tk.remove();
}
const center = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
const stageXY = ([x, y]) => { const r = $("#stage").getBoundingClientRect(); return [r.left + x, r.top + y]; };

/* ---------- 조작 ---------- */
function tapCol(k) {
  if (!S || S.status !== "play") return;
  const col = S.cols[k], btn = document.querySelector(`.col[data-k="${k}"]`);
  const bump = el => { el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake"); };
  if (!col.length) return bump(btn);
  let best = -1, bd = Infinity;
  S.slots.forEach((it, i) => { if (!it) { const d = cdist(slotPos(i), geo.entry); if (d < bd) { bd = d; best = i; } } });
  if (best < 0) { S.say = "레일이 가득 찼어요. 손님이 가져갈 때까지 기다려요."; renderHud(); SND.full(); return bump($("#belt")); }
  const it = col.shift(); it.fresh = true;
  const from = center(btn.querySelector(".tok"));
  it.t0 = S.run || 0; it.lap = false;
  S.slots[best] = it; SND.tap();
  fly(it, from, stageXY(at(slotPos(best, DIFFS[S.diff].speed * 0.36))), geo.t);
  renderCols(); renderHud();
}
function deliver(i, k) {
  const it = S.slots[i], s = S.seats[k];
  const from = stageXY(at(slotPos(i)));
  S.slots[i] = null; s.got++; S.delivered++;
  if (!it.lap) { S.first = (S.first || 0) + 1; S.combo = (S.combo || 0) + 1; S.maxCombo = Math.max(S.maxCombo || 0, S.combo); }
  fly(it, from, center($(`#seat${k} .av`)), geo.t, 260);
  const info = itemOf(it);
  if (!theme.colorTokensByCategory) S.say = info.fact ? `${info.name} → ${cat(it.c).name}\n${info.fact}` : `${info.name} → ${cat(it.c).name}`;
  if (s.got >= s.need) { s.done = true; s.wait = 0.9; if (theme.colorTokensByCategory) S.say = "주문 완료"; SND.done(); } else SND.give();
  const el = $("#seat" + k); el.classList.remove("got"); void el.offsetWidth; el.classList.add("got");
  renderSeat(k); renderHud();
}
function step(dt) {
  const d = DIFFS[S.diff];
  S.offset = (S.offset + d.speed * dt) % 1;
  S.run = (S.run || 0) + d.speed * dt; S.time = (S.time || 0) + dt;
  // 한 바퀴를 다 돌도록 아무도 안 가져간 접시: 콤보가 끊깁니다
  S.slots.forEach(it => { if (it && !it.lap && S.run - (it.t0 || 0) >= 1) { it.lap = true; S.combo = 0; } });
  S.slots.forEach((it, i) => {
    if (!it) return;
    const p = slotPos(i);
    for (let k = 0; k < 4; k++) {
      const s = S.seats[k];
      if (s && !s.done && s.c === it.c && cdist(p, geo.q[k]) < geo.sp * 0.5) { deliver(i, k); break; }
    }
  });
  S.seats.forEach((s, k) => {
    if (s && s.done && (s.wait -= dt) <= 0) {
      S.seats[k] = S.queue.length ? mkSeat(S.queue.shift(), S.av++ % theme.customers.length) : null;
      renderSeat(k);
    }
  });
  if (S.delivered >= S.total) { if ((S.endIn += dt) > 0.8) finish(true); return; }
  // 레일이 가득 찬 채로 DANGER초가 지나면 실패
  const full = S.slots.every(Boolean), before = Math.ceil(DANGER - S.danger);
  if (full && !S.danger) SND.full();
  S.danger = full ? S.danger + dt : 0;
  if (S.danger >= DANGER) return finish(false);
  if (Math.ceil(DANGER - S.danger) !== before) renderHud();
}
function finish(win) {
  S.status = win ? "win" : "lose"; (win ? SND.win : SND.lose)();
  S.say = win ? theme.host.win : theme.host.lose; renderHud();
  $("#eIc").innerHTML = art(theme.host.icon); $("#eIc").classList.toggle("win", win);
  $("#eT").textContent = win ? theme.host.win : theme.host.lose;
  $("#eP").textContent = glue(win ? `${DIFFS[S.diff].label} 난이도에서 ${S.total}개를 모두 배달했어요.` : `${S.total}개 중 ${S.delivered}개를 배달했어요. 아무도 원하지 않는 것을 먼저 올리면 레일이 막혀요. 손님 주문을 보고 순서를 골라 보세요.`);
  // 기록: 바로 배달 비율(한 바퀴 안에 손님이 가져간 접시, 주 점수), 걸린 시간, 최고 연속. 별은 이겼을 때만
  const rate = Math.round((S.first || 0) / S.total * 100), sec = Math.round(S.time || 0);
  const stars = win ? 1 + (rate >= 80) + (rate >= 95) : 0;
  const mmss = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
  $("#eS").innerHTML = (win ? `<div class="stars" aria-label="별 ${stars}개">${"★".repeat(stars)}<i>${"★".repeat(3 - stars)}</i></div>` : "")
    + `<dl><div><dt>바로 배달</dt><dd>${rate}%</dd></div><div><dt>걸린 시간</dt><dd>${mmss(sec)}</dd></div><div><dt>최고 연속</dt><dd>${S.maxCombo || 0}</dd></div></dl>`;
  if (win) {
    const nx = ORDER.indexOf(S.diff) + 1;
    if (nx > opened && nx < ORDER.length) {
      opened = nx; try { localStorage.setItem(LS_OPEN, String(opened)); } catch (e) {}
      $("#eP").textContent += glue(` 이제 ${DIFFS[ORDER[nx]].label} 난이도가 열렸어요!`);
    }
  }
  $("#eR").textContent = "";
  const res = { win, rate, time: Math.round((S.time || 0) * 10), combo: S.maxCombo || 0, stars, total: S.total, themeId: S.themeId, diff: S.diff, seed: S.seed };
  if (window.Rank) window.Rank.onFinish(res);
  $("#end").hidden = false;
}
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
  if (S && S.status === "play" && $("#menu").hidden) step(dt);
  drawRail();
  requestAnimationFrame(frame);
}

/* ---------- 메뉴 ---------- */
function renderMenu() {
  if (!pick.themeId) pick.themeId = S?.themeId || T.list[0].id;
  $("#thList").innerHTML = T.list.map(t => `<button class="th" data-id="${esc(t.id)}" aria-pressed="${t.id === pick.themeId}"><span class="e">${art(t.icon || t.categories[0].items[0].icon)}</span><span>${esc(t.name)}${t.custom ? " (내 테마)" : ""}<small>${esc(t.description || t.categories.map(c => c.name).join(", "))}</small></span></button>`).join("");
  // 내 테마를 고르면 그 테마 고치기, 아니면 새 테마 만들기
  const sel = T.get(pick.themeId), b = $("#bEdit");
  b.textContent = sel.custom ? "이 테마 고치기" : "테마 만들기";
  b.href = sel.custom ? "editor.html?edit=" + encodeURIComponent(sel.id) : "editor.html";
  if (window.Rank) window.Rank.renderRow();
  $("#dfList").innerHTML = Object.entries(DIFFS).map(([k, d]) => isOpen(k)
    ? `<button data-d="${k}" aria-pressed="${k === pick.diff}">${d.label}</button>`
    : `<button data-d="${k}" class="lock" aria-disabled="true" aria-label="${d.label} (잠김)"><span class="lk" aria-hidden="true">${SVG_LOCK}</span>${d.label}</button>`).join("");
}
/* 학급 순위에서 쓰는 테마 이름표: 테마 id + 판에 영향을 주는 내용의 지문.
   방식, 분류, 그림과 그 순서가 같아야 같은 판이 나오므로, 이것이 바뀌면 순위도 새로 시작합니다.
   이름, 설명, 한 줄 설명, 손님 그림은 판과 상관없어 지문에 넣지 않습니다. */
const hash36 = s => { let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ h1 >>> 16, 2246822507) ^ Math.imul(h2 ^ h2 >>> 13, 3266489909);
  h2 = Math.imul(h2 ^ h2 >>> 16, 2246822507) ^ Math.imul(h1 ^ h1 >>> 13, 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36).padStart(7, "0").slice(-7); };
function rankKey(id) {
  const t = T.get(id);
  // 난이도 설정(칸 수, 속도 등)이 바뀌면 순위표도 새로 시작합니다
  const fp = JSON.stringify([Object.values(DIFFS).map(d => [d.orders, d.cats, d.rail, d.speed]), t.need, t.columns, !!t.colorTokensByCategory,
    t.categories.map(c => [c.id, c.color || "", c.items.map(i => [i.icon, i.color || ""])])]);
  // 서버가 받지 않는 글자는 바꿔 씁니다 (예전 'custom-이름 있는' 테마)
  return (String(t.id).replace(/[^A-Za-z0-9가-힣_-]/g, "_").slice(0, 40) || "theme") + "_" + hash36(fp);
}
/* rank.js(학급 순위)가 쓰는 창구 */
window.RailGame = {
  rankKey,
  ctx: () => S && S.status !== "play" || !$("#menu").hidden ? { themeId: T.get(pick.themeId).id, diff: pick.diff } : { themeId: S.themeId, diff: S.diff },
  themeName: id => T.get(id).name, diffLabel: d => (DIFFS[d] || {}).label || d,
  refresh: () => renderMenu()
};
function openMenu() { renderMenu(); $("#end").hidden = true; $("#menu").hidden = false; }
$("#thList").addEventListener("click", e => { const b = e.target.closest(".th"); if (b) { pick.themeId = b.dataset.id; applyTheme(T.get(pick.themeId)); renderMenu(); } });
$("#dfList").addEventListener("click", e => {
  const b = e.target.closest("button"), m = $("#dfMsg"); if (!b) return;
  if (!isOpen(b.dataset.d)) { const k = ORDER.indexOf(b.dataset.d); m.textContent = glue(`${DIFFS[ORDER[k - 1]].label} 난이도를 한 번 이기면 ${DIFFS[b.dataset.d].label}이 열려요.`); m.hidden = false; return; }
  m.hidden = true; pick.diff = b.dataset.d; renderMenu();
});
$("#bStart").addEventListener("click", () => { $("#menu").hidden = true; savePick(); newGame(pick.themeId, pick.diff); });
$("#bMenu").addEventListener("click", openMenu);
$("#bSnd").addEventListener("click", () => { sndOn = !sndOn; try { localStorage.setItem(LS_SND, sndOn ? "on" : "off"); } catch (e) {} renderSnd(); if (sndOn) SND.give(); });
renderSnd();
$("#bRe").addEventListener("click", () => { $("#end").hidden = true; newGame(S.themeId, S.diff); });
$("#bAgain").addEventListener("click", () => { $("#end").hidden = true; newGame(S.themeId, S.diff); });
$("#bTheme").addEventListener("click", openMenu);
$("#cols").addEventListener("click", e => { const b = e.target.closest(".col"); if (b) tapCol(+b.dataset.k); });
const ro = new ResizeObserver(() => { if (S) { layout(); drawRail(); } });
ro.observe($("#stage"));

/* ---------- 시작 ---------- */
T.list.forEach(normTheme);
loadCustom();
/* 편집기의 '저장하고 해 보기'는 index.html?theme=<id> 로 옵니다 */
{
  const q = new URLSearchParams(location.search).get("theme");
  if (q && T.list.some(t => t.id === q)) { pick.themeId = q; savePick(); }
  if (q) history.replaceState(null, "", location.pathname);
}
function start(saved) {
  const snap = saved && saved.S;
  if (snap && snap.status === "play" && T.list.some(t => t.id === snap.themeId)) {
    S = snap; S.danger = S.danger || 0; applyTheme(T.get(S.themeId)); uid = Math.max(uid, ...S.slots.concat(...S.cols).filter(Boolean).map(i => i.u + 1), 1);
    layout(); renderAll();
  } else {
    newGame(T.get(pick.themeId).id, pick.diff); openMenu();
  }
  requestAnimationFrame(frame);
}
window.claude?.hot?.snapshot?.(() => ({ S }));
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
