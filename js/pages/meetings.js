/* ==========================================================
   ישיבות – רשימה, דף ישיבה (סדר יום + רישום נקודות), עורך ישיבה
   ========================================================== */
(function (A) {
  'use strict';
  const { esc } = A.core.util;
  const F = A.core.format;
  const UI = A.ui;
  const { icon } = UI;
  const M = A.services.meetings;
  const session = A.services.session;
  const PS = A.domain.PROTOCOL_STATUS;

  const datePill = (iso) => '<span class="date-pill"><strong class="num">' + F.parse(iso).getDate() + '</strong><span>' + esc(F.monthShort(iso)) + '</span></span>';
  const protocolBadge = (p) => { if (!p) return ''; const st = A.domain.protocolStatus(p); return UI.badge(st.label, st.tone); };
  /* שני מסמכי הפרוטוקול של ישיבה – פנימי ולפרסום */
  const docChips = (m) => '<span class="doc-chips">' + A.pages.protocolDocChip(m.protocol, 'internal') + A.pages.protocolDocChip(m.publicProtocol, 'public') + '</span>';
  const agendaBadge = (m) => (m.agendaPublishedAt
    ? UI.badge('סדר היום פורסם · ' + F.dayMonth(m.agendaPublishedAt), 'success')
    : UI.badge('סדר היום טרם פורסם', 'neutral'));
  const errorText = (msg) => '<span class="field-error">' + icon('alert') + esc(msg) + '</span>';

  /* ============ List ============ */
  async function renderList(el, ctx) {
    const canManage = session.can('meeting.manage');
    const { upcoming, past } = await M.list();

    const upcomingHtml = upcoming.length
      ? '<div class="meeting-grid">' + upcoming.map((m) =>
          '<a class="card meeting-card" href="#/meetings/' + esc(m.id) + '">' +
            '<div class="meeting-card-top"><div class="date-block date-block-sm"><span class="date-day num">' + F.parse(m.date).getDate() + '</span>' +
              '<span class="date-month">' + esc(F.month(m.date)) + '</span></div>' +
              '<div class="meeting-card-info"><h3 class="meeting-title">' + esc(m.title) + '</h3>' +
              '<div class="meta-row"><span>' + icon('calendar') + esc(F.weekday(m.date)) + '</span><span>' + icon('clock') + '<span class="num">' + esc(m.time) + '</span></span>' +
              (m.location ? '<span>' + icon('pin') + esc(m.location) + '</span>' : '') + '</div></div></div>' +
            '<div class="meeting-card-foot">' + UI.badge(M.PHASE[m.phase].label + ' · ' + F.inDays(m.date), M.PHASE[m.phase].tone) +
              (m.agendaVisible ? agendaBadge(m) + '<span class="muted">' + m.agenda.length + ' נושאים</span>' : '<span class="muted">סדר היום יפורסם כשבוע לפני הישיבה</span>') +
            '</div></a>').join('') + '</div>'
      : '<div class="card">' + UI.empty('calendar', 'אין ישיבות מתוכננות', canManage ? 'אפשר לקבוע ישיבה חדשה בכפתור "ישיבה חדשה".' : '') + '</div>';

    const pastHtml = past.length
      ? '<div class="card"><div class="list">' + past.map((m) => {
          const discussed = m.agenda.filter((a) => a.status === 'discussed').length;
          return '<div class="list-item meeting-docs">' + datePill(m.date) +
            '<span class="list-main"><a class="list-title link" href="#/meetings/' + esc(m.id) + '">' + esc(m.title) + '</a><span class="list-meta">' +
              '<span>' + discussed + ' נושאים נדונו</span><span class="sep"></span><span>' + F.plural(m.decisionsCount, 'החלטה אחת', 'החלטות').replace(/^0 החלטות$/, 'ללא החלטות') + '</span>' +
            '</span></span>' + docChips(m) + '</div>';
        }).join('') + '</div></div>'
      : '<div class="card">' + UI.empty('calendar', 'עדיין לא התקיימו ישיבות') + '</div>';

    el.innerHTML = '<div class="page">' +
      '<header class="page-head"><div><p class="eyebrow">עבודת הוועדה</p><h1 class="page-title">ישיבות ופרוטוקולים</h1>' +
        '<p class="page-sub">סדרי יום, רישום נקודות במהלך הישיבה ופרוטוקולים. סדר היום מתפרסם לחברי הוועדה כשבוע לפני הישיבה.</p></div>' +
        '<div class="page-actions">' + (canManage ? '<button class="btn btn-primary" data-act="new">' + icon('plus') + 'ישיבה חדשה</button>' : '') +
        '<a class="btn btn-secondary" href="#/knowledge/protocols">' + icon('file') + 'כל הפרוטוקולים</a></div></header>' +
      '<section class="page-section"><h2 class="section-title">ישיבות קרובות</h2>' + upcomingHtml + '</section>' +
      '<section class="page-section"><h2 class="section-title">ישיבות שהתקיימו</h2>' + pastHtml + '</section>' +
    '</div>';

    el.firstElementChild.addEventListener('click', (e) => {
      if (e.target.closest('[data-act="new"]')) openMeetingEditor(null);
    });
    if (ctx.query.new && canManage) {
      history.replaceState(null, '', '#/meetings');
      openMeetingEditor(null);
    }
  }

  /* ============ Meeting page ============ */
  function chairItemHtml(item, i) {
    const st = M.ITEM_STATUS[item.status] || M.ITEM_STATUS.pending;
    return '<li class="agenda-item" data-item="' + esc(item.id) + '">' +
      '<div class="agenda-item-head"><span class="agenda-num num">' + (i + 1) + '</span>' +
        '<div class="agenda-item-title"><strong>' + esc(item.title) + '</strong>' +
          (item.addedDuringMeeting ? ' ' + UI.badge('נוסף במהלך הישיבה', 'neutral', true) : '') +
          (item.details ? '<p>' + esc(item.details) + '</p>' : '') + '</div>' +
        '<span data-status-badge>' + UI.badge(st.label, st.tone) + '</span></div>' +
      '<div class="agenda-item-body">' +
        '<label class="field-label" for="notes-' + esc(item.id) + '">נקודות וסיכום</label>' +
        '<textarea class="textarea" id="notes-' + esc(item.id) + '" data-notes rows="3" placeholder="מה עלה בדיון, מה סוכם…">' + esc(item.notes || '') + '</textarea>' +
        '<div class="agenda-controls">' +
          '<div class="segmented" role="group" aria-label="סטטוס הדיון בנושא">' +
            ['pending', 'discussed', 'not_discussed'].map((s) =>
              '<button type="button" data-set-status="' + s + '" aria-pressed="' + (item.status === s) + '">' + esc(M.ITEM_STATUS[s].label) + '</button>').join('') +
          '</div>' +
          '<label class="check"><input type="checkbox" data-has-decision' + (item.hasDecision ? ' checked' : '') + '><span>הניב החלטה</span></label>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-new-decision' + (item.hasDecision ? '' : ' hidden') + '>' + icon('plus', 'icon-sm') + 'רישום ההחלטה במאגר</button>' +
          '<span class="save-state" aria-live="polite"></span>' +
        '</div>' +
      '</div></li>';
  }

  function agendaCard(m, canManage) {
    if (!m.agendaVisible) {
      return '<article class="card">' + UI.cardHead({ icon: 'calendar', title: 'סדר היום' }) +
        UI.empty('clock', 'סדר היום טרם פורסם', 'סדר היום ופרטי הישיבה יפורסמו כשבוע לפני הישיבה.') + '</article>';
    }
    if (!canManage) {
      return '<article class="card">' + UI.cardHead({ icon: 'calendar', title: 'סדר היום', subtitle: m.agenda.length + ' נושאים לדיון' }) +
        (m.agenda.length
          ? '<ol class="agenda-list">' + m.agenda.map((a, i) => '<li><span class="agenda-num num">' + (i + 1) + '</span><div><strong>' + esc(a.title) + '</strong>' +
              (a.details ? '<p>' + esc(a.details) + '</p>' : '') + '</div>' +
              (m.phase === 'past' ? UI.badge((M.ITEM_STATUS[a.status] || M.ITEM_STATUS.pending).label, (M.ITEM_STATUS[a.status] || M.ITEM_STATUS.pending).tone) : '') + '</li>').join('') + '</ol>'
          : '<p class="muted">לא הוגדרו נושאים.</p>') + '</article>';
    }
    return '<article class="card">' +
      UI.cardHead({ icon: 'edit', title: 'סדר היום ורישום נקודות', subtitle: 'נשמר אוטומטית · הנקודות גלויות לך בלבד עד שייכללו בטיוטת הפרוטוקול' }) +
      (m.agenda.length ? '<ol class="agenda-items">' + m.agenda.map(chairItemHtml).join('') + '</ol>' : '<p class="muted">עדיין אין נושאים בסדר היום.</p>') +
      '<form class="add-topic" data-add-topic novalidate>' +
        '<label class="field-label" for="newTopic">נושא שלא הופיע בסדר היום</label>' +
        '<div class="add-topic-row"><input class="input" id="newTopic" maxlength="140" placeholder="שם הנושא">' +
        '<button class="btn btn-secondary" type="submit">' + icon('plus') + 'הוספה</button></div>' +
      '</form>' +
    '</article>';
  }

  function protocolCard(m, canProto) {
    let body;
    if (m.protocol) {
      /* שני מסמכים נפרדים לישיבה: פנימי מורחב, ולפרסום בקהילה */
      const p = m.protocol, pub = m.publicProtocol;
      body = '<div class="doc-stack">' +
        A.pages.protocolDocChip(p, 'internal') +
        (pub ? A.pages.protocolDocChip(pub, 'public')
          : canProto ? '<button class="doc-chip kind-public is-empty is-action" data-act="make-public">' + icon('plus', 'icon-sm') + '<span class="doc-kind">לפרסום</span><span>יצירת גרסה לפרסום מתוך הפרוטוקול הפנימי</span></button>'
          : A.pages.protocolDocChip(null, 'public', 'עדיין לא הוכנה')) +
        '</div><p class="help" style="margin-top:10px">כל מסמך נערך, מאושר ומיוצא בנפרד. שינוי באחד לא משנה את השני.</p>';
    } else if (canProto && m.phase !== 'upcoming') {
      body = '<p class="help">קודם כותבים את <strong>הפרוטוקול הפנימי</strong>. הטיוטה תורכב מהנקודות שרשמת לכל נושא. אחר כך אפשר ליצור ממנו גרסה נפרדת לפרסום בקהילה.</p>' +
        '<button class="btn btn-primary btn-block" data-act="draft">' + icon('file') + 'יצירת טיוטת פרוטוקול פנימי</button>' +
        '<div class="soon-block"><button class="btn btn-secondary btn-block" type="button" disabled aria-describedby="aiNote">' + icon('download') + 'העלאת תמלול (Word)</button>' +
        '<p class="help" id="aiNote">יתווסף בשלב יכולות ה-AI, אחרי בדיקת אבטחה ופרטיות. התמלול יימחק לאחר אישור הפרוטוקול.</p></div>';
    } else if (m.phase === 'upcoming') {
      body = '<p class="muted">הפרוטוקול ייווצר לאחר הישיבה.</p>';
    } else {
      body = '<p class="muted">הפרוטוקול בהכנה, ויוצג כאן כשייפתח להערות.</p>';
    }
    return '<article class="card">' + UI.cardHead({ icon: 'file', title: 'פרוטוקולים' }) + body + '</article>';
  }

  function decisionsCard(m, canManage) {
    return '<article class="card">' + UI.cardHead({ icon: 'scale', title: 'החלטות מהישיבה', subtitle: m.decisions.length ? m.decisions.length + ' החלטות' : '' }) +
      (m.decisions.length
        ? '<ul class="plain-list">' + m.decisions.map((d) => '<li><span class="id-tag ltr num">' + esc(d.number) + '</span><a class="link" href="#/decisions/' + esc(d.id) + '">' + esc(d.title) + '</a></li>').join('') + '</ul>'
        : '<p class="muted">' + (m.phase === 'upcoming' ? 'החלטות יירשמו לאחר הישיבה.' : 'לא נרשמו החלטות מישיבה זו.') + '</p>') +
      (canManage && m.phase !== 'upcoming' ? '<button class="btn btn-ghost" data-act="new-decision" style="margin-top:12px">' + icon('plus', 'icon-sm') + 'רישום החלטה מישיבה זו</button>' : '') +
      '</article>';
  }

  async function renderMeeting(el, ctx) {
    const m = await M.get(ctx.params.id);
    if (!m) {
      el.innerHTML = '<div class="page"><a class="back-link" href="#/meetings">' + icon('chevronRight', 'icon-sm') + 'לכל הישיבות</a><div class="card">' + UI.empty('calendar', 'הישיבה לא נמצאה') + '</div></div>';
      return;
    }
    const canManage = session.can('meeting.manage');
    const canProto = session.can('protocol.edit');
    document.title = m.title + ' · ועדת החינוך – קיבוץ אלונים';

    el.innerHTML = '<div class="page">' +
      '<a class="back-link" href="#/meetings">' + icon('chevronRight', 'icon-sm') + 'לכל הישיבות</a>' +
      '<header class="page-head"><div>' +
        '<div class="decision-meta">' + UI.badge(M.PHASE[m.phase].label, M.PHASE[m.phase].tone) + (canManage || m.agendaPublishedAt ? agendaBadge(m) : '') + '</div>' +
        '<h1 class="page-title">' + esc(m.title) + '</h1>' +
        '<div class="meta-row" style="margin:8px 0 0"><span>' + icon('calendar') + esc(F.weekday(m.date)) + ', ' + esc(F.date(m.date)) + '</span>' +
          '<span>' + icon('clock') + '<span class="num">' + esc(m.time) + '</span></span>' + (m.location ? '<span>' + icon('pin') + esc(m.location) + '</span>' : '') + '</div>' +
      '</div><div class="page-actions">' +
        (canManage && !m.agendaPublishedAt ? '<button class="btn btn-primary" data-act="publish">' + icon('send') + 'פרסום סדר היום</button>' : '') +
        (canManage ? '<button class="btn btn-secondary" data-act="edit">' + icon('edit') + 'עריכת פרטים וסדר יום</button>' : '') +
      '</div></header>' +
      '<div class="detail-grid">' +
        '<div class="detail-main">' + agendaCard(m, canManage) + '</div>' +
        '<aside class="detail-side">' + protocolCard(m, canProto) + decisionsCard(m, canManage) + '</aside>' +
      '</div></div>';

    const root = el.firstElementChild;

    /* --- autosave notes (chair) --- */
    let recovered = 0;
    const savers = [];
    root.querySelectorAll('.agenda-item').forEach((li) => {
      const itemId = li.dataset.item;
      const ta = li.querySelector('[data-notes]');
      const saver = UI.autosaver({
        key: 'meeting.' + m.id + '.' + itemId,
        statusEl: li.querySelector('.save-state'),
        save: (notes) => M.updateItem(m.id, itemId, { notes })
      });
      savers.push(saver);
      const backup = UI.recoverDraft('meeting.' + m.id + '.' + itemId);
      if (backup !== undefined && backup !== ta.value) { ta.value = backup; saver.schedule(backup); recovered++; }
      ta.addEventListener('input', () => saver.schedule(ta.value));
      ta.addEventListener('blur', () => saver.flush());
    });
    if (recovered) UI.toast('שוחזרו נקודות שלא נשמרו בפעם הקודמת', 'info');

    root.addEventListener('click', async (e) => {
      const li = e.target.closest('.agenda-item');
      const statusBtn = e.target.closest('[data-set-status]');
      if (statusBtn && li) {
        const status = statusBtn.dataset.setStatus;
        li.querySelectorAll('[data-set-status]').forEach((b) => b.setAttribute('aria-pressed', String(b === statusBtn)));
        li.querySelector('[data-status-badge]').innerHTML = UI.badge(M.ITEM_STATUS[status].label, M.ITEM_STATUS[status].tone);
        try { await M.updateItem(m.id, li.dataset.item, { status }); li.querySelector('.save-state').textContent = 'נשמר'; }
        catch (err) { UI.toast(err.message, 'error'); }
        return;
      }
      if (e.target.closest('[data-new-decision]') && li) {
        const item = m.agenda.find((a) => a.id === li.dataset.item);
        A.pages.decisions.openEditor(null, { title: item ? item.title : '', date: m.date, protocolId: m.protocol ? m.protocol.id : '' });
        return;
      }
      const act = e.target.closest('[data-act]');
      if (!act) return;
      switch (act.dataset.act) {
        case 'edit': openMeetingEditor(m); break;
        case 'new-decision': A.pages.decisions.openEditor(null, { date: m.date, protocolId: m.protocol ? m.protocol.id : '' }); break;
        case 'publish': {
          const ok = await UI.confirm({ title: 'פרסום סדר היום', text: 'סדר היום ופרטי הישיבה יוצגו לכל חברי הוועדה, והם יקבלו עדכון פנימי במערכת. אפשר להמשיך לעדכן את סדר היום גם אחרי הפרסום.', confirmLabel: 'פרסום' });
          if (!ok) return;
          try { await M.publishAgenda(m.id); UI.toast('סדר היום פורסם לחברי הוועדה'); A.core.router.refresh(); }
          catch (err) { UI.toast(err.message, 'error'); }
          break;
        }
        case 'make-public': {
          act.disabled = true;
          try {
            const c = await A.services.protocols.createPublicCopy(m.protocol.id);
            UI.toast('נוצרה גרסה לפרסום. מכאן היא נערכת בנפרד');
            location.hash = '#/protocols/' + c.id;
          } catch (err) { act.disabled = false; UI.toast(err.message, 'error'); }
          break;
        }
        case 'draft': {
          act.disabled = true;
          try {
            await Promise.all(savers.map((s) => s.flush()));
            const p = await M.createProtocolDraft(m.id);
            UI.toast('טיוטת הפרוטוקול נוצרה');
            location.hash = '#/protocols/' + p.id;
          } catch (err) { act.disabled = false; UI.toast(err.message, 'error'); }
          break;
        }
      }
    });

    root.addEventListener('change', async (e) => {
      if (!e.target.matches('[data-has-decision]')) return;
      const li = e.target.closest('.agenda-item');
      li.querySelector('[data-new-decision]').hidden = !e.target.checked;
      try { await M.updateItem(m.id, li.dataset.item, { hasDecision: e.target.checked }); li.querySelector('.save-state').textContent = 'נשמר'; }
      catch (err) { UI.toast(err.message, 'error'); }
    });

    const addForm = root.querySelector('[data-add-topic]');
    if (addForm) {
      addForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const input = addForm.querySelector('input');
        try {
          await M.addItem(m.id, input.value);
          UI.toast('הנושא נוסף לסדר היום');
          A.core.router.refresh();
        } catch (err) { UI.toast(err.code === 'VALIDATION' ? err.errors.title : err.message, 'error'); input.focus(); }
      });
    }
  }

  /* ============ Meeting editor (יו״ר) ============ */
  function rowHtml(item) {
    return '<li class="agenda-row" data-id="' + esc(item.id || '') + '"' + (item.notes ? ' data-has-notes="1"' : '') + '>' +
      '<span class="agenda-num num"></span>' +
      '<div class="agenda-row-fields">' +
        '<input class="input" data-row-title maxlength="140" placeholder="נושא לדיון" value="' + esc(item.title || '') + '" aria-label="נושא לדיון">' +
        '<textarea class="textarea textarea-sm" data-row-details rows="2" placeholder="הרחבה קצרה או הסבר מקדים (רשות)" aria-label="הרחבה לנושא">' + esc(item.details || '') + '</textarea>' +
      '</div>' +
      '<div class="agenda-row-actions">' +
        '<button type="button" class="icon-btn icon-btn-sm" data-move="-1" aria-label="הזזת הנושא למעלה">' + icon('chevronUp') + '</button>' +
        '<button type="button" class="icon-btn icon-btn-sm" data-move="1" aria-label="הזזת הנושא למטה">' + icon('chevronDown') + '</button>' +
        '<button type="button" class="icon-btn icon-btn-sm" data-remove aria-label="הסרת הנושא">' + icon('trash') + '</button>' +
      '</div></li>';
  }

  function openMeetingEditor(existing) {
    if (!session.can('meeting.manage')) { UI.toast('אין לך הרשאה לנהל ישיבות', 'error'); return; }
    const v = existing || { title: '', date: '', time: '20:00', location: 'חדר הישיבות', agenda: [] };
    const rows = v.agenda.length ? v.agenda : [{}, {}];
    const body = '<form class="form" id="meetingForm" novalidate>' +
      '<div class="field" data-field="title"><label class="field-label" for="mTitle">שם הישיבה<span class="req" aria-hidden="true">*</span></label>' +
        '<input class="input" id="mTitle" name="title" maxlength="100" value="' + esc(v.title) + '" placeholder="לדוגמה: ישיבת ועדה – פברואר"></div>' +
      '<div class="form-row">' +
        '<div class="field" data-field="date"><label class="field-label" for="mDate">תאריך<span class="req" aria-hidden="true">*</span></label><input class="input" type="date" id="mDate" name="date" value="' + esc(v.date) + '"></div>' +
        '<div class="field" data-field="time"><label class="field-label" for="mTime">שעה<span class="req" aria-hidden="true">*</span></label><input class="input" type="time" id="mTime" name="time" value="' + esc(v.time) + '"></div>' +
      '</div>' +
      '<div class="field"><label class="field-label" for="mLoc">מקום<span class="opt">(רשות)</span></label><input class="input" id="mLoc" name="location" maxlength="80" value="' + esc(v.location || '') + '"></div>' +
      '<fieldset class="field"><legend class="field-label">סדר היום</legend>' +
        '<ol class="agenda-editor">' + rows.map(rowHtml).join('') + '</ol>' +
        '<button type="button" class="btn btn-ghost" data-add-row style="align-self:flex-start">' + icon('plus', 'icon-sm') + 'הוספת נושא</button>' +
        (existing && existing.agendaPublishedAt ? '<span class="help">סדר היום כבר פורסם. חברי הוועדה יראו את העדכון במערכת.</span>' : '<span class="help">סדר היום יוצג לחברי הוועדה רק אחרי שתפרסמי אותו.</span>') +
      '</fieldset>' +
    '</form>';

    const md = UI.modal({
      title: existing ? 'עריכת פרטי הישיבה וסדר היום' : 'ישיבה חדשה', wide: true, body,
      footer: '<button type="submit" form="meetingForm" class="btn btn-primary">' + icon('check') + 'שמירה</button><button type="button" class="btn btn-secondary" data-close>ביטול</button>'
    });
    const form = md.el.querySelector('#meetingForm');
    const list = form.querySelector('.agenda-editor');
    const renumber = () => list.querySelectorAll('.agenda-row').forEach((r, i) => { r.querySelector('.agenda-num').textContent = i + 1; });
    renumber();

    form.querySelector('#mDate').addEventListener('change', (e) => {
      const t = form.querySelector('#mTitle');
      if (!t.value.trim() && e.target.value) t.value = 'ישיבת ועדה – ' + F.month(e.target.value);
    });

    form.addEventListener('click', async (e) => {
      if (e.target.closest('[data-add-row]')) {
        list.insertAdjacentHTML('beforeend', rowHtml({}));
        renumber();
        list.lastElementChild.querySelector('input').focus();
        return;
      }
      const row = e.target.closest('.agenda-row');
      if (!row) return;
      const mv = e.target.closest('[data-move]');
      if (mv) {
        const dir = Number(mv.dataset.move);
        const sib = dir < 0 ? row.previousElementSibling : row.nextElementSibling;
        if (sib) { dir < 0 ? list.insertBefore(row, sib) : list.insertBefore(sib, row); renumber(); mv.focus(); }
        return;
      }
      if (e.target.closest('[data-remove]')) {
        if (row.dataset.hasNotes && !(await UI.confirm({ title: 'הסרת נושא', text: 'לנושא זה כבר נרשמו נקודות. להסיר אותו מסדר היום? הנקודות יימחקו.', confirmLabel: 'הסרה', danger: true }))) return;
        row.remove(); renumber();
      }
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const input = {
        title: fd.get('title'), date: fd.get('date'), time: fd.get('time'), location: fd.get('location'),
        agenda: [...list.querySelectorAll('.agenda-row')].map((r) => ({ id: r.dataset.id, title: r.querySelector('[data-row-title]').value, details: r.querySelector('[data-row-details]').value }))
      };
      form.querySelectorAll('.field-error').forEach((x) => x.remove());
      form.querySelectorAll('.is-invalid').forEach((x) => x.classList.remove('is-invalid'));
      const errors = M.validate(input);
      if (Object.keys(errors).length) {
        Object.keys(errors).forEach((k) => {
          const f = form.querySelector('[data-field="' + k + '"]');
          f.querySelector('.input').classList.add('is-invalid');
          f.insertAdjacentHTML('beforeend', errorText(errors[k]));
        });
        form.querySelector('.is-invalid').focus();
        UI.toast('יש לתקן את השדות המסומנים', 'error');
        return;
      }
      try {
        const saved = await M.save(input, existing ? existing.id : null);
        md.close();
        UI.toast(existing ? 'פרטי הישיבה עודכנו' : 'הישיבה נקבעה. אפשר לפרסם את סדר היום כשיהיה מוכן.');
        A.core.router.go('#/meetings/' + saved.id);
      } catch (err) { UI.toast(err.message, 'error'); }
    });
  }

  A.pages.meetings = { title: 'ישיבות ופרוטוקולים', render: renderList };
  A.pages.meetingDetail = { title: 'ישיבה', render: renderMeeting };
})(window.Alonim);
