/* ==========================================================
   Admin service – ניהול משתמשים ויומן פעולות (סעיפים 4, 5, 21 באפיון)
   - היו״ר יכולה לתת הרשאת ניהול (role 'admin') למשתמש נוסף, למשל מנהלת הקהילה.
     מנהל/ת מערכת מקבל/ת את כל הרשאות היו״ר. שאר המשתמשים הם חברי ועדה
   - אין הרשמה עצמית
   - בפרוטוטייפ לא נשמרות סיסמאות בשום צורה. איפוס סיסמה רק נרשם;
     בגרסת השרת תיווצר סיסמה זמנית חד-פעמית שתימסר באופן אישי.
   ========================================================== */
(function (A) {
  'use strict';
  const R = A.repos;
  const F = A.core.format;
  const SP = A.services.support;
  const norm = A.services.search.normalize;

  const me = () => A.services.session.currentUser();
  const refreshSession = () => A.services.session.init();
  const ROLE_ORDER = (u) => ({ chair: 0, admin: 1 }[u.role] ?? 2);

  A.services.users = {
    async list(f) {
      const users = await R.users.list();
      const term = norm((f && f.q) || '').trim();
      return users
        .filter((u) => !f || !f.status || (f.status === 'active' ? u.active : !u.active))
        .filter((u) => !term || [u.displayName, u.username, u.title].some((s) => norm(s).includes(term)))
        .sort((a, b) => ROLE_ORDER(a) - ROLE_ORDER(b) || Number(b.active) - Number(a.active) || a.displayName.localeCompare(b.displayName, 'he'));
    },

    validate(input, id, all) {
      const e = {};
      if (!input.displayName || !input.displayName.trim()) e.displayName = 'יש להזין שם מלא';
      const un = String(input.username || '').trim().toLowerCase();
      if (!un) e.username = 'יש להזין שם משתמש';
      else if (!/^[a-z0-9._-]{3,30}$/.test(un)) e.username = 'שם משתמש: 3–30 תווים באנגלית, ספרות, נקודה, מקף או קו תחתון';
      else if (all.some((u) => u.username.toLowerCase() === un && u.id !== id)) e.username = 'שם המשתמש כבר קיים במערכת';
      if (!input.title || !input.title.trim()) e.title = 'יש להזין תפקיד (לדוגמה: חבר ועדה, מנהלת גיל רך)';
      if (input.role && !['member', 'admin'].includes(input.role)) e.role = 'יש לבחור הרשאה';
      return e;
    },

    async save(input, id) {
      SP.ensure('users.manage');
      const all = await R.users.list();
      const errors = this.validate(input, id, all);
      if (Object.keys(errors).length) throw SP.validationError(errors);
      const data = { displayName: input.displayName.trim(), username: input.username.trim().toLowerCase(), title: input.title.trim() };
      const role = input.role === 'admin' ? 'admin' : 'member';
      let saved;
      if (id) {
        const before = await R.users.get(id);
        /* תפקיד היו״ר והתפקיד של המשתמש/ת המחובר/ת לא משתנים מכאן */
        const roleChanged = before.role !== 'chair' && id !== me().id && input.role && before.role !== role;
        if (roleChanged) data.role = role;
        saved = await R.users.update(id, data);
        await SP.logActivity('user', roleChanged ? (role === 'admin' ? 'ניתנה הרשאת ניהול' : 'הוסרה הרשאת ניהול') : 'פרטי משתמש עודכנו', id);
      } else {
        saved = await R.users.create(Object.assign(data, { role, active: true, createdAt: SP.nowStamp(), passwordStatus: 'initial_pending' }));
        await SP.logActivity('user', role === 'admin' ? 'משתמש נוצר עם הרשאת ניהול' : 'משתמש נוצר', saved.id);
        /* בשרת: סיסמה זמנית ראשונה למשתמש החדש */
        if (A.config.mode === 'server') {
          const r = await A.repos.server.resetPassword(saved.id);
          saved.tempPassword = r.shared ? { shared: true } : r.tempPassword;
          await R.refresh();
        }
      }
      await refreshSession();
      return saved;
    },

    async setActive(id, active) {
      SP.ensure('users.manage');
      if (id === me().id) throw new Error('לא ניתן להשבית את המשתמש שלך');
      const u = await R.users.get(id);
      if (u.role === 'chair') throw new Error('לא ניתן להשבית את מנהלת המערכת');
      await R.users.update(id, { active, deactivatedAt: active ? null : SP.nowStamp() });
      await SP.logActivity('user', active ? 'גישת משתמש הוחזרה' : 'גישת משתמש הוסרה', id);
      await refreshSession();
    },

    /* בשרת: נוצרת סיסמה זמנית חד-פעמית ומוחזרת להצגה ליו״ר. בפרוטוטייפ רק נרשם. */
    async resetPassword(id) {
      SP.ensure('users.manage');
      let temp = null;
      if (A.config.mode === 'server') {
        const r = await A.repos.server.resetPassword(id);
        temp = r.shared ? { shared: true } : r.tempPassword;
        await R.refresh();
      } else {
        await R.users.update(id, { passwordStatus: 'reset_pending', passwordResetAt: SP.nowStamp() });
      }
      await SP.logActivity('user', 'איפוס סיסמה', id);
      return temp;
    }
  };

  /* סיסמה משותפת לכל מי שאינו יו״ר (בשרת בלבד) */
  A.services.users.shared = {
    status: () => A.repos.server.sharedStatus(),
    async set(pw) {
      SP.ensure('users.manage');
      const r = await A.repos.server.setShared(pw);
      await R.refresh();
      await SP.logActivity('user', 'הוגדרה סיסמה משותפת לחברי הוועדה', me().id);
      return r;
    },
    async clear() {
      SP.ensure('users.manage');
      await A.repos.server.clearShared();
      await SP.logActivity('user', 'בוטלה הסיסמה המשותפת למשתמשים חדשים', me().id);
    }
  };

  /* ---------------- Audit log ---------------- */
  const TYPES = {
    decision: 'החלטות', comment: 'הערות', protocol: 'פרוטוקולים', agenda: 'ישיבות', policy: 'מדיניות',
    task: 'תוכנית עבודה', document: 'מסמכים ונהלים', user: 'משתמשים'
  };

  A.services.audit = {
    TYPES,
    async list(f) {
      f = f || {};
      const [activity, users, decisions, protocols, meetings, policy, tasks, documents, procedures] = await Promise.all([
        R.activity.list(), R.users.list(), R.decisions.list(), R.protocols.list(), R.meetings.list(),
        R.policySections.list(), R.workTasks.list(), R.documents.list(), R.procedures.list()
      ]);
      const pick = (list, id, key) => ((list.find((x) => x.id === id) || {})[key || 'title'] || '');
      const ref = (a) => {
        switch (a.type) {
          case 'decision': case 'comment': { const d = decisions.find((x) => x.id === a.refId); return d ? d.number + ' · ' + d.title : ''; }
          case 'protocol': return pick(protocols, a.refId);
          case 'agenda': return pick(meetings, a.refId);
          case 'policy': return pick(policy, a.refId);
          case 'task': return pick(tasks, a.refId, 'name');
          case 'document': return pick(documents, a.refId, 'name') || pick(procedures, a.refId);
          case 'user': return pick(users, a.refId, 'displayName');
          default: return '';
        }
      };
      return activity
        .filter((a) => (!f.type || a.type === f.type) && (!f.userId || a.userId === f.userId))
        .sort((a, b) => b.at.localeCompare(a.at))
        .map((a) => ({
          ...a, typeLabel: TYPES[a.type] || a.type, refTitle: ref(a) || '(פריט שנמחק)',
          userName: pick(users, a.userId, 'displayName'),
          date: F.dateShort(a.at), time: a.at.length > 10 ? a.at.slice(11, 16) : ''
        }));
    },
    toCsv(rows) {
      const cell = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
      return '﻿' + [['תאריך', 'שעה', 'משתמש', 'תחום', 'פעולה', 'פריט']].concat(rows.map((r) => [r.date, r.time, r.userName, r.typeLabel, r.action, r.refTitle]))
        .map((r) => r.map(cell).join(',')).join('\r\n');
    }
  };
})(window.Alonim);
