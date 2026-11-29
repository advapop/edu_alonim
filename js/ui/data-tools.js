/* ==========================================================
   כלי נתונים: התחלה עם נתונים אמיתיים, גיבוי לקובץ, שחזור מקובץ
   הנתונים נשמרים בדפדפן בלבד. הגיבוי הוא קובץ JSON שהיו״ר שומרת ב-Google Drive,
   ובעתיד ייובא לשרת.
   ========================================================== */
(function (A) {
  'use strict';
  const { esc } = A.core.util;
  const F = A.core.format;
  const UI = A.ui;
  const { icon } = UI;
  const D = () => A.repos.data;

  const stamp = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const fmtDateTime = (iso) => { const d = new Date(iso); return F.dateShort(iso.slice(0, 10)) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };

  const tools = {
    available: () => !!(A.repos && A.repos.data),
    isReal: () => tools.available() && D().mode() === 'real',

    status() {
      const last = D().lastBackupAt();
      const updated = D().updatedAt();
      return {
        mode: D().mode(), lastBackupAt: last, updatedAt: updated,
        lastBackupText: last ? fmtDateTime(last) : 'עדיין לא בוצע גיבוי',
        needsBackup: D().mode() === 'real' && !!updated && (!last || updated > last)
      };
    },

    /* בשרת: הנתונים המלאים מהשרת (ליו״ר ולמנהלי מערכת) */
    async serverData() {
      const data = await A.repos.server.exportAll();
      return data;
    },

    async backup() {
      if (A.config.mode === 'server') {
        try {
          const data = await tools.serverData();
          UI.download('גיבוי-ועדת-חינוך-' + stamp() + '.json', JSON.stringify(data, null, 1), 'application/json');
          UI.toast('הגיבוי ירד. שמרי את הקובץ בתיקייה של הוועדה ב-Google Drive');
        } catch (err) { UI.toast(err.message, 'error'); }
        return;
      }
      const data = D().exportData();
      const name = 'גיבוי-ועדת-חינוך-' + stamp() + (data.__mode === 'real' ? '' : '-הדגמה') + '.json';
      UI.download(name, JSON.stringify(data, null, 1), 'application/json');
      UI.toast('הגיבוי ירד. שמרי את הקובץ בתיקייה של הוועדה ב-Google Drive');
      document.dispatchEvent(new CustomEvent('alonim:backup'));
    },

    restore() {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.addEventListener('change', async () => {
        const file = input.files[0];
        if (!file) return;
        let obj, info;
        try {
          obj = JSON.parse(await file.text());
          if (obj && obj.__kind === 'materials') { tools.confirmMaterials(obj); return; }
          info = D().inspect(obj);
        } catch (err) {
          UI.toast(err instanceof SyntaxError ? 'הקובץ אינו קובץ גיבוי תקין' : err.message, 'error');
          return;
        }
        const ok = await UI.confirm({
          title: 'שחזור מגיבוי',
          text: 'הגיבוי נוצר ב-' + (info.exportedAt ? fmtDateTime(info.exportedAt) : 'תאריך לא ידוע') + ' (' + (info.mode === 'real' ? 'נתונים אמיתיים' : 'נתוני הדגמה') + ': ' +
            info.decisions + ' החלטות, ' + info.meetings + ' ישיבות, ' + info.users + ' משתמשים). כל הנתונים שנמצאים כרגע בדפדפן הזה יוחלפו בתוכן הגיבוי.',
          confirmLabel: 'שחזור', danger: true
        });
        if (!ok) return;
        try {
          D().importData(obj);
          location.hash = '#/home';
          location.reload();
        } catch (err) { UI.toast(err.message, 'error'); }
      });
      input.click();
    },

    /* הוספת חומרים מקובץ – מוסיף לנתונים הקיימים בלי למחוק דבר */
    addMaterials() {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.addEventListener('change', async () => {
        const file = input.files[0];
        if (!file) return;
        try { tools.confirmMaterials(JSON.parse(await file.text())); }
        catch (err) { UI.toast(err instanceof SyntaxError ? 'הקובץ אינו קובץ חומרים תקין' : err.message, 'error'); }
      });
      input.click();
    },

    confirmMaterials(obj) {
      let info;
      try { info = D().inspectMaterials(obj); } catch (err) { UI.toast(err.message, 'error'); return; }
      if (!tools.isReal()) {
        UI.confirm({ title: 'קודם מעבר לנתונים אמיתיים', text: 'אפשר להוסיף חומרים רק אחרי "התחלה עם נתונים אמיתיים", כדי שלא יתערבבו בנתוני ההדגמה. מיד אחרי ההתחלה הקובץ שבחרת ייפתח שוב להוספה.', confirmLabel: 'להתחלה עם נתונים אמיתיים' })
          .then((ok) => {
            if (!ok) return;
            /* שומרים את הקובץ שנבחר, כדי להציג אותו להוספה מיד אחרי המעבר */
            try { sessionStorage.setItem('alonim.pendingMaterials', JSON.stringify(obj)); } catch (e) { /* ignore */ }
            tools.startReal();
          });
        return;
      }
      const LABELS = { decisions: 'החלטות', decisionComments: 'הערות להחלטות', policySections: 'סעיפי מדיניות', values: 'ערכי יסוד', meetings: 'ישיבות',
        protocols: 'פרוטוקולים', documents: 'מסמכים', documentTopics: 'נושאי מסמכים', procedures: 'נהלים', users: 'משתמשים', workTasks: 'משימות' };
      const rows = Object.keys(info.counts).map((k) => {
        const c = info.counts[k];
        return '<li>' + icon('check') + '<span><strong class="num">' + (c.total - c.existing) + '</strong> ' + esc(LABELS[k] || k) +
          (c.existing ? ' <span class="muted">(' + c.existing + ' כבר קיימים ולא יתווספו שוב)</span>' : '') + '</span></li>';
      }).join('');
      const md = UI.modal({
        title: 'הוספת חומרים למערכת', wide: true,
        body: (info.title ? '<p class="confirm-text"><strong>' + esc(info.title) + '</strong></p>' : '') +
          '<ul class="feature-list">' + rows + '</ul>' +
          '<div class="form-note">' + icon('info') + '<span>החומרים <strong>יתווספו</strong> למה שכבר יש במערכת. שום דבר קיים לא יימחק. ההחלטות החדשות יקבלו את המספרים הרצים הבאים, לפי סדר התאריכים שלהן.</span></div>' +
          '<p class="help" style="margin-top:8px">מומלץ לגבות לפני ההוספה, כדי שאפשר יהיה לחזור אחורה.</p>',
        footer: '<button type="button" class="btn btn-primary" data-merge>' + icon('plus') + 'הוספה למערכת</button>' +
          '<button type="button" class="btn btn-secondary" data-backup-first>' + icon('download') + 'קודם גיבוי</button>' +
          '<button type="button" class="btn btn-ghost" data-close>ביטול</button>'
      });
      md.el.querySelector('[data-backup-first]').addEventListener('click', () => tools.backup());
      md.el.querySelector('[data-merge]').addEventListener('click', () => {
        try {
          const r = D().mergeMaterials(obj);
          const added = Object.values(r.result).reduce((s, x) => s + x.added, 0);
          try { sessionStorage.setItem('alonim.mergeToast', 'נוספו ' + added + ' פריטים למערכת' + (r.renumbered.length ? ' · ' + r.renumbered.length + ' החלטות קיבלו מספר חדש' : '')); } catch (e) { /* ignore */ }
          location.hash = '#/home';
          location.reload();
        } catch (err) { UI.toast(err.message, 'error'); }
      });
    },

    /* קובץ HTML אחד עם כל המידע, לצפייה בלבד – לשליחה לנציגים */
    viewerCopy() {
      if (!A.viewerTemplate) { UI.toast('האפשרות עדיין לא מוכנה בגרסה הזו של המערכת', 'error'); return; }
      const md = UI.modal({
        title: 'קובץ לצפייה לנציגים', wide: true,
        body: '<p class="confirm-text">יורד קובץ אחד שאפשר לשלוח. הנציג פותח אותו בלחיצה כפולה ורואה את כל המידע במערכת, בלי התקנה.</p>' +
          '<ul class="feature-list">' +
            '<li>' + icon('check') + '<span><strong>צפייה בלבד.</strong> אין בו כפתורי עריכה, ושום דבר שנעשה בו לא משפיע על המערכת שלך.</span></li>' +
            '<li>' + icon('check') + '<span><strong>תמונת מצב של היום.</strong> אחרי עדכונים, מפיקים קובץ חדש ושולחים שוב.</span></li>' +
            '<li>' + icon('check') + '<span><strong>יש בו את כל המידע</strong>, כולל נושאים שסומנו "לא לפרסום". עדיף לשתף דרך התיקייה של הוועדה ב-Google Drive, ולא להעביר הלאה.</span></li>' +
          '</ul>',
        footer: '<button type="button" class="btn btn-primary" data-go>' + icon('download') + 'הורדת הקובץ</button><button type="button" class="btn btn-secondary" data-close>ביטול</button>'
      });
      md.el.querySelector('[data-go]').addEventListener('click', async () => {
        let snap;
        if (A.config.mode === 'server') {
          try { snap = await tools.serverData(); } catch (err) { UI.toast(err.message, 'error'); return; }
          delete snap.__app; delete snap.__exportedAt;
          snap.__snapshotAt = new Date().toISOString();
        } else snap = D().snapshotData();
        /* "<" מקודד כדי שטקסט בנתונים לא יסגור את תגית הסקריפט */
        const json = JSON.stringify(snap).replace(/</g, '\\u003c');
        const html = A.viewerTemplate.replace('<!--ALONIM_SNAPSHOT-->', '<script>window.ALONIM_SNAPSHOT = ' + json + ';</script>');
        UI.download('ועדת-חינוך-לצפייה-' + stamp() + '.html', html, 'text/html');
        md.close();
        UI.toast('הקובץ ירד. אפשר לשלוח אותו לנציג');
      });
    },

    startReal() {
      const md = UI.modal({
        title: 'התחלה עם נתונים אמיתיים', wide: true,
        body: '<form class="form" id="realForm" novalidate>' +
          '<div class="form-note">' + icon('info') + '<span>כל נתוני ההדגמה יימחקו. יישארו רק המבנה מהאפיון: שמונת ערכי היסוד, תהליכי תוכנית העבודה ונושאי המסמכים. משם תתחילי להכניס מידע אמיתי.</span></div>' +
          '<ul class="feature-list">' +
            '<li>' + icon('check') + '<span><strong>המידע נשמר רק בדפדפן הזה, במחשב הזה.</strong> הוא לא עולה לאינטרנט, וחברי הוועדה לא רואים אותו עד שיהיה שרת.</span></li>' +
            '<li>' + icon('check') + '<span>עבדי תמיד מאותה כתובת ובאותו דפדפן. כתובת אחרת שומרת מידע נפרד.</span></li>' +
            '<li>' + icon('check') + '<span>בסוף כל פעם שעבדת: <strong>"גיבוי לקובץ"</strong>, ושמירת הקובץ ב-Google Drive. כך שום דבר לא הולך לאיבוד, וכך גם יעבור המידע לשרת בעתיד.</span></li>' +
            '<li>' + icon('check') + '<span>לא לעבוד כך במחשב משותף.</span></li>' +
          '</ul>' +
          '<div class="form-row">' +
            '<div class="field" data-field="displayName"><label class="field-label" for="rName">השם שלך<span class="req" aria-hidden="true">*</span></label><input class="input" id="rName" maxlength="60" autocomplete="name"></div>' +
            '<div class="field" data-field="username"><label class="field-label" for="rUser">שם משתמש<span class="req" aria-hidden="true">*</span></label><input class="input ltr-input" id="rUser" dir="ltr" maxlength="30" autocomplete="off" spellcheck="false" placeholder="למשל: chair">' +
              '<span class="help">באנגלית, ללא רווחים.</span></div>' +
          '</div>' +
          '<label class="check"><input type="checkbox" id="rAgree"><span>הבנתי שנתוני ההדגמה יימחקו, ושהמידע נשמר רק במחשב הזה עד שאגבה אותו</span></label>' +
        '</form>',
        footer: '<button type="submit" form="realForm" class="btn btn-primary">' + icon('check') + 'התחלה</button><button type="button" class="btn btn-secondary" data-close>ביטול</button>'
      });
      const form = md.el.querySelector('form');
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const displayName = form.querySelector('#rName').value.trim();
        const username = form.querySelector('#rUser').value.trim().toLowerCase();
        const errors = {};
        if (!displayName) errors.displayName = 'יש להזין שם';
        if (!/^[a-z0-9._-]{3,30}$/.test(username)) errors.username = '3–30 תווים באנגלית, ספרות, נקודה, מקף או קו תחתון';
        UI.formErrors(form, errors);
        if (Object.keys(errors).length) return;
        if (!form.querySelector('#rAgree').checked) { UI.toast('יש לסמן שהבנת לפני שמתחילים', 'error'); return; }
        try {
          D().startReal({ displayName, username });
          location.hash = '#/home';
          location.reload();
        } catch (err) { UI.toast(err.message, 'error'); }
      });
    },

    async resetDemo() {
      if (tools.isReal()) {
        const st = tools.status();
        const md = UI.modal({
          title: 'מחיקת הנתונים האמיתיים וחזרה להדגמה',
          body: '<p class="confirm-text"><strong>כל המידע שהכנסת יימחק מהדפדפן.</strong> אפשר יהיה להחזיר אותו רק מקובץ גיבוי.</p>' +
            '<p class="help" style="margin-top:8px">גיבוי אחרון: ' + esc(st.lastBackupText) + (st.needsBackup ? ' · יש שינויים שעדיין לא גובו' : '') + '</p>',
          footer: '<button type="button" class="btn btn-primary" data-backup-first>' + icon('download') + 'קודם גיבוי לקובץ</button>' +
            '<button type="button" class="btn btn-danger" data-wipe' + (st.needsBackup ? ' disabled' : '') + '>מחיקה</button>' +
            '<button type="button" class="btn btn-secondary" data-close>ביטול</button>'
        });
        md.el.querySelector('[data-backup-first]').addEventListener('click', () => { tools.backup(); md.el.querySelector('[data-wipe]').disabled = false; });
        md.el.querySelector('[data-wipe]').addEventListener('click', () => { A.repos.resetDemo(); location.hash = '#/home'; location.reload(); });
        return;
      }
      const ok = await UI.confirm({ title: 'איפוס נתוני ההדגמה', text: 'כל השינויים שביצעת בפרוטוטייפ יימחקו, ונתוני ההדגמה יחזרו למצב ההתחלתי.', confirmLabel: 'איפוס', danger: true });
      if (!ok) return;
      A.repos.resetDemo();
      location.hash = '#/home';
      location.reload();
    }
  };

  A.ui.dataTools = tools;
})(window.Alonim);
