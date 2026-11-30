/* ==========================================================
   Meetings & Protocols service (סעיף 9 באפיון)
   - ישיבה: פרטים, סדר יום, פרסום סדר היום, נקודות במהלך הישיבה
   - פרוטוקול: טיוטה → פתוח להערות → אושר ופורסם
   - הערות לטיוטה מקושרות לסעיף; רק היו״ר עורכת ומחליטה
   ========================================================== */
(function (A) {
  'use strict';
  const R = A.repos;
  const F = A.core.format;
  const SP = A.services.support;
  const can = (action) => A.services.session.can(action);

  const PHASE = {
    upcoming: { label: 'מתוכננת', tone: 'progress' },
    today: { label: 'מתקיימת היום', tone: 'attention' },
    past: { label: 'התקיימה', tone: 'neutral' }
  };
  const ITEM_STATUS = {
    pending: { label: 'טרם נדון', tone: 'neutral' },
    discussed: { label: 'נדון', tone: 'success' },
    not_discussed: { label: 'לא נדון', tone: 'attention' }
  };
  function phase(m) {
    const n = F.daysBetween(A.core.clock.today(), m.date);
    return n > 0 ? 'upcoming' : n === 0 ? 'today' : 'past';
  }
  const visibleProtocol = (p) => p && (p.status !== 'draft' || can('protocol.edit'));
  const openCount = (comments, pid) => comments.filter((c) => c.protocolId === pid && c.status === 'open').length;
  const kindOf = A.domain.protocolKind;
  const isInternal = (p) => kindOf(p) === 'internal';
  /* שני המסמכים של ישיבה: פנימי וציבורי */
  const pair = (protocols, meetingId) => ({
    internal: protocols.find((x) => x.meetingId === meetingId && isInternal(x)) || null,
    public: protocols.find((x) => x.meetingId === meetingId && kindOf(x) === 'public') || null
  });

  /* שנת פעילות (ספטמבר–אוגוסט) של תאריך: "2026–2027" */
  const workYearOf = (iso) => { const d = F.parse(iso); const y = d.getFullYear(); return d.getMonth() >= 8 ? y + '–' + (y + 1) : (y - 1) + '–' + y; };

  /* גרסה שמורה של מסמך (היסטוריית שינויים). נשמרות עד 30 גרסאות אחרונות. */
  function snapshot(p, label) {
    const me = A.services.session.currentUser();
    const v = { at: SP.nowStamp(), by: me ? me.id : '', label, status: p.status, title: p.title, number: p.number || '', endTime: p.endTime || '',
      attendees: p.attendees || '', absentees: p.absentees || '', sections: JSON.parse(JSON.stringify(p.sections || [])), tasks: JSON.parse(JSON.stringify(p.tasks || [])) };
    return (p.versions || []).concat(v).slice(-30);
  }

  /* ---------------- Meetings ---------------- */
  A.services.meetings = {
    PHASE, ITEM_STATUS, phase,

    async list() {
      const [meetings, protocols, pcomments, decisions] = await Promise.all([R.meetings.list(), R.protocols.list(), R.protocolComments.list(), R.decisions.list()]);
      const items = meetings.map((m) => {
        const { internal: p, public: pub } = pair(protocols, m.id);
        return {
          ...m, phase: phase(m),
          agendaVisible: !!m.agendaPublishedAt || can('meeting.manage'),
          protocol: visibleProtocol(p) ? { ...p, openComments: openCount(pcomments, p.id) } : null,
          publicProtocol: visibleProtocol(pub) ? { ...pub, openComments: openCount(pcomments, pub.id) } : null,
          decisionsCount: p ? decisions.filter((d) => d.protocolId === p.id).length : 0
        };
      });
      return {
        upcoming: items.filter((m) => m.phase !== 'past').sort((a, b) => a.date.localeCompare(b.date)),
        past: items.filter((m) => m.phase === 'past').sort((a, b) => b.date.localeCompare(a.date))
      };
    },

    async get(id) {
      const [m, protocols, pcomments, decisions] = await Promise.all([R.meetings.get(id), R.protocols.list(), R.protocolComments.list(), R.decisions.list()]);
      if (!m) return null;
      const { internal: p, public: pub } = pair(protocols, m.id);
      return {
        ...m, phase: phase(m),
        agendaVisible: !!m.agendaPublishedAt || can('meeting.manage'),
        protocol: visibleProtocol(p) ? { ...p, openComments: openCount(pcomments, p.id) } : null,
        publicProtocol: visibleProtocol(pub) ? { ...pub, openComments: openCount(pcomments, pub.id) } : null,
        protocolExistsHidden: !!p && !visibleProtocol(p),
        decisions: p ? decisions.filter((d) => d.protocolId === p.id).sort((a, b) => (parseInt(a.number, 10) || 0) - (parseInt(b.number, 10) || 0)) : []
      };
    },

    validate(input) {
      const e = {};
      if (!input.title || !input.title.trim()) e.title = 'יש להזין שם לישיבה';
      if (!input.date || !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) e.date = 'יש לבחור תאריך';
      if (!input.time || !/^\d{2}:\d{2}$/.test(input.time)) e.time = 'יש לבחור שעה';
      return e;
    },

    async save(input, id) {
      SP.ensure('meeting.manage');
      const errors = this.validate(input);
      if (Object.keys(errors).length) throw SP.validationError(errors);
      const existing = id ? await R.meetings.get(id) : null;
      const prevItems = existing ? existing.agenda : [];
      const agenda = (input.agenda || []).filter((a) => a.title && a.title.trim()).map((a) => {
        const prev = prevItems.find((x) => x.id === a.id);
        return Object.assign({ notes: '', status: 'pending', hasDecision: false }, prev || {}, {
          id: prev ? prev.id : SP.newId('a'), title: a.title.trim(), details: (a.details || '').trim()
        });
      });
      const data = { title: input.title.trim(), date: input.date, time: input.time, location: (input.location || '').trim(), agenda };
      if (existing) {
        const saved = await R.meetings.update(id, data);
        await SP.logActivity('agenda', 'פרטי הישיבה וסדר היום עודכנו', id);
        /* עדכון לאחר פרסום – חברי הוועדה רואים את העדכון במערכת (סעיף 9.1) */
        if (existing.agendaPublishedAt) await SP.notify('עודכן סדר היום: ' + data.title, '#/meetings/' + id);
        return saved;
      }
      const saved = await R.meetings.create(Object.assign(data, { agendaPublishedAt: null }));
      await SP.logActivity('agenda', 'ישיבה חדשה נקבעה', saved.id);
      return saved;
    },

    async publishAgenda(id) {
      SP.ensure('meeting.manage');
      const m = await R.meetings.update(id, { agendaPublishedAt: SP.nowStamp() });
      await SP.logActivity('agenda', 'סדר היום פורסם', id);
      await SP.notify('סדר היום ל' + m.title + ' פורסם', '#/meetings/' + id);
      return m;
    },

    /* שמירה אוטומטית של נקודות / סטטוס נושא */
    async updateItem(meetingId, itemId, patch) {
      SP.ensure('meeting.manage');
      const m = await R.meetings.get(meetingId);
      const agenda = m.agenda.map((a) => (a.id === itemId ? Object.assign({}, a, patch) : a));
      await R.meetings.update(meetingId, { agenda });
      return agenda.find((a) => a.id === itemId);
    },

    async addItem(meetingId, title) {
      SP.ensure('meeting.manage');
      const clean = String(title || '').trim();
      if (!clean) throw SP.validationError({ title: 'יש להזין שם לנושא' });
      const m = await R.meetings.get(meetingId);
      const item = { id: SP.newId('a'), title: clean, details: '', notes: '', status: 'discussed', hasDecision: false, addedDuringMeeting: true };
      await R.meetings.update(meetingId, { agenda: m.agenda.concat(item) });
      return item;
    },

    /* טיוטה מהנקודות שנרשמו, לפי תבנית הפרוטוקול של הוועדה:
       מספר פרוטוקול, שותפים ונעדרים, נושאים לדיון (עם הצעה והחלטה), משימות להמשך */
    async createProtocolDraft(meetingId) {
      SP.ensure('protocol.edit');
      const protocols = await R.protocols.list();
      const existing = protocols.find((p) => p.meetingId === meetingId && isInternal(p));
      if (existing) return existing;
      const m = await R.meetings.get(meetingId);
      const sections = m.agenda.filter((a) => a.status !== 'not_discussed')
        .map((a) => ({ id: SP.newId('s'), heading: a.title, body: a.notes || '', decision: '', vote: '' }));
      const skipped = m.agenda.filter((a) => a.status === 'not_discussed');
      if (skipped.length) sections.push({ id: SP.newId('s'), heading: 'נושאים שלא נדונו', body: skipped.map((a) => '- ' + a.title).join('\n'), decision: '', vote: '' });
      const d = F.parse(m.date);
      const maxNum = protocols.filter(isInternal).reduce((mx, p) => Math.max(mx, parseInt(p.number, 10) || 0), 0);
      const number = String(maxNum + 1).padStart(2, '0');
      const base = { meetingId, kind: 'internal', number, title: 'פרוטוקול ' + number + ' – ' + F.month(m.date) + ' ' + d.getFullYear(),
        meetingType: 'ישיבת ועדה', endTime: '', attendees: '', absentees: '', tasks: [], status: 'draft', updatedAt: SP.nowStamp(), sections };
      base.versions = snapshot(base, 'טיוטה נוצרה');
      const saved = await R.protocols.create(base);
      await SP.logActivity('protocol', 'טיוטת פרוטוקול נוצרה', saved.id);
      return saved;
    }
  };

  /* ---------------- Protocols ---------------- */
  A.services.protocols = {
    kindOf, isInternal, workYearOf,

    async list() {
      const [protocols, meetings, pcomments, decisions] = await Promise.all([R.protocols.list(), R.meetings.list(), R.protocolComments.list(), R.decisions.list()]);
      return protocols.filter(visibleProtocol).map((p) => {
        const meeting = meetings.find((m) => m.id === p.meetingId);
        return {
          ...p, meeting, kind: kindOf(p), workYear: meeting ? workYearOf(meeting.date) : '',
          openComments: openCount(pcomments, p.id),
          decisionsCount: decisions.filter((d) => d.protocolId === p.id).length
        };
      }).sort((a, b) => (b.meeting ? b.meeting.date : '').localeCompare(a.meeting ? a.meeting.date : '') || (a.kind === 'internal' ? -1 : 1));
    },

    /* ישיבות עם שני המסמכים שלהן (לרשימות ולארכיון) */
    async byMeeting(archived) {
      const list = (await this.list()).filter((p) => !!p.archived === !!archived);
      const map = new Map();
      list.forEach((p) => {
        const key = p.meetingId || p.id;
        if (!map.has(key)) map.set(key, { meeting: p.meeting, workYear: p.workYear, internal: null, public: null });
        map.get(key)[p.kind] = p;
      });
      return [...map.values()].sort((a, b) => (b.meeting ? b.meeting.date : '').localeCompare(a.meeting ? a.meeting.date : ''));
    },

    /* יצירת עותק נפרד לפרסום מתוך הפרוטוקול הפנימי. מכאן כל מסמך נערך בנפרד. */
    async createPublicCopy(internalId) {
      SP.ensure('protocol.edit');
      const src = await R.protocols.get(internalId);
      if (!src || !isInternal(src)) throw new Error('הפרוטוקול הפנימי לא נמצא');
      const exists = (await R.protocols.list()).find((p) => p.meetingId === src.meetingId && kindOf(p) === 'public');
      if (exists) return exists;
      const copy = {
        meetingId: src.meetingId, kind: 'public', sourceProtocolId: src.id, number: src.number || '',
        title: src.title.replace(/\s*·\s*לפרסום.*$/, '') + ' · לפרסום',
        meetingType: src.meetingType || 'ישיבת ועדה', endTime: src.endTime || '', attendees: src.attendees || '', absentees: src.absentees || '',
        sections: (src.sections || []).map((s) => ({ ...s, id: SP.newId('s') })),
        tasks: (src.tasks || []).map((t) => ({ ...t, id: SP.newId('pt') })),
        status: 'draft', updatedAt: SP.nowStamp()
      };
      copy.versions = snapshot(copy, 'נוצר מתוך הפרוטוקול הפנימי');
      const saved = await R.protocols.create(copy);
      await SP.logActivity('protocol', 'נוצרה גרסה לפרסום בקהילה', saved.id);
      return saved;
    },

    /* שמירת גרסה ידנית (נקודת ביקורת) */
    async saveVersion(pid, label) {
      SP.ensure('protocol.edit');
      const p = await R.protocols.get(pid);
      await R.protocols.update(pid, { versions: snapshot(p, String(label || 'גרסה נשמרה').slice(0, 80)) });
    },

    /* העברת שנת פעילות לארכיון: כל המסמכים של ישיבות השנה, עם הקישור ביניהם */
    async archiveYear(workYear) {
      SP.ensure('protocol.edit');
      const [protocols, meetings] = await Promise.all([R.protocols.list(), R.meetings.list()]);
      const ids = new Set(meetings.filter((m) => workYearOf(m.date) === workYear).map((m) => m.id));
      const targets = protocols.filter((p) => ids.has(p.meetingId) && !p.archived);
      for (const p of targets) await R.protocols.update(p.id, { archived: true, archivedAt: SP.nowStamp() });
      await SP.logActivity('protocol', 'שנת הפעילות ' + workYear + ' הועברה לארכיון', targets[0] ? targets[0].id : '');
      return targets.length;
    },

    async get(id) {
      const [p, meetings, pcomments, decisions, users] = await Promise.all([R.protocols.get(id), R.meetings.list(), R.protocolComments.list(), R.decisions.list(), R.users.list()]);
      if (!p) return null;
      if (!visibleProtocol(p)) throw Object.assign(new Error('הטיוטה עדיין לא נפתחה להערות'), { code: 'FORBIDDEN' });
      const user = (uid) => users.find((u) => u.id === uid) || { displayName: 'משתמש לא ידוע', title: '' };
      const all = await R.protocols.list();
      const other = all.find((x) => x.meetingId === p.meetingId && x.id !== p.id && kindOf(x) !== kindOf(p));
      return {
        ...p, kind: kindOf(p),
        sibling: visibleProtocol(other) ? { id: other.id, title: other.title, kind: kindOf(other), status: other.status } : null,
        siblingHidden: !!other && !visibleProtocol(other),
        versions: (p.versions || []).map((v) => ({ ...v, byName: user(v.by).displayName })).reverse(),
        meeting: meetings.find((m) => m.id === p.meetingId),
        comments: pcomments.filter((c) => c.protocolId === id).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
          .map((c) => ({ ...c, userName: user(c.userId).displayName, userTitle: user(c.userId).title, when: F.relative(c.createdAt) })),
        decisions: decisions.filter((d) => d.protocolId === id).sort((a, b) => (parseInt(a.number, 10) || 0) - (parseInt(b.number, 10) || 0))
      };
    },

    async _editable(pid) {
      SP.ensure('protocol.edit');
      const p = await R.protocols.get(pid);
      if (!p) throw Object.assign(new Error('הפרוטוקול לא נמצא'), { code: 'NOT_FOUND' });
      if (p.archived || ['published', 'approved', 'archived'].includes(p.status)) throw new Error('לא ניתן לערוך מסמך שאושר. אפשר לפתוח אותו מחדש לבדיקה');
      return p;
    },

    async updateSection(pid, sid, patch) {
      const p = await this._editable(pid);
      const sections = p.sections.map((s) => (s.id === sid ? Object.assign({}, s, patch) : s));
      await R.protocols.update(pid, { sections, updatedAt: SP.nowStamp() });
    },

    /* פרטי הפרוטוקול לפי התבנית: מספר, שעת סיום, שותפים, נעדרים */
    async updateMeta(pid, patch) {
      await this._editable(pid);
      const allowed = {};
      ['number', 'endTime', 'attendees', 'absentees', 'meetingType'].forEach((k) => { if (k in patch) allowed[k] = String(patch[k] || '').slice(0, 2000); });
      await R.protocols.update(pid, Object.assign(allowed, { updatedAt: SP.nowStamp() }));
    },

    /* טבלת "משימות להמשך" */
    async updateTasks(pid, tasks) {
      await this._editable(pid);
      const clean = (tasks || []).map((t) => ({
        id: t.id || SP.newId('pt'), task: String(t.task || '').slice(0, 300), owner: String(t.owner || '').slice(0, 80), due: /^\d{4}-\d{2}-\d{2}$/.test(t.due || '') ? t.due : ''
      }));
      await R.protocols.update(pid, { tasks: clean, updatedAt: SP.nowStamp() });
    },

    async addSection(pid) {
      const p = await this._editable(pid);
      const s = { id: SP.newId('s'), heading: 'נושא חדש', body: '', decision: '', vote: '' };
      await R.protocols.update(pid, { sections: p.sections.concat(s), updatedAt: SP.nowStamp() });
      return s;
    },

    async removeSection(pid, sid) {
      const p = await this._editable(pid);
      await R.protocols.update(pid, { sections: p.sections.filter((s) => s.id !== sid), updatedAt: SP.nowStamp() });
    },

    async openForComments(pid, until) {
      const p = await this._editable(pid);
      if (!until || until < A.config.demoToday) throw SP.validationError({ until: 'יש לבחור תאריך מהיום והלאה' });
      await R.protocols.update(pid, { status: 'comments', commentsUntil: until, updatedAt: SP.nowStamp(), versions: snapshot(p, 'נשלח לבדיקה') });
      await SP.logActivity('protocol', 'נשלח לבדיקה', pid);
      await SP.notify(p.title + ' פתוח לבדיקה והערות עד ' + F.dayMonth(until), '#/protocols/' + pid);
    },

    /* פרוטוקול שפורסם וצריך עוד סבב הערות (למשל פרוטוקול שהוזן כבר כמפורסם) */
    async reopenForComments(pid, until) {
      SP.ensure('protocol.edit');
      const p = await R.protocols.get(pid);
      if (!p) throw Object.assign(new Error('הפרוטוקול לא נמצא'), { code: 'NOT_FOUND' });
      if (!until || until < A.config.demoToday) throw SP.validationError({ until: 'יש לבחור תאריך מהיום והלאה' });
      if (p.archived) throw new Error('המסמך בארכיון');
      await R.protocols.update(pid, { status: 'comments', commentsUntil: until, publishedAt: null, approvedAt: null, updatedAt: SP.nowStamp(), versions: snapshot(p, 'נפתח מחדש לבדיקה') });
      await SP.logActivity('protocol', 'נפתח מחדש לבדיקה', pid);
      await SP.notify(p.title + ' פתוח לבדיקה והערות עד ' + F.dayMonth(until), '#/protocols/' + pid);
    },

    /* אישור: בפנימי – הגרסה הסופית (status published = "מאושר").
       בציבורי – "מאושר", ופרסום הוא שלב נפרד ומפורש. */
    async approve(pid) {
      const p = await this._editable(pid);
      if (isInternal(p)) {
        await R.protocols.update(pid, { status: 'published', publishedAt: SP.nowStamp(), updatedAt: SP.nowStamp(), versions: snapshot(p, 'אושר') });
        await SP.logActivity('protocol', 'הפרוטוקול הפנימי אושר', pid);
        await SP.notify(p.title + ' אושר', '#/protocols/' + pid);
      } else {
        await R.protocols.update(pid, { status: 'approved', approvedAt: SP.nowStamp(), updatedAt: SP.nowStamp(), versions: snapshot(p, 'אושר לפרסום') });
        await SP.logActivity('protocol', 'הגרסה לפרסום אושרה', pid);
      }
    },

    /* פרסום – רק לגרסה הציבורית, ורק אחרי אישור מפורש */
    async publishPublic(pid) {
      SP.ensure('protocol.edit');
      const p = await R.protocols.get(pid);
      if (!p || kindOf(p) !== 'public') throw new Error('רק הגרסה לפרסום בקהילה מתפרסמת');
      if (p.status !== 'approved') throw new Error('יש לאשר את הגרסה לפני הפרסום');
      await R.protocols.update(pid, { status: 'published', publishedAt: SP.nowStamp(), updatedAt: SP.nowStamp(), versions: snapshot(p, 'פורסם בקהילה') });
      await SP.logActivity('protocol', 'הפרוטוקול פורסם בקהילה', pid);
      await SP.notify(p.title + ' פורסם בקהילה', '#/protocols/' + pid);
    },

    /* תאימות לאחור */
    async publish(pid) { return this.approve(pid); },

    async addComment(pid, sid, text) {
      SP.ensure('protocol.comment');
      const p = await R.protocols.get(pid);
      if (!p || !['comments', 'approved', 'published'].includes(p.status)) throw new Error('ניתן להעיר רק על מסמך שנשלח לבדיקה או אושר');
      const clean = String(text || '').trim();
      if (!clean) throw SP.validationError({ text: 'לא ניתן להוסיף הערה ריקה' });
      if (clean.length > 1000) throw SP.validationError({ text: 'ההערה ארוכה מדי (עד 1000 תווים)' });
      return R.protocolComments.create({ protocolId: pid, sectionId: sid, userId: A.services.session.currentUser().id, text: clean, createdAt: SP.nowStamp(), status: 'open' });
    },

    /* היו״ר מסמנת טיפול: התקבלה / לא התקבלה. ההיסטוריה נשמרת. */
    async setCommentStatus(cid, status) {
      SP.ensure('protocol.edit');
      if (!['open', 'accepted', 'rejected'].includes(status)) throw new Error('סטטוס לא תקין');
      return R.protocolComments.update(cid, { status, handledAt: status === 'open' ? null : SP.nowStamp() });
    },

    /* שורת הפרטים שבראש הפרוטוקול: "ישיבת ועדה · 22 בנובמבר 2026 · 16:00–17:15" */
    metaLine(p) {
      const m = p.meeting;
      if (!m) return p.meetingType || '';
      /* טווח השעות עטוף בבידוד LTR כדי שיוצג 16:00–17:15 ולא הפוך */
      return [p.meetingType || 'ישיבת ועדה', F.date(m.date), '⁦' + m.time + (p.endTime ? '–' + p.endTime : '') + '⁩'].join(' · ');
    },

    /* ייצוא ל-Word לפי תבנית הפרוטוקול של הוועדה (HTML שנפתח ב-Word, RTL) */
    toWordHtml(p) {
      const e = A.core.util.esc;
      const rich = A.ui.richText;
      const tasks = (p.tasks || []).filter((t) => t.task);
      const demo = A.config.mode !== 'real';
      return '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>' + e(p.title) + '</title>' +
        '<style>body{font-family:Assistant,Arial,sans-serif;direction:rtl;text-align:right;font-size:12pt;line-height:1.6;color:#28312b}' +
        '.kicker{color:#65482e;font-weight:bold;font-size:11pt;margin:0}h1{font-size:20pt;color:#304834;margin:2pt 0}.sub{color:#737d74;font-size:11pt;margin:0 0 4pt}' +
        '.num{font-size:11pt;color:#304834;margin:0 0 10pt}h2{font-size:15pt;color:#304834;margin:18pt 0 6pt;border-bottom:1px solid #e1e7e0;padding-bottom:3pt}' +
        'h3{font-size:13pt;margin:12pt 0 4pt}.people b{color:#304834}ul{margin:4pt 0 8pt}' +
        '.decision{background:#f3f6f2;border-right:3pt solid #304834;padding:6pt 10pt;margin:8pt 0}.vote{color:#304834;font-weight:bold}' +
        'table{border-collapse:collapse;width:100%}th,td{border:1px solid #e1e7e0;padding:4pt 8pt;text-align:right}th{background:#f3f6f2;color:#304834}' +
        '.foot{color:#737d74;font-size:10pt;margin-top:18pt}.demo{color:#94532F;font-size:10pt}</style></head>' +
        '<body dir="rtl"><p class="kicker">קיבוץ אלונים | ועדת חינוך</p><h1>פרוטוקול ישיבת ועדת חינוך</h1>' +
        '<p class="sub">' + e(this.metaLine(p)) + '</p>' + (p.number ? '<p class="num">מספר פרוטוקול: <b>' + e(p.number) + '</b></p>' : '') +
        '<p class="people"><b>שותפים לישיבה:</b> ' + e(p.attendees || '—') + '</p>' +
        (p.absentees ? '<p class="people"><b>נעדרו:</b> ' + e(p.absentees) + '</p>' : '') +
        '<h2>נושאים לדיון</h2>' +
        p.sections.map((s, i) => '<h3>' + (i + 1) + '. ' + e(s.heading) + '</h3>' + rich(s.body) +
          (s.decision ? '<div class="decision"><b>הצעה והחלטה</b>' + (s.vote ? ' · <span class="vote">' + e(s.vote) + '</span>' : '') + rich(s.decision) + '</div>' : '')).join('') +
        (tasks.length ? '<h2>משימות להמשך</h2><table><tr><th>משימה</th><th>אחראי/ת</th><th>עד תאריך</th></tr>' +
          tasks.map((t) => '<tr><td>' + e(t.task) + '</td><td>' + e(t.owner) + '</td><td>' + (t.due ? e(F.dateShort(t.due)) : '') + '</td></tr>').join('') + '</table>' : '') +
        '<p class="foot">ועדת חינוך | קיבוץ אלונים' + (p.number ? ' · פרוטוקול ' + e(p.number) : '') + '</p>' +
        (demo ? '<p class="demo">מסמך הדגמה – הופק ממצב ההדגמה של המערכת.</p>' : '') + '</body></html>';
    }
  };
})(window.Alonim);
