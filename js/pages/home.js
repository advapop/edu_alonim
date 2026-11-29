/* ==========================================================
   מסך הבית – Dashboard
   ========================================================== */
(function (A) {
  'use strict';
  const { esc } = A.core.util;
  const F = A.core.format;
  const UI = A.ui;
  const { icon } = UI;
  const S = A.domain;

  function greeting() {
    const h = new Date().getHours();
    if (h < 12) return 'בוקר טוב';
    if (h < 17) return 'צהריים טובים';
    return 'ערב טוב';
  }

  function statCard({ ic, label, value, unit, sub, extra }) {
    return '<article class="card stat"><div class="stat-top"><span class="stat-label">' + esc(label) + '</span><span class="card-icon">' + icon(ic) + '</span></div>' +
      '<div class="stat-value num">' + esc(value) + (unit ? '<small>' + esc(unit) + '</small>' : '') + '</div>' +
      (extra || '') + '<div class="stat-sub">' + sub + '</div></article>';
  }

  function nextMeetingCard(m) {
    if (!m) return '<article class="card span-8">' + UI.cardHead({ icon: 'calendar', title: 'הישיבה הקרובה' }) + UI.empty('calendar', 'לא נקבעה ישיבה קרובה') + '</article>';
    return '<article class="card span-8">' +
      UI.cardHead({ icon: 'calendar', title: 'הישיבה הקרובה', link: { href: '#/meetings/' + m.id, label: 'לדף הישיבה' } }) +
      '<div class="meeting-body">' +
        '<div class="date-block"><span class="date-day num">' + F.parse(m.date).getDate() + '</span><span class="date-month">' + esc(F.month(m.date)) + '</span>' +
          '<span class="date-weekday">' + esc(F.weekday(m.date)) + '</span><span class="date-countdown">' + esc(F.inDays(m.date)) + '</span></div>' +
        '<div>' +
          '<h3 class="meeting-title">' + esc(m.title) + '</h3>' +
          '<div class="meta-row"><span>' + icon('clock') + '<span class="num">' + esc(m.time) + '</span></span><span>' + icon('pin') + esc(m.location) + '</span>' +
            (m.agendaPublishedAt ? UI.badge('סדר היום פורסם ב-' + F.dayMonth(m.agendaPublishedAt), 'success') : UI.badge('סדר היום טרם פורסם', 'neutral')) + '</div>' +
          ((m.agendaPublishedAt || A.services.session.can('meeting.manage'))
            ? '<h4 class="sub-title">נושאים לדיון · ' + m.agenda.length + '</h4>' +
              '<ol class="agenda-list">' + m.agenda.map((a, i) => '<li><span class="agenda-num num">' + (i + 1) + '</span><div><strong>' + esc(a.title) + '</strong>' + (a.details ? '<p>' + esc(a.details) + '</p>' : '') + '</div></li>').join('') + '</ol>'
            : '<p class="muted">סדר היום יפורסם כשבוע לפני הישיבה.</p>') +
        '</div>' +
      '</div></article>';
  }

  function pendingCard(items) {
    return '<article class="card span-4">' + UI.cardHead({ icon: 'checkCircle', title: 'ממתין להתייחסותי', subtitle: items.length ? items.length + ' פריטים' : '' }) +
      (items.length ? '<div class="list">' + items.map((p) =>
        '<a class="list-item pending-item" href="' + esc(p.href) + '"><span class="pending-icon' + (p.attention ? ' is-attention' : '') + '">' + icon(p.icon) + '</span>' +
        '<span class="list-main"><span class="list-title">' + esc(p.title) + '</span><span class="list-meta">' + esc(p.meta) + '</span></span></a>').join('') + '</div>'
        : UI.empty('checkCircle', 'אין פריטים הממתינים לך', 'כל הכבוד, הכול מעודכן')) +
      '</article>';
  }

  function workplanCard(model) {
    const c = model.stats.statusCounts;
    const seg = ['done', 'in_progress', 'delayed', 'planned'].map((k) => ({ label: S.TASK_STATUS[k].label, value: c[k], color: S.TASK_STATUS[k].color }));
    return '<article class="card span-8">' +
      UI.cardHead({ icon: 'gantt', title: 'תמונת מצב – תוכנית העבודה', subtitle: 'שנת פעילות ' + A.config.workYear.label + ' · לפי תהליכים', link: { href: '#/workplan', label: 'לגאנט המלא' } }) +
      '<div class="wp-body">' +
        '<div class="donut-wrap">' + UI.donut(seg, { value: model.stats.overallProgress + '%', label: 'התקדמות כוללת' }) +
          '<div class="legend">' + seg.map((s) => '<span><i style="background:' + s.color + '"></i>' + esc(s.label) + ' <b class="num">' + s.value + '</b></span>').join('') + '</div></div>' +
        '<div class="process-list">' + model.processRows.map((p) =>
          '<div class="process-row"><span class="process-name" title="' + esc(p.name) + '">' + esc(p.name) + '<span class="process-meta">' + p.done + '/' + p.total + ' משימות</span></span>' +
          '<span class="process-pct num">' + p.progress + '%</span>' + UI.progress(p.progress, p.hasDelay) + '</div>').join('') +
        '</div>' +
      '</div>' +
      '<p class="card-foot">ההתקדמות מחושבת כממוצע אחוזי ההתקדמות של המשימות בכל תהליך. תהליך המסומן באפרסק כולל משימה שנדחתה.</p>' +
      '</article>';
  }

  function upcomingTasksCard(tasks) {
    return '<article class="card span-4">' + UI.cardHead({ icon: 'clock', title: 'משימות קרובות', link: { href: '#/workplan', label: 'הכול' } }) +
      '<div class="list">' + tasks.map((t) => {
        const st = S.TASK_STATUS[t.status];
        const attn = t.status === 'delayed' || t.overdue;
        return '<a class="list-item" href="#/workplan"><span class="date-pill' + (attn ? ' is-attention' : '') + '"><strong class="num">' + F.parse(t.end).getDate() + '</strong><span>' + esc(F.monthShort(t.end)) + '</span></span>' +
          '<span class="list-main"><span class="list-title">' + esc(t.name) + '</span><span class="list-meta"><span>' + esc(t.ownerName) + '</span><span class="sep"></span>' + UI.badge(st.label, st.tone) + '</span></span></a>';
      }).join('') + '</div></article>';
  }

  function protocolsCard(list) {
    return '<article class="card span-4">' + UI.cardHead({ icon: 'file', title: 'פרוטוקולים אחרונים', link: { href: '#/knowledge/protocols', label: 'הכול' } }) +
      '<div class="list">' + list.map((p) => {
        const st = S.PROTOCOL_STATUS[p.status];
        const meta = p.status === 'comments' ? p.openComments + ' הערות · עד ' + F.dayMonth(p.commentsUntil) : 'פורסם ' + F.dateShort(p.publishedAt || p.updatedAt);
        return '<a class="list-item" href="#/protocols/' + esc(p.id) + '"><span class="list-main"><span class="list-title">' + esc(p.title) + '</span><span class="list-meta"><span>ישיבה ' + esc(F.dateShort(p.meeting.date)) + '</span><span class="sep"></span><span>' + esc(meta) + '</span></span></span>' + UI.badge(st.label, st.tone) + '</a>';
      }).join('') + '</div></article>';
  }

  function decisionsCard(list) {
    return '<article class="card span-4">' + UI.cardHead({ icon: 'scale', title: 'החלטות אחרונות', link: { href: '#/decisions', label: 'למאגר' } }) +
      '<div class="list">' + list.map((d) =>
        '<a class="list-item" href="#/decisions/' + esc(d.id) + '" style="align-items:flex-start"><span class="list-main"><span class="list-meta"><span class="id-tag ltr num">' + esc(d.number) + '</span><span>' + esc(F.dateShort(d.date)) + '</span>' +
          (d.commentCount ? '<span class="sep"></span><span style="display:inline-flex;gap:4px;align-items:center">' + icon('message', 'icon-sm') + d.commentCount + ' הערות</span>' : '') + '</span>' +
          '<span class="list-title" style="white-space:normal">' + esc(d.title) + '</span>' +
          '<span class="chips">' + d.valueNames.map((v) => '<span class="chip">' + esc(v) + '</span>').join('') + '</span></span></a>').join('') +
      '</div></article>';
  }

  function activityCard(list) {
    return '<article class="card span-4">' + UI.cardHead({ icon: 'bell', title: 'פעילות אחרונה' }) +
      '<ol class="timeline">' + list.map((a) =>
        '<li><span class="tl-icon">' + icon(a.icon) + '</span><div class="tl-body"><p><strong>' + esc(a.action) + '</strong>' + (a.refTitle ? ' · ' + esc(a.refTitle) : '') + '</p>' +
        '<small>' + esc(a.userName) + ' · ' + esc(a.when) + '</small></div></li>').join('') +
      '</ol></article>';
  }

  function valuesCard(items) {
    const total = items.reduce((s, i) => s + i.count, 0);
    return '<article class="card span-8">' + UI.cardHead({ icon: 'layers', title: 'החלטות לפי ערכי יסוד', subtitle: total + ' שיוכים · החלטה יכולה להיות משויכת ליותר מערך אחד', link: { href: '#/reports', label: 'לדוחות ונתונים' } }) +
      UI.columns(items) +
      '<p class="card-foot">השיוך לערכים נעשה בעת יצירת החלטה, באישור היו״ר. הנתון מתאר את מספר ההחלטות המשויכות לכל ערך ואינו מדד להערכה.</p>' +
      '</article>';
  }

  function quickLinksCard(canManage) {
    const links = [
      canManage ? { primary: true, ic: 'plus', label: 'יצירת ישיבה', sub: 'תאריך, שעה וסדר יום', href: '#/meetings?new=1' } : { ic: 'calendar', label: 'ישיבות ופרוטוקולים', sub: 'סדרי יום ופרוטוקולים', href: '#/meetings' },
      { ic: 'scale', label: 'מאגר ההחלטות', sub: 'חיפוש וסינון', href: '#/decisions' },
      { ic: 'book', label: 'מרכז הידע', sub: 'ערכים, מדיניות ונהלים', href: '#/knowledge/values' },
      { ic: 'gantt', label: 'תוכנית העבודה', sub: 'גאנט שנתי', href: '#/workplan' }
    ];
    return '<article class="card span-4">' + UI.cardHead({ title: 'קיצורי דרך' }) +
      '<div class="quick-grid">' + links.map((l) => {
        const inner = '<span class="card-icon">' + icon(l.ic) + '</span><span>' + esc(l.label) + '<small>' + esc(l.sub) + '</small></span>';
        return l.href
          ? '<a class="quick-link' + (l.primary ? ' is-primary' : '') + '" href="' + l.href + '">' + inner + '</a>'
          : '<button class="quick-link' + (l.primary ? ' is-primary' : '') + '" data-action="' + l.action + '" data-msg="' + esc(l.msg) + '">' + inner + '</button>';
      }).join('') + '</div></article>';
  }

  A.pages.home = {
    title: 'דף הבית',
    async render(el) {
      const user = A.services.session.currentUser();
      const canManage = A.services.session.can('meeting.manage');
      const m = await A.services.dashboard.getHomeModel(user);
      const today = A.core.clock.today();
      const s = m.stats;

      /* באנר עליון לכל רוחב האזור: האיור משמאל ונמוג אל הרקע, הברכה מימין */
      el.innerHTML = '<header class="home-hero"><div class="home-hero-img" aria-hidden="true"></div>' +
          '<div class="home-hero-inner"><div class="home-hero-text">' +
            '<h1 class="home-hero-title">' + greeting() + ', ' + esc(user.displayName.split(' ')[0]) + '</h1>' +
            '<p class="home-hero-sub">ועדת החינוך – קיבוץ אלונים</p>' +
            '<svg class="home-hero-swoosh" viewBox="0 0 160 14" aria-hidden="true"><path d="M2 11 C 45 2, 105 0, 158 6" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>' +
            '<p class="home-hero-meta">' + esc(F.weekday(today)) + ', ' + esc(F.date(today)) + ' · שנת פעילות ' + esc(A.config.workYear.label) + '</p>' +
            '<div class="page-actions">' +
              (canManage ? '<a class="btn btn-primary" href="#/meetings?new=1">' + icon('plus') + 'ישיבה חדשה</a>' : '') +
              '<a class="btn btn-secondary" href="#/decisions">' + icon('scale') + 'מאגר ההחלטות</a>' +
            '</div>' +
          '</div></div></header>' +
        '<div class="page home-page">' +

        '<section class="stats-grid" aria-label="נתונים מרכזיים">' +
          statCard({ ic: 'scale', label: 'החלטות ב-' + today.getFullYear(), value: s.decisionsThisYear, sub: '<span class="hl">' + s.decisionsLastMeeting + '</span> בישיבה האחרונה' }) +
          statCard({ ic: 'file', label: 'פרוטוקולים שפורסמו', value: s.protocolsPublished, unit: '/ ' + s.protocolsTotal, sub: s.protocolsOpen ? '<span class="hl-attn">' + s.protocolsOpen + '</span> פתוח להערות' : 'הכול פורסם' }) +
          statCard({ ic: 'gantt', label: 'התקדמות תוכנית העבודה', value: s.overallProgress, unit: '%', extra: UI.progress(s.overallProgress), sub: '<span class="hl">' + s.statusCounts.done + '</span> הושלמו · ' + s.statusCounts.in_progress + ' בביצוע' }) +
          statCard({ ic: 'message', label: 'הערות על החלטות', value: s.openComments, sub: canManage ? 'ממתינות להבאה לדיון' : 'גלויות לכל חברי הוועדה' }) +
        '</section>' +

        '<section class="dash-grid">' +
          nextMeetingCard(m.nextMeeting) +
          pendingCard(m.pending) +
          workplanCard(m) +
          upcomingTasksCard(m.upcomingTasks) +
          protocolsCard(m.recentProtocols) +
          decisionsCard(m.recentDecisions) +
          activityCard(m.recentActivity) +
          valuesCard(m.valuesChart) +
          quickLinksCard(canManage) +
        '</section>' +
      '</div>';
    }
  };
})(window.Alonim);
