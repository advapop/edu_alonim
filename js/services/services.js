/* ==========================================================
   Services – לוגיקה עסקית. מקבלים נתונים מה-repositories
   ומחזירים מודלים מוכנים לתצוגה. אין כאן HTML.
   ========================================================== */
(function (A) {
  'use strict';
  const R = A.repos;
  const F = A.core.format;
  const store = A.core.store;
  const can = A.domain.permissions.can;

  /* ---------- session ---------- */
  let usersCache = [];
  A.services.session = {
    async init() { usersCache = await R.users.list(); },
    users: () => usersCache,
    currentUser() {
      /* בעותק לצפייה תמיד צופה, בלי לכתוב לאחסון הדפדפן */
      if (A.config.mode === 'snapshot') return usersCache.find((u) => u.id === 'viewer');
      /* בשרת: המשתמש שהתחבר */
      if (A.config.mode === 'server') return usersCache.find((u) => u.id === (A.config.me || {}).id) || A.config.me;
      const id = store.get().currentUserId;
      return usersCache.find((u) => u.id === id) || usersCache[0];
    },
    /* מתג הדגמה בלבד: מעבר בין תפקידים לבדיקת הרשאות */
    switchTo(userId) { if (A.config.mode !== 'server') store.set({ currentUserId: userId }); },
    can(action) { return can(this.currentUser(), action); }
  };

  /* ---------- work plan helpers ---------- */
  const taskProgress = (t) => (t.status === 'done' ? 100 : t.status === 'cancelled' ? 0 : t.progress);
  const avg = (arr) => (arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0);

  /* ---------- dashboard ---------- */
  A.services.dashboard = {
    async getHomeModel(user) {
      const [meetings, allProtocols, decisions, comments, values, processes, tasks, activity, documents, policy, protocolComments] = await Promise.all([
        R.meetings.list(), R.protocols.list(), R.decisions.list(), R.decisionComments.list(), R.values.list(),
        R.workProcesses.list(), R.workTasks.list(), R.activity.list(), R.documents.list(), R.policySections.list(), R.protocolComments.list()
      ]);
      /* טיוטות פרוטוקול גלויות ליו״ר בלבד */
      const visibleAll = allProtocols
        .filter((p) => !p.archived && (p.status !== 'draft' || can(user, 'protocol.edit')))
        .map((p) => ({ ...p, openComments: protocolComments.filter((c) => c.protocolId === p.id && c.status === 'open').length }));
      /* ספירות ורשימות – לפי הפרוטוקול הפנימי בלבד, כדי לא לספור ישיבה פעמיים */
      const protocols = visibleAll.filter((p) => A.domain.protocolKind(p) === 'internal');
      const users = A.services.session.users();
      const today = A.core.clock.today();
      const userName = (id) => (users.find((u) => u.id === id) || {}).displayName || '';

      /* next meeting */
      const upcoming = meetings.filter((m) => F.daysBetween(today, m.date) >= 0).sort((a, b) => a.date.localeCompare(b.date));
      const nextMeeting = upcoming[0] || null;

      /* work plan */
      const activeTasks = tasks.filter((t) => t.status !== 'cancelled');
      const statusCounts = { done: 0, in_progress: 0, planned: 0, delayed: 0 };
      activeTasks.forEach((t) => { if (statusCounts[t.status] != null) statusCounts[t.status]++; });
      const overallProgress = avg(activeTasks.map(taskProgress));
      const processRows = processes.sort((a, b) => a.order - b.order).map((p) => {
        const pt = activeTasks.filter((t) => t.processId === p.id);
        return {
          id: p.id, name: p.name, progress: avg(pt.map(taskProgress)),
          total: pt.length, done: pt.filter((t) => t.status === 'done').length,
          hasDelay: pt.some((t) => t.status === 'delayed')
        };
      });
      const upcomingTasks = activeTasks
        .filter((t) => t.status !== 'done' && F.daysBetween(today, t.start) <= 45)
        .sort((a, b) => (a.status === 'delayed' ? -1 : 0) - (b.status === 'delayed' ? -1 : 0) || a.end.localeCompare(b.end))
        .slice(0, 5)
        .map((t) => ({
          ...t, ownerName: userName(t.ownerId),
          processName: (processes.find((p) => p.id === t.processId) || {}).name,
          overdue: F.daysBetween(today, t.end) < 0
        }));

      /* protocols & decisions */
      const recentProtocols = protocols.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4)
        .map((p) => ({ ...p, meeting: meetings.find((m) => m.id === p.meetingId) }));
      const valueName = (id) => (values.find((v) => v.id === id) || {}).name;
      const recentDecisions = decisions.slice().sort((a, b) => (parseInt(b.number, 10) || 0) - (parseInt(a.number, 10) || 0)).slice(0, 4)
        .map((d) => ({
          ...d, valueNames: d.valueIds.map(valueName),
          commentCount: comments.filter((c) => c.decisionId === d.id).length
        }));
      const year = String(today.getFullYear());
      const decisionsThisYear = decisions.filter((d) => String(d.date || '').slice(0, 4) === year);
      const lastHeld = meetings.filter((m) => F.daysBetween(m.date, today) > 0).sort((a, b) => b.date.localeCompare(a.date))[0];
      const lastHeldProtocol = lastHeld && protocols.find((p) => p.meetingId === lastHeld.id);
      const decisionsLastMeeting = lastHeldProtocol ? decisions.filter((d) => d.protocolId === lastHeldProtocol.id).length : 0;

      const valuesChart = values.map((v) => ({ id: v.id, name: v.name, count: decisions.filter((d) => d.valueIds.includes(v.id)).length, href: '#/decisions?value=' + v.id }));

      /* pending for me – לפי תפקיד */
      const pending = [];
      /* מסמכים בבדיקה – גם פנימיים וגם גרסאות לפרסום */
      const openProtocols = visibleAll.filter((p) => p.status === 'comments');
      if (can(user, 'protocol.edit')) {
        if (comments.length) {
          const nums = [...new Set(comments.map((c) => (decisions.find((d) => d.id === c.decisionId) || {}).number))];
          pending.push({ icon: 'message', title: comments.length + ' הערות חברים על החלטות', meta: 'להבאה לדיון · החלטות ' + nums.join(', '), href: '#/decisions', attention: true });
        }
        openProtocols.forEach((p) => pending.push({ icon: 'file', title: p.openComments + ' הערות לטיוטת ' + p.title.replace('פרוטוקול ישיבה – ', 'פרוטוקול '), meta: 'תקופת הערות עד ' + F.dayMonth(p.commentsUntil), href: '#/protocols/' + p.id }));
        tasks.filter((t) => t.status === 'delayed').forEach((t) => pending.push({ icon: 'alert', title: 'משימה שנדחתה: ' + t.name, meta: 'מועד מתוכנן ' + F.dayMonth(t.end) + ' · ' + userName(t.ownerId), href: '#/workplan', attention: true }));
        policy.filter((p) => p.status === 'draft' || p.draft).forEach((p) => pending.push({ icon: 'layers', title: (p.draft ? 'טיוטת שינוי למדיניות: ' : 'טיוטת מדיניות: ') + p.title, meta: 'ממתינה להבאה לאישור הוועדה', href: '#/knowledge/values/' + p.id }));
      } else {
        openProtocols.forEach((p) => pending.push({ icon: 'file', title: p.title + ' פתוח להערותיך', meta: 'ניתן להעיר עד ' + F.dayMonth(p.commentsUntil) + ' · ' + F.inDays(p.commentsUntil), href: '#/protocols/' + p.id, attention: true }));
        if (nextMeeting && nextMeeting.agendaPublishedAt) pending.push({ icon: 'calendar', title: 'סדר היום לישיבה הקרובה פורסם', meta: 'מומלץ לעיין לפני ' + F.dayMonth(nextMeeting.date), href: '#/meetings/' + nextMeeting.id });
        policy.filter((p) => p.status === 'draft' || p.draft).forEach((p) => pending.push({ icon: 'layers', title: (p.draft ? 'הצעת שינוי למדיניות לעיון: ' : 'טיוטת מדיניות לעיון: ') + p.title, meta: 'תובא לדיון בוועדה', href: '#/knowledge/values/' + p.id }));
      }

      /* activity */
      const refTitle = (a) => {
        const pick = (list, key) => ((list.find((x) => x.id === a.refId) || {})[key || 'title'] || '');
        switch (a.type) {
          case 'protocol': return pick(protocols);
          case 'agenda': return pick(meetings);
          case 'decision': case 'comment': { const d = decisions.find((x) => x.id === a.refId); return d ? d.number + ' · ' + d.title : ''; }
          case 'document': return pick(documents, 'name');
          case 'policy': return pick(policy);
          case 'task': return pick(tasks, 'name');
          case 'user': return pick(users, 'displayName');
          default: return '';
        }
      };
      const ACT_ICON = { protocol: 'file', agenda: 'calendar', decision: 'scale', comment: 'message', document: 'folder', policy: 'layers', task: 'gantt', user: 'users' };
      const recentActivity = activity.slice().sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5)
        .map((a) => ({ ...a, icon: ACT_ICON[a.type] || 'check', refTitle: refTitle(a), userName: userName(a.userId), when: F.relative(a.at) }));

      return {
        nextMeeting,
        stats: {
          decisionsThisYear: decisionsThisYear.length, decisionsLastMeeting,
          protocolsPublished: protocols.filter((p) => p.status === 'published').length,
          protocolsOpen: openProtocols.length, protocolsTotal: protocols.length,
          tasksTotal: activeTasks.length, statusCounts, overallProgress,
          openComments: comments.length
        },
        processRows, upcomingTasks, recentProtocols, recentDecisions, valuesChart, pending, recentActivity
      };
    }
  };

  /* ---------- search (מילות מפתח; חיפוש בשפה טבעית – בשלב מאוחר) ---------- */
  const norm = (s) => String(s || '').replace(/[֑-ׇ]/g, '').replace(/["״׳']/g, '').toLowerCase();
  A.services.search = {
    async query(q) {
      const term = norm(q).trim();
      if (term.length < 2) return [];
      const [decisions, protocols, meetings, documents, procedures, tasks, policy, values] = await Promise.all([
        R.decisions.list(), R.protocols.list(), R.meetings.list(), R.documents.list(), R.procedures.list(),
        R.workTasks.list(), R.policySections.list(), R.values.list()
      ]);
      const hit = (...fields) => fields.some((f) => norm(f).includes(term));
      const groups = [
        { type: 'decisions', label: 'החלטות', icon: 'scale', items: decisions.filter((d) => hit(d.number, d.title, d.text)).map((d) => ({ title: d.title, meta: d.number + ' · ' + F.dateShort(d.date), href: '#/decisions/' + d.id })) },
        { type: 'protocols', label: 'פרוטוקולים וישיבות', icon: 'file', items: [
          ...protocols.filter((p) => (p.status !== 'draft' || A.services.session.can('protocol.edit')) && hit(p.title, ...(p.sections || []).map((s) => s.heading + ' ' + s.body)))
            .map((p) => ({ title: p.title, meta: A.domain.PROTOCOL_KIND[A.domain.protocolKind(p)].short + ' · ' + A.domain.protocolStatus(p).label, href: '#/protocols/' + p.id })),
          ...meetings.filter((m) => (m.agendaPublishedAt || A.services.session.can('meeting.manage')) && m.agenda.some((a) => hit(a.title, a.details)))
            .map((m) => ({ title: m.title, meta: 'בסדר היום · ' + F.dateShort(m.date), href: '#/meetings/' + m.id }))
        ] },
        { type: 'policy', label: 'ערכים ומדיניות', icon: 'layers', items: [
          ...values.filter((v) => hit(v.name, v.description)).map((v) => ({ title: 'ערך: ' + v.name, meta: 'ערכי היסוד', href: '#/knowledge/values' })),
          ...policy.filter((p) => hit(p.title, p.body)).map((p) => ({ title: p.title, meta: p.status === 'draft' ? 'טיוטה' : 'מדיניות בתוקף', href: '#/knowledge/values/' + p.id }))
        ] },
        { type: 'procedures', label: 'נהלים והסדרים', icon: 'clipboard', items: procedures.filter((p) => hit(p.title, p.description)).map((p) => ({ title: p.title, meta: F.dateShort(p.date), href: '#/knowledge/procedures' })) },
        { type: 'documents', label: 'מסמכים', icon: 'folder', items: documents.filter((d) => hit(d.name, d.description, d.fileName)).map((d) => ({ title: d.name, meta: d.fileType + ' · ' + F.dateShort(d.uploadedAt), href: '#/knowledge/documents' })) },
        { type: 'tasks', label: 'תוכנית עבודה', icon: 'gantt', items: tasks.filter((t) => hit(t.name)).map((t) => ({ title: t.name, meta: A.domain.TASK_STATUS[t.status].label, href: '#/workplan' })) }
      ];
      return groups.filter((g) => g.items.length);
    },
    normalize: norm
  };

  /* ---------- notifications (פנימי בלבד) ---------- */
  A.services.notifications = {
    async list() {
      const read = store.get().readNotifications;
      const items = await R.notifications.list();
      return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8)
        .map((n) => ({ ...n, unread: !read.includes(n.id), when: F.relative(n.at) }));
    },
    async markAllRead() {
      const items = await R.notifications.list();
      store.set({ readNotifications: items.map((n) => n.id).slice(-200) });
    }
  };
})(window.Alonim);
