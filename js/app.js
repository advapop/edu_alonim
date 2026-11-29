/* ==========================================================
   Bootstrap – רישום מסכים והפעלת המערכת
   ========================================================== */
(function (A) {
  'use strict';
  const router = A.core.router;

  /* עוטף מסך בבדיקת הרשאה (בצד הלקוח; בשרת תיבדק שוב) */
  const guard = (page, action) => ({
    title: page.title,
    render: (el, ctx) => (A.services.session.can(action) ? page.render(el, ctx) : A.pages.forbidden.render(el, ctx))
  });

  /* בשרת: הגדרה ראשונית → התחברות → החלפת סיסמה זמנית → המערכת */
  async function serverGate() {
    const S = A.repos.server;
    const st = await S.setupStatus();
    if (!st.initialized) { A.pages.auth.setup(); return false; }
    let me;
    try { me = await S.me(); } catch (err) { if (err.code === 'UNAUTHORIZED') { A.pages.auth.login(); return false; } throw err; }
    if (me.mustChange) { A.pages.auth.changePassword(true); return false; }
    A.config.me = me.user;
    document.addEventListener('alonim:unauthorized', () => location.reload(), { once: true });
    return true;
  }

  async function boot() {
    if (A.config.mode === 'server' && !(await serverGate())) return;
    await A.services.session.init();

    router.add('/home', A.pages.home);
    router.add('/decisions', A.pages.decisions);
    router.add('/decisions/:id', A.pages.decisionDetail);
    router.add('/meetings', A.pages.meetings);
    router.add('/meetings/:id', A.pages.meetingDetail);
    router.add('/protocols/:id', A.pages.protocolDetail);
    router.add('/knowledge/protocols', A.pages.protocolsList);
    router.add('/knowledge/values', A.pages.values);
    router.add('/knowledge/values/:id', A.pages.policySection);
    router.add('/knowledge/procedures', A.pages.procedures);
    router.add('/knowledge/documents', A.pages.documents);
    router.add('/knowledge/archive', A.pages.archive);
    router.add('/workplan', A.pages.workplan);
    router.add('/reports', A.pages.reports);
    router.add('/admin', guard(A.pages.admin, 'users.manage'));
    A.pages.placeholders.forEach((p) => {
      router.add(p.path, p.path === '/admin' ? guard(p, 'users.manage') : p);
    });
    router.add('/knowledge', { title: 'מרכז ידע', render: () => { location.replace('#/knowledge/values'); } });
    router.add('*', A.pages.notFound);

    A.layout.shell.init();
    router.start(document.getElementById('view'));

    /* קובץ חומרים שנבחר לפני המעבר לנתונים אמיתיים – מוצג עכשיו להוספה */
    let pending = null;
    try { pending = sessionStorage.getItem('alonim.pendingMaterials'); sessionStorage.removeItem('alonim.pendingMaterials'); } catch (e) { /* ignore */ }
    if (pending && A.ui.dataTools.isReal()) {
      try { const obj = JSON.parse(pending); setTimeout(() => A.ui.dataTools.confirmMaterials(obj), 500); } catch (e) { /* ignore */ }
    }

    /* הודעה אחרי הוספת חומרים מקובץ */
    let mergeMsg = null;
    try { mergeMsg = sessionStorage.getItem('alonim.mergeToast'); sessionStorage.removeItem('alonim.mergeToast'); } catch (e) { /* ignore */ }
    if (mergeMsg) setTimeout(() => A.ui.toast(mergeMsg + '. כדאי לגבות עכשיו'), 600);

    /* תזכורת גיבוי במצב נתונים אמיתיים */
    else if (A.ui.dataTools.isReal() && A.ui.dataTools.status().needsBackup) {
      setTimeout(() => A.ui.toast('יש שינויים שעדיין לא גובו לקובץ. אפשר לגבות מהכפתור בסרגל העליון', 'info'), 1200);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    boot().catch((err) => {
      console.error(err);
      /* בשרת: מציגים את סיבת התקלה (למשל מסד נתונים שלא חובר), כדי שאפשר יהיה לתקן */
      if (A.config.mode === 'server' && A.pages.auth) { A.pages.auth.problem(err.message); return; }
      document.getElementById('view').innerHTML = '<div class="page"><div class="card empty"><strong>לא ניתן היה לטעון את המערכת</strong><span>נסו לרענן את הדף.</span></div></div>';
    });
  });
})(window.Alonim);
