"use strict";
// スタディプランナー（「今日の目標」と「できた目標」＋ごほうびシール帳＋時計同期）。
// ・決めるのは本人だけ。1日3つまで。決めなかった日・できなかった日は空白のままで、×は付けない
// ・「何時までに」を決めた目標だけ、間に合うころに声をかける（計算だけ。AIは使わない）。返事は「はじめる・あとで・きょうはやめる」
// ・上のカレンダーから、先の日の「やること」と「テスト・行事」を入れられる。テスト・行事は数に入れず、声もかけない
// ・できたら、かわいいごほうびシールをぺたっ！お気に入りのシールも選べるよ
// ・残った分は次の日へ勝手に足さない ・新しいポイントは作らない（計れば、いつものポイントがたまる）
window.kimeta = (() => {
  const KEY = "kimeta-v1", MAX = 3, TIMES = [0, 10, 15, 20, 25, 30, 45];
  const SUBJECTS = [
    ["国語", "kokugo"],
    ["数学", "sugaku"],
    ["英語", "eigo"],
    ["理科", "rika"],
    ["社会", "shakai"],
    ["そのほか", "other"],
  ];
  const SUBJ_KEY = Object.fromEntries(SUBJECTS);
  const MOODS = [
    ["happy", "😊", "いいかんじ"],
    ["ok", "🙂", "ふつう"],
    ["tired", "😴", "ちょっとねむい"],
  ];
  const DEFAULT_WATCH = "http://192.168.0.13";
  const DEFAULT_MAC = "http://192.168.0.5:8080";

  const STICKERS = [
    ["hanamaru", "はなまる", '<circle cx="24" cy="24" r="19" fill="#fff0f4"/><path d="M24 10c3-4 9-2 8 3 5-2 9 3 5 7 5 2 4 9-1 9 2 5-4 9-8 5-3 5-9 3-8-2-5 2-9-3-5-7-5-2-4-9 1-9-2-5 4-9 8-5z" fill="#ff9eb5"/><circle cx="24" cy="24" r="11" fill="#fff" stroke="#f06283" stroke-width="2.4"/><path d="M24 24c0-2.5 2.4-3.8 4.4-2.5 2.4 1.5 1.8 5.2-.9 6.2-3.4 1.2-6.7-1.6-6.2-5.2.6-4.2 5.4-6.4 9.2-4.2" fill="none" stroke="#f06283" stroke-width="2.3" stroke-linecap="round"/>'],
    ["star", "きらきら星", '<circle cx="24" cy="24" r="19" fill="#fff9e2"/><path d="M24 8l4.5 9.2 10.1 1.4-7.3 7.1 1.7 10.1L24 31l-9 4.8 1.7-10.1-7.3-7.1 10.1-1.4z" fill="#ffd966" stroke="#e2a530" stroke-width="2" stroke-linejoin="round"/><circle cx="20" cy="23.5" r="1.5" fill="#5e4326"/><circle cx="28" cy="23.5" r="1.5" fill="#5e4326"/><circle cx="17.5" cy="26" r="2" fill="#ffa8b8" opacity=".75"/><circle cx="30.5" cy="26" r="2" fill="#ffa8b8" opacity=".75"/><path d="M21.5 26.8c1.4 1.3 3.6 1.3 5 0" fill="none" stroke="#5e4326" stroke-width="1.6" stroke-linecap="round"/>'],
    ["usagi", "うさぽん", '<circle cx="24" cy="24" r="19" fill="#fdf0f6"/><ellipse cx="18" cy="14" rx="4.2" ry="9" transform="rotate(-10 18 14)" fill="#fff" stroke="#d9b8c8" stroke-width="2"/><ellipse cx="30" cy="14" rx="4.2" ry="9" transform="rotate(10 30 14)" fill="#fff" stroke="#d9b8c8" stroke-width="2"/><ellipse cx="18" cy="14.5" rx="2" ry="5.5" transform="rotate(-10 18 14.5)" fill="#ffbfd1"/><ellipse cx="30" cy="14.5" rx="2" ry="5.5" transform="rotate(10 30 14.5)" fill="#ffbfd1"/><circle cx="24" cy="28" r="11" fill="#fff" stroke="#d9b8c8" stroke-width="2"/><circle cx="19.5" cy="27.5" r="1.5" fill="#5c433b"/><circle cx="28.5" cy="27.5" r="1.5" fill="#5c433b"/><circle cx="16.8" cy="30.2" r="2.2" fill="#ffb8c9" opacity=".8"/><circle cx="31.2" cy="30.2" r="2.2" fill="#ffb8c9" opacity=".8"/><path d="M22.2 30.2c1 1.2 2.6 1.2 3.6 0" fill="none" stroke="#5c433b" stroke-width="1.5" stroke-linecap="round"/>'],
    ["daikon", "だいこん先生", '<circle cx="24" cy="24" r="19" fill="#eef8f0"/><path d="M24 16c-4-4-8-5-9-9 4-1 7 2 9 6 2-4 5-7 9-6-1 4-5 5-9 9z" fill="#68b878" stroke="#428a52" stroke-width="1.6" stroke-linejoin="round"/><path d="M16 17c0-3 3.6-4.5 8-4.5s8 1.5 8 4.5v10c0 5-3.2 10.5-8 12-4.8-1.5-8-7-8-12z" fill="#fff" stroke="#c8c2b6" stroke-width="2"/><circle cx="20.5" cy="24" r="1.5" fill="#4f3d33"/><circle cx="27.5" cy="24" r="1.5" fill="#4f3d33"/><circle cx="18" cy="26.5" r="2" fill="#ffb3c0" opacity=".75"/><circle cx="30" cy="26.5" r="2" fill="#ffb3c0" opacity=".75"/><path d="M21.8 27.4c1.3 1.2 3.1 1.2 4.4 0" fill="none" stroke="#4f3d33" stroke-width="1.5" stroke-linecap="round"/>'],
    ["heart", "ハート", '<circle cx="24" cy="24" r="19" fill="#fff0f5"/><path d="M24 37S10.5 28.8 10.5 19.6c0-4.6 3.5-8.1 7.8-8.1 2.6 0 4.6 1.3 5.7 3.1 1.1-1.8 3.1-3.1 5.7-3.1 4.3 0 7.8 3.5 7.8 8.1C37.5 28.8 24 37 24 37z" fill="#ff94b4" stroke="#e05882" stroke-width="2" stroke-linejoin="round"/><path d="M16 17.5c.8-1.6 2.3-2.5 4-2.5" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>'],
    ["ribbon", "リボン", '<circle cx="24" cy="24" r="19" fill="#f4effd"/><path d="M22 25l-5 11 4-1 2 3 2-11zm4 0l5 11-4-1-2 3-2-11z" fill="#c3a6f5" stroke="#8a65cc" stroke-width="1.6" stroke-linejoin="round"/><path d="M24 23c-5-7-14-9-14-1 0 6 8 7 14 1zm0 0c5-7 14-9 14-1 0 6-8 7-14 1z" fill="#d9c6fb" stroke="#8a65cc" stroke-width="2" stroke-linejoin="round"/><circle cx="24" cy="23" r="4.2" fill="#f4effd" stroke="#8a65cc" stroke-width="2"/>'],
    ["strawberry", "いちご", '<circle cx="24" cy="24" r="19" fill="#fff1f2"/><path d="M14 21c0-5 4.5-7 10-7s10 2 10 7c0 7.5-5.5 15-10 16.5C19.5 36 14 28.5 14 21z" fill="#ff7d95" stroke="#d84b68" stroke-width="2"/><path d="M15 17c3 1 5-1 9-4 4 3 6 5 9 4-2 2.5-5 3.2-9 2.2-4 1-7 .3-9-2.2z" fill="#6cc07e" stroke="#3f8b52" stroke-width="1.5" stroke-linejoin="round"/><circle cx="19.5" cy="23" r="1.2" fill="#fff5cc"/><circle cx="24" cy="25.5" r="1.2" fill="#fff5cc"/><circle cx="28.5" cy="23" r="1.2" fill="#fff5cc"/><circle cx="21.5" cy="30" r="1.2" fill="#fff5cc"/><circle cx="26.5" cy="30" r="1.2" fill="#fff5cc"/>'],
    ["clover", "よつば", '<circle cx="24" cy="24" r="19" fill="#edf9f2"/><path d="M24 24c0 5 1 10 3 13" fill="none" stroke="#459469" stroke-width="2.4" stroke-linecap="round"/><circle cx="18.5" cy="17.5" r="6" fill="#8ad8ad" stroke="#459469" stroke-width="1.8"/><circle cx="29.5" cy="17.5" r="6" fill="#8ad8ad" stroke="#459469" stroke-width="1.8"/><circle cx="18.5" cy="27.5" r="6" fill="#8ad8ad" stroke="#459469" stroke-width="1.8"/><circle cx="29.5" cy="27.5" r="6" fill="#8ad8ad" stroke="#459469" stroke-width="1.8"/><circle cx="24" cy="22.5" r="2.6" fill="#e9faef"/>'],
    ["crown", "おうかん", '<circle cx="24" cy="24" r="19" fill="#fff8e4"/><path d="M11 31l2-14 7 6 4-10 4 10 7-6 2 14z" fill="#ffe07d" stroke="#d99a26" stroke-width="2" stroke-linejoin="round"/><rect x="11" y="31" width="26" height="5" rx="2.5" fill="#ffd257" stroke="#d99a26" stroke-width="1.8"/><circle cx="24" cy="27" r="2.4" fill="#ff8fab"/><circle cx="17" cy="27.5" r="1.6" fill="#7bc4f2"/><circle cx="31" cy="27.5" r="1.6" fill="#7bc4f2"/>'],
    ["cat", "ねこ", '<circle cx="24" cy="24" r="19" fill="#fdf5eb"/><path d="M13 24l1-12 7 6h6l7-6 1 12c0 7-4.8 12-11 12s-11-5-11-12z" fill="#fff7ee" stroke="#c79e7a" stroke-width="2" stroke-linejoin="round"/><path d="M15 16l2.8 2.8m15.2-2.8l-2.8 2.8" stroke="#f7b2c4" stroke-width="2.2" stroke-linecap="round"/><circle cx="19.5" cy="25" r="1.6" fill="#5c433b"/><circle cx="28.5" cy="25" r="1.6" fill="#5c433b"/><ellipse cx="24" cy="27.8" rx="1.6" ry="1.1" fill="#f08ea3"/><path d="M22 29.4c.9 1.1 1.6 1 2 0 .4 1 1.1 1.1 2 0" fill="none" stroke="#5c433b" stroke-width="1.4" stroke-linecap="round"/>'],
  ];
  const STICKER_MAP = Object.fromEntries(STICKERS.map(([id, label, svg]) => [id, { id, label, svg }]));
  const stickerSvg = (id, cls = "sp-sticker-svg") => {
    const s = STICKER_MAP[id] || STICKER_MAP.hanamaru;
    return `<svg class="${cls}" viewBox="0 0 48 48" aria-hidden="true">${s.svg}</svg>`;
  };
  const stickerLabel = id => (STICKER_MAP[id] || STICKER_MAP.hanamaru).label;

  const readStore = () => {
    try {
      const v = JSON.parse(localStorage.getItem(KEY));
      return v && typeof v === "object" ? v : {};
    } catch { return {}; }
  };
  const load = () => { const v = readStore(); return Array.isArray(v.list) ? v.list : []; };
  /** テスト・行事 { id, day, name, time } */
  const loadEvents = () => { const v = readStore(); return Array.isArray(v.events) ? v.events : []; };
  const loadNotes = () => { const v = readStore(); return v.notes && typeof v.notes === "object" ? v.notes : {}; };
  const loadPrefs = () => {
    const v = readStore(), p = v.prefs && typeof v.prefs === "object" ? v.prefs : {};
    return {
      defaultSticker: STICKER_MAP[p.defaultSticker] ? p.defaultSticker : "hanamaru",
      ddayLabel: typeof p.ddayLabel === "string" ? p.ddayLabel : "",
      ddayDate: typeof p.ddayDate === "string" ? p.ddayDate : "",
      watchUrl: typeof p.watchUrl === "string" && p.watchUrl.trim() ? p.watchUrl.trim() : DEFAULT_WATCH,
      macUrl: typeof p.macUrl === "string" ? p.macUrl.trim() : "",
    };
  };
  const put = (list, events = loadEvents(), notes = loadNotes(), prefs = loadPrefs()) => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ v: 1, list, events, notes, prefs }));
      return true;
    } catch {
      byId("announcer").textContent = "保存できませんでした。";
      return false;
    }
  };
  const dayOf = plus => { const d = new Date(); return dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + plus, 12).getTime()); };
  const noon = day => { const [y, m, d] = day.split("-").map(Number); return new Date(y, m - 1, d, 12); };
  const dayName = day => { const d = noon(day); return day === dayOf(0) ? "きょう" : day === dayOf(1) ? "あした" : `${d.getMonth() + 1}月${d.getDate()}日`; };
  const isPast = day => noon(day) < noon(dayOf(0));
  const toInput = day => day.split("-").map(n => n.padStart(2, "0")).join("-"), fromInput = v => v.split("-").map(Number).join("-");

  const inferSubject = name => {
    const s = String(name || "");
    if (/漢字|国語|古文|作文|読書|読解|文法/.test(s)) return "国語";
    if (/数学|算数|計算|ワーク|関数|図形|確率|方程/.test(s)) return "数学";
    if (/英語|英単|英会話|リスニング|デュオ|duo|english/i.test(s)) return "英語";
    if (/理科|実験|物理|化学|生物|地学|光合成/.test(s)) return "理科";
    if (/社会|歴史|地理|公民|年号|漢字以外の暗記|幕府|憲法/.test(s)) return "社会";
    return "そのほか";
  };
  const subjectOf = x => SUBJ_KEY[x?.subject] ? x.subject : inferSubject(x?.name);
  const subjCode = x => SUBJ_KEY[subjectOf(x)] || "other";
  const defaultMacBase = () => {
    const p = loadPrefs();
    if (p.macUrl) return p.macUrl.replace(/\/+$/, "");
    if (/^\/app(\/|$)/.test(location.pathname)) return location.origin;
    return DEFAULT_MAC;
  };
  const ddayInfo = () => {
    const p = loadPrefs();
    if (!p.ddayDate || !/^\d{4}-\d{2}-\d{2}$/.test(p.ddayDate)) return null;
    const [y, m, d] = p.ddayDate.split("-").map(Number);
    const target = new Date(y, m - 1, d, 12);
    const today = noon(dayOf(0));
    const days = Math.round((target.getTime() - today.getTime()) / 86400000);
    return { label: p.ddayLabel || "目標の日", date: p.ddayDate, ymd: y * 10000 + m * 100 + d, days };
  };

  let tomorrow = false, justStuckId = "";

  /** 計り終えた記録があれば、できた印とごほうびシールをつける */
  function sync() {
    const list = load(), def = loadPrefs().defaultSticker; let changed = false;
    for (const x of list) {
      if (x.done || !x.run) continue;
      const r = state.records.find(r => r.id === x.run);
      if (r && x.minutes) { x.done = r.at; x.sticker ||= def; changed = true; }
    }
    if (changed) put(list);
    return list;
  }

  const noteOf = x => {
    const t = [x.minutes ? Number(x.minutes) + "分" : "", x.until ? escape(x.until) + "まで" : "", x.skip && !x.done ? "きょうはお休み" : ""].filter(Boolean).join("・");
    return t && `<small>${t}</small>`;
  };
  const row = (x, today) => {
    const subj = subjectOf(x), code = SUBJ_KEY[subj] || "other";
    const st = x.sticker || loadPrefs().defaultSticker;
    const anim = x.done && x.id === justStuckId ? " is-just-stuck" : "";
    return `<li class="kimeta-row${x.done ? " is-done" : ""}" data-subj="${code}">
      ${today ? `<button type="button" class="kimeta-check" data-kimeta="check" data-id="${escape(x.id)}" aria-pressed="${Boolean(x.done)}" aria-label="${escape(x.name)}、できた">${x.done ? icon("check") : ""}</button>` : ""}
      <button type="button" class="kimeta-name" data-kimeta="edit" data-id="${escape(x.id)}"><span class="sp-subj-pill" data-subj="${code}">${subj}</span><strong>${escape(x.name)}</strong>${noteOf(x)}</button>
      ${today && x.done ? `<button type="button" class="sp-sticker-btn${anim}" data-kimeta="sticker" data-id="${escape(x.id)}" aria-label="${escape(stickerLabel(st))}シールをかえる" title="シールをかえる">${stickerSvg(st)}</button>` : ""}
      ${today && !x.done ? button("kimeta", "はじめる", "primary kimeta-go", "play", `data-kimeta="start" data-id="${escape(x.id)}"`) : ""}</li>`;
  };
  const eventsOf = day => loadEvents().filter(e => e.day === day).sort((a, b) => (a.time || "").localeCompare(b.time || ""));

  function card() {
    const day = dayOf(tomorrow ? 1 : 0), list = sync().filter(x => x.day === day);
    const dObj = noon(day), dateLbl = `${dObj.getMonth() + 1}/${dObj.getDate()} (${weekdays[(dObj.getDay() + 6) % 7]})`;
    const dd = ddayInfo();
    const ddText = !dd ? "＋ 目標日" : dd.days > 0 ? `${dd.label} あと${dd.days}日` : dd.days === 0 ? `${dd.label} 当日！` : `${dd.label} おつかれさま`;
    const doneCount = list.filter(x => x.done).length;
    const totalMin = list.reduce((s, x) => s + (Number(x.minutes) || 0), 0);
    const doneMin = list.filter(x => x.done).reduce((s, x) => s + (Number(x.minutes) || 0), 0);
    const prefs = loadPrefs(), dayNote = loadNotes()[day] || {};

    const progress = list.length ? `<div class="sp-progress" aria-label="達成度 ${doneCount}/${list.length}">
      <div class="sp-progress-head"><span>できた ${doneCount}/${list.length}</span><span>${totalMin ? `${doneMin}/${totalMin}分` : "マイペース"}</span></div>
      <div class="sp-blocks">${list.map(x => `<span class="sp-block${x.done ? " is-filled" : ""}" data-subj="${subjCode(x)}"></span>`).join("")}</div>
      ${doneCount === list.length ? '<p class="sp-complete">✨ きょうのプラン コンプリート！</p>' : ""}
    </div>` : "";

    const footer = !tomorrow ? `<div class="sp-footer">
      <div class="sp-footer-row">
        <button type="button" class="sp-chip-btn" data-kimeta="stickers">${stickerSvg(prefs.defaultSticker, "sp-mini-svg")}<span>シール帳</span></button>
        <div class="sp-moods" role="group" aria-label="きょうのきぶん">${MOODS.map(([id, emoji, label]) =>
          `<button type="button" data-kimeta="mood" data-mood="${id}" aria-pressed="${dayNote.mood === id}" aria-label="${label}" title="${label}">${emoji}</button>`
        ).join("")}</div>
      </div>
      <input type="text" class="sp-memo" maxlength="60" placeholder="きょうのひとこと…" value="${escape(dayNote.memo || "")}" aria-label="きょうのひとこと" data-kimeta-memo="${day}">
    </div>` : "";

    return `<section class="card kimeta sp-planner" aria-label="目標">
      <div class="sp-tape" aria-hidden="true"></div>
      <div class="sp-top">
        <span class="sp-date">${dateLbl}</span>
        <button type="button" class="sp-dday${dd ? " is-set" : ""}" data-kimeta="dday">${escape(ddText)}</button>
        <button type="button" class="sp-sync-btn" data-kimeta="watch-sync" title="学習時計と同期">時計と同期</button>
      </div>
      <div class="section-head"><h2>${tomorrow ? "あした" : "今日"}の目標</h2>
        <div class="kimeta-days" role="group" aria-label="日を選ぶ"><button type="button" data-kimeta="today" aria-pressed="${!tomorrow}">きょう</button><button type="button" data-kimeta="tomorrow" aria-pressed="${tomorrow}">あした</button></div></div>
      ${progress}
      ${eventsOf(day).map(e => `<p class="kimeta-event">${icon("calendar")}<span>${e.time ? escape(e.time) + "　" : ""}${escape(e.name)}</span></p>`).join("")}
      ${list.length ? `<ul>${list.map(x => row(x, !tomorrow)).join("")}</ul>` : `<p class="hint sp-empty">${tomorrow ? "あした" : "きょう"}は、なにをやる？</p>`}
      ${list.length < MAX ? button("kimeta", "決める", "secondary", "plus", 'data-kimeta="add"') : ""}
      ${footer}
    </section>`;
  }

  /** 下のメニューの「タイマー」に付ける、今日の残りの数 */
  function badge() {
    const day = dayOf(0), n = sync().filter(x => x.day === day && !x.done && !x.skip).length;
    return n ? `<b class="kimeta-badge"><span class="sr-only">今日の目標、あと</span>${n}</b>` : "";
  }

  /** 記録のページ：7日分の丸と、今月「決めて、やれた」数＋集めたシール */
  function weekCard() {
    const list = sync(), days = Array.from({ length: 7 }, (_, i) => dayOf(i - 6)), month = days[6].slice(0, 7);
    const doneMonth = list.filter(x => x.done && x.day.startsWith(month));
    const count = doneMonth.length;
    const def = loadPrefs().defaultSticker;
    return `<section class="card kimeta-week sp-week" aria-label="できた目標"><div class="section-head"><h2>できた目標</h2><div class="sp-week-meta"><span class="sp-st-count">${stickerSvg(def, "sp-mini-svg")} ${count}まい</span><strong>今月 ${count}<small> 回</small></strong></div></div>
      <ol>${days.map(day => {
        const hits = list.filter(x => x.day === day && x.done), n = hits.length, [y, m, d] = day.split("-").map(Number);
        const st = n ? (hits.at(-1).sticker || def) : "";
        return `<li><small>${weekdays[(new Date(y, m - 1, d).getDay() + 6) % 7]}</small><i class="${n ? "is-done" : ""}">${n || ""}</i>${st ? `<span class="sp-week-st">${stickerSvg(st, "sp-mini-svg")}</span>` : `<span class="sp-week-st is-empty"></span>`}<span class="sr-only">${m}月${d}日 ${n ? n + "つできた" : ""}</span></li>`;
      }).join("")}</ol></section>`;
  }

  /** 入れる・直す */
  function editor({ id, day = dayOf(tomorrow ? 1 : 0), kind = "goal", pick = false } = {}) {
    const item = (kind === "event" ? loadEvents() : load()).find(x => x.id === id), box = document.createElement("dialog");
    box.className = "kimeta-editor"; box.setAttribute("aria-label", "自分で決める");
    day = item?.day ?? day; const isNew = !item;
    const curSubj = item?.subject || "";
    const tabs = pick && isNew ? `<div class="kimeta-days kimeta-kind">${[["goal", "やること"], ["event", "テスト・行事"]].map(([k, t]) => `<label><input type="radio" name="kind" value="${k}"${k === kind ? " checked" : ""}><span>${t}</span></label>`).join("")}</div>` : "";
    const subjChips = `<div data-only="goal"><fieldset><legend>教科<small>（おまかせでもOK）</small></legend><div class="sp-subj-pick">
      <label><input type="radio" name="subject" value=""${!curSubj ? " checked" : ""}><span>おまかせ</span></label>
      ${SUBJECTS.map(([s, code]) => `<label><input type="radio" name="subject" value="${s}"${curSubj === s ? " checked" : ""}><span data-subj="${code}">${s}</span></label>`).join("")}
    </div></fieldset></div>`;
    box.innerHTML = `<form method="dialog"><h2></h2>${tabs}<label><span data-label></span><textarea name="name" rows="3" maxlength="40" required autocomplete="off">${escape(item?.name ?? "")}</textarea></label>
      ${subjChips}
      <div data-only="goal"><fieldset><legend>どのくらい？</legend><div class="kimeta-times">${TIMES.map(t => `<label><input type="radio" name="minutes" value="${t}"${(item?.minutes ?? 0) === t ? " checked" : ""}><span>${t ? t + "分" : "決めない"}</span></label>`).join("")}</div></fieldset></div>
      <label data-only="goal">何時までに？<small>（決めなくてもいいよ。決めると、そのころ声をかけるね）</small><input type="time" name="until" value="${escape(item?.until ?? "")}"></label>
      <label data-only="event">何時から？<small>（決めなくてもいいよ）</small><input type="time" name="time" value="${escape(item?.time ?? "")}"></label>
      ${pick && !isNew ? `<label>日にち<input type="date" name="day" required min="${toInput(dayOf(0))}" value="${toInput(day)}"></label>` : ""}
      <p class="hint" role="alert" hidden></p>
      <div class="actions"><button type="submit" class="primary" value="ok">これにする</button><button type="button" class="secondary" data-kimeta="close">もどる</button></div>${item ? '<button type="button" class="plain" data-kimeta="drop">やっぱり、やめる</button>' : ""}</form>`;
    const form = box.querySelector("form"), warn = box.querySelector("[role=alert]");
    const show = () => {
      box.querySelector("h2").textContent = kind === "event" ? `${dayName(day)}の、テスト・行事` : `${dayName(day)}、なにをやる？`;
      box.querySelector("[data-label]").textContent = kind === "event" ? "なまえ" : "やること";
      form.elements.name.placeholder = kind === "event" ? "期末テスト" : "数学ワーク 40〜43ページ";
      box.querySelectorAll("[data-only]").forEach(el => { el.hidden = el.dataset.only !== kind; });
      warn.hidden = true;
    };
    form.addEventListener("change", event => { if (event.target.name === "kind") { kind = event.target.value; show(); } });
    form.addEventListener("submit", event => {
      event.preventDefault(); const f = new FormData(form), name = f.get("name").replace(/\s+/g, " ").trim(); if (!name) return;
      const to = f.get("day") ? fromInput(f.get("day")) : day, list = load(), events = loadEvents();
      if (kind === "event") {
        const at = events.find(x => x.id === item?.id), v = { day: to, name, time: f.get("time") || "" };
        if (at) Object.assign(at, v); else events.push({ id: uid(), ...v });
      } else {
        const at = list.find(x => x.id === item?.id), minutes = Number(f.get("minutes")), until = f.get("until") || "", subject = String(f.get("subject") || "");
        if (list.filter(x => x.day === to && x.id !== item?.id).length >= MAX) { warn.textContent = `${dayName(to)}は、もう${MAX}つ決めてあるよ。`; warn.hidden = false; return; }
        const extra = subject ? { subject } : {};
        if (at) {
          if (at.until !== until || at.minutes !== minutes || at.day !== to) Object.assign(at, { asked: null, again: null, told: null, skip: null });
          Object.assign(at, { name, minutes, until, day: to });
          if (subject) at.subject = subject; else delete at.subject;
        } else list.push({ id: uid(), day: to, name, minutes, until, at: Date.now(), done: null, ...extra });
      }
      if (put(list, events)) { if (pick) lookAt(to); box.close(); changed(); }
    });
    box.addEventListener("click", event => {
      if (!event.target.closest('[data-kimeta="drop"]')) return;
      const rest = x => x.id !== item.id;
      if (kind === "event" ? put(load(), loadEvents().filter(rest)) : put(load().filter(rest))) { box.close(); changed(); }
    });
    box.addEventListener("close", () => box.remove()); show(); document.body.append(box); box.showModal();
  }

  // ── ごほうびシール帳 ──
  function openStickers(goalId = "") {
    byId("kimeta-stickers")?.remove();
    const list = load(), goal = goalId ? list.find(x => x.id === goalId) : null;
    const prefs = loadPrefs(), active = goal ? (goal.sticker || prefs.defaultSticker) : prefs.defaultSticker;
    const month = dayOf(0).slice(0, 7);
    const total = list.filter(x => x.done && x.day.startsWith(month)).length;
    const counts = {};
    for (const x of list) if (x.done) { const k = x.sticker || prefs.defaultSticker; counts[k] = (counts[k] || 0) + 1; }

    const box = document.createElement("dialog");
    box.id = "kimeta-stickers"; box.className = "sp-dialog"; box.setAttribute("aria-label", "ごほうびシール帳");
    box.innerHTML = `<div class="sp-sheet">
      <div class="sp-sheet-head"><h2>${goal ? "シールをえらぼう" : "ごほうびシール帳"}</h2>${button("kimeta", "", "icon-button", "close", 'data-kimeta="close" aria-label="とじる"')}</div>
      <p class="sp-sheet-sub">${goal ? `「${escape(goal.name)}」にはるシールをえらんでね` : `今月あつめたシール <strong>${total}まい</strong>！タップしてお気に入りを選べるよ`}</p>
      <div class="sp-sticker-grid">${STICKERS.map(([id, label]) =>
        `<button type="button" class="sp-sticker-item${active === id ? " is-picked" : ""}" data-kimeta="pick-sticker" data-sticker="${id}" data-goal="${escape(goal?.id || "")}" aria-pressed="${active === id}">
          ${stickerSvg(id)}<span>${label}</span>${!goal && counts[id] ? `<small>${counts[id]}</small>` : ""}
        </button>`
      ).join("")}</div>
      <div class="actions"><button type="button" class="secondary" data-kimeta="close">とじる</button></div>
    </div>`;
    box.addEventListener("click", e => { if (e.target === box) box.close(); });
    box.addEventListener("close", () => box.remove());
    document.body.append(box); box.showModal();
  }

  // ── 目標日（カウントダウン） ──
  function openDday() {
    byId("kimeta-dday")?.remove();
    const p = loadPrefs();
    const box = document.createElement("dialog");
    box.id = "kimeta-dday"; box.className = "sp-dialog kimeta-editor"; box.setAttribute("aria-label", "目標日カウントダウン");
    box.innerHTML = `<form method="dialog">
      <h2>目標日カウントダウン</h2>
      <label>なまえ<input type="text" name="ddayLabel" maxlength="20" placeholder="高校受験・期末テスト" value="${escape(p.ddayLabel)}"></label>
      <label>目標の日<input type="date" name="ddayDate" value="${escape(p.ddayDate)}"></label>
      <p class="hint">時計と同期すると、学習時計の待機画面にも表示されるよ。</p>
      <div class="actions"><button type="submit" class="primary">ほぞん</button><button type="button" class="secondary" data-kimeta="close">もどる</button></div>
      ${p.ddayDate ? '<button type="button" class="plain" data-kimeta="dday-clear">カウントダウンをけす</button>' : ""}
    </form>`;
    box.querySelector("form").addEventListener("submit", e => {
      e.preventDefault();
      const f = new FormData(e.target), next = { ...loadPrefs(), ddayLabel: String(f.get("ddayLabel") || "").trim(), ddayDate: String(f.get("ddayDate") || "").trim() };
      if (put(load(), loadEvents(), loadNotes(), next)) { box.close(); render(); }
    });
    box.addEventListener("click", e => {
      if (e.target.closest('[data-kimeta="dday-clear"]')) {
        const next = { ...loadPrefs(), ddayLabel: "", ddayDate: "" };
        if (put(load(), loadEvents(), loadNotes(), next)) { box.close(); render(); }
      }
      if (e.target === box) box.close();
    });
    box.addEventListener("close", () => box.remove());
    document.body.append(box); box.showModal();
  }

  // ── 学習時計と同期 ＆ 自宅Mac 学習辞書 ──
  function normalizeBase(u, fallback) {
    const t = String(u || "").trim().replace(/\/+$/, "");
    if (!t) return fallback;
    return /^https?:\/\//i.test(t) ? t : "http://" + t;
  }

  async function refreshDictView(box) {
    const out = box.querySelector("#sp-dict-list");
    if (!out) return;
    const mac = normalizeBase(box.querySelector("[name=macUrl]")?.value, defaultMacBase());
    out.textContent = "よみこみ中…";
    try {
      const r = await fetch(`${mac}/dict`, { cache: "no-store" });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const d = await r.json();
      const qa = Array.isArray(d.qa) ? d.qa.slice(0, 6) : [];
      const tr = Array.isArray(d.translate) ? d.translate.slice(0, 4) : [];
      const rows = [
        ...qa.map(x => `<li><span class="sp-dict-tag">${escape(x.value?.subject || "学習")}${x.verified ? " ✓" : ""}</span><span>${escape(x.query || "")}</span></li>`),
        ...tr.map(x => `<li><span class="sp-dict-tag is-en">英語</span><span>${escape(x.query || "")} → ${escape(x.value?.en || x.value?.ja || "")}</span></li>`),
      ];
      out.innerHTML = `<p class="sp-dict-summary">基本の受験辞書 <strong>${Number(d.curatedCount) || 0}件</strong> ／ おぼえたQ&amp;A <strong>${Number(d.learnedQaCount) || 0}件</strong> ／ 英語 <strong>${Number(d.learnedTranslateCount) || 0}件</strong></p>` +
        (rows.length ? `<ul class="sp-dict-items">${rows.join("")}</ul>` : '<p class="hint">時計で質問すると、ここにどんどんたまるよ！</p>');
    } catch {
      out.innerHTML = '<p class="hint">自宅Macの学習辞書につながりませんでした。</p>';
    }
  }

  function openWatchSync() {
    byId("kimeta-watch")?.remove();
    const p = loadPrefs(), macDef = p.macUrl || defaultMacBase();
    const box = document.createElement("dialog");
    box.id = "kimeta-watch"; box.className = "sp-dialog kimeta-editor"; box.setAttribute("aria-label", "学習時計と同期");
    box.innerHTML = `<div class="sp-sheet">
      <div class="sp-sheet-head"><h2>学習時計と同期</h2>${button("kimeta", "", "icon-button", "close", 'data-kimeta="close" aria-label="とじる"')}</div>
      <label>1号機のアドレス<input type="text" name="watchUrl" value="${escape(p.watchUrl)}" placeholder="http://192.168.0.13"></label>
      <label>自宅Macのアドレス<input type="text" name="macUrl" value="${escape(macDef)}" placeholder="http://192.168.0.5:8080"></label>
      <button type="button" class="primary sp-sync-go" data-kimeta="watch-run">時計と同期する</button>
      <p class="sp-sync-status" id="sp-sync-status" role="status"></p>
      <div class="sp-dict-box">
        <div class="sp-dict-head"><h3>自宅Mac 学習辞書</h3><button type="button" class="plain" data-kimeta="dict-reload">更新</button></div>
        <div id="sp-dict-list" class="hint">よみこみ中…</div>
      </div>
      <details class="sp-manual">
        <summary>うまくつながらない時は（手動GP1 / GR1）</summary>
        <p class="hint">Safariなどで <a id="sp-watch-link" href="${escape(p.watchUrl)}" target="_blank" rel="noopener">${escape(p.watchUrl)}</a> を開いても同期できるよ。</p>
        <textarea id="sp-gp1" rows="3" readonly>${escape(forWatch())}</textarea>
        <button type="button" class="secondary" data-kimeta="gp1-copy">GP1をコピー</button>
        <textarea id="sp-gr1" rows="3" placeholder="時計のGR1をここに貼り付け"></textarea>
        <button type="button" class="secondary" data-kimeta="gr1-import">GR1をとりこむ</button>
      </details>
      <div class="actions"><button type="button" class="secondary" data-kimeta="close">とじる</button></div>
    </div>`;
    box.addEventListener("click", e => { if (e.target === box) box.close(); });
    box.addEventListener("close", () => box.remove());
    document.body.append(box); box.showModal();
    refreshDictView(box);
  }

  async function runWatchSync(box) {
    const status = box.querySelector("#sp-sync-status");
    const watchUrl = normalizeBase(box.querySelector("[name=watchUrl]").value, DEFAULT_WATCH);
    const macUrl = normalizeBase(box.querySelector("[name=macUrl]").value, defaultMacBase());
    const nextPrefs = { ...loadPrefs(), watchUrl, macUrl };
    put(load(), loadEvents(), loadNotes(), nextPrefs);
    const link = box.querySelector("#sp-watch-link");
    if (link) { link.href = watchUrl; link.textContent = watchUrl; }
    status.className = "sp-sync-status";
    status.textContent = "時計とつないでるよ…";
    try {
      await fetch(`${watchUrl}/api/time`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nowMs: Date.now(), offsetMin: -new Date().getTimezoneOffset() }),
      });
      const dd = ddayInfo();
      if (dd) {
        await fetch(`${watchUrl}/api/settings`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ examOn: true, examLabel: dd.label, examYmd: dd.ymd }),
        });
      }
      const gp1 = forWatch();
      const gpEl = box.querySelector("#sp-gp1");
      if (gpEl) gpEl.value = gp1;
      const resp = await fetch(`${watchUrl}/api/plans`, {
        method: "POST",
        headers: { "Content-Type": "text/plain; charset=utf-8" },
        body: gp1,
      });
      if (!resp.ok) throw new Error("plans HTTP " + resp.status);
      const gr1 = await resp.text();
      const grEl = box.querySelector("#sp-gr1");
      if (grEl) grEl.value = gr1;
      const beforeM = minaosi.items().length;
      const doneN = fromWatch(gr1);
      const wordN = Math.max(0, minaosi.items().length - beforeM);
      status.className = "sp-sync-status is-ok";
      status.textContent = `同期できたよ！（予定の完了 +${doneN}件／見直し +${wordN}問）`;
    } catch (err) {
      status.className = "sp-sync-status is-err";
      status.textContent = "時計につながりませんでした。同じWi-Fiか、下の「手動GP1 / GR1」をためしてね。";
    }
  }

  // ── カレンダー（上の、お知らせの横のボタン）──
  let month = null, picked = null;
  const calendarButton = () => button("kimeta", "", "kimeta-calendar-open", "calendar", 'data-kimeta="calendar" aria-label="カレンダー" title="カレンダー"');
  const lookAt = day => { picked = day; const d = noon(day); month = new Date(d.getFullYear(), d.getMonth(), 1, 12); };
  const changed = () => { render(); drawCalendar(); };
  /** マスの中に書く予定。少ない日は長く、多い日は1行ずつ */
  const chips = (ev, goals) => {
    const all = [...ev.map(x => ["is-event", "", x]), ...goals.map(x => [x.done ? "is-done" : "", subjCode(x), x])];
    const shown = all.slice(0, all.length > 4 ? 3 : 4), lines = [4, 4, 2, 1, 1][shown.length];
    return shown.map(([cls, code, x]) => `<em class="${cls}"${code ? ` data-subj="${code}"` : ""} style="-webkit-line-clamp:${lines}">${escape(x.name)}</em>`).join("") + (all.length > shown.length ? `<small>ほか${all.length - shown.length}</small>` : "");
  };
  function drawCalendar() {
    const box = byId("kimeta-calendar"); if (!box) return;
    const y = month.getFullYear(), m = month.getMonth(), list = sync(), events = loadEvents(), today = dayOf(0), cells = [];
    const def = loadPrefs().defaultSticker, notes = loadNotes();
    for (let i = (month.getDay() + 6) % 7; i--;) cells.push("<span></span>");
    for (let d = 1, n = new Date(y, m + 1, 0).getDate(); d <= n; d++) {
      const day = `${y}-${m + 1}-${d}`, goals = list.filter(x => x.day === day), ev = events.filter(x => x.day === day);
      const doneGoals = goals.filter(x => x.done);
      const st = doneGoals.length ? `<span class="sp-cal-st" aria-hidden="true">${stickerSvg(doneGoals.at(-1).sticker || def, "sp-cal-svg")}</span>` : "";
      cells.push(`<button type="button" data-kimeta="day" data-day="${day}" aria-pressed="${day === picked}"${day === today ? ' aria-current="date"' : ""} aria-label="${m + 1}月${d}日${ev.map(e => "、" + escape(e.name)).join("")}${goals.length ? `、やること${goals.length}つ` : ""}">${st}<b>${d}</b>${chips(ev, goals)}</button>`);
    }
    const goals = list.filter(x => x.day === picked), ev = eventsOf(picked), past = isPast(picked), d = noon(picked), dn = notes[picked];
    const line = (x, kind) => {
      const st = kind === "goal" && x.done ? `<span class="sp-line-st">${stickerSvg(x.sticker || def, "sp-mini-svg")}</span>` : "";
      const inner = kind === "event"
        ? `${icon("calendar")}<strong>${escape(x.name)}</strong>${x.time ? `<small>${escape(x.time)}から</small>` : ""}`
        : `<u class="${x.done ? "is-done" : ""}">${x.done ? icon("check") : ""}</u><strong>${escape(x.name)}</strong>${noteOf(x)}${st}`;
      return `<li>${past || x.done ? `<div class="kimeta-line">${inner}</div>` : `<button type="button" class="kimeta-line" data-kimeta="edit" data-pick="1" data-kind="${kind}" data-id="${escape(x.id)}">${inner}</button>`}</li>`;
    };
    const moodEmoji = dn?.mood ? (MOODS.find(x => x[0] === dn.mood)?.[1] || "") : "";
    const memoHtml = dn && (moodEmoji || dn.memo) ? `<p class="sp-cal-memo">${moodEmoji ? `<span>${moodEmoji}</span>` : ""}${escape(dn.memo || "")}</p>` : "";
    box.innerHTML = `<div class="kimeta-month">${button("kimeta", "", "icon-button", "back", 'data-kimeta="month" data-step="-1" aria-label="前の月"')}<h2>${y}年${m + 1}月</h2>${button("kimeta", "", "icon-button kimeta-next", "back", 'data-kimeta="month" data-step="1" aria-label="次の月"')}${button("kimeta", "", "icon-button", "close", 'data-kimeta="close" aria-label="とじる"')}</div>
      <div class="kimeta-week-names">${weekdays.map(w => `<small>${w}</small>`).join("")}</div><div class="kimeta-grid">${cells.join("")}</div>
      <section aria-live="polite"><h3>${d.getMonth() + 1}月${d.getDate()}日（${weekdays[(d.getDay() + 6) % 7]}）${picked === today ? "きょう" : ""}</h3>
      ${memoHtml}
      ${ev.length || goals.length ? `<ul>${ev.map(x => line(x, "event")).join("")}${goals.map(x => line(x, "goal")).join("")}</ul>` : `<p class="hint">${past ? "この日は、なにも入っていないよ。" : "まだ、なにも入っていないよ。"}</p>`}
      ${past ? "" : button("kimeta", "予定を入れる", "primary", "plus", `data-kimeta="add" data-pick="1" data-day="${picked}"`)}</section>`;
  }
  function openCalendar() {
    if (byId("kimeta-calendar")) return; lookAt(dayOf(0));
    const box = document.createElement("dialog"); box.id = "kimeta-calendar"; box.setAttribute("aria-label", "カレンダー");
    box.addEventListener("click", event => { if (event.target === box) box.close(); });
    box.addEventListener("close", () => { box.remove(); document.querySelector(".kimeta-calendar-open")?.focus(); });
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
  const EARLY = 5 * 60000, LATER = 10 * 60000, LEAD = 15;
  const clock = at => { const d = new Date(at); return d.getHours() + ":" + String(d.getMinutes()).padStart(2, "0"); };
  const untilAt = x => { const [h, m] = x.until.split(":").map(Number), d = new Date(); d.setHours(h, m, 0, 0); return d.getTime(); };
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

  document.addEventListener("change", event => {
    const el = event.target;
    if (!el.matches?.("[data-kimeta-memo]")) return;
    const day = el.dataset.kimetaMemo, notes = loadNotes();
    notes[day] = { ...(notes[day] || {}), memo: el.value.trim().slice(0, 60) };
    put(load(), loadEvents(), notes);
  });

  document.addEventListener("click", event => {
    const b = event.target.closest("[data-kimeta]"); if (!b) return;
    const what = b.dataset.kimeta, id = b.dataset.id; if (what === "drop") return;
    event.stopPropagation();
    if (what === "today" || what === "tomorrow") { tomorrow = what === "tomorrow"; render(); }
    else if (what === "add") editor({ day: b.dataset.day, pick: Boolean(b.dataset.pick), kind: b.dataset.pick && load().filter(x => x.day === b.dataset.day).length >= MAX ? "event" : "goal" });
    else if (what === "edit") editor({ id, kind: b.dataset.kind, pick: Boolean(b.dataset.pick) });
    else if (what === "calendar") openCalendar();
    else if (what === "day") { picked = b.dataset.day; drawCalendar(); document.querySelector(`#kimeta-calendar [data-day="${picked}"]`)?.focus({ preventScroll: true }); }
    else if (what === "month") { month = new Date(month.getFullYear(), month.getMonth() + Number(b.dataset.step), 1, 12); picked = dateKey(month.getTime()); if (dayOf(0).startsWith(`${month.getFullYear()}-${month.getMonth() + 1}-`)) picked = dayOf(0); drawCalendar(); document.querySelector(`#kimeta-calendar [data-step="${b.dataset.step}"]`)?.focus({ preventScroll: true }); }
    else if (what === "start") { start(id); call(); }
    else if (what === "later" || what === "skip") answer(id, what);
    else if (what === "close") b.closest("dialog").close();
    else if (what === "stickers") openStickers("");
    else if (what === "sticker") openStickers(id);
    else if (what === "pick-sticker") {
      const st = b.dataset.sticker, goalId = b.dataset.goal;
      if (!STICKER_MAP[st]) return;
      const list = load(), prefs = loadPrefs();
      if (goalId) {
        const g = list.find(x => x.id === goalId);
        if (g) { g.sticker = st; justStuckId = g.id; }
      } else {
        prefs.defaultSticker = st;
      }
      if (put(list, loadEvents(), loadNotes(), prefs)) { b.closest("dialog").close(); changed(); setTimeout(() => { justStuckId = ""; }, 700); }
    }
    else if (what === "mood") {
      const day = dayOf(0), notes = loadNotes(), cur = notes[day] || {};
      cur.mood = cur.mood === b.dataset.mood ? "" : b.dataset.mood;
      notes[day] = cur;
      if (put(load(), loadEvents(), notes)) render();
    }
    else if (what === "dday") openDday();
    else if (what === "watch-sync") openWatchSync();
    else if (what === "watch-run") { const box = byId("kimeta-watch"); if (box) runWatchSync(box); }
    else if (what === "dict-reload") { const box = byId("kimeta-watch"); if (box) refreshDictView(box); }
    else if (what === "gp1-copy") {
      const gp = byId("sp-gp1"), st = byId("sp-sync-status");
      navigator.clipboard?.writeText(gp?.value || "").then(() => { if (st) st.textContent = "GP1をコピーしました！"; }).catch(() => { if (st) st.textContent = "長押ししてコピーしてね。"; });
    }
    else if (what === "gr1-import") {
      const gr = byId("sp-gr1"), st = byId("sp-sync-status");
      try {
        const beforeM = minaosi.items().length, dN = fromWatch(gr?.value || ""), wN = Math.max(0, minaosi.items().length - beforeM);
        if (st) { st.className = "sp-sync-status is-ok"; st.textContent = `とりこみました！（完了 +${dN}件／見直し +${wN}問）`; }
      } catch { if (st) { st.className = "sp-sync-status is-err"; st.textContent = "GR1の形を確認してね。"; } }
    }
    else if (what === "check") {
      const list = load(), x = list.find(x => x.id === id); if (!x) return;
      if (x.done) { x.done = null; x.run = null; justStuckId = ""; }
      else { x.done = Date.now(); x.sticker ||= loadPrefs().defaultSticker; justStuckId = x.id; }
      if (put(list)) { render(); if (justStuckId) setTimeout(() => { justStuckId = ""; }, 700); }
    }
  }, true);

  // ── 時計とのやりとり（形は kateikyoushi/tokei/app_gakushu/plans.hpp と同じ）。送り方は、時計とつなぐ側が決める ──
  const watchId = id => { let h = 2166136261; for (const b of new TextEncoder().encode(id)) h = Math.imul(h ^ b, 16777619) >>> 0; return h || 1; };
  const flat = name => { let t = name.replace(/[\t\r\n]/g, " "); while (new TextEncoder().encode(t).length > 120) t = [...t].slice(0, -1).join(""); return t; };
  /** 今日とあしたの目標を、時計へ送る文字にする */
  const forWatch = () => "GP1\n" + sync().filter(x => x.day === dayOf(0) || x.day === dayOf(1)).map(x => { const [y, m, d] = x.day.split("-"); return [watchId(x.id), flat(x.name), x.minutes || 0, x.until ? x.until.padStart(5, "0") : "", `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`, x.done ? 1 : 0, x.skip ? 1 : 0].join("\t") + "\n"; }).join("");
  /** 時計から返ってきた「できた」を付ける。戻り値は付けた数。計った時間とポイントは、今までのタイマーの同期が受け持つ */
  function fromWatch(text) {
    if (!text.startsWith("GR1\n")) throw new Error("時計の返事を読めません");
    const list = load(), def = loadPrefs().defaultSticker; let n = 0;
    for (const line of text.split("\n")) {
      const [kind, id, at] = line.split("\t"); if (kind !== "D") continue;
      const x = list.find(x => String(watchId(x.id)) === id), t = Number(at);
      if (!x || x.done || !Number.isSafeInteger(t) || t <= 0) continue;
      const u = new Date(t * 1000);
      x.done = new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate(), u.getUTCHours(), u.getUTCMinutes(), u.getUTCSeconds()).getTime();
      x.sticker ||= def; n++;
    }
    if (n && put(list)) render();
    minaosi.fromWatch(text);
    return n;
  }
  window.addEventListener("storage", event => { if (event.key === KEY) changed(); });
  return { card, calendarButton, badge, weekCard, list: sync, forWatch, fromWatch, stickers: STICKERS };
})();
