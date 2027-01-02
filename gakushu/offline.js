"use strict";
(() => {
  if (!window.isSecureContext || location.protocol === "file:") return;
  const tag = "study-offline";
  function show(message, retry = false) {
    const node = document.createElement("div");
    node.role = "status";
    node.textContent = message;
    if (retry) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "plain";
      button.textContent = "もう一度準備する";
      node.append(" ", button);
    }
    document.querySelectorAll(tag).forEach(el => {
      el.replaceChildren(node.cloneNode(true));
      const b = el.querySelector("button");
      if (b) b.onclick = prepare;
    });
    current = [message, retry];
  }
  let current = ["外でも使えるように準備中…（約70MB）"];
  customElements.define(tag, class extends HTMLElement {
    connectedCallback() { show(...current); }
  });
  async function prepare() {
    show("外でも使えるように準備中…（約70MB）");
    try {
      const reg = await navigator.serviceWorker.register("./routine-notifications.js", {updateViaCache:"none"});
      const worker = reg.installing || reg.waiting || reg.active;
      if (!worker) throw Error();
      const check = () => {
        if (worker.state === "redundant") return show("準備できませんでした。Wi-Fiと空き容量を確認してね。", true);
        if (worker.state === "installed") return show("更新の準備完了。次にアプリを閉じて開くと反映されます。");
        if (worker.state !== "activated") return;
        const channel = new MessageChannel();
        channel.port1.onmessage = e => {
          channel.port1.close();
          if (e.data) show("✓ 外でも使えます");
          else show("保存し直すには通信が必要です。", true);
        };
        worker.postMessage("check-offline", [channel.port2]);
      };
      worker.addEventListener("statechange", check);
      check();
    } catch { show("準備できませんでした。通信を確認してね。", true); }
  }
  prepare();
})();
