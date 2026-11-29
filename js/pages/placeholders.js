/* ==========================================================
   מסכים בפיתוח – שלד בלבד. כל מסך יוחלף במימוש מלא בשלבו.
   ========================================================== */
(function (A) {
  'use strict';
  const { esc } = A.core.util;
  const { icon } = A.ui;

  const SCREENS = {
  };

  function render(def) {
    return async (el) => {
      el.innerHTML = '<div class="page"><header class="page-head"><div><p class="eyebrow">' + (def.parent ? esc(def.parent) : 'ועדת החינוך') + '</p><h1 class="page-title">' + esc(def.title) + '</h1><p class="page-sub">' + esc(def.desc) + '</p></div></header>' +
        '<article class="card placeholder"><div class="stage-tag">' + A.ui.badge('בפיתוח · שלב ' + def.stage + ' בתוכנית', 'attention') + '</div>' +
        '<h2 class="card-title" style="margin-bottom:12px">מה יכלול המסך</h2>' +
        '<ul class="feature-list">' + def.features.map((f) => '<li>' + icon('check') + '<span>' + esc(f) + '</span></li>').join('') + '</ul>' +
        '<p class="card-foot">המסך יעוצב לפי השפה העיצובית של מסך הבית, לאחר אישורה.</p></article></div>';
    };
  }

  A.pages.placeholders = Object.keys(SCREENS).map((path) => {
    const def = SCREENS[path];
    if (path.startsWith('/knowledge/')) def.parent = 'מרכז ידע';
    return { path, title: def.title, render: render(def) };
  });

  A.pages.notFound = {
    title: 'הדף לא נמצא',
    async render(el) {
      el.innerHTML = '<div class="page"><div class="card">' + A.ui.empty('alert', 'הדף שחיפשת לא נמצא', 'ייתכן שהקישור שגוי.') +
        '<div style="text-align:center"><a class="btn btn-secondary" href="#/home">חזרה לדף הבית</a></div></div></div>';
    }
  };

  A.pages.forbidden = {
    title: 'אין הרשאה',
    async render(el) {
      el.innerHTML = '<div class="page"><div class="card">' + A.ui.empty('shield', 'אין לך הרשאה לצפות במסך זה', 'המסך זמין למנהלת המערכת בלבד.') +
        '<div style="text-align:center"><a class="btn btn-secondary" href="#/home">חזרה לדף הבית</a></div></div></div>';
    }
  };
})(window.Alonim);
