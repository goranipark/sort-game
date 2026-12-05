/* 과학 테마: 동물 분류. 손님은 '분류'를 원하고, 레일에는 여러 동물이 올라옵니다.
   colorTokensByCategory를 끄면 접시 색으로 정답이 드러나지 않습니다. */
GameThemes.register({
  id: "sci-animals",
  name: "동물 분류 실험실",
  icon: "assets/lab/icon.webp",
  description: "고래는 어류일까? 동물을 알맞은 분류로 보내요.",
  need: 6,
  colorTokensByCategory: false,
  host: { icon: "assets/lab/teacher.webp", start: "각 연구원이 맡은 분류에 맞는 동물을 보내 주세요.", win: "분류 완료! 훌륭한 과학자예요.", lose: "표본이 레일에 쌓여 버렸어요." },
  palette: { stage: "#d9f0e6", counter: "#244b3c", belt: "#f3f1e8", edge: "#2f7d5b", plate: "#ffffff", ink: "#14281f", accent: "#f08a24", panel: "#ffffff" },
  customers: ["kid1", "kid2", "kid3", "kid4"].map(n => "assets/lab/" + n + ".webp"),
  categories: [
    { id: "mammal", name: "포유류", icon: "assets/lab/mammal.webp", color: "#f08a24", items: [
      { icon: "assets/lab/whale.webp", name: "고래", fact: "고래는 물속에 살지만 폐로 숨 쉬고 새끼에게 젖을 먹이는 포유류예요." },
      { icon: "assets/lab/bat.webp", name: "박쥐", fact: "박쥐는 날 수 있는 유일한 포유류예요." },
      { icon: "assets/lab/dolphin.webp", name: "돌고래", fact: "돌고래는 물 위로 올라와 숨구멍으로 숨을 쉬어요." },
      { icon: "assets/lab/elephant.webp", name: "코끼리", fact: "코끼리는 육지에서 가장 큰 포유류예요." },
      { icon: "assets/lab/hedgehog.webp", name: "고슴도치", fact: "고슴도치의 가시는 털이 단단하게 변한 거예요." } ] },
    { id: "bird", name: "조류", icon: "assets/lab/bird.webp", color: "#3b8fd9", items: [
      { icon: "assets/lab/penguin.webp", name: "펭귄", fact: "펭귄은 날지 못해도 깃털과 부리가 있고 알을 낳는 새예요." },
      { icon: "assets/lab/owl.webp", name: "부엉이", fact: "부엉이는 밤에 사냥하는 새예요." },
      { icon: "assets/lab/chicken.webp", name: "닭", fact: "닭도 깃털이 있고 알을 낳는 조류예요." },
      { icon: "assets/lab/flamingo.webp", name: "홍학", fact: "홍학의 분홍색은 먹이 속 색소 때문이에요." },
      { icon: "assets/lab/duck.webp", name: "오리", fact: "오리 발의 물갈퀴는 헤엄치기 좋아요." } ] },
    { id: "fish", name: "어류", icon: "assets/lab/fish.webp", color: "#2bb3b1", items: [
      { icon: "assets/lab/shark.webp", name: "상어", fact: "상어는 뼈가 물렁뼈로 된 어류이고 아가미로 숨 쉬어요." },
      { icon: "assets/lab/puffer.webp", name: "복어", fact: "복어는 위험할 때 몸을 부풀려요." },
      { icon: "assets/lab/clownfish.webp", name: "흰동가리", fact: "흰동가리는 말미잘 사이에 숨어 살아요." },
      { icon: "assets/lab/mackerel.webp", name: "고등어", fact: "어류는 아가미로 물속 산소를 얻어요." } ] },
    { id: "reptile", name: "파충류", icon: "assets/lab/reptile.webp", color: "#8bbf3a", items: [
      { icon: "assets/lab/turtle.webp", name: "거북", fact: "거북은 바다에 살아도 알은 모래밭에 낳는 파충류예요." },
      { icon: "assets/lab/snake.webp", name: "뱀", fact: "뱀은 비늘로 덮여 있고 허물을 벗어요." },
      { icon: "assets/lab/crocodile.webp", name: "악어", fact: "악어는 몸이 비늘로 덮인 파충류예요." },
      { icon: "assets/lab/lizard.webp", name: "도마뱀", fact: "파충류는 주변 온도에 따라 체온이 바뀌어요." } ] },
    { id: "insect", name: "곤충", icon: "assets/lab/insect.webp", color: "#d94f70", items: [
      { icon: "assets/lab/bee.webp", name: "꿀벌", fact: "곤충은 머리, 가슴, 배로 나뉘고 다리가 6개예요." },
      { icon: "assets/lab/butterfly.webp", name: "나비", fact: "나비는 알, 애벌레, 번데기, 어른벌레로 자라요." },
      { icon: "assets/lab/ant.webp", name: "개미", fact: "개미는 더듬이로 냄새를 맡아 길을 찾아요." },
      { icon: "assets/lab/ladybug.webp", name: "무당벌레", fact: "무당벌레는 진딧물을 잡아먹는 곤충이에요." } ] }
  ]
});
