/* ==========================================================
   מסכי שרת: התחברות, הגדרה ראשונית, החלפת סיסמה
   ========================================================== */
(function (A) {
  'use strict';
  const { esc } = A.core.util;
  const UI = A.ui;
  const { icon } = UI;
  const S = () => A.repos.server;

  function screen(inner) {
    document.getElementById('app').hidden = true;
    let el = document.getElementById('auth-screen');
    if (!el) { el = document.createElement('main'); el.id = 'auth-screen'; el.className = 'auth-screen'; document.body.prepend(el); }
    el.innerHTML = '<div class="auth-card card"><div class="auth-brand"><span class="brand-logo auth-logo" role="img" aria-label="לוגו קיבוץ אלונים"></span>' +
      '<div><strong>ועדת החינוך</strong><span>קיבוץ אלונים</span></div></div>' + inner + '</div>';
    return el;
  }
  const errorBox = (form, msg) => {
    let box = form.querySelector('.auth-error');
    if (!box) { box = document.createElement('p'); box.className = 'auth-error'; box.setAttribute('role', 'alert'); form.prepend(box); }
    box.innerHTML = icon('alert', 'icon-sm') + '<span>' + esc(msg) + '</span>';
  };
  const busy = (form, on) => { form.querySelectorAll('button, input').forEach((x) => { x.disabled = on; }); };

  /* ---------- התחברות ---------- */
  function login() {
    const el = screen('<h1 class="auth-title">כניסה למערכת</h1>' +
      '<form class="form" id="loginForm" novalidate>' +
        '<div class="field"><label class="field-label" for="lUser">שם משתמש</label><input class="input ltr-input" id="lUser" dir="ltr" autocomplete="username" autocapitalize="none" spellcheck="false" required></div>' +
        '<div class="field"><label class="field-label" for="lPass">סיסמה</label><input class="input ltr-input" id="lPass" type="password" dir="ltr" autocomplete="current-password" required></div>' +
        '<label class="check"><input type="checkbox" id="lRemember" checked><span>הישאר/י מחובר/ת במכשיר הזה</span></label>' +
        '<button class="btn btn-primary auth-submit" type="submit">כניסה</button>' +
        '<p class="help auth-foot">שכחת סיסמה? יו״ר הוועדה יכולה לאפס אותה.</p>' +
      '</form>');
    const form = el.querySelector('form');
    form.querySelector('#lUser').focus();
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      busy(form, true);
      try {
        const r = await S().login(form.querySelector('#lUser').value, form.querySelector('#lPass').value, form.querySelector('#lRemember').checked);
        if (r.mustChange) { changePassword(true); return; }
        location.reload();
      } catch (err) { busy(form, false); errorBox(form, err.message); form.querySelector('#lPass').select(); }
    });
  }

  /* ---------- החלפת סיסמה (חובה אחרי סיסמה זמנית) ---------- */
  function changePassword(forced) {
    const el = screen('<h1 class="auth-title">' + (forced ? 'בחירת סיסמה אישית' : 'החלפת סיסמה') + '</h1>' +
      (forced ? '<p class="auth-lead">נכנסת עם סיסמה זמנית. בחר/י עכשיו סיסמה אישית, שרק את/ה יודע/ת.</p>' : '') +
      '<form class="form" id="pwForm" novalidate>' +
        '<div class="field"><label class="field-label" for="pCur">' + (forced ? 'הסיסמה הזמנית' : 'הסיסמה הנוכחית') + '</label><input class="input ltr-input" id="pCur" type="password" dir="ltr" autocomplete="current-password"></div>' +
        '<div class="field"><label class="field-label" for="pNew">סיסמה חדשה</label><input class="input ltr-input" id="pNew" type="password" dir="ltr" autocomplete="new-password"><span class="help">לפחות 8 תווים.</span></div>' +
        '<div class="field"><label class="field-label" for="pNew2">הסיסמה החדשה שוב</label><input class="input ltr-input" id="pNew2" type="password" dir="ltr" autocomplete="new-password"></div>' +
        '<button class="btn btn-primary auth-submit" type="submit">שמירת הסיסמה</button>' +
        (forced ? '' : '<button class="btn btn-ghost" type="button" data-cancel>חזרה למערכת</button>') +
      '</form>');
    const form = el.querySelector('form');
    form.querySelector('#pCur').focus();
    const cancel = form.querySelector('[data-cancel]');
    if (cancel) cancel.addEventListener('click', () => location.reload());
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const next = form.querySelector('#pNew').value;
      if (next.length < 8) return errorBox(form, 'הסיסמה החדשה צריכה להכיל לפחות 8 תווים');
      if (next !== form.querySelector('#pNew2').value) return errorBox(form, 'שתי הסיסמאות החדשות אינן זהות');
      busy(form, true);
      try { await S().changePassword(form.querySelector('#pCur').value, next); location.reload(); }
      catch (err) { busy(form, false); errorBox(form, err.message); }
    });
  }

  /* ---------- הגדרה ראשונית: טעינת הגיבוי ובחירת סיסמת היו״ר ---------- */
  function setup() {
    const el = screen('<h1 class="auth-title">הגדרה ראשונית של המערכת</h1>' +
      '<p class="auth-lead">פעם אחת בלבד: טוענים את קובץ הגיבוי האחרון מהמחשב, ובוחרים סיסמה ליו״ר. אחרי זה המערכת מוכנה, ואפשר להוסיף נציגים.</p>' +
      '<form class="form" id="setupForm" novalidate>' +
        '<div class="field"><label class="field-label" for="sCode">קוד ההגדרה</label><input class="input ltr-input" id="sCode" dir="ltr" autocomplete="off" spellcheck="false"><span class="help">הקוד שהוגדר ב-Vercel (SETUP_CODE).</span></div>' +
        '<div class="field"><label class="field-label" for="sFile">קובץ הגיבוי</label><input class="input" id="sFile" type="file" accept=".json,application/json"><span class="help" id="sFileInfo">הקובץ "גיבוי-ועדת-חינוך-….json" מהמערכת במחשב.</span></div>' +
        '<div class="field"><label class="field-label" for="sPass">סיסמה ליו״ר</label><input class="input ltr-input" id="sPass" type="password" dir="ltr" autocomplete="new-password"><span class="help">לפחות 8 תווים. שם המשתמש נשאר כמו בגיבוי.</span></div>' +
        '<div class="field"><label class="field-label" for="sPass2">הסיסמה שוב</label><input class="input ltr-input" id="sPass2" type="password" dir="ltr" autocomplete="new-password"></div>' +
        '<button class="btn btn-primary auth-submit" type="submit">הגדרת המערכת</button>' +
      '</form>');
    const form = el.querySelector('form');
    let data = null;
    form.querySelector('#sFile').addEventListener('change', async (e) => {
      data = null;
      const f = e.target.files[0];
      if (!f) return;
      try {
        const obj = JSON.parse(await f.text());
        if (obj.__app !== 'alonim-education' || !Array.isArray(obj.users)) throw new Error();
        const chair = obj.users.find((u) => u.role === 'chair');
        data = obj;
        form.querySelector('#sFileInfo').textContent = 'נמצאו ' + (obj.decisions || []).length + ' החלטות, ' + (obj.protocols || []).length + ' פרוטוקולים, ' + obj.users.length + ' משתמשים' + (chair ? ' · יו״ר: ' + chair.displayName + ' (' + chair.username + ')' : '');
      } catch (err) { form.querySelector('#sFileInfo').textContent = 'הקובץ אינו גיבוי תקין של המערכת'; }
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const pw = form.querySelector('#sPass').value;
      if (!data) return errorBox(form, 'יש לבחור קובץ גיבוי תקין');
      if (pw.length < 8) return errorBox(form, 'הסיסמה צריכה להכיל לפחות 8 תווים');
      if (pw !== form.querySelector('#sPass2').value) return errorBox(form, 'שתי הסיסמאות אינן זהות');
      busy(form, true);
      try { await S().setupInit(form.querySelector('#sCode').value.trim(), data, pw); location.reload(); }
      catch (err) { busy(form, false); errorBox(form, err.message); }
    });
  }

  /* תקלה בחיבור לשרת – עם הסבר במקום הודעה כללית */
  function problem(message) {
    const el = screen('<h1 class="auth-title">המערכת עדיין לא מוכנה</h1>' +
      '<p class="auth-error" role="alert">' + icon('alert', 'icon-sm') + '<span>' + esc(message || 'לא ניתן להתחבר לשרת') + '</span></p>' +
      '<p class="auth-lead">אם מסד הנתונים עוד לא חובר: ב-Vercel ← Storage ← Neon ← Connect, ואז Deployments ← Redeploy.</p>' +
      '<button class="btn btn-secondary auth-submit" type="button" data-retry>ניסיון נוסף</button>');
    el.querySelector('[data-retry]').addEventListener('click', () => location.reload());
  }

  A.pages.auth = { login, changePassword, setup, problem };
})(window.Alonim);
