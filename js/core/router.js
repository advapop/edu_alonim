/* Hash router – #/path, #/path/:param, #/path?key=value */
(function (A) {
  'use strict';
  const routes = [];
  let fallback = null;
  const listeners = new Set();
  let viewEl = null;

  function parseHash() {
    const raw = location.hash.replace(/^#/, '');
    const [p, qs] = raw.split('?');
    const path = p && p !== '/' ? p : '/home';
    const query = {};
    new URLSearchParams(qs || '').forEach((v, k) => { query[k] = v; });
    return { path, query };
  }

  function match(path) {
    for (const r of routes) {
      const m = path.match(r.re);
      if (m) {
        const params = {};
        r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
        return { def: r.def, params };
      }
    }
    return { def: fallback, params: {} };
  }

  async function resolve() {
    const { path, query } = parseHash();
    const { def, params } = match(path);
    listeners.forEach((fn) => fn(path, def));
    document.title = (def.title ? def.title + ' · ' : '') + 'ועדת החינוך – קיבוץ אלונים';
    viewEl.innerHTML = '';
    try {
      await def.render(viewEl, { path, params, query });
    } catch (err) {
      console.error(err);
      viewEl.innerHTML = '<div class="page"><div class="card empty"><strong>אירעה שגיאה בטעינת המסך</strong><span>נסו לרענן את הדף.</span></div></div>';
      A.ui.toast('אירעה שגיאה בטעינת המסך', 'error');
    }
    window.scrollTo(0, 0);
  }

  A.core.router = {
    add(path, def) {
      if (path === '*') { fallback = def; return this; }
      const keys = (path.match(/:[^/]+/g) || []).map((k) => k.slice(1));
      const re = new RegExp('^' + path.replace(/:[^/]+/g, '([^/]+)') + '$');
      routes.push({ re, keys, def });
      return this;
    },
    onChange(fn) { listeners.add(fn); },
    current: () => parseHash().path,
    refresh: resolve,
    go(hash) { if (location.hash === hash) resolve(); else location.hash = hash; },
    start(el) {
      viewEl = el;
      window.addEventListener('hashchange', resolve);
      resolve();
    }
  };
})(window.Alonim);
