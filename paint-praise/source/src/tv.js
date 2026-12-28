import { openStore, mode, hasFirebase, LS } from './store.js';
import { Stage } from './stage.js';
import { $, EVENT_ID, stayAwake, tone, saveSnap, keepMedia, loadMedia } from './core.js';
const S = { ready: false }, bar = $('#net'), start = $('#start');
const stage = new Stage($('#stage'));
let store, eid, stops = [], need, stopCur, netT;
const show = () => stage.set({ ...S, now: () => store.now() });
function open(id) {
  if (id === eid) return; eid = id; stops.forEach(f => f()); stops = []; for (const k of Object.keys(S)) delete S[k]; S.ready = false; need = new Set(['live', 'teams', 'slides', 'settings', 'meta', 'timeline', 'ledger', 'claims']);
  let buzzStop, round;
  for (const k of ['live', 'teams', 'slides', 'settings', 'meta', 'timeline', 'ledger', 'claims', 'media'])
    stops.push(store.sub(`events/${eid}/${k}`, v => {
      S[k] = v; need.delete(k);
      if (k === 'live' && v?.round !== round) { round = v?.round; buzzStop?.(); S.buzz = {}; if (round) buzzStop = store.sub(`events/${eid}/buzz/${round}`, b => { S.buzz = { [round]: b || {} }; if (S.ready) show(); }); }
      if (!need.size && !S.ready) { S.ready = true; $('#boot').hidden = true; }
      if (k === 'media' && v && store.kind === 'online') keepMedia(id, v);
      if (k === 'slides' && store.kind === 'local') loadMedia(id, v).then(m => { S.media = { ...m, ...S.media }; if (S.ready) show(); });
      if (S.ready) show();
    }));
  stops.push(() => buzzStop?.());
  store.presence(`events/${eid}/presence/${store.uid}`, 'tv');
}
setInterval(() => { if (S.ready && eid && store.kind === 'online') saveSnap(eid, { live: S.live, teams: S.teams, slides: S.slides, settings: S.settings, meta: S.meta, timeline: S.timeline, ledger: S.ledger }, ['words', 'turns']); }, 5000);
// When the host page switches to or from no-internet mode, follow along in place. No reload means the TV stays
// full screen, keeps its sound, and keeps showing the last picture until the new one is ready.
addEventListener('storage', e => { if (e.key === 'pp.mode' && e.newValue !== e.oldValue) follow(); });
const want = () => mode() === 'online' && hasFirebase() ? 'online' : 'local';
let moving; async function follow() {
  if (moving) return; if (!store) return location.reload(); moving = true; clearTimeout(netT); netT = setTimeout(() => { bar.hidden = false; }, 4000);
  try {
    for (let i = 0; i < 40 && mode() === 'online' && LS.get('pp.push'); i++) await new Promise(r => setTimeout(r, 500));   // let the host send its scores first
    if (want() !== store.kind) { stops.forEach(f => f()); stops = []; stopCur?.(); const old = store; await old.close?.(); eid = null; await connect(); } else { clearTimeout(netT); bar.hidden = true; }
  } catch { location.reload(); }
  moving = false; if (want() !== store.kind) follow();
}
const full = async () => { try { await document.documentElement.requestFullscreen(); } catch {} };
start.onclick = () => { start.hidden = true; full(); stayAwake(); tone('tap'); };
addEventListener('keydown', e => { if (e.key === 'f' || e.key === 'F') full(); if (e.key === 'Enter' && !start.hidden) start.click(); });
document.addEventListener('dblclick', full);
let idle; const wake = () => { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.add('idle'), 2500); }; addEventListener('mousemove', wake); wake();
async function connect() {
  store = await openStore({ name: 'pp0' }); const me = store;
  store.conn(c => { if (store !== me) return; clearTimeout(netT); if (c) bar.hidden = true; else netT = setTimeout(() => { bar.hidden = false; }, 4000); });
  const q = new URLSearchParams(location.search).get('e');
  if (q) open(q); else stopCur = store.sub('current', v => open(v || EVENT_ID));
  window.pp = { store, S, stage };
}
(async () => {
  try { await connect(); } catch (e) { $('#boot p').textContent = 'The display could not connect. Check the internet, then refresh this page.'; }
})();
