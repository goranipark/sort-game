/* 음식 테마: 분식 포차. 카테고리 하나에 음식 하나씩이라 모양만 맞추면 됩니다.
   메뉴 그림은 assets/bunsik/*.webp (tools/gen-icons.js 로 생성). 이모지로 되돌려도 돼요. */
GameThemes.register({
  id: "food-bunsik",
  name: "분식 포차",
  icon: "assets/bunsik/tteokbokki.webp",
  description: "모양만 맞추면 되는 분식 주문 퍼즐",
  need: 6,
  colorTokensByCategory: true,
  host: { icon: "assets/bunsik/chef.webp", start: "주문 들어왔어요! 선반을 눌러 레일에 올려 주세요.", win: "오늘 장사 완판!", lose: "레일이 꽉 막혔어요…" },
  palette: { stage: "#f6e3c3", counter: "#8a4b2a", belt: "#e9ecef", edge: "#c9312b", plate: "#fffaf0", ink: "#3b2314", accent: "#e2462e", panel: "#ffffff" },
  customers: ["bear", "rabbit", "fox", "panda", "cat", "koala"].map(n => "assets/bunsik/" + n + ".webp"),
  categories: [
    { id: "odeng",   name: "어묵꼬치", color: "#f3c77a", items: [{ icon: "assets/bunsik/odeng.webp", name: "어묵꼬치" }] },
    { id: "mandu",   name: "만두",     color: "#f2efe6", items: [{ icon: "assets/bunsik/mandu.webp", name: "만두" }] },
    { id: "twigim",  name: "새우튀김", color: "#ffb35c", items: [{ icon: "assets/bunsik/twigim.webp", name: "새우튀김" }] },
    { id: "jumeok",  name: "주먹밥",   color: "#d9e6f2", items: [{ icon: "assets/bunsik/jumeok.webp", name: "주먹밥" }] },
    { id: "hotdog",  name: "핫도그",   color: "#e8955a", items: [{ icon: "assets/bunsik/hotdog.webp", name: "핫도그" }] },
    { id: "egg",     name: "삶은 달걀", color: "#ffe38a", items: [{ icon: "assets/bunsik/egg.webp", name: "삶은 달걀" }] },
    { id: "tteok",   name: "떡볶이",   color: "#ffb4a0", items: [{ icon: "assets/bunsik/tteokbokki.webp", name: "떡볶이" }] },
    { id: "dango",   name: "경단",     color: "#f6b7cf", items: [{ icon: "assets/bunsik/dango.webp", name: "경단" }] }
  ]
});
