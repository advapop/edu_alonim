/* ==========================================================
   מרכז ידע – ערכים ומדיניות (סעיף 8 באפיון)
   ========================================================== */
(function (A) {
  'use strict';
  const { esc } = A.core.util;
  const F = A.core.format;
  const UI = A.ui;
  const { icon } = UI;
  const P = A.services.policy;
  const session = A.services.session;

  /* תבליטים ("- ") וכותרות משנה (שורה קצרה שמסתיימת בנקודתיים), כמו בפרוטוקול */
  const para = (t) => A.ui.richText(t);
  const diffHtml = (a, b) => '<div class="diff">' + P.diffWords(a, b).map((t) =>
    t.type === 'same' ? esc(t.text) : t.type === 'add' ? '<ins>' + esc(t.text) + '</ins>' : '<del>' + esc(t.text) + '</del>').join('') + '</div>';
  const diffLegend = '<div class="diff-legend"><span><ins>טקסט שנוסף</ins></span><span><del>טקסט שהוסר</del></span></div>';
  const PROCESS = '<ol class="process-steps"><li>טיוטה</li><li>דיון ואישור בישיבת הוועדה</li><li>פרסום כמדיניות רשמית</li></ol>';

  /* ============ Overview ============ */
  async function renderValues(el) {
    const canEdit = session.can('policy.edit');
    const values = await P.overview();
    const totalSections = values.reduce((s, v) => s + v.sections.length, 0);
    /* כל סעיפי המדיניות ברשימה אחת, לפי סדר הערכים. valueIds = הערכים המובילים (לסימון בלחיצה על ערך) */
    const byName = (n) => (values.find((v) => v.name === n) || {}).id;
    const sections = values.flatMap((v) => v.sections.map((s) => {
      const lead = splitLeading(s.body).leading.map(byName).filter(Boolean);
      return { ...s, valueName: v.name, valueIds: [...new Set([v.id].concat(lead))], isChapter: lead.length > 0 };
    }));
    /* פרקי מסמך המדיניות הם הסעיפים שמציינים "הערכים המובילים"; שאר הסעיפים – מתווים ומדיניות נוספת */
    const chapters = sections.filter((s) => s.isChapter);
    const others = sections.filter((s) => !s.isChapter);

    el.innerHTML = '<div class="page">' +
      '<header class="page-head"><div><p class="eyebrow">מרכז ידע</p><h1 class="page-title">ערכים ומדיניות</h1>' +
        '<p class="page-sub">ערכי היסוד של מערכת החינוך, ומסמך "מדיניות מערכת החינוך" המאורגן לפיהם. כל החלטה משויכת לערך אחד או יותר.</p></div>' +
        (canEdit ? '<div class="page-actions"><button class="btn btn-primary" data-act="new">' + icon('plus') + 'סעיף מדיניות חדש</button></div>' : '') +
      '</header>' +

      '<section class="page-section" aria-label="ערכי היסוד"><h2 class="section-title">ערכי היסוד</h2><div class="acc-grid acc-grid-values">' +
        values.map((v) => {
          const led = sections.filter((s) => s.valueIds.includes(v.id));
          return accCard('val-' + v.id, '<span class="acc-title">' + esc(v.name) + '</span>',
            (v.description ? '<p class="acc-desc">' + esc(v.description) + '</p>' : '') +
            (led.length
              ? '<div class="acc-sub">מדיניות שהערך מוביל בה</div><ul class="acc-links">' + led.map((s) =>
                  '<li><button type="button" class="link" data-open-policy="pol-' + esc(s.id) + '">' + esc(s.title) + '</button></li>').join('') + '</ul>'
              : '') +
            '<a class="link acc-more" href="#/decisions?value=' + esc(v.id) + '">' + esc(F.plural(v.decisionsCount, 'החלטה אחת', 'החלטות')) + ' בערך זה' + icon('chevronLeft', 'icon-sm') + '</a>');
        }).join('') +
      '</div></section>' +

      '<section class="page-section" aria-label="מדיניות מערכת החינוך">' +
        '<div class="section-head-row"><h2 class="section-title">מדיניות מערכת החינוך</h2><span class="muted">' + esc(F.plural(chapters.length, 'פרק אחד', 'פרקים')) + '</span></div>' +
        '<div class="policy-process"><span class="muted">תהליך שינוי מדיניות:</span>' + PROCESS + '</div>' +
        (chapters.length
          ? '<div class="acc-grid acc-grid-policy">' + chapters.map(policyCard).join('') + '</div>'
          : '<div class="card">' + UI.empty('layers', 'עדיין אין פרקי מדיניות', canEdit ? 'אפשר להוסיף בכפתור "סעיף מדיניות חדש".' : '') + '</div>') +
      '</section>' +
      (others.length
        ? '<section class="page-section" aria-label="מתווים ומדיניות נוספת">' +
            '<div class="section-head-row"><h2 class="section-title">מתווים ומדיניות נוספת</h2><span class="muted">' + esc(F.plural(others.length, 'מסמך אחד', 'מסמכים')) + '</span></div>' +
            '<div class="acc-grid acc-grid-policy">' + others.map(policyCard).join('') + '</div></section>'
        : '') +
    '</div>';

    const root = el.firstElementChild;
    const setOpen = (card, open) => {
      card.classList.toggle('is-open', open);
      card.querySelector('.acc-body').hidden = !open;
      card.querySelector('.acc-head').setAttribute('aria-expanded', String(open));
    };
    root.addEventListener('click', (e) => {
      /* הרחבה וצמצום של מלבן (ערך או מדיניות) */
      const head = e.target.closest('.acc-head');
      if (head) { const card = head.closest('.acc-card'); setOpen(card, !card.classList.contains('is-open')); return; }
      /* מתוך ערך: פתיחת מלבן המדיניות המתאים */
      const op = e.target.closest('[data-open-policy]');
      if (op) {
        const card = root.querySelector('#' + op.dataset.openPolicy);
        if (card) { setOpen(card, true); card.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
        return;
      }
      const act = e.target.closest('[data-act="new"]');
      if (act) openSectionEditor(null, values, act.dataset.value);
    });
  }

  /* "הערכים המובילים: …" בסוף הנוסח מוצגים כתגיות ולא כטקסט */
  function splitLeading(body) {
    const lines = String(body || '').split('\n');
    const i = lines.findIndex((l) => /^הערכים המובילים\s*:/.test(l.trim()));
    if (i < 0) return { text: body || '', leading: [] };
    const leading = lines[i].split(':').slice(1).join(':').split(',').map((s) => s.trim()).filter(Boolean);
    lines.splice(i, 1);
    return { text: lines.join('\n'), leading };
  }

  /* מלבן מתקפל: כותרת בלבד, ולחיצה פותחת את התוכן */
  function accCard(id, headHtml, bodyHtml) {
    return '<article class="card acc-card" id="' + esc(id) + '">' +
      '<button type="button" class="acc-head" aria-expanded="false" aria-controls="' + esc(id) + '-body">' + headHtml + icon('chevronDown', 'icon-sm acc-chev') + '</button>' +
      '<div class="acc-body" id="' + esc(id) + '-body" hidden>' + bodyHtml + '</div></article>';
  }

  function policyCard(s) {
    const { text, leading } = splitLeading(s.body);
    const names = leading.length ? leading : [s.valueName].filter(Boolean);
    return accCard('pol-' + s.id, '<span class="acc-title">' + esc(s.title) + '</span>',
      '<div class="acc-meta">' + UI.badge(s.state.label, s.state.tone) + names.map((n) => '<span class="chip">' + esc(n) + '</span>').join('') + '</div>' +
      '<div class="policy-text">' + para(text) + '</div>' +
      '<a class="btn btn-ghost btn-sm acc-more" href="#/knowledge/values/' + esc(s.id) + '">' +
        (s.decisionsCount ? F.plural(s.decisionsCount, 'החלטה משויכת אחת', 'החלטות משויכות') + ', ' : '') + 'גרסאות ועריכה' + icon('chevronLeft', 'icon-sm') + '</a>');
  }

  /* ============ Section page ============ */
  async function renderSection(el, ctx) {
    const s = await P.getSection(ctx.params.id);
    const back = '<a class="back-link" href="#/knowledge/values">' + icon('chevronRight', 'icon-sm') + 'לערכים ומדיניות</a>';
    if (!s) { el.innerHTML = '<div class="page">' + back + '<div class="card">' + UI.empty('layers', 'הסעיף לא נמצא') + '</div></div>'; return; }
    const canEdit = session.can('policy.edit');
    const isNew = s.status === 'draft';
    const hasChange = !!s.draft;
    document.title = s.title + ' · מדיניות · ועדת החינוך – קיבוץ אלונים';

    const actions = !canEdit ? '' : isNew
      ? '<button class="btn btn-primary" data-act="publish">' + icon('checkCircle') + 'פרסום לאחר אישור הוועדה</button>' +
        '<button class="btn btn-secondary" data-act="edit">' + icon('edit') + 'עריכת הטיוטה</button>' +
        '<button class="btn btn-ghost" data-act="discard">' + icon('trash', 'icon-sm') + 'מחיקת הטיוטה</button>'
      : hasChange
        ? '<button class="btn btn-primary" data-act="publish">' + icon('checkCircle') + 'פרסום לאחר אישור הוועדה</button>' +
          '<button class="btn btn-secondary" data-act="edit">' + icon('edit') + 'עריכת טיוטת השינוי</button>' +
          '<button class="btn btn-ghost" data-act="discard">' + icon('x', 'icon-sm') + 'ביטול טיוטת השינוי</button>'
        : '<button class="btn btn-primary" data-act="edit">' + icon('edit') + 'הצעת שינוי</button>';

    const historyAsc = s.history.slice().sort((a, b) => a.version - b.version);
    const versionOpts = historyAsc.map((h) => ({ value: String(h.version), label: 'גרסה ' + h.version + ' · ' + F.dateShort(h.publishedAt) }));

    el.innerHTML = '<div class="page">' + back +
      '<header class="page-head"><div>' +
        '<div class="decision-meta"><span class="chip">' + esc(s.value ? s.value.name : '') + '</span>' + UI.badge(s.state.label, s.state.tone) + '</div>' +
        '<h1 class="page-title">' + esc(s.title) + '</h1>' +
        (!isNew ? '<p class="page-sub">גרסה ' + s.version + ' · פורסמה ' + esc(F.date(s.updatedAt)) + '</p>' : '') +
      '</div><div class="page-actions">' + actions + '</div></header>' +
      '<div class="detail-grid"><div class="detail-main">' +
        (isNew
          ? '<div class="banner banner-comments">' + icon('info') + '<p>סעיף זה הוא טיוטה, והוא אינו מדיניות רשמית עד שהוועדה תאשר אותו והיו״ר תפרסם אותו.</p></div>' +
            '<article class="card"><h2 class="sub-title">נוסח הטיוטה</h2><div class="policy-text">' + para(s.body) + '</div></article>'
          : '<article class="card"><h2 class="sub-title">הנוסח בתוקף</h2><div class="policy-text">' + para(s.body) + '</div></article>') +
        (hasChange
          ? '<article class="card card-attention">' +
              UI.cardHead({ icon: 'edit', title: 'טיוטת שינוי', subtitle: 'אינה מדיניות רשמית עד לאישור הוועדה · נוצרה ' + F.dateShort(s.draft.createdAt) }) +
              '<p class="change-note"><strong>מה משתנה:</strong> ' + esc(s.draft.changeNote) + '</p>' +
              (s.draft.title !== s.title ? '<h3 class="sub-title">כותרת</h3>' + diffHtml(s.title, s.draft.title) : '') +
              '<h3 class="sub-title">השוואה לנוסח בתוקף</h3>' + diffHtml(s.body, s.draft.body) + diffLegend +
            '</article>'
          : '') +
        (s.history.length
          ? '<article class="card">' + UI.cardHead({ icon: 'archive', title: 'גרסאות', subtitle: F.plural(s.history.length, 'גרסה אחת שפורסמה', 'גרסאות שפורסמו') }) +
              '<ol class="version-list">' + s.history.map((h) =>
                '<li><span class="version-tag num">v' + h.version + '</span><div class="list-main"><span class="list-title" style="white-space:normal">' + esc(h.changeNote) + '</span>' +
                '<span class="list-meta"><span>פורסמה ' + esc(F.dateShort(h.publishedAt)) + '</span>' +
                (h.protocol ? '<span class="sep"></span><span>אושרה ב<a class="link" href="#/protocols/' + esc(h.protocol.id) + '">' + esc(h.protocol.title.replace('פרוטוקול ישיבה – ', 'ישיבת ')) + '</a></span>' : '') +
                '</span></div>' + (h.version === s.version ? UI.badge('בתוקף', 'success') : '') + '</li>').join('') + '</ol>' +
              (historyAsc.length > 1
                ? '<div class="compare"><h3 class="sub-title">השוואה בין גרסאות</h3><div class="compare-controls">' +
                    '<div>' + UI.selectField('vFrom', 'מגרסה', null, versionOpts, String(historyAsc[historyAsc.length - 2].version), true) + '</div>' +
                    '<div>' + UI.selectField('vTo', 'לגרסה', null, versionOpts, String(historyAsc[historyAsc.length - 1].version), true) + '</div></div>' +
                    '<div id="compareOut"></div>' + diffLegend + '</div>'
                : '') +
            '</article>'
          : '') +
      '</div><aside class="detail-side">' +
        '<article class="card">' + UI.cardHead({ icon: 'scale', title: 'החלטות משויכות', subtitle: s.decisions.length ? s.decisions.length + ' החלטות' : '' }) +
          (s.decisions.length
            ? '<ul class="plain-list">' + s.decisions.slice(0, 6).map((d) => '<li><span class="id-tag ltr num">' + esc(d.number) + '</span><a class="link" href="#/decisions/' + esc(d.id) + '">' + esc(d.title) + '</a></li>').join('') + '</ul>' +
              '<a class="btn btn-ghost" style="margin-top:12px" href="#/decisions?policy=' + esc(s.id) + '">לכל ההחלטות בסעיף' + icon('chevronLeft', 'icon-sm') + '</a>'
            : '<p class="muted">עדיין לא שויכו החלטות לסעיף זה.</p>') +
        '</article>' +
        '<article class="card">' + UI.cardHead({ icon: 'info', title: 'תהליך שינוי מדיניות' }) + PROCESS +
          '<p class="card-foot">כל הצעה או שינוי נשארים טיוטה עד לאישור הוועדה בישיבה. גרסאות קודמות נשמרות לצפייה ולהשוואה.</p></article>' +
      '</aside></div></div>';

    const root = el.firstElementChild;
    const out = root.querySelector('#compareOut');
    const runCompare = () => {
      const a = historyAsc.find((h) => String(h.version) === root.querySelector('#vFrom').value);
      const b = historyAsc.find((h) => String(h.version) === root.querySelector('#vTo').value);
      out.innerHTML = (a.title !== b.title ? diffHtml(a.title, b.title) : '') + diffHtml(a.body, b.body);
    };
    if (out) { runCompare(); root.addEventListener('change', (e) => { if (e.target.id === 'vFrom' || e.target.id === 'vTo') runCompare(); }); }

    root.addEventListener('click', async (e) => {
      const act = e.target.closest('[data-act]');
      if (!act) return;
      if (act.dataset.act === 'edit') openDraftEditor(s);
      if (act.dataset.act === 'publish') openPublishDialog(s);
      if (act.dataset.act === 'discard') {
        const ok = await UI.confirm({
          title: isNew ? 'מחיקת הטיוטה' : 'ביטול טיוטת השינוי',
          text: isNew ? 'הסעיף טרם פורסם, ולכן הוא יימחק לגמרי. לא ניתן לשחזר אותו.' : 'טיוטת השינוי תימחק. הנוסח בתוקף לא ישתנה.',
          confirmLabel: isNew ? 'מחיקה' : 'ביטול הטיוטה', danger: true
        });
        if (!ok) return;
        try {
          const r = await P.discardDraft(s.id);
          UI.toast(r === 'removed' ? 'הטיוטה נמחקה' : 'טיוטת השינוי בוטלה');
          if (r === 'removed') location.hash = '#/knowledge/values'; else A.core.router.refresh();
        } catch (err) { UI.toast(err.message, 'error'); }
      }
    });
  }

  /* ============ Dialogs (יו״ר) ============ */
  function openSectionEditor(_, values, valueId) {
    const md = UI.modal({
      title: 'סעיף מדיניות חדש', wide: true,
      body: '<form class="form" id="secForm" novalidate>' +
        '<div class="form-note">' + icon('info') + 'הסעיף יישמר כטיוטה. הוא יהפוך למדיניות רשמית רק לאחר אישור הוועדה ופרסום.</div>' +
        '<div class="field" data-field="valueId">' + UI.selectField('sValue', 'ערך יסוד', 'בחירת ערך…', values.map((v) => ({ value: v.id, label: v.name })), valueId || '', true) + '</div>' +
        '<div class="field" data-field="title"><label class="field-label" for="sTitle">כותרת הסעיף<span class="req" aria-hidden="true">*</span></label><input class="input" id="sTitle" maxlength="120"></div>' +
        '<div class="field" data-field="body"><label class="field-label" for="sBody">נוסח הסעיף<span class="req" aria-hidden="true">*</span></label><textarea class="textarea" id="sBody" rows="7"></textarea>' +
        '<span class="help">כל שורה תוצג כפסקה נפרדת.</span></div>' +
      '</form>',
      footer: '<button type="submit" form="secForm" class="btn btn-primary">' + icon('check') + 'שמירה כטיוטה</button><button type="button" class="btn btn-secondary" data-close>ביטול</button>'
    });
    const form = md.el.querySelector('form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = { valueId: form.querySelector('#sValue').value, title: form.querySelector('#sTitle').value, body: form.querySelector('#sBody').value };
      try {
        const s = await P.createSection(input);
        md.close(); UI.toast('הטיוטה נשמרה');
        location.hash = '#/knowledge/values/' + s.id;
      } catch (err) { if (err.code === 'VALIDATION') UI.formErrors(form, err.errors); UI.toast(err.message, 'error'); }
    });
  }

  function openDraftEditor(s) {
    const isNew = s.status === 'draft';
    const src = isNew ? s : (s.draft || { title: s.title, body: s.body, changeNote: '' });
    const md = UI.modal({
      title: isNew ? 'עריכת הטיוטה' : (s.draft ? 'עריכת טיוטת השינוי' : 'הצעת שינוי למדיניות'), wide: true,
      body: '<form class="form" id="draftForm" novalidate>' +
        (isNew ? '' : '<div class="form-note">' + icon('info') + 'השינוי יישמר כטיוטה. הנוסח בתוקף לא ישתנה עד שהוועדה תאשר ותפרסמי את הגרסה החדשה.</div>') +
        '<div class="field" data-field="title"><label class="field-label" for="dTitle">כותרת הסעיף<span class="req" aria-hidden="true">*</span></label><input class="input" id="dTitle" maxlength="120" value="' + esc(src.title) + '"></div>' +
        '<div class="field" data-field="body"><label class="field-label" for="dBody">נוסח' + (isNew ? '' : ' מוצע') + '<span class="req" aria-hidden="true">*</span></label><textarea class="textarea" id="dBody" rows="8">' + esc(src.body) + '</textarea></div>' +
        (isNew ? '' : '<div class="field" data-field="changeNote"><label class="field-label" for="dNote">תיאור השינוי<span class="req" aria-hidden="true">*</span></label>' +
          '<input class="input" id="dNote" maxlength="200" value="' + esc(src.changeNote || '') + '" placeholder="לדוגמה: עדכון מספר המפגשים בשנה"><span class="help">יוצג בהיסטוריית הגרסאות.</span></div>') +
      '</form>',
      footer: '<button type="submit" form="draftForm" class="btn btn-primary">' + icon('check') + 'שמירת הטיוטה</button><button type="button" class="btn btn-secondary" data-close>ביטול</button>'
    });
    const form = md.el.querySelector('form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = { title: form.querySelector('#dTitle').value, body: form.querySelector('#dBody').value, changeNote: isNew ? '' : form.querySelector('#dNote').value };
      try { await P.saveDraft(s.id, input); md.close(); UI.toast('הטיוטה נשמרה'); A.core.router.refresh(); }
      catch (err) { if (err.code === 'VALIDATION') UI.formErrors(form, err.errors); UI.toast(err.message, 'error'); }
    });
  }

  function openPublishDialog(s) {
    const opts = s.protocols.map((p) => ({ value: p.id, label: p.title }));
    const md = UI.modal({
      title: 'פרסום כמדיניות רשמית',
      body: '<form class="form" id="pubForm" novalidate>' +
        '<p class="confirm-text">יש לפרסם רק נוסח שהוועדה אישרה בישיבה. הנוסח הנוכחי יישמר בהיסטוריית הגרסאות.</p>' +
        '<div class="field" data-field="protocolId">' + UI.selectField('pProto', 'הישיבה שבה אושר הנוסח', 'בחירת פרוטוקול…', opts, '', true) +
        '<span class="help">הקישור לפרוטוקול יוצג ליד הגרסה, לשקיפות.</span></div>' +
      '</form>',
      footer: '<button type="submit" form="pubForm" class="btn btn-primary">' + icon('checkCircle') + 'פרסום</button><button type="button" class="btn btn-secondary" data-close>ביטול</button>'
    });
    const form = md.el.querySelector('form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await P.publish(s.id, form.querySelector('#pProto').value); md.close(); UI.toast('המדיניות פורסמה כגרסה חדשה'); A.core.router.refresh(); }
      catch (err) { if (err.code === 'VALIDATION') UI.formErrors(form, err.errors); UI.toast(err.message, 'error'); }
    });
  }

  A.pages.values = { title: 'ערכים ומדיניות', render: renderValues };
  A.pages.policySection = { title: 'סעיף מדיניות', render: renderSection };
})(window.Alonim);
