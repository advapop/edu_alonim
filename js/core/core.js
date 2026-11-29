/* ==========================================================
   Core: namespace, config, utilities, formatting, state store
   ========================================================== */
window.Alonim = {
  config: {
    /* 'mock' = במחשב בלבד (הדגמה או נתונים אמיתיים בדפדפן) · 'api' = שרת מאובטח עם התחברות.
       באתר (Vercel) המערכת עובדת אוטומטית מול השרת. קובץ index.html מקומי – במחשב בלבד. */
    dataSource: (/^https?:$/.test(location.protocol) && (!/^(localhost|127\.0\.0\.1)$/.test(location.hostname) || location.port === '5180')) ? 'api' : 'mock',
    apiBaseUrl: '/api',
    /* תאריך "היום" בפרוטוטייפ, כדי שנתוני הדמה יישארו עקביים */
    demoToday: '2026-11-27',
    /* planApprovedAt: מועד אישור התוכנית המקורית. משימה שנוצרה אחריו מסומנת "נוספה במהלך השנה" */
    workYear: { start: '2026-09-01', end: '2027-08-31', label: 'ספט׳ 2026 – ספט׳ 2027', planApprovedAt: '2026-09-15' }
  },
  core: {}, domain: {}, data: {}, repos: {}, services: {}, ui: {}, layout: {}, pages: {}
};

(function (A) {
  'use strict';

  /* ---------- util ---------- */
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  const storage = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); }
      catch (e) { return fallback; }
    },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; } },
    remove(key) { try { localStorage.removeItem(key); } catch (e) { /* ignore */ } }
  };
  A.core.util = { esc, clone, debounce, storage };

  /* ---------- clock ---------- */
  A.core.clock = {
    today() { return new Date(A.config.demoToday + 'T09:00:00'); }
  };

  /* ---------- format (he-IL) ---------- */
  const parse = (iso) => (iso instanceof Date ? iso : new Date(iso.length === 10 ? iso + 'T00:00:00' : iso));
  const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const DAY = 86400000;
  A.core.format = {
    parse,
    /* תאריך חסר מוצג כ"—" במקום לשבור את המסך */
    date: (iso) => (iso ? parse(iso).toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'),
    dateShort: (iso) => { if (!iso) return '—'; const d = parse(iso); return d.getDate() + '.' + (d.getMonth() + 1) + '.' + String(d.getFullYear()).slice(2); },
    dayMonth: (iso) => { const d = parse(iso); return d.getDate() + '.' + (d.getMonth() + 1); },
    weekday: (iso) => parse(iso).toLocaleDateString('he-IL', { weekday: 'long' }),
    month: (iso) => parse(iso).toLocaleDateString('he-IL', { month: 'long' }),
    monthShort: (iso) => parse(iso).toLocaleDateString('he-IL', { month: 'short' }),
    daysBetween: (a, b) => Math.round((startOfDay(parse(b)) - startOfDay(parse(a))) / DAY),
    relative(iso) {
      const n = this.daysBetween(iso, A.core.clock.today());
      if (n === 0) return 'היום';
      if (n === 1) return 'אתמול';
      if (n === 2) return 'שלשום';
      if (n > 2 && n < 7) return 'לפני ' + n + ' ימים';
      if (n >= 7 && n < 14) return 'לפני שבוע';
      return this.dateShort(iso);
    },
    inDays(iso) {
      const n = this.daysBetween(A.core.clock.today(), iso);
      if (n === 0) return 'היום';
      if (n === 1) return 'מחר';
      if (n < 0) return 'עבר';
      return 'בעוד ' + n + ' ימים';
    },
    initials: (name) => name.split(' ').map((p) => p[0]).slice(0, 2).join(''),
    plural: (n, one, many) => (n === 1 ? one : n + ' ' + many)
  };

  /* ---------- store (UI state) ---------- */
  const listeners = new Set();
  const state = {
    currentUserId: storage.get('alonim.userId', 'u1'),
    sidebarCollapsed: storage.get('alonim.sidebarCollapsed', false),
    knowledgeOpen: storage.get('alonim.knowledgeOpen', true),
    readNotifications: storage.get('alonim.readNotifications', [])
  };
  const PERSIST = { currentUserId: 'alonim.userId', sidebarCollapsed: 'alonim.sidebarCollapsed', knowledgeOpen: 'alonim.knowledgeOpen', readNotifications: 'alonim.readNotifications' };
  A.core.store = {
    get: () => state,
    set(patch) {
      Object.assign(state, patch);
      Object.keys(patch).forEach((k) => { if (PERSIST[k]) storage.set(PERSIST[k], state[k]); });
      listeners.forEach((fn) => fn(state, patch));
    },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  };
})(window.Alonim);
