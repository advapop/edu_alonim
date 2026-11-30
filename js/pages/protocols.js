/* ==========================================================
   פרוטוקולים – דף פרוטוקול (עריכה, הערות, פרסום, ייצוא) ורשימת פרוטוקולים
   ========================================================== */
(function (A) {
  'use strict';
  const { esc } = A.core.util;
  const F = A.core.format;
  const UI = A.ui;
  const { icon } = UI;
  const P = A.services.protocols;
  const session = A.services.session;
  const PS = A.domain.PROTOCOL_STATUS;

  const COMMENT_STATUS = {
    open: { label: 'ממתינה לטיפול', tone: 'attention' },
    accepted: { label: 'התקבלה', tone: 'success' },
    rejected: { label: 'לא התקבלה', tone: 'neutral' }
  };
  /* שלבים לכל סוג מסמך (סטטוס עצמאי לכל אחד) */
  const STEPS = {
    internal: [{ id: 'draft', label: 'טיוטה' }, { id: 'comments', label: 'בבדיקה' }, { id: 'published', label: 'מאושר' }],
    public: [{ id: 'draft', label: 'טיוטה' }, { id: 'comments', label: 'בבדיקה' }, { id: 'approved', label: 'מאושר' }, { id: 'published', label: 'פורסם' }]
  };
  const KIND = A.domain.PROTOCOL_KIND;
  /* "סעיף" מדומה להערות על הפרוטוקול כולו */
  const GENERAL = { id: 'general', heading: 'הפרוטוקול כולו' };

  function stepper(p) {
    const steps = STEPS[p.kind];
    const done = p.status === 'published';
    const cur = steps.findIndex((s) => s.id === p.status);
    return '<ol class="stepper" aria-label="מצב המסמך">' + steps.map((s, i) =>
      '<li class="' + (i < cur || done ? 'is-done' : i === cur ? 'is-current' : '') + '"' + (i === cur ? ' aria-current="step"' : '') + '>' +
        '<span class="step-dot">' + (i < cur || done ? icon('check', 'icon-sm') : (i + 1)) + '</span><span>' + esc(s.label) + '</span></li>').join('') + '</ol>';
  }

  /* פס צבעוני שמבחין בבירור בין פנימי לציבורי, עם קישור למסמך השני של אותה ישיבה */
  function kindBar(p, isChair) {
    const k = KIND[p.kind];
    let link = '';
    if (p.sibling) link = '<a class="btn btn-ghost btn-sm" href="#/protocols/' + esc(p.sibling.id) + '">' + icon('file', 'icon-sm') + (p.sibling.kind === 'public' ? 'לגרסה לפרסום' : 'לפרוטוקול הפנימי') + '</a>';
    else if (p.kind === 'internal' && isChair && !p.siblingHidden) link = '<button class="btn btn-secondary btn-sm" data-act="make-public">' + icon('plus', 'icon-sm') + 'יצירת גרסה לפרסום בקהילה</button>';
    return '<div class="kind-bar ' + k.cls + '"><span class="kind-tag">' + icon(p.kind === 'public' ? 'users' : 'shield', 'icon-sm') + esc(k.label) + '</span>' +
      '<span class="kind-note">' + esc(k.note) + '</span>' + link + '</div>';
  }

  function banner(p, isChair) {
    const open = p.comments.filter((c) => c.status === 'open').length;
    const doc = p.kind === 'public' ? 'הגרסה לפרסום' : 'הפרוטוקול';
    let text;
    if (p.archived) text = 'המסמך בארכיון (שנת פעילות שהסתיימה). הקישור בין שני המסמכים של הישיבה נשמר.';
    else if (p.status === 'draft') text = 'הטיוטה גלויה לך בלבד. כשהיא מוכנה, שלחי אותה לבדיקה. טיפ: שורה שמתחילה ב"- " תוצג כתבליט, ושורה קצרה שמסתיימת בנקודתיים תוצג ככותרת משנה.';
    else if (p.status === 'comments') text = isChair
      ? doc + ' בבדיקה עד ' + F.dayMonth(p.commentsUntil) + ' (' + F.inDays(p.commentsUntil) + ') · ' + open + ' הערות ממתינות לטיפולך. רק את עורכת את הנוסח.'
      : 'אפשר להעיר בתחתית העמוד עד ' + F.dayMonth(p.commentsUntil) + ' (' + F.inDays(p.commentsUntil) + '). רק היו״ר ומנהלי המערכת עורכים את הנוסח.';
    else if (p.status === 'approved') text = 'הגרסה לפרסום אושרה. היא תוצג כ"פורסמה" רק אחרי לחיצה מפורשת על "פרסום בקהילה". אחרי הפרסום מורידים קובץ Word ומפיצים לקהילה.';
    else text = p.kind === 'public'
      ? 'פורסם בקהילה ב-' + F.date(p.publishedAt) + '. להפצה: "ייצוא ל-Word".'
      : 'הפרוטוקול הפנימי אושר ב-' + F.date(p.publishedAt) + '. הוא גלוי לחברי הוועדה בלבד.';
    return '<div class="banner banner-' + p.status + '">' + icon(p.status === 'published' ? 'checkCircle' : 'info') + '<p>' + esc(text) + '</p></div>';
  }

  function versionsCard(p, isChair) {
    if (!p.versions.length && !isChair) return '';
    return '<article class="card">' + UI.cardHead({ icon: 'clock', title: 'גרסאות ושינויים', subtitle: F.plural(p.versions.length, 'גרסה שמורה אחת', 'גרסאות שמורות') }) +
      (p.versions.length ? '<ol class="version-list">' + p.versions.slice(0, 8).map((v, i) =>
        '<li><div class="list-main"><span class="list-title" style="white-space:normal">' + esc(v.label) + '</span>' +
        '<span class="list-meta"><span class="num">' + esc(F.dateShort(v.at.slice(0, 10)) + ' ' + v.at.slice(11, 16)) + '</span>' + (v.byName ? '<span class="sep"></span><span>' + esc(v.byName) + '</span>' : '') + '</span></div>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-version="' + i + '">צפייה</button></li>').join('') + '</ol>' : '<p class="muted">עדיין אין גרסאות שמורות.</p>') +
      (isChair && (p.status === 'draft' || p.status === 'comments') ? '<button class="btn btn-ghost" data-act="save-version" style="margin-top:10px">' + icon('archive', 'icon-sm') + 'שמירת גרסה עכשיו</button>' : '') +
    '</article>';
  }

  function showVersion(v) {
    UI.modal({
      title: 'גרסה: ' + v.label, wide: true,
      body: '<p class="help">' + esc(F.date(v.at.slice(0, 10)) + ', ' + v.at.slice(11, 16)) + (v.byName ? ' · ' + esc(v.byName) : '') + '</p>' +
        '<p><strong>שותפים:</strong> ' + esc(v.attendees || '—') + '<br><strong>נעדרו:</strong> ' + esc(v.absentees || '—') + '</p>' +
        v.sections.map((s, i) => '<h3 class="sub-title">' + (i + 1) + '. ' + esc(s.heading) + '</h3><div class="proto-body">' + UI.richText(s.body) + '</div>' +
          (s.decision ? '<div class="proto-decision"><strong>הצעה והחלטה</strong>' + UI.richText(s.decision) + '</div>' : '')).join(''),
      footer: '<button type="button" class="btn btn-secondary" data-close>סגירה</button>'
    });
  }

  function commentHtml(c, p, isChair) {
    const st = COMMENT_STATUS[c.status];
    const canHandle = isChair && !p.archived && ['comments', 'approved', 'published'].includes(p.status);
    return '<li class="s-comment is-' + c.status + '" data-cid="' + esc(c.id) + '">' + UI.avatar(c.userName, true) +
      '<div class="comment-body"><div class="comment-head"><strong>' + esc(c.userName) + '</strong><span class="muted">' + esc(c.userTitle) + ' · ' + esc(c.when) + '</span>' + UI.badge(st.label, st.tone) + '</div>' +
      '<p>' + esc(c.text) + '</p>' +
      (canHandle ? '<div class="comment-actions">' + (c.status === 'open'
        ? '<button type="button" class="btn btn-secondary btn-sm" data-handle="accepted">' + icon('check', 'icon-sm') + 'התקבלה</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-handle="rejected">לא התקבלה</button>'
        : '<button type="button" class="btn btn-ghost btn-sm" data-handle="open">החזרה לממתינות</button>') + '</div>' : '') +
      '</div></li>';
  }

  /* הערות: טופס אחד בתחתית הפרוטוקול ("general"), פתוח להערות וגם אחרי פרסום.
     הערות ישנות שנכתבו לנושא מסוים ממשיכות להופיע מתחת לנושא. */
  const commentsOpen = (p) => !p.archived && ['comments', 'approved', 'published'].includes(p.status);
  function sectionCommentsHtml(s, p, isChair) {
    const list = p.comments.filter((c) => c.sectionId === s.id);
    const gen = s.id === 'general';
    const canComment = gen && session.can('protocol.comment') && commentsOpen(p);
    if (p.status === 'draft' || (!list.length && !canComment)) return '';
    const items = list.length ? '<ul class="s-comments">' + list.map((c) => commentHtml(c, p, isChair)).join('') + '</ul>' : '';
    const form = canComment
      ? '<button type="button" class="btn ' + (gen ? 'btn-secondary' : 'btn-ghost') + ' btn-sm" data-comment-open>' + icon('message', 'icon-sm') + (gen ? 'הערה על הפרוטוקול כולו' : 'הערה או הצעת תיקון לנושא זה') + '</button>' +
        '<form class="comment-form" data-comment-form hidden novalidate>' +
          '<label class="field-label" for="c-' + esc(s.id) + '">' + (gen ? 'ההערה שלך על הפרוטוקול' : 'ההערה שלך לנושא "' + esc(s.heading) + '"') + '</label>' +
          '<textarea class="textarea" id="c-' + esc(s.id) + '" rows="3" maxlength="1000" placeholder="לדוגמה: הצעת נוסח חלופי או תיקון עובדתי"></textarea>' +
          '<div class="form-actions"><span class="help">ההערה גלויה לכל חברי הוועדה. היו״ר תחליט אם לקבל אותה.</span>' +
          '<div class="btn-row"><button class="btn btn-primary btn-sm" type="submit">שליחת ההערה</button><button class="btn btn-ghost btn-sm" type="button" data-comment-cancel>ביטול</button></div></div>' +
        '</form>'
      : '';
    const inner = (gen ? (list.length ? '<div class="sub-title">הערות על הפרוטוקול כולו · ' + list.length + '</div>' : '') : '<div class="sub-title">הערות לנושא · ' + list.length + '</div>') + items + form;
    return p.status === 'published' && !gen
      ? '<details class="section-comments"><summary>היסטוריית הערות לנושא (' + list.length + ')</summary>' + items + '</details>'
      : '<div class="section-comments">' + inner + '</div>';
  }

  function decisionBox(s) {
    if (!s.decision) return '';
    return '<div class="proto-decision"><div class="proto-decision-head"><strong>הצעה והחלטה</strong>' + (s.vote ? UI.badge(s.vote, 'success') : '') + '</div>' +
      '<div class="proto-body">' + UI.richText(s.decision) + '</div></div>';
  }

  function sectionHtml(s, p, isChair, editable, i) {
    const id = esc(s.id);
    return '<article class="card proto-section" data-sid="' + id + '">' +
      (editable
        ? '<div class="proto-edit">' +
            '<div class="proto-edit-head"><span class="proto-num num">' + (i + 1) + '</span>' +
            '<label class="sr-only" for="h-' + id + '">כותרת הנושא</label>' +
            '<input class="input proto-heading-input" id="h-' + id + '" data-heading value="' + esc(s.heading) + '" maxlength="140"></div>' +
            '<label class="sr-only" for="b-' + id + '">תוכן הנושא</label>' +
            '<textarea class="textarea" id="b-' + id + '" data-body rows="5" placeholder="תוכן הדיון">' + esc(s.body) + '</textarea>' +
            '<details class="proto-decision-edit"' + (s.decision ? ' open' : '') + '><summary>הצעה והחלטה בנושא זה</summary>' +
              '<label class="field-label" for="d-' + id + '">נוסח ההחלטה</label>' +
              '<textarea class="textarea" id="d-' + id + '" data-decision rows="2" placeholder="לדוגמה: ההצעה אושרה פה אחד. …">' + esc(s.decision || '') + '</textarea>' +
              '<label class="field-label" for="v-' + id + '">תוצאת ההצבעה</label>' +
              '<input class="input" id="v-' + id + '" data-vote maxlength="60" value="' + esc(s.vote || '') + '" placeholder="לדוגמה: אושר פה אחד">' +
            '</details>' +
            '<div class="proto-edit-foot"><span class="save-state" aria-live="polite"></span>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-remove-section>' + icon('trash', 'icon-sm') + 'הסרת הנושא</button></div>' +
          '</div>'
        : '<h2 class="proto-heading"><span class="proto-num num">' + (i + 1) + '</span>' + esc(s.heading) + '</h2>' +
          '<div class="proto-body">' + (s.body ? UI.richText(s.body) : '<p class="muted">אין תוכן בנושא זה.</p>') + '</div>' + decisionBox(s)) +
      '<div data-comments-slot>' + sectionCommentsHtml(s, p, isChair) + '</div>' +
      '</article>';
  }

  /* ראש הפרוטוקול לפי התבנית: כותרת, פרטי ישיבה, מספר, שותפים ונעדרים */
  function headHtml(p, editable) {
    const numBox = '<div class="proto-number"><small>מספר פרוטוקול</small>' +
      (editable ? '<input class="input num" data-meta="number" maxlength="6" value="' + esc(p.number || '') + '" aria-label="מספר פרוטוקול">' : '<strong class="num">' + esc(p.number || '—') + '</strong>') + '</div>';
    const people = (key, label, ph) => '<div class="proto-panel"><h3>' + label + '</h3>' +
      (editable ? '<textarea class="textarea" rows="2" data-meta="' + key + '" aria-label="' + label + '" placeholder="' + ph + '">' + esc(p[key] || '') + '</textarea>'
        : '<p>' + (p[key] ? esc(p[key]) : '<span class="muted">—</span>') + '</p>') + '</div>';
    return '<article class="card proto-doc-head" data-meta-card>' +
      '<div class="proto-doc-top"><div><p class="proto-kicker">קיבוץ אלונים | ועדת חינוך</p><h2 class="proto-doc-title">פרוטוקול ישיבת ועדת חינוך</h2>' +
        '<p class="muted">' + esc(P.metaLine(p)) + '</p>' +
        (editable ? '<label class="proto-end"><span>שעת סיום</span><input class="input" type="time" data-meta="endTime" value="' + esc(p.endTime || '') + '"></label>' : '') +
      '</div>' + numBox + '</div>' +
      '<div class="proto-people">' + people('attendees', 'שותפים לישיבה', 'שמות, מופרדים בפסיקים') + people('absentees', 'נעדרו', 'שמות, מופרדים בפסיקים') + '</div>' +
      (editable ? '<span class="save-state" aria-live="polite"></span>' : '') +
    '</article>';
  }

  function taskRow(t) {
    return '<tr data-tid="' + esc(t.id || '') + '"><td><input class="input" data-t="task" value="' + esc(t.task || '') + '" aria-label="משימה" placeholder="משימה"></td>' +
      '<td><input class="input" data-t="owner" value="' + esc(t.owner || '') + '" aria-label="אחראי/ת" placeholder="אחראי/ת"></td>' +
      '<td><input class="input" type="date" data-t="due" value="' + esc(t.due || '') + '" aria-label="עד תאריך"></td>' +
      '<td><button type="button" class="icon-btn icon-btn-sm" data-task-remove aria-label="הסרת המשימה" title="הסרה">' + icon('trash', 'icon-sm') + '</button></td></tr>';
  }

  function tasksHtml(p, editable) {
    const tasks = (p.tasks || []).filter((t) => editable || t.task);
    if (!editable && !tasks.length) return '';
    return '<article class="card proto-tasks" data-tasks-card>' + UI.cardHead({ icon: 'check', title: 'משימות להמשך' }) +
      (editable
        ? '<div class="table-wrap"><table class="table table-static proto-task-table"><thead><tr><th scope="col">משימה</th><th scope="col">אחראי/ת</th><th scope="col">עד תאריך</th><th scope="col"><span class="sr-only">פעולות</span></th></tr></thead>' +
            '<tbody>' + tasks.map(taskRow).join('') + '</tbody></table></div>' +
            '<div class="proto-edit-foot"><button type="button" class="btn btn-secondary btn-sm" data-task-add>' + icon('plus', 'icon-sm') + 'הוספת משימה</button><span class="save-state" aria-live="polite"></span></div>'
        : '<div class="table-wrap"><table class="table table-static"><thead><tr><th scope="col">משימה</th><th scope="col">אחראי/ת</th><th scope="col">עד תאריך</th></tr></thead><tbody>' +
            tasks.map((t) => '<tr><td>' + esc(t.task) + '</td><td>' + esc(t.owner || '') + '</td><td class="num cell-nowrap">' + (t.due ? esc(F.dateShort(t.due)) : '') + '</td></tr>').join('') +
          '</tbody></table></div>') +
    '</article>';
  }

  async function renderProtocol(el, ctx) {
    let p;
    try { p = await P.get(ctx.params.id); }
    catch (err) {
      if (err.code !== 'FORBIDDEN') throw err;
      el.innerHTML = '<div class="page"><a class="back-link" href="#/meetings">' + icon('chevronRight', 'icon-sm') + 'לישיבות</a><div class="card">' +
        UI.empty('file', 'הפרוטוקול עדיין בהכנה', 'הוא יוצג כאן כשהיו״ר תפתח אותו להערות.') + '</div></div>';
      return;
    }
    if (!p) {
      el.innerHTML = '<div class="page"><a class="back-link" href="#/meetings">' + icon('chevronRight', 'icon-sm') + 'לישיבות</a><div class="card">' + UI.empty('file', 'הפרוטוקול לא נמצא') + '</div></div>';
      return;
    }
    const isChair = session.can('protocol.edit');
    const editable = isChair && !p.archived && (p.status === 'draft' || p.status === 'comments');
    const counts = { open: 0, accepted: 0, rejected: 0 };
    p.comments.forEach((c) => { counts[c.status]++; });
    document.title = p.title + ' · ועדת החינוך – קיבוץ אלונים';
    const st = A.domain.protocolStatus(p);
    const pub = p.kind === 'public';
    const can = isChair && !p.archived;

    el.innerHTML = '<div class="page">' +
      '<a class="back-link" href="#/meetings/' + esc(p.meetingId) + '">' + icon('chevronRight', 'icon-sm') + 'לדף הישיבה</a>' +
      '<header class="page-head"><div>' +
        '<div class="decision-meta"><span class="kind-chip ' + KIND[p.kind].cls + '">' + esc(KIND[p.kind].short) + '</span>' + UI.badge(st.label, st.tone) +
          (p.archived ? UI.badge('בארכיון', 'neutral') : '') + (p.meeting ? '<span>ישיבה מ-' + esc(F.date(p.meeting.date)) + '</span>' : '') + '</div>' +
        '<h1 class="page-title">' + esc(p.title) + '</h1>' +
      '</div><div class="page-actions">' +
        (can && p.status === 'draft' ? '<button class="btn btn-primary" data-act="open-comments">' + icon('send') + 'שליחה לבדיקה</button>' : '') +
        (can && (p.status === 'draft' || p.status === 'comments') ? '<button class="btn ' + (p.status === 'comments' ? 'btn-primary' : 'btn-secondary') + '" data-act="approve">' + icon('checkCircle') + (pub ? 'אישור הגרסה לפרסום' : 'אישור הפרוטוקול') + '</button>' : '') +
        (can && pub && p.status === 'approved' ? '<button class="btn btn-primary" data-act="publish-public">' + icon('send') + 'פרסום בקהילה</button>' : '') +
        (can && (p.status === 'published' || p.status === 'approved') ? '<button class="btn btn-secondary" data-act="reopen">' + icon('message') + 'פתיחה מחדש לבדיקה</button>' : '') +
        '<button class="btn btn-secondary" data-act="export">' + icon('download') + 'ייצוא ל-Word</button>' +
      '</div></header>' +
      kindBar(p, isChair) + stepper(p) + banner(p, isChair) +
      '<div class="detail-grid">' +
        '<div class="detail-main">' + headHtml(p, editable) +
          '<h2 class="section-title proto-topics-title">נושאים לדיון</h2>' +
          '<div id="sections" class="proto-sections">' + p.sections.map((s, i) => sectionHtml(s, p, isChair, editable, i)).join('') + '</div>' +
          (editable ? '<button class="btn btn-secondary" data-act="add-section" style="align-self:flex-start">' + icon('plus') + 'הוספת נושא</button>' : '') +
          tasksHtml(p, editable) +
          (p.status !== 'draft'
            ? '<article class="card proto-general" data-sid="general">' + UI.cardHead({ icon: 'message', title: 'הערות על הפרוטוקול' }) +
                '<p class="help">' + (isChair
                  ? 'כאן הנציגים מעירים על הפרוטוקול. רק את ומנהלי המערכת עורכים את הנוסח, ואת מחליטה אם לקבל כל הערה.'
                  : 'הפרוטוקול אינו ניתן לעריכה. אפשר להעיר עליו כאן, וההערה תגיע ליו״ר.') + '</p>' +
                '<div data-comments-slot>' + sectionCommentsHtml(GENERAL, p, isChair) + '</div>' +
              '</article>'
            : '') +
        '</div>' +
        '<aside class="detail-side">' +
          (pub ? '' : '<article class="card">' + UI.cardHead({ icon: 'scale', title: 'החלטות שהתקבלו' }) +
            (p.decisions.length
              ? '<ul class="plain-list">' + p.decisions.map((d) => '<li><span class="id-tag ltr num">' + esc(d.number) + '</span><a class="link" href="#/decisions/' + esc(d.id) + '">' + esc(d.title) + '</a></li>').join('') + '</ul>'
              : '<p class="muted">לא קושרו החלטות לפרוטוקול זה.</p>') +
            (can ? '<button class="btn btn-ghost" data-act="new-decision" style="margin-top:12px">' + icon('plus', 'icon-sm') + 'רישום החלטה מפרוטוקול זה</button>' : '') +
          '</article>') +
          versionsCard(p, isChair) +
          (p.status !== 'draft'
            ? '<article class="card">' + UI.cardHead({ icon: 'message', title: 'הערות הנציגים' }) +
                '<div class="mini-stats"><div><strong class="num">' + counts.open + '</strong><span>ממתינות</span></div><div><strong class="num">' + counts.accepted + '</strong><span>התקבלו</span></div><div><strong class="num">' + counts.rejected + '</strong><span>לא התקבלו</span></div></div>' +
                '<p class="card-foot">ההערות נמצאות בתחתית הפרוטוקול.</p></article>'
            : '') +
          (isChair && p.status !== 'published'
            ? '<p class="side-note">' + icon('info') + '<span>העלאת תמלול Word ושילובו האוטומטי בטיוטה יתווספו בשלב יכולות ה-AI, אחרי בדיקת אבטחה ופרטיות. כל תוכן שייווצר אוטומטית יסומן ויחייב את אישורך.</span></p>'
            : '') +
        '</aside>' +
      '</div></div>';

    const root = el.firstElementChild;

    /* --- autosave sections (chair) --- */
    const savers = [];
    let recovered = 0;
    if (editable) {
      root.querySelectorAll('.proto-section').forEach((art) => {
        const sid = art.dataset.sid;
        const key = 'protocol.' + p.id + '.' + sid;
        const fields = { heading: art.querySelector('[data-heading]'), body: art.querySelector('[data-body]'), decision: art.querySelector('[data-decision]'), vote: art.querySelector('[data-vote]') };
        const saver = UI.autosaver({ key, statusEl: art.querySelector('.save-state'), save: (v) => P.updateSection(p.id, sid, v) });
        savers.push(saver);
        const read = () => ({ heading: fields.heading.value, body: fields.body.value, decision: fields.decision.value, vote: fields.vote.value });
        const backup = UI.recoverDraft(key);
        if (backup && Object.keys(fields).some((k) => k in backup && backup[k] !== fields[k].value)) {
          Object.keys(fields).forEach((k) => { if (k in backup) fields[k].value = backup[k]; });
          saver.schedule(read()); recovered++;
        }
        Object.values(fields).forEach((f) => {
          f.addEventListener('input', () => saver.schedule(read()));
          f.addEventListener('blur', () => saver.flush());
        });
      });

      /* פרטי הפרוטוקול (מספר, שעת סיום, שותפים, נעדרים) */
      const metaCard = root.querySelector('[data-meta-card]');
      const metaInputs = [...metaCard.querySelectorAll('[data-meta]')];
      const readMeta = () => metaInputs.reduce((o, f) => { o[f.dataset.meta] = f.value; return o; }, {});
      const metaSaver = UI.autosaver({ key: 'protocol.' + p.id + '.meta', statusEl: metaCard.querySelector('.save-state'), save: (v) => P.updateMeta(p.id, v) });
      savers.push(metaSaver);
      const metaBackup = UI.recoverDraft('protocol.' + p.id + '.meta');
      if (metaBackup && metaInputs.some((f) => f.dataset.meta in metaBackup && metaBackup[f.dataset.meta] !== f.value)) {
        metaInputs.forEach((f) => { if (f.dataset.meta in metaBackup) f.value = metaBackup[f.dataset.meta]; });
        metaSaver.schedule(readMeta()); recovered++;
      }
      metaInputs.forEach((f) => { f.addEventListener('input', () => metaSaver.schedule(readMeta())); f.addEventListener('blur', () => metaSaver.flush()); });

      /* משימות להמשך */
      const tasksCard = root.querySelector('[data-tasks-card]');
      const tbody = tasksCard.querySelector('tbody');
      const readTasks = () => [...tbody.querySelectorAll('tr')].map((tr) => ({ id: tr.dataset.tid, task: tr.querySelector('[data-t="task"]').value, owner: tr.querySelector('[data-t="owner"]').value, due: tr.querySelector('[data-t="due"]').value }));
      const taskSaver = UI.autosaver({ key: 'protocol.' + p.id + '.tasks', statusEl: tasksCard.querySelector('.save-state'), save: (v) => P.updateTasks(p.id, v.tasks) });
      savers.push(taskSaver);
      const pushTasks = () => taskSaver.schedule({ tasks: readTasks() });
      tbody.addEventListener('input', pushTasks);
      tbody.addEventListener('change', pushTasks);
      tasksCard.addEventListener('click', (e) => {
        if (e.target.closest('[data-task-add]')) {
          tbody.insertAdjacentHTML('beforeend', taskRow({ id: A.services.support.newId('pt') }));
          tbody.lastElementChild.querySelector('input').focus();
          pushTasks();
        }
        const rm = e.target.closest('[data-task-remove]');
        if (rm) { rm.closest('tr').remove(); pushTasks(); taskSaver.flush(); }
      });
      if (recovered) UI.toast('שוחזרו שינויים שלא נשמרו בפעם הקודמת', 'info');
    }
    const flushAll = () => Promise.all(savers.map((s) => s.flush()));

    async function refreshComments(sid) {
      const fresh = await P.get(p.id);
      p.comments = fresh.comments;
      const art = root.querySelector('[data-sid="' + sid + '"]');
      const s = sid === 'general' ? GENERAL : p.sections.find((x) => x.id === sid);
      if (art && s) art.querySelector('[data-comments-slot]').innerHTML = sectionCommentsHtml(s, p, isChair);
    }

    root.addEventListener('click', async (e) => {
      const art = e.target.closest('[data-sid]');
      if (art && e.target.closest('[data-comment-open]')) {
        e.target.closest('[data-comment-open]').hidden = true;
        const f = art.querySelector('[data-comment-form]'); f.hidden = false; f.querySelector('textarea').focus();
        return;
      }
      if (art && e.target.closest('[data-comment-cancel]')) {
        art.querySelector('[data-comment-form]').hidden = true;
        art.querySelector('[data-comment-open]').hidden = false;
        return;
      }
      const vbtn = e.target.closest('[data-version]');
      if (vbtn) { showVersion(p.versions[Number(vbtn.dataset.version)]); return; }
      const handle = e.target.closest('[data-handle]');
      if (art && handle) {
        try {
          await P.setCommentStatus(handle.closest('[data-cid]').dataset.cid, handle.dataset.handle);
          UI.toast(handle.dataset.handle === 'accepted' ? 'ההערה סומנה כהתקבלה. זכרי לעדכן את הנוסח בהתאם.' : handle.dataset.handle === 'rejected' ? 'ההערה סומנה כלא התקבלה' : 'ההערה הוחזרה לממתינות');
          refreshComments(art.dataset.sid);
        } catch (err) { UI.toast(err.message, 'error'); }
        return;
      }
      if (art && e.target.closest('[data-remove-section]')) {
        const ok = await UI.confirm({ title: 'הסרת סעיף', text: 'להסיר את הסעיף "' + art.querySelector('[data-heading]').value + '" מהטיוטה?', confirmLabel: 'הסרה', danger: true });
        if (!ok) return;
        try { await flushAll(); await P.removeSection(p.id, art.dataset.sid); UI.toast('הסעיף הוסר'); A.core.router.refresh(); }
        catch (err) { UI.toast(err.message, 'error'); }
        return;
      }

      const act = e.target.closest('[data-act]');
      if (!act) return;
      switch (act.dataset.act) {
        case 'export':
          await flushAll();
          try {
            /* קובץ Word אמיתי לפי תבנית הפרוטוקול של הוועדה */
            const full = await P.get(p.id);
            const suffix = full.kind === 'public' ? '' : ' (פנימי)';
            UI.download(full.title.replace(/[\\/:*?"<>|]/g, '-') + suffix + '.docx', A.ui.docx.protocolDocx(full, P.metaLine(full)),
              'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
            UI.toast('קובץ ה-Word ירד');
          } catch (err) { console.error(err); UI.toast('לא ניתן היה ליצור את קובץ ה-Word', 'error'); }
          break;
        case 'add-section':
          try { await flushAll(); await P.addSection(p.id); A.core.router.refresh(); } catch (err) { UI.toast(err.message, 'error'); }
          break;
        case 'new-decision':
          A.pages.decisions.openEditor(null, { protocolId: p.id, date: p.meeting ? p.meeting.date : A.config.demoToday });
          break;
        case 'open-comments': openCommentsDialog(p, flushAll, false); break;
        case 'reopen': openCommentsDialog(p, flushAll, true); break;
        case 'approve': {
          const open = p.comments.filter((c) => c.status === 'open').length;
          const ok = await UI.confirm({
            title: pub ? 'אישור הגרסה לפרסום' : 'אישור הפרוטוקול הפנימי',
            text: (p.status === 'draft' ? 'המסמך יאושר בלי סבב בדיקה של הנציגים. ' : '') +
              (open ? 'שימי לב: ' + open + ' הערות עדיין ממתינות לטיפול. ' : '') +
              (pub ? 'אחרי האישור לא ניתן לערוך. הפרסום בקהילה הוא שלב נפרד, בכפתור "פרסום בקהילה".'
                : 'אחרי האישור לא ניתן לערוך את הנוסח. הגרסה לפרסום, אם קיימת, לא תשתנה.'),
            confirmLabel: 'אישור'
          });
          if (!ok) return;
          try { await flushAll(); await P.approve(p.id); UI.toast(pub ? 'הגרסה לפרסום אושרה' : 'הפרוטוקול הפנימי אושר'); A.core.router.refresh(); }
          catch (err) { UI.toast(err.message, 'error'); }
          break;
        }
        case 'publish-public': {
          const ok = await UI.confirm({ title: 'פרסום בקהילה', text: 'לסמן את הגרסה כ"פורסמה"? כדאי לעבור עליה פעם אחרונה: בלי מידע אישי, רגיש או פרטים שהוחלט לא לפרסם. אחר כך מורידים קובץ Word ומפיצים.', confirmLabel: 'פרסום' });
          if (!ok) return;
          try { await P.publishPublic(p.id); UI.toast('פורסם. אפשר להוריד את קובץ ה-Word להפצה'); A.core.router.refresh(); }
          catch (err) { UI.toast(err.message, 'error'); }
          break;
        }
        case 'make-public': {
          const ok = await UI.confirm({ title: 'יצירת גרסה לפרסום בקהילה', text: 'ייווצר עותק נפרד של הפרוטוקול, לעריכה עצמאית לקראת פרסום. שינויים בפרוטוקול הפנימי לא יעדכנו אותו, וגם לא להפך. בעותק כדאי להסיר מידע אישי ורגיש ולנסח בתמציתיות.', confirmLabel: 'יצירת עותק' });
          if (!ok) return;
          try { await flushAll(); const c = await P.createPublicCopy(p.id); UI.toast('נוצרה גרסה לפרסום'); location.hash = '#/protocols/' + c.id; }
          catch (err) { UI.toast(err.message, 'error'); }
          break;
        }
        case 'save-version':
          try { await flushAll(); await P.saveVersion(p.id, 'גרסה נשמרה ידנית'); UI.toast('הגרסה נשמרה'); A.core.router.refresh(); }
          catch (err) { UI.toast(err.message, 'error'); }
          break;
      }
    });

    root.addEventListener('submit', async (e) => {
      const form = e.target.closest('[data-comment-form]');
      if (!form) return;
      e.preventDefault();
      const art = form.closest('[data-sid]');
      const btn = form.querySelector('[type="submit"]');
      btn.disabled = true;
      try {
        await P.addComment(p.id, art.dataset.sid, form.querySelector('textarea').value);
        UI.toast('ההערה נשלחה ליו״ר ומוצגת לכל חברי הוועדה');
        refreshComments(art.dataset.sid);
      } catch (err) {
        btn.disabled = false;
        UI.toast(err.code === 'VALIDATION' ? err.errors.text : err.message, 'error');
      }
    });
  }

  function openCommentsDialog(p, flushAll, reopen) {
    const d = F.parse(A.config.demoToday); d.setDate(d.getDate() + 5);
    const def = A.services.support.isoDate(d);
    const md = UI.modal({
      title: reopen ? 'פתיחה מחדש לבדיקה' : 'שליחה לבדיקה והערות',
      body: '<form class="form" id="openCommentsForm" novalidate>' +
        '<p class="confirm-text">' + (reopen ? 'המסמך יחזור למצב "בבדיקה", ותוכלי שוב לערוך אותו. ' : '') +
          'חברי הוועדה יוכלו לקרוא את המסמך ולהעיר עליו. הם יקבלו עדכון פנימי במערכת. בסוף לוחצים "אישור".</p>' +
        '<div class="field" data-field="until"><label class="field-label" for="cUntil">אפשר להעיר עד<span class="req" aria-hidden="true">*</span></label>' +
        '<input class="input" type="date" id="cUntil" name="until" min="' + esc(A.config.demoToday) + '" value="' + esc(def) + '"></div>' +
        '<p class="help">אפשר להמשיך לערוך את הנוסח גם בזמן שהטיוטה פתוחה להערות.</p></form>',
      footer: '<button type="submit" form="openCommentsForm" class="btn btn-primary">' + icon('send') + 'שליחה לבדיקה</button><button type="button" class="btn btn-secondary" data-close>ביטול</button>'
    });
    md.el.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const until = md.el.querySelector('#cUntil').value;
      try {
        await flushAll();
        if (reopen) await P.reopenForComments(p.id, until); else await P.openForComments(p.id, until);
        md.close();
        UI.toast('נשלח לבדיקה והערות עד ' + F.dayMonth(until));
        A.core.router.refresh();
      } catch (err) {
        const f = md.el.querySelector('[data-field="until"]');
        f.querySelectorAll('.field-error').forEach((x) => x.remove());
        f.insertAdjacentHTML('beforeend', '<span class="field-error">' + icon('alert') + esc(err.code === 'VALIDATION' ? err.errors.until : err.message) + '</span>');
      }
    });
  }

  /* ============ רשימת פרוטוקולים (מרכז ידע) ============ */
  /* קישור למסמך אחד של ישיבה (פנימי / לפרסום), עם הבחנה חזותית ברורה */
  function docChip(p, kind, emptyText) {
    const k = KIND[kind];
    if (!p) return '<span class="doc-chip ' + k.cls + ' is-empty">' + icon('file', 'icon-sm') + '<span class="doc-kind">' + esc(k.short) + '</span><span class="muted">' + esc(emptyText || 'עדיין לא נוצר') + '</span></span>';
    const st = A.domain.protocolStatus(p);
    return '<a class="doc-chip ' + k.cls + '" href="#/protocols/' + esc(p.id) + '">' + icon(kind === 'public' ? 'users' : 'shield', 'icon-sm') +
      '<span class="doc-kind">' + esc(k.short) + '</span>' + UI.badge(st.label, st.tone) +
      (p.openComments ? '<span class="muted">' + p.openComments + ' הערות</span>' : '') + '</a>';
  }

  /* שורת ישיבה עם שני המסמכים שלה */
  function meetingRow(g) {
    const m = g.meeting;
    const title = m ? m.title : (g.internal || g.public).title;
    return '<div class="list-item meeting-docs">' +
      (m ? '<span class="date-pill"><strong class="num">' + F.parse(m.date).getDate() + '</strong><span>' + esc(F.monthShort(m.date)) + '</span></span>' : '') +
      '<span class="list-main"><a class="list-title link" href="#/meetings/' + esc(m ? m.id : '') + '">' + esc(title) + '</a>' +
        '<span class="list-meta">' + (g.internal ? '<span>' + esc(g.internal.title) + '</span><span class="sep"></span><span>' + (g.internal.decisionsCount ? F.plural(g.internal.decisionsCount, 'החלטה אחת', 'החלטות') : 'ללא החלטות') + '</span>' : '') + '</span></span>' +
      '<span class="doc-chips">' + docChip(g.internal, 'internal') + docChip(g.public, 'public') + '</span></div>';
  }

  async function renderList(el) {
    const groups = await P.byMeeting(false);
    el.innerHTML = '<div class="page">' +
      '<header class="page-head"><div><p class="eyebrow">מרכז ידע</p><h1 class="page-title">פרוטוקולים</h1>' +
        '<p class="page-sub">לכל ישיבה שני מסמכים נפרדים: <strong>פרוטוקול פנימי</strong> לוועדה, ו<strong>גרסה לפרסום בקהילה</strong>. בסוף שנת הפעילות הם עוברים יחד לארכיון.</p></div></header>' +
      (groups.length
        ? '<div class="card"><div class="list">' + groups.map(meetingRow).join('') + '</div></div>'
        : '<div class="card">' + UI.empty('file', 'אין עדיין פרוטוקולים') + '</div>') +
    '</div>';
  }

  A.pages.protocolDocChip = docChip;
  A.pages.protocolMeetingRow = meetingRow;

  A.pages.protocolDetail = { title: 'פרוטוקול', render: renderProtocol };
  A.pages.protocolsList = { title: 'פרוטוקולים', render: renderList };
})(window.Alonim);
