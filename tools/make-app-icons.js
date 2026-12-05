/* 앱 아이콘 만들기: 떡볶이 그림을 무대 색 바탕에 얹어 icons/ 에 PNG로 저장합니다.
   사용법: node tools/make-app-icons.js */
const sharp = require("sharp"), path = require("path"), fs = require("fs");
const ROOT = path.resolve(__dirname, ".."), OUT = path.join(ROOT, "icons");
const ART = path.join(ROOT, "assets/bunsik/tteokbokki.webp");
const STAGE = "#f6e3c3", INK = "#3b2314";
fs.mkdirSync(OUT, { recursive: true });

async function make(size, name, { maskable = false } = {}) {
  const r = maskable ? 0 : Math.round(size * 0.22), pad = maskable ? 0 : Math.round(size * 0.03);
  const line = Math.max(2, Math.round(size / 64));
  const bg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <rect x="${pad + line / 2}" y="${pad + line / 2}" width="${size - 2 * pad - line}" height="${size - 2 * pad - line}" rx="${r}" fill="${STAGE}" ${maskable ? "" : `stroke="${INK}" stroke-width="${line}"`}/></svg>`);
  const art = await sharp(ART).resize(Math.round(size * (maskable ? 0.56 : 0.74))).toBuffer();
  await sharp(bg).composite([{ input: art, gravity: "center" }]).png().toFile(path.join(OUT, name));
  console.log("icons/" + name);
}
(async () => {
  await make(192, "icon-192.png");
  await make(512, "icon-512.png");
  await make(512, "maskable-512.png", { maskable: true });
  await make(180, "apple-touch-icon.png", { maskable: true });
})();
