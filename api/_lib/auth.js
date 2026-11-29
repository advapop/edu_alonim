/* ==========================================================
   התחברות: סיסמאות מוצפנות (scrypt עם מלח), סשנים בטוחים בעוגייה httpOnly.
   הסיסמאות עצמן לא נשמרות בשום מקום – רק "טביעת אצבע" שלהן.
   ========================================================== */
'use strict';
const crypto = require('crypto');
const db = require('./db');

const COOKIE = 'alonim_session';
const DAY = 24 * 60 * 60 * 1000;

function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(pw), salt, 64, { N: 16384, r: 8, p: 1 });
  return 'scrypt$' + salt.toString('base64') + '$' + hash.toString('base64');
}
function verifyPassword(pw, stored) {
  const [alg, saltB64, hashB64] = String(stored || '').split('$');
  if (alg !== 'scrypt' || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, 'base64');
  const actual = crypto.scryptSync(String(pw), Buffer.from(saltB64, 'base64'), expected.length, { N: 16384, r: 8, p: 1 });
  return crypto.timingSafeEqual(expected, actual);
}
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

/* סיסמה זמנית קריאה: 3 מילים קצרות + ספרות, בלי תווים מבלבלים */
function tempPassword() {
  const abc = 'abcdefghjkmnpqrstuvwxyz';
  const pick = (n) => Array.from(crypto.randomBytes(n), (b) => abc[b % abc.length]).join('');
  return pick(4) + '-' + pick(4) + '-' + (1000 + (crypto.randomBytes(2).readUInt16BE(0) % 9000));
}

function parseCookies(req) {
  const out = {};
  String(req.headers.cookie || '').split(';').forEach((p) => { const i = p.indexOf('='); if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); });
  return out;
}
const secure = (req) => (req.headers['x-forwarded-proto'] || '').includes('https') || process.env.VERCEL === '1';

async function createSession(req, res, userId, remember) {
  const token = crypto.randomBytes(32).toString('base64url');
  const ms = remember ? 30 * DAY : DAY;
  await db().addSession(sha(token), userId, new Date(Date.now() + ms));
  res.setHeader('Set-Cookie', COOKIE + '=' + token + '; Path=/; HttpOnly; SameSite=Lax' + (secure(req) ? '; Secure' : '') + (remember ? '; Max-Age=' + Math.floor(ms / 1000) : ''));
}
async function endSession(req, res) {
  const t = parseCookies(req)[COOKIE];
  if (t) await db().removeSession(sha(t));
  res.setHeader('Set-Cookie', COOKIE + '=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' + (secure(req) ? '; Secure' : ''));
}
/* המשתמש המחובר (או null). משתמש שגישתו הוסרה – לא מחובר. */
async function currentUser(req) {
  const t = parseCookies(req)[COOKIE];
  if (!t) return null;
  const s = await db().getSession(sha(t));
  if (!s) return null;
  const user = await db().get('users', s.user_id);
  if (!user || user.active === false) return null;
  const a = await db().getAuth(user.id);
  return { ...user, mustChange: !!(a && a.must_change) };
}

module.exports = { hashPassword, verifyPassword, tempPassword, createSession, endSession, currentUser };
