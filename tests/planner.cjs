// 使い方: NM=<node_modules> [ONLY=safari] [SHOTS=保存先] node tests/planner.cjs
// スタディプランナー拡張（教科カラー・達成バー・ごほうびシール・きぶん・ひとこと・目標日）
const { chromium, webkit } = require(process.env.NM + "/playwright-core");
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
  const b = process.env.ONLY === "safari" ? await webkit.launch() : await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" });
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

  if (process.env.SHOTS) { await p.evaluate(() => document.querySelectorAll("dialog[open]").forEach(d => d.close())); await p.screenshot({ path: process.env.SHOTS + "/plan-1.png", fullPage: true }); await p.click("[data-kimeta=stickers]"); await p.screenshot({ path: process.env.SHOTS + "/plan-2.png" }); await p.click("#kimeta-stickers .icon-button"); }

  await step("7日カードとカレンダーにシール反映・横はみ出しゼロ", async () => {
    await p.click("#nav [data-page=records]");
    A.match(await p.textContent(".sp-st-count"), /2まい/);
    A.equal(await p.locator(".sp-week-st svg").count(), 1);
    await p.click(".kimeta-calendar-open");
    A.equal(await p.locator(".sp-cal-st svg").count(), 1);
    A.match(await p.textContent(".sp-cal-memo"), /きょうもがんばった！/);
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + "/plan-3.png" });
    await p.click("#kimeta-calendar [data-kimeta=close]");

    await p.setViewportSize({ width: 320, height: 640 });
    await p.click("#nav [data-page=timer]");
    A.equal(await p.evaluate(() => document.documentElement.scrollWidth), 320);
    await p.setViewportSize({ width: 390, height: 844 });
  });

  await step("エラーなし", async () => A.deepEqual(er, []));

  await b.close();
  s.close();
  process.exit(bad);
})();
