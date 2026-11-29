/* ==========================================================
   Work plan service – תוכנית עבודה שנתית (סעיף 12 באפיון)
   - ציר ספטמבר–ספטמבר, משימות לפי תהליכים
   - עריכה ליו״ר בלבד; צפייה לכולם
   - כל שינוי נרשם בהיסטוריה: מי, מתי, ערך קודם וחדש
   - אין קישור לישיבות או לסדר היום
   ========================================================== */
(function (A) {
  'use strict';
  const R = A.repos;
  const F = A.core.format;
  const SP = A.services.support;
  const S = A.domain.TASK_STATUS;
  const norm = A.services.search.normalize;
  const DAY = 86400000;

  const yearStart = () => F.parse(A.config.workYear.start);
  const yearEnd = () => F.parse(A.config.workYear.end);
  const totalDays = () => Math.round((yearEnd() - yearStart()) / DAY) + 1;
  /* מיקום באחוזים על ציר השנה (0 = 1 בספטמבר) */
  const pos = (iso) => Math.min(100, Math.max(0, (Math.round((F.parse(iso) - yearStart()) / DAY) / totalDays()) * 100));
  const range = (t) => F.dateShort(t.start) + (t.end !== t.start ? ' – ' + F.dateShort(t.end) : '');
  const progressOf = (t) => (t.status === 'done' ? 100 : t.status === 'cancelled' ? 0 : t.progress || 0);
  const avg = (arr) => (arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0);

  function months() {
    const s = yearStart();
    return Array.from({ length: 12 }, (_, i) => {
      const from = new Date(s.getFullYear(), s.getMonth() + i, 1);
      const to = new Date(s.getFullYear(), s.getMonth() + i + 1, 0);
      const iso = SP.isoDate(from);
      return { iso, label: F.monthShort(iso), year: from.getFullYear(), showYear: i === 0 || from.getMonth() === 0, start: pos(iso), width: pos(SP.isoDate(to)) - pos(iso) + (100 / totalDays()) };
    });
  }

  const FIELDS = [
    { key: 'name', label: 'שם המשימה', fmt: (t) => t.name },
    { key: 'processId', label: 'תהליך', fmt: (t, ctx) => (ctx.processes.find((p) => p.id === t.processId) || {}).name || '' },
    { key: 'ownerId', label: 'אחראי', fmt: (t, ctx) => (ctx.users.find((u) => u.id === t.ownerId) || {}).displayName || '' },
    { key: 'dates', label: 'מועד', fmt: (t) => range(t) },
    { key: 'status', label: 'סטטוס', fmt: (t) => S[t.status].label },
    { key: 'progress', label: 'התקדמות', fmt: (t) => progressOf(t) + '%' },
    { key: 'description', label: 'תיאור', fmt: (t) => t.description || '' }
  ];

  async function record(task, type, field, label, from, to) {
    await R.workChanges.create({ taskId: task.id, taskName: task.name, userId: A.services.session.currentUser().id, at: SP.nowStamp(), type, field, label, from, to });
  }

  A.services.workplan = {
    months, pos, range, progressOf,
    todayPos: () => pos(SP.isoDate(A.core.clock.today())),

    async overview(f) {
      f = f || {};
      const [processes, tasks, users] = await Promise.all([R.workProcesses.list(), R.workTasks.list(), R.users.list()]);
      const today = A.core.clock.today();
      const term = norm(f.q || '').trim();
      const enrich = (t) => ({
        ...t, progress: progressOf(t), range: range(t),
        ownerName: (users.find((u) => u.id === t.ownerId) || {}).displayName || '',
        overdue: t.status !== 'done' && t.status !== 'cancelled' && F.daysBetween(t.end, today) > 0,
        left: pos(t.start), width: Math.max(pos(t.end) - pos(t.start) + 100 / totalDays(), 0.6),
        milestone: t.start === t.end
      });
      const all = tasks.map(enrich);
      const visible = all.filter((t) =>
        (!f.processId || t.processId === f.processId) &&
        (!f.status || t.status === f.status) &&
        (!f.ownerId || t.ownerId === f.ownerId) &&
        (!term || [t.name, t.description, t.ownerName].some((s) => norm(s).includes(term))));
      const active = all.filter((t) => t.status !== 'cancelled');
      const counts = {};
      Object.keys(S).forEach((k) => { counts[k] = all.filter((t) => t.status === k).length; });
      return {
        months: months(),
        processes: processes.slice().sort((a, b) => a.order - b.order).map((p) => {
          const pt = active.filter((t) => t.processId === p.id);
          return {
            ...p, progress: avg(pt.map((t) => t.progress)), total: pt.length, done: pt.filter((t) => t.status === 'done').length,
            tasks: visible.filter((t) => t.processId === p.id).sort((a, b) => a.start.localeCompare(b.start))
          };
        }).filter((p) => !f.processId || p.id === f.processId),
        stats: {
          total: active.length, progress: avg(active.map((t) => t.progress)), counts,
          addedLater: all.filter((t) => t.addedLater).length,
          overdue: all.filter((t) => t.overdue).length
        },
        visibleCount: visible.length,
        users: users.filter((u) => u.active)
      };
    },

    async getTask(id) {
      const [t, processes, users, changes] = await Promise.all([R.workTasks.get(id), R.workProcesses.list(), R.users.list(), R.workChanges.list()]);
      if (!t) return null;
      const user = (uid) => (users.find((u) => u.id === uid) || {}).displayName || 'משתמש לא ידוע';
      return {
        ...t, progress: progressOf(t), range: range(t),
        process: processes.find((p) => p.id === t.processId),
        ownerName: user(t.ownerId),
        history: changes.filter((c) => c.taskId === id).sort((a, b) => b.at.localeCompare(a.at)).map((c) => ({ ...c, userName: user(c.userId), when: F.relative(c.at) }))
      };
    },

    async recentChanges(limit) {
      const [changes, users] = await Promise.all([R.workChanges.list(), R.users.list()]);
      return changes.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit || 1000).map((c) => ({
        ...c, userName: (users.find((u) => u.id === c.userId) || {}).displayName || '', when: F.relative(c.at)
      }));
    },

    validate(input) {
      const e = {};
      if (!input.name || !input.name.trim()) e.name = 'יש להזין שם למשימה';
      if (!input.processId) e.processId = 'יש לבחור תהליך';
      if (!input.ownerId) e.ownerId = 'יש לבחור אחראי';
      if (!input.start) e.start = 'יש לבחור תאריך התחלה';
      if (!input.end) e.end = 'יש לבחור תאריך סיום';
      else if (input.start && input.end < input.start) e.end = 'תאריך הסיום מוקדם מתאריך ההתחלה';
      else if (input.start && (input.start < A.config.workYear.start || input.end > A.config.workYear.end)) e.end = 'המועד צריך להיות בתוך שנת הפעילות (' + A.config.workYear.label + ')';
      const p = Number(input.progress);
      if (Number.isNaN(p) || p < 0 || p > 100) e.progress = 'התקדמות בין 0 ל-100';
      return e;
    },

    async saveTask(input, id) {
      SP.ensure('workplan.manage');
      const errors = this.validate(input);
      if (Object.keys(errors).length) throw SP.validationError(errors);
      const data = {
        name: input.name.trim(), processId: input.processId, ownerId: input.ownerId, start: input.start, end: input.end,
        status: input.status, progress: input.status === 'done' ? 100 : Math.round(Number(input.progress)), description: (input.description || '').trim()
      };
      const [processes, users] = await Promise.all([R.workProcesses.list(), R.users.list()]);
      const ctx = { processes, users };

      if (!id) {
        const stamp = SP.nowStamp();
        const saved = await R.workTasks.create(Object.assign(data, { createdAt: stamp, addedLater: stamp.slice(0, 10) > A.config.workYear.planApprovedAt }));
        await record(saved, 'created', 'created', 'משימה חדשה', '', range(saved));
        await SP.logActivity('task', 'משימה נוספה לתוכנית העבודה', saved.id);
        return saved;
      }
      const before = await R.workTasks.get(id);
      const after = Object.assign({}, before, data);
      const changed = [];
      for (const f of FIELDS) {
        const a = f.fmt(before, ctx), b = f.fmt(after, ctx);
        if (a !== b) changed.push({ f, a, b });
      }
      if (!changed.length) return before;
      const saved = await R.workTasks.update(id, data);
      for (const c of changed) await record(saved, 'updated', c.f.key, c.f.label, c.a, c.b);
      const statusChange = changed.find((c) => c.f.key === 'status');
      await SP.logActivity('task', statusChange ? 'סטטוס משימה עודכן ל״' + statusChange.b + '״' : 'משימה עודכנה', id);
      return saved;
    },

    async deleteTask(id) {
      SP.ensure('workplan.manage');
      const t = await R.workTasks.get(id);
      await R.workTasks.remove(id);
      await record(t, 'deleted', 'deleted', 'משימה נמחקה', range(t), '');
      await SP.logActivity('task', 'משימה נמחקה: ' + t.name, id);
    },

    async addProcess(name) {
      SP.ensure('workplan.manage');
      const clean = String(name || '').trim();
      if (!clean) throw SP.validationError({ name: 'יש להזין שם לתהליך' });
      const list = await R.workProcesses.list();
      if (list.some((p) => norm(p.name) === norm(clean))) throw SP.validationError({ name: 'תהליך בשם זה כבר קיים' });
      return R.workProcesses.create({ name: clean, order: list.length + 1 });
    },

    /* ייצוא ל-Excel (CSV עם BOM לעברית) */
    toCsv(model) {
      const cell = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
      const head = ['תהליך', 'משימה', 'אחראי', 'התחלה', 'סיום', 'סטטוס', 'התקדמות', 'נוספה במהלך השנה', 'תיאור'];
      const rows = [];
      model.processes.forEach((p) => p.tasks.forEach((t) => rows.push([p.name, t.name, t.ownerName, F.dateShort(t.start), F.dateShort(t.end), S[t.status].label, t.progress + '%', t.addedLater ? 'כן' : '', t.description])));
      return '﻿' + [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
    }
  };
})(window.Alonim);
