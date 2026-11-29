/* ==========================================================
   בונה את תבנית "קובץ לצפייה לנציגים": כל המערכת כקובץ HTML אחד.
   מריצים אחרי כל שינוי בקוד:   node tools/build-viewer.js
   התוצאה: js/viewer-template.js (קוד בלבד, בלי נתונים).
   הנתונים מוטמעים רק כשהיו״ר מורידה את הקובץ מתוך המערכת.
   ========================================================== */
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const OUT = 'js/viewer-template.js';

let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

/* קבצי CSS מקומיים → <style> */
/* תמונות שה-CSS מפנה אליהן (../img/...) מוטמעות בקובץ, כדי שיעבדו גם בקובץ בודד */
const MIME = { '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml' };
const inlineImages = (css) => css.replace(/url\(['"]?\.\.\/img\/([^'")]+)['"]?\)/g, (_, name) => {
  const file = path.join(root, 'assets/img', name);
  return "url('data:" + (MIME[path.extname(name).toLowerCase()] || 'application/octet-stream') + ';base64,' + fs.readFileSync(file).toString('base64') + "')";
});
html = html.replace(/<link rel="stylesheet" href="(assets\/[^"]+)">/g, (_, href) =>
  '<style>\n' + inlineImages(fs.readFileSync(path.join(root, href), 'utf8')) + '\n</style>');

/* קבצי JS מקומיים → <script>, בלי התבנית עצמה */
let first = true;
html = html.replace(/<script src="(js\/[^"]+)"><\/script>/g, (_, src) => {
  if (src === OUT) return '';
  const code = fs.readFileSync(path.join(root, src), 'utf8').replace(/<\/script/gi, '<\\/script');
  const marker = first ? '<!--ALONIM_SNAPSHOT-->\n' : '';
  first = false;
  return marker + '<script>\n' + code + '\n</script>';
});

html = html.replace('<title>ועדת החינוך – קיבוץ אלונים</title>', '<title>ועדת החינוך – קיבוץ אלונים (עותק לצפייה)</title>');

const out = '/* נוצר אוטומטית על ידי tools/build-viewer.js – לא לערוך ידנית */\n' +
  'window.Alonim.viewerTemplate = ' + JSON.stringify(html) + ';\n';
fs.writeFileSync(path.join(root, OUT), out, 'utf8');
console.log('viewer template:', Math.round(out.length / 1024) + ' KB');
