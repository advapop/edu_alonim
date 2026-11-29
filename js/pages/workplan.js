/* ==========================================================
   תוכנית עבודה – גאנט שנתי (מחשב) ורשימה (נייד), כרטיס משימה, עורך
   ========================================================== */
(function (A) {
  'use strict';
  const { esc, debounce, storage } = A.core.util;
  const F = A.core.format;
  const UI = A.ui;
  const { icon } = UI;
  const W = A.services.workplan;
  const S = A.domain.TASK_STATUS;
  const session = A.services.session;

  let filters = { q: '', processId: '', status: '', ownerId: '' };
  const STATUS_ORDER = ['planned', 'in_progress', 'done', 'delayed', 'cancelled'];

  const taskLabel = (t) => t.name + ' · ' + t.range + ' · ' + S[t.status].label + ' · ' + t.progress + '%' + (t.overdue ? ' · באיחור' : '');

  /* ============ Gantt ============ */
  function ganttHtml(m, showEmpty) {
    const today = W.todayPos();
    const head = '<div class="g-row g-head" role="row"><div class="g-name" role="columnheader">תהליך / משימה</div>' +
      '<div class="g-track" role="columnheader">' + m.months.map((mo) =>
        '<span class="g-month" style="inset-inline-start:' + mo.start + '%;width:' + mo.width + '%">' + esc(mo.label) + (mo.showYear ? ' <small class="num">' + mo.year + '</small>' : '') + '</span>').join('') +
        '<span class="g-today-label" style="inset-inline-start:' + today + '%">היום</span>' +
      '</div></div>';
    const lines = '<div class="g-lines" aria-hidden="true">' + m.months.map((mo) => '<span class="g-line" style="inset-inline-start:' + mo.start + '%"></span>').join('') +
      '<span class="g-today" style="inset-inline-start:' + today + '%"></span></div>';
    const rows = m.processes.filter((p) => p.tasks.length || showEmpty).map((p) => {
      if (!p.tasks.length) {
        return '<div class="g-row g-process" role="row"><div class="g-name" role="rowheader"><strong>' + esc(p.name) + '</strong><span class="muted">אין משימות</span></div>' +
          '<div class="g-track" role="cell"></div></div>';
      }
      const minL = Math.min(...p.tasks.map((t) => t.left));
      const maxR = Math.max(...p.tasks.map((t) => t.left + t.width));
      return '<div class="g-row g-process" role="row"><div class="g-name" role="rowheader"><strong>' + esc(p.name) + '</strong>' +
          '<span class="muted">' + p.done + '/' + p.total + ' · <span class="num">' + p.progress + '%</span></span></div>' +
          '<div class="g-track" role="cell"><span class="g-span" style="inset-inline-start:' + minL + '%;width:' + (maxR - minL) + '%"></span></div></div>' +
        p.tasks.map((t) =>
          '<div class="g-row" role="row"><div class="g-name" role="rowheader"><button type="button" class="g-task-link" data-task="' + esc(t.id) + '">' + esc(t.name) + '</button>' +
            '<span class="muted">' + esc(t.ownerName) + (t.addedLater ? ' · נוספה במהלך השנה' : '') + '</span></div>' +
          '<div class="g-track" role="cell"><button type="button" class="g-bar st-' + t.status + (t.overdue ? ' is-overdue' : '') + (t.milestone ? ' is-milestone' : '') + '" data-task="' + esc(t.id) + '"' +
            ' style="inset-inline-start:' + t.left + '%;' + (t.milestone ? '' : 'width:' + t.width + '%') + '" title="' + esc(taskLabel(t)) + '" aria-label="' + esc(taskLabel(t)) + '">' +
            (t.milestone ? '' : '<span class="g-fill" style="width:' + t.progress + '%"></span>') +
          '</button></div></div>').join('');
    }).join('');
    return '<div class="gantt-wrap"><div class="gantt" role="table" aria-label="גאנט תוכנית העבודה">' + head + '<div class="g-body">' + lines + rows + '</div></div></div>';
  }

  /* ============ List (נייד / בחירה) ============ */
  function listHtml(m, showEmpty) {
    return '<div class="wp-list">' + m.processes.filter((p) => p.tasks.length || showEmpty).map((p) =>
      '<article class="card wp-process">' +
        '<div class="wp-process-head"><h3>' + esc(p.name) + '</h3><span class="muted">' + p.done + '/' + p.total + ' · <span class="num">' + p.progress + '%</span></span></div>' +
        UI.progress(p.progress) +
        (p.tasks.length ? '' : '<p class="muted" style="margin-top:10px">אין משימות בתהליך זה.</p>') +
        '<ul class="wp-tasks">' + p.tasks.map((t) =>
          '<li><button type="button" class="wp-task" data-task="' + esc(t.id) + '">' +
            '<span class="date-pill' + (t.overdue || t.status === 'delayed' ? ' is-attention' : '') + '"><strong class="num">' + F.parse(t.end).getDate() + '</strong><span>' + esc(F.monthShort(t.end)) + '</span></span>' +
            '<span class="list-main"><span class="list-title">' + esc(t.name) + '</span>' +
              '<span class="list-meta"><span>' + esc(t.ownerName) + '</span><span class="sep"></span><span class="num">' + esc(t.range) + '</span>' + (t.addedLater ? '<span class="sep"></span><span>נוספה במהלך השנה</span>' : '') + '</span>' +
              '<span class="wp-task-progress">' + UI.progress(t.progress, t.status === 'delayed') + '<span class="num">' + t.progress + '%</span></span></span>' +
            UI.badge(t.overdue && t.status !== 'delayed' ? 'באיחור' : S[t.status].label, t.overdue ? 'attention' : S[t.status].tone) +
          '</button></li>').join('') + '</ul></article>').join('') + '</div>';
  }

  function changeText(c, omitName) {
    const who = omitName ? '' : '<strong>' + esc(c.taskName) + '</strong> · ';
    if (c.type === 'created') return who + 'נוספה לתוכנית (' + esc(c.to) + ')';
    if (c.type === 'deleted') return who + 'נמחקה מהתוכנית';
    return who + (omitName ? '<strong>' + esc(c.label) + '</strong>' : esc(c.label)) + ': <del>' + esc(c.from || '—') + '</del> ← <ins>' + esc(c.to || '—') + '</ins>';
  }
  const historyItems = (list, omitName) => '<ol class="history-list">' + list.map((c) =>
    '<li><span class="tl-icon">' + icon(c.type === 'created' ? 'plus' : c.type === 'deleted' ? 'trash' : 'edit') + '</span>' +
    '<div class="tl-body"><p>' + changeText(c, omitName) + '</p><small>' + esc(c.userName) + ' · ' + esc(c.when) + '</small></div></li>').join('') + '</ol>';

  /* ============ Page ============ */
  async function render(el) {
    const canEdit = session.can('workplan.manage');
    let view = storage.get('alonim.wpView', 'gantt');
    const base = await W.overview({});
    const st = base.stats;
    const behind = st.counts.delayed + st.overdue;

    el.innerHTML = '<div class="page">' +
      '<header class="page-head"><div><p class="eyebrow">עבודת הוועדה</p><h1 class="page-title">תוכנית עבודה</h1>' +
        '<p class="page-sub">גאנט שנתי ' + esc(A.config.workYear.label) + ', מאורגן לפי תהליכים וכולל את כל משימות הוועדה.' + (canEdit ? '' : ' צפייה בלבד; את התוכנית מעדכנת היו״ר.') + '</p></div>' +
        '<div class="page-actions">' +
          (canEdit ? '<button class="btn btn-primary" data-act="new">' + icon('plus') + 'משימה חדשה</button><button class="btn btn-secondary" data-act="process">' + icon('layers') + 'תהליך חדש</button>' : '') +
          '<button class="btn btn-secondary" data-act="export">' + icon('download') + 'ייצוא ל-Excel</button>' +
        '</div></header>' +

      '<section class="stats-grid" aria-label="תמונת מצב">' +
        '<article class="card stat"><div class="stat-top"><span class="stat-label">התקדמות כוללת</span><span class="card-icon">' + icon('gantt') + '</span></div><div class="stat-value num">' + st.progress + '<small>%</small></div>' + UI.progress(st.progress) + '<div class="stat-sub">ממוצע ההתקדמות של כל המשימות הפעילות</div></article>' +
        '<article class="card stat"><div class="stat-top"><span class="stat-label">משימות</span><span class="card-icon">' + icon('checkCircle') + '</span></div><div class="stat-value num">' + st.total + '</div><div class="stat-sub"><span class="hl">' + st.counts.done + '</span> הושלמו · ' + st.counts.in_progress + ' בביצוע · ' + st.counts.planned + ' מתוכננות</div></article>' +
        '<article class="card stat"><div class="stat-top"><span class="stat-label">נוספו במהלך השנה</span><span class="card-icon">' + icon('plus') + '</span></div><div class="stat-value num">' + st.addedLater + '</div><div class="stat-sub">מעבר לתוכנית שאושרה ב-' + esc(F.dayMonth(A.config.workYear.planApprovedAt)) + '</div></article>' +
        '<article class="card stat"><div class="stat-top"><span class="stat-label">נדחו או באיחור</span><span class="card-icon">' + icon('alert') + '</span></div><div class="stat-value num">' + behind + '</div><div class="stat-sub">' + (behind ? '<span class="hl-attn">' + st.counts.delayed + '</span> נדחו · ' + st.overdue + ' עברו את המועד' : 'אין משימות באיחור') + '</div></article>' +
      '</section>' +

      '<section class="card toolbar" aria-label="סינון משימות"><div class="toolbar-grid toolbar-grid-wp">' +
        '<div class="search-cell"><label class="sr-only" for="wq">חיפוש משימה</label><span class="input-icon">' + icon('search') +
          '<input class="input" id="wq" type="search" autocomplete="off" placeholder="חיפוש לפי משימה, תיאור או אחראי…" value="' + esc(filters.q) + '"></span></div>' +
        UI.selectField('wProcess', 'סינון לפי תהליך', 'כל התהליכים', base.processes.map((p) => ({ value: p.id, label: p.name })), filters.processId) +
        UI.selectField('wStatus', 'סינון לפי סטטוס', 'כל הסטטוסים', STATUS_ORDER.map((k) => ({ value: k, label: S[k].label })), filters.status) +
        UI.selectField('wOwner', 'סינון לפי אחראי', 'כל האחראים', base.users.map((u) => ({ value: u.id, label: u.displayName })), filters.ownerId) +
      '</div></section>' +

      '<div class="wp-bar"><div class="legend legend-inline">' + ['planned', 'in_progress', 'done', 'delayed'].map((k) => '<span><i class="lg-' + k + '"></i>' + esc(S[k].label) + '</span>').join('') +
          '<span><i class="lg-overdue"></i>באיחור</span><span><i class="lg-milestone"></i>אבן דרך</span></div>' +
        '<div class="segmented view-toggle" role="group" aria-label="תצוגה"><button type="button" data-view="gantt" aria-pressed="' + (view === 'gantt') + '">' + icon('gantt', 'icon-sm') + 'גאנט</button>' +
          '<button type="button" data-view="list" aria-pressed="' + (view === 'list') + '">' + icon('menu', 'icon-sm') + 'רשימה</button></div></div>' +
      '<div id="wpResults" aria-live="polite"></div>' +

      '<article class="card wp-history">' + UI.cardHead({ icon: 'clock', title: 'היסטוריית שינויים', subtitle: 'כל שינוי בתוכנית: מי ביצע, מתי, ומה היה הערך הקודם והחדש' }) +
        '<div id="wpHistory"></div></article>' +
    '</div>';

    const root = el.firstElementChild;
    let model = base;
    let showAll = false;

    async function update() {
      model = await W.overview(filters);
      ['wProcess', 'wStatus', 'wOwner'].forEach((id) => root.querySelector('#' + id).classList.toggle('is-set', !!root.querySelector('#' + id).value));
      root.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
      const filtered = filters.q || filters.processId || filters.status || filters.ownerId;
      const showEmpty = !filtered;
      root.querySelector('#wpResults').innerHTML = !model.visibleCount && filtered
        ? '<div class="card">' + UI.empty('gantt', 'לא נמצאו משימות', 'נסו לשנות את הסינון.') + '</div>'
        : (filtered ? '<p class="results-bar">מוצגות <strong>' + model.visibleCount + '</strong> מתוך ' + model.stats.total + ' משימות</p>' : '') +
          (view === 'gantt' ? '<div class="only-wide">' + ganttHtml(model, showEmpty) + '</div><div class="only-narrow">' + listHtml(model, showEmpty) + '</div>' : listHtml(model, showEmpty));
    }
    async function updateHistory() {
      const list = await W.recentChanges();
      root.querySelector('#wpHistory').innerHTML = list.length
        ? historyItems(showAll ? list : list.slice(0, 6)) +
          (list.length > 6 ? '<button type="button" class="btn btn-ghost" data-act="history" style="margin-top:8px">' + (showAll ? 'הצגת פחות' : 'הצגת כל ' + list.length + ' השינויים') + '</button>' : '')
        : '<p class="muted">עדיין לא נרשמו שינויים.</p>';
    }

    const map = { wProcess: 'processId', wStatus: 'status', wOwner: 'ownerId' };
    root.addEventListener('change', (e) => { if (map[e.target.id]) { filters[map[e.target.id]] = e.target.value; update(); } });
    root.querySelector('#wq').addEventListener('input', debounce((e) => { filters.q = e.target.value; update(); }, 180));
    root.addEventListener('click', async (e) => {
      const tb = e.target.closest('[data-task]');
      if (tb) return openTask(tb.dataset.task, () => { update(); updateHistory(); });
      const vb = e.target.closest('[data-view]');
      if (vb) { view = vb.dataset.view; storage.set('alonim.wpView', view); return update(); }
      const act = e.target.closest('[data-act]');
      if (!act) return;
      if (act.dataset.act === 'new') openEditor(null, model, () => { A.core.router.refresh(); });
      if (act.dataset.act === 'process') openProcessDialog();
      if (act.dataset.act === 'history') { showAll = !showAll; updateHistory(); }
      if (act.dataset.act === 'export') {
        const all = await W.overview({});
        UI.download('תוכנית-עבודה-' + A.config.workYear.start.slice(0, 4) + '.csv', W.toCsv(all), 'text/csv;charset=utf-8');
        UI.toast('קובץ התוכנית ירד');
      }
    });

    await Promise.all([update(), updateHistory()]);
  }

  /* ============ Task card ============ */
  async function openTask(id, onChange) {
    const t = await W.getTask(id);
    if (!t) { UI.toast('המשימה לא נמצאה', 'error'); return; }
    const canEdit = session.can('workplan.manage');
    const overdue = t.status !== 'done' && t.status !== 'cancelled' && F.daysBetween(t.end, A.core.clock.today()) > 0;
    const md = UI.modal({
      title: t.name, wide: true,
      body: '<div class="task-view">' +
        '<div class="decision-meta">' + UI.badge(S[t.status].label, S[t.status].tone) + (overdue ? UI.badge('עבר המועד', 'attention') : '') + (t.addedLater ? UI.badge('נוספה במהלך השנה', 'neutral', true) : '') + '</div>' +
        '<dl class="task-dl">' +
          '<div><dt>תהליך</dt><dd>' + esc(t.process ? t.process.name : '') + '</dd></div>' +
          '<div><dt>אחראי</dt><dd>' + esc(t.ownerName) + '</dd></div>' +
          '<div><dt>מועד מתוכנן</dt><dd class="num">' + esc(t.range) + '</dd></div>' +
          '<div><dt>התקדמות</dt><dd><span class="wp-task-progress">' + UI.progress(t.progress, t.status === 'delayed') + '<span class="num">' + t.progress + '%</span></span></dd></div>' +
        '</dl>' +
        (t.description ? '<p class="task-desc">' + esc(t.description) + '</p>' : '') +
        '<h3 class="sub-title">היסטוריית שינויים במשימה</h3>' +
        (t.history.length ? historyItems(t.history, true) : '<p class="muted">לא נרשמו שינויים במשימה זו.</p>') +
      '</div>',
      footer: (canEdit ? '<button type="button" class="btn btn-primary" data-edit>' + icon('edit') + 'עריכה</button>' +
          '<button type="button" class="btn btn-ghost" data-delete>' + icon('trash', 'icon-sm') + 'מחיקה</button>' : '') +
        '<button type="button" class="btn btn-secondary" data-close>סגירה</button>'
    });
    if (!canEdit) return;
    md.el.querySelector('[data-edit]').addEventListener('click', async () => {
      md.close();
      openEditor(t, await W.overview({}), onChange);
    });
    md.el.querySelector('[data-delete]').addEventListener('click', async () => {
      md.close();
      const ok = await UI.confirm({ title: 'מחיקת משימה', text: 'למחוק את "' + t.name + '" מתוכנית העבודה? המחיקה תירשם בהיסטוריית השינויים. אם המשימה נדחתה או בוטלה, עדיף לעדכן את הסטטוס שלה.', confirmLabel: 'מחיקה', danger: true });
      if (!ok) return;
      try { await W.deleteTask(t.id); UI.toast('המשימה נמחקה'); onChange(); } catch (err) { UI.toast(err.message, 'error'); }
    });
  }

  /* ============ Editor (יו״ר) ============ */
  function openEditor(t, model, onChange) {
    const v = t || { name: '', processId: filters.processId || '', ownerId: '', start: A.config.demoToday, end: A.config.demoToday, status: 'planned', progress: 0, description: '' };
    const md = UI.modal({
      title: t ? 'עריכת משימה' : 'משימה חדשה', wide: true,
      body: '<form class="form" id="taskForm" novalidate>' +
        (t ? '' : '<div class="form-note">' + icon('info') + 'משימה שנוספת אחרי אישור התוכנית תסומן "נוספה במהלך השנה". כל שינוי נרשם בהיסטוריה.</div>') +
        '<div class="field" data-field="name"><label class="field-label" for="tName">שם המשימה<span class="req" aria-hidden="true">*</span></label><input class="input" id="tName" maxlength="120" value="' + esc(v.name) + '"></div>' +
        '<div class="form-row">' +
          '<div class="field" data-field="processId">' + UI.selectField('tProcess', 'תהליך', 'בחירת תהליך…', model.processes.map((p) => ({ value: p.id, label: p.name })), v.processId, true) + '</div>' +
          '<div class="field" data-field="ownerId">' + UI.selectField('tOwner', 'אחראי', 'בחירת אחראי…', model.users.map((u) => ({ value: u.id, label: u.displayName + ' · ' + u.title })), v.ownerId, true) + '</div>' +
        '</div>' +
        '<div class="form-row">' +
          '<div class="field" data-field="start"><label class="field-label" for="tStart">התחלה<span class="req" aria-hidden="true">*</span></label><input class="input" type="date" id="tStart" min="' + A.config.workYear.start + '" max="' + A.config.workYear.end + '" value="' + esc(v.start) + '"></div>' +
          '<div class="field" data-field="end"><label class="field-label" for="tEnd">סיום<span class="req" aria-hidden="true">*</span></label><input class="input" type="date" id="tEnd" min="' + A.config.workYear.start + '" max="' + A.config.workYear.end + '" value="' + esc(v.end) + '">' +
            '<span class="help">ליום אחד (אבן דרך) – אותו תאריך בהתחלה ובסיום.</span></div>' +
        '</div>' +
        '<div class="form-row">' +
          '<div class="field" data-field="status">' + UI.selectField('tStatus', 'סטטוס', null, STATUS_ORDER.map((k) => ({ value: k, label: S[k].label })), v.status, true) + '</div>' +
          '<div class="field" data-field="progress"><label class="field-label" for="tProgress">התקדמות: <output id="tProgOut" class="num">' + v.progress + '%</output></label>' +
            '<input class="range" type="range" id="tProgress" min="0" max="100" step="5" value="' + v.progress + '"></div>' +
        '</div>' +
        '<div class="field"><label class="field-label" for="tDesc">תיאור<span class="opt">(רשות)</span></label><textarea class="textarea" id="tDesc" rows="3">' + esc(v.description || '') + '</textarea></div>' +
      '</form>',
      footer: '<button type="submit" form="taskForm" class="btn btn-primary">' + icon('check') + 'שמירה</button><button type="button" class="btn btn-secondary" data-close>ביטול</button>'
    });
    const form = md.el.querySelector('form');
    const prog = form.querySelector('#tProgress');
    const out = form.querySelector('#tProgOut');
    prog.addEventListener('input', () => { out.textContent = prog.value + '%'; });
    form.querySelector('#tStatus').addEventListener('change', (e) => {
      if (e.target.value === 'done') { prog.value = 100; out.textContent = '100%'; }
    });
    form.querySelector('#tStart').addEventListener('change', (e) => {
      const end = form.querySelector('#tEnd');
      if (end.value < e.target.value) end.value = e.target.value;
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = {
        name: form.querySelector('#tName').value, processId: form.querySelector('#tProcess').value, ownerId: form.querySelector('#tOwner').value,
        start: form.querySelector('#tStart').value, end: form.querySelector('#tEnd').value, status: form.querySelector('#tStatus').value,
        progress: prog.value, description: form.querySelector('#tDesc').value
      };
      try {
        await W.saveTask(input, t ? t.id : null);
        md.close(); UI.toast(t ? 'המשימה עודכנה והשינוי נרשם בהיסטוריה' : 'המשימה נוספה לתוכנית');
        onChange();
      } catch (err) { if (err.code === 'VALIDATION') UI.formErrors(form, err.errors); UI.toast(err.message, 'error'); }
    });
  }

  function openProcessDialog() {
    const md = UI.modal({
      title: 'תהליך חדש',
      body: '<form class="form" id="procForm2" novalidate><div class="field" data-field="name"><label class="field-label" for="pName">שם התהליך</label>' +
        '<input class="input" id="pName" maxlength="80" placeholder="לדוגמה: שיפור התקשורת עם ההורים"></div>' +
        '<p class="help">המשימות בתוכנית מאורגנות לפי תהליכים, ולא לפי מחלקות או תחומי אחריות.</p></form>',
      footer: '<button type="submit" form="procForm2" class="btn btn-primary">' + icon('plus') + 'הוספה</button><button type="button" class="btn btn-secondary" data-close>ביטול</button>'
    });
    const form = md.el.querySelector('form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await W.addProcess(form.querySelector('#pName').value); md.close(); UI.toast('התהליך נוסף. אפשר להוסיף לו משימות.'); A.core.router.refresh(); }
      catch (err) { if (err.code === 'VALIDATION') UI.formErrors(form, err.errors); else UI.toast(err.message, 'error'); }
    });
  }

  A.pages.workplan = { title: 'תוכנית עבודה', render };
})(window.Alonim);
