/* ============================================================================
   المصادقة: تشفير كلمات المرور (scrypt) + جلسات مخزنة في قاعدة البيانات
   الكوكي فيها توكن عشوائي بس، وكل الطلبات بتتحقق منه في السيرفر.
   ============================================================================ */

const crypto = require('crypto');
const { db } = require('./db');
const { unauthorized, forbidden } = require('./errors');

const COOKIE_NAME = 'mc_sid';
const SESSION_HOURS = 8;

/* ----------------------------- كلمات المرور ----------------------------- */

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored) return false;
  const parts = String(stored).split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hash] = parts;
  const expected = Buffer.from(hash, 'hex');
  const actual = crypto.scryptSync(String(password), salt, expected.length);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

/* -------------------------------- الجلسات -------------------------------- */

function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + SESSION_HOURS * 60 * 60 * 1000);
  db.run('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)', [
    token,
    userId,
    toSqlDateTime(expires)
  ]);
  return { token, expires };
}

function toSqlDateTime(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return (
    date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()) + ' ' +
    pad(date.getHours()) + ':' + pad(date.getMinutes()) + ':' + pad(date.getSeconds())
  );
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  header.split(';').forEach((part) => {
    const index = part.indexOf('=');
    if (index === -1) return;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key) out[key] = decodeURIComponent(value);
  });
  return out;
}

function userRowToSessionUser(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    name: row.full_name,
    email: row.email,
    phone: row.phone || '',
    role: row.role,
    doctorId: row.doctor_id ? Number(row.doctor_id) : undefined,
    patientId: row.patient_id ? Number(row.patient_id) : undefined
  };
}

const USER_SESSION_SQL =
  'SELECT u.id, u.full_name, u.email, u.phone, u.role, u.account_status, ' +
  '       d.id AS doctor_id, p.id AS patient_id ' +
  'FROM sessions s ' +
  'JOIN users u ON u.id = s.user_id ' +
  'LEFT JOIN doctors  d ON d.user_id = u.id ' +
  'LEFT JOIN patients p ON p.user_id = u.id ' +
  'WHERE s.token = ? AND s.expires_at > datetime(\'now\', \'localtime\')';

/** بترجع المستخدم الحالي من الكوكي أو null */
function currentUser(req) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[COOKIE_NAME];
  if (!token) return null;
  const row = db.get(USER_SESSION_SQL, [token]);
  if (!row) return null;
  if (row.account_status !== 'Active') return null;
  return userRowToSessionUser(row);
}

function destroySession(req) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[COOKIE_NAME];
  if (token) db.run('DELETE FROM sessions WHERE token = ?', [token]);
}

function cleanupExpiredSessions() {
  db.run('DELETE FROM sessions WHERE expires_at <= datetime(\'now\', \'localtime\')');
}

function setSessionCookie(res, token, expires) {
  res.setHeader('Set-Cookie', [
    `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Expires=${expires.toUTCString()}`
  ]);
}

function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', [`${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`]);
}

/* ------------------------------ حماية المسارات ---------------------------- */

/** بيحط req.user لو فيه جلسة صحيحة */
function attachUser(req, res, next) {
  req.user = currentUser(req);
  next();
}

function requireAuth(req, res, next) {
  if (!req.user) return next(unauthorized());
  next();
}

function requireRole(...roles) {
  return function (req, res, next) {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) return next(forbidden());
    next();
  };
}

module.exports = {
  COOKIE_NAME,
  hashPassword,
  verifyPassword,
  createSession,
  destroySession,
  cleanupExpiredSessions,
  setSessionCookie,
  clearSessionCookie,
  attachUser,
  requireAuth,
  requireRole,
  currentUser,
  toSqlDateTime
};
