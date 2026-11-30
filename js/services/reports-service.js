/* ==========================================================
   Reports service – דוחות ונתונים (סעיפים 12.4 ו-13 באפיון)
   נתונים תיאוריים והשוואתיים בלבד: ללא המלצות או תובנות יזומות.
   ניתוח הנושאים בפרוטוטייפ מבוסס על מילות מפתח קבועות;
   בהמשך יוחלף בניתוח AI – רק לאחר בדיקת אבטחה ופרטיות.
   ========================================================== */
(function (A) {
  'use strict';
  const R = A.repos;
  const F = A.core.format;
  const SP = A.services.support;
  const S = A.domain.TASK_STATUS;
  const norm = A.services.search.normalize;

  /* נושאי דיון לניתוח היקף העיסוק (מילון מילות מפתח) */
  const TOPICS = [
    { id: 'budget', name: 'תקציבים וכספים', words: ['תקציב', 'כספ', 'הקצאה', 'עלות'] },
    { id: 'early', name: 'גיל רך', words: ['גיל רך', 'גיל הרך', 'גנים', 'פעוט', 'קליטת ילדים'] },
    { id: 'social', name: 'חינוך חברתי', words: ['חינוך חברתי', 'נוער', 'חוגים', 'צהרון'] },
    { id: 'safety', name: 'תשתיות ובטיחות', words: ['בטיחות', 'מבני', 'הסעות', 'תשתית'] },
    { id: 'staff', name: 'כוח אדם וצוותים', words: ['צוות', 'כוח אדם', 'השתלמות', 'הכשרה'] },
    { id: 'policy', name: 'מדיניות ועקרונות', words: ['מדיניות', 'עקרונות', 'שיח מכבד', 'שילוב'] },
    { id: 'plan', name: 'תוכנית עבודה', words: ['תוכנית העבודה', 'תוכנית עבודה'] }
  ];
  const matchTopics = (text) => { const t = norm(text); return TOPICS.filter((tp) => tp.words.some((w) => t.includes(norm(w)))); };
  const inRange = (iso, p) => !!iso && iso.slice(0, 10) >= p.from && iso.slice(0, 10) <= p.to;
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

  function periods() {
    const y = A.config.workYear;
    return [{ id: 'year', short: 'שנתי', label: 'שנת הפעילות ' + y.label, from: y.start, to: y.end }].concat(SP.quarters());
  }

  /* ---------- היקף עיסוק בנושאים בפרוטוקולים מאושרים ---------- */
  function topicStats(protocols, meetings, p) {
    const inPeriod = protocols.filter((pr) => {
      const m = meetings.find((x) => x.id === pr.meetingId);
      return (pr.status === 'published' || pr.status === 'archived') && m && inRange(m.date, p);
    });
    let total = 0;
    const acc = {};
    TOPICS.forEach((t) => { acc[t.id] = { chars: 0, sections: 0, meetings: new Set() }; });
    inPeriod.forEach((pr) => pr.sections.forEach((s) => {
      const text = s.heading + ' ' + s.body;
      total += text.length;
      matchTopics(text).forEach((t) => { acc[t.id].chars += text.length; acc[t.id].sections++; acc[t.id].meetings.add(pr.meetingId); });
    }));
    return {
      protocolsCount: inPeriod.length,
      rows: TOPICS.map((t) => ({ id: t.id, name: t.name, share: pct(acc[t.id].chars, total), sections: acc[t.id].sections, meetings: acc[t.id].meetings.size }))
        .sort((a, b) => b.share - a.share)
    };
  }

  /* ---------- נושאים חוזרים בישיבות שהתקיימו ---------- */
  function recurring(meetings, protocols, p) {
    const today = SP.isoDate(A.core.clock.today());
    const held = meetings.filter((m) => m.date < today && inRange(m.date, p)).sort((a, b) => a.date.localeCompare(b.date));
    return TOPICS.map((t) => {
      const hits = held.map((m) => {
        const items = m.agenda.filter((a) => matchTopics(a.title + ' ' + (a.details || '') + ' ' + (a.notes || '')).some((x) => x.id === t.id));
        if (!items.length) return null;
        const pr = protocols.find((x) => x.meetingId === m.id && x.status !== 'draft');
        return { meeting: m, protocol: pr || null, decided: items.some((a) => a.hasDecision), items: items.map((a) => a.title) };
      }).filter(Boolean);
      if (hits.length < 2) return null;
      const firstDecision = hits.findIndex((h) => h.decided);
      let kind;
      if (firstDecision < 0) kind = { id: 'open', label: 'חוזר ללא הכרעה', tone: 'attention' };
      else if (firstDecision < hits.length - 1) kind = { id: 'continued', label: 'התקבלה החלטה והדיון נמשך', tone: 'progress' };
      else kind = { id: 'reopened', label: 'עלה מחדש לאחר דיון קודם', tone: 'neutral' };
      return { topic: t.name, kind, hits };
    }).filter(Boolean);
  }

  A.services.reports = {
    TOPICS, periods,

    async build(periodId) {
      const p = periods().find((x) => x.id === periodId) || periods()[0];
      const [tasks, processes, changes, meetings, allProtocols, decisions, dComments, pComments, values, policy] = await Promise.all([
        R.workTasks.list(), R.workProcesses.list(), R.workChanges.list(), R.meetings.list(), R.protocols.list(),
        R.decisions.list(), R.decisionComments.list(), R.protocolComments.list(), R.values.list(), R.policySections.list()
      ]);
      const today = SP.isoDate(A.core.clock.today());
      /* בדוחות – הפרוטוקול הפנימי בלבד (לכל ישיבה פעם אחת) */
      const protocols = allProtocols.filter((x) => A.domain.protocolKind(x) === 'internal');

      /* --- תוכנית עבודה: מתוכנן מול ביצוע --- */
      const active = tasks.filter((t) => t.status !== 'cancelled');
      const planned = active.filter((t) => inRange(t.end, p));
      const done = planned.filter((t) => t.status === 'done');
      const late = planned.filter((t) => t.status === 'delayed' || (t.status !== 'done' && t.end < today));
      const dueSoFar = planned.filter((t) => t.end <= today);
      const pChanges = changes.filter((c) => inRange(c.at, p));
      const changeCount = (pred) => pChanges.filter(pred).length;
      const processRows = processes.slice().sort((a, b) => a.order - b.order).map((pr) => {
        const all = active.filter((t) => t.processId === pr.id);
        const inP = planned.filter((t) => t.processId === pr.id);
        const allDone = all.length && all.every((t) => t.status === 'done');
        return { name: pr.name, planned: inP.length, done: inP.filter((t) => t.status === 'done').length, total: all.length, state: allDone ? 'הושלם' : all.length ? 'פתוח' : 'ללא משימות' };
      });
      const workplan = {
        planned: planned.length, done: done.length, open: planned.length - done.length, late: late.length,
        dueSoFar: dueSoFar.length, doneOfDue: dueSoFar.filter((t) => t.status === 'done').length,
        newTasks: tasks.filter((t) => t.addedLater && inRange(t.createdAt, p)),
        changes: {
          total: pChanges.length,
          dates: changeCount((c) => c.field === 'dates'),
          status: changeCount((c) => c.field === 'status'),
          owner: changeCount((c) => c.field === 'ownerId'),
          postponed: changeCount((c) => c.field === 'status' && c.to === S.delayed.label),
          cancelled: changeCount((c) => (c.field === 'status' && c.to === S.cancelled.label) || c.type === 'deleted')
        },
        postponements: pChanges.filter((c) => (c.field === 'status' && (c.to === S.delayed.label || c.to === S.cancelled.label)) || c.field === 'dates' || c.type === 'deleted')
          .sort((a, b) => b.at.localeCompare(a.at)),
        processes: processRows,
        lateTasks: late.map((t) => ({ name: t.name, end: t.end, status: S[t.status].label }))
      };

      /* --- פעילות הוועדה --- */
      const pDecisions = decisions.filter((d) => inRange(d.date, p));
      const activity = {
        meetings: meetings.filter((m) => inRange(m.date, p) && m.date < today).length,
        protocols: protocols.filter((pr) => pr.publishedAt && inRange(pr.publishedAt, p)).length,
        decisions: pDecisions.length,
        decisionComments: dComments.filter((c) => inRange(c.createdAt, p)).length,
        protocolComments: pComments.filter((c) => inRange(c.createdAt, p)).length
      };

      /* --- החלטות לפי ערכים וסעיפי מדיניות --- */
      const valueRows = values.map((v) => ({ id: v.id, name: v.name, decisions: pDecisions.filter((d) => d.valueIds.includes(v.id)) }));
      const policyRows = policy.map((s) => ({
        id: s.id, title: s.title, value: (values.find((v) => v.id === s.valueId) || {}).name || '',
        decisions: pDecisions.filter((d) => (d.policySectionIds || []).includes(s.id))
      })).sort((a, b) => b.decisions.length - a.decisions.length);

      /* --- נושאים --- */
      const topics = topicStats(protocols, meetings, p);
      const quarterly = SP.quarters().map((q) => ({ q, stats: topicStats(protocols, meetings, q) }));

      return {
        period: p, generatedAt: SP.nowStamp(), workplan, activity,
        values: valueRows, policy: policyRows, decisionsInPeriod: pDecisions.length,
        topics, quarterly, recurring: recurring(meetings, protocols, p)
      };
    },

    /* ---------- ייצוא ---------- */
    toCsv(r) {
      const cell = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
      const rows = [];
      const add = (...r2) => rows.push(r2);
      add('דוח ועדת החינוך – ' + r.period.label); add('נתוני הדגמה'); add();
      add('תוכנית עבודה'); add('משימות שמועד סיומן בתקופה', r.workplan.planned); add('הושלמו', r.workplan.done); add('פתוחות', r.workplan.open);
      add('נדחו או באיחור', r.workplan.late); add('משימות שנוספו במהלך התקופה', r.workplan.newTasks.length);
      add('שינויים בגאנט', r.workplan.changes.total); add('שינויי מועד', r.workplan.changes.dates); add('שינויי סטטוס', r.workplan.changes.status); add('שינויי אחראי', r.workplan.changes.owner);
      add(); add('תהליך', 'מתוכננות בתקופה', 'הושלמו בתקופה', 'סה״כ משימות בתהליך', 'מצב התהליך');
      r.workplan.processes.forEach((x) => add(x.name, x.planned, x.done, x.total, x.state));
      add(); add('פעילות הוועדה'); add('ישיבות שהתקיימו', r.activity.meetings); add('פרוטוקולים שפורסמו', r.activity.protocols); add('החלטות', r.activity.decisions);
      add('הערות על החלטות', r.activity.decisionComments); add('הערות לטיוטות פרוטוקול', r.activity.protocolComments);
      add(); add('ערך יסוד', 'מספר החלטות', 'החלטות'); r.values.forEach((v) => add(v.name, v.decisions.length, v.decisions.map((d) => d.number).join(' ')));
      add(); add('סעיף מדיניות', 'ערך', 'מספר החלטות'); r.policy.forEach((s) => add(s.title, s.value, s.decisions.length));
      add(); add('נושא', 'חלק יחסי בטקסט הפרוטוקולים (%)', 'מספר סעיפים', 'מספר ישיבות'); r.topics.rows.forEach((t) => add(t.name, t.share, t.sections, t.meetings));
      add(); add('נושאים חוזרים', 'סוג', 'ישיבות'); r.recurring.forEach((x) => add(x.topic, x.kind.label, x.hits.map((h) => F.dateShort(h.meeting.date)).join(' ')));
      return '﻿' + rows.map((x) => x.map(cell).join(',')).join('\r\n');
    },

    toWordHtml(r) {
      const e = A.core.util.esc;
      const table = (head, body) => '<table border="1" cellpadding="6" style="border-collapse:collapse;width:100%"><tr>' + head.map((h) => '<th style="background:#EEF3EA">' + e(h) + '</th>').join('') + '</tr>' +
        body.map((row) => '<tr>' + row.map((c) => '<td>' + e(c) + '</td>').join('') + '</tr>').join('') + '</table>';
      const w = r.workplan;
      return '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>דוח</title>' +
        '<style>body{font-family:Assistant,Arial,sans-serif;direction:rtl;text-align:right;font-size:11pt;line-height:1.5}h1{font-size:18pt;color:#536B55}h2{font-size:14pt;color:#536B55;margin-top:18pt}th,td{text-align:right;font-size:10.5pt}.note{color:#7C8580;font-size:9.5pt}</style></head>' +
        '<body dir="rtl"><h1>ועדת החינוך – קיבוץ אלונים</h1><p><b>דוח ' + e(r.period.label) + '</b><br><span class="note">הופק ' + e(F.date(r.generatedAt)) + ' · נתוני הדגמה · הדוח תיאורי ואינו כולל המלצות</span></p>' +
        '<h2>תוכנית עבודה – מתוכנן מול ביצוע</h2><p>בתקופה תוכננו ' + w.planned + ' משימות לסיום. ' + w.done + ' הושלמו, ' + w.open + ' פתוחות, ' + w.late + ' נדחו או באיחור. ' +
          'נוספו ' + w.newTasks.length + ' משימות מעבר לתוכנית המקורית, ונרשמו ' + w.changes.total + ' שינויים בגאנט (' + w.changes.dates + ' שינויי מועד, ' + w.changes.status + ' שינויי סטטוס, ' + w.changes.owner + ' שינויי אחראי).</p>' +
        table(['תהליך', 'מתוכננות בתקופה', 'הושלמו', 'סה״כ בתהליך', 'מצב'], w.processes.map((x) => [x.name, x.planned, x.done, x.total, x.state])) +
        '<h2>פעילות הוועדה</h2>' + table(['ישיבות', 'פרוטוקולים שפורסמו', 'החלטות', 'הערות על החלטות', 'הערות לטיוטות'], [[r.activity.meetings, r.activity.protocols, r.activity.decisions, r.activity.decisionComments, r.activity.protocolComments]]) +
        '<h2>החלטות לפי ערכי יסוד</h2>' + table(['ערך', 'החלטות', 'מספרי החלטות'], r.values.map((v) => [v.name, v.decisions.length, v.decisions.map((d) => d.number).join(', ')])) +
        '<p class="note">החלטה יכולה להיות משויכת ליותר מערך אחד. השיוך נעשה באישור היו״ר בעת יצירת ההחלטה.</p>' +
        '<h2>היקף העיסוק בנושאים</h2>' + table(['נושא', 'חלק יחסי (%)', 'סעיפים', 'ישיבות'], r.topics.rows.map((t) => [t.name, t.share, t.sections, t.meetings])) +
        '<p class="note">המדד מתאר את החלק היחסי של הנושא בטקסט הפרוטוקולים המאושרים, ואינו מודד זמן דיון בפועל.</p>' +
        (r.recurring.length ? '<h2>נושאים חוזרים</h2>' + table(['נושא', 'סוג', 'ישיבות'], r.recurring.map((x) => [x.topic, x.kind.label, x.hits.map((h) => F.dateShort(h.meeting.date)).join(', ')])) : '') +
        '</body></html>';
    }
  };
})(window.Alonim);
