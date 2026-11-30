/* ==========================================================
   שרת המערכת (Vercel Function אחת). כל הבקשות ל-/api/* מגיעות לכאן.
   ההרשאות נבדקות כאן, בשרת – לא רק בממשק.
   ========================================================== */
'use strict';
const crypto = require('crypto');
const db = require('./_lib/db');
const auth = require('./_lib/auth');

const APP_ID = 'alonim-education';
const COLLECTIONS = {
  'users': 'users', 'values': 'values', 'policy-sections': 'policySections', 'meetings': 'meetings', 'protocols': 'protocols',
  'protocol-comments': 'protocolComments', 'decisions': 'decisions', 'decision-comments': 'decisionComments',
  'work-processes': 'workProcesses', 'work-tasks': 'workTasks', 'work-changes': 'workChanges', 'documents': 'documents',
  'document-topics': 'documentTopics', 'procedures': 'procedures', 'activity': 'activity', 'notifications': 'notifications'
};
const NAMES = Object.values(COLLECTIONS);
const PREFIX = { users: 'u', values: 'v', policySections: 'ps', meetings: 'mt', protocols: 'pr', protocolComments: 'pcm', decisions: 'd',
  decisionComments: 'c', workProcesses: 'wp', workTasks: 't', workChanges: 'wc', documents: 'doc', documentTopics: 'tp', procedures: 'pc', activity: 'ac', notifications: 'n' };
const newId = (c) => (PREFIX[c] || 'x') + Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
const nowStamp = () => new Date().toISOString().slice(0, 19);

const isEditor = (u) => !!u && (u.role === 'chair' || u.role === 'admin');
const fail = (status, message) => Object.assign(new Error(message), { status });

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(body === undefined ? '' : JSON.stringify(body));
}
const cleanUser = (u) => { if (!u) return u; const { mustChange, pw, password, ...rest } = u; return rest; };

/* מה משתמש שאינו עורך לא רואה: טיוטות פרוטוקול, נקודות פרטיות של היו״ר, סדר יום שלא פורסם */
function visibleFor(user, c, item) {
  if (isEditor(user)) return item;
  if (c === 'protocols' && item.status === 'draft') return null;
  if (c === 'meetings') {
    if (!item.agendaPublishedAt) return { ...item, agenda: [] };
    return { ...item, agenda: (item.agenda || []).map((a) => ({ ...a, notes: '' })) };
  }
  return item;
}

/* הרשאות כתיבה בשרת (מקבילות לסעיף 4.2 באפיון) */
async function checkWrite(user, c, method, id, body) {
  if (isEditor(user)) {
    if (c === 'users') {
      if (body && body.role === 'chair') throw fail(403, 'לא ניתן להגדיר יו״ר נוסף');
      if (method !== 'POST') {
        const target = await db().get('users', id);
        if (target && target.role === 'chair' && target.id !== user.id && body && ('role' in body || 'active' in body)) throw fail(403, 'לא ניתן לשנות את הרשאות היו״ר');
        if (target && target.id === user.id && body && ('role' in body || body.active === false)) throw fail(403, 'לא ניתן לשנות את ההרשאה של עצמך');
      }
      if (method === 'DELETE') throw fail(403, 'משתמשים לא נמחקים – מסירים להם גישה');
    }
    return;
  }
  /* חבר/ת ועדה: הערות, יומן פעולות ועדכונים בלבד */
  if (method === 'POST' && (c === 'decisionComments' || c === 'protocolComments' || c === 'activity' || c === 'notifications')) {
    if (c === 'protocolComments') {
      const p = body && await db().get('protocols', body.protocolId);
      if (!p || p.archived || !['comments', 'approved', 'published'].includes(p.status)) throw fail(403, 'אפשר להעיר רק על מסמך שנשלח לבדיקה או אושר');
    }
    return;
  }
  throw fail(403, 'אין לך הרשאה לפעולה הזו');
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch (e) { return {}; } }
  return {};
}

async function handle(req, res) {
  const path = String((req.query && req.query.path) || '').replace(/^\/+|\/+$/g, '');
  const parts = path.split('/').filter(Boolean);
  const method = req.method;
  const body = ['POST', 'PATCH', 'PUT'].includes(method) ? await readBody(req) : {};

  /* ---------- הגדרה ראשונית ---------- */
  if (path === 'setup/status' && method === 'GET') {
    try { return send(res, 200, { initialized: (await db().count('users')) > 0 }); }
    catch (err) {
      /* אבחון: רק שמות המשתנים (בלי ערכים) והסביבה, כדי לדעת למה אין חיבור */
      if (err.status === 503) {
        return send(res, 503, { error: err.message, environment: process.env.VERCEL_ENV || '',
          variables: Object.keys(process.env).filter((k) => /URL|PG|POSTGRES|DATABASE|NEON/i.test(k) && !/^VERCEL/.test(k)).sort() });
      }
      throw err;
    }
  }
  if (path === 'setup/init' && method === 'POST') {
    if ((await db().count('users')) > 0) throw fail(409, 'המערכת כבר הוגדרה');
    const code = String(process.env.SETUP_CODE || '').trim();
    if (!code) throw fail(403, 'קוד ההגדרה עדיין לא נקלט באתר. ודאו ש-SETUP_CODE נשמר ב-Vercel עם Production, ובצעו Redeploy');
    const given = String(body.code || '').trim();
    const a = Buffer.from(given), b = Buffer.from(code);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw fail(403, 'קוד ההגדרה שגוי. שימו לב לרווחים ולאותיות גדולות/קטנות');
    const data = body.data;
    if (!data || data.__app !== APP_ID || !Array.isArray(data.users)) throw fail(400, 'הקובץ אינו גיבוי של המערכת');
    const chair = data.users.find((u) => u.role === 'chair');
    if (!chair) throw fail(400, 'בגיבוי אין משתמש יו״ר');
    if (String(body.password || '').length < 8) throw fail(400, 'הסיסמה צריכה להכיל לפחות 8 תווים');
    for (const c of NAMES) {
      for (const item of (Array.isArray(data[c]) ? data[c] : [])) {
        if (!item || !item.id) continue;
        await db().put(c, String(item.id), c === 'users' ? cleanUser(item) : item);
      }
    }
    await db().setAuth(chair.id, auth.hashPassword(body.password), false);
    await db().put('users', chair.id, { ...cleanUser(chair), passwordStatus: 'set', active: true });
    await auth.createSession(req, res, chair.id, true);
    return send(res, 200, { ok: true });
  }

  /* ---------- התחברות ---------- */
  if (path === 'auth/login' && method === 'POST') {
    const username = String(body.username || '').trim().toLowerCase();
    if (!username) throw fail(400, 'יש להזין שם משתמש');
    if ((await db().recentFailures(username, 15)) >= 8) throw fail(429, 'יותר מדי ניסיונות. נסו שוב בעוד רבע שעה');
    const user = (await db().all('users')).find((u) => String(u.username || '').toLowerCase() === username);
    const a = user && await db().getAuth(user.id);
    if (!user || user.active === false || !a || !auth.verifyPassword(body.password, a.pw_hash)) {
      await db().addFailure(username);
      throw fail(401, 'שם המשתמש או הסיסמה שגויים');
    }
    await db().clearFailures(username);
    await auth.createSession(req, res, user.id, !!body.remember);
    return send(res, 200, { user: cleanUser(user), mustChange: !!a.must_change });
  }
  if (path === 'auth/logout' && method === 'POST') { await auth.endSession(req, res); return send(res, 200, { ok: true }); }

  const user = await auth.currentUser(req);
  if (!user) throw fail(401, 'יש להתחבר');

  if (path === 'auth/me' && method === 'GET') return send(res, 200, { user: cleanUser(user), mustChange: user.mustChange });
  if (path === 'auth/password' && method === 'POST') {
    const a = await db().getAuth(user.id);
    if (!a || !auth.verifyPassword(body.current, a.pw_hash)) throw fail(400, 'הסיסמה הנוכחית שגויה');
    const next = String(body.next || '');
    if (next.length < 8) throw fail(400, 'הסיסמה החדשה צריכה להכיל לפחות 8 תווים');
    if (next === body.current) throw fail(400, 'הסיסמה החדשה צריכה להיות שונה מהנוכחית');
    await db().setAuth(user.id, auth.hashPassword(next), false);
    const rec = await db().get('users', user.id);
    if (rec) await db().put('users', user.id, { ...rec, passwordStatus: 'set' });
    return send(res, 200, { ok: true });
  }
  /* סיסמה זמנית למשתמש (יצירה או איפוס) – מוצגת פעם אחת ליו״ר */
  if (path === 'admin/reset-password' && method === 'POST') {
    if (!isEditor(user)) throw fail(403, 'אין לך הרשאה לפעולה הזו');
    const target = await db().get('users', String(body.userId || ''));
    if (!target) throw fail(404, 'המשתמש לא נמצא');
    if (target.role === 'chair' && target.id !== user.id) throw fail(403, 'לא ניתן לאפס את סיסמת היו״ר');
    const pw = auth.tempPassword();
    await db().setAuth(target.id, auth.hashPassword(pw), true);
    await db().removeUserSessions(target.id);
    await db().put('users', target.id, { ...target, passwordStatus: target.passwordStatus === 'set' ? 'reset_pending' : 'initial_pending', passwordResetAt: nowStamp() });
    return send(res, 200, { tempPassword: pw });
  }
  if (path === 'export' && method === 'GET') {
    if (!isEditor(user)) throw fail(403, 'אין לך הרשאה לפעולה הזו');
    const out = { __app: APP_ID, __mode: 'real', __exportedAt: new Date().toISOString() };
    NAMES.forEach((c) => { out[c] = []; });
    (await db().everything()).forEach((r) => { if (out[r.collection]) out[r.collection].push(r.collection === 'users' ? cleanUser(r.data) : r.data); });
    return send(res, 200, out);
  }

  /* ---------- נתונים ---------- */
  if (parts[0] !== 'data') throw fail(404, 'לא נמצא');
  if (parts.length === 1 && method === 'GET') {
    const out = {}; NAMES.forEach((c) => { out[c] = []; });
    (await db().everything()).forEach((r) => {
      const v = out[r.collection] && visibleFor(user, r.collection, r.collection === 'users' ? cleanUser(r.data) : r.data);
      if (v) out[r.collection].push(v);
    });
    return send(res, 200, out);
  }
  const c = COLLECTIONS[parts[1]];
  if (!c) throw fail(404, 'אוסף לא מוכר');
  const id = parts[2] ? decodeURIComponent(parts[2]) : null;

  if (method === 'GET' && !id) return send(res, 200, (await db().all(c)).map((x) => visibleFor(user, c, x)).filter(Boolean));
  if (method === 'GET') { const x = await db().get(c, id); const v = x && visibleFor(user, c, x); if (!v) throw fail(404, 'הרשומה לא נמצאה'); return send(res, 200, c === 'users' ? cleanUser(v) : v); }

  await checkWrite(user, c, method, id, body);
  if (method === 'POST') {
    const item = { ...(c === 'users' ? cleanUser(body) : body), id: newId(c) };
    if (['decisionComments', 'protocolComments', 'activity'].includes(c)) item.userId = user.id; /* בשם המשתמש המחובר בלבד */
    if (c === 'activity') item.at = nowStamp();
    await db().put(c, item.id, item);
    return send(res, 201, item);
  }
  if (method === 'PATCH') {
    const x = await db().get(c, id);
    if (!x) throw fail(404, 'הרשומה לא נמצאה');
    const updated = { ...x, ...(c === 'users' ? cleanUser(body) : body), id };
    await db().put(c, id, updated);
    if (c === 'users' && body.active === false) await db().removeUserSessions(id);
    return send(res, 200, c === 'users' ? cleanUser(updated) : updated);
  }
  if (method === 'DELETE') { await db().remove(c, id); res.statusCode = 204; return res.end(); }
  throw fail(405, 'פעולה לא נתמכת');
}

module.exports = async function router(req, res) {
  try { await handle(req, res); }
  catch (err) {
    const status = err.status || 500;
    if (status === 500) console.error(err);
    /* תקלת התחברות למסד הנתונים – הודעה ברורה (בלי פרטים טכניים רגישים) */
    const dbIssue = status === 500 && /ECONN|ENOTFOUND|password authentication|database|neon|fetch failed|relation/i.test(String(err.message));
    send(res, dbIssue ? 503 : status, { error: dbIssue ? 'אין חיבור למסד הנתונים. בדקו ב-Vercel שהמסד מחובר ובצעו Redeploy' : status === 500 ? 'שגיאה בשרת. נסו שוב' : err.message });
  }
};
