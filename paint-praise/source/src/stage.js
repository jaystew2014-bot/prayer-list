// Draws everything the audience sees. Used full size on the TV and as the small preview on the host dashboard.
import qrcode from 'qrcode-generator';
import { esc, $, $$, teamStyle, activeTeams, list, buzzOrder, scores, ranking, timerLeft, mmss, slideAt, clock, num, pts, GAMES, SETTINGS, META, tone, baseURL } from './core.js';

export function qrSVG(text) {
  const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(); let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return `<svg viewBox="-3 -3 ${n + 6} ${n + 6}" shape-rendering="crispEdges" role="img" aria-label="QR code"><path fill="#fff" d="M-3-3h${n + 6}v${n + 6}h-${n + 6}z"/><path fill="#2A1838" d="${d}"/></svg>`;
}
const brush = (cls, inner, i = 1, style = '') => `<div class="brush ${cls}" style="${style}"><i class="pt m${(i % 4) + 1}"></i><div class="in">${inner}</div></div>`;
const tokens = (s, S) => { const g = S.settings; return esc(s).replace(/\{(\w+)\}/g, (m, k) => ({ ans: g.ansSecs, turn: g.turnSecs, chal: g.chalSecs, chalpts: g.challenge }[k] ?? m)); };
const tvNum = n => num(n).replace('−', '-');   // the display font’s hyphen is bolder than its minus sign
const lines = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
const dayText = d => { try { const [y, m, n] = d.split('-').map(Number); return new Date(y, m - 1, n).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }); } catch { return ''; } };

function slideHTML(s, S) {
  const t = tokens(s.title, S), b = tokens(s.body, S), items = lines(s.body).filter(l => S.settings.neg || !/cost points/i.test(l)).map(l => tokens(l, S));
  const eb = s.eyebrow ? `<p class="eyebrow">${esc(s.eyebrow)}</p>` : '';
  switch (s.type) {
    case 'brand': {
      const w = (s.title || 'Paint & Praise').split('&').map(x => x.trim());
      const mark = w.length === 2 ? `<span class="w1">${esc(w[0])}</span><span class="amp"><i class="sp"></i><b>&amp;</b></span><span class="w2">${esc(w[1])}</span>` : `<span class="w2">${t}</span>`;
      return `<div class="c brand"><p class="org">${esc(S.meta.org)}</p><h1 class="mark fit" data-max="250">${mark}</h1>${brush('tag', esc(S.meta.tagline), 2, '--team:var(--plum);--ink:var(--ivory)')}<p class="when">${esc(dayText(S.meta.date))} &nbsp;•&nbsp; ${esc(S.meta.time)}</p></div>`;
    }
    case 'join': if (s.only) return `<div class="solo"><h1 class="fit" data-max="120" data-h="140">${t}</h1><div class="qr">${qrSVG(joinURL())}</div></div>`; return `<div class="join"><div class="jl"><h1 class="fit" data-max="124" data-h="135">${t}</h1><ol><li><span>Open your phone <b>camera</b></span></li><li><span>Point it at this <b>square</b></span></li><li><span>Tap the <b>link</b> that pops up</span></li><li><span>Tap your cone’s <b>color</b></span></li></ol><p class="url">${esc(joinURL().replace(/^https?:\/\//, ''))}</p></div><div class="qr">${qrSVG(joinURL())}</div><div class="joined"></div></div>`;
    case 'steps': if (items.length > 3) return `<div class="l"><h1 class="fit" data-max="150">${t}</h1><ol class="down">${items.map(x => `<li><span>${x}</span></li>`).join('')}</ol></div>`; return `<div class="l"><h1 class="fit" data-max="150">${t}</h1><div class="steps">${items.map((x, i) => `<div class="step"><span class="n s${i % 3}"><i></i><b>${i + 1}</b></span><p>${x}</p></div>`).join('')}</div></div>`;
    case 'timeline': return `<div class="l tl"><h1 class="fit" data-max="130">${t}</h1><div class="rows">${list(S.timeline).filter(x => !x.hide).map((x, i) => `<div class="row"><b>${clock(x.at)}</b><i class="d${i % 4}"></i><span>${esc(x.title)}</span></div>`).join('')}</div></div>`;
    case 'list': return `<div class="l"><h1 class="fit" data-max="140">${t}</h1><ul class="items ${items.length > 4 ? 'many' : ''}">${items.map((x, i) => `<li><i class="d${i % 4}"></i><span>${x}</span></li>`).join('')}</ul></div>`;
    case 'verse': return `<div class="c verse"><h1 class="fit" data-max="150">${t}</h1><p class="ref">${b}</p></div>`;
    case 'title': return `<div class="c gt">${eb}${brush('big', `<h1 class="fit" data-max="210">${t}</h1>`, 0, '--team:var(--rose);--ink:var(--ivory)')}<p class="sub">${b}</p></div>`;
    case 'worship': return `<div class="c wor"><h1 class="fit" data-max="180">${t}</h1><p class="sub">${b}</p></div>`;
    case 'image': { const m = S.media?.[s.media]; return m ? `<img class="full ${s.fill ? 'cover' : ''}" src="${esc(m.src || m)}" alt="${t}">` : `<div class="c"><h1 class="fit" data-max="120">${t || 'Picture is loading'}</h1></div>`; }
    case 'video': return `<div class="vid"><h1>Music videos</h1><p>Paint, praise and sing along!</p></div><b class="vname">${esc(S.meta.name)}</b>`;
    case 'board': return `<div class="board"><h1>${t || 'Scoreboard'}</h1><div class="tiles"></div></div>`;
    default: return `<div class="c">${eb}<h1 class="fit" data-max="190">${t}</h1><p class="sub">${b}</p></div>`;
  }
}
export const joinURL = () => window.PP_CONFIG?.joinURL || baseURL();

export class Stage {
  constructor(root, { mini = false } = {}) {
    this.root = root; this.mini = mini; this.key = null; this.seen = null; this.lastBuzz = ''; this.S = null;
    root.className = 'stage' + (mini ? ' mini' : '');
    root.innerHTML = `<div class="bg"></div><div class="scene"></div><div class="pill" hidden></div><div class="toast"></div><div class="wipe">${[0, 1, 2, 3, 4].map(i => `<i style="--i:${i}"></i>`).join('')}</div>`;
    this.bg = $('.bg', root); this.scene = $('.scene', root); this.pill = $('.pill', root); this.toastEl = $('.toast', root); this.wipe = $('.wipe', root);
    const f = () => { const p = root.parentElement; const k = Math.min(p.clientWidth / 1920, p.clientHeight / 1080); root.style.transform = `translate(-50%,-50%) scale(${k})`; };
    new ResizeObserver(f).observe(root.parentElement); f();
    this.iv = setInterval(() => this.tick(), mini ? 250 : 100);
    document.fonts?.ready.then(() => this.fit());
  }
  set(S) { this.S = { ...S, settings: { ...SETTINGS, ...S.settings }, meta: { ...META, ...S.meta }, live: S.live || {}, teams: S.teams || {} }; this.render(); }
  fx() { return this.mini ? 'off' : (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'calm' : this.S.settings.fx); }
  sceneKey() {
    const S = this.S, L = S.live;
    if (L.view === 'board') return ['board', 'board'];
    if (L.view === 'game') return ['game', 'game:' + (L.game || '')];
    if (L.view === 'winner') return ['winner', 'winner:' + JSON.stringify(L.winner || {})];
    if (L.view === 'video') return ['slide', 'video', { type: 'video', bg: 'hero' }];
    if (L.view === 'join') return ['slide', 'join', { type: 'join', title: 'Join your team', bg: 'a' }];
    const id = slideAt(L, S.slides, S.settings, S.now()), s = S.slides?.[id]; this.slideId = id;
    if (!s) return ['slide', 'none', { type: 'brand', title: S.meta.name, bg: 'hero' }];
    return ['slide', 'slide:' + id + JSON.stringify([s, S.meta, s.type === 'timeline' && S.timeline, s.type === 'image' && !!S.media?.[s.media], S.settings.neg, S.settings.ansSecs, S.settings.turnSecs, S.settings.chalSecs, S.settings.challenge]), s];
  }
  render() {
    if (!this.S) return;
    this.root.dataset.fx = this.fx();
    const [kind, key, s] = this.sceneKey();
    if (key !== this.key) {
      const first = this.key === null; this.key = key; this.kind = kind; this.slide = s;
      const swap = () => { this.mount(kind, s); this.update(); };
      if (first || this.fx() !== 'full') { swap(); } else {
        clearTimeout(this.sw); this.wipe.classList.remove('go'); void this.wipe.offsetWidth; this.wipe.classList.add('go');
        this.pending = true; this.sw = setTimeout(() => { this.pending = false; swap(); }, 330);
        clearTimeout(this.sw2); this.sw2 = setTimeout(() => this.wipe.classList.remove('go'), 900);
      }
    } else if (!this.pending) this.update();
    this.sounds(); this.toasts(); this.tick();
  }
  mount(kind, s) {
    const bg = kind === 'slide' ? (s.type === 'worship' ? 'worship' : s.type === 'image' ? 'none' : s.bg || 'a') : kind === 'winner' ? 'hero' : kind === 'game' ? 'a' : 'b';
    this.root.classList.toggle('video', s?.type === 'video'); this.root.dataset.bg = bg; this.bg.className = 'bg bg-' + bg;
    if (kind === 'board' || kind === 'winner') this.toastEl.classList.remove('go');
    if (kind === 'slide') this.scene.innerHTML = slideHTML(s, this.S);
    if (kind === 'board') this.scene.innerHTML = '<div class="board"><h1>Scoreboard</h1><div class="tiles"></div></div>';
    if (kind === 'game') { this.scene.innerHTML = '<div class="game"><div class="gl"><p class="gname"></p><div class="main"></div><div class="stat"></div><div class="ring" hidden><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52"/><circle class="p" cx="60" cy="60" r="52" pathLength="100"/></svg><b></b></div></div><div class="gr"><h2>Buzz order</h2><div class="order"></div></div></div>'; this.mainKey = null; }
    if (kind === 'winner') this.mountWinner();
    this.scene.classList.remove('in'); void this.scene.offsetWidth; this.scene.classList.add('in'); this.fit();
  }
  fit(el = this.scene) {
    $$('.fit', el).forEach(h => { let z = +h.dataset.max || 160; const box = h.closest('.in,.jl,.c,.l,.main') || h.parentElement; h.style.fontSize = z + 'px';
      const maxW = +h.dataset.w || (box.classList.contains('in') ? 1500 : box.clientWidth), maxH = +h.dataset.h || (h.closest('.l') ? 170 : h.closest('.jl') ? 330 : 520);
      while (z > 44 && (h.scrollWidth > maxW + 2 || h.offsetHeight > maxH)) { z -= 6; h.style.fontSize = z + 'px'; } });
  }
  update() {
    if (this.kind === 'board' || (this.kind === 'slide' && this.slide?.type === 'board')) this.board();
    if (this.kind === 'game') this.game();
    if (this.kind === 'slide' && this.slide?.type === 'join') {
      const el = $('.joined', this.scene), T = activeTeams(this.S.teams), h = T.map((t, i) => `<span class="chip ${this.S.claims?.[t.id] ? 'yes' : ''}" style="${teamStyle(t)}">${esc(t.name)}${this.S.claims?.[t.id] ? ' ✓' : ''}</span>`).join('');
      if (el && el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; el.classList.toggle('tight', T.length > 9); }
    }
  }
  board() {
    const el = $('.tiles', this.scene); if (!el) return;
    const S = this.S, R = ranking(scores(S.ledger, S.teams).total, S.teams), any = R.some(t => t.score), n = R.length;
    const cols = n <= 8 ? 2 : n <= 15 ? 3 : n <= 24 ? 4 : 5, rows = Math.ceil(n / cols), h = Math.min(190, Math.floor(810 / Math.max(rows, 1)));
    el.style.cssText = `--cols:${cols};--h:${h}px`; el.dataset.size = cols > 3 ? 'x' : h < 125 ? 's' : cols > 2 ? 'm' : 'l';
    if (!n) { el.innerHTML = '<p class="sub">Teams will appear here</p>'; return; }
    const key = R.map(t => t.id).sort().join() + R.map(t => t.name + t.color).sort().join(), W = 1700 / cols;
    const place = i => `translate(${(i % cols) * W}px,${Math.floor(i / cols) * h}px)`;
    if (el.dataset.key !== key) {
      el.dataset.key = key; this.shown = {};
      el.innerHTML = R.map((t, i) => `<div class="tile" data-id="${t.id}" style="${teamStyle(t)};width:${W}px;height:${h}px;transform:${place(i)};--d:${i * 45}ms"><span class="rk"></span>${brush('tb', `<span class="nm" style="--sq:${Math.min(1, 9 / Math.max(t.name.length, 1)).toFixed(2)}">${esc(t.name)}</span><span class="sc"></span>`, [0, 2][i % 2])}</div>`).join('');
    }
    R.forEach((t, i) => {
      const x = $(`[data-id="${CSS.escape(t.id)}"]`, el); x.style.transform = place(i);
      $('.rk', x).textContent = any ? t.rank : ''; x.classList.toggle('lead', any && t.rank === 1 && t.score > 0);
      if (this.shown[t.id] !== t.score) { const old = this.shown[t.id]; this.shown[t.id] = t.score; const sc = $('.sc', x);
        if (old === undefined) sc.textContent = tvNum(t.score); else { x.classList.remove('hit'); void x.offsetWidth; x.classList.add('hit'); setTimeout(() => { sc.textContent = tvNum(this.shown[t.id]); }, this.fx() === 'full' ? 260 : 0); } }
    });
  }
  game() {
    const S = this.S, L = S.live, T = S.teams, g = L.game, O = buzzOrder(S.buzz?.[L.round], T, S.settings.tieMs), up = T[L.turn];
    const el = $('.game', this.scene); if (!el) return;
    const solo = !O.length && !L.open; el.classList.toggle('solo', solo); el.classList.toggle('many', O.length > 9);
    $('.gname', el).textContent = GAMES[g] || 'Game';
    let main, mk;
    if (g === 'word' && L.word) { mk = 'w' + L.round + L.word + solo; main = brush('big word', `<h1 class="fit" data-max="${solo ? 330 : 250}" data-w="${solo ? 1300 : 860}" data-h="380">${esc(L.word)}</h1>`, 0, '--team:var(--plum);--ink:var(--ivory)'); }
    else if (g !== 'word' && up && solo) { mk = 'u' + L.turn + L.chal; main = `<p class="eyebrow">${L.chal ? 'Challenge round' : 'Now playing'}</p>` + brush('big', `<h1 class="fit" data-max="240" data-w="1300">${esc(up.name)} Team</h1>`, 1, teamStyle(up)); }
    else { const m = L.open || O.length ? (g === 'practice' ? 'Practice! Press BUZZ' : 'Press BUZZ!') : g === 'word' ? 'Get ready to sing' : g === 'practice' ? 'Get your buzzers ready' : L.lmode === 'buzz' ? 'Listen for the question' : 'Listen for your team'; mk = 'm' + m + solo; main = `<h1 class="fit" data-max="190" data-w="${solo ? 1740 : 1080}">${m}</h1>`; }
    if (mk !== this.mainKey) { this.mainKey = mk; const mEl = $('.main', el); mEl.innerHTML = main; mEl.classList.remove('in'); void mEl.offsetWidth; mEl.classList.add('in'); this.fit(mEl); }
    const st = L.res && Object.values(L.res).includes('yes') ? ['good', `${esc(T[Object.keys(L.res).find(k => L.res[k] === 'yes')]?.name || '')} got it!`] : up && O.length ? ['turn', L.sing === L.turn ? `${esc(up.name)} is singing!` : `${esc(up.name)}, it’s your turn!`] : O.length > 9 && O[0].tie && !L.tieOk ? ['shut', 'Too close to call!'] : L.open ? ['open', 'Buzzers are open!'] : O.length ? ['shut', 'Buzzers are closed'] : solo && g !== 'word' && up ? ['', ''] : ['wait', 'Get ready…'];
    const sEl = $('.stat', el), sh = st[1] ? `<span class="${st[0]}" ${st[0] === 'turn' && up ? `style="${teamStyle(up)}"` : ''}>${st[1]}</span>` : ''; if (sEl.dataset.h !== sh) { sEl.dataset.h = sh; sEl.innerHTML = sh; }
    const ol = $('.order', el), have = new Map($$('.bz', ol).map(x => [x.dataset.id, x])), ids = O.map(b => b.id);
    have.forEach((x, id) => { if (!ids.includes(id) || x.dataset.r !== L.round) { x.remove(); have.delete(id); } });
    const n = Math.max(O.length, 6), twoCol = O.length > 9, h = twoCol ? Math.min(118, 820 / Math.ceil(O.length / 2)) : Math.min(134, 830 / n);
    O.forEach((b, i) => { let x = have.get(b.id); const t = T[b.id];
      if (!x) { x = document.createElement('div'); x.className = 'bz'; x.dataset.id = b.id; x.dataset.r = L.round; x.innerHTML = `<b class="pl"></b>${brush('bb', `<span class="nm"></span><em></em>`, i)}`; ol.append(x); }
      x.style.cssText = `${teamStyle(t)};height:${h}px;transform:translate(${twoCol ? (i % 2) * 335 : 0}px,${(twoCol ? Math.floor(i / 2) : i) * h}px);width:${twoCol ? 330 : 660}px`;
      $('.pl', x).textContent = i + 1; $('.nm', x).textContent = t.name; $('.nm', x).style.setProperty('--sq', Math.min(1, 9 / t.name.length).toFixed(2));
      const r = L.res?.[b.id], turn = L.turn === b.id; x.classList.toggle('no', r === 'no'); x.classList.toggle('now', turn && !r); x.classList.toggle('yes', r === 'yes'); x.classList.toggle('tie', b.tie && !L.tieOk && !r);
      $('em', x).textContent = r === 'yes' ? '✓' : r === 'no' ? '✕' : b.tie && !L.tieOk ? (twoCol ? '' : 'Too close!') : turn ? 'Go!' : i && O[i - 1].id === L.turn && !L.res?.[L.turn] ? 'Next' : ''; });
  }
  mountWinner() {
    const S = this.S, w = S.live.winner || {}, T = (w.teams || []).map(id => S.teams[id]).filter(Boolean), one = T[0] || { name: '', color: '#B85C78' };
    const splats = [[0, 50, 47, 1500, T[0]?.color || one.color], [1, 14, 24, 620, '#D9AC57'], [2, 87, 22, 560, '#467E76'], [0, 13, 82, 540, '#B85C78'], [1, 88, 80, 640, '#432B55']];
    if (T[1]) splats.splice(1, 0, [2, 66, 52, 1200, T[1].color]);
    const drops = Array.from({ length: 34 }, (_, i) => `<i class="drop" style="left:${(i * 37) % 100}%;--s:${14 + (i * 13) % 34}px;--c:${['#D9AC57', '#B85C78', '#467E76', T[i % Math.max(T.length, 1)]?.color || '#432B55'][i % 4]};--t:${2.2 + (i % 7) * .35}s;--w:${(i % 11) * .16}s"></i>`).join('');
    const nm = T.map(t => esc(t.name)).join(T.length > 2 ? ', ' : ' &amp; ');
    this.scene.innerHTML = `<div class="winner">${splats.map(([k, x, y, z, c], i) => `<i class="spl k${k + 1}" style="left:${x}%;top:${y}%;--z:${z}px;--c:${c};--d:${i * 110}ms"></i>`).join('')}${drops}<div class="wbox" style="${teamStyle(one)}"><p>${esc(w.label || 'Paint & Praise Champions')}</p><h1 class="fit" data-max="260" data-w="1184" data-h="300">${nm}</h1><p class="sc"><b>${num(w.score ?? 0)}</b> ${w.score === 1 ? 'point' : 'points'}${T.length > 1 ? ' each' : ''}</p></div>${(w.next || []).length ? `<div class="runner">${w.next.filter(r => S.teams[r.id]).map(r => brush('rb', `${r.rank === 2 ? '2nd' : '3rd'}: ${esc(S.teams[r.id].name)}, ${num(r.score)}`, r.rank, teamStyle(S.teams[r.id]))).join('')}</div>` : ''}</div>`;
    if (!this.mini && S.settings.sound) tone('win');
  }
  toasts() {
    const led = this.S.ledger || {};
    if (!this.seen) { if (this.S.ready !== false) this.seen = new Set(Object.entries(led).map(([id, e]) => id + e.at)); return; }
    for (const [id, e] of Object.entries(led)) { if (this.seen.has(id + e.at)) continue; this.seen.add(id + e.at); const t = this.S.teams[e.team]; if (!t || e.undone || !e.pts || e.quiet || this.mini) continue;
      if (this.S.settings.sound && e.pts > 0) tone('good');
      if (this.kind === 'board' || this.slide?.type === 'board' || this.kind === 'winner') continue;
      const tot = scores(led, this.S.teams), score = e.game === 'practice' ? null : tot.total[e.team];
      this.toastEl.innerHTML = brush('tst', `<span>${esc(t.name)}</span><b>${pts(e.pts)}</b>${score == null ? '<small>practice</small>' : `<small>${num(score)} total</small>`}`, 0, teamStyle(t));
      this.toastEl.classList.remove('go'); void this.toastEl.offsetWidth; this.toastEl.classList.add('go'); clearTimeout(this.tt); this.tt = setTimeout(() => this.toastEl.classList.remove('go'), 2600); }
  }
  sounds() {
    const S = this.S, L = S.live, n = Object.keys(S.buzz?.[L.round] || {}).length, k = L.round + ':' + n;
    if (!this.mini && S.settings.sound && n && k !== this.lastBuzz && this.lastBuzz !== '') { const was = this.lastBuzz.split(':'); if (was[0] !== String(L.round) || +was[1] < n) tone(n === 1 ? 'buzz' : 'tap'); }
    this.lastBuzz = k;
  }
  tick() {
    const S = this.S; if (!S) return; const L = S.live, t = L.timer, left = timerLeft(t, S.now());
    if ((L.auto || L.loop) && L.view === 'slides' && slideAt(L, S.slides, S.settings, S.now()) !== this.slideId) return this.render();
    const inGame = this.kind === 'game', ring = $('.ring', this.scene), showRing = inGame && t && t.kind !== 'activity';
    if (ring) { ring.hidden = !showRing; if (showRing) { const f = t.dur ? left / t.dur : 0; $('.p', ring).style.strokeDashoffset = 100 - f * 100; const x = left <= 0 ? 'Time!' : mmss(left); const b = $('b', ring); if (b.textContent !== x) b.textContent = x; ring.classList.toggle('low', left <= Math.min(5000, t.dur * .34)); ring.classList.toggle('done', left <= 0); } }
    const showPill = t && !showRing && this.kind !== 'winner' && !(this.slide?.type === 'worship') && t.kind === 'activity';
    this.pill.hidden = !showPill; if (showPill) { const x = `<span>${esc(t.label || '')}</span><b>${left <= 0 ? 'Time!' : mmss(left)}</b>`; if (this.pill.dataset.h !== x) { this.pill.dataset.h = x; this.pill.innerHTML = x; } }
    const id = t && t.id; if (t && t.run && left <= 0 && this.rang !== id) { const live = this.was === id; this.rang = id; if (live && !this.mini && S.settings.sound) tone('end'); } if (t && left > 0) this.was = id;
  }
}
