"use strict";
// 「今日の目標」と「できた目標」。
// ・決めるのは本人だけ。1日3つまで。決めなかった日・できなかった日は空白のままで、×は付けない
// ・「何時までに」を決めた目標だけ、間に合うころに声をかける（計算だけ。AIは使わない）。返事は「はじめる・あとで・きょうはやめる」
// ・上のカレンダーから、先の日の「やること」と「テスト・行事」を入れられる。テスト・行事は数に入れず、声もかけない
// ・残った分は次の日へ勝手に足さない ・新しいポイントは作らない（計れば、いつものポイントがたまる）
window.kimeta = (() => {
  const KEY = "kimeta-v1", MAX = 3, TIMES = [0, 10, 15, 20, 25, 30, 45];
  const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v?.list) ? v.list : []; } catch { return []; } };
  /** テスト・行事 { id, day, name, time } */
  const loadEvents = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v?.events) ? v.events : []; } catch { return []; } };
  const put = (list, events = loadEvents()) => { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, list, events })); return true; } catch { byId("announcer").textContent = "保存できませんでした。"; return false; } };
  const dayOf = plus => { const d = new Date(); return dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + plus, 12).getTime()); };
  let tomorrow = false;
  /** 計り終えた記録があれば、できた印をつける */
  function sync() {
    const list = load(); let changed = false;
    for (const x of list) {
      if (x.done || !x.run) continue;
      const r = state.records.find(r => r.id === x.run);
      if (r && x.minutes) { x.done = r.at; changed = true; }
    }
    if (changed) put(list);
    return list;
  }
  const noteOf = x => { const t = [x.minutes ? Number(x.minutes) + "分" : "", x.until ? escape(x.until) + "まで" : "", x.skip && !x.done ? "きょうはお休み" : ""].filter(Boolean).join("・"); return t && `<small>${t}</small>`; };
  const row = (x, today) => `<li class="kimeta-row${x.done ? " is-done" : ""}">
    ${today ? `<button type="button" class="kimeta-check" data-kimeta="check" data-id="${escape(x.id)}" aria-pressed="${Boolean(x.done)}" aria-label="${escape(x.name)}、できた">${x.done ? icon("check") : ""}</button>` : ""}
    <button type="button" class="kimeta-name" data-kimeta="edit" data-id="${escape(x.id)}"><strong>${escape(x.name)}</strong>${noteOf(x)}</button>
    ${today && !x.done ? button("kimeta", "はじめる", "primary kimeta-go", "play", `data-kimeta="start" data-id="${escape(x.id)}"`) : ""}</li>`;
  const eventsOf = day => loadEvents().filter(e => e.day === day).sort((a, b) => (a.time || "").localeCompare(b.time || ""));
  function card() {
    const day = dayOf(tomorrow ? 1 : 0), list = sync().filter(x => x.day === day);
    return `<section class="card kimeta" aria-label="目標"><div class="section-head"><h2>${tomorrow ? "あした" : "今日"}の目標</h2>
      <div class="kimeta-days" role="group" aria-label="日を選ぶ"><button type="button" data-kimeta="today" aria-pressed="${!tomorrow}">きょう</button><button type="button" data-kimeta="tomorrow" aria-pressed="${tomorrow}">あした</button></div></div>
      ${eventsOf(day).map(e => `<p class="kimeta-event">${icon("calendar")}<span>${e.time ? escape(e.time) + "　" : ""}${escape(e.name)}</span></p>`).join("")}
      ${list.length ? `<ul>${list.map(x => row(x, !tomorrow)).join("")}</ul>` : `<p class="hint">${tomorrow ? "あした" : "きょう"}は、なにをやる？</p>`}
      ${list.length < MAX ? button("kimeta", "決める", "secondary", "plus", 'data-kimeta="add"') : ""}</section>`;
  }
  /** 下のメニューの「タイマー」に付ける、今日の残りの数 */
  function badge() {
    const day = dayOf(0), n = sync().filter(x => x.day === day && !x.done && !x.skip).length;
    return n ? `<b class="kimeta-badge"><span class="sr-only">今日の目標、あと</span>${n}</b>` : "";
  }
  /** 記録のページ：7日分の丸と、今月「決めて、やれた」数 */
  function weekCard() {
    const list = sync(), days = Array.from({ length: 7 }, (_, i) => dayOf(i - 6)), month = days[6].slice(0, 7);
    const count = list.filter(x => x.done && x.day.startsWith(month)).length;
    return `<section class="card kimeta-week" aria-label="できた目標"><div class="section-head"><h2>できた目標</h2><strong>今月 ${count}<small> 回</small></strong></div>
      <ol>${days.map(day => { const n = list.filter(x => x.day === day && x.done).length, [y, m, d] = day.split("-").map(Number); return `<li><small>${weekdays[(new Date(y, m - 1, d).getDay() + 6) % 7]}</small><i class="${n ? "is-done" : ""}">${n || ""}</i><span class="sr-only">${m}月${d}日 ${n ? n + "つできた" : ""}</span></li>`; }).join("")}</ol></section>`;
  }
  const noon = day => { const [y, m, d] = day.split("-").map(Number); return new Date(y, m - 1, d, 12); };
  const dayName = day => { const d = noon(day); return day === dayOf(0) ? "きょう" : day === dayOf(1) ? "あした" : `${d.getMonth() + 1}月${d.getDate()}日`; };
  const isPast = day => noon(day) < noon(dayOf(0));
  const toInput = day => day.split("-").map(n => n.padStart(2, "0")).join("-"), fromInput = v => v.split("-").map(Number).join("-");
  /** 入れる・直す。day＝新しく入れる日、kind＝"goal"（やること）か "event"（テスト・行事）、pick＝どちらか選べる・日を変えられる（カレンダーから） */
  function editor({ id, day = dayOf(tomorrow ? 1 : 0), kind = "goal", pick = false } = {}) {
    const item = (kind === "event" ? loadEvents() : load()).find(x => x.id === id), box = document.createElement("dialog"); box.className = "kimeta-editor"; box.setAttribute("aria-label", "自分で決める");
    day = item?.day ?? day; const isNew = !item;
    const tabs = pick && isNew ? `<div class="kimeta-days kimeta-kind">${[["goal", "やること"], ["event", "テスト・行事"]].map(([k, t]) => `<label><input type="radio" name="kind" value="${k}"${k === kind ? " checked" : ""}><span>${t}</span></label>`).join("")}</div>` : "";
    box.innerHTML = `<form method="dialog"><h2></h2>${tabs}<label><span data-label></span><textarea name="name" rows="3" maxlength="40" required autocomplete="off">${escape(item?.name ?? "")}</textarea></label>
      <div data-only="goal"><fieldset><legend>どのくらい？</legend><div class="kimeta-times">${TIMES.map(t => `<label><input type="radio" name="minutes" value="${t}"${(item?.minutes ?? 0) === t ? " checked" : ""}><span>${t ? t + "分" : "決めない"}</span></label>`).join("")}</div></fieldset></div>
      <label data-only="goal">何時までに？<small>（決めなくてもいいよ。決めると、そのころ声をかけるね）</small><input type="time" name="until" value="${escape(item?.until ?? "")}"></label>
      <label data-only="event">何時から？<small>（決めなくてもいいよ）</small><input type="time" name="time" value="${escape(item?.time ?? "")}"></label>
      ${pick && !isNew ? `<label>日にち<input type="date" name="day" required min="${toInput(dayOf(0))}" value="${toInput(day)}"></label>` : ""}
      <p class="hint" role="alert" hidden></p>
      <div class="actions"><button type="submit" class="primary" value="ok">これにする</button><button type="button" class="secondary" data-kimeta="close">もどる</button></div>${item ? '<button type="button" class="plain" data-kimeta="drop">やっぱり、やめる</button>' : ""}</form>`;
    const form = box.querySelector("form"), warn = box.querySelector("[role=alert]");
    const show = () => {
      box.querySelector("h2").textContent = kind === "event" ? `${dayName(day)}の、テスト・行事` : `${dayName(day)}、なにをやる？`;
      box.querySelector("[data-label]").textContent = kind === "event" ? "なまえ" : "やること"; form.elements.name.placeholder = kind === "event" ? "期末テスト" : "数学ワーク 40〜43ページ";
      box.querySelectorAll("[data-only]").forEach(el => { el.hidden = el.dataset.only !== kind; }); warn.hidden = true;
    };
    form.addEventListener("change", event => { if (event.target.name === "kind") { kind = event.target.value; show(); } });
    form.addEventListener("submit", event => {
      event.preventDefault(); const f = new FormData(form), name = f.get("name").replace(/\s+/g, " ").trim(); if (!name) return;
      const to = f.get("day") ? fromInput(f.get("day")) : day, list = load(), events = loadEvents();
      if (kind === "event") {
        const at = events.find(x => x.id === item?.id), v = { day: to, name, time: f.get("time") || "" };
        if (at) Object.assign(at, v); else events.push({ id: uid(), ...v });
      } else {
        const at = list.find(x => x.id === item?.id), minutes = Number(f.get("minutes")), until = f.get("until") || "";
        if (list.filter(x => x.day === to && x.id !== item?.id).length >= MAX) { warn.textContent = `${dayName(to)}は、もう${MAX}つ決めてあるよ。`; warn.hidden = false; return; }
        if (at) { if (at.until !== until || at.minutes !== minutes || at.day !== to) Object.assign(at, { asked: null, again: null, told: null, skip: null }); Object.assign(at, { name, minutes, until, day: to }); }
        else list.push({ id: uid(), day: to, name, minutes, until, at: Date.now(), done: null });
      }
      if (put(list, events)) { if (pick) lookAt(to); box.close(); changed(); }
    });
    box.addEventListener("click", event => {
      if (!event.target.closest('[data-kimeta="drop"]')) return;
      const rest = x => x.id !== item.id; if (kind === "event" ? put(load(), loadEvents().filter(rest)) : put(load().filter(rest))) { box.close(); changed(); }
    });
    box.addEventListener("close", () => box.remove()); show(); document.body.append(box); box.showModal();
  }
  // ── カレンダー（上の、お知らせの横のボタン）──
  let month = null, picked = null;                          // 見ている月の1日と、選んでいる日
  const calendarButton = () => button("kimeta", "", "kimeta-calendar-open", "calendar", 'data-kimeta="calendar" aria-label="カレンダー" title="カレンダー"');
  const lookAt = day => { picked = day; const d = noon(day); month = new Date(d.getFullYear(), d.getMonth(), 1, 12); };
  const changed = () => { render(); drawCalendar(); };
  /** マスの中に書く予定。少ない日は長く、多い日は1行ずつ */
  const chips = (ev, goals) => {
    const all = [...ev.map(x => ["is-event", x]), ...goals.map(x => [x.done ? "is-done" : "", x])], shown = all.slice(0, all.length > 4 ? 3 : 4), lines = [4, 4, 2, 1, 1][shown.length];
    return shown.map(([cls, x]) => `<em class="${cls}" style="-webkit-line-clamp:${lines}">${escape(x.name)}</em>`).join("") + (all.length > shown.length ? `<small>ほか${all.length - shown.length}</small>` : "");
  };
  function drawCalendar() {
    const box = byId("kimeta-calendar"); if (!box) return;
    const y = month.getFullYear(), m = month.getMonth(), list = sync(), events = loadEvents(), today = dayOf(0), cells = [];
    for (let i = (month.getDay() + 6) % 7; i--;) cells.push("<span></span>");
    for (let d = 1, n = new Date(y, m + 1, 0).getDate(); d <= n; d++) {
      const day = `${y}-${m + 1}-${d}`, goals = list.filter(x => x.day === day), ev = events.filter(x => x.day === day);
      cells.push(`<button type="button" data-kimeta="day" data-day="${day}" aria-pressed="${day === picked}"${day === today ? ' aria-current="date"' : ""} aria-label="${m + 1}月${d}日${ev.map(e => "、" + escape(e.name)).join("")}${goals.length ? `、やること${goals.length}つ` : ""}"><b>${d}</b>${chips(ev, goals)}</button>`);
    }
    const goals = list.filter(x => x.day === picked), ev = eventsOf(picked), past = isPast(picked), d = noon(picked);
    const line = (x, kind) => { const inner = kind === "event" ? `${icon("calendar")}<strong>${escape(x.name)}</strong>${x.time ? `<small>${escape(x.time)}から</small>` : ""}` : `<u class="${x.done ? "is-done" : ""}">${x.done ? icon("check") : ""}</u><strong>${escape(x.name)}</strong>${noteOf(x)}`;
      return `<li>${past || x.done ? `<div class="kimeta-line">${inner}</div>` : `<button type="button" class="kimeta-line" data-kimeta="edit" data-pick="1" data-kind="${kind}" data-id="${escape(x.id)}">${inner}</button>`}</li>`; };
    box.innerHTML = `<div class="kimeta-month">${button("kimeta", "", "icon-button", "back", 'data-kimeta="month" data-step="-1" aria-label="前の月"')}<h2>${y}年${m + 1}月</h2>${button("kimeta", "", "icon-button kimeta-next", "back", 'data-kimeta="month" data-step="1" aria-label="次の月"')}${button("kimeta", "", "icon-button", "close", 'data-kimeta="close" aria-label="とじる"')}</div>
      <div class="kimeta-week-names">${weekdays.map(w => `<small>${w}</small>`).join("")}</div><div class="kimeta-grid">${cells.join("")}</div>
      <section aria-live="polite"><h3>${d.getMonth() + 1}月${d.getDate()}日（${weekdays[(d.getDay() + 6) % 7]}）${picked === today ? "きょう" : ""}</h3>
      ${ev.length || goals.length ? `<ul>${ev.map(x => line(x, "event")).join("")}${goals.map(x => line(x, "goal")).join("")}</ul>` : `<p class="hint">${past ? "この日は、なにも入っていないよ。" : "まだ、なにも入っていないよ。"}</p>`}
      ${past ? "" : button("kimeta", "予定を入れる", "primary", "plus", `data-kimeta="add" data-pick="1" data-day="${picked}"`)}</section>`;
  }
  function openCalendar() {
    if (byId("kimeta-calendar")) return; lookAt(dayOf(0));
    const box = document.createElement("dialog"); box.id = "kimeta-calendar"; box.setAttribute("aria-label", "カレンダー");
    box.addEventListener("click", event => { if (event.target === box) box.close(); }); box.addEventListener("close", () => { box.remove(); document.querySelector(".kimeta-calendar-open")?.focus(); });
    document.body.append(box); drawCalendar(); box.showModal();
  }
  function start(id) {
    const list = load(), x = list.find(x => x.id === id); if (!x || state.presetRun || state.stopwatch) return;
    const run = uid(), now = Date.now(); x.run = run; x.skip = null; x.asked = now; x.again = null; if (!put(list)) return;
    if (x.minutes) state.presetRun = { id: run, timeKind: "study", preset: { id: "kimeta", name: x.name, work: x.minutes, rest: 0 }, phase: "work", span: x.minutes * minute, end: now + x.minutes * minute, paused: null };
    else state.stopwatch = { id: run, timeKind: "study", since: now, elapsed: 0 };
    navigate("timer"); syncSessionBgm({ retry: true }); commitAndRender();
  }
  // ── 声かけ ──
  const EARLY = 5 * 60000, LATER = 10 * 60000, LEAD = 15;   // 分数を決めていない目標は、15分前に
  const clock = at => { const d = new Date(at); return d.getHours() + ":" + String(d.getMinutes()).padStart(2, "0"); };
  const untilAt = x => { const [h, m] = x.until.split(":").map(Number), d = new Date(); d.setHours(h, m, 0, 0); return d.getTime(); };
  /** いま声をかける目標。後ろの目標の時間もあけて「間に合う最後の時刻」を出す */
  function due(now) {
    const day = dayOf(0), list = sync().filter(x => x.day === day && x.until && !x.done && !x.skip).map(x => ({ x, end: untilAt(x) })).filter(t => t.end > now).sort((a, b) => b.end - a.end);
    let limit = Infinity;
    for (const t of list) { t.start = Math.min(t.end, limit) - (t.x.minutes || LEAD) * minute; limit = t.start; }
    return list.reverse().find(({ x, start }) => x.again ? now >= x.again : !x.asked && now >= start - EARLY)?.x;
  }
  function call() {
    const now = Date.now(), old = byId("kimeta-call"), busy = state.presetRun || state.stopwatch || document.querySelector("dialog[open]");
    const x = busy ? null : due(now);
    if (!x) { old?.remove(); return; }
    const text = x.minutes ? `いま始めると、${clock(now + x.minutes * minute)}に終わるよ。` : `${x.until}までって決めたね。`;
    if (old?.dataset.id === x.id) { const p = old.querySelector("p"); if (p.textContent !== text) p.textContent = text; return; }
    old?.remove();
    const box = document.createElement("section"); box.id = "kimeta-call"; box.dataset.id = x.id; box.setAttribute("role", "status");
    box.innerHTML = `<strong>${escape(x.name)}、そろそろ始める？</strong><p>${escape(text)}</p><div>${button("kimeta", "はじめる", "primary", "play", `data-kimeta="start" data-id="${escape(x.id)}"`)}${x.again ? "" : button("kimeta", "あとで", "secondary", "", `data-kimeta="later" data-id="${escape(x.id)}"`)}${button("kimeta", "きょうはやめる", "plain", "", `data-kimeta="skip" data-id="${escape(x.id)}"`)}</div>`;
    document.body.append(box);
    const turn = x.again ? 2 : 1;
    if ((x.told || 0) < turn) {
      const list = load(), at = list.find(y => y.id === x.id); at.told = turn; put(list);
      if (document.hidden && globalThis.Notification?.permission === "granted" && navigator.serviceWorker) showRoutineNotification(`${x.name}、そろそろ始める？`, "kimeta-" + x.id).catch(() => {});
    }
  }
  function answer(id, what) {
    const list = load(), x = list.find(x => x.id === id); if (!x) return;
    Object.assign(x, what === "later" ? { asked: Date.now(), again: Date.now() + LATER } : { asked: Date.now(), again: null, skip: Date.now() });
    if (put(list)) { call(); render(); }
  }
  addEventListener("load", () => setInterval(call, 1000));
  document.addEventListener("click", event => {
    const b = event.target.closest("[data-kimeta]"); if (!b) return;
    const what = b.dataset.kimeta, id = b.dataset.id; if (what === "drop") return;
    event.stopPropagation();
    if (what === "today" || what === "tomorrow") { tomorrow = what === "tomorrow"; render(); }
    else if (what === "add") editor({ day: b.dataset.day, pick: Boolean(b.dataset.pick), kind: b.dataset.pick && load().filter(x => x.day === b.dataset.day).length >= MAX ? "event" : "goal" });
    else if (what === "edit") editor({ id, kind: b.dataset.kind, pick: Boolean(b.dataset.pick) });
    else if (what === "calendar") openCalendar(); else if (what === "day") { picked = b.dataset.day; drawCalendar(); document.querySelector(`#kimeta-calendar [data-day="${picked}"]`)?.focus({ preventScroll: true }); }
    else if (what === "month") { month = new Date(month.getFullYear(), month.getMonth() + Number(b.dataset.step), 1, 12); picked = dateKey(month.getTime()); if (dayOf(0).startsWith(`${month.getFullYear()}-${month.getMonth() + 1}-`)) picked = dayOf(0); drawCalendar(); document.querySelector(`#kimeta-calendar [data-step="${b.dataset.step}"]`)?.focus({ preventScroll: true }); }
    else if (what === "start") { start(id); call(); } else if (what === "later" || what === "skip") answer(id, what);
    else if (what === "close") b.closest("dialog").close();
    else if (what === "check") { const list = load(), x = list.find(x => x.id === id); if (!x) return; if (x.done) { x.done = null; x.run = null; } else x.done = Date.now(); if (put(list)) render(); }
  }, true);
  // ── 時計とのやりとり（形は kateikyoushi/tokei/app_gakushu/plans.hpp と同じ）。送り方は、時計とつなぐ側が決める ──
  const watchId = id => { let h = 2166136261; for (const b of new TextEncoder().encode(id)) h = Math.imul(h ^ b, 16777619) >>> 0; return h || 1; };
  const flat = name => { let t = name.replace(/[\t\r\n]/g, " "); while (new TextEncoder().encode(t).length > 120) t = [...t].slice(0, -1).join(""); return t; };
  /** 今日とあしたの目標を、時計へ送る文字にする */
  const forWatch = () => "GP1\n" + sync().filter(x => x.day === dayOf(0) || x.day === dayOf(1)).map(x => { const [y, m, d] = x.day.split("-"); return [watchId(x.id), flat(x.name), x.minutes || 0, x.until ? x.until.padStart(5, "0") : "", `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`, x.done ? 1 : 0, x.skip ? 1 : 0].join("\t") + "\n"; }).join("");
  /** 時計から返ってきた「できた」を付ける。戻り値は付けた数。計った時間とポイントは、今までのタイマーの同期が受け持つ */
  function fromWatch(text) {
    if (!text.startsWith("GR1\n")) throw new Error("時計の返事を読めません"); const list = load(); let n = 0;
    for (const line of text.split("\n")) { const [kind, id, at] = line.split("\t"); if (kind !== "D") continue; const x = list.find(x => String(watchId(x.id)) === id), t = Number(at); if (!x || x.done || !Number.isSafeInteger(t) || t <= 0) continue; const u = new Date(t * 1000); x.done = new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate(), u.getUTCHours(), u.getUTCMinutes(), u.getUTCSeconds()).getTime(); n++; }
    if (n && put(list)) render(); minaosi.fromWatch(text); return n;
  }
  window.addEventListener("storage", event => { if (event.key === KEY) changed(); });
  return { card, calendarButton, badge, weekCard, list: sync, forWatch, fromWatch };
})();
