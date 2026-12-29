// Run with NM pointing at node_modules containing playwright-core. Uses isolated sample data.
const {chromium,webkit}=require(process.env.NM+'/playwright-core');
const A=require('node:assert/strict'), {spawn}=require('node:child_process'), path=require('node:path');
const server=spawn(process.env.PYTHON || 'python3',['-u','-c',`
import tempfile, os
with tempfile.TemporaryDirectory() as tmp:
    os.environ.update(GAKUSHU_NOTE_DIR=tmp, GAKUSHU_LEARNED_DICT=tmp+'/test.json', GAKUSHU_PRELOAD_GEMMA='0', GAKUSHU_CLAUDE_FALLBACK='0')
    import gakushu_mac_server as app
    s=app.StudyServer(('127.0.0.1',0),app.Handler)
    n=s.notebook
    n.record('test','voice','',stats={'active_ms':50})
    n.record('test','english','apple','りんご','英語')
    n.record('test','qa','鎌倉','源頼朝','歴史',card={'q':'鎌倉幕府を開いたのは？','a':'源頼朝'})
    print('ready',s.server_port)
    s.serve_forever()
`],{cwd:path.resolve(__dirname,'../../watch-gakushu-unit1/tools'),stdio:['ignore','pipe','inherit']});
(async()=>{
  let browser;
  try {
    const port=await new Promise((resolve,reject)=>{
      server.on('exit',()=>reject(Error('test server exited')));
      server.stdout.on('data',buf=>{const m=buf.toString().match(/ready (\d+)/); if(m)resolve(m[1])});
    });
    const safari=!!process.env.ONLY;
    browser=await(safari?webkit:chromium).launch(safari?{executablePath:process.env.WEBKIT}:{executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
    const p=await browser.newPage({viewport:{width:820,height:1080},hasTouch:true});
    p.setDefaultTimeout(4000);
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    const direct='http://127.0.0.1:'+port+'/app/?kaiwa=1';
    await p.goto(direct);
    await p.click('[data-code]');
    const code = (await p.textContent('[data-code]')).slice(0,6);
    A.match(code,/^[0-9]{6}$/);
    const phone=await browser.newPage({viewport:{width:375,height:667},hasTouch:true});
    phone.setDefaultTimeout(4000);
    await phone.route('**/notebook', async route => {
      if (route.request().postDataJSON().op === 'list') return route.fulfill({status:401,json:{}});
      return route.continue();
    });
    await phone.goto(direct);
    await phone.fill('[data-pair] input',code);
    await phone.unroute('**/notebook');
    await phone.click('[data-pair] button');
    await phone.locator('.grip').first().waitFor();
    await phone.close();
    await p.goto('http://127.0.0.1:'+port+'/app/');
    await p.evaluate(()=>{const d=initial();Object.assign(d.settings,{introduced:true,name:'テスト',mascot:'しろ'});localStorage.setItem('mikke.prototype.v1',JSON.stringify(d))});
    await p.reload();
    const go=action=>p.click('[data-minaosi='+action+']');
    await p.evaluate(()=>document.querySelectorAll("dialog[open]").forEach(d=>d.close()));
    await go('open');await go('notes');
    const grips=p.locator('.grip'), box=p.locator('.note-box'), items=()=>p.evaluate(()=>minaosi.items());
    await grips.first().waitFor();
    const center=async l=>{const {x,y,width,height}=await l.boundingBox();return {x:x+width/2,y:y+height/2}};
    const a=await center(grips.first()),b=await center(box);
    await p.mouse.move(a.x,a.y);await p.mouse.down();await p.mouse.move(a.x-60,a.y);await p.mouse.up();
    A.equal((await items()).length,0);
    await grips.first().dragTo(box);
    await grips.first().click();
    A.equal((await items()).length,1);
    A.equal((await items())[0].subject,'社会');
    if (!safari) {
      const c=await p.context().newCDPSession(p);
      const touch=(type,...touchPoints)=>c.send('Input.dispatchTouchEvent',{type,touchPoints});
      await touch('touchStart',await center(grips.last()));await touch('touchMove',b);await touch('touchEnd');
    } else await grips.last().tap();
    A.deepEqual((await items()).map(i=>i.subject),['社会','英語']);
    await p.locator('[data-report]').last().click();
    await p.fill('#kaiwa textarea','テスト訂正');
    await p.click('#kaiwa form button.primary');await p.getByText('Macに保存済み',{exact:false}).last().waitFor();
    await p.setViewportSize({width:320,height:600});
    A.ok(await p.evaluate(()=>document.querySelector('#kaiwa').scrollWidth<=document.querySelector('#kaiwa').clientWidth));
    await box.click(); await p.getByText('鎌倉幕府を開いたのは？').waitFor();
    await go('edit');await p.click('.minaosi-form label:has([value="国語"])');await p.click('.minaosi-form [type=submit]');
    await go('show'); await go('yes');
    await p.reload(); A.equal((await items())[0].subject,'国語'); A.equal((await items())[0].ok,0);
    const day = await p.evaluate(()=>new Date().setHours(12,0,0,0));
    for (const [days,expected] of [[1,1],[2,1],[3,2],[7,3]]) {
      await p.clock.setFixedTime(new Date(day+days*86400000));
      await p.evaluate(()=>document.querySelectorAll("dialog[open]").forEach(d=>d.close()));
      await go('open');
      await p.click('[data-minaosi=start][data-subject="小テストBOX"]');
      for (let i=0; i<2; i++) {await go('show');await go('yes');}
      A.deepEqual((await items()).map(i=>i.ok),[expected,expected]);
      await go('home'); await go('close');
      await p.locator('#minaosi').waitFor({state:'detached'});
    }
    A.deepEqual(errors,[]);console.log('OK',safari?'WebKit':'Chrome','drag, cancel, dedupe, touch, report, edit, persistence');
  } finally {if(browser)await browser.close(); server.kill();}
})().catch(err=>{console.error(err);process.exitCode=1});
