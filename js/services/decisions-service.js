/* ==========================================================
   Decisions service – מאגר ההחלטות (סעיף 10 באפיון)
   - מספור רציף אוטומטי אחד לכל ההחלטות (001, 002, …), ללא שנה
   - ללא אחראי / מועד יעד / סטטוס ביצוע
   - הערות עצמאיות, ללא שרשורים; מחיקה ע״י היו״ר בלבד
   בדיקות ההרשאה כאן מדמות את מה שהשרת יאכוף בעתיד.
   ========================================================== */
(function (A) {
  'use strict';
  const R = A.repos;
  const F = A.core.format;
  const norm = A.services.search.normalize;

  const SP = A.services.support;
  const { ensure, validationError } = SP;
  const nowStamp = () => SP.nowStamp();
  const logActivity = (type, action, refId) => SP.logActivity(type, action, refId);

  const quarters = () => SP.quarters();

  async function lookups() {
    const [values, policy, allProtocols, meetings, documents] = await Promise.all([
      R.values.list(), R.policySections.list(), R.protocols.list(), R.meetings.list(), R.documents.list()
    ]);
    /* החלטות מקושרות לפרוטוקול הפנימי בלבד */
    const protocols = allProtocols.filter((p) => A.domain.protocolKind(p) === 'internal');
    const protos = protocols.map((p) => ({ ...p, meetingDate: (meetings.find((m) => m.id === p.meetingId) || {}).date || p.updatedAt }))
      .sort((a, b) => b.meetingDate.localeCompare(a.meetingDate));
    const valueName = (id) => (values.find((v) => v.id === id) || {}).name || '';
    const policyItems = policy.map((p) => ({ ...p, valueName: valueName(p.valueId) }))
      .sort((a, b) => values.findIndex((v) => v.id === a.valueId) - values.findIndex((v) => v.id === b.valueId));
    return { values, policy: policyItems, protocols: protos, documents, quarters: quarters() };
  }

  function enrich(d, lk, comments) {
    const find = (list, id) => list.find((x) => x.id === id) || null;
    return {
      ...d,
      values: d.valueIds.map((id) => find(lk.values, id)).filter(Boolean),
      policies: (d.policySectionIds || []).map((id) => find(lk.policy, id)).filter(Boolean),
      protocol: d.protocolId ? find(lk.protocols, d.protocolId) : null,
      previousProtocol: d.previousProtocolId ? find(lk.protocols, d.previousProtocolId) : null,
      documents: (d.documentIds || []).map((id) => find(lk.documents, id)).filter(Boolean),
      commentCount: comments.filter((c) => c.decisionId === d.id).length
    };
  }

  /* מספר רץ אחד לכל ההחלטות (001, 002, …) */
  const numKey = (n) => String(parseInt(n, 10) || 0).padStart(6, '0');

  A.services.decisions = {
    lookups,
    emptyFilters: () => ({ q: '', valueId: '', policyId: '', protocolId: '', period: '', sort: 'desc' }),

    async list(filters) {
      const f = Object.assign(this.emptyFilters(), filters);
      const [decisions, comments, lk] = await Promise.all([R.decisions.list(), R.decisionComments.list(), lookups()]);
      let items = decisions.map((d) => enrich(d, lk, comments));
      const total = items.length;
      const term = norm(f.q).trim();
      if (term) {
        items = items.filter((d) => [d.number, d.title, d.text, ...d.values.map((v) => v.name), ...d.policies.map((p) => p.title)]
          .some((s) => norm(s).includes(term)));
      }
      if (f.valueId) items = items.filter((d) => d.valueIds.includes(f.valueId));
      if (f.policyId) items = items.filter((d) => (d.policySectionIds || []).includes(f.policyId));
      if (f.protocolId) items = items.filter((d) => d.protocolId === f.protocolId || d.previousProtocolId === f.protocolId);
      if (f.period) {
        const q = lk.quarters.find((x) => x.id === f.period);
        if (q) items = items.filter((d) => d.date >= q.from && d.date <= q.to);
      }
      items.sort((a, b) => numKey(a.number).localeCompare(numKey(b.number)) * (f.sort === 'asc' ? 1 : -1));
      return { items, total };
    },

    async get(id) {
      const [d, comments, lk, users] = await Promise.all([R.decisions.get(id), R.decisionComments.list(), lookups(), R.users.list()]);
      if (!d) return null;
      const result = enrich(d, lk, comments);
      result.comments = comments.filter((c) => c.decisionId === id)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map((c) => {
          const u = users.find((x) => x.id === c.userId) || { displayName: 'משתמש לא ידוע', title: '' };
          return { ...c, userName: u.displayName, userTitle: u.title, when: F.relative(c.createdAt) };
        });
      return result;
    },

    async nextNumber() {
      const decisions = await R.decisions.list();
      const max = decisions.reduce((m, d) => Math.max(m, parseInt(d.number, 10) || 0), 0);
      return String(max + 1).padStart(3, '0');
    },

    validate(input) {
      const e = {};
      if (!input.title || !input.title.trim()) e.title = 'יש להזין כותרת להחלטה';
      else if (input.title.trim().length > 140) e.title = 'הכותרת ארוכה מדי (עד 140 תווים)';
      if (!input.text || !input.text.trim()) e.text = 'יש להזין את נוסח ההחלטה המלא';
      if (!input.date || !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) e.date = 'יש לבחור תאריך קבלת החלטה';
      if (!input.valueIds || !input.valueIds.length) e.valueIds = 'יש לשייך את ההחלטה לערך יסוד אחד לפחות';
      if (input.protocolId && input.protocolId === input.previousProtocolId) e.previousProtocolId = 'הפרוטוקול הקודם צריך להיות שונה מפרוטוקול המקור';
      return e;
    },

    async save(input, id) {
      ensure('decision.edit');
      const errors = this.validate(input);
      if (Object.keys(errors).length) throw validationError(errors);
      const data = {
        title: input.title.trim(),
        text: input.text.trim(),
        date: input.date,
        valueIds: input.valueIds,
        policySectionIds: input.policySectionIds || [],
        protocolId: input.protocolId || null,
        previousProtocolId: input.previousProtocolId || null,
        documentIds: input.documentIds || []
      };
      if (id) {
        const saved = await R.decisions.update(id, data);
        await logActivity('decision', 'נוסח החלטה עודכן', id);
        return saved;
      }
      data.number = await this.nextNumber(data.date);
      const saved = await R.decisions.create(data);
      await logActivity('decision', 'החלטה נוספה', saved.id);
      return saved;
    },

    async addComment(decisionId, text) {
      ensure('decision.comment');
      const clean = String(text || '').trim();
      if (!clean) throw validationError({ text: 'לא ניתן להוסיף הערה ריקה' });
      if (clean.length > 1000) throw validationError({ text: 'ההערה ארוכה מדי (עד 1000 תווים)' });
      const c = await R.decisionComments.create({ decisionId, userId: A.services.session.currentUser().id, text: clean, createdAt: nowStamp() });
      await logActivity('comment', 'הערה חדשה להחלטה', decisionId);
      return c;
    },

    async deleteComment(commentId) {
      ensure('decision.comment.delete');
      return R.decisionComments.remove(commentId);
    },

    /* ייצוא לקובץ CSV שנפתח ב-Excel (כולל BOM לעברית) */
    toCsv(items) {
      const cell = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
      const head = ['מספר', 'כותרת', 'נוסח ההחלטה', 'תאריך', 'ערכי יסוד', 'סעיפי מדיניות', 'פרוטוקול מקור', 'פרוטוקול קודם', 'מספר הערות'];
      const rows = items.map((d) => [d.number, d.title, d.text, F.dateShort(d.date), d.values.map((v) => v.name).join(', '),
        d.policies.map((p) => p.title).join(', '), d.protocol ? d.protocol.title : '', d.previousProtocol ? d.previousProtocol.title : '', d.commentCount]);
      return '﻿' + [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
    }
  };
})(window.Alonim);
