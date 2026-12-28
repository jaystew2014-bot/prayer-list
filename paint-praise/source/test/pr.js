const { B, launch, sleep } = require('./lib');
(async () => { const b = await launch(), p = await b.newPage(); await p.goto(B.replace('/on/', '/local/') + 'print.html'); await sleep(1500);
 const over = await p.evaluate(() => [...document.querySelectorAll('.pg')].map(x => [x.dataset.s, x.scrollHeight - x.clientHeight, ...[...x.querySelectorAll('.card')].map(c => c.scrollHeight - c.clientHeight)])); console.log(JSON.stringify(over));
 await p.pdf({ path: '/tmp/all.pdf', preferCSSPageSize: true, printBackground: true }); await b.close(); })();
