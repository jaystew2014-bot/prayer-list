// Two interchangeable data stores with one interface:
//   FireStore  – Firebase Realtime Database (phones, TV and host on any device)
//   LocalStore – this browser only (practice before setup, and the no-internet fallback)
// Interface: uid, now(), sub(path,cb)->stop, upd({path:value}), ts, conn(cb), presence(path,role), key()
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, initializeAuth, inMemoryPersistence, signInAnonymously, connectAuthEmulator, onAuthStateChanged } from 'firebase/auth';
import { getDatabase, ref, onValue, update, get, serverTimestamp, onDisconnect, goOffline, goOnline, push, child, connectDatabaseEmulator } from 'firebase/database';

const LS = { get(k){ try { return localStorage.getItem(k); } catch { return null; } }, set(k,v){ try { localStorage.setItem(k,v); return true; } catch { return false; } }, del(k){ try { localStorage.removeItem(k); } catch {} } };
export { LS };
const cfg = () => window.PP_CONFIG || {};
export const hasFirebase = () => !!(cfg().firebase && cfg().firebase.databaseURL);
export const mode = () => new URLSearchParams(location.search).get('mode') || LS.get('pp.mode') || (hasFirebase() ? 'online' : 'local');

let counter = 0;
export class FireStore {
  constructor(o = {}) {
    const c = cfg();
    this.kind = 'online'; LS.del('firebase:previous_websocket_failure');   // always try the fast connection first
    this.app = initializeApp(c.firebase, o.name || 'pp' + (counter++));
    this.auth = o.memory ? initializeAuth(this.app, { persistence: inMemoryPersistence }) : getAuth(this.app);
    this.db = getDatabase(this.app);
    if (c.emulator) {
      connectAuthEmulator(this.auth, 'http://127.0.0.1:' + c.emulator.auth, { disableWarnings: true });
      connectDatabaseEmulator(this.db, '127.0.0.1', c.emulator.db);
    }
    this.ts = serverTimestamp(); this.off = 0; this.connected = false; this.cbs = new Set();
    onValue(ref(this.db, '.info/serverTimeOffset'), s => { this.off = s.val() || 0; });
    onValue(ref(this.db, '.info/connected'), s => { this.connected = !!s.val(); if (this.connected) { this.ever = true; this.tries = 0; } else this.lost = Date.now(); this.cbs.forEach(f => f(this.connected)); });
    // Weak Wi-Fi watchdog: start a fresh connection if one hangs, whether it is the first or a dropped one.
    // Tries alternate between the fast connection and Firebase's fallback, for networks that block the fast one.
    this.lost = Date.now(); this.tries = 0;
    this.dog = setInterval(() => { if (!this.connected && !this.held && navigator.onLine !== false && Date.now() - this.lost > 6000) { this.lost = Date.now(); this.kick(this.ever ? this.tries++ % 2 === 1 : this.tries++ % 2 === 0); } }, 1000);
    if (typeof addEventListener === 'function') addEventListener('online', () => { if (!this.held) this.kick(); });
  }
  async ready() {
    await new Promise(r => { const stop = onAuthStateChanged(this.auth, () => { stop(); r(); }); });
    let wait = 800;
    while (!this.auth.currentUser) {
      try { await signInAnonymously(this.auth); }
      catch (e) {
        if (/api-key|configuration-not-found|operation-not-allowed|admin-restricted/.test(e.code || '')) throw e;
        await new Promise(r => setTimeout(r, wait)); wait = Math.min(wait * 1.7, 8000);
      }
    }
    this.uid = this.auth.currentUser.uid;
    return this;
  }
  now() { return Date.now() + this.off; }
  key() { return push(child(ref(this.db), 'x')).key; }
  sub(p, cb, err) { return onValue(ref(this.db, p), s => cb(s.val()), e => err && err(e)); }
  get(p) { return get(ref(this.db, p)).then(s => s.val()); }
  upd(o) { return update(ref(this.db), o); }
  conn(cb) { this.cbs.add(cb); cb(this.connected); return () => this.cbs.delete(cb); }
  presence(p, role) {
    const r = ref(this.db, p), on = () => ({ on: true, at: serverTimestamp(), role }), off = { on: false, at: serverTimestamp(), role };
    const arm = async () => { if (!this.connected) return; await onDisconnect(r).set(off).catch(() => {}); update(ref(this.db), { [p]: on() }).catch(() => {}); };
    this.conn(c => c && arm());
    // An old, half-dead connection can time out late and mark this device as gone. Correct that right away.
    onValue(r, s => { const v = s.val(); if (v && v.on === false && this.connected) setTimeout(arm, 300); }, () => {});
  }
  // iPhones keep a dead socket after sleeping; force a fresh one when the page wakes up.
  kick(fallback) { if (!fallback) LS.del('firebase:previous_websocket_failure'); goOffline(this.db); goOnline(this.db); }
  async close(remove) { clearInterval(this.dog); this.held = true; try { if (remove) await this.auth.currentUser?.delete(); } catch {} goOffline(this.db); await deleteApp(this.app).catch(() => {}); }
  drop() { this.held = true; goOffline(this.db); } resume() { this.held = false; goOnline(this.db); }
}

const TS = { '.sv': 'timestamp' };
const parts = p => p.split('/').filter(Boolean);
export const dig = (o, p) => { for (const k of parts(p)) { if (o == null || typeof o !== 'object') return null; o = o[k]; } return o === undefined ? null : o; };
export const bury = (o, p, v) => {
  const k = parts(p), trail = []; let n = o;
  k.slice(0, -1).forEach(x => { trail.push([n, x]); if (n[x] == null || typeof n[x] !== 'object') { if (v == null) { n[x] = {}; } else n[x] = {}; } n = n[x]; });
  const last = k[k.length - 1];
  if (v == null) delete n[last]; else n[last] = v;
  for (const [par, key] of trail.reverse()) if (par[key] && typeof par[key] === 'object' && !Object.keys(par[key]).length) delete par[key]; else break;
};
export class LocalStore {
  constructor() {
    this.kind = 'local'; this.ts = TS; this.subs = new Set(); this.connected = true;
    this.uid = 'local-' + (sessionStorage.getItem('pp.uid') || (() => { const v = Math.random().toString(36).slice(2, 8); sessionStorage.setItem('pp.uid', v); return v; })());
    this.data = this.load();
    addEventListener('storage', e => { if (e.key === 'pp.local') { this.data = this.load(); this.fire(); } });
  }
  async ready() { return this; }
  load() { try { return JSON.parse(LS.get('pp.local')) || {}; } catch { return {}; } }
  now() { return Date.now(); }
  key() { return 'k' + Date.now().toString(36) + (counter++).toString(36).padStart(3, '0'); }
  fire() { for (const s of [...this.subs]) { const v = dig(this.data, s.p), j = JSON.stringify(v); if (j !== s.j) { s.j = j; s.cb(v === null ? null : JSON.parse(j)); } } }
  sub(p, cb) { const s = { p, cb, j: undefined }; this.subs.add(s); queueMicrotask(() => { if (this.subs.has(s)) this.fire(); }); return () => this.subs.delete(s); }
  async get(p) { return dig(this.data, p); }
  async upd(o) {
    this.data = this.load();
    for (const p in o) {
      const m = p.match(/^events\/([^/]+)\/buzz\/([^/]+)\/([^/]+)$/);
      if (m && o[p] && o[p].d === this.uid) { const L = dig(this.data, `events/${m[1]}/live`) || {}; if (!L.open || L.round !== m[2] || dig(this.data, p)) throw new Error('PERMISSION_DENIED'); }
    }
    const fix = v => v && typeof v === 'object' ? (v['.sv'] ? Date.now() : (Array.isArray(v) ? v.map(fix) : Object.fromEntries(Object.entries(v).filter(([, x]) => x != null).map(([k, x]) => [k, fix(x)])))) : v;
    for (const p in o) bury(this.data, p, fix(o[p]));
    LS.set('pp.local', JSON.stringify(this.data)); this.fire();
  }
  conn(cb) { cb(true); return () => {}; }
  presence(p, role) {
    const beat = on => this.upd({ [p]: { on, at: TS, role } });
    beat(true); addEventListener('pagehide', () => beat(false)); addEventListener('pageshow', () => beat(true));
  }
  kick() {}
}
export async function openStore(o) { const s = mode() === 'online' && hasFirebase() ? new FireStore(o) : new LocalStore(); await s.ready(); return s; }
