"use strict";
// うさぽんルームから、記録・コイン・お部屋を引き継ぐ。もとの記録は読むだけで、1文字も変えない。
// ・同じブラウザなら、ボタン1つで写す ・ホーム画面のアプリどうしなど、保存場所が別のときはファイルで運ぶ
// ・全体の引き継ぎは1回。あとから記録だけ追加できる。先に学習アプリで使った記録があっても、消さずに合わせる
window.gakushuHikkoshi = (() => {
  const STATE = "mikke.prototype.v1", DONE = "hikkoshi-v1", LATER = "hikkoshi-later-v1";
  const POND = ["usapon-pond-v1", "usapon-pond-v1-more", "usapon-pond-howto-v1"];
  const PLAIN = ["minaosi-tokei-v1", "mikke-timer-bgm", "kesa-log-v1", "usapon-hakoniwa-v1", "usapon-hakoniwa-rooms-v1", ...POND, "mikke.notice.seen"];
  const STORES = [["mikke-routine-videos", "videos"], ["mikke-timer-audio", "tracks", "id"], ["mikke-my-characters", "assets"]];
  // 動いている途中の計測と、前の時計とのつながりは、もとのアプリのもの。持ってくると二重に数えてしまう
  const LEAVE = ["watch", "clockCatalogDirty", "presetRun", "stopwatch", "routineRun"];
  const obj = v => Boolean(v) && typeof v === "object" && !Array.isArray(v);
  const parse = raw => { try { const v = JSON.parse(raw); return obj(v) ? v : null; } catch { return null; } };
  const moto = gakushuHokan.moto;
  const done = () => parse(localStorage.getItem(DONE));
  const motoState = () => { const s = parse(moto.get(STATE)); return s?.settings?.introduced && Array.isArray(s.records) ? s : null; };
  // 本体の pointBalance と同じ数え方（あちらは開いている記録しか数えられない）
  const points = s => s.records.reduce((n, r) => n + (r.points || 0), 0) - [...goods, ...hakoGoods].reduce((n, x) => n + (s.shop?.owned?.includes(x.id) ? x.price : 0), 0) - hakoniwaRooms.spent(s.shop?.owned);

  /** 2つの記録を合わせる。同じ番号の記録・持ち物は1つと数える */
  function merge(own, from) {
    const out = structuredClone(from);
    for (const k of LEAVE) delete out[k];
    out.presetRun = out.stopwatch = out.routineRun = null;
    out.settings = { ...out.settings };
    for (const k of ["watchLink", "kinakoMode", "kinakoUnlocked", "ohagiPhone"]) delete out.settings[k];
    if (!obj(own)) return out;
    for (const k of ["records", "routines", "presets", "videos"]) {
      const kept = new Map((Array.isArray(out[k]) ? out[k] : []).map(x => [x.id, x]));
      for (const x of Array.isArray(own[k]) ? own[k] : []) if (!kept.has(x.id)) kept.set(x.id, x);
      out[k] = [...kept.values()];
    }
    out.shop = { ...out.shop, owned: [...new Set([...(out.shop?.owned ?? []), ...(own.shop?.owned ?? [])])] };
    // 途中の計測が動いていたら、学習アプリのほうを残す
    for (const k of ["presetRun", "stopwatch", "routineRun"]) out[k] = own[k] ?? null;
    return out;
  }
  const putRows = ([name, store, keyPath], rows) => new Promise((ok, no) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(store, keyPath ? { keyPath } : undefined);
    request.onerror = () => no(request.error);
    request.onblocked = () => no(Error("別の画面で開いています"));
    request.onsuccess = () => {
      const db = request.result, tx = db.transaction(store, "readwrite"), box = tx.objectStore(store);
      for (const [id, value] of rows) keyPath ? box.put(value) : box.put(value, id);
      tx.oncomplete = () => { db.close(); ok(); };
      tx.onabort = () => { db.close(); no(tx.error ?? Error("保存できませんでした")); };
    };
  });
  /** 同じブラウザのうさぽんルームから写す。失敗したら学習アプリを元に戻す */
  async function copy() {
    if (done()) throw Error("もう引き継いであるよ。");
    if (!motoState()) throw Error("このブラウザには、うさぽんルームの記録が見つからなかったよ。");
    const missed = [];
    for (const spec of STORES) {
      let rows = [];
      try { rows = await moto.rows(spec[0], spec[1]); } catch { missed.push("動画やBGMの一部"); }
      for (const row of rows) {
        try { await putRows(spec, [row]); }
        catch { missed.push(row[1]?.name || "名前のないファイル"); }
      }
    }
    // 大きなファイルを写している間に進んだ分も入るよう、記録は最後にもう一度読む
    const from = motoState();
    if (!from) throw Error("うさぽんルームの記録を読めなかったよ。");
    const before = [STATE, DONE, ...PLAIN].map(k => [k, localStorage.getItem(k)]);
    const next = merge(parse(localStorage.getItem(STATE)), from);
    try {
      localStorage.setItem(STATE, JSON.stringify(next));
      for (const k of PLAIN) { const v = moto.get(k); if (v !== null) localStorage.setItem(k, v); }
      localStorage.setItem(DONE, JSON.stringify({ at: Date.now(), records: from.records.length, points: points(from) }));
    } catch {
      for (const [k, v] of before) v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
      throw Error("空きが足りなくて写せなかったよ。うさぽんルームの記録はそのままです。");
    }
    gakushuHokan.freeze();
    return { records: next.records.length, points: points(next), missed: [...new Set(missed)] };
  }
  async function saveFile() {
    const data = JSON.parse(await (await roomMigration.exportFile()).text());
    if (data.omitted.length && !confirm("容量や形式のため写真・音楽など " + data.omitted.length + " 件は含められません。残りを保存しますか？")) return;
    delete data.profile; data.gakushu = { [STATE]: JSON.stringify(merge(null, parse(localStorage.getItem(STATE)))) };
    for (const k of PLAIN) { const v = localStorage.getItem(k); if (v !== null) data.gakushu[k] = v; }
    const file = new File([JSON.stringify(data)], "usapon-gakushu-hikkoshi.txt", { type: "text/plain" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file); link.download = "usapon-gakushu-hikkoshi.txt";
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (error) { if (error.name === "AbortError") return; }
    }
    link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  }
  async function readFile(file) {
    if (done()) throw Error("もう引き継いであるよ。");
    const raw = await file.text(), all = parse(raw);
    if (!all) throw Error("このファイルではないみたい。「usapon-gakushu-hikkoshi」をえらんでね。");
    const extra = obj(all.gakushu) ? all.gakushu : {}, whole = parse(extra[STATE]);
    for (const key of ["minaosi-v1", "kimeta-v1"]) {
      if (all.extra?.[key] && localStorage.getItem(key) && localStorage.getItem(key) !== JSON.stringify(all.extra[key]))
        throw Error("この端末にはすでに小テストか予定があります。上書きせずに止めました。");
    }
    const before = localStorage.getItem(STATE), missed = await roomMigration.restore(raw);
    // 前の形のファイル（gakushu の欄がない）なら、本体が読みこんだ分だけを使う
    const now = whole?.settings?.introduced && Array.isArray(whole.records) ? whole : parse(localStorage.getItem(STATE)), next = merge(parse(before), now);
    try { localStorage.setItem(STATE, JSON.stringify(next)); for (const k of PLAIN) if (typeof extra[k] === "string") localStorage.setItem(k, extra[k]); localStorage.setItem(DONE, JSON.stringify({ at: Date.now(), records: now.records.length, points: points(now) })); }
    catch { throw Error("空きが足りなくて、最後まで写せなかったよ。"); }
    gakushuHokan.freeze();
    return { records: next.records.length, points: points(next), missed };
  }

  // 再取り込みは記録だけ。restore はお部屋やメディアにも書き込むため呼ばない。
  function appendRecords(source) {
    if (!done()) throw Error("先に引き継ぎをしてね。");
    const before = localStorage.getItem(STATE), own = parse(before);
    if (!Array.isArray(own?.records) || !source?.settings?.introduced ||
        !Array.isArray(source.records)) throw Error("記録を読み込めませんでした。");
    const name = String(source.settings.name || "").trim();
    const current = String(own.settings?.name || "").trim();
    if (name && current && name !== current)
      throw Error("名前が違うよ。今の記録は変更していません。");
    const seen = new Set(own.records.map(x => x.id));
    const add = [];
    for (const row of source.records) {
      if (!row?.id || !Number.isFinite(row.at) || !Number.isFinite(new Date(row.at).getTime()) ||
          (row.points != null && !Number.isFinite(row.points))) throw Error("記録の形式を確認してね。");
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      add.push(row);
    }
    if (!add.length) throw Error("新しく追加する記録はないよ。今の記録はそのままです。");
    add.sort((a,b) => a.at - b.at);
    const range = [dateLabel(add[0].at), dateLabel(add.at(-1).at)].join(" 〜 ");
    const pt = add.reduce((n,x) => n + (x.points || 0), 0);
    if (!confirm(`${name || "うさぽんルーム"}の記録を${add.length}件（${pt} pt）追加しますか？\n${range}\n同じ番号の記録は飛ばします。今のお部屋や設定は変わりません。`)) return;
    if (localStorage.getItem(STATE) !== before) throw Error("記録が更新されました。もう一度選んでね。");
    own.records = own.records.concat(add).sort((a,b) => a.at - b.at);
    const value = JSON.stringify(own);
    try {
      localStorage.setItem(STATE, value);
      if (localStorage.getItem(STATE) !== value) throw Error();
    } catch { throw Error("保存できませんでした。空き容量を確認してね。"); }
    gakushuHokan.freeze();
    return { added:add.length, records:own.records.length, points:points(own), missed:[] };
  }

  /* ---------- 画面 ---------- */
  const finished = r => `<h2>${r.added ? "記録を" + r.added + "件追加したよ" : "引き継いだよ"}</h2><p>きろく ${r.records}こ、コイン ${r.points} pt。</p>${r.missed.length ? `<p class="hint">うつせなかったもの：${escape(r.missed.join("、"))}</p>` : ""}
    <p class="hint">うさぽんルームの記録も、そのまま残っているよ。</p><div class="actions" style="margin-top:18px"><button type="button" class="primary" data-hikkoshi="reload">はじめる</button></div>`;
  function ask() {
    const from = motoState(), box = document.createElement("dialog");
    box.id = "hikkoshi"; box.setAttribute("aria-label", "うさぽんルームからの引き継ぎ");
    box.innerHTML = `<h2>うさぽんルームから<wbr>引き継ぐ？</h2><p>きろく ${from.records.length}こ、コイン ${points(from)} pt、おへやや釣った子も、いっしょに来るよ。</p>
      <p class="hint">うさぽんルームは、今のまま変わりません。このあと、コインはアプリごとに別々にたまります。</p>
      <p role="status" class="hint" data-hikkoshi-status></p>
      <div class="actions" style="margin-top:18px"><button type="button" class="primary" data-hikkoshi="copy">引き継ぐ</button><button type="button" class="plain" data-hikkoshi="later">あとで</button></div>`;
    box.addEventListener("cancel", event => { if (box.dataset.busy) event.preventDefault(); });
    box.addEventListener("close", () => box.remove());
    document.body.append(box); box.showModal();
  }
  const HOW = "自宅版は左上のリボン →「うさぽんルームからの引き継ぎ」→「引っ越しファイルを作る」。うさぽんルームの左上のリボン →「学習アプリへ引き継ぐ」で作ったファイルを、えらんでね。";
  const introMarkup = () => done() ? "" : `<div class="hikkoshi-intro"><study-offline class="hint"></study-offline><label class="plain">学習アプリ・うさぽんルームから引き継ぐ<input type="file" accept=".txt,text/plain" data-hikkoshi-file></label><p class="hint">${HOW}</p><p role="status" class="hint" data-hikkoshi-status></p></div>`;
  function settingsMarkup() {
    const d = done();
    return `<study-offline class="hint"></study-offline><details class="routine-option"><summary>うさぽんルームからの引き継ぎ</summary>${d
      ? `<p class="hint">引き継ぎずみ（初回のきろく ${Number(d.records) || 0}こ、コイン ${Number(d.points) || 0} pt）</p>
        <label class="plain">最新ファイルから記録を追加<input type="file" accept=".txt,text/plain" data-add-records></label>
        ${motoState() ? '<button type="button" class="plain" data-hikkoshi="add-records">このブラウザから記録を追加</button>' : ""}
        <p class="hint">まだ入っていない記録だけを追加するよ。お部屋や設定はそのまま。 ${HOW}</p>`
      : `${motoState() ? '<button type="button" class="plain" data-hikkoshi="ask">このブラウザのうさぽんルームから引き継ぐ</button>' : ""}
        <label class="plain">引っ越しファイルから引き継ぐ<input type="file" accept=".txt,text/plain" data-hikkoshi-file></label><p class="hint">${HOW}</p>`}
      <button type="button" class="plain" data-hikkoshi="file">引っ越しファイルを作る</button><p role="status" class="hint" data-hikkoshi-status></p></details>`;
  }
  async function run(from, job) {
    const box = from.closest("dialog"), status = from.closest("details, dialog").querySelector("[data-hikkoshi-status]");
    if (box.dataset.busy) return;
    box.dataset.busy = "1"; status.textContent = "うつしているよ…";
    try { const r = await job(); if (r) box.innerHTML = finished(r); else status.textContent = ""; }
    catch (error) { status.textContent = error.message || "うつせませんでした。"; }
    finally { delete box.dataset.busy; }
  }
  document.addEventListener("click", event => {
    const b = event.target.closest("[data-hikkoshi]"); if (!b) return;
    event.preventDefault(); event.stopPropagation();
    const what = b.dataset.hikkoshi, box = b.closest("dialog");
    if (what === "add-records") run(b, () => appendRecords(motoState()));
    else if (what === "copy") run(b, copy);
    else if (what === "file") run(b, saveFile);
    else if (what === "ask") ask();
    else if (what === "later") { if (!box.dataset.busy) { localStorage.setItem(LATER, "1"); box.close(); } }
    else if (what === "reload") location.reload();
  }, true);
  document.addEventListener("change", event => {
    const input = event.target;
    if (!input.matches?.("[data-hikkoshi-file],[data-add-records]") || !input.files[0]) return;
    const file = input.files[0];
    input.value = "";
    run(input, async () => input.hasAttribute("data-add-records")
      ? appendRecords(roomMigration.recordsSource(await file.text())) : readFile(file));
  });
  // 引き継ぎがすんだ箱を Esc などで閉じても、古い画面のまま使い続けないように
  document.addEventListener("close", event => { if (event.target.querySelector?.('[data-hikkoshi="reload"]')) location.reload(); }, true);
  const start = () => { if (!done() && motoState() && localStorage.getItem(LATER) === null) ask(); };
  return { start, settingsMarkup, introMarkup, copy, merge };
})();
