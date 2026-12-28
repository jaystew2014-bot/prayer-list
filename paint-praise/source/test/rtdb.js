// Stand-in for the Firebase Realtime Database server, used only for tests.
// Speaks the real wire protocol to the real Firebase SDK and enforces database.rules.json with targaryen.
const { WebSocketServer } = require('ws'), http = require('http'), targaryen = require('targaryen'), fs = require('fs');
const rules = JSON.parse(fs.readFileSync(__dirname + '/../database.rules.json'));
let db = targaryen.database(rules, {}, Date.now()); const conns = new Set(); let last = 0, LAG = +process.env.LAG || 0;
const now = () => (last = Math.max(last, Date.now()));
const val = p => { let o = db.root.toJSON ? db.root.toJSON() : db.root.$value(); for (const k of p.split('/').filter(Boolean)) o = o == null ? null : o[k]; return o === undefined ? null : o; };
let snap = {}, stall = 0; const refresh = () => { snap = db.root.$value() || {}; };
const at = p => { let o = snap; for (const k of p.split('/').filter(Boolean)) o = o == null || typeof o !== 'object' ? null : o[k]; return o === undefined ? null : o; };
const uidOf = t => { try { const j = JSON.parse(Buffer.from(t.split('.')[1], 'base64url')); return { uid: j.user_id || j.sub, provider: 'anonymous', token: j }; } catch { return null; } };
const cast = () => { for (const c of conns) for (const [p, j] of c.listens) { const v = at(p), n = JSON.stringify(v); if (n !== j) { c.listens.set(p, n); c.send({ a: 'd', b: { p: p.slice(1), d: v } }); } } };
function write(auth, kind, p, v, admin) {
  const t = now(), r = kind === 'p' ? db.as(auth).with({ debug: false }).write(p, v, undefined, t) : db.as(auth).with({ debug: false }).update(p, v, t);
  if (!r.allowed && !admin) return false; db = r.newDatabase; refresh(); cast(); return true;
}
const srv = http.createServer((q, s) => { s.setHeader('access-control-allow-origin', '*'); if (q.url.startsWith('/stall')) { stall = +q.url.split('=')[1]; return s.end('ok'); } if (q.url === '/dump') return s.end(JSON.stringify(snap)); if (q.url === '/reset') { db = targaryen.database(rules, {}, Date.now()); refresh(); cast(); return s.end('ok'); } s.end('{}'); });
new WebSocketServer({ server: srv }).on('connection', ws => {
  if (stall > 0) { stall--; return; }   // test: accept the connection but never answer
  const c = { listens: new Map(), auth: null, od: [] , send: d => { const go = () => ws.readyState === 1 && ws.send(JSON.stringify({ t: 'd', d })); LAG ? setTimeout(go, LAG) : go(); } }; conns.add(c);
  ws.send(JSON.stringify({ t: 'c', d: { t: 'h', d: { ts: Date.now(), v: '5', h: '127.0.0.1:' + srv.address().port, s: Math.random().toString(36) } } }));
  let left = 0, buf = '';
  ws.on('message', m => { m = m.toString(); if (left) { buf += m; if (--left) return; m = buf; buf = ''; } else if (/^\d+$/.test(m)) { if (m !== '0') left = +m; return; }
    const M = JSON.parse(m); if (M.t !== 'd') return; const { r, a, b } = M.d, ok = (s = 'ok', d = {}) => c.send({ r, b: { s, d } });
    if (a === 'auth') { c.auth = uidOf(b.cred); return ok('ok', { auth: c.auth }); } if (a === 'unauth') { c.auth = null; return ok(); }
    if (a === 'q' || a === 'g') { const rd = db.as(c.auth).read(b.p, undefined, now()); if (!rd.allowed) return ok('permission_denied', 'Permission denied'); const v = at(b.p); if (a === 'g') return ok('ok', v); c.listens.set(b.p, JSON.stringify(v)); c.send({ a: 'd', b: { p: b.p.slice(1), d: v } }); return ok(); }
    if (a === 'n') { c.listens.delete(b.p); return ok(); }
    if (a === 'p' || a === 'm') return write(c.auth, a, b.p, b.d) ? ok() : ok('permission_denied', 'Permission denied');
    if (a === 'o') { c.od.push([b.p, b.d]); return ok(); } if (a === 'oc') { c.od = c.od.filter(x => x[0] !== b.p); return ok(); } ok();
  });
  ws.on('close', () => { conns.delete(c); for (const [p, d] of c.od) try { write(c.auth, 'p', p, d); } catch (e) {} });
}); srv.listen(9000, '127.0.0.1', () => console.log('rtdb ready'));
