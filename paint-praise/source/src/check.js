// System check: 15 pretend phones run through a whole round against the real database.
import { FireStore, hasFirebase } from './store.js';
import { $, PALETTE, buzzOrder, esc } from './core.js';
const out = $('#out'), EV = 'systemcheck', E = p => `events/${EV}/${p}`, N = Math.min(40, +(new URLSearchParams(location.search).get('n')) || 15);
const log = (ok, t, d = '') => { out.insertAdjacentHTML('beforeend', `<li class="${ok === null ? '' : ok ? 'ok' : 'bad'}"><b>${ok === null ? '•' : ok ? '✓' : '✕'}</b><span>${esc(t)}<small>${esc(d)}</small></span></li>`); if (ok === false) fails++; };
const denied = p => p.then(() => false, () => true), wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
async function run() {
  fails = 0; out.innerHTML = ''; $('#go').disabled = true; $('#sum').textContent = 'Testing…'; const phones = []; let host;
  try {
    host = await new FireStore({ name: 'pp0' }).ready();
    const isHost = await host.get('index').then(() => true, () => false);
    if (!isHost) { $('#sum').innerHTML = 'Please <a href="host.html">sign in to the host dashboard</a> in this browser first, then come back.'; return; }
    log(true, 'Host sign-in works');
    const T = Array.from({ length: N }, (_, i) => ['k' + i, { name: PALETTE[i % PALETTE.length][1] + (i >= PALETTE.length ? ' 2' : ''), color: PALETTE[i % PALETTE.length][2], n: i, on: true, buzz: true }]);
    await host.upd({ [`events/${EV}`]: { meta: { name: 'System check' }, teams: Object.fromEntries(T), live: { view: 'game', game: 'practice', open: false, round: 'a1' }, words: { w1: { w: 'secret' } }, presence: { [host.uid]: { on: true, at: 1, role: 'host' } } } });
    const t0 = performance.now();
    for (let i = 0; i < N; i += 5) phones.push(...await Promise.all(Array.from({ length: Math.min(5, N - i) }, (_, j) => new FireStore({ memory: true, name: `sim${i + j}-${Date.now()}` }).ready())));
    phones.forEach(p => p.presence(E('presence/' + p.uid), 'phone'));
    log(true, `${N} phones connected`, `${((performance.now() - t0) / 1000).toFixed(1)} seconds for all of them`);
    const claim = async (p, id) => { await p.upd({ [E('devices/' + p.uid)]: { team: id } }); await p.upd({ [E('claims/' + id)]: { uid: p.uid, at: p.ts } }); };
    await Promise.all(phones.map((p, i) => claim(p, 'k' + i))); const c = await host.get(E('claims')); log(Object.keys(c || {}).length === N, 'Every phone picked its own team');
    await wait(1200);
    log(await denied(claim(phones[0], 'k1')), 'A phone cannot take a color that is already in use'); await phones[0].upd({ [E('devices/' + phones[0].uid)]: { team: 'k0' } });
    const buzz = (p, id, r = 'a1') => p.upd({ [E(`buzz/${r}/${id}`)]: { t: p.ts, d: p.uid } });
    log(await denied(buzz(phones[0], 'k0')), 'Buzzing before the host opens buzzers is blocked');
    log(await denied(buzz(phones[0], 'k5')), 'A phone cannot buzz for a different team');
    await host.upd({ [E('live/open')]: true }); await wait(400);
    const ms = await Promise.all(phones.map(async (p, i) => { const a = performance.now(); await buzz(p, 'k' + i); return performance.now() - a; }));
    const B = await host.get(E('buzz/a1')), O = buzzOrder(B, Object.fromEntries(T)); log(O.length === N, `All ${N} teams buzzed at the same moment and every one was recorded`, `Typical trip to the database: ${Math.round(ms.sort((a, b) => a - b)[N >> 1])} ms`);
    log(O.every((b, i) => !i || b.t >= O[i - 1].t), 'The order follows the database clock, not the phones’ clocks', O.slice(0, 5).map(b => T.find(t => t[0] === b.id)[1].name).join(', ') + '…');
    const again = await Promise.all(phones.map((p, i) => denied(buzz(p, 'k' + i)))); log(again.every(Boolean), 'Buzzing twice on the same question is blocked');
    log(await denied(phones[2].upd({ [E('buzz/a1/k2/t')]: 1 })), 'A phone cannot change its own time to look faster');
    log(await denied(phones[1].upd({ [E('ledger/x')]: { team: 'k1', pts: 100, at: 1 } })), 'A phone cannot give itself points');
    log(await denied(phones[1].upd({ [E('live/open')]: false })), 'A phone cannot control buzzers or slides');
    log(await denied(phones[1].get(E('words'))), 'A phone cannot peek at the word bank');
    log(await denied(phones[1].get('owner/passcode')), 'Nobody can read the host passcode'); log(await denied(phones[1].upd({ ['hosts/' + phones[1].uid]: 'wrong-guess' })), 'A wrong passcode is refused');
    await host.upd({ [E('live')]: { view: 'game', open: true, round: 'a2' } }); await wait(300); log(await buzz(phones[3], 'k3', 'a2').then(() => true, () => false), 'A new question resets every buzzer');
    phones[4].drop(); await wait(2500); const back = new Promise(r => { phones[4].conn(x => x && r(true)); setTimeout(() => r(false), 9000); }); phones[4].resume(); await back; log(await buzz(phones[4], 'k4', 'a2').then(() => true, () => false), 'A phone that lost its connection came back and could buzz');
    phones[5].drop(); await wait(3000); const spare = phones[6]; await spare.upd({ [E('claims/k6')]: null }); log(await claim(spare, 'k5').then(() => true, () => false), 'A second phone can take over for a phone that died');
  } catch (e) { log(false, 'The check stopped early', String(e.message || e)); }
  finally {
    if (host) { await host.upd({ [`events/${EV}`]: null }).catch(() => {}); await host.close(); } await Promise.all(phones.map(p => { p.resume(); return p.close(true); }));
    if (out.children.length) $('#sum').textContent = fails ? `${fails} ${fails === 1 ? 'check' : 'checks'} failed. Send a screenshot of this page for help.` : 'Everything passed. The live system is ready.';
    $('#sum').dataset.done = fails; $('#go').disabled = false;
  }
}
if (!hasFirebase()) { $('#sum').textContent = 'The online database is not connected yet, so there is nothing to check.'; $('#go').hidden = true; } else $('#go').onclick = run;
