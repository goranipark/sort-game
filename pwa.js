/* 오프라인 저장(서비스 워커)과 새 버전 알림. 게임과 편집기가 같이 씁니다.
   한 번 열면 그림, 글꼴까지 모두 기기에 저장되어 인터넷이 끊겨도 됩니다.
   새 버전이 올라오면 아래쪽에 '새로 고침' 알림이 뜹니다 (자동으로 바꾸지 않아 수업 중 끊기지 않음). */
(() => {
  if (!("serviceWorker" in navigator) || location.protocol === "file:") return;
  // 내 컴퓨터(localhost)에서 고칠 때는 끕니다. 시험하려면 localStorage에 railPuzzle.swDev 를 넣으세요
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && !localStorage.getItem("railPuzzle.swDev")) return;
  const show = w => {
    const bar = document.getElementById("upd"); if (!bar) return;
    bar.hidden = false;
    bar.querySelector("button").onclick = () => w.postMessage("skip");
  };
  const go = () => {
    navigator.serviceWorker.register("sw.js").then(reg => {
      if (reg.waiting && navigator.serviceWorker.controller) show(reg.waiting);
      reg.addEventListener("updatefound", () => {
        const w = reg.installing;
        w && w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) show(w); });
      });
    }).catch(() => {});
    let done = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (!done) { done = true; location.reload(); } });
  };
  // 첫 화면 그림이 다 뜬 뒤에 저장을 시작합니다 (이미 다 떴으면 바로)
  if (document.readyState === "complete") go(); else addEventListener("load", go);
})();
