/* ==========================================================
   Overlays – חלון (modal), אישור פעולה, הורדת קובץ
   ========================================================== */
(function (A) {
  'use strict';
  const { esc } = A.core.util;
  const { icon } = A.ui;
  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  let seq = 0;

  function modal({ title, body, footer, wide }) {
    const prevFocus = document.activeElement;
    const id = 'modal-title-' + (++seq);
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.innerHTML =
      '<div class="modal' + (wide ? ' modal-wide' : '') + '" role="dialog" aria-modal="true" aria-labelledby="' + id + '">' +
        '<div class="modal-head"><h2 id="' + id + '" class="modal-title">' + esc(title) + '</h2>' +
          '<button type="button" class="icon-btn" data-close aria-label="סגירה">' + icon('x') + '</button></div>' +
        '<div class="modal-body">' + body + '</div>' +
        (footer ? '<div class="modal-foot">' + footer + '</div>' : '') +
      '</div>';
    document.body.appendChild(wrap);
    document.body.classList.add('modal-open');
    const el = wrap.querySelector('.modal');

    const api = { el, onClose: null, close };
    function close() {
      if (!wrap.isConnected) return;
      wrap.remove();
      if (!document.querySelector('.modal-backdrop')) document.body.classList.remove('modal-open');
      document.removeEventListener('keydown', onKey, true);
      if (prevFocus && prevFocus.focus) prevFocus.focus();
      if (api.onClose) api.onClose();
    }
    function onKey(e) {
      if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
      if (e.key !== 'Tab') return;
      const f = [...el.querySelectorAll(FOCUSABLE)].filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    document.addEventListener('keydown', onKey, true);
    wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) close(); });
    wrap.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(); });
    setTimeout(() => {
      const target = el.querySelector('[autofocus]') || el.querySelector('.modal-body ' + FOCUSABLE) || el.querySelector(FOCUSABLE);
      if (target) target.focus();
    }, 30);
    return api;
  }

  function confirm({ title, text, confirmLabel, danger }) {
    return new Promise((resolve) => {
      let answered = false;
      const m = modal({
        title,
        body: '<p class="confirm-text">' + esc(text) + '</p>',
        footer: '<button type="button" class="btn ' + (danger ? 'btn-danger' : 'btn-primary') + '" data-ok>' + esc(confirmLabel || 'אישור') + '</button>' +
          '<button type="button" class="btn btn-secondary" data-close autofocus>ביטול</button>'
      });
      m.onClose = () => { if (!answered) resolve(false); };
      m.el.querySelector('[data-ok]').addEventListener('click', () => { answered = true; m.close(); resolve(true); });
    });
  }

  function download(filename, content, mime) {
    const blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /* ---------- Autosave ----------
     כל שינוי נכתב מיד כגיבוי מקומי (localStorage) ונשמר אחרי הפסקה קצרה בהקלדה.
     אם הדף רוענן או נסגר לפני השמירה – הגיבוי משוחזר בכניסה הבאה. */
  const DRAFT_PREFIX = 'alonim.unsaved.';
  const pendingRuns = new Set();
  const flushAll = () => pendingRuns.forEach((run) => run());
  window.addEventListener('hashchange', flushAll);
  window.addEventListener('pagehide', flushAll);

  function autosaver({ key, save, statusEl, delay }) {
    let timer = null, latest, dirty = false;
    const storeKey = DRAFT_PREFIX + key;
    const set = (text, state) => { if (statusEl) { statusEl.textContent = text; statusEl.dataset.state = state; } };
    async function run() {
      clearTimeout(timer); timer = null;
      if (!dirty) return;
      dirty = false; pendingRuns.delete(run);
      set('שומר…', 'saving');
      try {
        await save(latest);
        try { localStorage.removeItem(storeKey); } catch (e) { /* ignore */ }
        const t = new Date();
        set('נשמר · ' + String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0'), 'saved');
      } catch (err) {
        dirty = true; pendingRuns.add(run);
        set('השמירה נכשלה. השינויים שמורים זמנית בדפדפן', 'error');
        toastErr(err);
      }
    }
    return {
      schedule(value) {
        latest = value; dirty = true; pendingRuns.add(run);
        A.core.util.storage.set(storeKey, value);
        set('יש שינויים שטרם נשמרו…', 'dirty');
        clearTimeout(timer); timer = setTimeout(run, delay || 700);
      },
      flush: run
    };
  }
  const toastErr = (err) => A.ui.toast(err.message || 'השמירה נכשלה', 'error');
  /* מחזיר גיבוי שלא נשמר (אם יש) */
  const recoverDraft = (key) => A.core.util.storage.get(DRAFT_PREFIX + key, undefined);

  /* ---------- Form helpers ---------- */
  const opt = (value, label, selected) => '<option value="' + esc(value) + '"' + (selected ? ' selected' : '') + '>' + esc(label) + '</option>';
  /* select עם תווית נגישה; allLabel = אפשרות "הכול" (או null) */
  function selectField(id, label, allLabel, options, current, visibleLabel) {
    return (visibleLabel ? '<label class="field-label" for="' + id + '">' + esc(label) + '</label>' : '<label class="sr-only" for="' + id + '">' + esc(label) + '</label>') +
      '<select class="select' + (current && allLabel ? ' is-set' : '') + '" id="' + id + '" name="' + id + '">' +
      (allLabel != null ? opt('', allLabel, !current) : '') +
      options.map((o) => opt(o.value, o.label, o.value === current)).join('') + '</select>';
  }
  /* הצגת שגיאות אימות ליד השדות: [data-field="name"] */
  function formErrors(form, errors) {
    form.querySelectorAll('.field-error').forEach((x) => x.remove());
    form.querySelectorAll('.is-invalid').forEach((x) => { x.classList.remove('is-invalid'); x.removeAttribute('aria-invalid'); });
    form.querySelectorAll('.is-invalid-group').forEach((x) => x.classList.remove('is-invalid-group'));
    Object.keys(errors || {}).forEach((k) => {
      const field = form.querySelector('[data-field="' + k + '"]');
      if (!field) return;
      const ctrl = field.querySelector('.input, .select, .textarea');
      if (ctrl) { ctrl.classList.add('is-invalid'); ctrl.setAttribute('aria-invalid', 'true'); }
      else field.classList.add('is-invalid-group');
      field.insertAdjacentHTML('beforeend', '<span class="field-error">' + icon('alert') + esc(errors[k]) + '</span>');
    });
    const first = form.querySelector('.is-invalid, .is-invalid-group input');
    if (first) first.focus();
  }

  Object.assign(A.ui, { modal, confirm, download, autosaver, recoverDraft, option: opt, selectField, formErrors });
})(window.Alonim);
