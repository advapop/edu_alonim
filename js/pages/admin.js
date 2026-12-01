/* ==========================================================
   ניהול מערכת – ליו״ר בלבד: משתמשים, הרשאות, יומן פעולות, הגדרות
   ========================================================== */
(function (A) {
  'use strict';
  const { esc, debounce } = A.core.util;
  const F = A.core.format;
  const UI = A.ui;
  const { icon } = UI;
  const U = A.services.users;
  const AU = A.services.audit;
  const session = A.services.session;

  const TABS = [
    { id: 'users', label: 'משתמשים', icon: 'users' },
    { id: 'permissions', label: 'הרשאות', icon: 'shield' },
    { id: 'audit', label: 'יומן פעולות', icon: 'clock' },
    { id: 'settings', label: 'הגדרות', icon: 'layers' }
  ];
  let userFilters = { q: '', status: '' };
  let auditFilters = { type: '', userId: '' };

  const passwordLabel = (u) => (u.passwordStatus === 'shared' ? 'סיסמה משותפת'
    : u.passwordStatus === 'reset_pending' ? 'אופסה ' + F.dateShort(u.passwordResetAt) + ' · ממתין לסיסמה חדשה'
    : u.passwordStatus === 'initial_pending' ? 'ממתין להגדרת סיסמה ראשונית' : 'מוגדרת');

  /* ============ Users ============ */
  async function renderUsers(box) {
    const meId = session.currentUser().id;
    box.innerHTML = '<div class="tab-head"><p class="muted">אין הרשמה עצמית ואין גישה ציבורית. משתמשים חדשים הם חברי ועדה. אפשר לתת הרשאת ניהול למשתמש נוסף, למשל מנהלת הקהילה, והוא יקבל את כל הרשאות היו״ר.</p>' +
        '<div class="btn-row">' + (A.config.mode === 'server' ? '<button class="btn btn-secondary" data-act="shared-pw">' + icon('shield') + 'סיסמה משותפת</button>' : '') +
        '<button class="btn btn-primary" data-act="new-user">' + icon('plus') + 'משתמש חדש</button></div></div>' +
      '<section class="card toolbar"><div class="toolbar-grid toolbar-grid-2">' +
        '<div class="search-cell"><label class="sr-only" for="uq">חיפוש משתמש</label><span class="input-icon">' + icon('search') +
          '<input class="input" id="uq" type="search" autocomplete="off" placeholder="חיפוש לפי שם, שם משתמש או תפקיד…" value="' + esc(userFilters.q) + '"></span></div>' +
        UI.selectField('uStatus', 'סינון לפי מצב', 'כל המשתמשים', [{ value: 'active', label: 'פעילים' }, { value: 'inactive', label: 'גישה הוסרה' }], userFilters.status) +
      '</div></section><div id="usersOut"></div>';

    let list = [];
    async function update() {
      list = await U.list(userFilters);
      box.querySelector('#uStatus').classList.toggle('is-set', !!userFilters.status);
      const actions = (u) => (u.id === meId || u.role === 'chair')
        ? '<span class="muted">—</span>'
        : '<span class="row-actions">' +
            '<button type="button" class="icon-btn icon-btn-sm" data-edit aria-label="עריכת ' + esc(u.displayName) + '" title="עריכה">' + icon('edit') + '</button>' +
            '<button type="button" class="icon-btn icon-btn-sm" data-reset aria-label="איפוס סיסמה ל' + esc(u.displayName) + '" title="איפוס סיסמה">' + icon('shield') + '</button>' +
            (u.active
              ? '<button type="button" class="icon-btn icon-btn-sm" data-del aria-label="הסרת גישה ל' + esc(u.displayName) + '" title="הסרת גישה">' + icon('x') + '</button>'
              : '<button type="button" class="icon-btn icon-btn-sm" data-restore aria-label="החזרת גישה ל' + esc(u.displayName) + '" title="החזרת גישה">' + icon('check') + '</button>') +
          '</span>';
      const status = (u) => u.active ? UI.badge('פעיל', 'success') : UI.badge('גישה הוסרה', 'neutral');
      const role = (u) => u.role === 'chair' ? '<span class="role-tag">יו״ר · מנהלת מערכת</span>'
        : u.role === 'admin' ? '<span class="role-tag">מנהל/ת מערכת</span>' : '<span class="muted">חבר/ת ועדה</span>';
      box.querySelector('#usersOut').innerHTML = list.length
        ? '<div class="table-wrap has-cards"><table class="table table-static"><thead><tr><th scope="col">משתמש</th><th scope="col">שם משתמש</th><th scope="col">הרשאה</th><th scope="col">מצב</th><th scope="col">סיסמה</th><th scope="col">נוצר</th><th scope="col"><span class="sr-only">פעולות</span></th></tr></thead><tbody>' +
            list.map((u) => '<tr data-id="' + esc(u.id) + '"' + (u.active ? '' : ' class="is-inactive"') + '><td><span class="user-cell">' + UI.avatar(u.displayName, true) + '<span><strong>' + esc(u.displayName) + '</strong>' + (u.id === meId ? ' <span class="muted">(את/ה)</span>' : '') + '<small>' + esc(u.title) + '</small></span></span></td>' +
              '<td class="ltr cell-muted">' + esc(u.username) + '</td><td>' + role(u) + '</td><td>' + status(u) + '</td>' +
              '<td class="cell-muted">' + esc(passwordLabel(u)) + '</td><td class="cell-muted num cell-nowrap">' + esc(F.dateShort(u.createdAt)) + '</td><td class="cell-nowrap">' + actions(u) + '</td></tr>').join('') +
          '</tbody></table></div>' +
          '<div class="decision-cards">' + list.map((u) => '<article class="card decision-card" data-id="' + esc(u.id) + '">' +
            '<div class="card-row"><span class="user-cell">' + UI.avatar(u.displayName, true) + '<span><strong>' + esc(u.displayName) + '</strong><small>' + esc(u.title) + '</small></span></span>' + status(u) + '</div>' +
            '<div class="card-row"><span class="ltr">' + esc(u.username) + '</span>' + role(u) + '</div>' +
            '<div class="card-row"><span>' + esc(passwordLabel(u)) + '</span>' + actions(u) + '</div></article>').join('') + '</div>'
        : '<div class="card">' + UI.empty('users', 'לא נמצאו משתמשים') + '</div>';
    }

    box.querySelector('#uq').addEventListener('input', debounce((e) => { userFilters.q = e.target.value; update(); }, 180));
    box.addEventListener('change', (e) => { if (e.target.id === 'uStatus') { userFilters.status = e.target.value; update(); } });
    box.addEventListener('click', async (e) => {
      if (e.target.closest('[data-act="new-user"]')) return openUserEditor(null, update);
      if (e.target.closest('[data-act="shared-pw"]')) return openSharedPassword(update);
      const row = e.target.closest('[data-id]');
      if (!row) return;
      const u = list.find((x) => x.id === row.dataset.id);
      try {
        if (e.target.closest('[data-edit]')) return openUserEditor(u, update);
        if (e.target.closest('[data-reset]')) {
          const server = A.config.mode === 'server';
          if (!(await UI.confirm({ title: server ? 'סיסמה זמנית חדשה' : 'איפוס סיסמה',
            text: server ? 'ליצור סיסמה זמנית חדשה ל' + u.displayName + '? הסיסמה הקיימת תפסיק לעבוד, והוא/היא יתבקשו לבחור סיסמה אישית בכניסה.'
              : 'לאפס את הסיסמה של ' + u.displayName + '? בפרוטוטייפ לא נשמרות סיסמאות; באתר תיווצר סיסמה זמנית.', confirmLabel: server ? 'יצירת סיסמה זמנית' : 'איפוס' }))) return;
          const temp = await U.resetPassword(u.id);
          if (temp) showTempPassword(u, temp); else UI.toast('הסיסמה אופסה והפעולה נרשמה ביומן');
          return update();
        }
        if (e.target.closest('[data-del]')) {
          if (!(await UI.confirm({ title: 'הסרת גישה', text: u.displayName + ' לא יוכל/תוכל להיכנס למערכת. ההערות וההיסטוריה שלו/ה נשמרות, ואפשר להחזיר את הגישה בכל עת.', confirmLabel: 'הסרת גישה', danger: true }))) return;
          await U.setActive(u.id, false); UI.toast('הגישה הוסרה'); return update();
        }
        if (e.target.closest('[data-restore]')) { await U.setActive(u.id, true); UI.toast('הגישה הוחזרה'); return update(); }
      } catch (err) { UI.toast(err.message, 'error'); }
    });
    await update();
  }

  /* סיסמה משותפת לכל חברי הוועדה (כל מי שאינו יו״ר) */
  async function openSharedPassword(onDone) {
    let enabled = false;
    try { enabled = (await U.shared.status()).enabled; } catch (e) { /* ignore */ }
    const md = UI.modal({
      title: 'סיסמה משותפת לחברי הוועדה',
      body: '<form class="form" id="sharedForm" novalidate>' +
        '<p class="confirm-text">הסיסמה תוגדר לכל המשתמשים חוץ ממך, וגם למשתמשים חדשים שתוסיפי. הם ייכנסו איתה ישירות, בלי לבחור סיסמה אישית.</p>' +
        '<div class="form-note">' + icon('alert') + '<span>סיסמה קצרה ומשותפת קלה לניחוש. מי שיודע אותה ושם משתמש יכול להיכנס. כדי לצמצם את הסיכון, המערכת נועלת כניסה אחרי 5 ניסיונות כושלים. כדאי לשלוח אותה רק בהודעה פרטית.</span></div>' +
        '<div class="field" data-field="pw"><label class="field-label" for="shPw">הסיסמה המשותפת</label><input class="input ltr-input" id="shPw" dir="ltr" autocomplete="off" minlength="4" maxlength="40"><span class="help">לפחות 4 תווים.</span></div>' +
        (enabled ? '<p class="help">כרגע מוגדרת סיסמה משותפת. שמירה תחליף אותה לכולם.</p>' : '') +
      '</form>',
      footer: '<button type="submit" form="sharedForm" class="btn btn-primary">' + icon('check') + 'הגדרה לכולם</button>' +
        (enabled ? '<button type="button" class="btn btn-ghost" data-clear>ביטול לחדשים</button>' : '') +
        '<button type="button" class="btn btn-secondary" data-close>סגירה</button>'
    });
    const form = md.el.querySelector('form');
    form.querySelector('#shPw').focus();
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const pw = form.querySelector('#shPw').value;
      if (pw.length < 4) { UI.formErrors(form, { pw: 'הסיסמה צריכה להכיל לפחות 4 תווים' }); return; }
      try { const r = await U.shared.set(pw); md.close(); UI.toast('הסיסמה המשותפת הוגדרה ל-' + F.plural(r.count, 'משתמש אחד', 'משתמשים')); onDone(); }
      catch (err) { UI.toast(err.message, 'error'); }
    });
    const clear = md.el.querySelector('[data-clear]');
    if (clear) clear.addEventListener('click', async () => {
      try { await U.shared.clear(); md.close(); UI.toast('משתמשים חדשים יקבלו שוב סיסמה זמנית אישית. הקיימים נשארים עם הסיסמה המשותפת עד איפוס'); }
      catch (err) { UI.toast(err.message, 'error'); }
    });
  }

  /* סיסמה זמנית – מוצגת פעם אחת בלבד, להעברה אישית לנציג */
  function showTempPassword(u, temp) {
    const site = location.origin;
    if (temp && temp.shared) {
      const msgS = 'שלום ' + u.displayName + ', נפתח לך משתמש במערכת ועדת החינוך.\nכתובת: ' + site + '\nשם משתמש: ' + u.username + '\nסיסמה: הסיסמה המשותפת של הוועדה';
      const m2 = UI.modal({
        title: 'פרטי כניסה ל' + u.displayName,
        body: '<p class="confirm-text">' + esc(u.displayName) + ' ייכנס/תיכנס עם <strong>הסיסמה המשותפת</strong>. העבירי לו את שם המשתמש ואת הכתובת.</p>' +
          '<ul class="kv-list settings-list temp-pw"><li><span>כתובת</span><span class="setting-val ltr">' + esc(site) + '</span></li>' +
          '<li><span>שם משתמש</span><span class="setting-val ltr">' + esc(u.username) + '</span></li></ul>',
        footer: '<button type="button" class="btn btn-primary" data-copy>' + icon('file') + 'העתקת ההודעה</button><button type="button" class="btn btn-secondary" data-close>סגירה</button>'
      });
      m2.el.querySelector('[data-copy]').addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(msgS); UI.toast('ההודעה הועתקה'); } catch (e) { UI.toast('לא ניתן להעתיק אוטומטית', 'info'); }
      });
      return;
    }
    const msg = 'שלום ' + u.displayName + ', נפתח לך משתמש במערכת ועדת החינוך.\nכתובת: ' + site + '\nשם משתמש: ' + u.username + '\nסיסמה זמנית: ' + temp + '\nבכניסה הראשונה תתבקש/י לבחור סיסמה אישית.';
    const md = UI.modal({
      title: 'פרטי כניסה ל' + u.displayName,
      body: '<p class="confirm-text">אלה פרטי הכניסה. <strong>הסיסמה הזמנית מוצגת רק עכשיו</strong> – העבירי אותה לנציג באופן אישי (למשל בהודעה פרטית). בכניסה הראשונה הוא יבחר סיסמה משלו.</p>' +
        '<ul class="kv-list settings-list temp-pw">' +
          '<li><span>כתובת</span><span class="setting-val ltr">' + esc(site) + '</span></li>' +
          '<li><span>שם משתמש</span><span class="setting-val ltr">' + esc(u.username) + '</span></li>' +
          '<li><span>סיסמה זמנית</span><span class="setting-val ltr"><strong>' + esc(temp) + '</strong></span></li>' +
        '</ul>',
      footer: '<button type="button" class="btn btn-primary" data-copy>' + icon('file') + 'העתקת ההודעה</button><button type="button" class="btn btn-secondary" data-close>סגירה</button>'
    });
    md.el.querySelector('[data-copy]').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(msg); UI.toast('ההודעה הועתקה. אפשר להדביק בהודעה פרטית'); }
      catch (e) { UI.toast('לא ניתן להעתיק אוטומטית. אפשר לסמן ולהעתיק ידנית', 'info'); }
    });
  }

  function openUserEditor(u, onSaved) {
    const v = u || { displayName: '', username: '', title: '', role: 'member' };
    const roleOpt = (val, label, hint) => '<label class="role-option"><input type="radio" name="uRole" value="' + val + '"' + ((v.role || 'member') === val ? ' checked' : '') + '>' +
      '<span><strong>' + label + '</strong><small>' + hint + '</small></span></label>';
    const md = UI.modal({
      title: u ? 'עריכת משתמש' : 'משתמש חדש',
      body: '<form class="form" id="userForm" novalidate>' +
        '<div class="field" data-field="displayName"><label class="field-label" for="uName">שם מלא<span class="req" aria-hidden="true">*</span></label><input class="input" id="uName" maxlength="60" value="' + esc(v.displayName) + '"></div>' +
        '<div class="field" data-field="username"><label class="field-label" for="uUser">שם משתמש<span class="req" aria-hidden="true">*</span></label><input class="input ltr-input" id="uUser" dir="ltr" maxlength="30" autocomplete="off" spellcheck="false" value="' + esc(v.username) + '">' +
          '<span class="help">באנגלית, ללא רווחים. משמש לכניסה למערכת.</span></div>' +
        '<div class="field" data-field="title"><label class="field-label" for="uTitle">תפקיד<span class="req" aria-hidden="true">*</span></label><input class="input" id="uTitle" maxlength="60" value="' + esc(v.title) + '" placeholder="לדוגמה: חבר ועדה, מנהלת גיל רך"></div>' +
        '<fieldset class="field role-field" data-field="role"><legend class="field-label">הרשאה</legend>' +
          roleOpt('member', 'חבר/ת ועדה', 'צפייה, הערות על החלטות ועל טיוטות פרוטוקול') +
          roleOpt('admin', 'מנהל/ת מערכת', 'כל הרשאות היו״ר: עריכה, פרסום, תוכנית עבודה וניהול משתמשים') +
        '</fieldset>' +
        (u ? '' : '<div class="form-note">' + icon('info') + '<span>' + (A.config.mode === 'server'
          ? 'אחרי השמירה תוצג סיסמה זמנית, להעברה אישית לנציג.'
          : 'במחשב בלבד לא נשמרות סיסמאות. באתר תיווצר סיסמה זמנית להעברה לנציג.') + '</span></div>') +
      '</form>',
      footer: '<button type="submit" form="userForm" class="btn btn-primary">' + icon('check') + 'שמירה</button><button type="button" class="btn btn-secondary" data-close>ביטול</button>'
    });
    const form = md.el.querySelector('form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = { displayName: form.querySelector('#uName').value, username: form.querySelector('#uUser').value, title: form.querySelector('#uTitle').value,
        role: (form.querySelector('input[name="uRole"]:checked') || {}).value };
      if (input.role === 'admin' && (!u || u.role !== 'admin') &&
          !(await UI.confirm({ title: 'מתן הרשאת ניהול', text: input.displayName.trim() + ' יוכל/תוכל לערוך ולפרסם הכל, כולל ניהול משתמשים, בדיוק כמו היו״ר. להמשיך?', confirmLabel: 'מתן הרשאה' }))) return;
      try {
        const saved = await U.save(input, u ? u.id : null);
        md.close(); onSaved();
        if (saved.tempPassword) showTempPassword(saved, saved.tempPassword);
        else UI.toast(u ? 'פרטי המשתמש עודכנו' : 'המשתמש נוצר');
      }
      catch (err) { if (err.code === 'VALIDATION') UI.formErrors(form, err.errors); UI.toast(err.message, 'error'); }
    });
  }

  /* ============ Permissions ============ */
  function renderPermissions(box) {
    const cell = (v) => v === true ? '<span class="perm yes">' + icon('check', 'icon-sm') + '<span class="sr-only">כן</span></span>'
      : v === false ? '<span class="perm no">' + icon('x', 'icon-sm') + '<span class="sr-only">לא</span></span>'
      : '<span class="perm partial">' + esc(v) + '</span>';
    box.innerHTML = '<div class="tab-head"><p class="muted">ההרשאות קבועות לפי תפקיד, כפי שנקבע באפיון. בגרסת השרת כל פעולת עריכה או מחיקה תיבדק בשרת, ולא רק תוסתר בממשק.</p></div>' +
      '<div class="table-wrap"><table class="table table-static perm-table"><thead><tr><th scope="col">פעולה</th><th scope="col">יו״ר ומנהלי מערכת</th><th scope="col">חברי ועדה</th></tr></thead><tbody>' +
        A.domain.PERMISSION_TABLE.map((r) => '<tr><td>' + esc(r.label) + '</td><td>' + cell(r.chair) + '</td><td>' + cell(r.member) + '</td></tr>').join('') +
      '</tbody></table></div>' +
      '<p class="metric-note">' + icon('info', 'icon-sm') + '<span>הערות על החלטות: כל משתמש מוסיף הערה עצמאית, ללא שרשורים. רק היו״ר מוחקת הערה, והמחיקה סופית.</span></p>';
  }

  /* ============ Audit log ============ */
  async function renderAudit(box) {
    const users = await U.list();
    box.innerHTML = '<div class="tab-head"><p class="muted">רישום של פעולות משמעותיות: החלטות, פרוטוקולים, מדיניות, תוכנית העבודה, מסמכים וניהול משתמשים. היומן אינו ניתן לעריכה.</p>' +
        '<button class="btn btn-secondary" data-act="export-audit">' + icon('download') + 'ייצוא ל-Excel</button></div>' +
      '<section class="card toolbar"><div class="toolbar-grid toolbar-grid-2">' +
        UI.selectField('aType', 'סינון לפי תחום', 'כל התחומים', Object.keys(AU.TYPES).map((k) => ({ value: k, label: AU.TYPES[k] })), auditFilters.type) +
        UI.selectField('aUser', 'סינון לפי משתמש', 'כל המשתמשים', users.map((u) => ({ value: u.id, label: u.displayName })), auditFilters.userId) +
      '</div></section><div id="auditOut"></div>';
    let rows = [];
    async function update() {
      rows = await AU.list(auditFilters);
      ['aType', 'aUser'].forEach((id) => box.querySelector('#' + id).classList.toggle('is-set', !!box.querySelector('#' + id).value));
      box.querySelector('#auditOut').innerHTML = rows.length
        ? '<p class="results-bar"><span><strong>' + rows.length + '</strong> פעולות</span></p><div class="table-wrap"><table class="table table-static table-compact audit-table"><thead><tr><th scope="col">מועד</th><th scope="col">משתמש</th><th scope="col">תחום</th><th scope="col">פעולה</th><th scope="col">פריט</th></tr></thead><tbody>' +
            rows.map((r) => '<tr><td class="num cell-nowrap">' + esc(r.date) + (r.time ? ' <span class="muted">' + esc(r.time) + '</span>' : '') + '</td><td class="cell-nowrap">' + esc(r.userName) + '</td>' +
              '<td>' + UI.badge(r.typeLabel, 'neutral', true) + '</td><td>' + esc(r.action) + '</td><td class="cell-muted">' + esc(r.refTitle) + '</td></tr>').join('') +
          '</tbody></table></div>'
        : '<div class="card">' + UI.empty('clock', 'אין פעולות להצגה') + '</div>';
    }
    box.addEventListener('change', (e) => {
      if (e.target.id === 'aType') { auditFilters.type = e.target.value; update(); }
      if (e.target.id === 'aUser') { auditFilters.userId = e.target.value; update(); }
    });
    box.addEventListener('click', (e) => {
      if (e.target.closest('[data-act="export-audit"]')) { UI.download('יומן-פעולות.csv', AU.toCsv(rows), 'text/csv;charset=utf-8'); UI.toast('היומן ירד'); }
    });
    await update();
  }

  /* ============ Data & backup ============ */
  function dataCard() {
    const DT = A.ui.dataTools;
    if (A.config.mode === 'server') {
      return '<article class="card">' + UI.cardHead({ icon: 'download', title: 'נתונים וגיבוי', subtitle: 'המידע שמור בשרת מאובטח' }) +
        '<p class="help">מומלץ לגבות מדי פעם לקובץ ולשמור אותו בתיקייה של הוועדה ב-Google Drive.</p>' +
        '<div class="btn-row" style="margin-top:12px"><button class="btn btn-primary" data-action="backup">' + icon('download') + 'גיבוי לקובץ</button>' +
          '<button class="btn btn-secondary" data-action="viewer-copy">' + icon('file') + 'קובץ לצפייה לנציגים</button></div></article>';
    }
    const st = DT.status();
    if (st.mode === 'real') {
      return '<article class="card' + (st.needsBackup ? ' card-attention' : '') + '">' + UI.cardHead({ icon: 'download', title: 'נתונים וגיבוי', subtitle: 'נתונים אמיתיים · שמורים רק בדפדפן הזה' }) +
        '<ul class="kv-list settings-list">' +
          '<li><span>גיבוי אחרון</span><span class="setting-val">' + esc(st.lastBackupText) + (st.needsBackup ? ' ' + UI.badge('יש שינויים שלא גובו', 'attention') : '') + '</span></li>' +
          '<li><span>שינוי אחרון</span><span class="setting-val">' + esc(st.updatedAt ? F.dateShort(st.updatedAt.slice(0, 10)) : '—') + '</span></li>' +
        '</ul>' +
        '<p class="help" style="margin-top:10px">בסוף כל פעם שעבדת: גיבוי לקובץ, ושמירת הקובץ בתיקייה של הוועדה ב-Google Drive. מהקובץ הזה המידע יועבר לשרת בעתיד.</p>' +
        '<div class="btn-row" style="margin-top:12px"><button class="btn btn-primary" data-action="backup">' + icon('download') + 'גיבוי לקובץ</button>' +
          '<button class="btn btn-secondary" data-action="add-materials">' + icon('plus') + 'הוספת חומרים מקובץ</button>' +
          '<button class="btn btn-secondary" data-action="viewer-copy">' + icon('file') + 'קובץ לצפייה לנציגים</button>' +
          '<button class="btn btn-secondary" data-action="restore">' + icon('archive') + 'שחזור מגיבוי</button>' +
          '<button class="btn btn-ghost" data-action="reset-demo">' + icon('trash', 'icon-sm') + 'מחיקה וחזרה להדגמה</button></div></article>';
    }
    return '<article class="card">' + UI.cardHead({ icon: 'archive', title: 'נתונים וגיבוי', subtitle: 'כרגע: נתוני הדגמה בדויים' }) +
      '<p class="help">אפשר להתחיל להכניס מידע אמיתי כבר עכשיו. המידע יישמר רק בדפדפן הזה, ויגובה לקובץ שתשמרי ב-Google Drive.</p>' +
      '<div class="btn-row" style="margin-top:12px"><button class="btn btn-primary" data-action="start-real">' + icon('plus') + 'התחלה עם נתונים אמיתיים</button>' +
        '<button class="btn btn-secondary" data-action="restore">' + icon('archive') + 'שחזור מגיבוי</button>' +
        '<button class="btn btn-ghost" data-action="reset-demo">' + icon('x', 'icon-sm') + 'איפוס נתוני ההדגמה</button></div></article>';
  }

  /* ============ Settings ============ */
  function renderSettings(box) {
    const y = A.config.workYear;
    const item = (label, value, state) => '<li><span>' + esc(label) + '</span><span class="setting-val">' + value + (state ? ' ' + UI.badge(state.label, state.tone) : '') + '</span></li>';
    const open = { label: 'לבירור', tone: 'attention' };
    box.innerHTML = '<div class="settings-grid">' +
      '<article class="card">' + UI.cardHead({ icon: 'calendar', title: 'שנת פעילות' }) + '<ul class="kv-list settings-list">' +
        item('מחזור העבודה', esc(y.label)) + item('תחילת השנה', esc(F.date(y.start))) + item('סיום השנה', esc(F.date(y.end))) + item('אישור תוכנית העבודה', esc(F.date(y.planApprovedAt))) +
      '</ul><p class="metric-note">' + icon('info', 'icon-sm') + '<span>בסיום השנה הפרוטוקולים יועברו לארכיון. ההחלטות נשארות במאגר.</span></p></article>' +
      '<article class="card">' + UI.cardHead({ icon: 'shield', title: 'כניסה ואבטחה' }) + '<ul class="kv-list settings-list">' +
        item('אופן הכניסה', 'שם משתמש וסיסמה, עם "הישאר מחובר"') + item('הרשמה עצמית', 'אין') + item('גישה ציבורית וקישורים פתוחים', 'אין') +
        item('בקרת הרשאות בשרת', 'תיושם בחיבור לשרת', { label: 'בהמשך', tone: 'neutral' }) + item('יומן פעולות', 'פעיל') +
      '</ul></article>' +
      '<article class="card card-attention">' + UI.cardHead({ icon: 'alert', title: 'פרטים לבירור לפני הפעלה', subtitle: 'סעיף 24.2 באפיון' }) + '<ul class="kv-list settings-list">' +
        item('אחסון המידע', 'Vercel, אזור אירופה (הוחלט 27.11.26)', { label: 'הוחלט', tone: 'success' }) +
        item('אישור משפטי לאחסון בחו"ל', 'מול יועץ או ממונה הפרטיות של הקיבוץ', open) +
        item('עיבוד AI לתמלולים ולחיפוש חכם', 'כבוי עד לבדיקת אבטחה ופרטיות', open) +
        item('הודעות WhatsApp', 'לא פעיל. הודעה כללית בלבד, אם יאושר', open) +
        item('תבנית הפרוטוקול הקיימת', 'טרם הועלתה', open) +
        item('משתמשים לפתיחה', 'שמות המשתמשים והנציגים', open) +
      '</ul><p class="metric-note">' + icon('info', 'icon-sm') + '<span>אין להציג למשתמשים התחייבות לשמירת המידע "בגבולות הקיבוץ" לפני בדיקה טכנית ומשפטית.</span></p></article>' +
      dataCard() +
    '</div>';
  }

  /* ============ Page ============ */
  async function render(el, ctx) {
    const tab = TABS.some((t) => t.id === ctx.query.tab) ? ctx.query.tab : 'users';
    el.innerHTML = '<div class="page">' +
      '<header class="page-head"><div><p class="eyebrow">ניהול</p><h1 class="page-title">ניהול מערכת</h1>' +
        '<p class="page-sub">למנהלת המערכת בלבד: משתמשים, הרשאות, יומן פעולות והגדרות.</p></div></header>' +
      '<nav class="tabs" role="tablist" aria-label="אזורי ניהול">' + TABS.map((t) =>
        '<a class="tab" role="tab" href="#/admin?tab=' + t.id + '" aria-selected="' + (t.id === tab) + '"' + (t.id === tab ? ' aria-current="page"' : '') + '>' + icon(t.icon, 'icon-sm') + esc(t.label) + '</a>').join('') + '</nav>' +
      '<section id="tabBox" role="tabpanel"></section></div>';
    const box = el.querySelector('#tabBox');
    if (tab === 'users') await renderUsers(box);
    if (tab === 'permissions') renderPermissions(box);
    if (tab === 'audit') await renderAudit(box);
    if (tab === 'settings') renderSettings(box);
  }

  A.pages.admin = { title: 'ניהול מערכת', render };
})(window.Alonim);
