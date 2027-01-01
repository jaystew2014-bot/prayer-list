const { launch, sleep } = require('./lib');
(async()=>{let n=0,k=0;const ok=(x,m,d='')=>{n++;if(x)k++;console.log(x?'ok  ':'FAIL',m,d)};const b=await launch(),c=await b.newContext({viewport:{width:1340,height:900}}),h=await c.newPage(),t=await c.newPage();for(const p of[h,t])p.on('pageerror',e=>console.log('FAIL page error',e.message));
await h.goto('http://127.0.0.1:8080/local/host.html?mode=local');await sleep(2500);await t.goto('http://127.0.0.1:8080/local/tv.html?mode=local');await sleep(1200);await t.mouse.click(900,450);await sleep(1000);
const tv=()=>t.evaluate(()=>pp.stage.slideId);
ok(await h.locator('#pick .rot').count()>5,'rotate buttons on pictures');ok(await h.locator('.rotbar').count()===0,'no bar before picking');
const ids=await h.evaluate(()=>Object.entries(pp.S.slides).filter(([k,s])=>s.on!==false).sort((a,b)=>a[1].n-b[1].n).map(x=>x[0]));const P=[ids[2],ids[5],ids[7]];
for(const id of P){await h.locator(`#pick .rot[data-id="${id}"]`).click();await sleep(300)}
ok(await h.evaluate(a=>a.every(id=>pp.S.slides[id].rot===true),P),'picks saved');ok(await h.locator('#pick .rot.on').count()===3,'picked buttons light up');
ok((await h.locator('.rotbar').innerText()).includes('Rotate my 3 picked slides'),'bar offers 3');
await h.locator('.rotbar [data-a=rotpicks]').click();await sleep(800);
ok(await h.evaluate(a=>pp.S.live.slide===a&&!!pp.S.live.loop,P[0]),'starts on first pick');ok(await tv()===P[0],'TV shows first pick',await tv());
await sleep(12500);ok(await tv()===P[1],'TV moves to second pick',await tv());await sleep(12200);ok(await tv()===P[2],'TV moves to third pick',await tv());await sleep(12200);ok(await tv()===P[0],'TV wraps to first',await tv());
ok((await h.locator('.rotbar').innerText()).includes('Stop rotating'),'bar shows stop');await h.locator('.rotbar [data-a=still]').click();await sleep(500);ok(await h.evaluate(()=>!pp.S.live.loop),'stop ends it');
await h.locator(`#pick .rot[data-id="${P[1]}"]`).click();await sleep(400);ok(await h.evaluate(x=>!pp.S.slides[x].rot,P[1]),'tap again removes');
await h.locator('.rotbar [data-a=rotclear]').click();await sleep(500);ok(await h.evaluate(()=>!Object.values(pp.S.slides).some(s=>s.rot)),'clear picks');ok(await h.locator('.rotbar').count()===0,'bar gone');
console.log(`${k}/${n}`);await b.close()})();
