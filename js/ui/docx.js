/* ==========================================================
   ייצוא פרוטוקול לקובץ Word אמיתי (.docx) לפי תבנית הפרוטוקול של הוועדה.
   העיצוב מגיע מ-docx-template.js; כאן רק ממלאים את התוכן ואורזים לקובץ.
   ========================================================== */
(function (A) {
  'use strict';

  /* ---------- אריזת ZIP פשוטה (ללא דחיסה) ---------- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (u8) => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const b64 = (s) => { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };

  function zip(files) {
    const enc = new TextEncoder();
    const chunks = [], central = [];
    let offset = 0;
    const now = new Date();
    const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    files.forEach(({ name, data }) => {
      const nameU = enc.encode(name);
      const crc = crc32(data);
      const local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(6, 0x0800, true); local.setUint16(8, 0, true);
      local.setUint16(10, dosTime, true); local.setUint16(12, dosDate, true); local.setUint32(14, crc, true);
      local.setUint32(18, data.length, true); local.setUint32(22, data.length, true); local.setUint16(26, nameU.length, true); local.setUint16(28, 0, true);
      chunks.push(new Uint8Array(local.buffer), nameU, data);
      const cen = new DataView(new ArrayBuffer(46));
      cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x0800, true); cen.setUint16(10, 0, true);
      cen.setUint16(12, dosTime, true); cen.setUint16(14, dosDate, true); cen.setUint32(16, crc, true);
      cen.setUint32(20, data.length, true); cen.setUint32(24, data.length, true); cen.setUint16(28, nameU.length, true);
      cen.setUint16(30, 0, true); cen.setUint16(32, 0, true); cen.setUint16(34, 0, true); cen.setUint16(36, 0, true); cen.setUint32(38, 0, true); cen.setUint32(42, offset, true);
      central.push(new Uint8Array(cen.buffer), nameU);
      offset += 30 + nameU.length + data.length;
    });
    const cenSize = central.reduce((s, c) => s + c.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, cenSize, true); end.setUint32(16, offset, true);
    return new Blob(chunks.concat(central, [new Uint8Array(end.buffer)]), { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }

  /* ---------- בניית המסמך ---------- */
  const x = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[⁦-⁩]/g, '');
  const run = (rPr, text) => '<w:r>' + rPr + '<w:t xml:space="preserve">' + x(text) + '</w:t></w:r>';
  const P = (k, text, boldPrefix) => '<w:p>' + k.pPr + (boldPrefix ? run(k.rPrB, boldPrefix) + run(k.rPr, ' ' + text) : (text ? run(k.rPr, text) : '')) + '</w:p>';
  /* "כותרת: המשך" – החלק שלפני הנקודתיים מודגש, כמו בתבנית */
  const splitLabel = (t) => { const i = t.indexOf(':'); return i > 0 && i < 45 && i < t.length - 1 ? [t.slice(0, i + 1), t.slice(i + 1).trim()] : null; };

  function bodyXml(text, K) {
    const out = [];
    /* noteMode: 'pending' = נכתב "להמשך:" לבד, והתבליט הבא יוצג איתו בשורה אחת (כמו בתבנית) */
    let noteMode = false;
    const flushPending = () => { if (noteMode === 'pending') out.push('<w:p>' + K.note.pPr + run(K.note.rPrB, 'להמשך:') + '</w:p>'); noteMode = false; };
    String(text || '').split('\n').forEach((raw) => {
      const l = raw.trim();
      if (!l) { flushPending(); return; }
      const m = l.match(/^[-•]\s+(.*)$/);
      if (m) {
        if (noteMode === 'pending') { out.push(P(K.note, m[1], 'להמשך:')); noteMode = true; return; }
        if (noteMode) { out.push(P(K.note, m[1])); return; }
        const sl = splitLabel(m[1]);
        out.push(sl ? P(K.bullet, sl[1], sl[0]) : P(K.bullet, m[1]));
        return;
      }
      flushPending();
      if (/^להמשך\s*:/.test(l)) {
        const rest = l.replace(/^להמשך\s*:\s*/, '');
        if (rest) { out.push(P(K.note, rest, 'להמשך:')); return; }
        noteMode = 'pending';
        return;
      }
      out.push(P(K.para, l));
    });
    flushPending();
    return out.join('');
  }

  function protocolDocx(p, metaLine) {
    const T = A.docxTemplate;
    if (!T) throw new Error('תבנית ה-Word לא נטענה');
    const K = T.kinds;
    const F = A.core.format;
    const number = p.number || '';
    /* פנימי: מסומן "לשימוש הוועדה בלבד". ציבורי: כותרת רגילה, להפצה בקהילה */
    const internal = p.kind !== 'public';
    const title = 'פרוטוקול ישיבת ועדת חינוך' + (internal ? ' – פנימי' : '');
    const meta = metaLine + (internal ? ' · לשימוש הוועדה בלבד' : '');
    let body = T.header.replace('{{TITLE}}', x(title)).replace('{{META}}', x(meta)).replace('{{NUMBER}}', x(number)) + (T.spacer || '');
    body += T.people.replace('{{ATTENDEES}}', x(p.attendees || '—')).replace('{{ABSENTEES}}', x(p.absentees || '—'));
    body += P(K.h2, 'נושאים לדיון');
    (p.sections || []).forEach((s, i) => {
      body += P(K.h3, (i + 1) + '. ' + (s.heading || ''));
      body += bodyXml(s.body, K);
      if (s.decision) {
        if (s.vote) body += P(K.para, s.vote, 'תוצאת ההצבעה:');
        body += '<w:p>' + K.decision.pPr + '</w:p>';
        body += '<w:p>' + K.decisionLabel.pPr + run(K.decisionLabel.rPrB, 'החלטה:') + '</w:p>';
        String(s.decision).split('\n').filter((l) => l.trim()).forEach((l) => { body += P(K.decision, l.trim()); });
        body += '<w:p>' + K.decision.pPr + '</w:p>';
      }
    });
    const tasks = (p.tasks || []).filter((t) => t.task);
    if (tasks.length) {
      body += P(K.h2, 'משימות להמשך');
      body += T.tasks.prefix + T.tasks.headerRow +
        tasks.map((t) => T.tasks.rowTpl.replace('{{C0}}', x(t.task)).replace('{{C1}}', x(t.owner || '')).replace('{{C2}}', x(t.due ? F.dateShort(t.due) : ''))).join('') +
        T.tasks.suffix;
    }
    body += (T.spacer || '') + P(K.footer, 'ועדת חינוך | קיבוץ אלונים' + (number ? ' · פרוטוקול ' + (internal ? 'פנימי ' : '') + number : ''));
    const docXml = T.head + body + T.sectPr + '</w:body></w:document>';

    const enc = new TextEncoder();
    const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const core = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
      '<dc:title>' + x(p.title) + '</dc:title><dc:creator>ועדת החינוך – קיבוץ אלונים</dc:creator><cp:lastModifiedBy>ועדת החינוך – קיבוץ אלונים</cp:lastModifiedBy>' +
      '<dcterms:created xsi:type="dcterms:W3CDTF">' + now + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + now + '</dcterms:modified></cp:coreProperties>';
    const files = [{ name: '[Content_Types].xml', data: enc.encode(T.parts['[Content_Types].xml']) }];
    Object.keys(T.parts).filter((n) => n !== '[Content_Types].xml').forEach((n) => files.push({ name: n, data: enc.encode(T.parts[n]) }));
    files.push({ name: 'docProps/core.xml', data: enc.encode(core) });
    files.push({ name: 'word/document.xml', data: enc.encode(docXml) });
    Object.keys(T.binary).forEach((n) => files.push({ name: n, data: b64(T.binary[n]) }));
    return zip(files);
  }

  A.ui.docx = { protocolDocx };
})(window.Alonim);
