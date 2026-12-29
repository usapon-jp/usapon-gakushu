// A temporary browser profile, synthetic files and the local study app. No real records.
const {chromium,webkit}=require(process.env.NM+'/playwright-core');
const assert=require('node:assert/strict');
(async()=>{
  for (const engine of [chromium,webkit]) {
    const b=await engine.launch({executablePath:engine===chromium?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':process.env.WEBKIT});
    try {
      const p=await b.newPage({hasTouch:true,viewport:{width:375,height:667}});
      p.setDefaultTimeout(4000);
      const errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      await p.goto(process.env.APP_URL||'http://127.0.0.1:8080/app/');
      const data=await p.evaluate(()=>{
        const s=initial();
        Object.assign(s.settings,{introduced:true,name:'テスト',mascot:'しろ'});
        s.records=[{id:'old',type:'focus',name:'数学',at:Date.now()-86400000,duration:60000,points:3}];
        const key='mikke.prototype.v1';
        return {format:'jp.usapon.room.migration',version:1,local:{[key]:JSON.stringify(s)},media:[],omitted:[],gakushu:{[key]:JSON.stringify(s)}};
      });
      const upload=(d,selector='[data-add-records]')=>p.setInputFiles(selector,{name:'usapon-gakushu-hikkoshi.txt',mimeType:'text/plain',buffer:Buffer.from(JSON.stringify(d))});
      const open=async()=>{await p.waitForTimeout(450);
        await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
        await p.waitForTimeout(200);
        await p.tap('[data-action="open-settings"]');
        await p.locator('summary:has-text("うさぽんルームからの引き継ぎ")').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
        await p.waitForTimeout(200);await p.tap('summary:has-text("うさぽんルームからの引き継ぎ")')};
      const snap=()=>p.evaluate(()=>localStorage.getItem('mikke.prototype.v1'));
      await upload(data,'[data-hikkoshi-file]');
      await p.waitForSelector('[data-hikkoshi=reload]');
      await p.reload();
      await p.evaluate(()=>{
        state.records.push({id:loginId(Date.now()),type:'login-bonus',at:Date.now()-1000,points:1});state.records.push({id:'mine',type:'focus',name:'英語',duration:60000,points:5,at:Date.now()});
        state.settings.room='今のお部屋';state.shownReward='mine';save();
        localStorage.setItem('minaosi-v1','{"items":[]}');
      });
      await open();
      const key='mikke.prototype.v1', before=await snap(), source=JSON.parse(data.gakushu[key]);
      source.records[0].points=200;
      const row={...source.records[0],id:'today',at:Date.now()-5000,points:4};
      source.records.push(row,row);
      source.settings.name='別の人';
      data.gakushu[key]=JSON.stringify(source);
      await upload(data);
      await p.getByText(/名前が違う/).waitFor();
      assert.equal(await snap(),before);
      source.settings.name='テスト';
      data.gakushu[key]=JSON.stringify(source);
      let message='';
      p.once('dialog',async d=>{message=d.message();await d.dismiss()});
      await upload(data);
      await p.waitForFunction(()=>!document.querySelector('#editor').dataset.busy);
      assert.match(message,/1件（4 pt）/);assert.equal(await snap(),before);
      p.once('dialog',d=>d.accept());
      await upload(data);
      await p.waitForSelector('[data-hikkoshi=reload]');
      const expected=JSON.parse(before);
      expected.records.splice(1,0,row);
      assert.deepEqual(JSON.parse(await snap()),expected);
      await p.reload();await open();
      const now=await snap();
      await upload(data);
      await p.getByText(/新しく追加する記録はない/).waitFor();
      assert.equal(await snap(),now);
      assert.equal(await p.evaluate(()=>localStorage.getItem('minaosi-v1')),'{"items":[]}');
      assert.deepEqual(errors,[]);
      console.log(engine.name(),'OK initial, wrong name, cancel, append once, preserve existing data, reload');
    } finally {await b.close()}
  }
})().catch(e=>{console.error(e);process.exitCode=1});
