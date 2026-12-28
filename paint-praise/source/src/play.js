// The phone buzzer: scan, tap your color, press BUZZ.
import { openStore } from './store.js';
import { $, esc, ink, fill, isPale, activeTeams, buzzOrder, ord, tone, stayAwake, EVENT_ID, SETTINGS } from './core.js';
const app = $('#app'), S = { live: {}, buzz: {} };
let store, eid, stops = [], buzzStop, my = null, screen = '', sent = null, acked = null, sentAt = 0, late = 0, failed = 0, online = true, notice = '', asking = null, inited = false, busy = false;
const E = p => `events/${eid}/${p}`;
const css = t => `--team:${fill(t.color)};--ink:${ink(t.color)};--edge:${isPale(t.color) ? '#2A1838' : 'rgba(255,255,255,.35)'}`;
const put = (key, html) => { if (key !== screen) { screen = key; app.innerHTML = html; } };
const mine = () => my && S.claims?.[my]?.uid === store.uid;

function render() {
  if (!inited) return;
  const T = S.teams || {};
  if (asking) return askScreen(T[asking.team] && { ...T[asking.team], id: asking.team });
  if (my && T[my] && T[my].on !== false && mine()) return buzzer(T[my]);
  if (my && T[my] && T[my].on !== false && S.claims?.[my]) return put('moved' + my, `<div class="ask" style="${css(T[my])}"><h1>Another phone is now the ${esc(T[my].name)} buzzer</h1><button class="yes" data-take="${esc(my)}">Use this phone instead</button><button class="no" data-clear>Pick a different color</button></div>`);
  pick(T);
}
function pick(T) {
  const L = activeTeams(T);
  if (!L.length) return put('none', '<div class="wait"><h1>Paint &amp; Praise</h1><p>The teams are almost ready. This page will update by itself.</p></div>');
  const h = L.map(t => `<button data-team="${esc(t.id)}" style="${css(t)}">${esc(t.name)}${S.claims?.[t.id] ? '<small>has a phone ✓</small>' : ''}</button>`).join('');
  put('pick' + h + notice, `<div class="pick"><h1>What color is the cone on your table?</h1><p>${notice || 'Tap your color'}</p></div><div class="grid">${h}</div>${store.kind === 'local' ? '<p class="demo">Practice mode: works in this browser only</p>' : ''}`);
}
function askScreen(t) {
  if (!t) { asking = null; return render(); }
  if (asking.wait) return put('wait' + t.id, `<div class="ask" style="${css(t)}"><h1>Asking the host…</h1><p>${esc(t.name)} already has a phone. Please raise your hand so the host can switch it to this one.</p><button class="no" data-back>Go back</button></div>`);
  put('ask' + t.id, `<div class="ask" style="${css(t)}"><h1>${esc(t.name)} already has a phone</h1><p>Is the cone on your table ${esc(t.name.toLowerCase())}?</p><button class="yes" data-take="${esc(t.id)}">Yes, use this phone</button><button class="no" data-back>No, go back</button></div>`);
}
function buzzer(t) {
  put('buzz' + my, `<div class="top"><b></b><span class="net"></span></div><div class="status" role="status"></div><button id="buzz"></button><div class="foot"><button data-change>Wrong color?</button></div>`);
  app.style.cssText = css(t); $('.top b').textContent = t.name + ' Team';
  const n = $('.net'); n.className = 'net' + (online ? '' : ' off'); n.textContent = online ? 'Connected' : 'Offline';
  const L = S.live || {}, O = buzzOrder(S.buzz, S.teams || {}, S.settings?.tieMs ?? SETTINGS.tieMs), me = O.find(b => b.id === my), pend = sent === L.round && acked !== L.round, B = $('#buzz');
  let st, cls = '', big = 'BUZZ', sub = '';
  if (!online) { st = 'RECONNECTING'; sub = 'Hold on, no need to do anything'; }
  else if (pend && (L.open || me)) { cls = 'got'; st = 'SENDING…'; big = '•••'; sub = Date.now() - sentAt > 5000 ? 'Raise your hand if this doesn’t change' : 'Hold on'; }   // nothing is called a buzz until the server confirms it
  else if (me) {
    const p = me.place; cls = p === 1 ? 'got first' : 'got'; big = ord(p);
    st = p === 1 ? 'YOU BUZZED FIRST!' : p === 2 ? 'YOU ARE SECOND!' : p === 3 ? 'YOU ARE THIRD!' : `YOU ARE ${ord(p).toUpperCase()}!`;
    const r = L.res?.[my]; if (r === 'yes') { sub = 'Great job!'; } else if (r === 'no') sub = 'Wait for the next question'; else if (L.turn === my) { st = 'IT’S YOUR TURN!'; } else if (!L.open && Object.values(L.res || {}).includes('yes')) sub = 'Wait for the next question';
  }
  else if (t.buzz === false) st = 'BUZZERS ARE CLOSED';
  else if (L.open) { st = Date.now() - failed < 6000 ? 'THAT DIDN’T GO THROUGH. PRESS AGAIN!' : 'PRESS TO BUZZ'; cls = 'live'; }
  else if (Date.now() - late < 2500) st = 'BUZZERS ARE CLOSED';
  else if (L.view !== 'game') { st = 'BUZZERS ARE CLOSED'; sub = 'Keep this page open'; }
  else if (L.opened) st = 'WAIT FOR THE NEXT QUESTION';
  else st = 'GET READY';
  const s = $('.status'); if (s.textContent !== st) s.textContent = st;
  const h = `<span>${big}</span>${sub ? `<small>${sub}</small>` : ''}`; if (B.dataset.h !== h) { B.dataset.h = h; B.innerHTML = h; }
  B.className = cls; B.setAttribute('aria-disabled', cls !== 'live'); B.setAttribute('aria-label', cls === 'live' ? 'Buzz' : st);
}
async function press() {
  const L = S.live || {}, t = S.teams?.[my]; if (!my || !online || !L.open || !t || t.buzz === false || S.buzz?.[my] || sent === L.round) return;
  const r = L.round, path = E(`buzz/${r}/${my}`); sent = r; acked = null; sentAt = Date.now(); setTimeout(render, 5100); try { navigator.vibrate?.(70); } catch {} tone('buzz'); render();
  try { await store.upd({ [path]: { t: store.ts, d: store.uid } }); acked = r; }
  catch {   // refused, or it went through but the answer got lost on weak Wi-Fi: ask the server which one it was
    const got = await Promise.race([store.get(path).catch(() => null), new Promise(x => setTimeout(x, 4000))]);
    if (got?.d === store.uid) acked = r; else { if (sent === r) sent = null; if (S.live?.round === r && S.live.open) failed = Date.now(); else late = Date.now(); setTimeout(render, 6100); setTimeout(render, 2600); }
  }
  render();
}
async function claim(id) {
  if (busy) return; busy = true;
  const o = {}; for (const t in S.claims || {}) if (t !== id && S.claims[t].uid === store.uid) o[E(`claims/${t}`)] = null;   // one phone, one team
  stayAwake(); tone('tap');
  try {
    await store.upd({ ...o, [E(`devices/${store.uid}`)]: { team: id }, [E(`claims/${id}`)]: { uid: store.uid, at: store.ts } });
    my = id; asking = null; notice = '';
  } catch {
    asking = { team: id, wait: true };
    store.upd({ [E(`requests/${store.uid}`)]: { team: id, at: store.ts } }).catch(() => { asking = null; notice = 'That didn’t work. Please tap your color again.'; render(); });
  }
  busy = false; render();
}
app.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.team) { const id = b.dataset.team, c = S.claims?.[id]; if (c && c.uid !== store.uid) { asking = { team: id }; render(); } else claim(id); }
  else if (b.dataset.take) claim(b.dataset.take);
  else if ('back' in b.dataset) { if (asking?.wait) store.upd({ [E(`requests/${store.uid}`)]: null }).catch(() => {}); asking = null; if (!mine()) my = null; render(); }
  else if ('change' in b.dataset) { put('chg', `<div class="ask"><h1>Change your team color?</h1><p>Your table’s points will not change.</p><button class="no" data-clear>Yes, pick another color</button><button class="yes" data-stay>No, keep ${esc(S.teams[my].name)}</button></div>`); }
  else if ('stay' in b.dataset) render();
  else if ('clear' in b.dataset) { const was = my, o = { [E(`devices/${store.uid}`)]: null }; if (mine()) o[E(`claims/${was}`)] = null; my = null; notice = ''; store.upd(o).catch(() => { my = was; render(); }); render(); }
  else if (b.id === 'buzz') press();
});
app.addEventListener('pointerdown', e => { if (e.target.closest('#buzz')) { e.preventDefault(); press(); } });
document.addEventListener('contextmenu', e => e.preventDefault());
let hid = 0;
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') hid = Date.now(); else if (hid && Date.now() - hid > 2500) store?.kick(); });
addEventListener('pageshow', e => { if (e.persisted) store?.kick(); });

async function open(id) {
  if (id === eid) return; eid = id; stops.forEach(f => f()); buzzStop?.(); stops = []; inited = false; S.live = {}; S.buzz = {}; my = null; let round, need = new Set(['teams', 'live', 'claims']);
  const [dev] = await Promise.all([new Promise(r => { const stop = store.sub(E(`devices/${store.uid}`), v => { r(v); setTimeout(() => stop(), 0); }, () => r(null)); })]);
  my = dev?.team || null;
  for (const k of ['teams', 'live', 'claims', 'settings']) stops.push(store.sub(E(k), v => {
    S[k] = v || {}; need.delete(k); if (!need.size) inited = true;
    if (k === 'live' && S.live.round !== round) { round = S.live.round; sent = null; buzzStop?.(); S.buzz = {}; if (round) buzzStop = store.sub(E(`buzz/${round}`), b => { const had = S.buzz?.[my]; S.buzz = b || {}; if (had && !S.buzz[my]) sent = null; render(); }); }
    // the host may hand a team to this phone after a request
    if (k === 'claims') { const got = Object.keys(S.claims).find(t => S.claims[t].uid === store.uid); if (asking?.wait && got === asking.team) { my = got; asking = null; } }
    render();
  }));
  store.presence(E(`presence/${store.uid}`), 'phone');
}
(async () => {
  const slow = setTimeout(() => { const p = $('.wait p'); if (p) p.textContent = 'Still connecting… If this takes long, turn off Wi-Fi and use your phone’s own data.'; }, 7000);
  try {
    store = await openStore(); let t; window.pp = { store, S };
    store.conn(c => { clearTimeout(t); if (c) { online = true; clearTimeout(slow); render(); } else t = setTimeout(() => { online = false; render(); }, 1500); });
    const q = new URLSearchParams(location.search).get('e');
    if (q) open(q); else store.sub('current', v => open(v || EVENT_ID));
  } catch { app.innerHTML = '<div class="wait"><h1>Paint &amp; Praise</h1><p>The buzzers are not ready yet. Please tell the host.</p></div>'; }
})();
