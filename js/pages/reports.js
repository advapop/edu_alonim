/* ==========================================================
   דוחות ונתונים – רבעוני / שנתי
   כל מדד מלווה בהסבר קצר כדי למנוע פרשנות שגויה (סעיף 13.4).
   ========================================================== */
(function (A) {
  'use strict';
  const { esc } = A.core.util;
  const F = A.core.format;
  const UI = A.ui;
  const { icon } = UI;
  const RP = A.services.reports;

  let periodId = 'year';

  const note = (text) => '<p class="metric-note">' + icon('info', 'icon-sm') + '<span>' + esc(text) + '</span></p>';
  const tile = (label, value, sub, attention) => '<div class="mini-tile' + (attention ? ' is-attention' : '') + '"><span>' + esc(label) + '</span><strong class="num">' + esc(value) + '</strong>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>';

  function hbar(label, value, max, display, meta) {
    const w = max ? Math.max((value / max) * 100, value ? 2 : 0) : 0;
    return '<span class="hbar-label">' + esc(label) + (meta ? '<small>' + esc(meta) + '</small>' : '') + '</span>' +
      '<span class="hbar-track" aria-hidden="true"><span class="hbar-fill" style="width:' + w + '%"></span></span>' +
      '<span class="hbar-val num">' + esc(display) + '</span>';
  }

  function workplanSection(w, p) {
    const rate = w.dueSoFar ? Math.round((w.doneOfDue / w.dueSoFar) * 100) : null;
    const ch = w.changes;
    return '<article class="card report-card">' +
      UI.cardHead({ icon: 'gantt', title: 'תוכנית עבודה: מתוכנן מול ביצוע', link: { href: '#/workplan', label: 'לגאנט' } }) +
      '<div class="mini-tiles">' +
        tile('מועד הסיום בתקופה', w.planned, 'משימות') + tile('הושלמו', w.done, w.planned ? Math.round((w.done / w.planned) * 100) + '% מהמתוכנן' : '') +
        tile('פתוחות', w.open, '') + tile('נדחו או באיחור', w.late, '', w.late > 0) +
      '</div>' +
      (rate != null ? '<div class="rate-row"><span>מתוך ' + w.dueSoFar + ' משימות שמועד הסיום שלהן כבר עבר, ' + w.doneOfDue + ' הושלמו</span>' + UI.progress(rate, rate < 100) + '<strong class="num">' + rate + '%</strong></div>' : '') +
      note('"מתוכנן" = משימות שמועד הסיום המתוכנן שלהן נופל בתקופה. משימות שבוטלו אינן נספרות.') +
      '<div class="report-split">' +
        '<div><h3 class="sub-title">תהליכים</h3><div class="table-wrap"><table class="table table-static table-compact"><thead><tr><th scope="col">תהליך</th><th scope="col">מתוכננות</th><th scope="col">הושלמו</th><th scope="col">מצב התהליך</th></tr></thead><tbody>' +
          w.processes.map((x) => '<tr><td>' + esc(x.name) + '</td><td class="num">' + x.planned + '</td><td class="num">' + x.done + '</td><td>' +
            UI.badge(x.state, x.state === 'הושלם' ? 'success' : 'neutral') + '</td></tr>').join('') +
        '</tbody></table></div>' + note('"מצב התהליך" מתייחס לכל משימות התהליך בשנה, לא רק לתקופה שנבחרה.') + '</div>' +
        '<div><h3 class="sub-title">שינויים בתוכנית</h3>' +
          '<ul class="kv-list"><li><span>סה״כ שינויים</span><strong class="num">' + ch.total + '</strong></li><li><span>שינויי מועד</span><strong class="num">' + ch.dates + '</strong></li>' +
          '<li><span>שינויי סטטוס</span><strong class="num">' + ch.status + '</strong></li><li><span>שינויי אחראי</span><strong class="num">' + ch.owner + '</strong></li>' +
          '<li><span>סימון "נדחה"</span><strong class="num">' + ch.postponed + '</strong></li><li><span>ביטולים ומחיקות</span><strong class="num">' + ch.cancelled + '</strong></li>' +
          '<li><span>משימות שנוספו</span><strong class="num">' + w.newTasks.length + '</strong></li></ul>' +
          (w.newTasks.length ? '<h4 class="mini-title">משימות שנוספו במהלך התקופה</h4><ul class="plain-list">' + w.newTasks.map((t) => '<li>' + icon('plus', 'icon-sm') + '<span>' + esc(t.name) + ' <span class="muted num">· ' + esc(F.dateShort(t.createdAt)) + '</span></span></li>').join('') + '</ul>' : '') +
          (w.postponements.length ? '<h4 class="mini-title">דחיות ושינויי מועד</h4><ul class="plain-list">' + w.postponements.slice(0, 6).map((c) => '<li>' + icon('clock', 'icon-sm') + '<span>' + esc(c.taskName) + ' <span class="muted">· ' + esc(c.label) + (c.to ? ': ' + esc(c.to) : '') + '</span></span></li>').join('') + '</ul>' : '') +
        '</div>' +
      '</div></article>';
  }

  function activitySection(a) {
    return '<article class="card report-card">' + UI.cardHead({ icon: 'calendar', title: 'פעילות הוועדה' }) +
      '<div class="mini-tiles mini-tiles-5">' + tile('ישיבות שהתקיימו', a.meetings) + tile('פרוטוקולים שפורסמו', a.protocols) + tile('החלטות', a.decisions) +
        tile('הערות על החלטות', a.decisionComments) + tile('הערות לטיוטות פרוטוקול', a.protocolComments) + '</div>' +
      note('ספירה של פעולות שתאריכן בתקופה שנבחרה.') + '</article>';
  }

  function valuesSection(r) {
    const max = Math.max(1, ...r.values.map((v) => v.decisions.length));
    return '<article class="card report-card">' + UI.cardHead({ icon: 'layers', title: 'החלטות לפי ערכי יסוד וסעיפי מדיניות', subtitle: r.decisionsInPeriod + ' החלטות בתקופה' }) +
      '<div class="report-split"><div><h3 class="sub-title">לפי ערך יסוד</h3><div class="hbars">' +
        r.values.map((v) => '<details class="hbar-item"' + (v.decisions.length ? '' : ' data-empty') + '><summary class="hbar-row">' + hbar(v.name, v.decisions.length, max, v.decisions.length) + '</summary>' +
          (v.decisions.length ? '<ul class="plain-list hbar-detail">' + v.decisions.map((d) => '<li><span class="id-tag ltr num">' + esc(d.number) + '</span><a class="link" href="#/decisions/' + esc(d.id) + '">' + esc(d.title) + '</a></li>').join('') + '</ul>' : '') +
        '</details>').join('') + '</div>' +
        note('החלטה יכולה להיות משויכת ליותר מערך אחד. השיוך נעשה באישור היו״ר בעת יצירת ההחלטה, ולא מתוך נושאי הדיון. לחיצה על ערך מציגה את ההחלטות.') + '</div>' +
      '<div><h3 class="sub-title">לפי סעיף מדיניות</h3><div class="table-wrap"><table class="table table-static table-compact"><thead><tr><th scope="col">סעיף</th><th scope="col">ערך</th><th scope="col">החלטות</th></tr></thead><tbody>' +
        r.policy.map((s) => '<tr><td><a class="link" href="#/knowledge/values/' + esc(s.id) + '">' + esc(s.title) + '</a></td><td class="cell-muted">' + esc(s.value) + '</td><td class="num">' +
          (s.decisions.length ? '<a class="link" href="#/decisions?policy=' + esc(s.id) + '">' + s.decisions.length + '</a>' : '0') + '</td></tr>').join('') +
      '</tbody></table></div></div></div></article>';
  }

  function topicsSection(r) {
    const t = r.topics;
    const max = Math.max(1, ...t.rows.map((x) => x.share));
    return '<article class="card report-card">' + UI.cardHead({ icon: 'chart', title: 'היקף העיסוק בנושאים', subtitle: 'לפי ' + F.plural(t.protocolsCount, 'פרוטוקול מאושר אחד', 'פרוטוקולים מאושרים') + ' בתקופה' }) +
      (t.protocolsCount
        ? '<div class="hbars">' + t.rows.map((x) => '<div class="hbar-row">' + hbar(x.name, x.share, max, x.share + '%', x.sections ? F.plural(x.sections, 'סעיף אחד', 'סעיפים') + ' · ' + F.plural(x.meetings, 'ישיבה אחת', 'ישיבות') : 'לא הופיע') + '</div>').join('') + '</div>'
        : '<p class="muted">אין פרוטוקולים מאושרים בתקופה זו.</p>') +
      note('המדד מתאר את החלק היחסי של כל נושא בטקסט הפרוטוקולים המאושרים, ולא את משך הדיון בפועל. סעיף יכול להשתייך ליותר מנושא אחד, ולכן הסכום עשוי לעלות על 100%.') +
      note('בפרוטוטייפ הנושאים מזוהים לפי מילות מפתח קבועות. בהמשך יתווסף ניתוח AI, רק לאחר בדיקת אבטחה ופרטיות.') +
      '<h3 class="sub-title" style="margin-top:18px">השוואה בין רבעונים</h3>' +
      '<div class="table-wrap"><table class="table table-static table-compact"><thead><tr><th scope="col">נושא</th>' +
        r.quarterly.map((q) => '<th scope="col">' + esc(q.q.short) + '</th>').join('') + '</tr></thead><tbody>' +
        RP.TOPICS.map((tp) => '<tr><td>' + esc(tp.name) + '</td>' + r.quarterly.map((q) => {
          if (!q.stats.protocolsCount) return '<td class="cell-muted">—</td>';
          const row = q.stats.rows.find((x) => x.id === tp.id);
          return '<td class="num">' + row.share + '%</td>';
        }).join('') + '</tr>').join('') +
      '</tbody></table></div>' + note('"—" = אין עדיין פרוטוקולים מאושרים ברבעון.') +
      '</article>';
  }

  function recurringSection(list) {
    return '<article class="card report-card">' + UI.cardHead({ icon: 'clock', title: 'נושאים חוזרים', subtitle: 'נושאים שעלו ביותר מישיבה אחת בתקופה' }) +
      (list.length
        ? '<div class="recurring">' + list.map((x) => '<div class="recurring-item"><div class="recurring-head"><strong>' + esc(x.topic) + '</strong>' + UI.badge(x.kind.label, x.kind.tone) + '</div>' +
            '<ul class="plain-list">' + x.hits.map((h) => '<li>' + icon('calendar', 'icon-sm') + '<span><a class="link" href="#/meetings/' + esc(h.meeting.id) + '">' + esc(F.dateShort(h.meeting.date)) + '</a> · ' + esc(h.items.join(', ')) +
              (h.decided ? ' <span class="muted">· נרשמה החלטה</span>' : '') + (h.protocol ? ' · <a class="link" href="#/protocols/' + esc(h.protocol.id) + '">לפרוטוקול</a>' : '') + '</span></li>').join('') +
          '</ul></div>').join('') + '</div>'
        : '<p class="muted">לא זוהו נושאים שחזרו ביותר מישיבה אחת בתקופה.</p>') +
      note('הזיהוי מבוסס על נושאי סדר היום והנקודות שנרשמו בישיבות. "נרשמה החלטה" = הנושא סומן "הניב החלטה" בישיבה.') +
      '</article>';
  }

  async function render(el) {
    const r = await RP.build(periodId);
    const periods = RP.periods();
    el.innerHTML = '<div class="page report-page">' +
      '<header class="page-head"><div><p class="eyebrow">נתונים</p><h1 class="page-title">דוחות ונתונים</h1>' +
        '<p class="page-sub">נתונים תיאוריים והשוואתיים על עבודת הוועדה, גלויים לכל חברי הוועדה. המערכת אינה מציגה המלצות.</p></div>' +
        '<div class="page-actions no-print">' +
          '<button class="btn btn-secondary" data-act="pdf">' + icon('file') + 'PDF</button>' +
          '<button class="btn btn-secondary" data-act="excel">' + icon('download') + 'Excel</button>' +
          '<button class="btn btn-secondary" data-act="word">' + icon('download') + 'Word</button>' +
        '</div></header>' +
      '<div class="period-bar"><div class="segmented period-toggle no-print" role="group" aria-label="תקופת הדוח">' + periods.map((p) =>
        '<button type="button" data-period="' + p.id + '" aria-pressed="' + (p.id === r.period.id) + '">' + esc(p.short) + '</button>').join('') + '</div>' +
        '<p class="period-label"><strong>' + esc(r.period.label) + '</strong> <span class="muted">· ' + esc(F.dateShort(r.period.from)) + ' – ' + esc(F.dateShort(r.period.to)) + ' · נכון ל-' + esc(F.dateShort(A.config.demoToday)) + '</span></p></div>' +
      '<div class="report-stack">' + workplanSection(r.workplan, r.period) + activitySection(r.activity) + valuesSection(r) + topicsSection(r) + recurringSection(r.recurring) + '</div>' +
      '<p class="print-only print-foot">ועדת החינוך – קיבוץ אלונים · ' + esc(r.period.label) + ' · נתוני הדגמה</p>' +
    '</div>';

    const root = el.firstElementChild;
    root.addEventListener('click', (e) => {
      const pb = e.target.closest('[data-period]');
      if (pb) { periodId = pb.dataset.period; A.core.router.refresh(); return; }
      const act = e.target.closest('[data-act]');
      if (!act) return;
      const name = 'דוח ועדת החינוך – ' + r.period.label;
      if (act.dataset.act === 'excel') { UI.download(name + '.csv', RP.toCsv(r), 'text/csv;charset=utf-8'); UI.toast('קובץ ה-Excel ירד'); }
      if (act.dataset.act === 'word') { UI.download(name + '.doc', RP.toWordHtml(r), 'application/msword'); UI.toast('קובץ ה-Word ירד'); }
      if (act.dataset.act === 'pdf') {
        const prev = document.title;
        document.title = name;
        root.querySelectorAll('details.hbar-item').forEach((d) => { d.open = true; });
        window.print();
        document.title = prev;
      }
    });
  }

  A.pages.reports = { title: 'דוחות ונתונים', render };
})(window.Alonim);
