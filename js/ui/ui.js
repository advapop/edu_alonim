/* ==========================================================
   UI kit – אייקונים קוויים, רכיבים, גרפים, הודעות
   רכיבים מחזירים מחרוזות HTML; כל טקסט דינמי עובר esc().
   ========================================================== */
(function (A) {
  'use strict';
  const { esc } = A.core.util;

  /* ---------- Outline icons (24x24, stroke) ---------- */
  const P = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9v11a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9"/>',
    calendar: '<rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M16 2.5v4M8 2.5v4M3 10h18"/>',
    scale: '<path d="M12 3v18M7 21h10"/><path d="M4 7h16"/><path d="m4 7-2.5 7a3.5 3.5 0 0 0 5 0L4 7Z"/><path d="m20 7-2.5 7a3.5 3.5 0 0 0 5 0L20 7Z"/>',
    book: '<path d="M2.5 4h6a3.5 3.5 0 0 1 3.5 3.5V20a2.5 2.5 0 0 0-2.5-2.5h-7Z"/><path d="M21.5 4h-6A3.5 3.5 0 0 0 12 7.5V20a2.5 2.5 0 0 1 2.5-2.5h7Z"/>',
    gantt: '<path d="M3 3v18h18"/><path d="M7 7h7M10 12h8M7 17h5"/>',
    chart: '<path d="M3 3v18h18"/><path d="M8 17v-4M13 17V8M18 17v-7"/>',
    shield: '<path d="M12 21.5s8-3.5 8-10V5l-8-2.5L4 5v6.5c0 6.5 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.5-4.5"/>',
    bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6.5 2.5 8 2.5 8h-17S6 15.5 6 9"/><path d="M10.3 20.5a2 2 0 0 0 3.4 0"/>',
    menu: '<path d="M4 6.5h16M4 12h16M4 17.5h16"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    chevronLeft: '<path d="m15 18-6-6 6-6"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    chevronUp: '<path d="m18 15-6-6-6 6"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6"/><path d="M6 7l1 12.5a2 2 0 0 0 2 1.5h6a2 2 0 0 0 2-1.5L18 7M9 7V4.5h6V7"/>',
    download: '<path d="M12 3.5v12M7 11l5 5 5-5"/><path d="M4 20.5h16"/>',
    send: '<path d="M21 3 10 14"/><path d="M21 3 14.5 21l-4.5-7-7-4.5Z"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/>',
    file: '<path d="M14 2.5H6.5a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8Z"/><path d="M14 2.5V8h5.5M8.5 13h7M8.5 17h5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    pin: '<path d="M19.5 10c0 5.5-7.5 11.5-7.5 11.5S4.5 15.5 4.5 10a7.5 7.5 0 0 1 15 0Z"/><circle cx="12" cy="10" r="2.5"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14a6.5 6.5 0 0 1 3.5 6"/>',
    message: '<path d="M20.5 14.5a2 2 0 0 1-2 2H8l-4.5 4V5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2Z"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5M12 16.3v.2"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    folder: '<path d="M3 6.5a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
    archive: '<rect x="2.5" y="3.5" width="19" height="5" rx="1"/><path d="M4.5 8.5V19a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8.5M10 12.5h4"/>',
    layers: '<path d="m12 2.5 9.5 5-9.5 5-9.5-5Z"/><path d="m2.5 12 9.5 5 9.5-5M2.5 16.5l9.5 5 9.5-5"/>',
    clipboard: '<rect x="8" y="2.5" width="8" height="4" rx="1"/><path d="M16 4.5h2a2 2 0 0 1 2 2V19.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2h2M9 12h6M9 16h4"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    panel: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M15 3v18"/><path d="m9 10 2 2-2 2"/>',
    logout: '<path d="M9 21H5.5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2H9"/><path d="m16 17 5-5-5-5M21 12H9"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.7v.2"/>'
  };
  const icon = (name, cls) => '<svg class="icon ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (P[name] || P.info) + '</svg>';

  /* geometric logo mark */
  const logo = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 18.5 12 5l8 13.5" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M8.2 18.5h7.6" stroke="#F5C5AA" stroke-width="2.2" stroke-linecap="round"/></svg>';

  /* ---------- components ---------- */
  const badge = (label, tone, plain) => '<span class="badge badge-' + (tone || 'neutral') + (plain ? ' badge-plain' : '') + '">' + esc(label) + '</span>';

  const cardHead = ({ icon: ic, title, subtitle, link }) =>
    '<div class="card-head"><div class="card-title-wrap">' +
      (ic ? '<span class="card-icon">' + icon(ic) + '</span>' : '') +
      '<div><h2 class="card-title">' + esc(title) + '</h2>' + (subtitle ? '<p class="card-subtitle">' + esc(subtitle) + '</p>' : '') + '</div>' +
    '</div>' +
    (link ? '<a class="card-link" href="' + esc(link.href) + '">' + esc(link.label) + icon('chevronLeft', 'icon-sm') + '</a>' : '') +
    '</div>';

  const progress = (pct, attention) => '<div class="progress' + (attention ? ' is-attention' : '') + '" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100"><span style="width:' + pct + '%"></span></div>';

  const avatar = (name, small) => '<span class="avatar' + (small ? ' avatar-sm' : '') + '" aria-hidden="true">' + esc(A.core.format.initials(name)) + '</span>';

  const empty = (ic, title, text) => '<div class="empty"><span class="card-icon">' + icon(ic) + '</span><strong>' + esc(title) + '</strong>' + (text ? '<span>' + esc(text) + '</span>' : '') + '</div>';

  /* ---------- charts ---------- */
  function donut(segments, center) {
    const size = 156, stroke = 18, r = (size - stroke) / 2, C = 2 * Math.PI * r;
    const total = segments.reduce((s, x) => s + x.value, 0) || 1;
    const gap = segments.filter((s) => s.value > 0).length > 1 ? 3 : 0;
    let acc = 0;
    const arcs = segments.filter((s) => s.value > 0).map((s) => {
      const len = (s.value / total) * C;
      const el = '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="' + s.color + '" stroke-width="' + stroke +
        '" stroke-dasharray="' + Math.max(len - gap, 0.1) + ' ' + C + '" stroke-dashoffset="' + -acc + '"><title>' + esc(s.label + ': ' + s.value) + '</title></circle>';
      acc += len;
      return el;
    }).join('');
    return '<div class="donut"><svg viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="' + esc(segments.map((s) => s.label + ' ' + s.value).join(', ')) + '">' + arcs + '</svg>' +
      '<div class="donut-center"><strong class="num">' + esc(center.value) + '</strong><span>' + esc(center.label) + '</span></div></div>';
  }

  function columns(items) {
    const max = Math.max(1, ...items.map((i) => i.count));
    const top = max;
    const linked = items.some((i) => i.href);
    return '<div class="col-chart"><div class="col-plot"' + (linked ? '' : ' role="img" aria-label="' + esc(items.map((i) => i.name + ' ' + i.count).join(', ')) + '"') + '>' +
      items.map((i) => {
        const inner = '<span class="col-val num">' + i.count + '</span><span class="col-bar" style="height:' + (i.count / top) * 82 + '%"></span>';
        return i.href
          ? '<a class="col" href="' + esc(i.href) + '" title="' + esc(i.name + ': ' + i.count) + '" aria-label="' + esc(i.name + ': ' + i.count + ' החלטות') + '">' + inner + '</a>'
          : '<div class="col" title="' + esc(i.name + ': ' + i.count) + '">' + inner + '</div>';
      }).join('') +
      '</div><div class="col-labels">' + items.map((i) => '<span>' + esc(i.name) + '</span>').join('') + '</div></div>';
  }

  /* ---------- toast ---------- */
  function toast(message, type) {
    const t = type || 'success';
    const host = document.getElementById('toasts');
    const el = document.createElement('div');
    el.className = 'toast toast-' + t;
    el.setAttribute('role', t === 'error' ? 'alert' : 'status');
    el.innerHTML = icon(t === 'error' ? 'alert' : t === 'info' ? 'info' : 'checkCircle') + '<span>' + esc(message) + '</span>';
    host.appendChild(el);
    setTimeout(() => { el.classList.add('is-leaving'); setTimeout(() => el.remove(), 220); }, 3200);
  }

  /* טקסט חופשי עם עיצוב בסיסי: שורה שמתחילה ב"- " או "• " = תבליט,
     שורה קצרה שמסתיימת בנקודתיים = כותרת משנה, שאר השורות = פסקאות */
  function richText(text) {
    const lines = String(text || '').split('\n');
    let html = '', list = [];
    const flush = () => { if (list.length) { html += '<ul class="rt-list">' + list.map((l) => '<li>' + esc(l) + '</li>').join('') + '</ul>'; list = []; } };
    lines.forEach((raw) => {
      const l = raw.trim();
      if (!l) { flush(); return; }
      const m = l.match(/^[-•]\s+(.*)$/);
      if (m) { list.push(m[1]); return; }
      flush();
      html += (l.length <= 80 && /:$/.test(l)) ? '<p class="rt-label"><strong>' + esc(l) + '</strong></p>' : '<p>' + esc(l) + '</p>';
    });
    flush();
    return html;
  }

  Object.assign(A.ui, { icon, logo, badge, cardHead, progress, avatar, empty, donut, columns, toast, richText });
})(window.Alonim);
