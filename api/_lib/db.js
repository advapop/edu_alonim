/* ==========================================================
   שכבת אחסון בשרת.
   - בענן: PostgreSQL (Neon) דרך DATABASE_URL.
   - לבדיקה מקומית בלבד: קובץ JSON (LOCAL_DB_FILE), כשאין DATABASE_URL.
   הנתונים נשמרים כמסמכים: (collection, id) → data (JSON).
   ========================================================== */
'use strict';
const fs = require('fs');

/* כתובת החיבור: DATABASE_URL, ואם Vercel קרא לה בשם אחר (קידומת מותאמת) – כל משתנה *_URL שמתחיל ב-postgres */
const URL_ = process.env.DATABASE_URL || process.env.POSTGRES_URL ||
  (Object.keys(process.env).filter((k) => /_URL$/.test(k) && !/UNPOOLED|NON_POOLING/.test(k)).map((k) => process.env[k])
    .find((v) => /^postgres(ql)?:\/\//.test(String(v))) || '');

/* ---------------- PostgreSQL ---------------- */
function pgStore() {
  const { neon } = require('@neondatabase/serverless');
  const sql = neon(URL_);
  const q = (text, params) => sql.query(text, params || []);
  let ready = null;
  const init = () => ready || (ready = (async () => {
    await q(`CREATE TABLE IF NOT EXISTS records (
      collection text NOT NULL, id text NOT NULL, data jsonb NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (collection, id))`);
    await q(`CREATE TABLE IF NOT EXISTS auth (
      user_id text PRIMARY KEY, pw_hash text NOT NULL, must_change boolean NOT NULL DEFAULT true,
      updated_at timestamptz NOT NULL DEFAULT now())`);
    await q(`CREATE TABLE IF NOT EXISTS sessions (
      token_hash text PRIMARY KEY, user_id text NOT NULL, expires_at timestamptz NOT NULL)`);
    await q(`CREATE TABLE IF NOT EXISTS login_attempts (username text NOT NULL, at timestamptz NOT NULL DEFAULT now())`);
  })());
  return {
    async all(collection) { await init(); return (await q('SELECT data FROM records WHERE collection=$1', [collection])).map((r) => r.data); },
    async everything() { await init(); return q('SELECT collection, data FROM records'); },
    async get(collection, id) { await init(); const r = await q('SELECT data FROM records WHERE collection=$1 AND id=$2', [collection, id]); return r[0] ? r[0].data : null; },
    async put(collection, id, data) {
      await init();
      await q(`INSERT INTO records (collection, id, data, updated_at) VALUES ($1,$2,$3,now())
        ON CONFLICT (collection, id) DO UPDATE SET data=EXCLUDED.data, updated_at=now()`, [collection, id, JSON.stringify(data)]);
    },
    async remove(collection, id) { await init(); await q('DELETE FROM records WHERE collection=$1 AND id=$2', [collection, id]); },
    async count(collection) { await init(); const r = await q('SELECT count(*)::int AS n FROM records WHERE collection=$1', [collection]); return r[0].n; },
    async getAuth(userId) { await init(); const r = await q('SELECT user_id, pw_hash, must_change FROM auth WHERE user_id=$1', [userId]); return r[0] || null; },
    async setAuth(userId, pwHash, mustChange) {
      await init();
      await q(`INSERT INTO auth (user_id, pw_hash, must_change, updated_at) VALUES ($1,$2,$3,now())
        ON CONFLICT (user_id) DO UPDATE SET pw_hash=EXCLUDED.pw_hash, must_change=EXCLUDED.must_change, updated_at=now()`, [userId, pwHash, mustChange]);
    },
    async removeAuth(userId) { await init(); await q('DELETE FROM auth WHERE user_id=$1', [userId]); },
    async addSession(tokenHash, userId, expiresAt) { await init(); await q('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1,$2,$3)', [tokenHash, userId, expiresAt]); },
    async getSession(tokenHash) { await init(); const r = await q('SELECT user_id, expires_at FROM sessions WHERE token_hash=$1 AND expires_at > now()', [tokenHash]); return r[0] || null; },
    async removeSession(tokenHash) { await init(); await q('DELETE FROM sessions WHERE token_hash=$1', [tokenHash]); },
    async removeUserSessions(userId) { await init(); await q('DELETE FROM sessions WHERE user_id=$1', [userId]); },
    async recentFailures(username, minutes) {
      await init();
      await q("DELETE FROM login_attempts WHERE at < now() - interval '1 day'");
      const r = await q(`SELECT count(*)::int AS n FROM login_attempts WHERE username=$1 AND at > now() - ($2 || ' minutes')::interval`, [username, String(minutes)]);
      return r[0].n;
    },
    async addFailure(username) { await init(); await q('INSERT INTO login_attempts (username) VALUES ($1)', [username]); },
    async clearFailures(username) { await init(); await q('DELETE FROM login_attempts WHERE username=$1', [username]); }
  };
}

/* ---------------- קובץ מקומי (בדיקה בלבד) ---------------- */
function fileStore(file) {
  const load = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return { records: {}, auth: {}, sessions: {}, attempts: [] }; } };
  const save = (d) => fs.writeFileSync(file, JSON.stringify(d), 'utf8');
  const key = (c, id) => c + '\u0000' + id;
  return {
    async all(c) { const d = load(); return Object.keys(d.records).filter((k) => k.startsWith(c + '\u0000')).map((k) => d.records[k]); },
    async everything() { const d = load(); return Object.keys(d.records).map((k) => ({ collection: k.split('\u0000')[0], data: d.records[k] })); },
    async get(c, id) { return load().records[key(c, id)] || null; },
    async put(c, id, data) { const d = load(); d.records[key(c, id)] = data; save(d); },
    async remove(c, id) { const d = load(); delete d.records[key(c, id)]; save(d); },
    async count(c) { return (await this.all(c)).length; },
    async getAuth(u) { const a = load().auth[u]; return a ? { user_id: u, pw_hash: a.h, must_change: a.m } : null; },
    async setAuth(u, h, m) { const d = load(); d.auth[u] = { h, m }; save(d); },
    async removeAuth(u) { const d = load(); delete d.auth[u]; save(d); },
    async addSession(t, u, exp) { const d = load(); d.sessions[t] = { u, exp: exp.toISOString() }; save(d); },
    async getSession(t) { const s = load().sessions[t]; return s && s.exp > new Date().toISOString() ? { user_id: s.u, expires_at: s.exp } : null; },
    async removeSession(t) { const d = load(); delete d.sessions[t]; save(d); },
    async removeUserSessions(u) { const d = load(); Object.keys(d.sessions).forEach((t) => { if (d.sessions[t].u === u) delete d.sessions[t]; }); save(d); },
    async recentFailures(name, minutes) { const since = Date.now() - minutes * 60000; return load().attempts.filter((a) => a.n === name && a.t > since).length; },
    async addFailure(name) { const d = load(); d.attempts.push({ n: name, t: Date.now() }); save(d); },
    async clearFailures(name) { const d = load(); d.attempts = d.attempts.filter((a) => a.n !== name); save(d); }
  };
}

let store = null;
module.exports = function db() {
  if (store) return store;
  if (URL_) store = pgStore();
  else if (process.env.LOCAL_DB_FILE) store = fileStore(process.env.LOCAL_DB_FILE);
  else throw Object.assign(new Error('מסד הנתונים עדיין לא חובר לאתר (חסר DATABASE_URL)'), { status: 503 });
  return store;
};
