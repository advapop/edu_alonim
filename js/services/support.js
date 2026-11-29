/* ==========================================================
   Service helpers – משותפים לכל שירותי הכתיבה
   בדיקת הרשאה, שגיאות אימות, חותמת זמן, רישום פעילות והתראה פנימית.
   בגרסת השרת: ההרשאה תיבדק בשרת וה-audit log יירשם שם.
   ========================================================== */
(function (A) {
  'use strict';
  const pad = (n) => String(n).padStart(2, '0');

  A.services.support = {
    pad,
    isoDate: (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()),
    /* תאריך ההדגמה + השעה הנוכחית */
    nowStamp() { const t = new Date(); return A.config.demoToday + 'T' + pad(t.getHours()) + ':' + pad(t.getMinutes()) + ':' + pad(t.getSeconds()); },
    /* רבעוני שנת הפעילות (ספטמבר–ספטמבר) */
    quarters() {
      const F = A.core.format;
      const s = F.parse(A.config.workYear.start);
      return [0, 1, 2, 3].map((i) => {
        const from = new Date(s.getFullYear(), s.getMonth() + i * 3, 1);
        const to = new Date(s.getFullYear(), s.getMonth() + i * 3 + 3, 0);
        return { id: 'q' + (i + 1), short: 'רבעון ' + (i + 1), label: 'רבעון ' + (i + 1) + ' · ' + F.monthShort(from) + '–' + F.monthShort(to) + ' ' + to.getFullYear(), from: this.isoDate(from), to: this.isoDate(to) };
      });
    },
    newId: (prefix) => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    ensure(action) {
      if (!A.services.session.can(action)) throw Object.assign(new Error('אין לך הרשאה לבצע פעולה זו'), { code: 'FORBIDDEN' });
    },
    validationError: (errors) => Object.assign(new Error('יש לתקן את השדות המסומנים'), { code: 'VALIDATION', errors }),
    async logActivity(type, action, refId) {
      await A.repos.activity.create({ type, action, refId, userId: A.services.session.currentUser().id, at: this.nowStamp() });
    },
    /* עדכון פנימי בלבד – ללא תוכן רגיש וללא שליחה חיצונית (סעיף 16) */
    async notify(text, href) {
      await A.repos.notifications.create({ text, href, at: this.nowStamp() });
    }
  };
})(window.Alonim);
