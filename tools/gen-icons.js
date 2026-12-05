/* 게임 그림 생성기 (Gemini API). 모든 테마가 같은 화풍이 되도록 분식 떡볶이(물건)와 요리사(인물)를 참고 이미지로 씁니다.
   사용법:  node tools/gen-icons.js <세트> [id ... | all | missing]   기본은 missing(아직 없는 것만)
            node tools/gen-icons.js <세트> --cut [id ...]            생성 없이 raw에서 배경만 다시 지우기
            node tools/gen-icons.js <세트> --sheet                   한눈에 보는 시트 → tools/raw/<세트>-sheet.png
   세트: tools/art/<세트>.js (bunsik, lab, matter)
   키는 ../.env 의 GEMINI_API_KEY 에서 읽고, 화면에 출력하지 않습니다. */
const fs = require("fs"), path = require("path"), sharp = require("sharp");

const ROOT = path.resolve(__dirname, "..");
const MODEL = process.env.GEMINI_IMAGE_MODEL || "gemini-3-pro-image";
const KEYS = { magenta: { css: "#FF00FF", name: "magenta", rgb: [255, 0, 255] }, green: { css: "#00FF00", name: "chroma-key green", rgb: [0, 255, 0] } };
const REF = { object: path.join(__dirname, "raw", "bunsik", "tteokbokki.png"), person: path.join(__dirname, "raw", "bunsik", "chef.png") };
const CONCURRENCY = 3;
const EXT = ".webp";

const FRAMING = {
  object: "Composition: a single icon of the subject, centered, filling about 80% of a square frame, nothing cropped.",
  character: "Composition: head-and-shoulders portrait of the character facing the viewer with a friendly expression, centered, filling about 85% of a square frame, nothing cropped. No hands holding anything unless described.",
  host: "Composition: waist-up portrait of the character facing the viewer, centered, filling about 85% of a square frame, nothing cropped."
};
function prompt(set, a, key, withRef) {
  return [
    withRef ? "The attached image is the style reference. Draw a NEW image in exactly the same style: same line weight, texture, sticker border and framing. Do not copy its subject or its colors." : "",
    `Subject: ${a.subject}.`,
    `Style: hand-drawn children's picture-book illustration, like a die-cut sticker from a Korean neighborhood shop menu board.
Slightly wobbly, uneven dark-brown ink outlines (#3b2314) of varying thickness. Flat color fills with a visible dry-brush / colored-pencil texture and light grain, slight misregistration between color and line like risograph printing.
A thin clean white sticker border runs all the way around the outer silhouette.
Palette: ${set.palette}. Imperfect, charming shapes. Bold and simple so it stays readable at 40 pixels.
Avoid: 3D render, glossy plastic highlights, smooth gradients, glow, airbrush shading, perfect symmetry, photorealism, text, letters, numbers, drop shadow, cast shadow, extra objects.`,
    FRAMING[a.kind],
    `Background: perfectly flat solid ${key.name} ${key.css} filling the whole image edge to edge. No shadow, texture, gradient or other shapes on the background. Do not use ${key.name} anywhere in the subject.`
  ].filter(Boolean).join("\n\n");
}

function apiKey() {
  const t = fs.readFileSync(path.join(ROOT, ".env"), "utf8").replace(/^﻿/, "");
  const m = t.match(/^\s*GEMINI_API_KEY\s*=\s*(.+?)\s*$/m);
  if (!m) throw new Error(".env 에 GEMINI_API_KEY 가 없어요.");
  return m[1].replace(/^["']|["']$/g, "");
}

async function generate(set, id, rawFile) {
  const a = set.assets[id], key = KEYS[a.key || "magenta"];
  const ok = f => fs.existsSync(f) && path.resolve(f) !== path.resolve(rawFile);
  const useRef = [a.kind === "object" ? REF.object : REF.person, REF.object].find(ok) || null;
  const parts = [];
  if (useRef) parts.push({ inlineData: { mimeType: "image/png", data: fs.readFileSync(useRef).toString("base64") } });
  parts.push({ text: prompt(set, a, key, !!useRef) });
  const body = { contents: [{ role: "user", parts }], generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "1:1" } } };
  const k = apiKey();
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": k }, body: JSON.stringify(body)
    });
    const txt = await r.text();
    if ((r.status === 429 || r.status >= 500) && attempt < 4) { await new Promise(s => setTimeout(s, 4000 * attempt)); continue; }
    if (!r.ok) throw new Error(`HTTP ${r.status}: ${txt.split(k).join("***").slice(0, 300)}`);
    const img = (JSON.parse(txt).candidates?.[0]?.content?.parts || []).find(p => p.inlineData)?.inlineData;
    if (!img) { if (attempt < 3) continue; throw new Error("이미지가 오지 않았어요: " + txt.slice(0, 300)); }
    fs.mkdirSync(path.dirname(rawFile), { recursive: true });
    await sharp(Buffer.from(img.data, "base64")).png().toFile(rawFile);
    return useRef ? path.basename(useRef, ".png") : "없음";
  }
}

/* 가장자리에서 시작해 배경색과 비슷한 픽셀만 투명하게 (흰 스티커 테두리에서 멈춤) */
async function cut(set, id, rawFile) {
  const key = KEYS[set.assets[id].key || "magenta"].rgb;
  const { data, info } = await sharp(rawFile).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const dist = i => Math.hypot(data[i] - key[0], data[i + 1] - key[1], data[i + 2] - key[2]);
  const HARD = 110, SOFT = 190;
  const bg = new Uint8Array(W * H), stack = [];
  for (let x = 0; x < W; x++) stack.push(x, (H - 1) * W + x);
  for (let y = 0; y < H; y++) stack.push(y * W, y * W + W - 1);
  while (stack.length) {
    const p = stack.pop(); if (bg[p] || dist(p * 4) > SOFT) continue;
    bg[p] = 1;
    const x = p % W, y = (p / W) | 0;
    if (x > 0) stack.push(p - 1); if (x < W - 1) stack.push(p + 1);
    if (y > 0) stack.push(p - W); if (y < H - 1) stack.push(p + W);
  }
  // 그림 안쪽에 갇힌 배경(예: 현미경 다리 사이)도 순수 배경색에 아주 가까우면 지움
  for (let p = 0; p < W * H; p++) if (!bg[p] && dist(p * 4) < 125) bg[p] = 1;
  for (let p = 0; p < W * H; p++) {
    if (!bg[p]) continue;
    const i = p * 4, d = dist(i);
    if (d <= HARD) { data[i + 3] = 0; continue; }
    data[i + 3] = Math.round(255 * (d - HARD) / (SOFT - HARD));
    // 경계에 남은 배경색 번짐 빼기
    if (key[1] === 0) { const g = data[i + 1]; data[i] = Math.min(data[i], g + 40); data[i + 2] = Math.min(data[i + 2], g + 40); }
    else { const m = Math.max(data[i], data[i + 2]); data[i + 1] = Math.min(data[i + 1], m + 40); }
  }
  // 게임에서는 최대 약 96px로 보이므로 256px WebP면 충분합니다 (화면 밀도 2배 기준)
  const out = path.join(ROOT, set.dir, id + EXT);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const trimmed = await sharp(data, { raw: { width: W, height: H, channels: 4 } }).png().trim({ threshold: 1 }).toBuffer();
  await sharp(trimmed).resize(232, 232, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .extend({ top: 12, bottom: 12, left: 12, right: 12, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 86, alphaQuality: 100 }).toFile(out);
  return path.relative(ROOT, out);
}

async function sheet(name, set) {
  const ids = Object.keys(set.assets).filter(id => fs.existsSync(path.join(ROOT, set.dir, id + EXT)));
  const C = 6, S = 170, comp = [];
  for (let k = 0; k < ids.length; k++) {
    comp.push({ input: await sharp(path.join(ROOT, set.dir, ids[k] + EXT)).resize(150, 150).toBuffer(), left: (k % C) * S + 10, top: Math.floor(k / C) * S + 10 });
  }
  const out = path.join(__dirname, "raw", name + "-sheet.png");
  await sharp({ create: { width: C * S, height: Math.ceil(ids.length / C) * S, channels: 4, background: "#5b7f95" } }).composite(comp).png().toFile(out);
  console.log("시트:", path.relative(ROOT, out), "\n순서:", ids.join(", "));
}

(async () => {
  const [name, ...rest] = process.argv.slice(2);
  const file = name && path.join(__dirname, "art", name + ".js");
  if (!file || !fs.existsSync(file)) return console.log("세트:", fs.readdirSync(path.join(__dirname, "art")).map(f => f.replace(".js", "")).join(", "));
  const set = require(file);
  if (rest[0] === "--sheet") return sheet(name, set);
  const cutOnly = rest[0] === "--cut"; let ids = cutOnly ? rest.slice(1) : rest;
  const all = Object.keys(set.assets);
  if (!ids.length || ids[0] === "missing") ids = all.filter(id => !fs.existsSync(path.join(ROOT, set.dir, id + EXT)));
  else if (ids[0] === "all") ids = all;
  const bad = ids.filter(id => !set.assets[id]); if (bad.length) return console.log("모르는 id:", bad.join(", "));
  console.log(`${name}: ${ids.length}개 ${cutOnly ? "배경 지우기" : "생성"} (${MODEL})`);
  const rawOf = id => path.join(__dirname, "raw", name, id + ".png");
  const one = async id => {
    try {
      if (!cutOnly) { const r = await generate(set, id, rawOf(id)); console.log(`[${id}] 생성 (참고: ${r})`); }
      console.log(`[${id}] 저장:`, await cut(set, id, rawOf(id)));
    } catch (e) { console.log(`[${id}] 실패:`, e.message); }
  };
  // 참고 이미지가 될 것(요리사)을 먼저, 나머지는 몇 개씩 동시에
  const first = ids.filter(id => rawOf(id) === REF.person || rawOf(id) === REF.object);
  for (const id of first) await one(id);
  const queue = ids.filter(id => !first.includes(id));
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => { while (queue.length) await one(queue.shift()); }));
})();
