/* ==========================================================
   Repositories – שכבת גישה לנתונים
   כל הפונקציות אסינכרוניות (Promise), כמו קריאות לשרת.
   כדי לעבור לשרת: לממש את אותו ממשק ב-createApiRepositories
   ולשנות config.dataSource ל-'api'. שאר המערכת לא משתנה.
   ========================================================== */
(function (A) {
  'use strict';
  const { clone, storage } = A.core.util;

  /* בפרוטוטייפ הנתונים נשמרים בדפדפן (localStorage).
     שני מצבים:
     - 'demo' – נתוני הדגמה. כשמשנים את mock-data.js מעלים את DEMO_DB_VERSION, והנתונים מתחדשים.
     - 'real' – נתונים אמיתיים שהיו״ר הכניסה. לעולם אינם מוחלפים אוטומטית;
                רק משלימים אוספים חסרים. גיבוי ושחזור – דרך קובץ JSON. */
  const DEMO_DB_KEY = 'alonim.demoDb';
  const DEMO_DB_VERSION = 6;
  const APP_ID = 'alonim-education';
  const COLLECTIONS = ['users', 'values', 'policySections', 'meetings', 'protocols', 'protocolComments', 'decisions', 'decisionComments',
    'workProcesses', 'workTasks', 'workChanges', 'documents', 'documentTopics', 'procedures', 'activity', 'notifications'];
  /* מבנה בסיסי שנשאר גם כשמתחילים עם נתונים אמיתיים (מהאפיון, לא נתוני הדגמה) */
  const STRUCTURE = ['values', 'workProcesses', 'documentTopics'];

  const normalize = (data) => { COLLECTIONS.forEach((k) => { if (!Array.isArray(data[k])) data[k] = []; }); return data; };
  const todayIso = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  /* מעבר ממספור שנתי (001/2026) למספר רץ אחד (001, 002, …).
     ההחלטות ממוספרות מחדש לפי תאריך קבלתן, מהישנה לחדשה. מתבצע פעם אחת בלבד. */
  const oldKey = (n) => { const [num, year] = String(n || '').split('/'); return (year || '0000') + String(parseInt(num, 10) || 0).padStart(5, '0'); };
  function migrateNumbering(data) {
    if (!data.decisions.some((d) => String(d.number || '').includes('/'))) return false;
    data.decisions.slice()
      .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || oldKey(a.number).localeCompare(oldKey(b.number)))
      .forEach((d, i) => { d.number = String(i + 1).padStart(3, '0'); });
    data.__updatedAt = new Date().toISOString();
    return true;
  }

  function loadDemoDb() {
    const saved = storage.get(DEMO_DB_KEY, null);
    if (saved && saved.__mode === 'real') {
      normalize(saved);
      if (migrateNumbering(saved)) storage.set(DEMO_DB_KEY, saved);
      return saved;
    }
    if (saved && saved.__version === DEMO_DB_VERSION) return saved;
    const fresh = clone(A.data.mock);
    fresh.__version = DEMO_DB_VERSION;
    fresh.__mode = 'demo';
    return fresh;
  }

  /* פעולות על מאגר הנתונים כולו: מצב, גיבוי, שחזור, התחלה עם נתונים אמיתיים */
  function createDataAdmin(db) {
    return {
      mode: () => (db.__mode === 'real' || db.__mode === 'snapshot' ? db.__mode : 'demo'),
      /* הנתונים לעותק לצפייה: בלי משתמש הצפייה ובלי פרטי גיבוי */
      snapshotData() {
        const out = clone(db);
        out.users = out.users.filter((u) => u.id !== 'viewer');
        delete out.__app; delete out.__exportedAt;
        out.__snapshotAt = new Date().toISOString();
        return out;
      },
      updatedAt: () => db.__updatedAt || null,
      lastBackupAt: () => storage.get('alonim.lastBackupAt', null),
      exportData() {
        const out = clone(db);
        out.__app = APP_ID;
        out.__exportedAt = new Date().toISOString();
        storage.set('alonim.lastBackupAt', out.__exportedAt);
        return out;
      },
      /* בדיקת קובץ גיבוי לפני שחזור. מחזיר תקציר או זורק שגיאה */
      inspect(obj) {
        if (!obj || typeof obj !== 'object' || obj.__app !== APP_ID) throw new Error('הקובץ אינו גיבוי של מערכת ועדת החינוך');
        if (!Array.isArray(obj.users) || !Array.isArray(obj.decisions)) throw new Error('קובץ הגיבוי פגום או חסר');
        return { mode: obj.__mode === 'real' ? 'real' : 'demo', exportedAt: obj.__exportedAt, decisions: obj.decisions.length, meetings: (obj.meetings || []).length, users: obj.users.length };
      },
      importData(obj) {
        this.inspect(obj);
        const data = normalize(clone(obj));
        delete data.__app; delete data.__exportedAt;
        migrateNumbering(data);
        if (!storage.set(DEMO_DB_KEY, data)) throw new Error('לא ניתן לשמור בדפדפן. ייתכן שהאחסון מלא או חסום');
      },
      /* ---- הוספת חומרים מקובץ (בלי למחוק דבר) ----
         מבנה הקובץ: { __app, __kind:'materials', __title, upsert:{אוסף:[...]}, add:{אוסף:[...]} }
         upsert = עדכון לפי מזהה או הוספה (למשל ערכי היסוד)
         add    = הוספה בלבד; פריט שכבר קיים (אותו מזהה) מדולג, כך שייבוא חוזר לא יוצר כפילויות */
      inspectMaterials(obj) {
        if (!obj || typeof obj !== 'object' || obj.__app !== APP_ID || obj.__kind !== 'materials') throw new Error('הקובץ אינו קובץ חומרים של מערכת ועדת החינוך');
        const counts = {};
        ['upsert', 'add'].forEach((part) => Object.keys(obj[part] || {}).forEach((k) => {
          if (!COLLECTIONS.includes(k) || !Array.isArray(obj[part][k])) throw new Error('הקובץ פגום: אוסף לא מוכר (' + k + ')');
          const existing = obj[part][k].filter((x) => db[k].some((y) => y.id === x.id)).length;
          counts[k] = { total: obj[part][k].length, existing: part === 'add' ? existing : 0 };
        }));
        return { title: obj.__title || '', counts };
      },
      mergeMaterials(obj) {
        if (db.__mode !== 'real') throw new Error('אפשר להוסיף חומרים רק במצב נתונים אמיתיים');
        this.inspectMaterials(obj);
        const src = clone(obj);
        const chair = db.users.find((u) => u.role === 'chair');
        const fixUser = (x) => { if (x.userId === '__chair__' && chair) x.userId = chair.id; return x; };
        const result = {};
        Object.keys(src.upsert || {}).forEach((k) => {
          src.upsert[k].forEach((item) => {
            const i = db[k].findIndex((x) => x.id === item.id);
            if (i >= 0) db[k][i] = Object.assign({}, db[k][i], item); else db[k].push(item);
          });
          result[k] = { added: src.upsert[k].length, skipped: 0 };
        });
        const renumbered = [];
        Object.keys(src.add || {}).forEach((k) => {
          let added = 0, skipped = 0;
          const fresh = src.add[k].filter((item) => !db[k].some((x) => x.id === item.id));
          skipped = src.add[k].length - fresh.length;
          /* החלטות מקבלות את המספרים הרצים הבאים, לפי סדר התאריכים שלהן */
          if (k === 'decisions') {
            let max = db.decisions.reduce((m, x) => Math.max(m, parseInt(x.number, 10) || 0), 0);
            fresh.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')))
              .forEach((item) => { max++; item.number = String(max).padStart(3, '0'); });
          }
          fresh.forEach((item) => { db[k].push(fixUser(item)); added++; });
          result[k] = { added, skipped };
        });
        db.activity.push({ id: 'ac' + Date.now().toString(36), type: 'document', action: 'נוספו חומרים מקובץ: ' + (src.__title || ''), refId: src.__activityRef || '', userId: chair ? chair.id : '', at: new Date().toISOString().slice(0, 19) });
        db.__updatedAt = new Date().toISOString();
        if (!storage.set(DEMO_DB_KEY, db)) throw new Error('לא ניתן לשמור בדפדפן. ייתכן שהאחסון מלא או חסום');
        return { result, renumbered };
      },
      startReal(chair) {
        const data = { __version: DEMO_DB_VERSION, __mode: 'real', __startedAt: new Date().toISOString() };
        COLLECTIONS.forEach((k) => { data[k] = STRUCTURE.includes(k) ? clone(A.data.mock[k]) : []; });
        data.users = [{ id: 'u1', displayName: chair.displayName, username: chair.username, role: 'chair', title: 'יו״ר ועדת החינוך', active: true, createdAt: new Date().toISOString(), passwordStatus: 'initial_pending' }];
        if (!storage.set(DEMO_DB_KEY, data)) throw new Error('לא ניתן לשמור בדפדפן. ייתכן שהאחסון מלא או חסום');
        storage.set('alonim.userId', 'u1');
      }
    };
  }

  function createMockRepositories(db, opts) {
    let warned = false;
    const readOnly = !!(opts && opts.readOnly);
    const persist = () => {
      if (readOnly) return; /* עותק לצפייה – לא נוגעים באחסון של הדפדפן */
      db.__updatedAt = new Date().toISOString();
      if (!storage.set(DEMO_DB_KEY, db) && !warned && A.ui && A.ui.toast) {
        warned = true;
        A.ui.toast('השמירה בדפדפן נכשלה. מומלץ לגבות לקובץ עכשיו', 'error');
      }
    };
    const delay = (v) => new Promise((res) => setTimeout(() => res(clone(v)), 60));
    const notFound = () => Promise.reject(Object.assign(new Error('הרשומה לא נמצאה'), { code: 'NOT_FOUND' }));
    const byId = (list, id) => list.find((x) => x.id === id) || null;
    const newId = (prefix) => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

    const collection = (key, prefix) => ({
      list: () => delay(db[key]),
      get: (id) => delay(byId(db[key], id)),
      create(data) {
        const item = Object.assign({}, clone(data), { id: newId(prefix) });
        db[key].push(item);
        persist();
        return delay(item);
      },
      update(id, patch) {
        const i = db[key].findIndex((x) => x.id === id);
        if (i < 0) return notFound();
        db[key][i] = Object.assign({}, db[key][i], clone(patch), { id });
        persist();
        return delay(db[key][i]);
      },
      remove(id) {
        const i = db[key].findIndex((x) => x.id === id);
        if (i < 0) return notFound();
        db[key].splice(i, 1);
        persist();
        return delay(true);
      }
    });

    return {
      users: collection('users', 'u'),
      values: collection('values', 'v'),
      policySections: collection('policySections', 'ps'),
      meetings: collection('meetings', 'mt'),
      protocols: collection('protocols', 'pr'),
      protocolComments: collection('protocolComments', 'pcm'),
      decisions: collection('decisions', 'd'),
      decisionComments: collection('decisionComments', 'c'),
      workProcesses: collection('workProcesses', 'wp'),
      workTasks: collection('workTasks', 't'),
      workChanges: collection('workChanges', 'wc'),
      documents: collection('documents', 'doc'),
      documentTopics: collection('documentTopics', 'tp'),
      procedures: collection('procedures', 'pc'),
      activity: collection('activity', 'ac'),
      notifications: collection('notifications', 'n'),
      /* איפוס נתוני ההדגמה למצב ההתחלתי */
      resetDemo() { try { localStorage.removeItem(DEMO_DB_KEY); } catch (e) { /* ignore */ } }
    };
  }

  /* מימוש עתידי מול שרת מאובטח (לא פעיל בפרוטוטייפ).
     השרת אחראי לבדיקת הרשאות ולרישום audit log. */
  /* ---------------- שרת (api) ----------------
     כל הנתונים נטענים בקריאה אחת ונשמרים בזיכרון לזמן קצר; כל שינוי נשלח מיד לשרת.
     ההרשאות נבדקות בשרת. */
  async function apiReq(baseUrl, method, path, body) {
    const r = await fetch(baseUrl + path, {
      method, credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined
    });
    let data = null;
    if (r.status !== 204) { try { data = await r.json(); } catch (e) { data = null; } }
    if (!r.ok) {
      if (r.status === 401 && !/^\/auth\/login|^\/setup/.test(path)) document.dispatchEvent(new CustomEvent('alonim:unauthorized'));
      throw Object.assign(new Error((data && data.error) || 'שגיאה בתקשורת עם השרת (קוד ' + r.status + ')'), { code: r.status === 403 ? 'FORBIDDEN' : r.status === 401 ? 'UNAUTHORIZED' : 'HTTP', status: r.status });
    }
    return data;
  }

  function createApiRepositories(baseUrl) {
    const req = (method, path, body) => apiReq(baseUrl, method, path, body);
    let cache = null, loadedAt = 0, loading = null;
    const ensure = (force) => {
      if (cache && !force && Date.now() - loadedAt < 20000) return Promise.resolve(cache);
      if (!loading) loading = req('GET', '/data').then((d) => { cache = d; loadedAt = Date.now(); loading = null; return d; }, (e) => { loading = null; throw e; });
      return loading;
    };
    const collection = (path, name) => ({
      list: async () => clone((await ensure())[name] || []),
      get: async (id) => clone(((await ensure())[name] || []).find((x) => x.id === id) || null),
      async create(data) {
        const item = await req('POST', '/data/' + path, data);
        (await ensure())[name].push(item);
        return clone(item);
      },
      async update(id, patch) {
        const item = await req('PATCH', '/data/' + path + '/' + encodeURIComponent(id), patch);
        const list = (await ensure())[name]; const i = list.findIndex((x) => x.id === id);
        if (i >= 0) list[i] = item; else list.push(item);
        return clone(item);
      },
      async remove(id) {
        await req('DELETE', '/data/' + path + '/' + encodeURIComponent(id));
        const c = await ensure(); c[name] = c[name].filter((x) => x.id !== id);
        return true;
      }
    });
    return {
      users: collection('users', 'users'), values: collection('values', 'values'), policySections: collection('policy-sections', 'policySections'),
      meetings: collection('meetings', 'meetings'), protocols: collection('protocols', 'protocols'), protocolComments: collection('protocol-comments', 'protocolComments'),
      decisions: collection('decisions', 'decisions'), decisionComments: collection('decision-comments', 'decisionComments'),
      workProcesses: collection('work-processes', 'workProcesses'), workTasks: collection('work-tasks', 'workTasks'), workChanges: collection('work-changes', 'workChanges'),
      documents: collection('documents', 'documents'), documentTopics: collection('document-topics', 'documentTopics'),
      procedures: collection('procedures', 'procedures'), activity: collection('activity', 'activity'), notifications: collection('notifications', 'notifications'),
      refresh: () => ensure(true),
      resetDemo() {}
    };
  }

  /* פעולות התחברות וניהול מול השרת */
  function createServerApi(baseUrl) {
    const req = (method, path, body) => apiReq(baseUrl, method, path, body);
    return {
      setupStatus: () => req('GET', '/setup/status'),
      setupInit: (code, data, password) => req('POST', '/setup/init', { code, data, password }),
      me: () => req('GET', '/auth/me'),
      login: (username, password, remember) => req('POST', '/auth/login', { username, password, remember }),
      logout: () => req('POST', '/auth/logout', {}),
      changePassword: (current, next) => req('POST', '/auth/password', { current, next }),
      resetPassword: (userId) => req('POST', '/admin/reset-password', { userId }),
      sharedStatus: () => req('GET', '/admin/shared-password'),
      setShared: (password) => req('POST', '/admin/shared-password', { password }),
      clearShared: () => req('DELETE', '/admin/shared-password'),
      exportAll: () => req('GET', '/export')
    };
  }

  if (window.ALONIM_SNAPSHOT) {
    /* עותק לצפייה: קובץ HTML אחד שהיו״ר הפיקה לנציגים. הנתונים מוטמעים בקובץ,
       נטענים לזיכרון בלבד ולא נשמרים בדפדפן. הצופה רואה הכל, בלי עריכה. */
    const db = normalize(clone(window.ALONIM_SNAPSHOT));
    migrateNumbering(db);
    db.__mode = 'snapshot';
    db.users = db.users.concat([{ id: 'viewer', displayName: 'צפייה בלבד', username: 'viewer', role: 'viewer', title: 'עותק לצפייה', active: true, createdAt: '' }]);
    A.repos = createMockRepositories(db, { readOnly: true });
    A.repos.data = createDataAdmin(db);
    A.config.mode = 'snapshot';
    A.config.snapshotAt = window.ALONIM_SNAPSHOT.__snapshotAt || '';
    A.config.demoToday = A.config.snapshotAt ? A.config.snapshotAt.slice(0, 10) : todayIso();
  } else if (A.config.dataSource === 'api') {
    A.repos = createApiRepositories(A.config.apiBaseUrl);
    A.repos.server = createServerApi(A.config.apiBaseUrl);
    A.config.mode = 'server';
    A.config.demoToday = todayIso();
  } else {
    const db = loadDemoDb();
    A.repos = createMockRepositories(db);
    A.repos.data = createDataAdmin(db);
    /* במצב נתונים אמיתיים – "היום" הוא התאריך האמיתי, לא תאריך ההדגמה */
    A.config.mode = A.repos.data.mode();
    if (A.config.mode === 'real') A.config.demoToday = todayIso();
  }
})(window.Alonim);
