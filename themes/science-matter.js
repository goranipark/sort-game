/* 과학 테마: 물질의 상태. 카테고리가 3개뿐이라 같은 분류를 원하는 손님이 둘 이상 앉기도 합니다. */
GameThemes.register({
  id: "sci-matter",
  name: "물질의 상태",
  icon: "assets/matter/icon.webp",
  description: "고체, 액체, 기체! 물질을 알맞은 상태로 보내요.",
  need: 6,
  colorTokensByCategory: false,
  host: { icon: "assets/matter/teacher.webp", start: "각 손님이 모으는 상태에 맞는 물질을 보내 주세요.", win: "세 가지 상태를 모두 구분했어요!", lose: "레일이 꽉 찼어요. 다시 해 볼까요?" },
  palette: { stage: "#dde8f7", counter: "#1d2f4f", belt: "#eef2f7", edge: "#3c6fd1", plate: "#ffffff", ink: "#13213a", accent: "#ff7a45", panel: "#ffffff" },
  customers: ["kid", "robot", "penguin", "fox"].map(n => "assets/matter/" + n + ".webp"),
  categories: [
    { id: "solid", name: "고체", icon: "assets/matter/solid.webp", color: "#a0714f", items: [
      { icon: "assets/matter/ice.webp", name: "얼음", fact: "얼음은 물이 언 고체예요. 모양과 부피가 일정해요." },
      { icon: "assets/matter/stone.webp", name: "돌", fact: "고체는 담는 그릇이 바뀌어도 모양이 그대로예요." },
      { icon: "assets/matter/wood.webp", name: "나무", fact: "나무 토막은 손으로 잡을 수 있는 고체예요." },
      { icon: "assets/matter/salt.webp", name: "소금", fact: "소금 알갱이 하나하나는 모양이 일정한 고체예요." },
      { icon: "assets/matter/pencil.webp", name: "연필", fact: "연필은 모양과 부피가 변하지 않는 고체예요." } ] },
    { id: "liquid", name: "액체", icon: "assets/matter/liquid.webp", color: "#3c8ee0", items: [
      { icon: "assets/matter/water.webp", name: "물", fact: "액체는 담는 그릇에 따라 모양이 바뀌지만 부피는 그대로예요." },
      { icon: "assets/matter/milk.webp", name: "우유", fact: "우유는 흐르는 성질이 있는 액체예요." },
      { icon: "assets/matter/honey.webp", name: "꿀", fact: "꿀은 천천히 흐르지만 액체예요." },
      { icon: "assets/matter/juice.webp", name: "주스", fact: "주스는 컵 모양대로 담기는 액체예요." } ] },
    { id: "gas", name: "기체", icon: "assets/matter/gas.webp", color: "#9aa9c2", items: [
      { icon: "assets/matter/helium.webp", name: "헬륨", fact: "헬륨은 공기보다 가벼운 기체라 풍선이 떠올라요." },
      { icon: "assets/matter/air.webp", name: "공기", fact: "기체는 담는 그릇을 가득 채우며 퍼져요." },
      { icon: "assets/matter/co2.webp", name: "이산화탄소", fact: "탄산음료의 거품은 이산화탄소 기체예요." },
      { icon: "assets/matter/steam.webp", name: "수증기", fact: "물이 끓으면 눈에 보이지 않는 수증기가 돼요." } ] }
  ]
});
