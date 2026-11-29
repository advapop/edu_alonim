/* ==========================================================
   App shell – sidebar, topbar, search, menus
   ========================================================== */
(function (A) {
  'use strict';
  const { esc, debounce } = A.core.util;
  const { icon } = A.ui;
  const store = A.core.store;
  const session = A.services.session;

  /* מבנה הניווט לפי סעיף 6 באפיון */
  const NAV = [
    { items: [{ id: 'home', label: 'דף הבית', icon: 'home', href: '#/home' }] },
    { label: 'עבודת הוועדה', items: [
      { id: 'meetings', label: 'ישיבות ופרוטוקולים', icon: 'calendar', href: '#/meetings' },
      { id: 'decisions', label: 'החלטות', icon: 'scale', href: '#/decisions' },
      { id: 'workplan', label: 'תוכנית עבודה', icon: 'gantt', href: '#/workplan' }
    ] },
    { label: 'ידע', items: [
      { id: 'knowledge', label: 'מרכז ידע', icon: 'book', href: '#/knowledge/values', children: [
        { label: 'ערכים ומדיניות', href: '#/knowledge/values' },
        { label: 'נהלים והסדרים', href: '#/knowledge/procedures' },
        { label: 'מסמכים לפי נושא', href: '#/knowledge/documents' },
        { label: 'פרוטוקולים', href: '#/knowledge/protocols' },
        { label: 'ארכיון', href: '#/knowledge/archive' }
      ] }
    ] },
    { label: 'נתונים', items: [{ id: 'reports', label: 'דוחות ונתונים', icon: 'chart', href: '#/reports' }] },
    { label: 'ניהול', permission: 'users.manage', items: [{ id: 'admin', label: 'ניהול מערכת', icon: 'shield', href: '#/admin' }] }
  ];
  A.layout.NAV = NAV;

  const $ = (sel, root) => (root || document).querySelector(sel);
  const app = () => $('#app');

  /* ---------- Sidebar ---------- */
  function renderSidebar() {
    const path = A.core.router.current();
    const { knowledgeOpen } = store.get();
    const isActive = (href) => path === href.slice(1) || path.startsWith(href.slice(1) + '/');
    const html = NAV.filter((s) => !s.permission || session.can(s.permission)).map((section) =>
      '<div class="nav-section">' +
        (section.label ? '<div class="nav-label">' + esc(section.label) + '</div>' : '') +
        '<ul>' + section.items.map((it) => {
          const groupActive = it.children ? path.startsWith('/' + it.id) : isActive(it.href);
          if (it.children) {
            const open = knowledgeOpen || groupActive;
            return '<li class="nav-item' + (open ? ' is-open' : '') + '">' +
              '<a class="nav-link' + (groupActive ? ' is-active' : '') + '" href="' + it.href + '" data-group="' + it.id + '" title="' + esc(it.label) + '" aria-expanded="' + open + '">' +
              icon(it.icon) + '<span class="nav-text">' + esc(it.label) + '</span>' + icon('chevronDown', 'icon-sm chev') + '</a>' +
              '<ul class="nav-sub">' + it.children.map((c) =>
                '<li><a class="nav-sublink' + (isActive(c.href) ? ' is-active' : '') + '" href="' + c.href + '"' + (isActive(c.href) ? ' aria-current="page"' : '') + '>' + esc(c.label) + '</a></li>').join('') +
              '</ul></li>';
          }
          return '<li class="nav-item"><a class="nav-link' + (groupActive ? ' is-active' : '') + '" href="' + it.href + '" title="' + esc(it.label) + '"' + (groupActive ? ' aria-current="page"' : '') + '>' +
            icon(it.icon) + '<span class="nav-text">' + esc(it.label) + '</span></a></li>';
        }).join('') + '</ul></div>'
    ).join('');

    $('#sidebar').innerHTML =
      '<nav aria-label="ניווט ראשי">' + html + '</nav>' +
      '<div class="sidebar-foot">' +
        '<p class="sidebar-note">' + (A.config.mode === 'server'
          ? 'מחובר/ת כ' + esc(session.currentUser().displayName) + ' · המידע שמור בשרת מאובטח'
          : A.config.mode === 'snapshot'
          ? 'עותק לצפייה בלבד · נכון ל-' + esc(A.config.snapshotAt ? A.core.format.dateShort(A.config.snapshotAt.slice(0, 10)) : '') + '. שינויים לא נשמרים'
          : A.ui.dataTools.isReal()
          ? 'נתונים אמיתיים · שמורים רק בדפדפן הזה. זכרי לגבות לקובץ'
          : 'פרוטוטייפ · כל הנתונים במערכת הם נתוני הדגמה בדויים') + '</p>' +
        '<button class="nav-link collapse-btn" data-action="collapse" title="צמצום / הרחבת התפריט">' + icon('panel') + '<span class="nav-text">' + (store.get().sidebarCollapsed ? 'הרחבת התפריט' : 'צמצום התפריט') + '</span></button>' +
      '</div>';
  }

  /* ---------- Topbar ---------- */
  function renderTopbar() {
    const u = session.currentUser();
    $('#topbar').innerHTML =
      '<button class="icon-btn only-mobile" data-action="toggle-nav" aria-label="פתיחת התפריט" aria-controls="sidebar" aria-expanded="false">' + icon('menu') + '</button>' +
      '<a class="brand" href="#/home" aria-label="ועדת החינוך – קיבוץ אלונים, דף הבית">' +
        '<span class="brand-mark brand-logo" role="img" aria-label="לוגו קיבוץ אלונים"></span>' +
        '<span class="brand-text"><strong>ועדת החינוך</strong><span>קיבוץ אלונים</span></span></a>' +
      '<div class="search" role="search">' +
        '<label class="search-field">' + icon('search') +
          '<span class="sr-only">חיפוש במערכת</span>' +
          '<input id="global-search" type="search" placeholder="חיפוש החלטות, פרוטוקולים, מדיניות ומסמכים…" autocomplete="off" aria-controls="search-results" aria-expanded="false">' +
          '<span class="kbd" aria-hidden="true">/</span>' +
        '</label>' +
        '<div id="search-results" class="dropdown search-results" role="listbox" hidden></div>' +
      '</div>' +
      '<div class="topbar-actions">' +
        '<button class="icon-btn only-mobile" data-action="open-search" aria-label="חיפוש">' + icon('search') + '</button>' +
        (A.config.mode === 'server' ? ''
          : A.config.mode === 'snapshot'
          ? '<span class="demo-pill">עותק לצפייה · ' + esc(A.config.snapshotAt ? A.core.format.dateShort(A.config.snapshotAt.slice(0, 10)) : '') + '</span>'
          : A.ui.dataTools.isReal()
          ? '<button type="button" class="demo-pill is-real" data-action="backup" title="המידע שמור רק בדפדפן הזה. לחיצה – גיבוי לקובץ">' + icon('download', 'icon-sm') + '<span data-backup-pill>נתונים אמיתיים · גיבוי</span></button>'
          : '<span class="demo-pill">נתוני הדגמה</span>') +
        '<div class="menu-wrap">' +
          '<button class="icon-btn" data-action="toggle-menu" data-menu="notif-menu" aria-label="עדכונים" aria-haspopup="true" aria-expanded="false">' + icon('bell') + '<span class="dot" hidden></span></button>' +
          '<div id="notif-menu" class="dropdown notif-menu" hidden></div>' +
        '</div>' +
        '<div class="menu-wrap">' +
          '<button class="profile-btn" data-action="toggle-menu" data-menu="profile-menu" aria-haspopup="true" aria-expanded="false">' +
            A.ui.avatar(u.displayName) +
            '<span class="profile-meta"><strong>' + esc(u.displayName) + '</strong><span>' + esc(u.title) + '</span></span>' +
            icon('chevronDown', 'icon-sm chev') +
          '</button>' +
          '<div id="profile-menu" class="dropdown" hidden></div>' +
        '</div>' +
      '</div>';
    renderProfileMenu();
    refreshNotifications();
  }

  function renderProfileMenu() {
    const u = session.currentUser();
    const real = A.ui.dataTools.isReal();
    const demoUsers = session.users().filter((x) => x.id === 'u1' || x.id === 'u2');
    const item = (action, ic, label, sub) => '<button class="dropdown-item" data-action="' + action + '">' + icon(ic) + '<span>' + esc(label) +
      (sub ? '<small class="dropdown-sub">' + esc(sub) + '</small>' : '') + '</span></button>';
    $('#profile-menu').innerHTML =
      '<div class="dropdown-head"><div><div>' + esc(u.displayName) + '</div><div class="muted" style="font-size:13px;font-weight:400">' + esc(A.domain.ROLES[u.role].label) + '</div></div></div>' +
      '<div class="dropdown-sep"></div>' +
      (A.config.mode === 'server'
        ? (session.can('users.manage')
            ? item('backup', 'download', 'גיבוי לקובץ', 'עותק של כל המידע, לשמירה ב-Google Drive') +
              item('viewer-copy', 'file', 'קובץ לצפייה לנציגים', 'קובץ HTML אחד, לצפייה בלבד')
            : '') +
          item('change-password', 'shield', 'החלפת סיסמה')
        : A.config.mode === 'snapshot'
        ? '<div class="dropdown-section">עותק שהיו״ר הפיקה לצפייה. אפשר לעיין בכל התוכן; שינויים והערות לא נשמרים. הערות – ישירות ליו״ר.</div>'
        : real
        ? '<div class="dropdown-section">נתונים אמיתיים · שמורים במחשב זה</div>' +
          item('viewer-copy', 'file', 'קובץ לצפייה לנציגים', 'קובץ HTML אחד עם כל המידע, לצפייה בלבד') +
          item('backup', 'download', 'גיבוי לקובץ', 'גיבוי אחרון: ' + A.ui.dataTools.status().lastBackupText) +
          item('add-materials', 'plus', 'הוספת חומרים מקובץ') +
          item('restore', 'archive', 'שחזור מגיבוי')
        : '<div class="dropdown-section">מצב הדגמה · צפייה כ…</div>' +
          demoUsers.map((x) => '<button class="dropdown-item' + (x.id === u.id ? ' is-selected' : '') + '" data-action="switch-user" data-user="' + x.id + '">' +
            icon(x.role === 'chair' ? 'shield' : 'eye') + '<span>' + esc(x.role === 'chair' ? 'יו״ר הוועדה' : 'חבר/ת ועדה') + ' <span class="muted">(' + esc(x.displayName) + ')</span></span>' +
            (x.id === u.id ? icon('check', 'icon-sm check') : '') + '</button>').join('') +
          '<div class="dropdown-sep"></div>' +
          item('start-real', 'plus', 'התחלה עם נתונים אמיתיים') +
          item('add-materials', 'plus', 'הוספת חומרים מקובץ', 'קודם צריך "התחלה עם נתונים אמיתיים"') +
          item('restore', 'archive', 'שחזור מגיבוי') +
          item('reset-demo', 'x', 'איפוס נתוני ההדגמה')) +
      '<div class="dropdown-sep"></div>' +
      item('logout', 'logout', 'התנתקות');
  }

  async function refreshNotifications() {
    const items = await A.services.notifications.list();
    const unread = items.filter((n) => n.unread).length;
    const btn = $('[data-menu="notif-menu"]');
    if (!btn) return;
    $('.dot', btn).hidden = unread === 0;
    btn.setAttribute('aria-label', unread ? 'עדכונים, ' + unread + ' חדשים' : 'עדכונים');
    $('#notif-menu').innerHTML =
      '<div class="dropdown-head"><span>עדכונים במערכת</span>' + (unread ? '<button class="btn-ghost card-link" data-action="mark-read">סימון כנקרא</button>' : '') + '</div>' +
      items.map((n) => '<a class="dropdown-item notif-item' + (n.unread ? ' is-unread' : '') + '" href="' + esc(n.href) + '">' + icon('bell') +
        '<span class="notif-body"><strong>' + esc(n.text) + '</strong><small>' + esc(n.when) + '</small></span></a>').join('');
  }

  /* ---------- Menus ---------- */
  function closeMenus(except) {
    document.querySelectorAll('[data-action="toggle-menu"]').forEach((b) => {
      if (b.dataset.menu === except) return;
      b.setAttribute('aria-expanded', 'false');
      $('#' + b.dataset.menu).hidden = true;
    });
  }
  function closeSearch() {
    const r = $('#search-results'); if (r) r.hidden = true;
    const i = $('#global-search'); if (i) i.setAttribute('aria-expanded', 'false');
    app().classList.remove('search-open');
  }
  const closeNav = () => { app().classList.remove('nav-open'); const b = $('[data-action="toggle-nav"]'); if (b) b.setAttribute('aria-expanded', 'false'); };

  /* ---------- Search ---------- */
  function highlight(text, q) {
    const safe = esc(text);
    const term = q.trim();
    if (!term) return safe;
    const i = text.toLowerCase().indexOf(term.toLowerCase());
    if (i < 0) return safe;
    return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + term.length)) + '</mark>' + esc(text.slice(i + term.length));
  }
  const runSearch = debounce(async (q) => {
    const box = $('#search-results');
    const input = $('#global-search');
    if (q.trim().length < 2) { box.hidden = true; input.setAttribute('aria-expanded', 'false'); return; }
    const groups = await A.services.search.query(q);
    box.innerHTML = groups.length
      ? groups.map((g) => '<div class="dropdown-section">' + esc(g.label) + ' · ' + g.items.length + '</div>' +
          g.items.slice(0, 4).map((it) => '<a class="dropdown-item" role="option" href="' + esc(it.href) + '">' + icon(g.icon) +
            '<span class="result-text"><strong>' + highlight(it.title, q) + '</strong><small>' + esc(it.meta) + '</small></span></a>').join('')).join('') +
        '<div class="search-foot">חיפוש לפי מילות מפתח · חיפוש בשפה טבעית יתווסף בשלב מאוחר יותר</div>'
      : '<div class="search-empty">לא נמצאו תוצאות עבור "' + esc(q) + '"</div>';
    box.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  }, 140);

  /* ---------- Events ---------- */
  function bindEvents() {
    document.addEventListener('click', async (e) => {
      const t = e.target.closest('[data-action]');
      const action = t && t.dataset.action;

      if (!e.target.closest('.menu-wrap')) closeMenus();
      if (!e.target.closest('.search') && action !== 'open-search') closeSearch();

      if (!t) {
        if (e.target.closest('#sidebar a')) closeNav();
        return;
      }
      switch (action) {
        case 'toggle-nav': {
          const open = !app().classList.contains('nav-open');
          app().classList.toggle('nav-open', open);
          t.setAttribute('aria-expanded', String(open));
          break;
        }
        case 'collapse':
          store.set({ sidebarCollapsed: !store.get().sidebarCollapsed });
          break;
        case 'toggle-menu': {
          const menu = $('#' + t.dataset.menu);
          const open = menu.hidden;
          closeMenus(t.dataset.menu);
          menu.hidden = !open;
          t.setAttribute('aria-expanded', String(open));
          break;
        }
        case 'open-search':
          app().classList.add('search-open');
          $('#global-search').focus();
          break;
        case 'switch-user':
          if (t.dataset.user !== store.get().currentUserId) {
            session.switchTo(t.dataset.user);
            A.ui.toast('מוצג כעת כ' + (session.currentUser().role === 'chair' ? 'יו״ר הוועדה' : 'חבר/ת ועדה'));
          }
          closeMenus();
          break;
        case 'mark-read':
          e.preventDefault();
          await A.services.notifications.markAllRead();
          refreshNotifications();
          break;
        case 'reset-demo': closeMenus(); A.ui.dataTools.resetDemo(); break;
        case 'backup': closeMenus(); A.ui.dataTools.backup(); break;
        case 'restore': closeMenus(); A.ui.dataTools.restore(); break;
        case 'add-materials': closeMenus(); A.ui.dataTools.addMaterials(); break;
        case 'viewer-copy': closeMenus(); A.ui.dataTools.viewerCopy(); break;
        case 'start-real': closeMenus(); A.ui.dataTools.startReal(); break;
        case 'change-password': closeMenus(); A.pages.auth.changePassword(false); break;
        case 'logout':
          closeMenus();
          if (A.config.mode === 'server') {
            try { await A.repos.server.logout(); } catch (err) { /* ignore */ }
            location.hash = '#/home';
            location.reload();
          } else A.ui.toast('התנתקות זמינה באתר, אחרי התחברות', 'info');
          break;
        case 'soon':
          e.preventDefault();
          A.ui.toast(t.dataset.msg || 'הפעולה תיבנה בשלב הבא', 'info');
          break;
      }
      /* knowledge group: in collapsed/desktop, clicking navigates; also toggles open state */
      if (t.dataset.group) store.set({ knowledgeOpen: true });
    });

    document.addEventListener('input', (e) => { if (e.target.id === 'global-search') runSearch(e.target.value); });
    document.addEventListener('focusin', (e) => { if (e.target.id === 'global-search' && e.target.value.trim().length >= 2) runSearch(e.target.value); });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { closeMenus(); closeSearch(); closeNav(); }
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
      if (e.key === '/' && !typing) { e.preventDefault(); app().classList.add('search-open'); $('#global-search').focus(); }
    });

    $('#scrim').addEventListener('click', closeNav);
  }

  function applyCollapsed() { app().classList.toggle('is-collapsed', !!store.get().sidebarCollapsed); }

  A.layout.shell = {
    init() {
      renderTopbar();
      renderSidebar();
      applyCollapsed();
      bindEvents();
      A.core.router.onChange(() => { closeMenus(); closeSearch(); closeNav(); renderSidebar(); refreshNotifications(); refreshBackupPill(); });
      /* במצב נתונים אמיתיים: סימון כשיש שינויים שלא גובו */
      const refreshBackupPill = () => {
        const pill = $('.demo-pill.is-real');
        if (!pill) return;
        const st = A.ui.dataTools.status();
        pill.classList.toggle('needs-backup', st.needsBackup);
        pill.querySelector('[data-backup-pill]').textContent = st.needsBackup ? 'יש שינויים שלא גובו · גיבוי'
          : st.lastBackupAt ? 'נתונים אמיתיים · גובה' : 'נתונים אמיתיים · גיבוי';
        if ($('#profile-menu').hidden) renderProfileMenu();
      };
      document.addEventListener('alonim:backup', refreshBackupPill);
      document.addEventListener('click', () => setTimeout(refreshBackupPill, 400));
      refreshBackupPill();
      store.subscribe((s, patch) => {
        if ('sidebarCollapsed' in patch) { applyCollapsed(); renderSidebar(); }
        if ('currentUserId' in patch) {
          renderTopbar(); renderSidebar();
          /* מסך ניהול אינו זמין לחבר ועדה */
          if (A.core.router.current() === '/admin' && !session.can('users.manage')) location.hash = '#/home';
          else A.core.router.refresh();
        }
      });
    }
  };
})(window.Alonim);
