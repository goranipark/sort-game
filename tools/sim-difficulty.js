/* 난이도 시뮬레이터: game.js와 같은 규칙으로 판을 돌려 단계별로 지는 비율을 봅니다.
   사용법: node tools/sim-difficulty.js [판 수=200]
   봇 두 종류
   - 아무거나: 0.5초마다 아무 선반이나 누름 (생각하지 않는 아이)
   - 주문 보기: 앉은 손님이 원하는 것이 맨 위에 있으면 그 선반을, 없으면 레일에 여유가 있을 때만 아무거나 */
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");

// game.js의 DIFFS를 그대로 읽어 옵니다
const gameSrc = fs.readFileSync(path.join(ROOT, "game.js"), "utf8");
const DIFFS = vm.runInNewContext("(" + gameSrc.match(/const DIFFS = (\{[\s\S]*?\n\});/)[1] + ")");
const DANGER = 5, TAP = 0.5, DT = 1 / 30;

const themes = [];
const ctx = { GameThemes: { register: t => themes.push(t) } };
for (const f of ["food.js", "science-animals.js", "science-matter.js"]) vm.runInNewContext(fs.readFileSync(path.join(ROOT, "themes", f), "utf8"), ctx);

function geometry(K) {
  const W = 480, H = 480, mx = 22, my = Math.min(140, H * 0.24);
  const b = Math.max(34, Math.min(50, Math.min(W, H) * 0.12));
  const w = W - 2 * mx, h = Math.max(120, H - 2 * my), R = Math.min(w, h) * 0.26;
  const pw = w - b, ph = h - b, pr = Math.max(4, R - b / 2);
  const a = pw - 2 * pr, v = ph - 2 * pr, c = pr * Math.PI / 2, L = 2 * a + 2 * v + 4 * c;
  return { L, sp: L / K, entry: a + c + v + c + a / 2, q: [L - c / 2, a + c / 2, a + c + v + c / 2, a + c + v + c + a + c / 2] };
}
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

function play(t, d, bot) {
  const need = t.need || 6, nc = t.columns || 5;
  const cats = shuffle(t.categories.slice()).slice(0, Math.min(t.categories.length, d.cats));
  const items = [];
  for (let k = 0; k < d.orders; k++) { const c = cats[k % cats.length]; for (let n = 0; n < need; n++) items.push({ c: c.id }); }
  shuffle(items);
  const cols = Array.from({ length: nc }, () => []); items.forEach((it, k) => cols[k % nc].push(it));
  const depth = new Map(); cols.forEach(col => col.forEach((it, k) => depth.set(it, k)));
  const orders = [];
  cats.forEach(c => { const mine = items.filter(it => it.c === c.id).sort((x, y) => depth.get(x) - depth.get(y));
    for (let k = 0; k < mine.length; k += need) orders.push({ c: c.id, key: depth.get(mine[k + need - 1]) + Math.random() * 3 }); });
  orders.sort((x, y) => x.key - y.key);
  const queue = orders.map(o => o.c);
  const g = geometry(d.rail), slots = Array(d.rail).fill(null);
  const mk = c => ({ c, got: 0, done: false, wait: 0 });
  const seats = [0, 1, 2, 3].map(k => (cats.length >= 4 || k % 2 === 0) && queue.length ? mk(queue.shift()) : null);
  let offset = 0, delivered = 0, danger = 0, clock = 0, nextTap = 0;
  const pos = i => ((offset + i / slots.length) % 1) * g.L;
  const cd = (p, q) => { const x = Math.abs(p - q) % g.L; return Math.min(x, g.L - x); };
  const tap = k => {
    if (!cols[k].length) return;
    let best = -1, bd = Infinity; slots.forEach((it, i) => { if (!it) { const x = cd(pos(i), g.entry); if (x < bd) { bd = x; best = i; } } });
    if (best < 0) return; slots[best] = cols[k].shift();
  };
  for (; clock < 900; clock += DT) {
    if (clock >= nextTap) {
      nextTap = clock + TAP;
      const live = cols.map((col, k) => k).filter(k => cols[k].length);
      const want = seats.filter(s => s && !s.done).map(s => s.c);
      const free = slots.filter(x => !x).length;
      if (bot === "random") { if (live.length) tap(live[Math.random() * live.length | 0]); }
      else {
        // 원하는 게 맨 위에 있으면 바로, 없으면 원하는 게 가장 얕게 묻힌 선반을 판다 (레일 여유가 있을 때만)
        const k = live.find(k => want.includes(cols[k][0].c));
        if (k !== undefined) tap(k);
        else if (free > 3 && live.length) {
          const depthOf = k => { const i = cols[k].findIndex(it => want.includes(it.c)); return i < 0 ? 99 : i; };
          tap(live.slice().sort((x, y) => depthOf(x) - depthOf(y))[0]);
        }
      }
    }
    offset = (offset + d.speed * DT) % 1;
    slots.forEach((it, i) => { if (!it) return; for (let k = 0; k < 4; k++) { const s = seats[k];
      if (s && !s.done && s.c === it.c && cd(pos(i), g.q[k]) < g.sp * 0.5) { slots[i] = null; s.got++; delivered++; if (s.got >= need) { s.done = true; s.wait = 0.9; } break; } } });
    seats.forEach((s, k) => { if (s && s.done && (s.wait -= DT) <= 0) seats[k] = queue.length ? mk(queue.shift()) : null; });
    if (delivered >= items.length) return { win: true, time: clock };
    danger = slots.every(Boolean) ? danger + DT : 0;
    if (danger >= DANGER) return { win: false, time: clock };
  }
  return { win: false, time: clock, stuck: true };
}

const N = +process.argv[2] || 200;
const pct = x => String(Math.round(x * 100)).padStart(3) + "%";
console.log(`판 수 ${N} · 표: 이긴 비율 (평균 시간)`);
for (const t of themes) {
  console.log(`\n${t.name} (분류 ${t.categories.length}개)`);
  console.log("단계      아무거나        주문 보기");
  for (const [id, d] of Object.entries(DIFFS)) {
    const row = ["random", "smart"].map(bot => { let w = 0, tm = 0; for (let n = 0; n < N; n++) { const r = play(t, d, bot); if (r.win) { w++; tm += r.time; } } return `${pct(w / N)} (${w ? Math.round(tm / w) + "초" : "-"})`; });
    console.log(`${d.label.padEnd(6)}  ${row[0].padEnd(14)}  ${row[1]}`);
  }
}
