/* 분식 포차 그림 목록. kind: object(음식·물건) | character(손님 얼굴) | host(진행자 상반신) */
module.exports = {
  dir: "assets/bunsik",
  palette: "gochujang red #d8341f, rice-cake cream #fbf1de, warm brown #8a4b2a, small touches of green",
  assets: {
    tteokbokki: { kind: "object", subject: "Korean tteokbokki (chewy cylindrical rice cakes in glossy red gochujang sauce) in a small shallow white bowl, a few fish-cake triangles and green scallion slices" },
    odeng:      { kind: "object", subject: "a Korean fish cake skewer (eomuk): thin wavy folded light-tan fish cake sheets threaded on a wooden stick" },
    mandu:      { kind: "object", subject: "three Korean dumplings (mandu) with pleated edges, pale cream wrappers" },
    twigim:     { kind: "object", subject: "two Korean fried shrimp (saeu-twigim) with crunchy golden batter, red tails visible" },
    jumeok:     { kind: "object", subject: "a Korean rice ball (jumeokbap), white rice with a few sesame seeds, wrapped with a strip of dark seaweed" },
    hotdog:     { kind: "object", subject: "a Korean corn dog on a wooden stick, golden crispy batter, ketchup zigzag on top" },
    egg:        { kind: "object", subject: "a peeled boiled egg cut in half showing the yellow yolk, next to a whole peeled egg" },
    dango:      { kind: "object", subject: "three pastel rice-cake balls (gyeongdan) on a wooden skewer: pink, white and pale green, lightly dusted with powder" },
    chef:       { kind: "host", subject: "a cheerful Korean street-food stall owner (pojangmacha cook), middle-aged, round face, white cook's bandana and a red apron, holding a ladle, smiling and waving" },
    bear:       { kind: "character", subject: "a cute round brown bear wearing a small knitted scarf" },
    rabbit:     { kind: "character", subject: "a cute white rabbit with long ears and pink cheeks" },
    fox:        { kind: "character", subject: "a cute orange fox with a cream muzzle" },
    panda:      { kind: "character", subject: "a cute panda with a little yellow beanie" },
    cat:        { kind: "character", subject: "a cute calico cat with a bell collar" },
    koala:      { kind: "character", subject: "a cute grey koala with fluffy ears" }
  }
};
