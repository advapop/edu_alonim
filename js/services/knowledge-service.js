/* ==========================================================
   Knowledge service – מרכז ידע (סעיפים 8 ו-11 באפיון)
   - policy: סעיפי מדיניות לפי ערכים, טיוטות שינוי, פרסום לאחר אישור, גרסאות והשוואה
   - procedures: נהלים והסדרים
   - documents: ספריית מסמכים לפי נושא
   ========================================================== */
(function (A) {
  'use strict';
  const R = A.repos;
  const F = A.core.format;
  const SP = A.services.support;
  const norm = A.services.search.normalize;

  /* ---------- השוואת נוסחים ברמת מילים ---------- */
  function diffWords(a, b) {
    const tok = (s) => String(s || '').split(/(\s+)/).filter((x) => x !== '');
    const x = tok(a), y = tok(b);
    const n = x.length, m = y.length;
    const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = x[i] === y[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    const out = [];
    const push = (type, text) => { const last = out[out.length - 1]; if (last && last.type === type) last.text += text; else out.push({ type, text }); };
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (x[i] === y[j]) { push('same', x[i]); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) { push('del', x[i]); i++; }
      else { push('add', y[j]); j++; }
    }
    while (i < n) push('del', x[i++]);
    while (j < m) push('add', y[j++]);
    return out;
  }

  /* ---------------- Policy ---------------- */
  function sectionState(s) {
    if (s.status === 'draft') return { key: 'new', label: 'טיוטה · טרם אושר', tone: 'neutral' };
    if (s.draft) return { key: 'change', label: 'בתוקף · יש טיוטת שינוי', tone: 'attention' };
    return { key: 'published', label: 'בתוקף · גרסה ' + s.version, tone: 'success' };
  }

  A.services.policy = {
    sectionState, diffWords,

    async overview() {
      const [values, sections, decisions] = await Promise.all([R.values.list(), R.policySections.list(), R.decisions.list()]);
      return values.map((v) => {
        const secs = sections.filter((s) => s.valueId === v.id).map((s) => ({
          ...s, state: sectionState(s),
          decisionsCount: decisions.filter((d) => (d.policySectionIds || []).includes(s.id)).length
        }));
        return { ...v, sections: secs, decisionsCount: decisions.filter((d) => d.valueIds.includes(v.id)).length };
      });
    },

    async getSection(id) {
      const [s, values, decisions, protocols] = await Promise.all([R.policySections.get(id), R.values.list(), R.decisions.list(), R.protocols.list()]);
      if (!s) return null;
      const proto = (pid) => protocols.find((p) => p.id === pid) || null;
      return {
        ...s, state: sectionState(s),
        value: values.find((v) => v.id === s.valueId),
        decisions: decisions.filter((d) => (d.policySectionIds || []).includes(id)).sort((a, b) => (parseInt(b.number, 10) || 0) - (parseInt(a.number, 10) || 0)),
        history: (s.history || []).map((h) => ({ ...h, protocol: proto(h.protocolId) })).sort((a, b) => b.version - a.version),
        protocols: protocols.filter((p) => p.status !== 'draft' && A.domain.protocolKind(p) === 'internal')
      };
    },

    validate(input, needNote) {
      const e = {};
      if (!input.title || !input.title.trim()) e.title = 'יש להזין כותרת לסעיף';
      if (!input.body || !input.body.trim()) e.body = 'יש להזין את נוסח הסעיף';
      if (input.valueId === '') e.valueId = 'יש לבחור ערך יסוד';
      if (needNote && (!input.changeNote || !input.changeNote.trim())) e.changeNote = 'יש לתאר בקצרה מה משתנה';
      return e;
    },

    async createSection(input) {
      SP.ensure('policy.edit');
      const errors = this.validate(input, false);
      if (Object.keys(errors).length) throw SP.validationError(errors);
      const s = await R.policySections.create({
        valueId: input.valueId, title: input.title.trim(), body: input.body.trim(),
        status: 'draft', version: 0, updatedAt: SP.nowStamp(), draft: null, history: []
      });
      await SP.logActivity('policy', 'טיוטת מדיניות נוצרה', s.id);
      return s;
    },

    /* סעיף חדש: עדכון הטיוטה עצמה. סעיף בתוקף: שמירת טיוטת שינוי (המדיניות הרשמית לא משתנה) */
    async saveDraft(id, input) {
      SP.ensure('policy.edit');
      const s = await R.policySections.get(id);
      const isNew = s.status === 'draft';
      const errors = this.validate(input, !isNew);
      if (Object.keys(errors).length) throw SP.validationError(errors);
      if (isNew) {
        await R.policySections.update(id, { title: input.title.trim(), body: input.body.trim(), updatedAt: SP.nowStamp() });
      } else {
        await R.policySections.update(id, { draft: { title: input.title.trim(), body: input.body.trim(), changeNote: input.changeNote.trim(), createdAt: SP.nowStamp() } });
        if (!s.draft) await SP.logActivity('policy', 'טיוטת שינוי למדיניות נוצרה', id);
      }
    },

    async discardDraft(id) {
      SP.ensure('policy.edit');
      const s = await R.policySections.get(id);
      if (s.status === 'draft') { await R.policySections.remove(id); return 'removed'; }
      await R.policySections.update(id, { draft: null });
      return 'cleared';
    },

    /* פרסום רק לאחר אישור הוועדה – נדרש לציין באיזה פרוטוקול אושר */
    async publish(id, protocolId) {
      SP.ensure('policy.edit');
      if (!protocolId) throw SP.validationError({ protocolId: 'יש לציין באיזו ישיבה אישרה הוועדה את הנוסח' });
      const s = await R.policySections.get(id);
      const src = s.status === 'draft' ? { title: s.title, body: s.body, changeNote: 'נוסח ראשון' } : s.draft;
      if (!src) throw new Error('אין טיוטה לפרסום');
      const version = (s.version || 0) + 1;
      const entry = { version, title: src.title, body: src.body, changeNote: src.changeNote, publishedAt: SP.nowStamp(), protocolId };
      await R.policySections.update(id, {
        status: 'published', version, title: src.title, body: src.body, draft: null,
        updatedAt: SP.nowStamp(), history: (s.history || []).concat(entry)
      });
      await SP.logActivity('policy', 'מדיניות פורסמה · גרסה ' + version, id);
      await SP.notify('עודכנה מדיניות: ' + src.title, '#/knowledge/values/' + id);
    }
  };

  /* ---------------- File helpers ---------------- */
  const TYPES = {
    Word: ['doc', 'docx'], PDF: ['pdf'], Excel: ['xls', 'xlsx', 'csv'], PowerPoint: ['ppt', 'pptx'], 'תמונה': ['png', 'jpg', 'jpeg', 'gif', 'webp']
  };
  const MAX_MB = 25;
  A.services.files = {
    TYPES, MAX_MB,
    accept: Object.values(TYPES).flat().map((e) => '.' + e).join(','),
    typeOf(fileName) {
      const ext = String(fileName).split('.').pop().toLowerCase();
      return Object.keys(TYPES).find((t) => TYPES[t].includes(ext)) || null;
    },
    /* בפרוטוטייפ: רק פרטי הקובץ נשמרים – לא התוכן */
    describe(file) {
      const type = this.typeOf(file.name);
      if (!type) throw SP.validationError({ file: 'סוג הקובץ אינו נתמך. אפשר להעלות Word, PDF, Excel, PowerPoint או תמונה.' });
      if (file.size > MAX_MB * 1024 * 1024) throw SP.validationError({ file: 'הקובץ גדול מדי (עד ' + MAX_MB + ' MB)' });
      return { fileName: file.name, fileType: type, sizeKb: Math.max(1, Math.round(file.size / 1024)) };
    },
    size: (kb) => (kb >= 1024 ? (kb / 1024).toFixed(1) + ' MB' : kb + ' KB')
  };

  /* ---------------- Procedures ---------------- */
  A.services.procedures = {
    async list(f) {
      const [items, topics] = await Promise.all([R.procedures.list(), R.documentTopics.list()]);
      const term = norm((f && f.q) || '').trim();
      return items
        .filter((p) => !f || !f.topicId || p.topicId === f.topicId)
        .filter((p) => !term || [p.title, p.description].some((s) => norm(s).includes(term)))
        .map((p) => ({ ...p, topic: topics.find((t) => t.id === p.topicId) }))
        .sort((a, b) => b.date.localeCompare(a.date));
    },
    validate(input) {
      const e = {};
      if (!input.title || !input.title.trim()) e.title = 'יש להזין שם לנוהל';
      if (!input.topicId) e.topicId = 'יש לבחור נושא';
      if (!input.date) e.date = 'יש לבחור תאריך';
      return e;
    },
    async save(input, id) {
      SP.ensure('documents.manage');
      const errors = this.validate(input);
      if (Object.keys(errors).length) throw SP.validationError(errors);
      const data = { title: input.title.trim(), topicId: input.topicId, date: input.date, description: (input.description || '').trim() };
      if (input.file) Object.assign(data, input.file);
      const saved = id ? await R.procedures.update(id, data) : await R.procedures.create(Object.assign({ fileName: '', fileType: '' }, data));
      await SP.logActivity('document', id ? 'נוהל עודכן' : 'נוהל נוסף', saved.id);
      return saved;
    },
    async remove(id) { SP.ensure('documents.manage'); await R.procedures.remove(id); }
  };

  /* ---------------- Documents ---------------- */
  A.services.documents = {
    async topics() {
      const [topics, docs] = await Promise.all([R.documentTopics.list(), R.documents.list()]);
      return topics.map((t) => ({ ...t, count: docs.filter((d) => d.topicIds.includes(t.id)).length }));
    },
    async addTopic(name) {
      SP.ensure('documents.manage');
      const clean = String(name || '').trim();
      if (!clean) throw SP.validationError({ name: 'יש להזין שם לנושא' });
      const topics = await R.documentTopics.list();
      if (topics.some((t) => norm(t.name) === norm(clean))) throw SP.validationError({ name: 'נושא בשם זה כבר קיים' });
      return R.documentTopics.create({ name: clean });
    },
    async list(f) {
      const [docs, topics] = await Promise.all([R.documents.list(), R.documentTopics.list()]);
      const term = norm(f.q || '').trim();
      const today = A.core.clock.today();
      let items = docs.map((d) => ({ ...d, topics: d.topicIds.map((id) => topics.find((t) => t.id === id)).filter(Boolean) }));
      if (f.topicId) items = items.filter((d) => d.topicIds.includes(f.topicId));
      if (f.type) items = items.filter((d) => d.fileType === f.type);
      if (f.period === '30') items = items.filter((d) => F.daysBetween(d.uploadedAt, today) <= 30);
      if (f.period === 'year') items = items.filter((d) => d.uploadedAt >= A.config.workYear.start);
      if (term) items = items.filter((d) => [d.name, d.description, d.fileName, ...d.topics.map((t) => t.name)].some((s) => norm(s).includes(term)));
      items.sort((a, b) => (f.sort === 'name' ? a.name.localeCompare(b.name, 'he') : b.uploadedAt.localeCompare(a.uploadedAt)));
      return { items, total: docs.length };
    },
    validate(input, isNew) {
      const e = {};
      if (!input.name || !input.name.trim()) e.name = 'יש להזין שם למסמך';
      if (!input.topicIds || !input.topicIds.length) e.topicIds = 'יש לשייך את המסמך לנושא אחד לפחות';
      if (isNew && !input.file) e.file = 'יש לבחור קובץ';
      return e;
    },
    async save(input, id) {
      SP.ensure('documents.manage');
      const errors = this.validate(input, !id);
      if (Object.keys(errors).length) throw SP.validationError(errors);
      const data = { name: input.name.trim(), description: (input.description || '').trim(), topicIds: input.topicIds };
      if (input.file) Object.assign(data, input.file, { uploadedAt: SP.nowStamp() });
      const saved = id ? await R.documents.update(id, data) : await R.documents.create(data);
      await SP.logActivity('document', id ? 'פרטי מסמך עודכנו' : 'מסמך הועלה', saved.id);
      if (!id) await SP.notify('מסמך חדש במרכז הידע: ' + data.name, '#/knowledge/documents');
      return saved;
    },
    async remove(id) {
      SP.ensure('documents.manage');
      const decisions = await R.decisions.list();
      /* הסרת הקישור מהחלטות כדי שלא יישארו קישורים שבורים */
      for (const d of decisions.filter((x) => (x.documentIds || []).includes(id))) {
        await R.decisions.update(d.id, { documentIds: d.documentIds.filter((x) => x !== id) });
      }
      await R.documents.remove(id);
      await SP.logActivity('document', 'מסמך נמחק', id);
    },
    async linkedDecisions(id) {
      const decisions = await R.decisions.list();
      return decisions.filter((d) => (d.documentIds || []).includes(id));
    }
  };
})(window.Alonim);
