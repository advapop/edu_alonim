/* ==========================================================
   בונה את תבנית ה-Word של הפרוטוקול מקובץ docx לדוגמה.
   שומר את העיצוב (סגנונות, טבלאות, לוגו, תבליטים) ומחליף כל טקסט אמיתי
   בסימני מקום – כך שלקוד לא נכנס תוכן של פרוטוקול אמיתי.
   הרצה:  node tools/build-docx-template.js <תיקייה עם ה-docx כשהוא פרוש>
   התוצאה: js/ui/docx-template.js
   ========================================================== */
'use strict';
const fs = require('fs');
const path = require('path');

const src = path.resolve(process.argv[2] || '');
const root = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(src, p), 'utf8');

const doc = read('word/document.xml');
const head = doc.slice(0, doc.indexOf('<w:body>') + '<w:body>'.length);
const body = doc.slice(head.length, doc.indexOf('</w:body>'));

/* פירוק הגוף לרכיבים עליונים: פסקאות, טבלאות, הגדרות עמוד */
const items = [];
{ let depth = 0, start = 0; const re = /<(\/?)(w:p|w:tbl|w:sectPr)\b[^>]*?(\/?)>/g; let m;
  while ((m = re.exec(body))) {
    if (m[3] === '/') { if (depth === 0) items.push(body.slice(m.index, re.lastIndex)); continue; }
    if (!m[1]) { if (depth === 0) start = m.index; depth++; } else { depth--; if (depth === 0) items.push(body.slice(start, re.lastIndex)); }
  } }
const style = (x) => (x.match(/<w:pStyle w:val="([^"]+)"/) || [])[1] || '';
const texts = (x) => (x.match(/<w:t(?: [^>]*)?>[^<]*<\/w:t>/g) || []).map((t) => t.replace(/<[^>]+>/g, ''));
const find = (pred, what) => { const it = items.find(pred); if (!it) throw new Error('לא נמצא בתבנית: ' + what); return it; };

const pPrOf = (x) => (x.match(/<w:pPr>[\s\S]*?<\/w:pPr>/) || [''])[0];
const runs = (x) => x.match(/<w:r(?: [^>]*)?>[\s\S]*?<\/w:r>/g) || [];
const rPrOf = (r) => (r.match(/<w:rPr>[\s\S]*?<\/w:rPr>/) || [''])[0];
const isBold = (r) => /<w:b\/>/.test(rPrOf(r));
function kind(x) {
  const rs = runs(x);
  const normal = rs.find((r) => !isBold(r)) || rs[0] || '';
  const bold = rs.find(isBold) || '';
  return { pPr: pPrOf(x), rPr: rPrOf(normal), rPrB: bold ? rPrOf(bold) : rPrOf(normal).replace('<w:rPr>', '<w:rPr><w:b/><w:bCs/>') };
}
/* מחליף את הטקסט ה-n (לפי סדר) בסימן מקום */
function replaceNth(x, map) {
  let i = 0;
  return x.replace(/(<w:t(?: [^>]*)?>)([^<]*)(<\/w:t>)/g, (all, a, t, b) => { i++; return i in map ? a.replace('<w:t>', '<w:t xml:space="preserve">') + map[i] + b : all; });
}

const isTable = (x) => x.startsWith('<w:tbl');
const header = find((x) => isTable(x) && texts(x).includes('מספר פרוטוקול'), 'טבלת הכותרת');
const people = find((x) => isTable(x) && texts(x).some((t) => t.includes('שותפים')), 'טבלת המשתתפים');
const tasks = find((x) => isTable(x) && texts(x).includes('משימה'), 'טבלת המשימות');

/* טבלת משימות: שורת כותרת קבועה + שורה לדוגמה עם סימני מקום לכל תא */
const tPrefix = tasks.slice(0, tasks.indexOf('<w:tr'));
const rows = tasks.match(/<w:tr(?: [^>]*)?>[\s\S]*?<\/w:tr>/g);
const tSuffix = tasks.slice(tasks.lastIndexOf('</w:tr>') + '</w:tr>'.length);
const rowTpl = (() => {
  const row = rows[1];
  let c = 0;
  return row.replace(/<w:tc>[\s\S]*?<\/w:tc>/g, (tc) => {
    const tcPr = (tc.match(/<w:tcPr>[\s\S]*?<\/w:tcPr>/) || [''])[0];
    const p = (tc.match(/<w:p(?: [^>]*)?>[\s\S]*?<\/w:p>/) || [''])[0];
    const r = runs(p)[0] || '';
    return '<w:tc>' + tcPr + '<w:p>' + pPrOf(p) + '<w:r>' + rPrOf(r) + '<w:t xml:space="preserve">{{C' + (c++) + '}}</w:t></w:r></w:p></w:tc>';
  });
})();

const h2 = find((x) => style(x) === '2', 'כותרת 2');
const h3 = find((x) => style(x) === '3', 'כותרת 3');
const para = find((x) => style(x) === 'NormalWeb' && !/<w:numPr>/.test(x) && texts(x).join('').length > 20, 'פסקה');
const bullet = find((x) => /<w:numPr>/.test(x) && runs(x).some(isBold), 'תבליט');
const note = find((x) => style(x) === 'note', 'הערת המשך');
const decision = find((x) => style(x) === 'decision' && texts(x).join('').length > 10, 'תיבת החלטה');
const decisionLabel = find((x) => style(x) === 'decision' && texts(x).join('').includes('החלטה'), 'כותרת החלטה');
const footer = find((x) => texts(x).join('').includes('· פרוטוקול'), 'שורת סיום');
const spacer = items[items.indexOf(header) + 1];
const sectPr = items.find((x) => x.startsWith('<w:sectPr')) || '';

const out = {
  head, sectPr,
  header: replaceNth(header, { 2: '{{TITLE}}', 3: '{{META}}', 5: '{{NUMBER}}' }),
  people: replaceNth(people, { 2: '{{ATTENDEES}}', 4: '{{ABSENTEES}}' }),
  spacer: /<w:t/.test(spacer) && texts(spacer).join('').trim() ? '' : spacer,
  tasks: { prefix: tPrefix, headerRow: rows[0], rowTpl, suffix: tSuffix },
  kinds: { h2: kind(h2), h3: kind(h3), para: kind(para), bullet: kind(bullet), note: kind(note), decision: kind(decision), decisionLabel: kind(decisionLabel), footer: kind(footer) },
  parts: {
    '[Content_Types].xml': read('[Content_Types].xml'),
    '_rels/.rels': read('_rels/.rels'),
    'word/_rels/document.xml.rels': read('word/_rels/document.xml.rels'),
    'word/styles.xml': read('word/styles.xml'),
    'word/numbering.xml': read('word/numbering.xml'),
    'word/settings.xml': read('word/settings.xml'),
    'word/webSettings.xml': read('word/webSettings.xml'),
    'word/fontTable.xml': read('word/fontTable.xml'),
    'word/theme/theme1.xml': read('word/theme/theme1.xml'),
    'docProps/app.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>Microsoft Office Word</Application></Properties>'
  },
  binary: { 'word/media/image1.png': fs.readFileSync(path.join(src, 'word/media/image1.png')).toString('base64') }
};

/* בדיקה: לא נשארו שמות מהפרוטוקול המקורי */
const sample = JSON.stringify({ header: out.header, people: out.people, tasks: out.tasks, kinds: out.kinds });
texts(people).concat(texts(tasks).slice(3)).filter((t) => t.trim().length > 2 && !['משימה', 'אחראי/ת', 'עד תאריך', 'שותפים לישיבה', 'נעדרו'].includes(t.trim()))
  .forEach((t) => { if (sample.includes(t)) throw new Error('נשאר טקסט מקורי בתבנית: ' + t); });

const file = path.join(root, 'js/ui/docx-template.js');
fs.writeFileSync(file, '/* נוצר אוטומטית על ידי tools/build-docx-template.js – לא לערוך ידנית. עיצוב בלבד, בלי תוכן. */\nwindow.Alonim.docxTemplate = ' + JSON.stringify(out) + ';\n', 'utf8');
console.log('docx template:', Math.round(fs.statSync(file).size / 1024) + ' KB');
