/* 그림 모음 만들기: tools/art/*.js 목록을 읽어 편집기가 쓰는 assets/library.js 를 만듭니다.
   사용법: node tools/build-library.js  (그림을 새로 만든 뒤 한 번 실행)
   이름은 기본 테마에 쓰인 이름을 먼저 쓰고, 없으면 아래 KO 표에서 찾습니다. */
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");

// 묶음 순서와 이름. 인물(손님, 안내자)은 앞쪽에 따로 모읍니다
const PACKS = [
  ["common", "공용 인물"], ["bunsik", "분식"], ["lab", "동물"], ["matter", "물질"],
  ["recycle", "분리배출"], ["produce", "과일과 채소"], ["vehicles", "탈것"]
];
const KO = {
  common: { dog: "강아지", hamster: "햄스터", tiger: "호랑이", sheep: "양", girl1: "여자아이 1", boy1: "남자아이 1", girl2: "여자아이 2", boy2: "남자아이 2", teacher: "선생님", cook: "요리사", scientist: "과학자", librarian: "사서" },
  bunsik: { chef: "요리사", bear: "곰", rabbit: "토끼", fox: "여우", panda: "판다", cat: "고양이", koala: "코알라" },
  lab: { icon: "현미경", teacher: "선생님", kid1: "아이 1", kid2: "아이 2", kid3: "아이 3", kid4: "아이 4" },
  matter: { icon: "물질 실험", teacher: "선생님", kid: "아이", robot: "로봇", penguin: "펭귄", fox: "여우" },
  recycle: { plastic: "플라스틱 통", paper: "종이 통", can: "캔 통", glass: "유리 통", trash: "일반 쓰레기 통", pbottle: "페트병", pcup: "플라스틱 컵", yogurt: "요구르트 병", shampoo: "샴푸 통", newspaper: "신문지", box: "종이 상자", notebook: "공책", soda: "음료 캔", tin: "통조림 캔", gbottle: "유리병", jar: "유리 잼병", tissue: "쓴 휴지", toothbrush: "칫솔", pen: "볼펜" },
  produce: { fruit: "과일", vegetable: "채소", apple: "사과", banana: "바나나", strawberry: "딸기", grapes: "포도", watermelon: "수박", peach: "복숭아", tangerine: "귤", pear: "배", carrot: "당근", cabbage: "배추", radish: "무", cucumber: "오이", potato: "감자", onion: "양파", pepper: "고추", broccoli: "브로콜리", tomato: "토마토" },
  vehicles: { land: "땅", water: "물", sky: "하늘", car: "자동차", bus: "버스", bicycle: "자전거", train: "기차", firetruck: "소방차", ship: "배", sailboat: "돛단배", submarine: "잠수함", canoe: "카누", airplane: "비행기", helicopter: "헬리콥터", balloon: "열기구", glider: "글라이더" }
};

// 기본 테마에 쓰인 이름 (그림 경로 → 이름)
const names = {};
const ctx = { GameThemes: { register: t => {
  t.categories.forEach(c => { if (/\.webp$/.test(c.icon || "")) names[c.icon] = c.name; c.items.forEach(it => { names[it.icon] = names[it.icon] || it.name; }); });
} } };
for (const f of fs.readdirSync(path.join(ROOT, "themes"))) vm.runInNewContext(fs.readFileSync(path.join(ROOT, "themes", f), "utf8"), ctx);

const packs = [];
for (const [id, label] of PACKS) {
  const m = require(path.join(__dirname, "art", id + ".js"));
  const items = [];
  for (const [aid, a] of Object.entries(m.assets)) {
    const src = `${m.dir}/${aid}.webp`;
    if (!fs.existsSync(path.join(ROOT, src))) continue;
    const person = a.kind === "host" || a.kind === "character";
    items.push({ src, name: (KO[id] || {})[aid] || names[src] || aid, person });
  }
  packs.push({ id, label, items });
}
const out = "/* tools/build-library.js 가 만든 파일입니다. 직접 고치지 마세요. */\nwindow.ART_LIBRARY = " + JSON.stringify(packs) + ";\n";
fs.writeFileSync(path.join(ROOT, "assets", "library.js"), out);
console.log("assets/library.js", packs.map(p => `${p.label} ${p.items.length}`).join(", "));
