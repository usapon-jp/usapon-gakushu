const {chromium,webkit}=require(process.env.NM+'/playwright-core');
const assert=require('node:assert/strict');
(async()=>{
  const b=process.env.WEBKIT?await webkit.launch({executablePath:process.env.WEBKIT}):await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  try {
    const ctx=await b.newContext({isMobile:true,hasTouch:true,viewport:{width:390,height:844}});
    const p=await ctx.newPage(),url=process.env.APP_URL||'http://127.0.0.1:8080/app/';
    p.on('pageerror',e=>console.log(e.message));
    p.on('response',r=>{if(!r.ok())console.log(r.status(),r.url())});
    await p.goto(url);
    await p.locator('study-offline').filter({hasText:'外でも使えます'}).first().waitFor({timeout:120000});
    console.log('ready');
    const raw=await p.evaluate(async()=>{
      const d=initial();Object.assign(d.settings,{introduced:true,name:'テスト',mascot:'しろ'});
      d.records.push({id:'login-bonus:'+dateKey(Date.now()),type:'login-bonus',points:1,at:Date.now()});
      d.shownReward=d.records.at(-1).id;
      localStorage.setItem('mikke.prototype.v1',JSON.stringify(d));
      localStorage.setItem('minaosi-v1',JSON.stringify({v:1,items:[{id:'q1',q:'test',a:'answer',qPhoto:'pic1',ok:1}]}));
      localStorage.setItem('kimeta-v1',JSON.stringify({v:1,list:[],notes:{},events:[],prefs:{}}));
      await new Promise((ok,no)=>{const r=indexedDB.open('minaosi-photos',1);r.onupgradeneeded=()=>r.result.createObjectStore('photos');r.onsuccess=()=>{const t=r.result.transaction('photos','readwrite');t.objectStore('photos').put(new Uint8Array([1,2,3]).buffer,'pic1');t.oncomplete=ok;t.onabort=no;}});
      return (await roomMigration.exportFile()).text();
    });
    const fresh=await b.newPage();
    await fresh.goto(url);
    await fresh.setInputFiles('[data-hikkoshi-file]',{name:'transfer.txt',mimeType:'text/plain',buffer:Buffer.from(raw)});
    await fresh.waitForSelector('[data-hikkoshi=reload]',{timeout:5000}).catch(async e=>{console.log(await fresh.locator('body').innerText());throw e});
    const copied=JSON.parse(await fresh.evaluate(async()=>(await roomMigration.exportFile()).text()));
    assert.equal(copied.extra['minaosi-v1'].items[0].ok,1);
    assert.equal(copied.media.find(m=>m.store==='photos').base64,'AQID');
    await fresh.close();
    console.log('migration OK');
    await p.close();
    await ctx.setOffline(true);
    const q=await ctx.newPage();
    q.on('pageerror',e=>console.log(e.message));
    await q.goto(url);
    q.setDefaultTimeout(6000);
    await q.tap('#nav [data-page=timer]');
    await q.tap('[data-action=start-timer]');
    await q.reload();
    await q.waitForSelector('#timer-value');
    assert.equal(await q.evaluate(()=>minaosi.items()[0].ok),1);
    assert.equal(await q.evaluate(async()=>(await fetch('hakoniwa/ko/deer.glb')).ok),true);
    console.log('offline OK');
  } finally {await b.close()}
})();
