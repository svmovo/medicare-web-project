/* ============================================================================
   MediCare - نظام إدارة عيادات طبية
   Node.js + Express + SQLite
   التشغيل:  npm install  ثم  npm start  ثم افتح http://localhost:3000
   ============================================================================ */

const path = require('path');
const fs = require('fs');
const express = require('express');

const { db } = require('./src/db');
const { ensureSeeded } = require('./src/seed');
const auth = require('./src/auth');
const { buildSnapshot } = require('./src/services/snapshotService');
const apiRouter = require('./src/routes/api');
const { AppError } = require('./src/errors');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

/* ------------------------- الصفحات وصلاحياتها ---------------------------- */
/* أي صفحة محتاجة تسجيل دخول، وأي صلاحية مسموح لها تدخلها */
const PAGE_ROLES = {
  'appointments.html': ['Patient', 'Doctor', 'Receptionist', 'Admin'],
  'records.html': ['Patient', 'Doctor', 'Admin'],
  'prescriptions.html': ['Patient', 'Doctor', 'Admin'],
  'treatment-plans.html': ['Patient', 'Doctor', 'Admin'],
  'workspace.html': ['Doctor'],
  'working-hours.html': ['Doctor', 'Admin'],
  'patients.html': ['Doctor', 'Receptionist', 'Admin'],
  'profile.html': ['Patient', 'Doctor', 'Receptionist', 'Admin'],
  'queue-desk.html': ['Doctor', 'Receptionist', 'Admin'],
  'admin.html': ['Admin']
};

const app = express();
app.disable('x-powered-by');

/* ------------------------------- قاعدة البيانات -------------------------- */
const seedState = ensureSeeded();
auth.cleanupExpiredSessions();

/* ---------------------------------- وسائط -------------------------------- */
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(auth.attachUser);

/* ---------------------------------- API ---------------------------------- */
app.use('/api', apiRouter);

app.get('/api/health', (req, res) => {
  res.json({ ok: true, driver: db.driver, database: path.basename(db.file) });
});

/* --------------------- حقن لقطة البيانات في صفحات HTML ------------------- */
function escapeForScript(json) {
  return json.replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();

  const pageName = req.path === '/' ? 'index.html' : req.path.replace(/^\//, '');
  if (!pageName.endsWith('.html')) return next();

  const filePath = path.join(PUBLIC_DIR, pageName);
  if (!fs.existsSync(filePath)) return next();

  // حماية الصفحات: مينفعش تفتح صفحة داخلية من غير تسجيل دخول
  const allowedRoles = PAGE_ROLES[pageName];
  if (allowedRoles) {
    if (!req.user) {
      const next = encodeURIComponent(pageName + (req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : ''));
      return res.redirect('/login.html?next=' + next);
    }
    if (!allowedRoles.includes(req.user.role)) return res.redirect('/access-denied.html');
  }

  let html = fs.readFileSync(filePath, 'utf8');
  const snapshot = buildSnapshot(req.user);
  const bootstrap = '<script>window.__BOOTSTRAP__=' + escapeForScript(JSON.stringify(snapshot)) + ';</script>';

  html = html.includes('<head>')
    ? html.replace('<head>', '<head>\n  ' + bootstrap)
    : bootstrap + html;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  return res.send(html);
});

/* ------------------------------ ملفات ثابتة ------------------------------ */
app.use(express.static(PUBLIC_DIR, {
  extensions: ['html'],
  setHeaders(res, filePath) {
    if (filePath.endsWith('.html')) res.setHeader('Cache-Control', 'no-store');
  }
}));

/* --------------------------------- 404 ----------------------------------- */
app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ ok: false, error: 'المسار غير موجود.' });
  }
  return res.status(404).sendFile(path.join(PUBLIC_DIR, 'access-denied.html'));
});

/* ----------------------------- معالجة الأخطاء ---------------------------- */
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err instanceof AppError ? err.status : 500;
  const message = err instanceof AppError ? err.message : 'حصل خطأ غير متوقع في السيرفر.';

  if (!(err instanceof AppError)) console.error('[MediCare]', err);

  if (req.path.startsWith('/api/')) {
    return res.status(status).json({ ok: false, error: message });
  }
  return res.status(status).send(message);
});

/* --------------------------------- التشغيل ------------------------------- */
if (require.main === module) {
  app.listen(PORT, () => {
    console.log('');
    console.log('  MediCare - نظام إدارة العيادات');
    console.log('  ------------------------------------------------');
    console.log('  السيرفر شغال على:  http://localhost:' + PORT);
    console.log('  قاعدة البيانات:    ' + db.file + '  (' + db.driver + ')');
    console.log('  بيانات تجريبية:    ' + (seedState.seeded ? 'اتزرعت لأول مرة' : 'موجودة بالفعل'));
    if (seedState.shiftedDays) {
      console.log('  تم تحديث تواريخ الديمو بـ ' + seedState.shiftedDays + ' يوم عشان تفضل النهاردة.');
    }
    console.log('');
    console.log('  حسابات الدخول:');
    console.log('    مدير النظام    admin@medicare.com      / Admin@123');
    console.log('    الاستقبال      reception@medicare.com  / Reception@123');
    console.log('    طبيب           dr.ahmed@medicare.com   / Doctor@123');
    console.log('    مريض           patient@medicare.com    / Patient@123');
    console.log('');
  });
}

module.exports = app;
