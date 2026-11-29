/* ==========================================================
   מרכז ידע – נהלים והסדרים, מסמכים לפי נושא, ארכיון
   ========================================================== */
(function (A) {
  'use strict';
  const { esc, debounce } = A.core.util;
  const F = A.core.format;
  const UI = A.ui;
  const { icon } = UI;
  const PR = A.services.procedures;
  const DOC = A.services.documents;
  const FILES = A.services.files;
  const session = A.services.session;

  const DEMO_FILE_NOTE = 'בפרוטוטייפ נשמרים רק פרטי הקובץ (שם, סוג וגודל). הקובץ עצמו לא נשמר ולא נשלח לשום מקום.';
  const viewSoon = () => UI.toast('צפייה והורדה של קבצים יתאפשרו אחרי חיבור לשרת מאובטח', 'info');
  const typeBadge = (t) => (t ? '<span class="type-badge ltr">' + esc(t) + '</span>' : '');

  /* בחירת קובץ: שדה file + תצוגת הקובץ שנבחר */
  function fileField(current) {
    return '<div class="field" data-field="file"><span class="field-label">קובץ' + (current ? '<span class="opt">(רשות – להחלפת הקובץ)</span>' : '<span class="req" aria-hidden="true">*</span>') + '</span>' +
      '<label class="dropzone"><input type="file" data-file accept="' + esc(FILES.accept) + '">' +
        icon('download') + '<span data-file-label>' + (current ? 'קובץ נוכחי: <span class="ltr">' + esc(current) + '</span>' : 'בחירת קובץ: Word, PDF, Excel, PowerPoint או תמונה') + '</span></label>' +
      '<span class="help">' + esc(DEMO_FILE_NOTE) + ' גודל מרבי: ' + FILES.MAX_MB + ' MB.</span></div>';
  }
  function bindFileField(form, onPick) {
    let picked = null;
    const input = form.querySelector('[data-file]');
    input.addEventListener('change', () => {
      const f = input.files[0];
      picked = null;
      if (!f) return;
      try {
        picked = FILES.describe(f);
        form.querySelector('[data-file-label]').innerHTML = '<span class="ltr">' + esc(picked.fileName) + '</span> · ' + esc(picked.fileType) + ' · ' + esc(FILES.size(picked.sizeKb));
        UI.formErrors(form, {});
        if (onPick) onPick(f, picked);
      } catch (err) { UI.formErrors(form, err.errors); input.value = ''; }
    });
    return () => picked;
  }

  /* ============ Procedures ============ */
  let procFilters = { q: '', topicId: '' };

  async function renderProcedures(el) {
    const canEdit = session.can('documents.manage');
    const topics = await DOC.topics();
    el.innerHTML = '<div class="page">' +
      '<header class="page-head"><div><p class="eyebrow">מרכז ידע</p><h1 class="page-title">נהלים והסדרים</h1>' +
        '<p class="page-sub">נהלים מאושרים והסדרים: אופן הפעולה המעשי. העקרונות וההכוונה נמצאים ב<a class="link" href="#/knowledge/values">ערכים ומדיניות</a>.</p></div>' +
        (canEdit ? '<div class="page-actions"><button class="btn btn-primary" data-act="new">' + icon('plus') + 'נוהל חדש</button></div>' : '') +
      '</header>' +
      '<section class="card toolbar"><div class="toolbar-grid toolbar-grid-2">' +
        '<div class="search-cell"><label class="sr-only" for="pq">חיפוש בנהלים</label><span class="input-icon">' + icon('search') +
          '<input class="input" id="pq" type="search" autocomplete="off" placeholder="חיפוש לפי שם או תיאור…" value="' + esc(procFilters.q) + '"></span></div>' +
        UI.selectField('pTopic', 'סינון לפי נושא', 'כל הנושאים', topics.map((t) => ({ value: t.id, label: t.name })), procFilters.topicId) +
      '</div></section>' +
      '<div class="results-bar" aria-live="polite"><span id="pCount"></span></div><div id="pResults"></div></div>';

    const root = el.firstElementChild;
    let items = [];
    async function update() {
      items = await PR.list(procFilters);
      root.querySelector('#pTopic').classList.toggle('is-set', !!procFilters.topicId);
      root.querySelector('#pCount').innerHTML = '<strong>' + items.length + '</strong> נהלים והסדרים';
      root.querySelector('#pResults').innerHTML = items.length
        ? '<div class="doc-grid">' + items.map((p) =>
            '<article class="card proc-card" data-id="' + esc(p.id) + '">' +
              '<div class="card-row"><span class="chip">' + esc(p.topic ? p.topic.name : '') + '</span><span class="muted num">' + esc(F.dateShort(p.date)) + '</span></div>' +
              '<h2 class="proc-title">' + esc(p.title) + '</h2>' +
              (p.description ? '<p class="proc-desc">' + esc(p.description) + '</p>' : '') +
              '<div class="proc-foot">' +
                (p.fileName ? '<button type="button" class="file-chip" data-view>' + icon('file', 'icon-sm') + '<span class="ltr">' + esc(p.fileName) + '</span>' + typeBadge(p.fileType) + '</button>' : '<span class="muted">אין קובץ מצורף</span>') +
                (canEdit ? '<span class="row-actions"><button type="button" class="icon-btn icon-btn-sm" data-edit aria-label="עריכת ' + esc(p.title) + '">' + icon('edit') + '</button>' +
                  '<button type="button" class="icon-btn icon-btn-sm" data-del aria-label="מחיקת ' + esc(p.title) + '">' + icon('trash') + '</button></span>' : '') +
              '</div></article>').join('') + '</div>'
        : '<div class="card">' + UI.empty('clipboard', 'לא נמצאו נהלים', 'נסו לשנות את החיפוש או את הנושא.') + '</div>';
    }

    root.querySelector('#pq').addEventListener('input', debounce((e) => { procFilters.q = e.target.value; update(); }, 180));
    root.addEventListener('change', (e) => { if (e.target.id === 'pTopic') { procFilters.topicId = e.target.value; update(); } });
    root.addEventListener('click', async (e) => {
      if (e.target.closest('[data-act="new"]')) return openProcedureEditor(null, topics);
      const card = e.target.closest('[data-id]');
      if (!card) return;
      const p = items.find((x) => x.id === card.dataset.id);
      if (e.target.closest('[data-view]')) return viewSoon();
      if (e.target.closest('[data-edit]')) return openProcedureEditor(p, topics);
      if (e.target.closest('[data-del]')) {
        if (!(await UI.confirm({ title: 'מחיקת נוהל', text: 'למחוק את "' + p.title + '"? לא ניתן לשחזר את המחיקה.', confirmLabel: 'מחיקה', danger: true }))) return;
        try { await PR.remove(p.id); UI.toast('הנוהל נמחק'); update(); } catch (err) { UI.toast(err.message, 'error'); }
      }
    });
    await update();
  }

  function openProcedureEditor(p, topics) {
    const v = p || { title: '', topicId: '', date: A.config.demoToday, description: '', fileName: '' };
    const md = UI.modal({
      title: p ? 'עריכת נוהל' : 'נוהל חדש', wide: true,
      body: '<form class="form" id="procForm" novalidate>' +
        '<div class="field" data-field="title"><label class="field-label" for="prTitle">שם הנוהל או ההסדר<span class="req" aria-hidden="true">*</span></label><input class="input" id="prTitle" maxlength="120" value="' + esc(v.title) + '"></div>' +
        '<div class="form-row">' +
          '<div class="field" data-field="topicId">' + UI.selectField('prTopic', 'נושא', 'בחירת נושא…', topics.map((t) => ({ value: t.id, label: t.name })), v.topicId, true) + '</div>' +
          '<div class="field" data-field="date"><label class="field-label" for="prDate">תאריך אישור<span class="req" aria-hidden="true">*</span></label><input class="input" type="date" id="prDate" value="' + esc(v.date) + '"></div>' +
        '</div>' +
        '<div class="field"><label class="field-label" for="prDesc">תיאור<span class="opt">(רשות)</span></label><textarea class="textarea" id="prDesc" rows="3">' + esc(v.description || '') + '</textarea></div>' +
        fileField(v.fileName) +
      '</form>',
      footer: '<button type="submit" form="procForm" class="btn btn-primary">' + icon('check') + 'שמירה</button><button type="button" class="btn btn-secondary" data-close>ביטול</button>'
    });
    const form = md.el.querySelector('form');
    const getFile = bindFileField(form);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = { title: form.querySelector('#prTitle').value, topicId: form.querySelector('#prTopic').value, date: form.querySelector('#prDate').value, description: form.querySelector('#prDesc').value, file: getFile() };
      try { await PR.save(input, p ? p.id : null); md.close(); UI.toast(p ? 'הנוהל עודכן' : 'הנוהל נוסף'); A.core.router.refresh(); }
      catch (err) { if (err.code === 'VALIDATION') UI.formErrors(form, err.errors); UI.toast(err.message, 'error'); }
    });
  }

  /* ============ Documents ============ */
  let docFilters = { q: '', topicId: '', type: '', period: '', sort: 'date' };

  async function renderDocuments(el, ctx) {
    const canEdit = session.can('documents.manage');
    if (ctx.query.topic) docFilters = Object.assign({ q: '', topicId: '', type: '', period: '', sort: 'date' }, { topicId: ctx.query.topic });
    const topics = await DOC.topics();

    el.innerHTML = '<div class="page">' +
      '<header class="page-head"><div><p class="eyebrow">מרכז ידע</p><h1 class="page-title">מסמכים לפי נושא</h1>' +
        '<p class="page-sub">ספריית המסמכים של הוועדה, מחולקת לפי נושאים ולא לפי שנים. מסמך יכול להיות משויך לכמה נושאים.</p></div>' +
        (canEdit ? '<div class="page-actions"><button class="btn btn-primary" data-act="upload">' + icon('plus') + 'העלאת מסמך</button>' +
          '<button class="btn btn-secondary" data-act="topic">' + icon('folder') + 'נושא חדש</button></div>' : '') +
      '</header>' +
      '<nav class="topic-chips" aria-label="נושאים"></nav>' +
      '<section class="card toolbar"><div class="toolbar-grid toolbar-grid-4">' +
        '<div class="search-cell"><label class="sr-only" for="dq">חיפוש במסמכים</label><span class="input-icon">' + icon('search') +
          '<input class="input" id="dq" type="search" autocomplete="off" placeholder="חיפוש לפי שם, תיאור או שם קובץ…" value="' + esc(docFilters.q) + '"></span></div>' +
        UI.selectField('dType', 'סוג מסמך', 'כל הסוגים', Object.keys(FILES.TYPES).map((t) => ({ value: t, label: t })), docFilters.type) +
        UI.selectField('dPeriod', 'תאריך העלאה', 'כל התאריכים', [{ value: '30', label: '30 הימים האחרונים' }, { value: 'year', label: 'שנת הפעילות הנוכחית' }], docFilters.period) +
        '<label class="sr-only" for="dSort">מיון</label><select class="select" id="dSort">' + UI.option('date', 'מהחדש לישן', docFilters.sort === 'date') + UI.option('name', 'לפי שם (א–ת)', docFilters.sort === 'name') + '</select>' +
      '</div></section>' +
      '<div class="results-bar" aria-live="polite"><span id="dCount"></span><button class="btn btn-ghost" data-act="clear" hidden>' + icon('x', 'icon-sm') + 'ניקוי סינון</button></div>' +
      '<div id="dResults"></div></div>';

    const root = el.firstElementChild;
    let items = [];

    function renderChips() {
      root.querySelector('.topic-chips').innerHTML =
        '<button type="button" class="topic-chip" data-topic="" aria-pressed="' + !docFilters.topicId + '">הכול</button>' +
        topics.map((t) => '<button type="button" class="topic-chip" data-topic="' + esc(t.id) + '" aria-pressed="' + (docFilters.topicId === t.id) + '">' + esc(t.name) + ' <span class="num">' + t.count + '</span></button>').join('');
    }

    async function update() {
      const { items: list, total } = await DOC.list(docFilters);
      items = list;
      renderChips();
      const filtered = docFilters.q || docFilters.topicId || docFilters.type || docFilters.period;
      root.querySelector('#dCount').innerHTML = filtered ? 'מוצגים <strong>' + list.length + '</strong> מתוך ' + total + ' מסמכים' : '<strong>' + total + '</strong> מסמכים בספרייה';
      root.querySelector('[data-act="clear"]').hidden = !filtered;
      ['dType', 'dPeriod'].forEach((id) => root.querySelector('#' + id).classList.toggle('is-set', !!root.querySelector('#' + id).value));
      const actions = (d) => '<span class="row-actions">' +
        '<button type="button" class="icon-btn icon-btn-sm" data-view aria-label="צפייה ב' + esc(d.name) + '">' + icon('eye') + '</button>' +
        (canEdit ? '<button type="button" class="icon-btn icon-btn-sm" data-edit aria-label="עריכת ' + esc(d.name) + '">' + icon('edit') + '</button>' +
          '<button type="button" class="icon-btn icon-btn-sm" data-del aria-label="מחיקת ' + esc(d.name) + '">' + icon('trash') + '</button>' : '') + '</span>';
      const chips = (d) => '<span class="chips">' + d.topics.map((t) => '<span class="chip">' + esc(t.name) + '</span>').join('') + '</span>';
      root.querySelector('#dResults').innerHTML = list.length
        ? '<div class="table-wrap has-cards"><table class="table table-static"><thead><tr><th scope="col">מסמך</th><th scope="col">נושאים</th><th scope="col">סוג</th><th scope="col">הועלה</th><th scope="col">גודל</th><th scope="col"><span class="sr-only">פעולות</span></th></tr></thead><tbody>' +
            list.map((d) => '<tr data-id="' + esc(d.id) + '"><td><span class="doc-name">' + icon('file', 'icon-sm') + '<span><span class="row-title">' + esc(d.name) + '</span>' +
              '<p class="row-excerpt">' + esc(d.description || d.fileName || '') + '</p></span></span></td>' +
              '<td>' + chips(d) + '</td><td>' + typeBadge(d.fileType) + '</td><td class="cell-nowrap cell-muted num">' + esc(F.dateShort(d.uploadedAt)) + '</td>' +
              '<td class="cell-nowrap cell-muted num ltr">' + esc(d.sizeKb ? FILES.size(d.sizeKb) : '') + '</td><td class="cell-nowrap">' + actions(d) + '</td></tr>').join('') +
          '</tbody></table></div>' +
          '<div class="decision-cards">' + list.map((d) => '<article class="card decision-card" data-id="' + esc(d.id) + '">' +
            '<div class="card-row">' + typeBadge(d.fileType) + '<span class="num">' + esc(F.dateShort(d.uploadedAt)) + '</span></div>' +
            '<span class="row-title">' + esc(d.name) + '</span>' + (d.description ? '<p class="row-excerpt">' + esc(d.description) + '</p>' : '') + chips(d) +
            '<div class="card-row"><span class="ltr">' + esc(d.sizeKb ? FILES.size(d.sizeKb) : '') + '</span>' + actions(d) + '</div></article>').join('') + '</div>'
        : '<div class="card">' + UI.empty('folder', 'לא נמצאו מסמכים', 'נסו לשנות את החיפוש או את הסינון.') + '</div>';
    }

    const map = { dType: 'type', dPeriod: 'period', dSort: 'sort' };
    root.addEventListener('change', (e) => { if (map[e.target.id]) { docFilters[map[e.target.id]] = e.target.value; update(); } });
    root.querySelector('#dq').addEventListener('input', debounce((e) => { docFilters.q = e.target.value; update(); }, 180));
    root.addEventListener('click', async (e) => {
      const chip = e.target.closest('[data-topic]');
      if (chip) { docFilters.topicId = chip.dataset.topic; update(); return; }
      const act = e.target.closest('[data-act]');
      if (act) {
        if (act.dataset.act === 'upload') openDocumentEditor(null, topics);
        if (act.dataset.act === 'topic') openTopicDialog();
        if (act.dataset.act === 'clear') {
          docFilters = { q: '', topicId: '', type: '', period: '', sort: docFilters.sort };
          if (location.hash.includes('?')) { location.hash = '#/knowledge/documents'; return; }
          A.core.router.refresh();
        }
        return;
      }
      const row = e.target.closest('[data-id]');
      if (!row) return;
      const d = items.find((x) => x.id === row.dataset.id);
      if (e.target.closest('[data-edit]')) return openDocumentEditor(d, topics);
      if (e.target.closest('[data-del]')) {
        const linked = await DOC.linkedDecisions(d.id);
        const ok = await UI.confirm({
          title: 'מחיקת מסמך',
          text: 'למחוק את "' + d.name + '"?' + (linked.length ? (linked.length === 1 ? ' המסמך מקושר להחלטה אחת, והקישור יוסר ממנה.' : ' המסמך מקושר ל-' + linked.length + ' החלטות, והקישור יוסר מהן.') : '') + ' לא ניתן לשחזר את המחיקה.',
          confirmLabel: 'מחיקה', danger: true
        });
        if (!ok) return;
        try { await DOC.remove(d.id); UI.toast('המסמך נמחק'); A.core.router.refresh(); } catch (err) { UI.toast(err.message, 'error'); }
        return;
      }
      if (e.target.closest('[data-view]')) viewSoon();
    });
    await update();
  }

  function openDocumentEditor(d, topics) {
    const v = d || { name: '', description: '', topicIds: docFilters.topicId ? [docFilters.topicId] : [], fileName: '' };
    const md = UI.modal({
      title: d ? 'עריכת פרטי מסמך' : 'העלאת מסמך', wide: true,
      body: '<form class="form" id="docForm" novalidate>' +
        fileField(v.fileName) +
        '<div class="field" data-field="name"><label class="field-label" for="docName">שם המסמך<span class="req" aria-hidden="true">*</span></label><input class="input" id="docName" maxlength="140" value="' + esc(v.name) + '"></div>' +
        '<div class="field"><label class="field-label" for="docDesc">תיאור קצר<span class="opt">(רשות)</span></label><input class="input" id="docDesc" maxlength="200" value="' + esc(v.description || '') + '"></div>' +
        '<fieldset class="field" data-field="topicIds"><legend class="field-label">נושאים<span class="req" aria-hidden="true">*</span><span class="opt">אחד או יותר</span></legend><div class="toggle-chips">' +
          topics.map((t) => '<label class="toggle-chip"><input type="checkbox" name="topicIds" value="' + esc(t.id) + '"' + (v.topicIds.includes(t.id) ? ' checked' : '') + '><span>' + esc(t.name) + '</span></label>').join('') +
        '</div></fieldset>' +
      '</form>',
      footer: '<button type="submit" form="docForm" class="btn btn-primary">' + icon('check') + (d ? 'שמירה' : 'העלאה') + '</button><button type="button" class="btn btn-secondary" data-close>ביטול</button>'
    });
    const form = md.el.querySelector('form');
    const nameInput = form.querySelector('#docName');
    const getFile = bindFileField(form, (f) => { if (!nameInput.value.trim()) nameInput.value = f.name.replace(/\.[^.]+$/, ''); });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = { name: nameInput.value, description: form.querySelector('#docDesc').value, topicIds: [...form.querySelectorAll('[name="topicIds"]:checked')].map((x) => x.value), file: getFile() };
      try { await DOC.save(input, d ? d.id : null); md.close(); UI.toast(d ? 'פרטי המסמך עודכנו' : 'המסמך נוסף לספרייה'); A.core.router.refresh(); }
      catch (err) { if (err.code === 'VALIDATION') UI.formErrors(form, err.errors); UI.toast(err.message, 'error'); }
    });
  }

  function openTopicDialog() {
    const md = UI.modal({
      title: 'נושא חדש',
      body: '<form class="form" id="topicForm" novalidate><div class="field" data-field="name"><label class="field-label" for="tName">שם הנושא</label>' +
        '<input class="input" id="tName" maxlength="60" placeholder="לדוגמה: חינוך משלים"></div></form>',
      footer: '<button type="submit" form="topicForm" class="btn btn-primary">' + icon('plus') + 'הוספה</button><button type="button" class="btn btn-secondary" data-close>ביטול</button>'
    });
    const form = md.el.querySelector('form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await DOC.addTopic(form.querySelector('#tName').value); md.close(); UI.toast('הנושא נוסף'); A.core.router.refresh(); }
      catch (err) { if (err.code === 'VALIDATION') UI.formErrors(form, err.errors); else UI.toast(err.message, 'error'); }
    });
  }

  /* ============ Archive ============ */
  async function renderArchive(el) {
    const all = await A.services.protocols.list();
    const archived = all.filter((p) => p.status === 'archived');
    const byYear = {};
    archived.forEach((p) => { const y = p.meeting ? p.meeting.date.slice(0, 4) : '—'; (byYear[y] = byYear[y] || []).push(p); });
    const canManage = session.can('protocol.edit');

    el.innerHTML = '<div class="page">' +
      '<header class="page-head"><div><p class="eyebrow">מרכז ידע</p><h1 class="page-title">ארכיון</h1>' +
        '<p class="page-sub">פרוטוקולים משנים שהסתיימו. ההחלטות נשארות במאגר המרכזי, והקישורים מהן לפרוטוקולים ממשיכים לעבוד.</p></div></header>' +
      (archived.length
        ? Object.keys(byYear).sort().reverse().map((y) => '<section class="page-section"><h2 class="section-title">' + esc(y) + '</h2><div class="card"><div class="list">' +
            byYear[y].map((p) => '<a class="list-item" href="#/protocols/' + esc(p.id) + '"><span class="list-main"><span class="list-title">' + esc(p.title) + '</span>' +
              '<span class="list-meta">' + (p.decisionsCount ? p.decisionsCount + ' החלטות' : 'ללא החלטות') + '</span></span>' + icon('chevronLeft', 'icon-sm muted') + '</a>').join('') +
            '</div></div></section>').join('')
        : '<article class="card archive-empty">' + UI.empty('archive', 'הארכיון עדיין ריק', 'המערכת התחילה לפעול בשנת 2026, בלי ייבוא של חומר משנים קודמות. בסיום שנת הפעילות הנוכחית (ספטמבר 2027) יועברו לכאן הפרוטוקולים שלה.') +
            '<ul class="feature-list archive-points">' +
              '<li>' + icon('check') + '<span>הפרוטוקולים של כל שנה שהסתיימה יוצגו כאן לפי שנה.</span></li>' +
              '<li>' + icon('check') + '<span>ההחלטות לא עוברות לארכיון. הן נשארות במאגר ההחלטות, והקישור לפרוטוקול נשמר.</span></li>' +
              '<li>' + icon('check') + '<span>מידע היסטורי משנים קודמות יתווסף רק באופן יזום, אחרי בדיקה ועדכון.</span></li>' +
            '</ul>' +
            (canManage ? '<div class="archive-action"><button class="btn btn-secondary" type="button" disabled aria-describedby="archNote">' + icon('archive') + 'העברת שנת הפעילות לארכיון</button>' +
              '<span class="help" id="archNote">יתאפשר בסיום שנת הפעילות.</span></div>' : '') +
          '</article>') +
    '</div>';
  }

  A.pages.procedures = { title: 'נהלים והסדרים', render: renderProcedures };
  A.pages.documents = { title: 'מסמכים לפי נושא', render: renderDocuments };
  A.pages.archive = { title: 'ארכיון', render: renderArchive };
})(window.Alonim);
