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
// Going full screen uses up the click, so the video player gets its start first and full screen follows a moment later.
start.onclick = () => {
  start.hidden = true; stayAwake(); tone('tap'); yt.clickAt = Date.now(); if (!saved()) { video(); return full(); }
  const t0 = Date.now(), go = () => { warm(); video(); setTimeout(full, 400); }, wait = () => (yt.warm || (yt.ready && state() === 5) || Date.now() - t0 > 3500) ? go() : setTimeout(wait, 100); wait();
};
// Music videos: a YouTube player in its own layer over the slides. It only plays while the host has it on the TV,
// pauses the moment anything else is shown, and picks up where it left off next time.
// Browsers only let the FIRST video start with sound just after a click on this page. After that one, play, pause and
// skip all work by themselves. So the player is made ready as soon as a playlist is saved, and "Click to start the show"
// plays it almost silently for a moment and pauses it (the warm-up). If that was missed, the TV asks for one click.
const box = $('#yt'), vnote = $('#vnote'), yt = { why: '', p: null, ready: false, key: '', n: 0, bad: 0, failed: false, warm: false, clickAt: 0, askAt: 0, downAt: 0, tryAt: 0 };
const place = () => { const k = Math.min(innerWidth / 1920, innerHeight / 1080); box.style.cssText = `left:${(innerWidth - 1920 * k) / 2 + 96 * k}px;top:${(innerHeight - 1080 * k) / 2 + 12 * k}px;width:${1728 * k}px;height:${972 * k}px;border-radius:${22 * k}px`; }; addEventListener('resize', place); place();
const saved = () => (S.ready && S.settings?.yt) || '';
const wantVideo = () => S.live?.view === 'video' && start.hidden ? saved() : '';
// Music only: the same playlist as sound under a slide, the QR code or the scores. Never under a game, a game's title slide, the winner or worship.
const musicOn = () => { const l = S.live || {}; if (!l.vid?.bg || !start.hidden || !saved()) return false; if (l.view === 'join' || l.view === 'board') return true; if (l.view !== 'slides') return false; const t = S.slides?.[stage.slideId]?.type; return t !== 'title' && t !== 'worship'; };
const active = () => wantVideo() || (musicOn() ? saved() : '');
const wantPlay = () => !!active() && S.live.vid?.on !== false;
const state = () => { try { return yt.p.getPlayerState(); } catch { return -9; } };
const going = () => [1, 3].includes(state());
const vol = () => { const v = S.live?.vid?.vol; return typeof v === 'number' ? Math.max(0, Math.min(100, v)) : 100; };
function api() {
  if (yt.loading || yt.ready) return; yt.loading = true; yt.tryAt = Date.now(); const s = document.createElement('script'), fail = () => { if (yt.ready) return; yt.loading = false; yt.downAt = Date.now(); yt.why = 'YouTube did not load. Check the internet.'; s.remove(); video(); }, t = setTimeout(fail, 15000);
  window.onYouTubeIframeAPIReady = () => { yt.p = new YT.Player('ytp', { width: '100%', height: '100%', playerVars: { rel: 0, playsinline: 1, origin: location.origin }, events: { onReady: () => { clearTimeout(t); yt.ready = true; yt.downAt = 0; video(); },
    onStateChange: e => {
      if (e.data === 5) { warm(); if (wantPlay()) video(); }
      if (e.data === 1) { yt.bad = 0; yt.warm = true; if (!yt.loop && yt.key[0] === 'l') { yt.loop = true; try { yt.p.setLoop(true); } catch {} } if (wantPlay()) { yt.askAt = 0; note(); } else setTimeout(() => { if (!wantPlay() && going()) yt.p.pauseVideo(); }, 700); }
      if (e.data === 0 && yt.key[0] === 'v' && wantPlay()) { yt.p.seekTo(0); yt.p.playVideo(); } },
    onError: e => { yt.why = { 2: 'The link is not right.', 5: 'YouTube’s player had a problem.', 100: 'The video is private or was removed.', 101: 'YouTube won’t let this video play here.', 150: 'YouTube won’t let this video play here.' }[e.data] || 'YouTube would not play it.'; yt.why += ` (code ${e.data})`; if (++yt.bad > 6 || yt.key[0] === 'v') { yt.failed = true; video(); } else setTimeout(() => yt.p.nextVideo(), 600); } } }); };
  s.src = 'https://www.youtube.com/iframe_api'; s.onerror = fail; document.head.append(s);
}
function cue(w) {   // get a playlist ready without playing it (after a refresh, near where it was)
  let was = {}; try { was = JSON.parse(sessionStorage['pp.yt'] || '{}'); } catch {} if (was.key !== w) was = {};
  yt.key = w; yt.n = S.live?.vid?.n || 0; yt.top = S.live?.vid?.top || 0; yt.bad = 0; yt.failed = false; yt.loop = false; const id = w.slice(2);
  if (w[0] === 'l') yt.p.cuePlaylist({ listType: 'playlist', list: id, index: was.i || 0, startSeconds: was.t || 0 }); else yt.p.cueVideoById(id, was.t || 0);
}
function warm() { if (!yt.ready || yt.warm || !yt.key || wantPlay() || Date.now() - yt.clickAt > 4000) return; try { yt.p.setVolume(2); yt.p.playVideo(); } catch {} setTimeout(() => { if (!wantPlay() && going()) yt.p.pauseVideo(); }, 6000); }
function note() {
  const w = active(), bad = w && (yt.failed || (!yt.ready && yt.downAt)), ask = !bad && wantPlay() && yt.ready && yt.askAt && Date.now() - yt.askAt > 4500 && !going();
  const t = bad ? yt.why : ask ? 'Click anywhere on this screen one time to start the music' : ''; vnote.hidden = !t; vnote.classList.toggle('ask', !!ask); if (vnote.textContent !== t) vnote.textContent = t;
}
function video() {
  const sv = saved(), w = wantVideo(), a = active(), n = S.live?.vid?.n || 0;
  if (sv && !yt.ready && Date.now() - yt.tryAt > (a ? 1000 : 20000)) api();   // get the player ready early, before it is needed
  if (yt.ready && sv && yt.key !== sv) cue(sv);
  if (!a) { box.classList.add('off'); yt.askAt = 0; if (yt.ready && (state() === 1 || (state() === 3 && Date.now() - yt.clickAt > 6000))) yt.p.pauseVideo(); if (S.live?.view !== 'video') { yt.bad = 0; yt.failed = false; } return note(); }
  if (!yt.ready) { box.classList.add('off'); return note(); }
  if (yt.n !== n) { yt.n = n; if (a[0] === 'l') yt.p.nextVideo(); }
  const top = S.live?.vid?.top || 0; if (yt.top !== top) { yt.top = top; try { sessionStorage.removeItem('pp.yt'); if (a[0] === 'l') { try { yt.p.setShuffle(false); } catch {} if (yt.p.loadPlaylist) yt.p.loadPlaylist({ listType: 'playlist', list: a.slice(2), index: 0, startSeconds: 0 }); else yt.p.playVideoAt(0); yt.loop = false; } else yt.p.seekTo(0); } catch {} }   // the host asked to start the playlist over
  box.classList.toggle('off', !w || yt.failed);   // music only keeps the picture hidden
  if (wantPlay()) { try { yt.p.setVolume(vol()); } catch {} if (!going() && !yt.failed) { yt.p.playVideo(); if (!yt.askAt) yt.askAt = Date.now(); } } else { yt.askAt = 0; if (going()) yt.p.pauseVideo(); }
  note();
}
// The host is in charge: if music should be playing and the video is sitting paused (someone clicked it, or it stalled), start it again.
setInterval(() => { if (wantPlay() && yt.ready && !yt.failed && [2, 5].includes(state())) { try { yt.p.playVideo(); } catch {} if (!yt.askAt) yt.askAt = Date.now(); } note(); }, 1000);
// Any click on this page counts as the one click browsers want.
addEventListener('pointerdown', () => { if (!start.hidden || !yt.ready) return; yt.clickAt = Date.now(); if (wantPlay()) { if (!going()) { try { yt.p.setVolume(vol()); yt.p.playVideo(); } catch {} } } else warm(); }, true);
setInterval(() => { try { if (yt.ready && wantPlay() && state() === 1) sessionStorage['pp.yt'] = JSON.stringify({ key: yt.key, i: yt.key[0] === 'l' ? Math.max(0, yt.p.getPlaylistIndex()) : 0, t: Math.floor(yt.p.getCurrentTime()) }); } catch {} }, 4000);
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
