// 使い方: NM=<node_modules> node tests/planner.cjs
// スタディプランナー拡張（教科カラー・達成バー・ごほうびシール・きぶん・ひとこと・目標日・時計同期・5教科見直し）＋ /app/ 配信テスト
const { chromium } = require(process.env.NM + "/playwright-core");
const A = require("assert");
const http = require("http");
const fs = require("fs");
const path = require("path");
const R = path.join(__dirname, "..");

const M = {
  html: "text/html", js: "text/javascript", mjs: "text/javascript",
  css: "text/css", webp: "image/webp", png: "image/png", jpg: "image/jpeg",
  glb: "model/gltf-binary", json: "application/json", webmanifest: "application/json",
};
const s = http.createServer((q, a) => {
  let u = q.url.split("?")[0];
  if (u === "/") u = "/index.html";
  const f = path.join(R, u);
  if (!fs.existsSync(f)) { a.writeHead(404); return a.end(); }
  a.writeHead(200, { "content-type": M[f.split(".").pop()] || "text/plain" });
  fs.createReadStream(f).pipe(a);
});

(async () => {
  await new Promise(r => s.listen(0, "127.0.0.1", r));
  const b = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" });
  let bad = 0;
  const er = [];
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  p.setDefaultTimeout(5000);
  p.on("pageerror", e => er.push(e.message));
  await p.clock.install({ time: new Date("2026-12-29T16:00:00") });
  const url = `http://127.0.0.1:${s.address().port}/`;
  const step = async (n, f) => {
    try { await f(); console.log("OK", n); }
    catch (e) { bad = 1; console.log("NG", n, e.message.slice(0, 500)); }
  };

  await p.goto(url);
  await p.evaluate(() => {
    const d = initial();
    Object.assign(d.settings, { introduced: true, name: "テスト", mascot: "しろ" });
    d.records.push({ id: "login-bonus:" + dateKey(Date.now()), type: "login-bonus", points: 1, at: Date.now() });
    d.shownReward = "login-bonus:" + dateKey(Date.now());
    localStorage.setItem("mikke.prototype.v1", JSON.stringify(d));
  });
  await p.reload();
  await p.clock.runFor(500);

  await step("教科カラー・達成バー・目標日リボン", async () => {
    await p.click("#nav [data-page=timer]");
    await p.click("[data-kimeta=dday]");
    await p.fill("#kimeta-dday [name=ddayLabel]", "高校受験");
    await p.fill("#kimeta-dday [name=ddayDate]", "2027-02-01");
    await p.click("#kimeta-dday [type=submit]");
    A.match(await p.textContent(".sp-dday"), /高校受験 あと34日/);

    await p.click("[data-kimeta=add]");
    await p.fill(".kimeta-editor [name=name]", "英単語テスト");
    await p.click('.sp-subj-pick label:has([value="英語"])');
    await p.click('.kimeta-times label:has([value="20"])');
    await p.click(".kimeta-editor [type=submit]");

    await p.click("[data-kimeta=add]");
    await p.fill(".kimeta-editor [name=name]", "大化の改新まとめ");
    await p.click('.sp-subj-pick label:has([value="社会"])');
    await p.click('.kimeta-times label:has([value="15"])');
    await p.click(".kimeta-editor [type=submit]");

    A.equal(await p.locator('.kimeta-row[data-subj="eigo"]').count(), 1);
    A.equal(await p.locator('.kimeta-row[data-subj="shakai"]').count(), 1);
    A.match(await p.textContent(".sp-progress-head"), /できた 0\/2.*0\/35分/);
  });

  await step("ごほうびシール自動貼付・張り替え・コンプリート", async () => {
    await p.click(".kimeta-check >> nth=0");
    A.equal(await p.locator(".sp-sticker-btn").count(), 1);
    await p.click(".sp-sticker-btn >> nth=0");
    await p.locator("#kimeta-stickers").waitFor();
    A.equal(await p.locator("#kimeta-stickers .sp-sticker-item img").count(), 12);
    const loadedAll = await p.evaluate(async () => {
      const imgs = [...document.querySelectorAll("#kimeta-stickers .sp-sticker-item img")];
      await Promise.all(imgs.map(i => i.complete ? Promise.resolve() : new Promise(r => { i.onload = i.onerror = r; })));
      return imgs.every(i => i.naturalWidth > 0);
    });
    A.equal(loadedAll, true);
    await p.click('#kimeta-stickers [data-sticker="usagi"]');
    A.match(await p.getAttribute(".sp-sticker-btn >> nth=0", "aria-label"), /うさぽん/);

    await p.click(".kimeta-check >> nth=1");
    A.match(await p.textContent(".sp-complete"), /コンプリート/);

    // きぶん＆ひとことメモ
    await p.click('[data-kimeta="mood"][data-mood="happy"]');
    await p.fill("[data-kimeta-memo]", "きょうもがんばった！");
    await p.locator("[data-kimeta-memo]").blur();
    await p.reload();
    await p.clock.runFor(400);
    await p.click("#nav [data-page=timer]");
    A.equal(await p.inputValue("[data-kimeta-memo]"), "きょうもがんばった！");
    A.equal(await p.getAttribute('[data-kimeta="mood"][data-mood="happy"]', "aria-pressed"), "true");
  });

  await step("7日カードとカレンダーにシール反映・横はみ出しゼロ", async () => {
    await p.click("#nav [data-page=records]");
    A.match(await p.textContent(".sp-st-count"), /2まい/);
    A.equal(await p.locator(".sp-week-st img").count(), 1);
    await p.click(".kimeta-calendar-open");
    A.equal(await p.locator(".sp-cal-st img").count(), 1);
    A.match(await p.textContent(".sp-cal-memo"), /きょうもがんばった！/);
    await p.click("#kimeta-calendar [data-kimeta=close]");

    await p.setViewportSize({ width: 320, height: 640 });
    await p.click("#nav [data-page=timer]");
    A.equal(await p.evaluate(() => document.documentElement.scrollWidth), 320);
    await p.setViewportSize({ width: 390, height: 844 });
  });

  await step("minaosi.fromWatch が 5教科Q&A (kind=2) を教科分類して取り込む", async () => {
    const gr1 = "GR1\nN\t[歴史] 初代総理大臣は？\t伊藤博文です。\t2\nN\t[理科] 光合成ってなに？\t葉緑体で養分を作るはたらき。\t2\n";
    const added = await p.evaluate(t => {
      const n0 = minaosi.items().length;
      kimeta.fromWatch(t);
      return minaosi.items().slice(n0).map(x => [x.subject, x.q, x.a]);
    }, gr1);
    A.deepEqual(added, [
      ["社会", "初代総理大臣は？", "伊藤博文です。"],
      ["理科", "光合成ってなに？", "葉緑体で養分を作るはたらき。"],
    ]);
  });

  await step("minaosi.importDrills が社会・理科の派生問題を重複なく取り込む", async () => {
    const drills = [
      { subject: "歴史", q: "【派生】応仁の乱のあと広がった風潮は？", a: "下克上" },
      { subject: "理科", q: "【派生】デンプンを調べる薬品は？", a: "ヨウ素液" },
    ];
    const res = await p.evaluate(ds => {
      const n1 = minaosi.importDrills(ds);
      const n2 = minaosi.importDrills(ds);
      return { n1, n2, items: minaosi.items().slice(-2).map(x => [x.subject, x.q, x.a]) };
    }, drills);
    A.equal(res.n1, 2);
    A.equal(res.n2, 0);
    A.deepEqual(res.items, [
      ["社会", "【派生】応仁の乱のあと広がった風潮は？", "下克上"],
      ["理科", "【派生】デンプンを調べる薬品は？", "ヨウ素液"],
    ]);
  });

  await step("時計と同期モーダルが開いて手動GP1/GR1・学習辞書欄を持つ", async () => {
    await p.click('[data-kimeta="watch-sync"]');
    await p.locator("#kimeta-watch").waitFor();
    A.match(await p.inputValue("#sp-gp1"), /^GP1\n/);
    A.equal(await p.locator("#sp-dict-list").count(), 1);
    await p.click("#kimeta-watch [data-kimeta=close]");
  });

  await step("エラーなし", async () => A.deepEqual(er, []));

  // /app/ が Mac サーバーで動いていれば実配信も確認
  let macUp = false;
  try {
    const res = await fetch("http://127.0.0.1:8080/health");
    macUp = res.ok;
  } catch {}
  if (macUp) {
    await step("Macサーバー /app/ 配信で 404・エラーゼロ", async () => {
      const c2 = await b.newContext({ viewport: { width: 390, height: 844 } });
      const p2 = await c2.newPage();
      const miss = [], errs = [];
      p2.on("pageerror", e => errs.push(e.message));
      p2.on("response", r => { if (r.status() === 404 && !/favicon|tabisuru|kesa-plan/.test(r.url())) miss.push(r.url()); });
      await p2.goto("http://127.0.0.1:8080/app/", { waitUntil: "networkidle" });
      await p2.waitForTimeout(400);
      A.deepEqual(miss, []);
      A.deepEqual(errs, []);
      await c2.close();
    });
  }

  await b.close();
  s.close();
  process.exit(bad);
})();
