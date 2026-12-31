const { B, launch, sleep, devices } = require('./lib');
(async () => { const b = await launch(); const N = await (await b.newContext({ ...devices['iPhone SE'] })).newPage(); await N.goto(B); await N.click('[data-team=green]'); await sleep(900);
await N.evaluate(() => { const u = pp.store.upd.bind(pp.store); window.lg = []; pp.store.upd = o => { lg.push('start ' + Object.keys(o)); const p = u(o); p.then(() => lg.push('ok ' + Object.keys(o)), e => lg.push('no ' + e.message)); return p; }; document.addEventListener('click', e => lg.push('click ' + e.target.outerHTML.slice(0, 80)), true); });
await N.click('[data-take]'); await sleep(1500); console.log(await N.evaluate(() => lg), (await N.innerText('#app')).slice(0, 40)); await b.close(); })();
