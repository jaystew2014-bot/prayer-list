// Host dashboard: runs the whole evening.
import { openStore, LS, hasFirebase, dig } from './store.js';
import { Stage } from './stage.js';
import { unzipSync } from 'fflate';
import { $, $$, esc, PALETTE, teamStyle, list, activeTeams, buzzOrder, scores, ranking, timerLeft, mmss, slideAt, loopOf, loopNav, looping, picks, atMs, clock, num, pts, ord, GAMES, SETTINGS, EVENT_ID, defaultEvent, stayAwake, baseURL, saveSnap, upgrades, changes, keepMedia, loadMedia } from './core.js';
const app = $('#app'), dlg = $('#dlg'), S = {}, KEYS = ['meta', 'settings', 'live', 'teams', 'slides', 'words', 'timeline', 'ledger', 'claims', 'requests', 'presence', 'media', 'turns'];
let simple = LS.get('pp.easyview') !== '0';
// What the big button does after a slide. Editable per slide ("then"); these are the built-in slides.
const THEN = { s11: 'practice', s12: 'lyric', s17: 'word', s19: 'winner' }, thenOf = s => s ? s.then ?? THEN[s.id] ?? '' : '';
// What the host does or says at each built-in slide. Editable per slide ("cue").
const CUES = { sw1: 'Leave this up while people arrive.', s01: 'Welcome everyone while they find a table.', s02: 'Ask each table to pick one phone, scan the code and tap their cone’s color.', s03: 'Walk through the three steps for anyone who needs help.', s04: 'Make sure every table has one phone ready.', s05: 'Tell everyone the plan for the night, then have the opening prayer.', s06: 'Tap Music videos, or play your own music, and let everyone paint.', s07: 'Get the tables talking while they paint.', s08: 'Leave this up while people paint.', s09: 'Send people to get refreshments.', s10: 'Turn the music down and get everyone’s attention.', s11: 'Tell every table to pick up their phone.', s12: 'Read the rules out loud. Have the game cards in your hand.', s13: 'Read out the scores so far.', s14: 'Tap Music videos, or turn the music back up.', s15: 'Leave this up while people paint.', s16: 'Turn the music down for Game 2.', s17: 'Read the rules out loud. Remind them to sing, not just say it.', s18: 'Invite each table to hold up their paintings.', s19: 'Build the suspense, then announce the winner.', s20: 'Thank everyone for playing.', s21: 'Hand over to Pastor Stewart.', s22: 'Invite people to share good news from 2026.', s23: 'Leave this up during praise.', s24: 'Look ahead to 2027.', s25: 'Pastor Stewart leads prayer.', s26: 'Wish everyone a Happy New Year!' };
const cueOf = s => s ? s.cue ?? CUES[s.id] ?? '' : '';
let nextAct = [], lastNav = 0, lastMain = 0;
let store, eid, stops = [], buzzStop, stage, stage2, tab = 'game', built = false, online = true, lastTap = 0;
const E = p => `events/${eid}/${p}`, cfg = () => ({ ...SETTINGS, ...S.settings }), L = () => S.live || {}, now = () => store.now();
const upd = o => store.upd(Object.keys(o).includes('live/slide') && !('live/loop' in o) ? upd2({ ...o, 'live/loop': null }) : upd2(o)).catch(e => say('That did not save. ' + (/PERMISSION/i.test(e.message) ? 'Please sign in again.' : 'Check the connection.')));   // choosing any slide ends the rotation
const upd2 = o => (Object.fromEntries(Object.entries(o).map(([k, v]) => [E(k), v])));
let mt; const say = t => { const m = $('#msg'); m.textContent = t; m.className = 'on'; clearTimeout(mt); mt = setTimeout(() => { m.className = ''; }, 3200); };
const team = id => S.teams?.[id], order = () => buzzOrder(S.buzz, S.teams || {}, cfg().tieMs), slidesOn = () => list(S.slides).filter(s => s.on !== false);
const curSlide = () => slideAt(L(), S.slides, cfg(), now()), rotating = () => looping(L(), S.slides), navSlide = () => rotating() ? loopNav(S.slides, L().slide) : curSlide();   // while slides take turns, Next goes past all of them
const chip = (t, a, x = '') => `<button class="tchip" style="${teamStyle(t)}" data-a="${a}" data-id="${esc(t.id)}">${esc(t.name)}${x}</button>`;

/* ---------- actions ---------- */
const rid = () => 'r' + Date.now().toString(36);
const roundOff = { 'live/open': false, 'live/opened': false, 'live/turn': null, 'live/res': null, 'live/tieOk': null, 'live/chal': null, 'live/chalWon': null, 'live/sing': null };
const clearGameTimer = () => L().timer && L().timer.kind !== 'activity' ? { 'live/timer': null } : {};
// Leaving a game always closes the buzzers and clears its timer, so nothing carries over.
const leave = () => ({ 'live/open': false, ...clearGameTimer(), ...(L().tb ? { 'live/tb': null, ...Object.fromEntries(Object.keys(S.teams || {}).map(id => [`teams/${id}/buzz`, true])) } : {}) });
// Game 1 turns are counted when a table's timer starts, whether or not they score.
const turnsOf = id => Object.keys(S.turns?.c?.[id] || {}).length;
function nextTable() { const T = activeTeams(S.teams), k = T.findIndex(t => t.id === L().turn), a = T.map((_, i) => T[(k + 1 + i) % T.length]).filter(t => T.length < 2 || t.id !== L().turn), min = Math.min(...a.map(t => turnsOf(t.id))); return a.find(t => turnsOf(t.id) === min); }
// Pausing or clearing a timer that already ran out does not reopen the turn.
const timeUp = grace => { const l = L(), t = l.timer; if (l.game !== 'lyric' || l.lmode === 'buzz') return false; if (t && t.kind === 'round') return t.run ? now() - t.at - t.left > grace : t.left <= 0; return !!(l.turn && l.round && S.turns?.c?.[l.turn]?.[l.round]); };
const newRound = (x = {}) => upd({ ...roundOff, ...clearGameTimer(), 'live/round': rid(), 'live/view': 'game', ...x });
const words = () => list(S.words), nextWord = () => words().find(w => !w.used);
const showWord = w => { if (!w) return say('Every word has been used. Add more or reset them in Setup.'); newRound({ 'live/game': 'word', 'live/word': w.w, 'live/wid': w.id, [`words/${w.id}/used`]: 'yes' }); };
const timer = (kind, secs, label, x = {}) => upd({ 'live/timer': { id: rid(), kind, label, dur: secs * 1000, left: secs * 1000, at: store.ts, run: true }, ...x });
function award(id, p, why, x = {}, key) {
  if (Date.now() - lastTap < 350) return; lastTap = Date.now();     // ignores an accidental double tap
  if (!p && !Object.keys(x).length) return say('No points for that. Losing points is turned off.');
  const o = { ...x }; if (p || key) o['ledger/' + (key || store.key())] = { team: id, pts: p, why, game: L().game || 'other', r: L().round || '', at: store.ts };
  upd(o); if (p) say(`${team(id).name} ${pts(p)}`);
}
const undoName = la => `${esc(team(la.e.team)?.name || '')} ${la.e.pts ? pts(la.e.pts) : '“No”'}`;
const minus = k => { const c = cfg(); return c.neg ? c[k] : Math.max(0, c[k]); };
function lastAction() {
  const a = Object.entries(S.ledger || {}); let best = null;
  for (const [id, e] of a) { const live = !e.undone, t = live ? e.at : e.batch ? e.undoneAt : 0; if (t && (!best || t > best.t || (t === best.t && id > best.id))) best = { t, id, e, batch: live ? null : e.batch }; }
  return best;
}
function undo() {
  const b = lastAction(); if (!b) return say('Nothing to undo.');
  if (b.batch) { const o = {}; for (const [id, e] of Object.entries(S.ledger)) if (e.batch === b.batch) { o[`ledger/${id}/undone`] = null; o[`ledger/${id}/batch`] = null; o[`ledger/${id}/undoneAt`] = null; } if (S.turns?.bak?.b === b.batch) { o['turns/c'] = S.turns.bak.c || null; o['turns/bak'] = null; } upd(o); return say('Scores restored.'); }
  const o = { [`ledger/${b.id}/undone`]: true }; if (b.e.r && b.e.r === L().round) { if (L().res?.[b.e.team]) { o[`live/res/${b.e.team}`] = null; o['live/turn'] = b.e.team; } if (/^c/.test(b.id)) o['live/chalWon'] = null; }
  upd(o); say(b.e.pts ? `Undone: ${team(b.e.team)?.name || 'team'} ${pts(b.e.pts)}` : `${team(b.e.team)?.name || 'That team'} is up again.`);
}
function resetScores(game) {
  const b = rid(), o = {}; for (const [id, e] of Object.entries(S.ledger || {})) if (!e.undone && (!game || (e.game || 'other') === game)) { o[`ledger/${id}/undone`] = true; o[`ledger/${id}/batch`] = b; o[`ledger/${id}/undoneAt`] = store.ts; }
  if (S.turns?.c && (!game || game === 'lyric')) { o['turns/bak'] = { b, c: S.turns.c }; o['turns/c'] = null; }
  if (!Object.keys(o).length) return say('Those scores are already zero.'); upd(o); say('Scores reset. Undo brings them back.');
}
function step(d) {
  const a = slidesOn(), cur = navSlide(); let i = a.findIndex(s => s.id === cur); if (i < 0) i = 0;
  if (L().view !== 'slides' && d < 0) return upd({ ...leave(), 'live/view': 'slides', 'live/resume': L().view === 'game' && !L().tb ? L().game : null });   // remember the game so Next returns to it
  const n = a[Math.max(0, Math.min(a.length - 1, i + d))]; if (n) goSlide(n.id);
}
const goSlide = id => upd({ ...leave(), 'live/resume': null, 'live/view': 'slides', 'live/slide': id, 'live/auto': L().auto ? store.ts : null });
function worship() { const w = slidesOn().find(s => s.type === 'worship'); if (!w) return say('There is no worship slide. Add one in Setup.'); upd({ ...leave(), ...roundOff, 'live/timer': null, 'live/view': 'slides', 'live/slide': w.id, 'live/auto': null, 'live/handed': store.ts }); }
const canceled = O => O.filter(b => !L().res?.[b.id]);
function setOrder(ids) { const t0 = Math.min(...Object.values(S.buzz).map(b => b.o ?? b.t), ...Object.values(S.buzz).map(b => b.t)); upd({ ...Object.fromEntries(ids.map((id, i) => [`buzz/${L().round}/${id}/o`, t0 + i])), 'live/tieOk': true }); }
const answer = id => timer('answer', cfg().ansSecs, team(id).name, { 'live/turn': id, 'live/view': 'game' });

const A = {
  tab(e) { if (e.id === 'easy') return A.easy(); tab = e.id; document.body.dataset.tab = tab; renderAll(); scrollTo(0, 0); },
  prev() { step(-1); }, next() { step(1); }, slides() { upd({ ...leave(), 'live/view': 'slides' }); }, board() { upd({ 'live/open': false, 'live/view': 'board' }); }, game() { upd({ 'live/view': 'game' }); }, qr() { upd({ 'live/open': false, 'live/view': 'join' }); },
  slide(e) { goSlide(e.id); }, worship,
  rotate() { upd({ ...leave(), 'live/view': 'slides', 'live/slide': curSlide(), 'live/loop': store.ts, 'live/auto': null }); say('These slides are taking turns.'); },
  still() { upd({ 'live/slide': curSlide() }); say('Staying on this slide.'); },
  rotslide(e) { const s = S.slides[e.id], on = !s.rot; upd({ [`slides/${e.id}/rot`]: on || null }); say(on ? `Added to the rotation: ${s.title || 'slide'}` : `Taken out of the rotation: ${s.title || 'slide'}`); },
  rotpicks() { const p = picks(S.slides); if (p.length < 2) return say('Tap the ⟳ on two or more slides first.'); upd({ ...leave(), 'live/view': 'slides', 'live/slide': p[0], 'live/loop': store.ts, 'live/auto': null }); say(`Your ${p.length} slides are taking turns on the TV.`); },
  rotclear() { upd(Object.fromEntries(picks(S.slides).map(id => [`slides/${id}/rot`, null]))); say('Rotation picks cleared.'); },
  auto() { const on = !L().auto; upd({ 'live/auto': on ? store.ts : null, 'live/slide': curSlide() }); say(on ? 'Slides in this section now change by themselves.' : 'Slides are back to manual.'); },
  pick(e) { newRound({ 'live/game': e.id, 'live/word': null, 'live/wid': null, 'live/lmode': cfg().g1 }); },
  word() { showWord(nextWord()); }, showword(e) { dlg.close(); showWord({ id: e.id, ...S.words[e.id] }); },
  skip() { const w = nextWord(); if (w) upd({ [`words/${w.id}/used`]: 'skip' }); }, wordmenu(e) { wordDlg(e.id); },
  toggleword(e) { upd({ [`words/${e.id}/used`]: S.words[e.id].used ? null : 'yes' }); dlg.close(); },
  open() { if (!L().round) return newRound({ 'live/open': true, 'live/opened': true }); upd({ 'live/open': true, 'live/opened': true, 'live/view': 'game' }); },
  close() { upd({ 'live/open': false }); },
  again() { newRound(); say('Buzzers cleared.'); },
  answer(e) { answer(e.id); }, turn(e) { upd({ 'live/turn': e.id }); },
  yes(e) { if (Object.values(L().res || {}).includes('yes')) return; const g = L().game; award(e.id, g === 'practice' ? 1 : g === 'word' ? cfg().word : cfg().right, 'Correct', { [`live/res/${e.id}`]: 'yes', 'live/open': false, 'live/sing': null, ...clearGameTimer() }, `a${L().round}-${e.id}`); },
  sing(e) { upd({ 'live/sing': e.id, ...clearGameTimer() }); },
  no(e) { if (L().res?.[e.id]) return; const g = L().game, p = g === 'lyric' ? minus('wrong') : 0, nx = canceled(order()).find(b => b.id !== e.id); award(e.id, p, 'Not valid', { [`live/res/${e.id}`]: 'no', 'live/turn': null, 'live/sing': null, ...clearGameTimer() }, `a${L().round}-${e.id}`); say(nx ? `Next up: ${team(nx.id).name}` : 'No more teams in line.'); },
  tiefirst(e) { const O = order().map(b => b.id); setOrder([e.id, ...O.filter(x => x !== e.id)]); }, tieok() { upd({ 'live/tieOk': true }); },
  video() { if (!cfg().yt) return A.ytset(); upd({ ...leave(), 'live/view': 'video', 'live/vid/on': true }); }, vidoff() { upd({ 'live/view': 'slides' }); },
  vidpause() { upd({ 'live/vid/on': L().vid?.on === false }); }, vidnext() { upd({ 'live/vid/on': true, 'live/vid/n': (L().vid?.n || 0) + 1 }); },
  music() { if (!cfg().yt) return A.ytset(); upd({ 'live/vid/bg': !L().vid?.bg, 'live/vid/on': true }); },
  vidtop() { upd({ 'live/vid/top': Date.now(), 'live/vid/on': true }); say('Starting the playlist over.'); },
  vidup() { upd({ 'live/vid/vol': Math.min(100, (L().vid?.vol ?? 100) + 10) }); }, viddown() { upd({ 'live/vid/vol': Math.max(10, (L().vid?.vol ?? 100) - 10) }); },
  ytset() { modal('Music videos', `<p>Paste the link to a YouTube <b>playlist</b>. The TV plays it, and pauses by itself when you go back to the slides or start a game.</p><form data-f="yt"><label>YouTube link<input name="u" type="url" required autocomplete="off" placeholder="https://www.youtube.com/playlist?list=…"></label><button class="go">Save</button></form><p class="hint">In YouTube, set the playlist to Public or Unlisted. Private ones won’t play.${cfg().yt ? ' <b>A link is already saved.</b> Saving a new one replaces it.' : ''}</p>`); },
  up(e) { move(e.id, -1); }, down(e) { move(e.id, 1); }, unbuzz(e) { upd({ [`buzz/${L().round}/${e.id}`]: null, [`live/res/${e.id}`]: null, ...(L().turn === e.id ? { 'live/turn': null, ...clearGameTimer() } : {}) }); say(`${team(e.id).name} removed. They can buzz again.`); },
  manual() { const r = activeTeams(S.teams).filter(t => !S.buzz?.[t.id]); modal('Buzz for a team', `<p>Use this when a table’s phone is not working. They go to the end of the line; use the arrows to move them.</p><div class="chips">${r.map(t => chip(t, 'dobuzz')).join('') || 'Every team has buzzed.'}</div>`); },
  dobuzz(e) { dlg.close(); const r = L().round || rid(); upd({ 'live/round': r, [`buzz/${r}/${e.id}`]: { t: store.ts, d: 'host' } }); },
  ask() { newRound({ 'live/game': 'lyric', 'live/lmode': 'buzz', 'live/open': true, 'live/opened': true }); },
  lmode(e) { newRound({ 'live/lmode': e.id }); },
  upteam(e) { newRound({ 'live/game': 'lyric', 'live/turn': e.id }); },
  turn60() { timer('round', cfg().turnSecs, 'Table turn', { 'live/chal': null, 'live/view': 'game', ...(L().turn ? { [`turns/c/${L().turn}/${L().round}`]: true } : {}) }); }, chal30() { timer('round', cfg().chalSecs, 'Challenge', { 'live/chal': rid(), 'live/chalWon': null, 'live/view': 'game' }); },
  late(e) { modal('Time is up', `<p>Count one more answer for <b>${esc(team(e.id).name)}</b>?</p><div class="yn three">${btn('lright', `Right<small>${pts(cfg().right)}</small>`, 'good', e.id)}${btn('lwrong', `Wrong<small>${pts(minus('wrong')) || '0'}</small>`, 'badb', e.id)}${btn('lpass', `Pass<small>${pts(minus('pass')) || '0'}</small>`, 'badb', e.id)}</div>${btn('x', 'No, leave the score', 'wide')}`); },
  lright(e) { dlg.close(); award(e.id, cfg().right, 'Correct (late)'); }, lwrong(e) { dlg.close(); award(e.id, minus('wrong'), 'Wrong (late)'); }, lpass(e) { dlg.close(); award(e.id, minus('pass'), 'Pass (late)'); },
  endlyric() { const T = activeTeams(S.teams), mx = Math.max(0, ...T.map(t => turnsOf(t.id))), short = T.filter(t => turnsOf(t.id) < mx); if (!short.length) return step(1); modal('End Game 1?', `<p><b>${short.map(t => esc(t.name)).join(', ')}</b> ${short.length === 1 ? 'has' : 'have'} had fewer turns than the other tables.</p><div class="stack">${btn('endgo', 'End Game 1 anyway')}${btn('x', 'Keep playing', 'go')}</div>`); }, endgo() { dlg.close(); step(1); },
  right(e) { if (timeUp(1500)) return A.late(e); award(e.id, cfg().right, 'Correct'); }, wrong(e) { if (timeUp(1500)) return A.late(e); award(e.id, minus('wrong'), 'Wrong'); }, pass(e) { if (timeUp(1500)) return A.late(e); award(e.id, minus('pass'), 'Pass'); }, challenge(e) { const c = L().chal || L().round; if (L().chalWon === c) return say('That challenge was already counted.'); if (!L().chal && timeUp(1500)) return say('Time is up. Start the challenge timer first.'); award(e.id, cfg().challenge, 'Challenge won', { 'live/chalWon': c, ...clearGameTimer() }, `c${c}`); },
  pause() { const t = L().timer; if (!t) return; if (timerLeft(t, now()) <= 0) return say('Time is already up.'); upd(t.run ? { 'live/timer/run': false, 'live/timer/left': timerLeft(t, now()) } : { 'live/timer/run': true, 'live/timer/at': store.ts }); },
  stop() { const t = L().timer; upd({ 'live/timer': null, ...(t?.kind === 'round' && !L().chal && L().turn && timerLeft(t, now()) > 0 ? { [`turns/c/${L().turn}/${L().round}`]: null } : {}) }); },   // a cleared timer was a false start, not a turn
  act(e) { timer('activity', +e.id * 60, e.v || 'Time left'); }, actnext() { const n = sched().next; if (!n) return; const s = Math.round((n.ms - now()) / 1000); if (s < 30 || s > 7200) return say('The next activity is not close enough for a countdown yet.'); timer('activity', s, 'Until ' + n.title); },
  plus(e) { score(e.id, 1); }, plus3(e) { score(e.id, 3); }, minus(e) { score(e.id, -1); }, undo,
  more(e) { teamDlg(e.id); }, addteam() { teamDlg(null); },
  approve(e) { const r = S.requests[e.id]; if (!r) return; const o = {}; for (const t in S.claims || {}) if (S.claims[t].uid === e.id && t !== r.team) o[`claims/${t}`] = null; upd({ ...o, [`claims/${r.team}`]: { uid: e.id, at: store.ts }, [`devices/${e.id}/team`]: r.team, [`requests/${e.id}`]: null }); say(`${team(r.team)?.name} is on the new phone. Score kept.`); }, deny(e) { upd({ [`requests/${e.id}`]: null }); },
  buzzon(e) { upd({ [`teams/${e.id}/buzz`]: team(e.id).buzz === false }); }, allon() { upd(Object.fromEntries(Object.keys(S.teams).map(id => [`teams/${id}/buzz`, true]))); say('Every buzzer is on.'); },
  history() { histDlg(); }, winner() { winDlg('total'); }, winscope(e) { winDlg(e.id); },
  announce(e) { const [sc, lab] = { total: ['total', 'Paint & Praise Champions'], lyric: ['lyric', 'Lyrically Correct Winners'], word: ['word', 'Gospel Word Buzz Winners'] }[e.id], R = ranking(sc === 'total' ? scores(S.ledger, S.teams).total : scores(S.ledger, S.teams).by[sc], S.teams), top = R.filter(t => t.rank === 1);
    dlg.close(); upd({ ...leave(), 'live/view': 'winner', 'live/winner': { teams: top.map(t => t.id), score: top[0].score, label: top.length === 1 ? lab.replace('Champions', 'Champion').replace('Winners', 'Winner') : lab, next: top.length > 1 ? [] : R.filter(t => t.rank > 1 && t.rank < 4).slice(0, 2).map(t => ({ id: t.id, score: t.score, rank: t.rank })) } }); },
  tiebreak(e) { const ids = e.id.split(','); dlg.close(); newRound({ 'live/game': 'word', 'live/word': null, 'live/tb': true, ...Object.fromEntries(Object.keys(S.teams).map(id => [`teams/${id}/buzz`, ids.includes(id)])) }); tab = 'game'; document.body.dataset.tab = tab; say('Only the tied tables can buzz. Every buzzer comes back on afterward.'); },
  resetdlg() { const g = scores(S.ledger, S.teams).by; modal('Reset scores', `<p>Undo can bring these back.</p><div class="stack"><button data-a="reset" data-id="lyric">Reset Lyrically Correct only</button><button data-a="reset" data-id="word">Reset Gospel Word Buzz only</button><button data-a="reset" data-id="practice">Clear practice points</button><button class="danger" data-a="resetall">Reset ALL scores…</button></div>`); },
  reset(e) { dlg.close(); resetScores(e.id); }, resetall() { modal('Reset every score to zero?', `<p>All ${Object.keys(S.teams).length} teams go back to 0.</p><div class="stack"><button class="danger" data-a="resetyes">Yes, reset all scores</button><button data-a="x">No, keep the scores</button></div>`); }, resetyes() { dlg.close(); resetScores(); },
  x() { dlg.close(); },
  easy() { simple = true; LS.set('pp.easyview', '1'); document.body.classList.add('simple'); renderAll(); scrollTo(0, 0); },
  all() { dlg.close(); simple = false; LS.set('pp.easyview', '0'); document.body.classList.remove('simple'); tab = 'game'; document.body.dataset.tab = tab; renderAll(); scrollTo(0, 0); },
  ezprev() { if (Date.now() - lastNav < 400) return; lastNav = Date.now(); (L().view === 'board' || L().view === 'join') && L().prev ? A.ezback() : step(-1); },
  forward() { if (Date.now() - lastNav < 400) return; lastNav = Date.now(); const [a, id] = nextAct; if (a) A[a]({ id }); },
  ezgame(e) { if (L().resume === e.id) return upd({ 'live/view': 'game', 'live/resume': null }); newRound({ 'live/game': e.id, 'live/word': null, 'live/wid': null, 'live/lmode': cfg().g1 }); },
  ezwin() { const R = ranking(scores(S.ledger, S.teams).total, S.teams); if (!R.length) return; if (!R[0].score) return say('Nobody has points yet.'); R.filter(t => t.rank === 1).length > 1 ? winDlg('total') : A.announce({ id: 'total' }); },
  ezscores() { upd({ 'live/open': false, 'live/view': 'board', 'live/prev': L().view === 'board' ? L().prev || 'slides' : L().view }); }, ezback() { upd({ 'live/view': L().prev === 'game' ? 'game' : 'slides', 'live/prev': null }); },
  setup() { dlg.close(); A.all(); A.tab({ id: 'setup' }); },
  go(e) { page = e.id; try { sessionStorage.setItem('pp.page', page); } catch {} showPage(); renderAll(); scrollTo(0, 0); },
  eztime() { modal('Countdown on the TV', `<p>Shows in the corner of the slides, for painting or refreshments.</p><div class="stack">${[5, 10, 15, 20].map(m => btn('ezact', m + ' minutes', '', m)).join('')}${btn('ezactnext', 'Until the next activity')}${L().timer?.kind === 'activity' ? btn('ezstop', 'Take the countdown off', 'danger') : ''}</div>`); }, ezact(e) { dlg.close(); A.act({ id: e.id }); }, ezactnext() { dlg.close(); A.actnext(); }, ezstop() { dlg.close(); A.stop(); },
  ezsec(e) { const s = slidesOn().find(x => x.sec === e.id); if (!s) return; if (L().view === 'game') return modal(`Leave the game and go to ${esc(e.id)}?`, `<p>Scores are saved.</p><div class="stack">${btn('ezslide', 'Yes, go to ' + esc(e.id), 'go', s.id)}${btn('x', 'Stay in the game')}</div>`); goSlide(s.id); },
  ezwords() { modal('Choose a word', `<div class="wb">${words().map(w => btn('showword', esc(w.w), w.used ? 'used' : '', w.id)).join('')}</div><p class="hint">Crossed-out words were already used.</p><div class="stack">${btn('ezuncross', 'Uncross all words')}</div>`); }, ezuncross() { dlg.close(); A.resetwords(); say('All words are ready to use again.'); },
  ezfix() { fixDlg(); }, ezteams() { modal('Which team?', `<div class="chips">${activeTeams(S.teams).map(t => chip(t, 'more')).join('')}</div>`); },
  ezjump() { let sec = null; modal('Go to a slide', `<div class="jump">${slidesOn().map(s => (s.sec !== sec ? `<h4>${esc(sec = s.sec)}</h4>` : '') + `<button data-a="ezslide" data-id="${s.id}">${esc(s.title || TYPES[s.type])}</button>`).join('')}</div>`); }, ezslide(e) { dlg.close(); if (S.slides[e.id]?.on === false) return say('That slide is hidden. Tap its eye to bring it back.'); goSlide(e.id); const s = S.slides[e.id]; say(`On the TV: ${s?.title || 'your slide'}`); },
  ezundo() { dlg.close(); undo(); }, ezworship() { dlg.close(); worship(); }, ezqr() { dlg.close(); upd({ 'live/open': false, 'live/view': 'join', 'live/prev': L().view }); },
  editslide(e) { slideDlg(e.id); }, addslide() { slideDlg(null); }, hideslide(e) { const s = S.slides[e.id], back = s.on === false; upd({ [`slides/${e.id}/on`]: back }); say(back ? `Showing again: ${s.title || 'slide'}` : `Hidden: ${s.title || 'slide'}. Tap the eye to bring it back.`); }, slideup(e) { swap('slides', e.id, -1); }, slidedown(e) { swap('slides', e.id, 1); },
  delslide(e) { const s = S.slides[e.id]; upd({ [`slides/${e.id}`]: null, ...(s.media ? { [`media/${s.media}`]: null } : {}), ...(L().slide === e.id ? { 'live/slide': slidesOn().find(x => x.id !== e.id)?.id || null } : {}) }); dlg.close(); say('Slide deleted.'); },
  upload() { upDlg(); }, edittime(e) { timeDlg(e.id); }, addtime() { timeDlg(null); }, deltime(e) { upd({ [`timeline/${e.id}`]: null }); dlg.close(); },
  addwords() { modal('Add words', `<form data-f="words"><label>One word per line<textarea name="w" rows="7"></textarea></label><button class="go">Add words</button></form>`); }, delword(e) { upd({ [`words/${e.id}`]: null }); dlg.close(); }, shufflewords() { const a = Object.keys(S.words || {}); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } upd(Object.fromEntries(a.map((id, i) => [`words/${id}/n`, i]))); say('The words are in a new order.'); }, resetwords() { upd(Object.fromEntries(Object.keys(S.words || {}).map(id => [`words/${id}/used`, null]))); say('Every word is ready to use again.'); },
  settings() { setDlg(); }, meta() { metaDlg(); }, events() { evDlg(); }, passcode() { modal('Change the host passcode', `<p>Everyone else using the dashboard will need the new one.</p><form data-f="pass"><label>New passcode (8 or more characters)<input name="p" minlength="8" maxlength="64" required autocomplete="off"></label><button class="go">Change passcode</button></form>`); },
  signout() { store.upd({ [`hosts/${store.uid}`]: null }).then(() => location.reload()); },
  offline() { modal('Run without internet?', `<p><b>Try a phone hotspot first.</b> If the MacBook gets back online, you don’t need this.</p><p>This keeps the scores, slides and timers going on <b>this one computer</b>.</p><ul><li><b>Do this on the MacBook that is plugged into the TV</b>, in the same browser as the TV page. The TV follows by itself.</li><li>Phones cannot buzz, and a host phone cannot control the TV.</li><li>Tables raise their cone. Tap “Buzz for a table” in the order you see them.</li></ul><div class="stack"><button class="go" data-a="offyes">Switch to no-internet mode</button><button data-a="x">Not now</button></div>`); },
  offyes() { const ev = snap(); if (ev.live?.view === 'video') ev.live = { ...ev.live, view: 'slides' }; runLocal(eid, ev); }, async onlineagain() {
    say('Checking the internet…'); const u = new URL(window.PP_CONFIG.firebase.databaseURL); u.pathname = '/setup/done.json';
    const ok = await Promise.race([fetch(u, { cache: 'no-store' }).then(r => r.ok, () => false), new Promise(r => setTimeout(() => r(false), 6000))]);
    if (!ok) return say('Still no internet. Keep going here; your scores are safe.');
    LS.set('pp.push', eid); LS.set('pp.mode', 'online'); location.reload();
  },
  backup() { const b = new Blob([JSON.stringify({ eid, ev: { ...snap(), media: S.media } }, null, 1)], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `paint-praise-${eid}.json`; a.click(); },
  newevent() { modal('Start a new event', `<p>Copies your teams, slides, words and schedule. Scores start at zero. Tonight’s event is kept.</p><form data-f="newevent"><label>Event name<input name="name" required value="${esc(S.meta?.name)}"></label><label>Tagline<input name="tagline" value="${esc(S.meta?.tagline)}"></label><label>Date<input name="date" type="date" required></label><button class="go">Create event</button></form>`); },
  useevent(e) { store.upd({ current: e.id }); dlg.close(); say('Switched events. The TV and phones follow.'); }
};
function snap() { const o = {}; for (const k of KEYS) if (!['presence', 'requests', 'claims', 'media'].includes(k) && S[k]) o[k] = S[k]; return o; }
function runLocal(id, ev) { const now = JSON.stringify(ev); if (!LS.set('pp.local', JSON.stringify({ current: id, events: { [id]: ev } }))) return say('This browser is out of storage. Use the printed score sheet.'); LS.set('pp.base', JSON.stringify({ id, ev: JSON.parse(now) })); LS.del('pp.push'); LS.set('pp.mode', 'local'); location.href = location.pathname; }
const score = (id, p) => { const g = L().view === 'game' || L().game === 'practice' ? L().game : L().game; upd({ ['ledger/' + store.key()]: { team: id, pts: p, why: 'Host', game: g === 'practice' ? 'other' : g || 'other', r: '', at: store.ts } }); say(`${team(id).name} ${pts(p)}`); };
function move(id, d) { const O = order().map(b => b.id), i = O.indexOf(id), j = i + d; if (j < 0 || j >= O.length) return; [O[i], O[j]] = [O[j], O[i]]; setOrder(O); }
function swap(k, id, d) { const a = list(S[k]), i = a.findIndex(x => x.id === id), j = i + d; if (!a[j]) return; const [x] = a.splice(i, 1); a.splice(j, 0, x); const o = Object.fromEntries(a.map((s, n) => [`${k}/${s.id}/n`, n])); if (k === 'slides') o[`slides/${id}/sec`] = S[k][list(S[k])[j].id].sec || ''; upd(o); }

/* ---------- schedule ---------- */
function sched() {
  const d = S.meta?.date, T = list(S.timeline).map(t => ({ ...t, ms: d ? atMs(d, t.at) : 0 })).sort((a, b) => a.ms - b.ms), n = now(); let cur = null, next = null;
  for (const t of T) if (t.ms <= n) cur = t; else { next = t; break; }
  const hand = d ? atMs(d, cfg().handoff) : 0; return { T, cur: cur && n < T[T.length - 1].ms + 36e5 * 3 ? cur : null, next, hand, left: hand - n, over: n > hand + 36e5 * 3 };
}
const span = ms => { const m = Math.max(0, Math.ceil(ms / 6e4)); return m >= 2880 ? Math.round(m / 1440) + ' days' : m >= 60 ? `${Math.floor(m / 60)} hr ${m % 60} min` : m + ' min'; };

/* ---------- dialogs ---------- */
function modal(title, body) { dlg.innerHTML = `<div class="dh"><h2>${title}</h2><button data-a="x" aria-label="Close">✕</button></div><div class="db">${body}</div>`; if (!dlg.open) dlg.showModal(); }
const colorPick = c => `<fieldset class="cols"><legend>Cone color</legend>${PALETTE.map(([k, n, h]) => `<label style="--c:${h}"><input type="radio" name="c" value="${h}" data-n="${n}" ${h.toLowerCase() === String(c).toLowerCase() ? 'checked' : ''}><span></span>${n}</label>`).join('')}<label class="cust"><input type="radio" name="c" value="custom" ${PALETTE.some(p => p[2].toLowerCase() === String(c).toLowerCase()) || !c ? '' : 'checked'}><input type="color" name="cc" value="${c || '#189C96'}">Custom</label></fieldset>`;
function teamDlg(id) {
  const t = id && team(id), sc = id && scores(S.ledger, S.teams).total[id];
  modal(t ? esc(t.name) + ' Team' : 'Add a team', `<form data-f="team" data-id="${id || ''}">${colorPick(t?.color)}<label>Team name<input name="name" maxlength="18" value="${esc(t?.name)}" placeholder="Fills in from the color" autocomplete="off"></label><p class="hint">Two tables with the same color? Name them “Blue 1” and “Blue 2”.</p><button class="go">${t ? 'Save team' : 'Add team'}</button></form>${t ? `<form data-f="score" data-id="${id}" class="inline"><label>Correct the score<input name="s" type="number" inputmode="numeric" value="${sc}" required></label><button>Set score</button></form><form data-f="custom" data-id="${id}" class="inline"><label>Add or take away points<input name="s" type="number" inputmode="numeric" placeholder="5 or -2" required></label><button>Apply</button></form><div class="stack"><button data-a="buzzon" data-id="${id}">${t.buzz === false ? 'Turn this buzzer on' : 'Turn this buzzer off'}</button>${S.claims?.[id] ? `<button data-a="release" data-id="${id}">Replace this phone</button>` : ''}<button data-a="moveteam" data-id="${id}">Move up in the list</button><button class="danger" data-a="hideteam" data-id="${id}">${t.on === false ? 'Bring this team back' : 'Remove team (keeps the score)'}</button></div>` : ''}`);
}
A.release = e => { upd({ [`claims/${e.id}`]: null }); dlg.close(); say(`Ready. On the new phone, scan the code and tap ${team(e.id).name}.`); };
A.hideteam = e => { const on = team(e.id).on === false; upd({ [`teams/${e.id}/on`]: on, ...(on ? {} : { [`claims/${e.id}`]: null }) }); dlg.close(); say(on ? 'Team is back with its score.' : 'Team removed. You can bring it back with its score.'); };
A.moveteam = e => { swap('teams', e.id, -1); dlg.close(); };
function wordDlg(id) { const w = S.words[id]; modal(esc(w.w), `<div class="stack"><button class="go" data-a="showword" data-id="${id}">Show this word now</button><button data-a="toggleword" data-id="${id}">${w.used ? 'Mark as not used' : 'Mark as used'}</button><button class="danger" data-a="delword" data-id="${id}">Delete word</button></div><form data-f="word" data-id="${id}"><label>Change the word<input name="w" value="${esc(w.w)}" maxlength="24" required></label><label>Songs already sung for this word (optional)<textarea name="songs" rows="3">${esc(w.songs)}</textarea></label><button>Save</button></form>`); }
function histDlg() {
  const a = Object.entries(S.ledger || {}).sort((x, y) => y[1].at - x[1].at || (x[0] < y[0] ? 1 : -1)), b = scores(S.ledger, S.teams).by;
  modal('Scores by game', `<table class="tbl"><tr><th>Team</th><th>Lyrically Correct</th><th>Word Buzz</th><th>Other</th><th>Total</th></tr>${ranking(scores(S.ledger, S.teams).total, S.teams).map(t => `<tr><td>${esc(t.name)}</td><td>${num(b.lyric[t.id])}</td><td>${num(b.word[t.id])}</td><td>${num(b.other[t.id])}</td><td><b>${num(t.score)}</b></td></tr>`).join('')}</table><h3>History</h3><div class="hist">${a.slice(0, 150).map(([id, e]) => `<div class="${e.undone ? 'un' : ''}"><time>${new Date(e.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time><b>${esc(team(e.team)?.name || '?')} ${pts(e.pts)}</b><span>${esc(e.why)} · ${esc(GAMES[e.game] || 'Other')}${e.undone ? ' · undone' : ''}</span></div>`).join('') || '<p>No points yet.</p>'}</div>`);
}
function winDlg(k) {
  const s = scores(S.ledger, S.teams), R = ranking(k === 'total' ? s.total : s.by[k], S.teams), top = R.filter(t => t.rank === 1), tie = top.length > 1;
  modal('Announce the winner', `<div class="seg">${[['total', 'Overall'], ['lyric', 'Lyrically Correct'], ['word', 'Word Buzz']].map(([i, n]) => `<button data-a="winscope" data-id="${i}" class="${i === k ? 'on' : ''}">${n}</button>`).join('')}</div><ol class="rank">${R.slice(0, 6).map(t => `<li style="${teamStyle(t)}"><b>${t.rank}</b><span>${esc(t.name)}</span><em>${num(t.score)}</em></li>`).join('')}</ol>${!R.length ? '' : tie ? `<p><b>${top.length} teams are tied.</b></p><div class="stack"><button class="go" data-a="tiebreak" data-id="${top.map(t => t.id).join()}">Play a tie-breaker word</button><button data-a="announce" data-id="${k}">Announce them as co-winners</button></div>` : `<div class="stack"><button class="go" data-a="announce" data-id="${k}">Show ${esc(top[0].name)} on the TV</button></div>`}`);
}
const TYPES = { statement: 'Big message', note: 'Announcement', list: 'List', steps: 'Numbered steps', verse: 'Scripture', title: 'Game title', worship: 'Worship', brand: 'Welcome', join: 'Join with QR code', timeline: 'Schedule', board: 'Scoreboard', image: 'Picture' };
const after = id => `<label>Place it after<select name="after">${list(S.slides).map(s => `<option value="${s.id}" ${s.id === id ? 'selected' : ''}>${esc(s.sec)}: ${esc(s.title)}</option>`).join('')}</select></label>`;
function slideDlg(id) {
  const s = id ? S.slides[id] : { type: 'statement', title: '', body: '', bg: 'a' };
  modal(id ? 'Edit slide' : 'Add a slide', `<form data-f="slide" data-id="${id || ''}"><label>Kind<select name="type">${Object.entries(TYPES).filter(([k]) => k !== 'image' || s.type === 'image').map(([k, n]) => `<option value="${k}" ${k === s.type ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label>Title<input name="title" value="${esc(s.title)}" maxlength="120"></label>${s.type === 'image' ? `<label class="chk"><input type="checkbox" name="fill" ${s.fill ? 'checked' : ''}>Fill the whole screen (may crop the edges)</label>` : `<label>Text (for lists, one item per line)<textarea name="body" rows="5">${esc(s.body)}</textarea></label><label>Background<select name="bg">${[['hero', 'Watercolor frame'], ['a', 'Gold corner'], ['b', 'Teal and plum corners'], ['dark', 'Deep plum']].map(([k, n]) => `<option value="${k}" ${k === s.bg ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`}<label>Seconds on screen when automatic (blank = ${cfg().slideSecs})<input name="secs" type="number" min="3" max="600" value="${s.secs || ''}"></label><label>Reminder for the host (only you see it)<input name="cue" maxlength="140" value="${esc(cueOf(id && { id, ...s }))}"></label><label>After this slide, the big button…<select name="then">${[['', 'Goes to the next slide'], ['practice', 'Starts the practice round'], ['lyric', 'Starts Game 1'], ['word', 'Starts Game 2'], ['winner', 'Announces the winner']].map(([k, n]) => `<option value="${k}" ${k === thenOf(id && { id, ...s }) ? 'selected' : ''}>${n}</option>`).join('')}</select></label>${id ? '' : after(curSlide())}<button class="go">${id ? 'Save slide' : 'Add slide'}</button></form>${id ? `<div class="stack"><button data-a="slide" data-id="${id}">Show on the TV</button><button class="danger" data-a="delslide" data-id="${id}">Delete slide</button></div>` : ''}`);
}
function upDlg() { modal('Upload Canva slides', `<p>In Canva choose Share, Download, then PNG or JPG. You can pick several pictures at once, or the .zip Canva gives you.</p><form data-f="upload"><label>Pictures<input type="file" name="f" accept="image/*,.zip,application/zip" multiple required></label>${after(curSlide())}<label class="chk"><input type="checkbox" name="fill">Fill the whole screen (may crop the edges)</label><button class="go">Upload</button></form><p class="hint">Widescreen (16:9) designs fit the TV best.</p>`); }
function timeDlg(id) { const t = id ? S.timeline[id] : {}; modal(id ? 'Edit activity' : 'Add activity', `<form data-f="time" data-id="${id || ''}"><label>Start time<input type="time" name="at" value="${t.at || ''}" required></label><label>Activity<input name="title" value="${esc(t.title)}" maxlength="60" required></label><label>Note for the host<input name="note" value="${esc(t.note)}" maxlength="120"></label><label>First slide<select name="slide"><option value="">None</option>${list(S.slides).map(s => `<option value="${s.id}" ${s.id === t.slide ? 'selected' : ''}>${esc(s.sec)}: ${esc(s.title)}</option>`).join('')}</select></label><button class="go">Save</button></form>${id ? `<div class="stack"><button class="danger" data-a="deltime" data-id="${id}">Delete activity</button></div>` : ''}`); }
function setDlg() {
  const c = cfg(), n = (k, l, a, b) => `<label>${l}<input type="number" name="${k}" value="${c[k]}" min="${a}" max="${b}" required></label>`, k = (x, l) => `<label class="chk"><input type="checkbox" name="${x}" ${c[x] ? 'checked' : ''}>${l}</label>`;
  modal('Scoring, timers and effects', `<form data-f="settings"><h3>Points</h3>${k('neg', 'Teams can lose points')}<div class="two">${n('right', 'Correct answer', 0, 50)}${n('wrong', 'Wrong answer', -50, 0)}${n('pass', 'Pass', -50, 0)}${n('challenge', 'Challenge won', 0, 50)}${n('word', 'Word Buzz correct', 0, 50)}</div><h3>Timers (seconds)</h3><div class="two">${n('ansSecs', 'Start singing within', 2, 60)}${n('turnSecs', 'Table turn', 10, 300)}${n('chalSecs', 'Challenge', 5, 300)}${n('slideSecs', 'Automatic slides', 3, 600)}</div><h3>TV</h3><label>Animations<select name="fx"><option value="full" ${c.fx === 'full' ? 'selected' : ''}>Full paint animations</option><option value="calm" ${c.fx === 'calm' ? 'selected' : ''}>Gentle fades</option><option value="off" ${c.fx === 'off' ? 'selected' : ''}>No animation</option></select></label>${k('sound', 'Play buzz and winner sounds on the TV')}<h3>Fairness and schedule</h3>${n('tieMs', 'Call it a tie when buzzes are this close (milliseconds)', 0, 1000)}<label>Hand over to the pastor at<input type="time" name="handoff" value="${c.handoff}" required></label>${k('autoWorship', 'Change to the worship slide by itself at that time')}<button class="go">Save settings</button></form>`);
}
function metaDlg() { const m = S.meta || {}; modal('Event details', `<form data-f="meta"><label>Event name<input name="name" value="${esc(m.name)}" maxlength="50" required></label><label>Tagline<input name="tagline" value="${esc(m.tagline)}" maxlength="80"></label><label>Organization<input name="org" value="${esc(m.org)}" maxlength="80"></label><label>Date<input type="date" name="date" value="${m.date}" required></label><label>Time shown on the welcome slide<input name="time" value="${esc(m.time)}" maxlength="40"></label><button class="go">Save</button></form>`); }
async function evDlg() { const ix = await store.get('index').catch(() => null) || {}; modal('Events', `<div class="stack">${Object.entries(ix).sort((a, b) => (b[1].date || '').localeCompare(a[1].date || '')).map(([id, v]) => `<button data-a="useevent" data-id="${id}" ${id === eid ? 'disabled' : ''}>${esc(v.name)} · ${esc(v.date)}${id === eid ? ' (open now)' : ''}</button>`).join('')}<button class="go" data-a="newevent">Start a new event</button></div>`); }

function fixDlg() {
  const la = lastAction(), n = Object.keys(S.requests || {}).length;
  modal('What do you need?', `<div class="stack">${la ? btn('ezundo', la.batch ? 'Bring back the reset scores' : `Undo ${undoName(la)}`, 'go') : ''}${btn('ezteams', 'Fix a score, name, color or phone')}${btn('manual', 'A table’s buzzer isn’t working')}${btn('addteam', 'Add another table')}${btn('ezqr', 'Show the QR code')}${btn('eztime', 'Countdown on the TV')}${btn('ezjump', 'Go to a different slide')}${btn('ezworship', 'Go to worship now')}${store.kind === 'online' ? btn('offline', 'The internet went out') : ''}</div><p class="hint">Slides, word list, schedule and printing are under Setup.</p><div class="row">${btn('setup', 'Setup')}${btn('all', 'All controls')}</div>`);
}
/* ---------- easy view: one big button that is always the next step ---------- */
function easyPanel() {
  const l = L(), a = slidesOn(), cur = navSlide(), i = a.findIndex(s => s.id === cur), s = a[i], nx = a[i + 1], T = activeTeams(S.teams), c = cfg(), v = l.view, g = l.game;
  const big = (act, main, sub = '', id = '', cls = 'go') => `<button class="ez ${cls}" data-a="${act}" data-id="${esc(id)}">${main}${sub ? `<small>${sub}</small>` : ''}</button>`, more = (...b) => `<div class="ezr">${b.filter(Boolean).join('')}</div>`, line = t => `<p class="ezl">${t}</p>`;
  const tmc = l.timer && l.timer.kind !== 'activity' ? timerBox() : '', phones = T.filter(t => S.presence?.[S.claims?.[t.id]?.uid]?.on).length, nm = id => esc(team(id)?.name || ''), done = big('next', nx ? 'Go on' : 'Done', nx ? `Next: ${esc(nx.title)}` : '', '', 'plain');
  let h;
  if (v === 'board' && l.prev) h = line('The scores are on the TV.') + big('ezback', l.prev === 'game' ? 'Back to the game' : 'Back to the slides');
  else if (v === 'join' && l.prev) h = line(`${phones} of ${T.length} tables have joined.`) + big('ezback', 'Go back');
  else if (v === 'video') h = line(l.vid?.on === false ? 'The video is paused.' : 'Music videos are on the TV.') + big('vidoff', 'Back to the slides', 'The video pauses by itself') + `<div class="ezr" style="grid-template-columns:1fr 1fr">${btn('vidpause', l.vid?.on === false ? 'Play' : 'Pause')}${btn('vidnext', 'Skip')}${btn('viddown', '− Quieter')}${btn('vidup', '+ Louder')}</div><p class="cue">Video volume: ${l.vid?.vol ?? 100}%</p>` + more(btn('vidtop', '⏮ Start the playlist over'), btn('ytset', 'Use a different playlist')) + '<p class="cue">If the TV asks for a click, click the TV page once on the MacBook.</p>';
  else if (v === 'winner') h = line('The winner is on the TV!') + big('next', 'Next', nx ? esc(nx.title) : '');
  else if (v === 'game' && g === 'lyric' && l.lmode === 'buzz') {
    // Game 1 with everyone listening: read a card, first buzz answers, a miss goes to the next table in line.
    const O = order(), wait = canceled(O), first = wait[0], won = Object.keys(l.res || {}).find(k => l.res[k] === 'yes'), ask = (t, cls) => big('ask', t, 'Turns on the buzzers. Then read the card.', '', cls);
    if (won) h = line(`<b>${nm(won)}</b> got it! ${pts(c.right)}`) + ask('Next question');
    else if (first && first.tie && !l.tieOk) h = line('Two tables buzzed at the same time. Who goes first?') + `<div class="chips ezc">${wait.filter((b, q) => b.tie && (!q || wait.slice(1, q + 1).every(x => x.tie))).map(b => chip({ id: b.id, ...team(b.id) }, 'tiefirst')).join('')}</div>`;
    else if (first) h = line(`<b>${nm(first.id)}</b> ${O.length === wait.length ? 'buzzed first' : 'is next'}. Did they get it?`) + `<div class="yn">${btn('yes', `Right<small>${pts(c.right)}</small>`, 'good', first.id)}${btn('no', `Wrong<small>${[pts(minus('wrong')), wait[1] ? 'go to ' + nm(wait[1].id) : ''].filter(Boolean).join(', ') || 'no points'}</small>`, 'badb', first.id)}</div>` + more(btn('ask', 'Skip to the next question'));
    else if (l.open) h = line(O.length ? 'They missed it. Anyone else can still buzz.' : 'Buzzers are on. Read the card to everybody.') + ask(O.length ? 'Next question' : 'Nobody knows it? Next question', 'plain');
    else h = line('Game 1. Everybody listens. First to buzz answers.') + ask('Start the first question');
    if (O.length) h += `<h3>Buzz order</h3><div class="ezq">${O.map((b, q) => `<span class="${l.res?.[b.id] || ''} ${first?.id === b.id && !won ? 'cur' : ''}" style="${teamStyle(team(b.id))}">${q + 1}. ${nm(b.id)}${l.res?.[b.id] === 'yes' ? ' ✓' : ''}</span>`).join('')}</div>`;
    h += `<div class="ezw">${btn('manual', 'Buzz for a table')}${btn('next', 'End Game 1')}</div>`;
  }
  else if (v === 'game' && g === 'lyric') {
    const up = l.turn && team(l.turn) ? l.turn : null, k = T.findIndex(t => t.id === up), n = nextTable() || T[0], even = T.length && turnsOf(T[0].id) > 0 && T.every(t => turnsOf(t.id) === turnsOf(T[0].id)), over = !l.chal && timeUp(0), run = l.timer && l.timer.kind === 'round', led = Object.values(S.ledger || {}).filter(e => !e.undone), tally = led.filter(e => e.r && e.r === l.round).reduce((x, e) => x + e.pts, 0), wonC = l.chal && l.chalWon === l.chal, onward = even ? big('endlyric', 'End Game 1', `Every table has had ${turnsOf(T[0].id)} ${turnsOf(T[0].id) === 1 ? 'turn' : 'turns'}`) + more(btn('upteam', `Play another round: ${esc(n?.name)}`, '', n?.id)) : big('upteam', `Next table: ${esc(n?.name)}`, '', n?.id);
    if (!up) h = line('Game 1. Call the first table up.') + big('upteam', `${esc(n?.name || '')} table is up`, '', n?.id);
    else if (wonC) h = line(`<b>${nm(up)}</b> won the challenge! ${pts(c.challenge)}`) + onward;
    else if (over) h = line(`Time is up for <b>${nm(up)}</b>. This turn: <b>${pts(tally) || 0}</b>`) + onward + more(btn('late', 'Count one more answer', '', up));
    else if (!run) h = line(`<b>${nm(up)}</b> is up. Get your cards ready.`) + big('turn60', `Start ${c.turnSecs} seconds`, 'Then read the cards') + more(btn('chal30', `Challenge round: ${c.chalSecs} seconds for ${pts(c.challenge)}`));
    else { const ans = l.chal ? `<div class="yn">${btn('challenge', `Won it<small>${pts(c.challenge)}</small>`, 'good', up)}${btn('upteam', 'Didn’t win', 'badb', n.id)}</div>` : `<div class="yn three">${btn('right', `Right<small>${pts(c.right)}</small>`, 'good', up)}${btn('wrong', `Wrong<small>${pts(minus('wrong')) || '0'}</small>`, 'badb', up)}${btn('pass', `Pass<small>${pts(minus('pass')) || '0'}</small>`, 'badb', up)}</div>`;
      h = line(l.chal ? `<b>${nm(up)}</b> challenge` : `<b>${nm(up)}</b> is answering. Tap for each card.`) + tmc + ans + `<p class="ezo">${nm(up)} this turn: <b>${pts(tally) || 0}</b></p>` + more(btn('upteam', `Next table: ${esc(n.name)}`, '', n.id)); }
    h += `<h3>Tables <small>one ✓ for each turn</small></h3><div class="chips">${T.map(t => chip(t, 'upteam', ' ' + '✓'.repeat(Math.min(3, turnsOf(t.id))))).join('')}</div>` + (even && (over || wonC) ? '' : more(btn('endlyric', 'End Game 1')));
  } else if (v === 'game') {
    const O = order(), wait = canceled(O), first = wait[0], won = Object.values(l.res || {}).includes('yes'), turn = l.turn && O.some(b => b.id === l.turn) && !l.res?.[l.turn] ? l.turn : null, w = nextWord(), after = turn && wait.find(b => b.id !== turn), next = w ? big('word', `Next word: ${esc(w.w)}`) : big('next', 'That was the last word', 'Go on');
    if (g !== 'word') {
      const miss = T.filter(t => !O.some(b => b.id === t.id));
      h = !l.opened ? line('Ask every table to get their phone ready.') + big('open', 'Start practice', 'Turns every buzzer on') : line(miss.length ? `${O.length} of ${T.length} buzzed. Still waiting on: <b>${miss.map(t => esc(t.name)).join(', ')}</b>` : '<b>Every table’s buzzer works!</b>') + big('next', 'Done practicing', nx ? `Next: ${esc(nx.title)}` : '', '', miss.length ? 'plain' : 'go') + more(btn('again', 'Practice again'));
    } else {
      if (!l.word) h = line('Game 2. Ready for the first word?') + next;
      else if (won) h = line(`<b>${nm(Object.keys(l.res).find(k => l.res[k] === 'yes'))}</b> got the point!`) + (l.tb ? big('ezwin', 'Announce the winner') : next);
      else if (turn) h = line(l.sing === turn ? `<b>${nm(turn)}</b> is singing. Did they get it?` : l.timer && timerLeft(l.timer, now()) <= 0 ? `Time is up for <b>${nm(turn)}</b>. Did they start singing?` : `<b>${nm(turn)}</b> has ${c.ansSecs} seconds to start.`) + (l.sing === turn ? '' : tmc + more(btn('sing', 'They started singing: stop the timer', '', turn))) + `<div class="yn">${btn('yes', `Yes!<small>${pts(c.word)}</small>`, 'good', turn)}${btn('no', `No<small>${after ? 'go to ' + nm(after.id) : 'nobody is next'}</small>`, 'badb', turn)}</div>`;
      else if (first && first.tie && !l.tieOk) h = line('Two tables buzzed at the same time. Who goes first?') + `<div class="chips ezc">${wait.filter((b, q) => b.tie && (!q || wait.slice(1, q + 1).every(x => x.tie))).map(b => chip({ id: b.id, ...team(b.id) }, 'tiefirst')).join('')}</div>`;
      else if (first) h = line(`<b>${nm(first.id)}</b> ${O.length === wait.length ? 'buzzed first' : 'is next'}.`) + big('answer', `${nm(first.id)}: start singing`, `Starts the ${c.ansSecs}-second timer`, first.id);
      else if (l.open) h = line(`Buzzers are on for “${esc(l.word)}.” Waiting for a buzz…`) + big('word', 'Nobody knows it? Next word', w ? esc(w.w) : '', '', 'plain');
      else if (l.opened) h = line(O.length ? 'Nobody got that one.' : 'The buzzers are off.') + next + more(O.length ? btn('again', 'Let them try again') : btn('open', 'Turn the buzzers back on'));
      else h = line(`“${esc(l.word)}” is on the TV. Explain, then:`) + big('open', 'Turn on the buzzers');
      if (O.length && !(first && first.tie && !l.tieOk && !turn && !won)) h += `<h3>Buzz order</h3><div class="ezq">${O.map((b, q) => `<span class="${l.res?.[b.id] || ''} ${turn === b.id ? 'cur' : ''}" style="${teamStyle(team(b.id))}">${q + 1}. ${nm(b.id)}${l.res?.[b.id] === 'yes' ? ' ✓' : ''}</span>`).join('')}</div>`;
      h += `<div class="ezw">${btn('manual', 'Buzz for a table')}${btn('ezwords', 'See all the words')}${btn('ezuncross', 'Uncross all words')}${btn('next', 'End Game 2', 'full2')}</div><p class="hint ezh">${words().filter(x => !x.used).length} words left. It must be a real gospel song with the word in it, and no repeats.</p>`;
    }
  } else {
    const t = thenOf(s), lab = { practice: 'Start the practice round', lyric: 'Start Game 1', word: 'Start Game 2', winner: 'Announce the winner' }[t], again = t && l.resume === t, sub = { practice: 'Test every buzzer', lyric: 'Lyrically Correct', word: 'Gospel Word Buzz', winner: '' }[t];
    h = line(s ? `<b>${esc(s.title || 'Picture')}</b>${cueOf(s) ? `<span class="cue">${esc(cueOf(s))}</span>` : ''}${s.type === 'join' || s.type === 'steps' || s.type === 'note' && s.sec === 'Welcome' ? `<br>${phones} of ${T.length} tables have joined` : ''}` : 'Ready') + (v === 'board' && !lab ? line('Scores are showing.') : '');
    h += lab ? big(t === 'winner' ? 'ezwin' : 'ezgame', again ? 'Back to the game' : lab, again ? 'Picks up where you left off' : sub, t) + (nx ? more(btn('next', `Skip to: ${esc(nx.title)}`)) : '') : nx ? big('next', 'Next', esc(nx.title)) : line('That’s the last slide. Great job!');
    if (v === 'slides' && loopOf(S.slides, s?.id).length > 1) h += `<div class="ezr">${rotating() ? btn('still', '■ Keep this slide still', 'on') : btn('rotate', `⟳ Rotate these ${loopOf(S.slides, s.id).length} slides`)}</div>`;
    if (s?.type !== 'worship') { const bg = !!(l.vid?.bg && cfg().yt), two = s?.type !== 'title'; h += `<div class="ezr" style="grid-template-columns:${two ? '1fr 1fr' : '1fr'}">${btn('video', '♪ Music videos')}${two ? btn('music', bg ? '■ Stop music' : '♪ Music only') : ''}</div>`; if (bg && two) h += `<div class="ezr" style="grid-template-columns:1fr 1fr 1fr">${btn('vidnext', 'Skip')}${btn('viddown', '− Quieter')}${btn('vidup', '+ Louder')}</div>`; }
  }
  if (l.timer?.kind === 'activity') h += timerBox();
  const la = lastAction(), secs = [...new Set(a.map(x => x.sec))], at = s?.sec;
  h += `<div class="ezb">${btn('ezprev', '◀ Back')}${v === 'board' && l.prev ? '' : btn('ezscores', 'Show scores')}${btn('ezqr', 'QR code')}${btn('eztime', 'Countdown')}${btn('undo', la ? la.batch ? 'Undo reset' : `Undo ${undoName(la)}` : 'Undo', la ? '' : 'dim')}${btn('ezfix', 'Fix something')}</div>`;
  const cu = secs.indexOf(at); paint('#track', secs.map((x, q) => `<button data-a="ezsec" data-id="${esc(x)}" class="${q === cu ? 'on' : q < cu ? 'past' : ''}">${esc(x)}</button>`).join('') + btn('setup', 'Setup', 'su'));
  if (paint.at !== at) { paint.at = at; const b = $('#track .on'), k = $('#track'); if (b) k.scrollLeft = b.offsetLeft - k.clientWidth / 2 + b.clientWidth / 2; }
  paint('#easy', h);
  const ic = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`, rq = Object.keys(S.requests || {}).length, bk = v === 'board' && l.prev;
  paint('#mbar', btn('go', ic('M4 11.500L12 4l8 7.500V20h-5.500v-5h-5v5H4z') + 'Home', '', 'home') + btn(bk ? 'ezback' : 'ezscores', ic('M5 20v-7M12 20V4M19 20v-11') + (bk ? 'Hide scores' : 'Scores'), bk ? 'on' : '') + (page === 'points' ? btn('go', ic('M7 4.500v15l12-7.500z') + 'Run', '', 'run') : btn('go', ic('M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 4.500a3.500 3.500 0 010 6.500M18 14.500c2.300.8 3.500 2.700 3.500 5.500') + 'Points' + (rq ? ` (${rq})` : ''), '', 'points')) + btn('undo', ic('M8 5L3.500 9.500 8 14M4 9.500h10a5.500 5.500 0 010 11h-3') + (la ? la.batch ? 'Undo' : `Undo ${la.e.pts ? pts(la.e.pts) : '“No”'}` : 'Undo'), la ? '' : 'dim') + btn('ezfix', ic('M5 12h.01M12 12h.01M19 12h.01') + 'More'));
}

/* ---------- form saves ---------- */
const F = {
  team(f, d, id) { const r = f.querySelector('[name=c]:checked'); if (!r) return say('Pick a color first.'); const color = r.value === 'custom' ? d.get('cc') : r.value; let name = d.get('name').trim() || r.dataset.n || 'Team';
    const used = activeTeams(S.teams).filter(t => t.id !== id).map(t => t.name.toLowerCase()); if (used.includes(name.toLowerCase())) { let i = 2; while (used.includes(`${name} ${i}`.toLowerCase())) i++; name = `${name} ${i}`; }
    if (id) upd({ [`teams/${id}/name`]: name, [`teams/${id}/color`]: color }); else { const k = 't' + Date.now().toString(36); upd({ [`teams/${k}`]: { name, color, on: true, buzz: true, n: Math.max(-1, ...Object.values(S.teams || {}).map(t => t.n || 0)) + 1 } }); } say(`${name} saved.`); return true; },
  score(f, d, id) { const v = Math.trunc(+d.get('s')) - scores(S.ledger, S.teams).total[id]; if (v) upd({ ['ledger/' + store.key()]: { team: id, pts: v, why: 'Correction', game: 'other', r: '', at: store.ts, quiet: true } }); say('Score corrected.'); return true; },
  custom(f, d, id) { const v = Math.trunc(+d.get('s')); if (v) score(id, v); return true; },
  words(f, d) { const n = Math.max(-1, ...Object.values(S.words || {}).map(w => w.n || 0)) + 1, a = d.get('w').split(/[\n,]/).map(x => x.trim().slice(0, 24)).filter(Boolean); if (!a.length) return; upd(Object.fromEntries(a.map((w, i) => [`words/x${Date.now().toString(36)}${i}`, { w, n: n + i }]))); return true; },
  word(f, d, id) { upd({ [`words/${id}/w`]: d.get('w').trim(), [`words/${id}/songs`]: d.get('songs').trim() || null }); return true; },
  slide(f, d, id) { const o = { type: d.get('type'), title: d.get('title').trim(), secs: +d.get('secs') || null }; if (d.has('body')) o.body = d.get('body').trim(); o.then = d.get('then'); o.cue = d.get('cue').trim(); if (d.has('bg')) o.bg = d.get('bg'); if (f.fill) o.fill = f.fill.checked;
    if (id) { upd(Object.fromEntries(Object.entries(o).map(([k, v]) => [`slides/${id}/${k}`, v]))); return true; }
    insert([{ ...o, on: true }], d.get('after')); say('Slide added.'); return true; },
  yt(f, d) { const u = d.get('u').trim(), l = u.match(/[?&]list=([\w-]+)/)?.[1], v = (u.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})(?![\w-])/) || [])[1];
    if (!/^https?:\/\/([\w-]+\.)*(youtube\.com|youtu\.be)\//i.test(u) || !(l || v)) { say('That doesn’t look like a YouTube playlist link.'); return; }
    if (l && /^(RD|WL|LL)/.test(l) && !v) { say('That list can’t be shared. Make your own playlist and use its link.'); return; }
    const key = l && !/^(RD|WL|LL)/.test(l) ? 'l:' + l : 'v:' + v; upd({ 'settings/yt': key }); say(key[0] === 'l' ? 'Playlist saved. Tap Music videos to play it.' : 'Saved one video. It will repeat. For more songs, use a playlist link.'); return true; },
  time(f, d, id) { const k = id || 'x' + Date.now().toString(36); const o = { at: d.get('at'), title: d.get('title').trim(), note: d.get('note').trim(), slide: d.get('slide') || null }; const all = [...list(S.timeline).filter(t => t.id !== k), { id: k, ...o }].sort((a, b) => a.at.localeCompare(b.at)); upd({ [`timeline/${k}`]: { ...o, n: 0 } }).then(() => upd(Object.fromEntries(all.map((t, i) => [`timeline/${t.id}/n`, i])))); return true; },
  settings(f, d) { const o = {}; for (const k in SETTINGS) { const el = f.elements[k]; if (!el) continue; o[`settings/${k}`] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? +el.value : el.value; } upd(o); say('Settings saved.'); return true; },
  meta(f, d) { const m = Object.fromEntries(d); store.upd({ [E('meta')]: m, [`index/${eid}`]: { name: m.name, date: m.date } }); say('Saved.'); return true; },
  async pass(f, d) { const p = d.get('p'); await store.upd({ 'owner/passcode': p, [`hosts/${store.uid}`]: p }); say('Passcode changed.'); return true; },
  async newevent(f, d) {
    const id = 'e' + Date.now().toString(36), m = { ...S.meta, ...Object.fromEntries(d) }, first = slidesOn()[0]?.id;
    const ev = { meta: m, settings: cfg(), live: { view: 'slides', slide: first || null, game: 'practice', open: false }, teams: Object.fromEntries(Object.entries(S.teams).map(([k, t]) => [k, { ...t, buzz: true }])), slides: S.slides, words: Object.fromEntries(Object.entries(S.words || {}).map(([k, w]) => [k, { w: w.w, n: w.n }])), timeline: S.timeline, media: S.media || null };
    await store.upd({ [`events/${id}`]: ev, [`index/${id}`]: { name: m.name, date: m.date } }); await store.upd({ current: id }); say('New event ready.'); return true; },
  async upload(f, d) {
    const files = []; say('Working on your pictures…');
    for (const x of f.elements.f.files) { if (/\.zip$/i.test(x.name)) { const z = unzipSync(new Uint8Array(await x.arrayBuffer()), { filter: q => /\.(png|jpe?g|webp)$/i.test(q.name) && !/__MACOSX/.test(q.name) }); for (const n of Object.keys(z).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))) files.push([n.split('/').pop(), new Blob([z[n]], { type: /png$/i.test(n) ? 'image/png' : /webp$/i.test(n) ? 'image/webp' : 'image/jpeg' })]); } else files.push([x.name, x]); }
    if (f.elements.f.files.length > 1) files.sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }));
    const out = []; let bad = 0;
    for (const [n, b] of files) { try { const im = await createImageBitmap(b), k = Math.min(1, 1920 / im.width, 1080 / im.height), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); const mid = 'm' + store.key().replace(/\W/g, ''); await store.upd({ [E('media/' + mid)]: { src: c.toDataURL('image/jpeg', .86) } }); out.push({ type: 'image', media: mid, title: n.replace(/\.\w+$/, ''), fill: f.elements.fill.checked, on: true }); } catch { bad++; } }
    if (out.length) insert(out, d.get('after')); say(out.length ? `${out.length} ${out.length === 1 ? 'slide' : 'slides'} added.${bad ? ` ${bad} could not be read.` : ''}` : 'Those files could not be read. Download them from Canva as PNG or JPG.'); return !!out.length; }
};
function insert(items, afterId) { const a = list(S.slides), i = a.findIndex(s => s.id === afterId), sec = a[i]?.sec || 'My slides', o = {}, ids = items.map((_, j) => 'c' + Date.now().toString(36) + j); a.splice(i + 1, 0, ...ids.map(id => ({ id }))); items.forEach((s, j) => { o['slides/' + ids[j]] = { ...s, sec, n: 0 }; }); return store.upd({ [E('slides')]: Object.fromEntries(a.map((s, n) => { const { id, ...r } = s; return [id, { ...(o['slides/' + id] || r), n }]; })) }); }

/* ---------- screens ---------- */
function shell() {
  document.body.dataset.tab = tab; document.body.classList.toggle('simple', simple); built = true; panels.clear(); showPage();
  app.innerHTML = `<header id="top"></header><nav id="track" aria-label="Parts of the evening"></nav><div id="alert"></div><div id="cols"><section id="home"></section><section id="music"></section><div id="left"><section id="easy"></section><section id="pick"></section></div><section id="show" data-t="show"><div id="pv"><div><h4>On the TV now</h4><button class="pvb" data-a="ezprev" aria-label="Go back"><div id="frame"><div id="mini"></div></div><span>◀ Back</span></button></div><div id="nxbox"><h4 id="nxl">Coming up next</h4><button class="pvb nx" data-a="forward" aria-label="Go forward"><div id="frame2"><div id="mini2"></div></div><span>Next ▶</span></button></div></div><div id="showb"></div></section><section id="game" data-t="game"></section><section id="teams" data-t="teams"></section><section id="setup" data-t="setup"></section></div><nav id="mbar" aria-label="Quick buttons"></nav><nav id="strip" aria-label="TV controls"></nav><nav id="tabs" aria-label="Sections"></nav>`;
  stage = new Stage($('#mini'), { mini: true }); stage2 = new Stage($('#mini2'), { mini: true });
}
const panels = new Map();
// On a phone the host starts at a home screen with one big button for each job, so helpers can split the work. host.html?do=points opens a job directly.
const PAGES = ['home', 'points', 'run', 'slides', 'music'];
let page = new URLSearchParams(location.search).get('do') || (() => { try { return sessionStorage.getItem('pp.page'); } catch { return ''; } })(); if (!PAGES.includes(page)) page = 'home';
const showPage = () => { document.body.dataset.page = page; };
function homePanel() {
  const go = (id, t, d, ic) => `<button class="hm h-${id}" data-a="go" data-id="${id}"><b>${ic}</b><span>${t}<small>${d}</small></span></button>`;
  paint('#home', `<h2>What do you want to do?</h2>${go('points', 'Keep the points', 'Add or take away points for each table', '±')}${go('run', 'Run the show', 'One big button for what comes next, and the games', '▶')}${go('slides', 'Pick a slide', 'Tap a picture to put it on the TV', '▦')}${go('music', 'Music', 'Play, pause, skip and volume', '♪')}<p class="hint">More than one phone can help. Give each person one job.</p>`);
  const l = L(), vid = l.view === 'video', bg = !!(l.vid?.bg && cfg().yt), any = vid || bg, ok = l.view !== 'game' && l.view !== 'winner';
  paint('#music', `<h3>Music</h3><p class="ezl">${vid ? (l.vid?.on === false ? 'The video is paused.' : 'Music videos are on the TV.') : bg ? (l.vid?.on === false ? 'The music is paused.' : 'Music is playing with the slides.') : ok ? 'No music is playing.' : 'A game is on. Start music when it is over.'}</p><div class="ezr">${vid ? btn('vidoff', '■ Back to the slides', 'on') : ok ? btn('video', '♪ Show music videos', 'go') : ''}${!vid && ok ? btn('music', bg ? '■ Stop the music' : '♪ Play the sound only', bg ? 'on' : '') : ''}</div>${any ? `<div class="ezr" style="grid-template-columns:1fr 1fr">${btn('vidpause', l.vid?.on === false ? 'Play' : 'Pause')}${btn('vidnext', 'Skip')}${btn('viddown', '− Quieter')}${btn('vidup', '+ Louder')}</div><div class="ezr">${btn('vidtop', '⏮ Start the playlist over')}</div><p class="cue ezh">Volume: ${l.vid?.vol ?? 100}%</p>` : ''}`);
}
const paint = (id, h) => { if (panels.get(id) === h) return; panels.set(id, h); const el = $(id), y = [...el.querySelectorAll('[data-keep]')].map(x => x.scrollTop); el.innerHTML = h; el.querySelectorAll('[data-keep]').forEach((x, i) => { x.scrollTop = y[i] || 0; }); };
const btn = (a, l, c = '', id = '') => `<button class="${c}" data-a="${a}" data-id="${esc(id)}">${l}</button>`;
// Music only stops by itself when a game, a game's title slide, the winner or worship comes up, and stays off until the host starts it again.
function musicGuard() { const l = L(); if (!l.vid?.bg) return; const t = S.slides?.[curSlide()]?.type; if (l.view === 'game' || l.view === 'winner' || (l.view === 'slides' && (t === 'title' || t === 'worship'))) upd({ 'live/vid/bg': false }); }
function renderAll() {
  if (!built || !S.ready) return; musicGuard();
  stage.set({ ...S, buzz: { [L().round]: S.buzz || {} }, now });
  nextPreview(); top(); easyPanel(); pickPanel(); homePanel(); stripBar(); showPanel(); gamePanel(); teamPanel(); setupPanel();
}
// A picture of every slide. Tap one to put it on the TV. Each picture is only drawn once it scrolls into view, so phones stay quick.
let thumbs = new Map(), eye = null, moving = false, dragId = null; const mouse = matchMedia('(hover:hover) and (pointer:fine)').matches;   // with a mouse, pictures can be dragged any time
// Puts a slide where another visible slide is. It joins that slide's part of the evening.
function moveSlide(id, to) {
  const all = list(S.slides), from = all.findIndex(x => x.id === id), at = all.findIndex(x => x.id === to); if (from < 0 || at < 0 || from === at) return;
  const sec = all[at].sec || '', [x] = all.splice(from, 1); all.splice(at, 0, x);
  upd({ ...Object.fromEntries(all.map((s, n) => [`slides/${s.id}/n`, n])), [`slides/${id}/sec`]: sec }); say(`Moved: ${x.title || 'slide'}`);
}
A.movemode = () => { moving = !moving; pickPanel(); };
A.mvl = e => { const a = list(S.slides), i = a.findIndex(s => s.id === e.id); if (a[i - 1]) moveSlide(e.id, a[i - 1].id); };
A.mvr = e => { const a = list(S.slides), i = a.findIndex(s => s.id === e.id); if (a[i + 1]) moveSlide(e.id, a[i + 1].id); };
document.addEventListener('dragstart', e => { const b = e.target.closest?.('#pick .pw'); if (b) { dragId = b.dataset.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); b.classList.add('drag'); } });
document.addEventListener('dragover', e => { if (!dragId) return; const b = e.target.closest?.('#pick .pw'); $$('#pick .over').forEach(x => x !== b && x.classList.remove('over')); if (b) { e.preventDefault(); b.classList.add('over'); } });
document.addEventListener('drop', e => { const b = dragId && e.target.closest?.('#pick .pw'); if (b) { e.preventDefault(); moveSlide(dragId, b.dataset.id); } });
document.addEventListener('dragend', () => { dragId = null; $$('#pick .drag,#pick .over').forEach(x => x.classList.remove('drag', 'over')); });
function pickPanel() {
  const box = $('#pick'), off = !simple || L().view === 'game'; box.hidden = off; if (off) return;
  const a = list(S.slides), vis = a.filter(s => s.on !== false), sig = a.map(s => [s.id, s.sec, s.title, s.type, s.on !== false, !!s.rot].join('~')).join('|') + moving + rotating(), cur = L().view === 'slides' ? curSlide() : '';
  if (box.dataset.sig !== sig || !box.firstChild) {
    eye?.disconnect(); thumbs = new Map(); box.dataset.sig = sig; box.classList.toggle('mvm', moving); const y = scrollY; let sec = null, open = false;
    box.innerHTML = `<div class="pkh"><h3>${moving ? 'Move slides' : 'Pick a slide'}</h3>${btn('movemode', moving ? 'Done moving' : 'Move slides', moving ? 'go' : '')}</div><p class="hint">${moving ? 'Drag a picture to a new spot, or use the arrows.' : mouse ? 'Click a picture to put it on the TV. Drag it to move it. The eye hides it. The ⟳ picks it for the rotation.' : 'Tap a picture to put it on the TV. The eye hides it. The ⟳ picks it for the rotation.'}</p>${moving ? '' : (np => np ? `<div class="rotbar">${rotating() ? btn('still', '■ Stop rotating', 'on') : btn('rotpicks', `⟳ Rotate my ${np} picked slide${np === 1 ? '' : 's'}`, np > 1 ? 'go' : '')}${btn('rotclear', 'Clear picks')}</div>` : '')(picks(S.slides).length)}` + a.map(s => { const h2 = s.on === false, i = vis.indexOf(s), nm = esc(s.title || TYPES[s.type]); let h = ''; if (s.sec !== sec) { sec = s.sec; h = `${open ? '</div>' : ''}<h4>${esc(sec)}</h4><div class="pks">`; open = true; } return h + `<div class="pw ${h2 ? 'hid' : ''}" data-id="${esc(s.id)}" draggable="${moving || mouse}"><button class="pk" ${moving ? 'tabindex="-1"' : 'data-a="ezslide"'} data-id="${esc(s.id)}"><div class="pf"><div></div></div><span>${h2 ? `<s>${nm}</s> <em>hidden</em>` : `${i + 1}. ${nm}`}</span></button><button class="eye" data-a="hideslide" data-id="${esc(s.id)}" aria-label="${h2 ? 'Show' : 'Hide'} ${nm}" title="${h2 ? 'Show this slide' : 'Hide this slide'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.600-6.500 10-6.500S22 12 22 12s-3.600 6.500-10 6.500S2 12 2 12z"/><circle cx="12" cy="12" r="2.800"/>${h2 ? '<path d="M4 4l16 16"/>' : ''}</svg></button>${h2 || moving ? '' : `<button class="rot ${s.rot ? 'on' : ''}" data-a="rotslide" data-id="${esc(s.id)}" aria-pressed="${!!s.rot}" aria-label="Rotate ${nm}" title="${s.rot ? 'Take out of the rotation' : 'Add to the rotation'}">⟳</button>`}${moving ? `<div class="mv2">${btn('mvl', '◀', '', s.id)}${btn('mvr', '▶', '', s.id)}</div>` : ''}</div>`; }).join('') + (open ? '</div>' : ''); scrollTo(0, y);
    eye = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { eye.unobserve(e.target); const st = new Stage($('.pf>div', e.target), { mini: true }); clearInterval(st.iv); thumbs.set(e.target.dataset.id, st); drawThumb(e.target.dataset.id); } }, { rootMargin: '250px' });
    $$('.pk', box).forEach(b => eye.observe(b));
  }
  $$('.pk', box).forEach(b => { const on = b.dataset.id === cur || (cur && rotating() && loopOf(S.slides, cur).includes(b.dataset.id)); b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
  for (const id of thumbs.keys()) drawThumb(id);
}
function drawThumb(id) { thumbs.get(id)?.set({ ...S, live: { view: 'slides', slide: id, round: 'pic', open: false }, buzz: {}, now }); }
// Works out what the TV will show after the next step, for the "Coming up next" picture.
function nextPreview() {
  const l = L(), a = slidesOn(), i = a.findIndex(s => s.id === navSlide()), s = a[i], nx = a[i + 1], T = activeTeams(S.teams), base = { round: 'next', open: false }; let v = nx && { ...base, view: 'slides', slide: nx.id }, t = 'Coming up next', act = nx ? ['next'] : [];
  if ((l.view === 'board' || l.view === 'join') && l.prev) { v = { ...l, view: l.prev }; act = ['ezback']; }
  else if (l.view === 'game' && l.game === 'word' && nextWord()) { v = { ...base, view: 'game', game: 'word', word: nextWord().w }; t = 'Next word'; act = ['word']; }
  else if (l.view === 'game' && l.game === 'lyric' && l.lmode === 'buzz') { v = { ...base, view: 'game', game: 'lyric', lmode: 'buzz', open: true }; t = 'Next question'; act = ['ask']; }
  else if (l.view === 'game' && l.game === 'lyric' && T.length) { v = { ...base, view: 'game', game: 'lyric', turn: (nextTable() || T[0]).id }; t = 'Next table'; act = ['upteam', v.turn]; }
  else if (l.view === 'video') { v = { ...base, view: 'slides', slide: curSlide() }; t = 'Back to the slides'; act = ['vidoff']; }
  else if (l.view === 'slides' || l.view === 'board') {
    const go = thenOf(s); if (go && go !== 'winner') { v = l.resume === go ? { ...l, view: 'game' } : { ...base, view: 'game', game: go }; act = ['ezgame', go]; }
    if (go === 'winner') { const R = ranking(scores(S.ledger, S.teams).total, S.teams), top = R.filter(x => x.rank === 1); if (R[0]?.score) act = ['ezwin'], v = { ...base, view: 'winner', winner: { teams: top.map(x => x.id), score: R[0].score, next: [] } }; }
  }
  nextAct = act; $('#nxbox').hidden = !v; $('#nxl').textContent = t;
  if (v) stage2.set({ ...S, live: v, buzz: v.round === l.round ? { [l.round]: S.buzz || {} } : {}, now });
}
function top() {
  const s = sched(), P = Object.values(S.presence || {}), tv = P.filter(p => p.role === 'tv' && p.on).length, d = s.left, today = d < 12 * 36e5;
  const t = new Date(now()).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  paint('#top', `<b class="clk">${t}</b><div class="nn"><span>${s.cur ? 'Now: ' + esc(s.cur.title) : esc(S.meta?.name)}</span><small>${s.next ? `${today ? 'Next' : 'Starts'}: ${esc(s.next.title)} in ${span(s.next.ms - now())}` : s.over ? 'Event finished' : 'Last activity'}</small></div><div class="ho ${today && d < 6e5 && d > -9e5 ? 'hot' : ''}"><small>${clock(cfg().handoff)} Pastor</small><b>${d > 0 ? span(d) : 'Now'}</b></div><div class="lights"><span class="${online ? 'ok' : 'bad'}">${store.kind === 'local' ? 'This computer only' : online ? 'Online' : 'Reconnecting'}</span><span class="${tv ? 'ok' : 'bad'}">${tv ? 'TV on' : 'TV off'}</span></div>`);
  const al = [], h = L().handed > s.hand - 18e5 || (L().view === 'slides' && slidesOn().find(x => x.id === L().slide)?.type === 'worship');
  for (const [u, r] of Object.entries(S.requests || {})) if (team(r.team)) al.push(`<div class="al"><span><b>${esc(team(r.team).name)}</b> wants to use a different phone.</span>${btn('approve', 'Allow', 'go', u)}${btn('deny', 'No', '', u)}</div>`);
  if (today && !h && d < 6e5 && d > -36e5) al.push(`<div class="al big"><span>${d > 3e5 ? `<b>${span(d)}</b> until Pastor Stewart. Start wrapping up.` : d > 0 ? `<b>${span(d)}</b> until Pastor Stewart. Finish this game now.` : `<b>It’s ${clock(cfg().handoff)}.</b> Time to hand over to Pastor Stewart.`}</span>${btn('worship', 'Go to worship', 'go')}</div>`);
  else if (today && s.next && s.next.ms - now() < 12e4) al.push(`<div class="al"><span><b>${esc(s.next.title)}</b> starts in ${span(s.next.ms - now())}.</span>${s.next.slide && S.slides?.[s.next.slide] ? btn('slide', 'Show its slide', '', s.next.slide) : ''}</div>`);
  if (store.kind === 'local') al.push(`<div class="al"><span>${hasFirebase() ? '<b>No-internet mode.</b> Phones are off; tap “Buzz for a team”.' : '<b>Practice mode.</b> Works in this browser only until the online database is connected.'}</span>${hasFirebase() ? btn('onlineagain', 'Go back online', 'go') : ''}</div>`);
  paint('#alert', al.join(''));
  if (cfg().autoWorship && today && d <= 0 && d > -6e5 && !h && !top.did) { top.did = true; worship(); }
}
function stripBar() {
  const v = L().view, b = (a, l, on) => btn(a, l, on ? 'on' : '');
  paint('#strip', b('prev', '<i>◀</i>Back') + b('slides', 'Slides', v === 'slides') + b('game', 'Game', v === 'game') + b('board', 'Scores', v === 'board') + btn('next', '<i>▶</i>Next slide', 'nx'));
  const rq = Object.keys(S.requests || {}).length;
  paint('#tabs', [['easy', 'Main view'], ['show', 'TV'], ['game', 'Game'], ['teams', 'Teams' + (rq ? ` (${rq})` : '')], ['setup', 'Setup']].map(([k, n]) => btn('tab', n, k === tab ? 'on' : '', k)).join(''));
}
const timerBox = () => { const t = L().timer; if (!t) return ''; return `<div class="tm" data-tm><span>${esc(t.label || 'Timer')}</span><b></b>${btn('pause', t.run ? 'Pause' : 'Resume')}${btn('stop', 'Clear')}</div>`; };
function showPanel() {
  const a = slidesOn(), cur = navSlide(), i = a.findIndex(s => s.id === cur), nx = a[i + 1]; let sec = null;
  paint('#showb', `<p class="nexts">${nx ? `Next slide: <b>${esc(nx.title)}</b>` : 'This is the last slide.'}</p><div class="row">${btn('qr', 'Show QR code', L().view === 'join' ? 'on' : '')}${btn('video', '♪ Music videos', L().view === 'video' ? 'on' : '')}${btn('winner', 'Winner…')}${btn('worship', 'Worship')}${btn('auto', L().auto ? 'Auto slides: ON' : 'Auto slides: off', L().auto ? 'on' : '')}</div><h3>Countdown on the TV</h3>${L().timer?.kind === 'activity' ? timerBox() : `<div class="row">${[5, 10, 15, 20].map(m => `<button data-a="act" data-id="${m}">${m} min</button>`).join('')}${btn('actnext', 'Until next activity')}</div>`}<h3>Jump to a slide</h3><div class="jump" data-keep>${a.map(s => { const h = s.sec !== sec ? `<h4>${esc(sec = s.sec)}</h4>` : ''; return h + `<button data-a="slide" data-id="${s.id}" class="${s.id === cur ? 'on' : ''}">${esc(s.title || TYPES[s.type])}<small>${TYPES[s.type] || ''}</small></button>`; }).join('')}</div>`);
}
function buzzBox() {
  const O = order(), l = L(), wait = canceled(O), done = Object.values(l.res || {}).includes('yes'), first = wait[0], turn = l.turn && O.some(b => b.id === l.turn) && !l.res?.[l.turn] ? l.turn : null, tieUp = first && !turn && !l.tieOk && !done && first.tie, tied = tieUp ? wait.filter((b, i) => b.tie && (i === 0 || wait.slice(1, i + 1).every(x => x.tie))) : [];
  const g = l.game, w = g === 'word' ? nextWord() : null; let main;
  if (done) main = g === 'word' ? btn('word', w ? `Next word: ${esc(w.w)}` : 'No words left', 'go huge') : btn('again', 'New question', 'go huge');
  else if (tieUp) main = `<div class="tiebox"><p><b>Too close to call.</b> ${tied.length > 3 ? tied.length + ' teams' : tied.map(b => esc(team(b.id).name)).join(' and ')} buzzed within ${cfg().tieMs} ms. Phones and Wi-Fi are not exact enough to say who was first. You decide:</p><div class="chips">${tied.map(b => chip({ id: b.id, ...team(b.id) }, 'tiefirst', ' first')).join('')}</div><div class="row">${btn('tieok', 'Keep this order')}${btn('again', 'Buzz again')}</div></div>`;
  else if (turn) main = `<p class="who">${esc(team(turn).name)} is up</p><div class="yn">${btn('yes', `Correct ${pts(g === 'practice' ? 1 : g === 'word' ? cfg().word : cfg().right)}`, 'good', turn)}${btn('no', `Not valid${wait.length > 1 ? `<small>go to ${esc(team(wait.find(b => b.id !== turn).id).name)}</small>` : ''}`, 'badb', turn)}</div>`;
  else if (first) main = btn('answer', `Start ${cfg().ansSecs} seconds: ${esc(team(first.id).name)}`, 'go huge', first.id);
  else if (l.open) main = `<p class="wt">Buzzers are open. Waiting for a buzz…</p>`;
  else if (g === 'word' && (!l.word || l.opened || O.length)) main = btn('word', w ? `Next word: ${esc(w.w)}` : 'No words left', 'go huge') + (l.opened || O.length ? btn('open', 'Reopen buzzers', 'wide') : '');
  else if (O.length) main = btn('again', 'New question', 'go huge');
  else main = btn('open', 'Open buzzers', 'go huge');
  return `${main}${l.timer && l.timer.kind !== 'activity' ? timerBox() : ''}<div class="row">${l.open ? btn('close', 'Close buzzers') : /data-a="open"/.test(main) ? '' : btn('open', 'Reopen buzzers')}${btn('again', 'Reset buzzers')}${btn('manual', 'Buzz for a team')}</div>
  <h3>Buzz order ${l.open ? '<em class="live">open</em>' : ''}</h3><div class="ol">${O.map((b, i) => { const t = team(b.id), r = l.res?.[b.id]; return `<div class="ob ${r || ''} ${turn === b.id ? 'cur' : ''}"><b>${i + 1}</b><span class="nm" style="${teamStyle(t)}">${esc(t.name)}</span><small>${r === 'yes' ? 'Correct' : r === 'no' ? 'Not valid' : turn === b.id ? 'Up now' : b.tie && !l.tieOk ? 'Too close' : b.d === 'host' ? 'By host' : i ? `+${(b.gap / 1000).toFixed(2)}s` : 'First'}</small>${!r && turn !== b.id ? btn('answer', 'Start', 'sm', b.id) : ''}<span class="mv">${btn('up', '▲', 'sm', b.id)}${btn('down', '▼', 'sm', b.id)}${btn('unbuzz', '✕', 'sm', b.id)}</span></div>`; }).join('') || '<p class="hint">Nobody has buzzed yet.</p>'}</div>`;
}
function gamePanel() {
  const l = L(), g = l.game || 'practice', c = cfg(), T = activeTeams(S.teams); let h = `<div class="seg">${Object.entries(GAMES).map(([k, n]) => btn('pick', n, k === g ? 'on' : '', k)).join('')}</div>`;
  if (g === 'practice') h += `<p class="hint">Try every buzzer. Practice points do not count.</p>${buzzBox()}`;
  if (g === 'word') { const W = words(), left = W.filter(w => !w.used).length; h += `<div class="curw"><small>On the TV</small><b>${l.word ? esc(l.word) : '—'}</b>${nextWord() ? btn('skip', `Skip “${esc(nextWord().w)}”`, 'sm') : ''}</div>${buzzBox()}<h3>Word bank <small>${left} left</small></h3><div class="wb">${W.map(w => btn('wordmenu', esc(w.w), w.used ? 'used' : '', w.id)).join('')}</div><details><summary>Rules to remember</summary><ul><li>Must be a real gospel or worship song</li><li>They must sing it, not just say it</li><li>No made-up songs</li><li>The word must be in the song</li><li>No repeating a song for the same word</li></ul></details>`; }
  if (g === 'lyric') {
    const m = l.lmode || 'turn', up = l.turn && team(l.turn) ? { id: l.turn, ...team(l.turn) } : null;
    h += `<div class="seg two">${btn('lmode', 'One table at a time', m === 'turn' ? 'on' : '', 'turn')}${btn('lmode', 'Everyone buzzes', m === 'buzz' ? 'on' : '', 'buzz')}</div>`;
    if (m === 'buzz') h += buzzBox();
    else {
      const i = up ? T.findIndex(t => t.id === up.id) : -1, nx = nextTable() || T[0], tally = Object.values(S.ledger || {}).filter(e => !e.undone && e.r && e.r === l.round).reduce((a, e) => a + e.pts, 0);
      h += up ? `<div class="upn" style="${teamStyle(up)}"><b>${esc(up.name)} is up</b><span>This turn: ${pts(tally) || 0}</span></div>${l.timer && l.timer.kind !== 'activity' ? timerBox() : `<div class="yn">${btn('turn60', `Start ${c.turnSecs} seconds`, 'go')}${btn('chal30', `Challenge ${c.chalSecs} seconds`)}</div>`}<div class="yn three">${btn('right', `Correct<small>${pts(c.right)}</small>`, 'good', up.id)}${btn('wrong', `Wrong<small>${pts(minus('wrong')) || 'no change'}</small>`, 'badb', up.id)}${btn('pass', `Pass<small>${pts(minus('pass')) || 'no change'}</small>`, 'badb', up.id)}</div><div class="row">${btn('challenge', `Won the challenge ${pts(c.challenge)}`, 'wide', up.id)}</div>` : '<p class="hint">Pick the table that is playing.</p>';
      if (nx) h += btn('upteam', `Next table: ${esc(nx.name)}`, up ? 'wide' : 'go huge', nx.id); h += `<h3>Choose any table</h3><div class="chips">${T.map(t => chip(t, 'upteam', ' ' + '✓'.repeat(Math.min(3, turnsOf(t.id))))).join('')}</div>`;
    }
  }
  const la = lastAction(); h += `<div class="undo">${btn('undo', la ? la.batch ? 'Undo score reset' : `Undo ${undoName(la)}` : 'Nothing to undo', la ? '' : 'dim')}${btn('board', 'Show scores')}</div>`;
  paint('#game', h);
}
function teamPanel() {
  const R = ranking(scores(S.ledger, S.teams).total, S.teams), hid = list(S.teams).filter(t => t.on === false), T = activeTeams(S.teams), sc = Object.fromEntries(R.map(t => [t.id, t])), on = T.filter(t => S.presence?.[S.claims?.[t.id]?.uid]?.on).length, off = T.filter(t => t.buzz === false).length;
  paint('#teams', `<h3>Teams and scores <small>${on} of ${T.length} phones connected</small></h3><p class="pnote">In the games, tapping <b>Right</b> or <b>Yes</b> already adds the point. Use these buttons for extra points or to fix a score.</p>${off ? btn('allon', `Turn all buzzers on (${off} off)`, 'wide') : ''}<div class="tl2">${T.map(t => { const c = S.claims?.[t.id], p = c && S.presence?.[c.uid]?.on, st = t.buzz === false ? ['off', 'Buzzer off'] : !c ? ['none', 'No phone yet'] : p ? ['on', 'Connected'] : ['lost', 'Phone lost']; return `<div class="tr" style="${teamStyle(t)}"><button class="who2" data-a="more" data-id="${esc(t.id)}"><i></i><span>${esc(t.name)}<small class="${st[0]}">${st[1]}</small></span></button><div class="stp"><button data-a="minus" data-id="${esc(t.id)}" aria-label="Take 1 point from ${esc(t.name)}">−1</button><b>${num(sc[t.id].score)}</b><button class="pl1" data-a="plus" data-id="${esc(t.id)}" aria-label="Give ${esc(t.name)} 1 point">+1</button></div></div>`; }).join('')}</div><div class="row">${btn('addteam', '+ Add a team', 'go')}${btn('undo', 'Undo last')}${btn('history', 'Score history')}${btn('winner', 'Announce winner…')}${btn('resetdlg', 'Reset scores…')}</div>${hid.length ? `<h3>Removed teams</h3><div class="chips">${hid.map(t => chip(t, 'more')).join('')}</div>` : ''}<p class="hint">Tap a team’s name to give a different number of points, rename it, change its color or replace its phone.</p>`);
}
function setupPanel() {
  const q = p => baseURL() + p; let sec = null;
  paint('#setup', `<div class="setg"><div><h3>Event</h3><div class="row">${btn('meta', 'Event details')}${btn('settings', 'Scoring, timers, effects')}${btn('ytset', 'Music videos link')}${btn('events', 'Other events')}${btn('backup', 'Download backup')}</div>
  <h3>Pages and printing</h3><div class="links"><a href="tv.html" target="_blank">TV display<small>${esc(q('tv.html'))}</small></a><a href="./" target="_blank">Phone buzzer<small>${esc(q(''))}</small></a><a href="print.html" target="_blank">Print: QR sign, table cards, score sheet, host guide</a>${store.kind === 'online' ? '<a href="check.html" target="_blank">System check<small>Tests 15 pretend phones before the event</small></a>' : ''}</div>
  <h3>If the internet goes out</h3><div class="row">${store.kind === 'local' ? (hasFirebase() ? btn('onlineagain', 'Go back online', 'go') : '<p class="hint">You are already running on this computer only.</p>') : btn('offline', 'Run without internet…')}</div>
  <h3>Schedule</h3><div class="edl">${list(S.timeline).map(t => `<button data-a="edittime" data-id="${t.id}"><b>${clock(t.at)}</b><span>${esc(t.title)}<small>${esc(t.note)}</small></span></button>`).join('')}</div><div class="row">${btn('addtime', '+ Add activity')}</div>
  <h3>Word bank</h3><div class="wb">${words().map(w => btn('wordmenu', esc(w.w), w.used ? 'used' : '', w.id)).join('')}</div><div class="row">${btn('addwords', '+ Add words')}${btn('resetwords', 'Mark all as not used')}${btn('shufflewords', 'Shuffle the order')}</div>
  ${store.kind === 'online' ? `<h3>Host access</h3><div class="row">${btn('passcode', 'Change passcode')}${btn('signout', 'Sign out')}</div>` : ''}</div>
  <div><h3>Slides</h3><div class="row">${btn('upload', 'Upload Canva slides', 'go')}${btn('addslide', '+ Add a slide')}</div><div class="edl">${list(S.slides).map(s => (s.sec !== sec ? `<h4>${esc(sec = s.sec)}</h4>` : '') + `<div class="es ${s.on === false ? 'hid' : ''}"><button data-a="editslide" data-id="${s.id}"><span>${esc(s.title || 'Untitled')}<small>${TYPES[s.type] || ''}${s.on === false ? ' · hidden' : ''}</small></span></button>${btn('slideup', '▲', 'sm', s.id)}${btn('slidedown', '▼', 'sm', s.id)}${btn('hideslide', s.on === false ? 'Show' : 'Hide', 'sm', s.id)}</div>`).join('')}</div></div></div>`);
}
setInterval(() => { if (!built || !S.ready) return; const t = L().timer, left = timerLeft(t, now()); $$('[data-tm] b').forEach(b => { b.textContent = left <= 0 ? 'Time!' : mmss(left); b.parentElement.classList.toggle('low', left <= 5000); }); }, 100);
setInterval(() => { if (built && S.ready) { top(); easyPanel(); showPanel(); } }, 1000);
setInterval(() => { if (S.ready && store.kind === 'online') saveSnap(eid, snap()); }, 5000);
// Sends no-internet changes back. Anything that was ALSO changed online in the meantime is left as it is online,
// and the host is told, so neither copy is ever overwritten silently.
async function sendBack(id) {
  const mine = JSON.parse(LS.get('pp.local'))?.events?.[id]; let base = null; try { const b = JSON.parse(LS.get('pp.base')); if (b.id === id) base = b.ev; } catch {}
  if (!mine) return 0; const o = {}, P = `events/${id}/`, J = v => JSON.stringify(v ?? null), clash = [], KS = base ? ['ledger', 'teams', 'words', 'turns', 'settings', 'timeline', 'slides'] : ['ledger'];
  const got = await Promise.all([...KS, 'live'].map(k => store.get(P + k))), on = Object.fromEntries(KS.map((k, i) => [k, got[i] || {}])), live = got[KS.length], sig = e => e ? J([e.team, e.pts, !!e.undone, e.game]) : 'null';
  for (const k in mine.ledger || {}) { const m = mine.ledger[k], w = on.ledger[k], b = base?.ledger?.[k]; if (sig(m) === sig(b) || sig(m) === sig(w)) continue; if (sig(w) === sig(b)) o[`${P}ledger/${k}`] = m; else clash.push({ m, w }); }
  for (const k of KS.slice(1)) for (const [p, v] of Object.entries(changes(base[k] || {}, mine[k] || {}))) { const w = dig(on[k], p); if (J(w) === J(v)) continue; if (Object.keys(changes(dig(base[k], p), w)).length) { if (k !== 'words' && k !== 'turns') clash.push({ k }); } else o[`${P}${k}/${p}`] = v; }
  if (base && mine.live && !Object.keys(changes(base.live || {}, live || {})).length) { o[P + 'live'] = mine.live; const r = mine.live.round; if (r && mine.buzz?.[r]) o[`${P}buzz/${r}`] = mine.buzz[r]; }   // nobody ran the show online while we were away
  if (clash.length) {
    const T = { ...mine.teams, ...on.teams }, say1 = e => !e ? 'not there' : e.undone ? 'undone' : e.pts ? pts(e.pts) : 'no points', L = clash.filter(c => !c.k).map(({ m, w }) => `<b>${esc(T[(w || m).team]?.name || 'A team')}</b>: this MacBook had ${say1(m)}, the other device had ${say1(w)}`);
    if (clash.some(c => c.k)) L.push('Team names, settings or slides were also changed on both.');
    LS.set('pp.clash', JSON.stringify(L));
  }
  if (Object.keys(o).length) await store.upd(o);
  return Object.keys(o).filter(k => k.startsWith(P + 'ledger/')).length;
}
function clashDlg() { let L; try { L = JSON.parse(LS.get('pp.clash')); } catch {} if (L?.length) modal('Please check these scores', `<p>The same thing was changed in two places while the internet was out. <b>We kept the other device’s version.</b> Everything else was combined.</p><ul>${L.map(x => `<li>${x}</li>`).join('')}</ul><p>Compare with your paper score sheet. To fix a score, tap the team’s name, then <b>Correct the score</b>.</p>${btn('clashok', 'OK, I checked', 'go wide')}`); }
A.clashok = () => { LS.del('pp.clash'); dlg.close(); };

/* ---------- events ---------- */
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const f = A[b.dataset.a]; if (b.closest('#easy,#game')) { if (Date.now() - lastMain < 400) return; lastMain = Date.now(); }   // a double tap must not hit the button that just appeared
  if (f) { try { navigator.vibrate?.(12); } catch {} f({ id: b.dataset.id }); } });
document.addEventListener('submit', async e => { e.preventDefault(); const f = e.target, h = F[f.dataset.f]; if (f.dataset.f === 'login') return login(f); if (!h) return; const b = f.querySelector('button.go') || f.querySelector('button'); if (b) b.disabled = true; let ok; try { ok = await h(f, new FormData(f), f.dataset.id); } catch (x) { say('That did not save. Check the connection and try again.'); } if (b) b.disabled = false; if (ok) dlg.close(); });
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
document.addEventListener('keydown', e => { if (!built || dlg.open || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const f = e.key === 'ArrowRight' || e.key === 'PageDown', b = e.key === 'ArrowLeft' || e.key === 'PageUp'; if (!f && !b) return; e.preventDefault(); if (!simple) step(f ? 1 : -1); else if (b) A.ezprev(); else if (L().view !== 'game') A.forward(); });

/* ---------- start ---------- */
function open(id) {
  if (id === eid) return; eid = id; stops.forEach(f => f()); buzzStop?.(); stops = []; for (const k of Object.keys(S)) delete S[k]; shell(); let round; const need = new Set(KEYS);
  let raf; const soon = () => { cancelAnimationFrame(raf); clearTimeout(soon.t); raf = requestAnimationFrame(renderAll); soon.t = setTimeout(renderAll, 60); };
  for (const k of KEYS) stops.push(store.sub(E(k), v => { S[k] = v; need.delete(k); if (k === 'live' && v?.round !== round) { round = v?.round; buzzStop?.(); S.buzz = {}; if (round) buzzStop = store.sub(E('buzz/' + round), b => { S.buzz = b || {}; soon(); }); } if (!need.size) S.ready = true; if (k === 'media' && v && store.kind === 'online') keepMedia(id, v); if (k === 'slides' && store.kind === 'local') loadMedia(id, v).then(m => { S.media = { ...m, ...S.media }; soon(); }); soon(); }, () => { if (k === 'turns') { need.delete(k); if (!need.size) S.ready = true; return soon(); } built = false; loginScreen('Your sign-in ended. Please enter the passcode.'); }));
}
async function begin() {
  const push = LS.get('pp.push');
  if (push && store.kind === 'online') { try { const n = await sendBack(push); LS.del('pp.push'); LS.del('pp.base'); setTimeout(() => say(n ? `Back online. ${n} score ${n === 1 ? 'change' : 'changes'} sent.` : 'Back online.'), 900); } catch { say('Your no-internet scores are still saved here, but could not be sent yet. Refresh to try again.'); } }
  let cur = await store.get('current');
  if (!cur || !(await store.get(`events/${cur}/meta`))) { cur = EVENT_ID; const d = defaultEvent(); await store.upd({ [`events/${cur}`]: d, [`index/${cur}`]: { name: d.meta.name, date: d.meta.date } }); await store.upd({ current: cur }); }
  await fixWording(await store.get('current'));
  stayAwake(); store.sub('current', v => v && open(v)); clashDlg();
}
async function fixWording(id) { try { const [slides, timeline, settings] = await Promise.all(['slides', 'timeline', 'settings'].map(k => store.get(`events/${id}/${k}`))), u = upgrades({ slides, timeline, settings }); if (Object.keys(u).length) await store.upd(Object.fromEntries(Object.entries(u).map(([k, v]) => [`events/${id}/${k}`, v]))); } catch {} }
async function loginScreen(note = '') {
  const done = await store.get('setup/done').catch(() => null);
  app.innerHTML = `<div class="login"><h1>Paint &amp; Praise</h1><p>${note || (done ? 'Enter the host passcode.' : 'First time here! Create a host passcode for you and the media team.')}</p><form data-f="login"><label>${done ? 'Passcode' : 'New passcode (8 or more characters)'}<input name="p" type="password" minlength="8" maxlength="64" required autocomplete="${done ? 'current-password' : 'new-password'}"></label>${done ? '' : '<label>Type it again<input name="p2" type="password" required autocomplete="new-password"></label>'}<label class="chk"><input type="checkbox" onchange="this.form.querySelectorAll('[name^=p]').forEach(i=>i.type=this.checked?'text':'password')">Show passcode</label><button class="go">${done ? 'Open dashboard' : 'Create passcode'}</button></form></div>`;
  $('form', app).dataset.first = done ? '' : '1';
}
async function signIn(p) {
  const k = `tries/${store.uid}`, t = await store.get(k).catch(() => null), fresh = !t || now() - t.at >= 6e5;
  if (t && !fresh && t.n >= 5) { const e = new Error('locked'); e.mins = Math.ceil((6e5 - (now() - t.at)) / 6e4); throw e; }
  if (t && !fresh && now() - t.at < 2600) await new Promise(r => setTimeout(r, 2600));
  await store.upd({ [k]: { g: p, at: store.ts, n: fresh ? 1 : t.n + 1 } }).catch(() => {});
  await store.upd({ [`hosts/${store.uid}`]: p }); store.upd({ [k]: null }).catch(() => {});
}
async function login(f) {
  const p = f.p.value, b = $('button', f); if (f.dataset.first && p !== f.p2.value) return say('Those do not match.'); b.disabled = true;
  try { if (f.dataset.first) { await store.upd({ 'owner/passcode': p }); await signIn(p); await store.upd({ 'setup/done': true }); } else await signIn(p); eid = null; await begin(); }
  catch (x) { await new Promise(r => setTimeout(r, 1200)); say(x.mins ? `Too many wrong tries. Wait ${x.mins} minutes, or use a device that is already signed in.` : f.dataset.first ? 'A passcode already exists. Refresh and enter it.' : 'That passcode is not right.'); b.disabled = false; }
}
(async () => {
  const slow = setTimeout(() => { if (LS.get('pp.push') && LS.get('pp.local')) { app.innerHTML = '<div class="login"><h1>Paint &amp; Praise</h1><p>The internet isn’t back yet. Your scores are safe on this computer.</p><button class="go" id="off">Keep going without internet</button></div>'; $('#off').onclick = () => { LS.del('pp.push'); LS.set('pp.mode', 'local'); location.reload(); }; return; } let s = null; try { s = JSON.parse(LS.get('pp.snap')); } catch {} app.innerHTML = `<div class="login"><h1>Paint &amp; Praise</h1><p>Still trying to connect…</p><button class="go" id="off">Run without internet</button><p class="hint">${s ? `Picks up from ${new Date(s.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} on this computer, scores included.` : 'Starts fresh on this computer.'}</p></div>`; $('#off').onclick = () => { const d = defaultEvent(); runLocal(s?.eid || EVENT_ID, s ? { ...d, ...s.ev } : d); }; }, 9000);
  try {
    store = await openStore(); window.pp = { store, S, A };
    let t; store.conn(c => { clearTimeout(t); if (c) { online = true; built && top(); } else t = setTimeout(() => { online = false; built && S.ready && top(); }, 2000); });
    if (store.kind === 'local') { clearTimeout(slow); return begin(); }
    const ok = await store.get('index').then(() => true, () => false); clearTimeout(slow);
    if (ok) await begin(); else await loginScreen();
  } catch (e) { clearTimeout(slow); app.innerHTML = `<div class="login"><h1>Paint &amp; Praise</h1><p>The online database is not answering. ${/operation-not-allowed|configuration-not-found|admin-restricted/.test(e.code) ? 'Anonymous sign-in is not turned on in Firebase yet.' : 'Check the setup in config.js.'}</p></div>`; }
})();
