/* 글꼴 줄이기: 원본 TTF에서 자주 쓰는 한글 2,350자(KS X 1001) + 영문·숫자·기호만 남겨 WOFF2로 저장합니다.
   사용법: node tools/subset-fonts.js <Jua-Regular.ttf> <GowunDodum-Regular.ttf>
   원본은 https://github.com/google/fonts/tree/main/ofl (SIL OFL 1.1). 결과는 fonts/ 에 저장됩니다.
   2,350자에 없는 드문 글자는 기기 기본 글꼴로 보입니다. */
const fs = require("fs"), path = require("path"), subsetFont = require("subset-font");
const ROOT = path.resolve(__dirname, "..");

// KS X 1001 한글 2,350자: EUC-KR 0xB0A1 ~ 0xC8FE
const dec = new TextDecoder("euc-kr");
let hangul = "";
for (let hi = 0xb0; hi <= 0xc8; hi++) for (let lo = 0xa1; lo <= 0xfe; lo++) hangul += dec.decode(new Uint8Array([hi, lo]));
let ascii = ""; for (let c = 0x20; c < 0x7f; c++) ascii += String.fromCharCode(c);
const symbols = "→←↑↓·…‘’“”–—※○●◎△▲□■☆★♡♥「」『』〈〉《》()[]";
// 프로젝트에 실제로 쓰인 글자도 모두 포함
let used = "";
for (const f of ["index.html", "editor.html", "game.js", "editor.js", "themes/food.js", "themes/science-animals.js", "themes/science-matter.js"]) {
  const p = path.join(ROOT, f); if (fs.existsSync(p)) used += fs.readFileSync(p, "utf8");
}
const text = [...new Set(hangul + ascii + symbols + used)].filter(ch => ch.codePointAt(0) >= 0x20 && ch.codePointAt(0) < 0x1f000).join("");

(async () => {
  const [jua, gowun] = process.argv.slice(2);
  if (!jua || !gowun) return console.log("사용법: node tools/subset-fonts.js <Jua-Regular.ttf> <GowunDodum-Regular.ttf>");
  fs.mkdirSync(path.join(ROOT, "fonts"), { recursive: true });
  for (const [src, name] of [[jua, "Jua.woff2"], [gowun, "GowunDodum.woff2"]]) {
    const out = await subsetFont(fs.readFileSync(src), text, { targetFormat: "woff2" });
    fs.writeFileSync(path.join(ROOT, "fonts", name), out);
    console.log(name, Math.round(out.length / 1024) + "KB", "글자 수", text.length);
  }
})();
