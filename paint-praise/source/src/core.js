// Shared constants, defaults and helpers used by all three screens.
import { LS } from './store.js';
export const PALETTE = [
  ['red','Red','#D22F37'],['blue','Blue','#1F62C9'],['green','Green','#2E9150'],['yellow','Yellow','#F6CB24'],
  ['orange','Orange','#EE7A1C'],['purple','Purple','#7B3FA8'],['pink','Pink','#F08DB6'],['white','White','#FFFFFF'],
  ['teal','Teal','#189C96'],['black','Black','#26222B'],['brown','Brown','#80522F'],['gray','Gray','#8B8D96'],
  ['lime','Lime','#9CCB2B'],['navy','Navy','#1C2B63'],['gold','Gold','#C79A35'],['silver','Silver','#C3C8D0']
];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
export const $ = (q, el = document) => el.querySelector(q);
export const $$ = (q, el = document) => [...el.querySelectorAll(q)];
const lum = h => { const c = [1,3,5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const DARK = lum('#2A1838'), white = h => 1.05 / (lum(h) + .05), dark = h => (lum(h) + .05) / (DARK + .05);
// Text on a team color always reaches 4.5:1. In-between colors (like mid green) are drawn slightly deeper.
export const fill = h => { let c = h; for (let i = 0; i < 12 && white(c) < 4.5 && dark(c) < 4.5; i++) c = '#' + [1,3,5].map(k => Math.round(parseInt(c.slice(k, k + 2), 16) * .95).toString(16).padStart(2, '0')).join(''); return c; };
export const ink = h => white(fill(h)) >= 4.5 ? '#FFFFFF' : '#2A1838';
export const isPale = h => lum(h) > .55;
export const teamStyle = t => `--team:${fill(t.color)};--ink:${ink(t.color)};--halo:${isPale(t.color) ? 'rgba(67,43,85,.75)' : 'rgba(0,0,0,0)'}`;
export const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th','st','nd','rd'][n % 10] || 'th');
export const list = o => Object.entries(o || {}).map(([id, v]) => ({ id, ...v })).sort((a, b) => (a.n ?? 0) - (b.n ?? 0) || (a.id < b.id ? -1 : 1));
export const activeTeams = o => list(o).filter(t => t.on !== false);
export const pts = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);
export const num = n => (n < 0 ? '−' : '') + Math.abs(n);

export const GAMES = { practice: 'Practice Round', lyric: 'Lyrically Correct', word: 'Gospel Word Buzz' };
export const SETTINGS = { neg: true, right: 1, wrong: -1, pass: -1, challenge: 3, word: 1, ansSecs: 5, turnSecs: 60, chalSecs: 30, tieMs: 150, fx: 'full', sound: true, slideSecs: 15, handoff: '20:45', autoWorship: false, g1: 'turn' };
export const LIVE = { view: 'slides', slide: 's01', game: 'practice', open: false };
export const META = { name: 'Paint & Praise', tagline: 'Praise Your Way into 2027', org: 'Whitehouse Church of God in Christ', date: '2026-12-31', time: '7:00–9:00 PM' };
export const EVENT_ID = 'nye2026';
export const WORDS = 'Love,Jesus,Faith,Grace,Mercy,Joy,Peace,Praise,Glory,Victory,Blessed,Thankful,Heaven,Holy,Power,Prayer,Blood,Lord,Name,Goodness,Hallelujah,Amen,King,Light,River,Rock,Spirit,Worship,Saved,Way'.split(',');
export const TIMELINE = [
  ['19:00','Welcome, Prayer & Teams','Opening prayer, refreshments and phone sign-in','s01'],
  ['19:10','Painting & Fellowship','Gospel music on, everyone paints','s06'],
  ['19:30','Buzzer practice','Every table buzzes once. It does not count.','s10','h'],
  ['19:35','Game 1: Lyrically Correct','One 60-second turn for every table','s12'],
  ['19:50','Paint, Eat & Fellowship','Refreshments and more painting','s14'],
  ['20:10','Game 2: Gospel Word Buzz','See the word, buzz in, sing the song','s16'],
  ['20:30','Art Show & Winners','Share paintings, announce the winning team','s18'],
  ['20:40','Wrap up the games','Finish announcing and thank everyone','s20','h'],
  ['20:45','Praise & Prayer','Pastor Stewart','s21']
];
export const SLIDES = [
  ['Welcome','brand','Paint & Praise','','hero'],
  ['Welcome','join','Join your team','','a'],
  ['Welcome','steps','Three easy steps','Scan the code with your phone camera, then tap the link\nTap the color of the cone on your table\nPress the big BUZZ button when you know it','b'],
  ['Welcome','note','One phone per table','Pick one person to be your buzzer. Everybody helps!','a'],
  ['Welcome','timeline','Tonight','','b'],
  ['Painting','statement','Paint. Praise. Fellowship.','Grab a brush, grab a snack, and enjoy your table.','hero'],
  ['Painting','list','Talk about it at your table','What is one thing God did for you in 2026?\nWhat song carried you through this year?\nWho are you thankful for tonight?','a'],
  ['Painting','verse','Let every thing that hath breath praise the LORD.','Psalm 150:6, KJV','dark'],
  ['Painting','note','Refreshments are ready','Help yourself, and bring something back for your neighbor.','b'],
  ['Game 1','title','Lyrically Correct','Gospel Edition','dark','Game 1'],
  ['Game 1','note','Let’s practice first','When the buzzers open, press BUZZ one time. This round does not count.','b'],
  ['Game 1','list','How to play','Your table gets 60 seconds with the host\nAnswer as many cards as you can, together\nRight answers earn points. Wrong answers and passes cost points\nChallenge round: 30 seconds for 3 points','a'],
  ['Game 1','board','Scoreboard','','b'],
  ['Painting, part 2','statement','Back to your canvas','Keep painting. Game 2 is coming up!','hero'],
  ['Painting, part 2','list','Keep the conversation going','What are you believing God for in 2027?\nWhich gospel song do you know every word to?\nWhat made you laugh the hardest this year?','b'],
  ['Game 2','title','Gospel Word Buzz','See the word. Buzz in. Sing the song.','dark','Game 2'],
  ['Game 2','list','How to play','A word comes up on the screen\nBuzz in, then start singing within 5 seconds\nIt must be a real gospel song with that word in it\nSing it, don’t just say it. No repeats!\nIf the first team can’t, the next team is up','a'],
  ['Art show','statement','Show us your masterpiece!','Hold up your painting and tell us about it.','hero'],
  ['Art show','board','Final scores','','a'],
  ['Art show','statement','Thank you for playing','Every table brought the joy tonight.','a'],
  ['Praise & prayer','worship','Praise Your Way into 2027','',''],
  ['Praise & prayer','worship','Look what the Lord has done','What good news from 2026 can you share?',''],
  ['Praise & prayer','worship','“Thou crownest the year with thy goodness.”','Psalm 65:11, KJV',''],
  ['Praise & prayer','worship','“Behold, I will do a new thing.”','Isaiah 43:19, KJV',''],
  ['Praise & prayer','worship','Let us pray','',''],
  ['Praise & prayer','worship','Happy New Year!','Whitehouse Church of God in Christ','']
];
// Added Dec 30: what to do when you arrive. The ids are fixed so the built-in slide numbers never move.
export const EXTRA = {
  sw1: { sec: 'Welcome', type: 'list', title: 'Welcome! Come on in', body: 'Pick a canvas from the canvas table\nGrab a seat at any table\nStart painting\nWorship, mingle and have fun!', bg: 'b', eyebrow: '', n: .4, on: true }
};
export const defaultEvent = (teams = 8) => ({
  meta: { ...META }, settings: { ...SETTINGS }, live: { ...LIVE },
  teams: Object.fromEntries(PALETTE.slice(0, teams).map(([id, name, color], i) => [id, { name, color, n: i, on: true, buzz: true }])),
  slides: Object.assign(Object.fromEntries(SLIDES.map(([sec, type, title, body, bg, eyebrow], i) => ['s' + String(i + 1).padStart(2, '0'), { sec, type, title, body, bg, eyebrow: eyebrow || '', n: i, on: true }])), EXTRA),
  words: Object.fromEntries(WORDS.map((w, i) => ['w' + String(i + 1).padStart(2, '0'), { w, n: i }])),
  timeline: Object.fromEntries(TIMELINE.map(([at, title, note, slide, h], i) => ['t' + (i + 1), { at, title, note, slide, n: i, ...(h ? { hide: true } : {}) }]))
});
// Wording fixes for an event created before Dec 28. Only touches text that was never edited.
export function upgrades(ev) {
  const o = {}, d = defaultEvent(), T = Object.values(ev.timeline || {}).map(t => t.at + t.title).sort().join();
  const was = { s03: 'Scan the code with your phone camera\nTap the color of the cone on your table\nPress the big BUZZ button when you know it', s08: 'Psalm 150:6', s23: 'Psalm 65:11', s24: 'Isaiah 43:19' };
  for (const id in was) if (ev.slides?.[id]?.body === was[id]) o[`slides/${id}/body`] = d.slides[id].body;
  if (ev.slides?.sw2) o['slides/sw2'] = null;   // donation slide, taken off at the host's request
  if (ev.slides?.s01 && !ev.settings?.extra) { o['settings/extra'] = 1; for (const id in EXTRA) if (!ev.slides[id]) o[`slides/${id}`] = EXTRA[id]; }   // once only, so a deleted slide stays deleted
  if (T === Object.values(d.timeline).filter(t => !t.hide).map(t => t.at + t.title).sort().join()) o.timeline = d.timeline;
  return o;
}

// Buzz order comes from the server's own clock (t). The host can override with o.
export function buzzOrder(buzz, teams, tieMs = 150) {
  const a = Object.entries(buzz || {}).filter(([id]) => teams[id]).map(([id, b]) => ({ id, ...b, k: b.o ?? b.t })).sort((x, y) => x.k - y.k || x.t - y.t || (x.id < y.id ? -1 : 1));
  a.forEach((b, i) => { b.place = i + 1; b.gap = i ? Math.max(0, b.t - a[0].t) : 0; b.tie = !!(i && b.o == null && a[i - 1].o == null && b.d !== 'host' && a[i - 1].d !== 'host' && b.t - a[i - 1].t <= tieMs); });
  a.forEach((b, i) => { if (a[i + 1]?.tie) b.tie = true; });
  return a;
}
export function scores(ledger, teams) {
  const total = {}, by = { lyric: {}, word: {}, other: {}, practice: {} };
  for (const id in teams || {}) { total[id] = 0; for (const g in by) by[g][id] = 0; }
  for (const e of Object.values(ledger || {})) {
    if (e.undone || !(e.team in total)) continue;
    const g = by[e.game] ? e.game : 'other'; by[g][e.team] += e.pts; if (g !== 'practice') total[e.team] += e.pts;
  }
  return { total, by };
}
export function ranking(map, teams) {
  const r = activeTeams(teams).map(t => ({ ...t, score: map[t.id] || 0 })).sort((a, b) => b.score - a.score || (a.n ?? 0) - (b.n ?? 0));
  r.forEach((t, i) => { t.rank = i && r[i - 1].score === t.score ? r[i - 1].rank : i + 1; });
  return r;
}
export function timerLeft(t, now) { if (!t) return null; return t.run ? Math.max(0, Math.min(t.left, t.left - (now - t.at))) : t.left; }
export const mmss = ms => { const s = Math.ceil(ms / 1000 - .02); return s >= 60 ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : String(Math.max(0, s)); };
// Automatic slide advance is computed from a start time, so host and TV always agree.
// It loops inside the current section and never runs ahead into a game or into worship.
// Groups of slides that can take turns on the TV until the host moves on or taps Keep still. Hidden slides are skipped.
// nav is the slide that Next carries on from.
export const LOOPS = [{ ids: ['s01', 'sw1', 's05', 's09'], nav: 'sw1' }, { ids: ['s14', 's15'], nav: 's15' }], LOOP_MS = 12000;
export const picks = slides => Object.keys(slides || {}).filter(k => slides[k] && slides[k].rot && slides[k].on !== false).sort((a, b) => (slides[a].n || 0) - (slides[b].n || 0));   // slides the host chose to rotate
export const loopOf = (slides, id) => { const p = picks(slides); if (p.length > 1) return p.includes(id) ? p : []; return (LOOPS.find(g => g.ids.includes(id))?.ids || []).filter(x => slides?.[x] && slides[x].on !== false); };
export const loopNav = (slides, id) => { const g = LOOPS.find(x => x.ids.includes(id)), a = loopOf(slides, id); if (picks(slides).length > 1) return a[a.length - 1] || id; return a.includes(g?.nav) ? g.nav : a[0]; };
export const looping = (live, slides) => { const a = loopOf(slides, live?.slide); return !!live?.loop && a.length > 1 && a.includes(live.slide); };
export function slideAt(live, slides, settings, now) {
  if (looping(live, slides)) { const a = loopOf(slides, live.slide); return a[(a.indexOf(live.slide) + Math.floor(Math.max(0, now - live.loop) / LOOP_MS)) % a.length]; }
  const all = list(slides).filter(s => s.on !== false), cur = slides?.[live.slide];
  if (!cur) return all[0]?.id || null;
  if (!live.auto) return live.slide;
  const sec = all.filter(s => s.sec === cur.sec); if (sec.length < 2) return live.slide;
  let i = Math.max(0, sec.findIndex(s => s.id === live.slide));
  const dur = s => Math.max(3, s.secs || settings.slideSecs || 15) * 1000, sum = sec.reduce((a, s) => a + dur(s), 0);
  let el = Math.max(0, now - live.auto) % sum;
  while (el >= dur(sec[i])) { el -= dur(sec[i]); i = (i + 1) % sec.length; }
  return sec[i].id;
}
export const atMs = (date, hhmm) => { const [y, m, d] = date.split('-').map(Number), [h, mi] = hhmm.split(':').map(Number); return new Date(y, m - 1, d, h, mi).getTime(); };
export const clock = hhmm => { const [h, m] = hhmm.split(':').map(Number); return ((h + 11) % 12 + 1) + ':' + String(m).padStart(2, '0'); };
export const baseURL = () => location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, '');

let ac;
export function tone(kind) {
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
    const seq = { buzz: [[392, 0, .16], [587, .09, .3]], good: [[523, 0, .16], [659, .11, .16], [784, .22, .4]], end: [[440, 0, .22], [330, .2, .45]], tap: [[330, 0, .12]], win: [[523, 0, .2], [659, .16, .2], [784, .32, .2], [1047, .48, .8]] }[kind];
    for (const [f, t, d] of seq) { const o = ac.createOscillator(), g = ac.createGain(), at = ac.currentTime + t; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.32, at + .015); g.gain.exponentialRampToValueAtTime(.001, at + d); o.connect(g).connect(ac.destination); o.start(at); o.stop(at + d + .05); }
  } catch {}
}
let lock;
export async function stayAwake() { try { if (document.visibilityState === 'visible' && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch {} }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') stayAwake(); });
// Latest copy of the event on this device. The TV cannot read the word bank or turn counts, so it keeps the host's.
export const saveSnap = (eid, ev, keep) => { if (keep) try { const o = JSON.parse(LS.get('pp.snap')); if (o?.eid === eid) for (const k of keep) if (o.ev[k]) ev[k] = o.ev[k]; } catch {} LS.set('pp.snap', JSON.stringify({ eid, at: Date.now(), ev })); };
// Uploaded pictures are too big for ordinary browser storage, so they get their own offline cache.
export async function keepMedia(eid, media) { try { const c = await caches.open('ppmedia'); for (const id in media || {}) if (!(await c.match(`media/${eid}/${id}`))) await c.put(`media/${eid}/${id}`, new Response(JSON.stringify(media[id]))); } catch {} }
export async function loadMedia(eid, slides) { const o = {}; try { const c = await caches.open('ppmedia'); for (const s of Object.values(slides || {})) if (s.media) { const r = await c.match(`media/${eid}/${s.media}`); if (r) o[s.media] = await r.json(); } } catch {} return o; }
// Everything that changed between two copies of the event, as separate small writes.
export function changes(was, is, path = '', out = {}) { const obj = v => v && typeof v === 'object'; if (obj(was) && obj(is)) { for (const k of new Set([...Object.keys(was), ...Object.keys(is)])) changes(was[k], is[k], path ? path + '/' + k : k, out); } else if (JSON.stringify(was ?? null) !== JSON.stringify(is ?? null)) out[path] = is ?? null; return out; }
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === '127.0.0.1')) navigator.serviceWorker.register('sw.js').catch(() => {});
