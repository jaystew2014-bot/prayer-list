import { openStore, mode, hasFirebase, LS } from './store.js';
import { Stage } from './stage.js';
import { $, EVENT_ID, stayAwake, tone, saveSnap, keepMedia, loadMedia } from './core.js';
const S = { ready: false }, bar = $('#net'), start = $('#start');
const stage = new Stage($('#stage'));
let store, eid, stops = [], need, stopCur, netT;
const show = () => { stage.set({ ...S, now: () => store.now() }); video(); };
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
start.onclick = () => { start.hidden = true; full(); stayAwake(); tone('tap'); video(); };
// Music videos: a YouTube player in its own layer over the slides. It only plays while the host has it on the TV,
// pauses the moment anything else is shown, and picks up where it left off next time.
const box = $('#yt'), vnote = $('#vnote'), yt = { why: '', p: null, ready: false, key: '', n: 0, bad: 0, failed: false };
const place = () => { const k = Math.min(innerWidth / 1920, innerHeight / 1080); box.style.cssText = `left:${(innerWidth - 1920 * k) / 2 + 160 * k}px;top:${(innerHeight - 1080 * k) / 2 + 36 * k}px;width:${1600 * k}px;height:${900 * k}px;border-radius:${26 * k}px`; }; addEventListener('resize', place); place();
const wantVideo = () => S.ready && S.live?.view === 'video' && S.settings?.yt && start.hidden ? S.settings.yt : '';
const wantPlay = () => !!wantVideo() && S.live.vid?.on !== false;
function api() {
  if (yt.loading) return; yt.loading = true; yt.failed = false; const s = document.createElement('script'), fail = () => { if (yt.ready) return; yt.loading = false; yt.failed = true; yt.why = 'YouTube did not load. Check the internet.'; s.remove(); video(); }, t = setTimeout(fail, 15000);
  window.onYouTubeIframeAPIReady = () => { yt.p = new YT.Player('ytp', { width: '100%', height: '100%', playerVars: { rel: 0, playsinline: 1, origin: location.origin }, events: { onReady: () => { clearTimeout(t); yt.ready = true; yt.failed = false; video(); }, onStateChange: e => { if (e.data === 1) { yt.bad = 0; if (!wantPlay()) yt.p.pauseVideo(); } if (e.data === 0 && yt.key[0] === 'v' && wantPlay()) { yt.p.seekTo(0); yt.p.playVideo(); } }, onError: e => { yt.why = { 2: 'The link is not right.', 5: 'YouTube’s player had a problem.', 100: 'The video is private or was removed.', 101: 'YouTube won’t let this video play here.', 150: 'YouTube won’t let this video play here.' }[e.data] || 'YouTube would not play it.'; yt.why += ` (code ${e.data})`; if (++yt.bad > 6 || yt.key[0] === 'v') { yt.failed = true; video(); } else setTimeout(() => yt.p.nextVideo(), 600); } } }); };
  s.src = 'https://www.youtube.com/iframe_api'; s.onerror = fail; document.head.append(s);
}
function video() {
  const w = wantVideo(), n = S.live?.vid?.n || 0; vnote.hidden = !(w && yt.failed); if (vnote.textContent !== yt.why) vnote.textContent = yt.why;
  if (!w) { box.classList.add('off'); if (yt.ready) try { if ([1, 3].includes(yt.p.getPlayerState())) yt.p.pauseVideo(); } catch {} if (S.live?.view !== 'video') { yt.bad = 0; yt.failed = false; } return; }
  if (!yt.ready) { if (!yt.failed) api(); return; }
  if (yt.key !== w) {   // a new playlist, or the first time: start it (after a refresh, near where it was)
    let was = {}; try { was = JSON.parse(sessionStorage['pp.yt'] || '{}'); } catch {} if (was.key !== w) was = {};
    yt.key = w; yt.n = n; yt.bad = 0; yt.failed = false; const id = w.slice(2);
    if (w[0] === 'l') { yt.p.loadPlaylist({ listType: 'playlist', list: id, index: was.i || 0, startSeconds: was.t || 0 }); setTimeout(() => { try { yt.p.setLoop(true); } catch {} }, 3000); } else yt.p.loadVideoById(id, was.t || 0);
  } else if (yt.n !== n) { yt.n = n; if (w[0] === 'l') yt.p.nextVideo(); }
  box.classList.toggle('off', yt.failed); const st = yt.p.getPlayerState(); if (wantPlay()) { if (st === 2 || st === 5) yt.p.playVideo(); } else if (st === 1 || st === 3) yt.p.pauseVideo();
}
setInterval(() => { try { if (yt.ready && yt.p.getPlayerState() === 1) sessionStorage['pp.yt'] = JSON.stringify({ key: yt.key, i: yt.key[0] === 'l' ? Math.max(0, yt.p.getPlaylistIndex()) : 0, t: Math.floor(yt.p.getCurrentTime()) }); } catch {} }, 4000);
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
