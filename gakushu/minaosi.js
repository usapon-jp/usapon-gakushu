"use strict";
// 「見直し」：わからなくて時計に聞いたことと、間違えた問題をためて、教科ごとに、ぜんぶわかるまで何周でも回す。
// ・写真か文字で入れる。AIは使わない ・「まだ」は列のうしろへ回って、もう一度出る ・点数や×は出さない。新しいポイントも作らない
// ・別の日に3回「わかった」になったら「おぼえた」へ（いつでも見返せる）
// 写真はこの端末の保管庫（IndexedDB）だけに置く。iPadでは画像のまま入れると消えることがあるので、バイト列で入れる
window.minaosi = (() => {
  const BOX = "小テストBOX", KEY = "minaosi-v1", SUBJECTS = ["国語", "算数・数学", "英語", "理科", "社会", "そのほか"], ENOUGH = 3, SEEN = "minaosi-tokei-v1", WATCH = "時計に聞いたこと";
  const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v?.items) ? v.items : []; } catch { return []; } };
  const put = items => { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, items })); return true; } catch { byId("announcer").textContent = "保存できませんでした。"; return false; } };
  const today = () => dateKey(Date.now()), learned = x => (x.ok || 0) >= ENOUGH, within = (x, name) => !name || (name === BOX ? !!x.noteId : name === WATCH ? Boolean(x.tokei) : x.subject === name);

  // ── 写真の保管庫 ──
  let opening;
  const db = () => opening ??= new Promise((ok, no) => {
    const r = indexedDB.open("minaosi-photos", 1); r.onupgradeneeded = () => r.result.createObjectStore("photos");
    r.onsuccess = () => { r.result.onclose = r.result.onversionchange = () => { r.result.close(); opening = null; }; ok(r.result); }; r.onerror = () => { opening = null; no(r.error); };
  });
  const photos = async (mode, work) => { const d = await db(); return new Promise((ok, no) => { const tx = d.transaction("photos", mode), r = work(tx.objectStore("photos")); tx.oncomplete = () => ok(r?.result); tx.onabort = tx.onerror = () => no(tx.error); }); };
  const savePhotos = list => photos("readwrite", s => { for (const [id, buffer] of list) s.put(buffer, id); });
  const dropPhotos = ids => photos("readwrite", s => { for (const id of ids) s.delete(id); }).catch(() => {});
  const readPhoto = id => photos("readonly", s => s.get(id));

  let box = null, run = null, urls = [];                     // run＝いまの見直し { name, queue:[番号], total, open }
  const free = () => { urls.forEach(URL.revokeObjectURL); urls = []; };
  const openButton = () => button("minaosi", "", "minaosi-open", "book", 'data-minaosi="open" aria-label="見直し" title="見直し"');
  const act = (what, label, cls = "", symbol = "", more = "") => button("minaosi", label, cls, symbol, `data-minaosi="${what}" ${more}`);
  const head = (title, back) => `<div class="minaosi-head">${back ? act("home", "", "icon-button", "back", 'aria-label="もどる"') : "<span></span>"}<h2>${escape(title)}</h2>${act("close", "", "icon-button", "close", 'aria-label="とじる"')}</div>`;
  const side = (x, part) => `${x[part] ? `<p class="minaosi-text${part === "a" && x.tokei && [...x.a].length <= 12 ? " is-big" : ""}">${escape(x[part])}</p>` : ""}${x[part + "Photo"] ? `<img data-photo="${escape(x[part + "Photo"])}" alt="${part === "q" ? "問題" : "答え"}の写真">` : ""}`;
  async function fillPhotos(root) {
    for (const img of root.querySelectorAll("img[data-photo]")) {
      try { const b = await readPhoto(img.dataset.photo); if (!b) throw 0; if (!img.isConnected) return; const u = URL.createObjectURL(new Blob([b], { type: "image/jpeg" })); urls.push(u); img.src = u; }
      catch { if (img.isConnected) img.outerHTML = '<p class="hint">写真を読めませんでした。</p>'; }
    }
  }
  function draw(html) { free(); box.innerHTML = html; box.scrollTop = 0; fillPhotos(box); }

  function home() {
    run = null; const items = load(), left = items.filter(x => !learned(x)), done = items.filter(learned);
    const tests = left.filter(x => x.noteId), due = tests.filter(x => x.due <= Date.now()).length;
    const notebook = location.pathname.startsWith("/app/") ? act("notes", "会話ノート", "secondary", "book") : "";
    const quiz = tests.length ? act("start", BOX + " " + tests.length + "問" + (due ? "（復習 " + due + "問）" : ""), "primary", "", 'data-subject="小テストBOX"') : "";
    draw(head("見直し") + '<div class="note-links">' + notebook + quiz + '</div>' + (left.length ? `<ul class="minaosi-list">${[WATCH, ...SUBJECTS].map(s => [s, left.filter(x => within(x, s)).length]).filter(([, n]) => n).map(([s, n]) => `<li><button type="button" class="${s === WATCH ? "is-watch" : ""}" data-minaosi="start" data-subject="${s}"><strong>${s}</strong><span>${n}問</span>${icon("play")}</button></li>`).join("")}</ul>` : `<p class="hint">${done.length ? "いまは、たまっている問題がないよ。" : "時計に聞いたことが、ここにたまるよ。間違えた問題も、写真か文字で入れておけるよ。"}</p>`) +
      `<div class="minaosi-foot">${new Set(left.map(x => x.subject)).size > 1 ? act("start", `ぜんぶ見直す（${left.length}問）`, "secondary", "", 'data-subject=""') : ""}${act("add", "問題を入れる", "primary", "plus")}${done.length ? act("start", `おぼえた ${done.length}問を見返す`, "plain", "", 'data-learned="1"') : ""}</div>`);
  }
  function start(subject, old = false) {
    const list = load().filter(x => learned(x) === old && within(x, subject)).sort((a, b) => (a.last || 0) - (b.last || 0) || a.at - b.at);   // 長く見ていないものから
    if (subject === BOX) list.sort((a, b) => a.due - b.due);
    if (!list.length) return home();
    run = { name: old ? "おぼえた問題" : subject || "ぜんぶ", subject, old, queue: list.map(x => x.id), total: list.length, open: false }; card();
  }
  function card() {
    const items = load(); run.queue = run.queue.filter(id => items.some(x => x.id === id));
    if (!run.queue.length) return draw(head(run.name, true) + `<div class="minaosi-end"><h3>${run.total}問、ぜんぶ見直したね！</h3>${act("again", "もう1周", "primary")}${act("home", "ほかの教科", "secondary")}</div>`);
    const x = items.find(x => x.id === run.queue[0]), answer = x.a || x.aPhoto;
    draw(head(run.name, true) + `<p class="minaosi-left" role="status">あと ${run.queue.length}問${(run.subject && run.subject !== BOX) || run.old ? "" : `　${escape(x.subject)}`}</p><div class="minaosi-card">${side(x, "q")}${run.open ? `<hr><h3>答え</h3>${side(x, "a") || '<p class="hint">答えは入っていないよ。教科書やワークで確かめてね。</p>'}` : ""}</div>
      <div class="actions">${run.open ? act("no", "まだ", "secondary") + act("yes", "わかった", "primary") : act("show", answer ? "答えを見る" : "考えた", "primary")}</div>
      <div class="minaosi-small">${act("edit", "なおす", "plain", "", `data-id="${escape(x.id)}"`)}</div>`);
  }
  function answer(good) {
    const items = load(), id = run.queue.shift(), x = items.find(x => x.id === id); if (!x) return card();
    // 1日に何周しても、数えるのは1回。「まだ」なら、はじめから
    if (x.noteId && !learned(x)) {
      // 復習は登録の翌日、3日後、7日後。早めに練習しても進めない。
      if (!good) {
        x.ok = 0; x.due = nextDay(1); run.queue.push(id);
      } else if (Date.now() >= x.due) {
        x.ok++;
        x.due = nextDay([2, 4, 0][x.ok - 1]);
      }
    } else if (good) { if (x.day !== today() || !x.ok) x.ok = Math.min(ENOUGH, (x.ok || 0) + 1); } else { x.ok = 0; run.queue.push(id); }
    x.day = today(); x.last = Date.now(); run.open = false; if (put(items)) card(); else { if (good) run.queue.unshift(id); else run.queue.unshift(run.queue.pop()); }
  }

  // ── 入れる・なおす ──
  let form = null;                                            // { id, q:{keep,buffer,url}, a:{…} }
  function editor(id) {
    const x = load().find(x => x.id === id), last = load().at(-1)?.subject; run && (run.open = false);
    form = { id: x?.id, back: run ? card : home, q: { keep: x?.qPhoto }, a: { keep: x?.aPhoto } };
    const part = (k, title, hint) => `<fieldset><legend>${title}</legend><textarea name="${k}" rows="2" maxlength="500" placeholder="${hint}" aria-label="${title}">${escape(x?.[k] ?? "")}</textarea><div data-photo-part="${k}"></div></fieldset>`;
    draw(head(x ? "問題をなおす" : "問題を入れる", true) + `<form class="minaosi-form"><fieldset><legend>教科</legend><div class="kimeta-times">${SUBJECTS.map(s => `<label><input type="radio" name="subject" value="${s}" required${s === (x?.subject ?? last) ? " checked" : ""}><span>${s}</span></label>`).join("")}</div></fieldset>
      ${part("q", "問題", "写真だけでもいいよ")}${part("a", "答え", "あとからでも入れられるよ")}<p class="hint" role="alert"></p>
      <div class="actions"><button type="submit" class="primary">${x ? "これにする" : "ためる"}</button></div>${x ? act("drop", "この問題を消す", "plain") : ""}</form>`);
    photoPart("q"); photoPart("a");
    box.querySelector("form").addEventListener("submit", event => { event.preventDefault(); save(event.target); });
  }
  function photoPart(k) {
    const el = box.querySelector(`[data-photo-part="${k}"]`), p = form[k], has = p.buffer || p.keep;
    el.innerHTML = has ? `<img ${p.buffer ? "" : `data-photo="${escape(p.keep)}"`} alt="入れた写真">${act("unphoto", "写真をはずす", "plain", "", `data-part="${k}"`)}` : `<label class="minaosi-camera">${icon("plus")}写真をとる・えらぶ<input type="file" accept="image/*" data-part="${k}"></label>`;
    if (p.buffer) { const u = URL.createObjectURL(new Blob([p.buffer], { type: "image/jpeg" })); urls.push(u); el.querySelector("img").src = u; } else if (p.keep) fillPhotos(el);
  }
  const say = text => { const el = box?.querySelector("[role=alert]"); if (el) el.textContent = text; };
  /** とった写真から、使う所だけを指でなぞって切りとる */
  async function crop(file, k) {
    const url = URL.createObjectURL(file), img = new Image(); img.src = url;
    try { await img.decode(); } catch { URL.revokeObjectURL(url); say("この写真は開けませんでした。"); return; }
    const d = document.createElement("dialog"); d.className = "minaosi-crop"; d.setAttribute("aria-label", "写真を切りとる");
    d.innerHTML = `<h2>使うところを、指でかこんでね</h2><div class="minaosi-area"><div hidden></div></div><div class="actions">${act("cropped", "これにする", "primary")}${act("uncrop", "もどる", "secondary")}</div>`;
    const area = d.querySelector(".minaosi-area"), frame = area.firstElementChild; img.alt = "とった写真"; img.draggable = false; area.prepend(img);
    let from = null, cut = null;
    const at = e => { const r = img.getBoundingClientRect(); return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))]; };
    area.addEventListener("pointerdown", e => { e.preventDefault(); from = at(e); cut = null; frame.hidden = true; area.setPointerCapture(e.pointerId); });
    area.addEventListener("pointermove", e => { if (!from) return; const to = at(e), x = Math.min(from[0], to[0]), y = Math.min(from[1], to[1]), w = Math.abs(from[0] - to[0]), h = Math.abs(from[1] - to[1]); if (w < .04 || h < .02) { cut = null; frame.hidden = true; return; } cut = { x, y, w, h }; frame.hidden = false; frame.style.cssText = `left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${h * 100}%`; });
    for (const type of ["pointerup", "pointercancel"]) area.addEventListener(type, () => { from = null; });
    d.addEventListener("close", () => { d.remove(); URL.revokeObjectURL(url); });
    d.addEventListener("click", async e => {
      const what = e.target.closest("[data-minaosi]")?.dataset.minaosi; if (!what) return;
      if (what === "uncrop") return d.close();
      const c = cut ?? { x: 0, y: 0, w: 1, h: 1 }, W = img.naturalWidth * c.w, H = img.naturalHeight * c.h, z = Math.min(1, 1400 / Math.max(W, H)), canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(W * z)); canvas.height = Math.max(1, Math.round(H * z)); canvas.getContext("2d").drawImage(img, img.naturalWidth * c.x, img.naturalHeight * c.y, W, H, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(r => canvas.toBlob(r, "image/jpeg", .82)); if (!blob) { d.close(); return say("写真を小さくできませんでした。"); }
      if (form && box) { form[k] = { buffer: await blob.arrayBuffer() }; photoPart(k); say(""); } d.close();
    });
    document.body.append(d); d.showModal();
  }
  async function save(el) {
    if (form.busy) return; const f = new FormData(el), me = form, q = f.get("q").trim(), a = f.get("a").trim();
    if (!q && !form.q.buffer && !form.q.keep) return say("問題を、写真か文字で入れてね。");
    me.busy = true; const items = load(), old = items.find(x => x.id === me.id), x = old ?? { id: uid(), at: Date.now(), ok: 0 }, news = [], gone = [];
    for (const k of ["q", "a"]) { const name = k + "Photo", before = x[name]; if (me[k].buffer) { x[name] = uid(); news.push([x[name], me[k].buffer]); } else x[name] = me[k].keep; if (before && before !== x[name]) gone.push(before); }
    Object.assign(x, { subject: f.get("subject"), q, a }); if (!old) items.push(x);
    try { if (news.length) await savePhotos(news); } catch { me.busy = false; return say("写真を保存できませんでした。端末の空きを確かめてね。"); }
    if (!put(items)) { dropPhotos(news.map(n => n[0])); me.busy = false; return say("保存できませんでした。"); }
    if (gone.length) dropPhotos(gone); if (form !== me) return; form = null; if (!old) byId("announcer").textContent = "ためました。"; box && me.back();
  }
  async function drop() {
    const x = load().find(x => x.id === form.id); if (!x) return; const b = box.querySelector('[data-minaosi="drop"]');
    if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "ほんとうに消す？（もう一度押すと消えるよ）"; return; }
    const back = form.back; if (!put(load().filter(y => y.id !== x.id))) return; dropPhotos([x.qPhoto, x.aPhoto].filter(Boolean)); form = null; back();
  }
  // ── 時計に聞いたこと（N＝答えた言葉、U＝答えられなかった質問）。同じものは1回だけ。消したものは、もう入れない ──
  const qaSubject = text => {
    const m = /^\[(歴史|地理|公民|理科|国語|数学|英語|学習)\]\s*(.*)$/.exec(text);
    if (!m) return { subject: "そのほか", q: text };
    const map = { 歴史: "社会", 地理: "社会", 公民: "社会", 理科: "理科", 国語: "国語", 数学: "算数・数学", 英語: "英語", 学習: "そのほか" };
    return { subject: map[m[1]] || "そのほか", q: m[2] || text };
  };
  function fromWatch(text) {
    if (!text.startsWith("GR1\n")) throw new Error("時計の返事を読めません");
    let seen = []; try { const v = JSON.parse(localStorage.getItem(SEEN)); if (Array.isArray(v)) seen = v; } catch {}
    const known = new Set(seen), items = load(), before = items.length;
    for (const line of text.split("\n")) {
      const f = line.split("\t"), key = f[0] === "N" ? `N${f[2]}` : `U${f[1]}`;
      if (!(f[0] === "N" && f.length === 4 && f[1] && f[2]) && !(f[0] === "U" && f.length === 2 && f[1].trim()) || line.length > 500 || known.has(key)) continue;
      known.add(key);
      if (f[0] === "U") {
        items.push({ id: uid(), at: Date.now(), ok: 0, tokei: 1, subject: "そのほか", q: f[1], a: "" });
      } else if (f[3] === "2") {
        const qa = qaSubject(f[1]);
        items.push({ id: uid(), at: Date.now(), ok: 0, tokei: 1, subject: qa.subject, q: qa.q, a: f[2] });
      } else {
        const english = f[3] === "1";
        items.push({ id: uid(), at: Date.now(), ok: 0, tokei: 1, subject: english ? "英語" : "国語", q: english ? `「${f[1]}」を英語で？` : f[1] === f[2] ? `「${f[1]}」を書いてみよう` : `「${f[1]}」を漢字で？`, a: f[2] });
      }
    }
    const n = items.length - before; if (!n || !put(items)) return 0;
    try { localStorage.setItem(SEEN, JSON.stringify([...known].slice(-3000))); } catch {}
    if (box && !run && !form) home(); return n;
  }
  const drillSubject = s => {
    if (s === "歴史" || s === "地理" || s === "公民" || s === "社会") return "社会";
    if (s === "理科") return "理科";
    if (s === "国語") return "国語";
    if (s === "数学" || s === "算数" || s === "算数・数学") return "算数・数学";
    if (s === "英語") return "英語";
    return "そのほか";
  };
  function nextDay(days) {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime();
  }
  function addNote(row) {
    const { q, a } = row.card || row;
    if (!q || !a) return "答えのあるカードを入れてね";
    const items = load();
    let x = items.find(i => i.noteId === row.id || (i.q === q && i.a === a));
    if (x?.noteId) return x.subject + "に入っているよ";
    if (!x) {
      x = { id: uid(), at: Date.now(), ok: 0, tokei: 1, subject: drillSubject(row.subject), q, a };
      items.push(x);
    }
    x.noteId = row.id;
    x.due = nextDay(1);
    return put(items) ? x.subject + "に入れたよ" : "保存できませんでした";
  }
  /** Macサーバーが作った確認・【派生】問題を見直しへ取り込む（重複＆削除済みはスキップ） */
  function importDrills(drills) {
    if (!Array.isArray(drills) || !drills.length) return 0;
    let seen = []; try { const v = JSON.parse(localStorage.getItem(SEEN)); if (Array.isArray(v)) seen = v; } catch {}
    const known = new Set(seen), items = load(), before = items.length;
    for (const d of drills) {
      if (!d || typeof d !== "object") continue;
      const q = String(d.q || "").trim(), a = String(d.a || "").trim();
      if (!q || !a || q.length > 300 || a.length > 300) continue;
      const key = `D:${q}`;
      if (known.has(key) || items.some(x => x.noteId && x.q === q && x.a === a)) continue;
      known.add(key);
      items.push({ id: uid(), at: Date.now(), ok: 0, tokei: 1, subject: drillSubject(String(d.subject || "")), q, a });
    }
    const n = items.length - before;
    if (!n || !put(items)) return 0;
    try { localStorage.setItem(SEEN, JSON.stringify([...known].slice(-3000))); } catch {}
    if (box && !run && !form) home();
    return n;
  }
  function open() {
    if (box) return; box = document.createElement("dialog"); box.id = "minaosi"; box.setAttribute("aria-label", "見直し");
    box.addEventListener("close", () => { free(); box.remove(); box = run = form = null; document.querySelector(".minaosi-open")?.focus(); });
    box.addEventListener("change", event => { const el = event.target; if (el.type === "file" && el.files[0]) { crop(el.files[0], el.dataset.part); el.value = ""; } });
    document.body.append(box); home(); box.showModal();
  }
  document.addEventListener("click", event => {
    const b = event.target.closest("[data-minaosi]"); if (!b || b.closest(".minaosi-crop")) return; event.stopPropagation(); const what = b.dataset.minaosi;
    if (what === "open") open(); else if (!box) return;
    else if (what === "notes") window.openKaiwa(addNote, () => home(), () => start(BOX));
    else if (what === "close") box.close(); else if (what === "home") { if (form?.id && run) { form = null; card(); } else { form = null; home(); } }
    else if (what === "start") start(b.dataset.subject, Boolean(b.dataset.learned)); else if (what === "again") start(run.subject, run.old) ?? null;
    else if (what === "show") { run.open = true; card(); } else if (what === "yes") answer(true); else if (what === "no") answer(false);
    else if (what === "add") editor(); else if (what === "edit") editor(b.dataset.id); else if (what === "drop") drop();
    else if (what === "unphoto") { form[b.dataset.part] = {}; photoPart(b.dataset.part); }
  }, true);
  // Open above first-run and login dialogs without changing the user's setup.
  if (location.pathname === "/app/" && new URLSearchParams(location.search).get("kaiwa") === "1") {
    window.addEventListener("load", () => {
      open();
      window.openKaiwa(addNote, home, () => start(BOX));
    }, {once:true});
  }
  return { openButton, items: load, fromWatch, importDrills };
})();
