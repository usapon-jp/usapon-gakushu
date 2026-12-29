"use strict";
window.openKaiwa = function (add, home, review) {
  const d = document.createElement("dialog");
  d.id = "kaiwa";
  d.setAttribute("aria-label", "会話ノート");
  d.innerHTML = `<div class="minaosi-head"><button aria-label="もどる" class="icon-button" data-back>${icon("back")}</button><h2>会話ノート</h2><button class="plain" data-load>更新</button></div>
    <section></section><button class="note-box" aria-live="polite"></button>`;
  const list = d.querySelector("section"), target = d.querySelector(".note-box");
  let rows = [], timer, drag, offset = 0, testing = false, busy = false;
  const count = () => minaosi.items().filter(x => x.noteId && x.ok < 3).length;
  function label(msg) {
    target.innerHTML = `<strong>小テストBOX　${count()}問</strong><small>${escape(msg || "カードの ⠿ をここへ運ぶと、自動で教科分け")}</small>`;
  }
  async function api(op, args = {}) {
    const res = await fetch("/notebook", {method:"POST", redirect:"error", cache:"no-store",
      headers:{"Content-Type":"application/json", "X-Study-Note":"1"}, body:JSON.stringify({op, ...args})});
    if (!res.ok) throw res.status;
    return res.json();
  }
  const expired = row => row.ts * 1000 + 86400000 <= Date.now() + offset;
  function expire() {
    rows = rows.filter(row => {
      if (!expired(row)) return true;
      if (drag?.row === row) cancel();
      list.querySelector(`[data-row="${row.id}"]`)?.remove();
      return false;
    });
    const empty = list.querySelector(".empty");
    if (empty) empty.hidden = !!rows.length;
    if (rows.length) timer = setTimeout(expire, Math.max(1, Math.min(...rows.map(x => x.ts * 1000)) + 86400000 - Date.now() - offset));
  }
  function article(r) {
    const canAdd = (r.card || r).q && (r.card || r).a;
    return `<article data-row="${escape(r.id)}">
      <div class="turn"><small>${dateLabel(r.ts * 1000)} · ${r.mic ? "音声" : "文字"}　${escape(r.subject)}</small>
      <p>${escape(r.q || "うまく聞き取れなかったよ")}</p>
      ${r.a ? `<p class="reply">${escape(r.a)}${r.detail ? "<br>" + escape(r.detail) : ""}</p>` : ""}
      ${r.status ? escape(r.status) : '<button class="plain" data-report>ネオンに送る</button>'}</div>
      ${canAdd ? '<button class="grip" aria-label="小テストBOXに入れる">⠿</button>' : ""}</article>`;
  }
  async function load() {
    if (busy) return;
    busy = true;
    clearTimeout(timer); cancel(); rows = [];
    list.textContent = "読んでいるよ…";
    try {
      const data = await api("list");
      if (!d.open) return;
      rows = data.rows;
      offset = data.now * 1000 - Date.now();
      list.innerHTML = `<div class="note-meta">直近24時間 · 1号機 ${data.local ? '<button class="plain" data-code>連携コードを表示</button>' : ""}</div>
        <p class="empty">まだ会話がないよ。時計で話したら「更新」を押してね。</p>` + rows.map(article).join("");
      list.scrollTop = 0;
      expire();
    } catch (e) {
      if (e === 401) list.innerHTML = `<form data-pair><p>Macで「連携コードを表示」を押して、出てきた6桁をここに入れてね。</p><input aria-label="連携コード" inputmode="numeric" autocomplete="one-time-code" required pattern="[0-9]{6}" maxlength="6" placeholder="6桁のコード"><button class="primary">つなぐ</button></form>`;
      else list.textContent = "Macにつながりません。少し待って更新してね。";
    } finally { busy = false; }
  }
  const rowFor = el => rows.find(x => x.id === el.closest("article")?.dataset.row);
  d.onsubmit = async e => {
    e.preventDefault();
    const f = e.target, btn = f.querySelector("button");
    btn.disabled = true;
    try {
      if (f.hasAttribute("data-pair")) {
        await api("pair", {code:f.querySelector("input").value});
        await load();
      } else {
        const row = rowFor(f);
        const data = await api("report", {id:row.id, note:f.querySelector("textarea").value});
        row.status = data.status;
        f.replaceWith(data.status);
      }
    } catch { label(f.hasAttribute("data-pair") ? "コードを確認してね" : "保存できませんでした"); }
    finally { btn.disabled = false; }
  };
  d.onclick = async e => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b === target) {
      if (count()) { testing = true; d.close(); }
      else label("⠿ を運ぶかタップして入れてね");
    } else if (b.hasAttribute("data-back")) d.close();
    else if (b.hasAttribute("data-load")) load();
    else if (b.hasAttribute("data-code")) {
      try { b.textContent = (await api("code")).code + "（5分間）"; setTimeout(() => b.textContent = "連携コードを表示", 300000); }
      catch { label("コードを発行できませんでした"); }
    } else if (b.hasAttribute("data-report")) {
      b.outerHTML = `<form><p>この会話と聞き取り情報を、1号機専用のMac受信箱に残します。</p><textarea aria-label="訂正メモ" maxlength="400" placeholder="本当はこう言ったよ（任意）"></textarea><button class="primary">受信箱に保存</button><button type="button" class="plain" data-cancel>やめる</button></form>`;
    } else if (b.hasAttribute("data-cancel")) b.closest("form").outerHTML = '<button class="plain" data-report>ネオンに送る</button>';
    else if (b.matches(".grip") && !e.detail) label(add(rowFor(b)));
  };
  function cancel() {
    drag?.ghost?.remove(); drag = null; target.classList.remove("over");
  }
  function over(e) {
    const r = target.getBoundingClientRect();
    return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  }
  d.onpointerdown = e => {
    const grip = e.target.closest(".grip");
    if (drag || e.button || !grip) return;
    grip.setPointerCapture(e.pointerId);
    drag = {id:e.pointerId, row:rowFor(grip), x:e.clientX, y:e.clientY};
  };
  d.onpointermove = e => {
    if (drag?.id !== e.pointerId) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX-drag.x, e.clientY-drag.y) < 6) return;
      drag.ghost = document.createElement("div");
      drag.ghost.className = "note-ghost";
      drag.ghost.textContent = drag.row.card?.q || drag.row.q;
      d.append(drag.ghost);
    }
    drag.ghost.style.left = e.clientX + "px";
    drag.ghost.style.top = e.clientY + "px";
    target.classList.toggle("over", over(e));
  };
  d.onpointerup = e => {
    if (drag?.id !== e.pointerId) return;
    if (!expired(drag.row) && (over(e) || (!drag.ghost && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6))) label(add(drag.row));
    cancel();
  };
  d.onpointercancel = d.onlostpointercapture = e => { if (drag?.id === e.pointerId) cancel(); };
  d.onclose = () => { clearTimeout(timer); cancel(); rows = []; d.remove(); testing ? review() : home(); };
  document.body.append(d); label(); d.showModal(); load();
};
