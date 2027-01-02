// 一時プロファイルで起動ファイルの通信失敗と再読み込みを確認する。
const {webkit} = require(process.env.NM + "/playwright-core");
const assert = require("node:assert/strict");
(async () => {
  const browser = await webkit.launch({executablePath: process.env.WEBKIT});
  try {
    for (const file of ["app.js", "gakushu/hokan.js"]) {
      const page = await browser.newPage({isMobile:true, hasTouch:true, viewport:{width:390,height:844}});
      page.setDefaultTimeout(5000);
      await page.route(url => url.pathname.endsWith("/" + file), route => route.abort());
      await page.goto(process.env.APP_URL || "http://127.0.0.1:8080/app/");
      assert.equal(await page.locator("#startup p").first().innerText(), "アプリを開けませんでした");
      assert.equal(await page.evaluate(() => localStorage.getItem("mikke.prototype.v1")), null);
      await page.unrouteAll();
      await page.tap("#startup button");
      await page.waitForSelector("#nav [data-page=timer]");
      assert.equal(await page.locator("#startup").count(), 0);
      await page.close();
      console.log("OK", file);
    }
  } finally { await browser.close(); }
})();
