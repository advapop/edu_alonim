/* ==========================================================
   שרת לבדיקה מקומית בלבד: מגיש את הקבצים ומריץ את /api כמו ב-Vercel.
   הנתונים נשמרים בקובץ JSON מקומי (LOCAL_DB_FILE), לא במסד הנתונים בענן.
   הרצה:  LOCAL_DB_FILE=... SETUP_CODE=... node tools/dev-server.js [port]
   ========================================================== */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const router = require('../api/router');

const root = path.resolve(__dirname, '..');
const port = Number(process.argv[2] || 5180);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      try { req.body = raw ? JSON.parse(raw) : {}; } catch (e) { req.body = {}; }
      req.query = { path: url.pathname.slice(5) };
      router(req, res);
    });
    return;
  }
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(root, p);
  if (!file.startsWith(root) || file.includes(path.sep + 'api' + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
}).listen(port, '127.0.0.1', () => console.log('dev server on http://localhost:' + port));
