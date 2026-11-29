/* ==========================================================
   החלטות – מאגר, כרטיס החלטה, טופס יצירה/עריכה
   ========================================================== */
(function (A) {
  'use strict';
  const { esc, debounce } = A.core.util;
  const F = A.core.format;
  const UI = A.ui;
  const { icon } = UI;
  const D = A.services.decisions;
  const session = A.services.session;

  /* מצב הסינון נשמר בזמן מעבר בין המאגר לכרטיס החלטה */
  let filters = D.emptyFilters();

  const valueChips = (values) => '<span class="chips">' + values.map((v) => '<span class="chip">' + esc(v.name) + '</span>').join('') + '</span>';
  const protocolShort = (p) => (p ? p.title.replace('פרוטוקול ישיבה – ', '') : '—');
  const errorText = (msg) => '<span class="field-error">' + icon('alert') + esc(msg) + '</span>';

  /* ============ List ============ */
  function option(value, label, selected) {
    return '<option value="' + esc(value) + '"' + (selected ? ' selected' : '') + '>' + esc(label) + '</option>';
  }
  function selectField(id, label, allLabel, opts, current) {
    return '<label class="sr-only" for="' + id + '">' + esc(label) + '</label>' +
      '<select class="select' + (current ? ' is-set' : '') + '" id="' + id + '">' + option('', allLabel, !current) +
      opts.map((o) => option(o.value, o.label, o.value === current)).join('') + '</select>';
  }

  function renderTable(items) {
    return '<div class="table-wrap has-cards"><table class="table"><thead><tr>' +
      '<th scope="col">מספר</th><th scope="col">החלטה</th><th scope="col">ערכי יסוד</th><th scope="col">תאריך</th><th scope="col">פרוטוקול מקור</th><th scope="col">הערות</th>' +
      '</tr></thead><tbody>' + items.map((d) =>
        '<tr data-href="#/decisions/' + esc(d.id) + '">' +
          '<td class="cell-nowrap"><span class="id-tag ltr num">' + esc(d.number) + '</span></td>' +
          '<td><a class="row-title" href="#/decisions/' + esc(d.id) + '">' + esc(d.title) + '</a><p class="row-excerpt">' + esc(d.text) + '</p></td>' +
          '<td>' + valueChips(d.values) + '</td>' +
          '<td class="cell-nowrap cell-muted num">' + esc(F.dateShort(d.date)) + '</td>' +
          '<td class="cell-nowrap cell-muted">' + esc(protocolShort(d.protocol)) + '</td>' +
          '<td class="cell-nowrap">' + (d.commentCount ? '<span class="count-pill" title="' + d.commentCount + ' הערות">' + icon('message') + d.commentCount + '</span>' : '<span class="cell-muted">—</span>') + '</td>' +
        '</tr>').join('') +
      '</tbody></table></div>';
  }

  function renderCards(items) {
    return '<div class="decision-cards">' + items.map((d) =>
      '<a class="card decision-card" href="#/decisions/' + esc(d.id) + '">' +
        '<div class="card-row"><span class="id-tag ltr num">' + esc(d.number) + '</span><span class="num">' + esc(F.dateShort(d.date)) + '</span></div>' +
        '<span class="row-title">' + esc(d.title) + '</span>' +
        '<p class="row-excerpt">' + esc(d.text) + '</p>' +
        valueChips(d.values) +
        '<div class="card-row"><span>' + esc(protocolShort(d.protocol)) + '</span>' +
          (d.commentCount ? '<span class="count-pill">' + icon('message') + d.commentCount + '</span>' : '') + '</div>' +
      '</a>').join('') + '</div>';
  }

  async function renderList(el, ctx) {
    const canEdit = session.can('decision.edit');
    if (ctx.query.value) filters = Object.assign(D.emptyFilters(), { valueId: ctx.query.value });
    if (ctx.query.protocol) filters = Object.assign(D.emptyFilters(), { protocolId: ctx.query.protocol });
    if (ctx.query.policy) filters = Object.assign(D.emptyFilters(), { policyId: ctx.query.policy });
    const lk = await D.lookups();

    el.innerHTML = '<div class="page">' +
      '<header class="page-head"><div>' +
        '<p class="eyebrow">עבודת הוועדה</p><h1 class="page-title">החלטות</h1>' +
        '<p class="page-sub">מאגר ההחלטות המרכזי. כל החלטה משויכת לערכי היסוד ולסעיפי המדיניות, ומקושרת לפרוטוקול שבו התקבלה.</p>' +
      '</div><div class="page-actions">' +
        (canEdit ? '<button class="btn btn-primary" data-act="new">' + icon('plus') + 'החלטה חדשה</button>' : '') +
        '<button class="btn btn-secondary" data-act="export">' + icon('file') + 'ייצוא ל-Excel</button>' +
      '</div></header>' +

      '<section class="card toolbar" aria-label="סינון החלטות"><div class="toolbar-grid">' +
        '<div class="search-cell"><label class="sr-only" for="fq">חיפוש בהחלטות</label><span class="input-icon">' + icon('search') +
          '<input class="input" id="fq" type="search" autocomplete="off" placeholder="חיפוש לפי מספר, כותרת או נוסח…" value="' + esc(filters.q) + '"></span></div>' +
        selectField('fValue', 'סינון לפי ערך יסוד', 'כל הערכים', lk.values.map((v) => ({ value: v.id, label: v.name })), filters.valueId) +
        selectField('fPolicy', 'סינון לפי סעיף מדיניות', 'כל סעיפי המדיניות', lk.policy.map((p) => ({ value: p.id, label: p.valueName + ' · ' + p.title })), filters.policyId) +
        selectField('fProtocol', 'סינון לפי פרוטוקול', 'כל הפרוטוקולים', lk.protocols.map((p) => ({ value: p.id, label: protocolShort(p) })), filters.protocolId) +
        selectField('fPeriod', 'סינון לפי תקופה', 'כל התקופות', lk.quarters.map((q) => ({ value: q.id, label: q.label })), filters.period) +
        '<label class="sr-only" for="fSort">סדר תצוגה</label><select class="select" id="fSort">' +
          option('desc', 'מהחדשה לישנה', filters.sort === 'desc') + option('asc', 'מהישנה לחדשה', filters.sort === 'asc') + '</select>' +
      '</div></section>' +
      '<div class="results-bar" aria-live="polite"><span id="resultCount"></span><button class="btn btn-ghost" data-act="clear" hidden>' + icon('x', 'icon-sm') + 'ניקוי סינון</button></div>' +
      '<div id="results"></div>' +
    '</div>';

    const root = el.firstElementChild;
    const $ = (s) => root.querySelector(s);
    let current = [];

    async function update() {
      const { items, total } = await D.list(filters);
      current = items;
      const filtered = filters.q || filters.valueId || filters.policyId || filters.protocolId || filters.period;
      $('#resultCount').innerHTML = filtered
        ? 'מוצגות <strong>' + items.length + '</strong> מתוך ' + total + ' החלטות'
        : '<strong>' + total + '</strong> החלטות במאגר';
      $('[data-act="clear"]').hidden = !filtered;
      ['fValue', 'fPolicy', 'fProtocol', 'fPeriod'].forEach((id) => $('#' + id).classList.toggle('is-set', !!$('#' + id).value));
      $('#results').innerHTML = items.length
        ? renderTable(items) + renderCards(items)
        : '<div class="card">' + UI.empty('search', 'לא נמצאו החלטות', 'נסו לשנות את מילות החיפוש או את הסינון.') + '</div>';
    }

    const map = { fValue: 'valueId', fPolicy: 'policyId', fProtocol: 'protocolId', fPeriod: 'period', fSort: 'sort' };
    root.addEventListener('change', (e) => {
      if (map[e.target.id]) { filters[map[e.target.id]] = e.target.value; update(); }
    });
    const onSearch = debounce((v) => { filters.q = v; update(); }, 180);
    $('#fq').addEventListener('input', (e) => onSearch(e.target.value));

    root.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]');
      if (act) {
        if (act.dataset.act === 'new') openEditor(null);
        if (act.dataset.act === 'clear') {
          filters = D.emptyFilters();
          if (location.hash.includes('?')) { location.hash = '#/decisions'; return; }
          A.core.router.refresh();
        }
        if (act.dataset.act === 'export') {
          if (!current.length) { UI.toast('אין החלטות לייצוא', 'info'); return; }
          UI.download('החלטות-ועדת-החינוך.csv', D.toCsv(current), 'text/csv;charset=utf-8');
          UI.toast('הקובץ ירד (' + current.length + ' החלטות)');
        }
        return;
      }
      const row = e.target.closest('tr[data-href]');
      if (row && !e.target.closest('a')) location.hash = row.dataset.href;
    });

    await update();
  }

  /* ============ Detail ============ */
  function commentsHtml(d) {
    const canComment = session.can('decision.comment');
    const canDelete = session.can('decision.comment.delete');
    const me = session.currentUser();
    return UI.cardHead({ icon: 'message', title: 'הערות חברי הוועדה', subtitle: (d.comments.length ? d.comments.length + ' הערות · ' : '') + 'גלויות לכל חברי הוועדה' }) +
      (d.comments.length
        ? '<ul class="comment-list">' + d.comments.map((c) =>
            '<li class="comment">' + UI.avatar(c.userName, true) +
            '<div class="comment-body"><div class="comment-head"><strong>' + esc(c.userName) + (c.userId === me.id ? ' <span class="muted">(את/ה)</span>' : '') + '</strong>' +
              '<span class="muted">' + esc(c.userTitle) + ' · ' + esc(c.when) + '</span>' +
              (canDelete ? '<button type="button" class="icon-btn icon-btn-sm" data-act="del-comment" data-id="' + esc(c.id) + '" aria-label="מחיקת ההערה של ' + esc(c.userName) + '" title="מחיקת ההערה">' + icon('x') + '</button>' : '') +
            '</div><p>' + esc(c.text) + '</p></div></li>').join('') + '</ul>'
        : '<p class="muted" style="padding:4px 0 2px">אין עדיין הערות להחלטה זו.</p>') +
      (canComment
        ? '<form class="comment-form" novalidate>' +
            '<label class="field-label" for="cText">הוספת הערה או הסתייגות</label>' +
            '<textarea class="textarea" id="cText" rows="3" maxlength="1000" placeholder="ההערה תוצג לכל חברי הוועדה"></textarea>' +
            '<div class="form-actions"><span class="help">כל הערה עומדת בפני עצמה, ואין אפשרות להגיב להערות של אחרים. היו״ר מרכזת את ההערות ומביאה אותן לדיון בישיבה.</span>' +
            '<button class="btn btn-primary" type="submit" disabled>הוספת הערה</button></div>' +
            '<span class="char-count" id="cCount">0 / 1000</span>' +
          '</form>'
        : '');
  }

  async function renderDetail(el, ctx) {
    const d = await D.get(ctx.params.id);
    if (!d) {
      el.innerHTML = '<div class="page"><a class="back-link" href="#/decisions">' + icon('chevronRight', 'icon-sm') + 'למאגר ההחלטות</a><div class="card">' +
        UI.empty('scale', 'ההחלטה לא נמצאה', 'ייתכן שהקישור שגוי.') + '</div></div>';
      return;
    }
    const canEdit = session.can('decision.edit');
    document.title = d.number + ' · ' + d.title + ' · ועדת החינוך – קיבוץ אלונים';

    el.innerHTML = '<div class="page">' +
      '<a class="back-link" href="#/decisions">' + icon('chevronRight', 'icon-sm') + 'למאגר ההחלטות</a>' +
      '<header class="page-head"><div>' +
        '<div class="decision-meta"><span class="id-tag id-tag-lg ltr num">' + esc(d.number) + '</span><span>התקבלה ב-' + esc(F.date(d.date)) + '</span></div>' +
        '<h1 class="page-title">' + esc(d.title) + '</h1>' +
      '</div><div class="page-actions">' +
        (canEdit ? '<button class="btn btn-secondary" data-act="edit">' + icon('file') + 'עריכת ההחלטה</button>' : '') +
      '</div></header>' +
      '<div class="detail-grid">' +
        '<div class="detail-main">' +
          '<article class="card"><h2 class="sub-title">נוסח ההחלטה</h2><p class="decision-text">' + esc(d.text) + '</p></article>' +
          '<article class="card" id="comments">' + commentsHtml(d) + '</article>' +
        '</div>' +
        '<aside class="detail-side">' +
          '<article class="card"><dl class="dl">' +
            '<div><dt>ערכי יסוד</dt><dd>' + valueChips(d.values) + '</dd></div>' +
            '<div><dt>סעיפי מדיניות</dt><dd>' + (d.policies.length
              ? '<ul class="plain-list">' + d.policies.map((p) => '<li>' + icon('layers') + '<span><a class="link" href="#/knowledge/values/' + esc(p.id) + '">' + esc(p.title) + '</a> <span class="muted">· ' + esc(p.valueName) + '</span>' +
                  (p.status === 'draft' ? ' ' + UI.badge('טיוטה', 'neutral') : '') + '</span></li>').join('') + '</ul>'
              : '<span class="muted">לא שויכו סעיפי מדיניות</span>') + '</dd></div>' +
            '<div><dt>פרוטוקול מקור</dt><dd>' + (d.protocol
              ? '<ul class="plain-list"><li>' + icon('file') + '<span><a class="link" href="#/protocols/' + esc(d.protocol.id) + '">' + esc(d.protocol.title) + '</a> ' + UI.badge(A.domain.PROTOCOL_STATUS[d.protocol.status].label, A.domain.PROTOCOL_STATUS[d.protocol.status].tone) + '</span></li></ul>'
              : '<span class="muted">לא קושר פרוטוקול</span>') + '</dd></div>' +
            '<div><dt>פרוטוקול קודם שבו נדון הנושא</dt><dd>' + (d.previousProtocol
              ? '<ul class="plain-list"><li>' + icon('file') + '<a class="link" href="#/protocols/' + esc(d.previousProtocol.id) + '">' + esc(d.previousProtocol.title) + '</a></li></ul>'
              : '<span class="muted">—</span>') + '</dd></div>' +
            '<div><dt>מסמכים מצורפים</dt><dd>' + (d.documents.length
              ? '<ul class="plain-list">' + d.documents.map((doc) => '<li>' + icon('folder') + '<span><a class="link" href="#/knowledge/documents">' + esc(doc.name) + '</a> <span class="muted ltr">' + esc(doc.fileType) + '</span></span></li>').join('') + '</ul>'
              : '<span class="muted">אין מסמכים מצורפים</span>') + '</dd></div>' +
          '</dl></article>' +
          '<p class="side-note">' + icon('info') + '<span>החלטה היא רשומה עצמאית במאגר, ואין לה אחראי, מועד יעד או סטטוס ביצוע. היא נשארת במאגר גם אחרי שהפרוטוקול עובר לארכיון.</span></p>' +
        '</aside>' +
      '</div></div>';

    const root = el.firstElementChild;

    function bindForm() {
      const form = root.querySelector('.comment-form');
      if (!form) return;
      const ta = form.querySelector('textarea');
      const btn = form.querySelector('[type="submit"]');
      ta.addEventListener('input', () => {
        btn.disabled = !ta.value.trim();
        root.querySelector('#cCount').textContent = ta.value.length + ' / 1000';
      });
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        btn.disabled = true;
        try {
          await D.addComment(d.id, ta.value);
          UI.toast('ההערה נוספה ומוצגת לכל חברי הוועדה');
          await refreshComments();
          const list = root.querySelectorAll('.comment');
          if (list.length) list[list.length - 1].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        } catch (err) {
          UI.toast(err.code === 'VALIDATION' ? err.errors.text : err.message, 'error');
          btn.disabled = false;
        }
      });
    }

    async function refreshComments() {
      const fresh = await D.get(d.id);
      d.comments = fresh.comments;
      root.querySelector('#comments').innerHTML = commentsHtml(d);
      bindForm();
    }

    root.addEventListener('click', async (e) => {
      const act = e.target.closest('[data-act]');
      if (!act) return;
      if (act.dataset.act === 'edit') openEditor(d);
      if (act.dataset.act === 'del-comment') {
        const c = d.comments.find((x) => x.id === act.dataset.id);
        const ok = await UI.confirm({
          title: 'מחיקת הערה',
          text: 'למחוק את ההערה של ' + (c ? c.userName : '') + '? המחיקה סופית ואי אפשר לשחזר אותה.',
          confirmLabel: 'מחיקה סופית', danger: true
        });
        if (!ok) return;
        try {
          await D.deleteComment(act.dataset.id);
          UI.toast('ההערה נמחקה');
          refreshComments();
        } catch (err) { UI.toast(err.message, 'error'); }
      }
    });
    bindForm();
  }

  /* ============ Editor (יו״ר בלבד) ============ */
  /* prefill: ערכים התחלתיים להחלטה חדשה (למשל מתוך פרוטוקול או נושא בישיבה) */
  async function openEditor(existing, prefill) {
    if (!session.can('decision.edit')) { UI.toast('אין לך הרשאה לערוך החלטות', 'error'); return; }
    const lk = await D.lookups();
    const v = existing
      ? { ...existing, policySectionIds: existing.policySectionIds || [], documentIds: existing.documentIds || [] }
      : Object.assign({ title: '', text: '', date: A.config.demoToday, valueIds: [], policySectionIds: [], protocolId: '', previousProtocolId: '', documentIds: [] }, prefill || {});
    const number = existing ? existing.number : await D.nextNumber(v.date);

    const chips = (name, list, selected, label) => '<div class="toggle-chips">' + list.map((x) =>
      '<label class="toggle-chip"><input type="checkbox" name="' + name + '" value="' + esc(x.id) + '"' + (selected.includes(x.id) ? ' checked' : '') + '>' +
      '<span>' + label(x) + '</span></label>').join('') + '</div>';
    const protoOptions = (cur) => option('', 'ללא', !cur) + lk.protocols.map((p) => option(p.id, p.title, p.id === cur)).join('');

    const body = '<form class="form" id="decisionForm" novalidate>' +
      '<div class="form-note">' + icon('info') + 'מספר ההחלטה: <span class="id-tag ltr num" id="numPreview">' + esc(number) + '</span>' +
        '<span class="muted">' + (existing ? 'המספר קבוע ואינו משתנה בעריכה' : 'יוקצה אוטומטית בשמירה, לפי שנת ההחלטה') + '</span></div>' +
      '<div class="field" data-field="title"><label class="field-label" for="dTitle">כותרת ההחלטה<span class="req" aria-hidden="true">*</span></label>' +
        '<input class="input" id="dTitle" name="title" maxlength="140" value="' + esc(v.title) + '" required></div>' +
      '<div class="field" data-field="text"><label class="field-label" for="dText">נוסח מלא ומדויק<span class="req" aria-hidden="true">*</span></label>' +
        '<textarea class="textarea" id="dText" name="text" rows="5" required>' + esc(v.text) + '</textarea></div>' +
      '<div class="form-row">' +
        '<div class="field" data-field="date"><label class="field-label" for="dDate">תאריך קבלת ההחלטה<span class="req" aria-hidden="true">*</span></label>' +
          '<input class="input" type="date" id="dDate" name="date" value="' + esc(v.date) + '" required></div>' +
        '<div class="field" data-field="protocolId"><label class="field-label" for="dProto">פרוטוקול מקור<span class="opt">(רשות)</span></label>' +
          '<select class="select" id="dProto" name="protocolId">' + protoOptions(v.protocolId) + '</select></div>' +
      '</div>' +
      '<fieldset class="field" data-field="valueIds"><legend class="field-label">ערכי יסוד<span class="req" aria-hidden="true">*</span><span class="opt">אחד או יותר</span></legend>' +
        chips('valueIds', lk.values, v.valueIds, (x) => esc(x.name)) + '</fieldset>' +
      '<fieldset class="field" data-field="policySectionIds"><legend class="field-label">סעיפי מדיניות<span class="opt">(רשות) אחד או יותר</span></legend>' +
        chips('policySectionIds', lk.policy, v.policySectionIds, (x) => esc(x.title) + ' <small>· ' + esc(x.valueName) + (x.status === 'draft' ? ' · טיוטה' : '') + '</small>') + '</fieldset>' +
      '<div class="field" data-field="previousProtocolId"><label class="field-label" for="dPrev">פרוטוקול קודם שבו נדון הנושא<span class="opt">(רשות)</span></label>' +
        '<select class="select" id="dPrev" name="previousProtocolId">' + protoOptions(v.previousProtocolId) + '</select>' +
        '<span class="help">מאפשר לחזור לדיונים קודמים וללמוד מההיסטוריה.</span></div>' +
      '<fieldset class="field" data-field="documentIds"><legend class="field-label">מסמכים מקושרים ממרכז הידע<span class="opt">(רשות)</span></legend>' +
        chips('documentIds', lk.documents, v.documentIds, (x) => esc(x.name) + ' <small class="ltr">' + esc(x.fileType) + '</small>') + '</fieldset>' +
    '</form>';

    const m = UI.modal({
      title: existing ? 'עריכת החלטה ' + existing.number : 'החלטה חדשה',
      wide: true,
      body,
      footer: '<button type="submit" form="decisionForm" class="btn btn-primary">' + icon('check') + 'שמירת ההחלטה</button><button type="button" class="btn btn-secondary" data-close>ביטול</button>'
    });
    const form = m.el.querySelector('#decisionForm');

    if (!existing) {
      form.querySelector('#dDate').addEventListener('change', async (e) => {
        if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) m.el.querySelector('#numPreview').textContent = await D.nextNumber(e.target.value);
      });
    }

    function showErrors(errors) {
      form.querySelectorAll('.field-error').forEach((x) => x.remove());
      form.querySelectorAll('.is-invalid').forEach((x) => { x.classList.remove('is-invalid'); x.removeAttribute('aria-invalid'); });
      form.querySelectorAll('.is-invalid-group').forEach((x) => x.classList.remove('is-invalid-group'));
      Object.keys(errors).forEach((k) => {
        const field = form.querySelector('[data-field="' + k + '"]');
        if (!field) return;
        const ctrl = field.querySelector('.input, .select, .textarea');
        if (ctrl) { ctrl.classList.add('is-invalid'); ctrl.setAttribute('aria-invalid', 'true'); }
        else field.classList.add('is-invalid-group');
        field.insertAdjacentHTML('beforeend', errorText(errors[k]));
      });
      const first = form.querySelector('.is-invalid, .is-invalid-group input');
      if (first) first.focus();
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const input = {
        title: fd.get('title'), text: fd.get('text'), date: fd.get('date'),
        protocolId: fd.get('protocolId'), previousProtocolId: fd.get('previousProtocolId'),
        valueIds: fd.getAll('valueIds'), policySectionIds: fd.getAll('policySectionIds'), documentIds: fd.getAll('documentIds')
      };
      const errors = D.validate(input);
      if (Object.keys(errors).length) { showErrors(errors); UI.toast('יש לתקן את השדות המסומנים', 'error'); return; }
      const saveBtn = m.el.querySelector('[type="submit"]');
      saveBtn.disabled = true;
      try {
        const saved = await D.save(input, existing ? existing.id : null);
        m.close();
        UI.toast(existing ? 'ההחלטה עודכנה' : 'החלטה ' + saved.number + ' נשמרה במאגר');
        A.core.router.go('#/decisions/' + saved.id);
      } catch (err) {
        saveBtn.disabled = false;
        if (err.code === 'VALIDATION') showErrors(err.errors);
        UI.toast(err.message, 'error');
      }
    });
  }

  A.pages.decisions = { title: 'החלטות', render: renderList, openEditor };
  A.pages.decisionDetail = { title: 'החלטה', render: renderDetail };
})(window.Alonim);
