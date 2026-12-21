/* ============================================================================
   الراوترز (Controllers): كل مسار بيعمل تحقق صلاحية، بينادي الخدمة،
   وبيرجع JSON موحّد { ok: true, ... } أو { ok: false, error }
   ============================================================================ */

const express = require('express');
const { db } = require('../db');
const auth = require('../auth');
const { requireAuth, requireRole } = require('../auth');
const { AppError, badRequest, unauthorized, forbidden, notFound } = require('../errors');
const { buildSnapshot } = require('../services/snapshotService');
const catalog = require('../services/catalogService');
const appointments = require('../services/appointmentService');
const queue = require('../services/queueService');
const clinical = require('../services/clinicalService');
const admin = require('../services/adminService');
const { seedDatabase } = require('../seed');

const router = express.Router();

/* ------------------------------ أدوات مساعدة ------------------------------ */

/** رد ناجح: بيرجع البيانات + لقطة محدثة عشان الواجهة ترسم بيها فورًا */
function ok(res, user, payload = {}) {
  const snapshot = buildSnapshot(user);
  return res.json(Object.assign({ ok: true }, payload, { data: snapshot.data, session: snapshot.session }));
}

/** بيلف الهاندلرز عشان الأخطاء توصل للـ error middleware */
const wrap = (handler) => (req, res, next) => {
  try {
    const result = handler(req, res, next);
    if (result && typeof result.catch === 'function') result.catch(next);
  } catch (err) {
    next(err);
  }
};

function currentUser(req) {
  if (!req.user) throw unauthorized();
  return req.user;
}

/* ================================ المصادقة ================================ */

router.post('/auth/login', wrap((req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  const row = db.get(
    'SELECT id, password_hash, account_status FROM users WHERE email = ?',
    [email]
  );
  if (!row || !auth.verifyPassword(password, row.password_hash)) {
    throw badRequest('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
  }
  if (row.account_status !== 'Active') throw forbidden('الحساب ده موقوف، كلم مدير النظام.');

  const { token, expires } = auth.createSession(row.id);
  auth.setSessionCookie(res, token, expires);

  const user = auth.currentUser({ headers: { cookie: `${auth.COOKIE_NAME}=${token}` } });
  return ok(res, user, { user });
}));

router.post('/auth/logout', wrap((req, res) => {
  auth.destroySession(req);
  auth.clearSessionCookie(res);
  return res.json({ ok: true });
}));

router.post('/auth/register', wrap((req, res) => {
  const patient = catalog.createPatient(req.body || {});
  const row = db.get('SELECT user_id AS userId FROM patients WHERE id = ?', [patient.id]);

  const { token, expires } = auth.createSession(row.userId);
  auth.setSessionCookie(res, token, expires);

  const user = auth.currentUser({ headers: { cookie: `${auth.COOKIE_NAME}=${token}` } });
  return ok(res, user, { patient });
}));

router.get('/auth/me', wrap((req, res) => {
  return res.json({ ok: true, user: req.user || null });
}));

/* ============================ التخصصات والأطباء =========================== */

router.get('/specializations', wrap((req, res) => {
  return res.json({ ok: true, specializations: catalog.listSpecializations() });
}));

router.post('/specializations', requireRole('Admin'), wrap((req, res) => {
  const specialization = catalog.addSpecialization(req.body || {});
  return ok(res, currentUser(req), { specialization });
}));

router.delete('/specializations/:id', requireRole('Admin'), wrap((req, res) => {
  catalog.deleteSpecialization(req.params.id);
  return ok(res, currentUser(req));
}));

router.get('/doctors', wrap((req, res) => {
  return res.json({ ok: true, doctors: catalog.listDoctors() });
}));

router.get('/doctors/:id', wrap((req, res) => {
  const doctor = catalog.findDoctor(req.params.id);
  if (!doctor) throw notFound('الطبيب غير موجود.');
  return res.json({ ok: true, doctor });
}));

router.get('/doctors/:id/slots', wrap((req, res) => {
  const date = String(req.query.date || '');
  return res.json(Object.assign({ ok: true }, appointments.availableSlots(req.params.id, date)));
}));

router.post('/doctors/:id/hours', requireRole('Admin', 'Doctor'), wrap((req, res) => {
  const hour = catalog.addWorkingHour(req.params.id, currentUser(req), req.body || {});
  return ok(res, currentUser(req), { hour });
}));

router.delete('/hours/:id', requireRole('Admin', 'Doctor'), wrap((req, res) => {
  catalog.deleteWorkingHour(req.params.id, currentUser(req));
  return ok(res, currentUser(req));
}));

/* ============================== المرضى والملف ============================= */

router.get('/patients', requireRole('Admin', 'Doctor', 'Receptionist'), wrap((req, res) => {
  return res.json({ ok: true, patients: catalog.listPatients() });
}));

router.get('/patients/:id', requireAuth, wrap((req, res) => {
  const user = currentUser(req);
  const id = Number(req.params.id);
  if (user.role === 'Patient' && user.patientId !== id) throw forbidden();

  const patient = catalog.findPatient(id);
  if (!patient) throw notFound('المريض غير موجود.');
  return res.json({ ok: true, patient });
}));

router.patch('/profile', requireAuth, wrap((req, res) => {
  const user = currentUser(req);
  const updated = catalog.updateOwnProfile(user, req.body || {});
  const refreshed = auth.currentUser(req);
  return ok(res, refreshed || user, { profile: updated });
}));

/* ================================ المواعيد ================================ */

router.get('/appointments', requireAuth, wrap((req, res) => {
  const list = appointments.listAppointments(currentUser(req), req.query || {});
  return res.json({ ok: true, appointments: list });
}));

router.post('/appointments', requireRole('Patient'), wrap((req, res) => {
  const user = currentUser(req);
  const body = req.body || {};
  const appointment = appointments.book({
    patientId: user.patientId,
    doctorId: body.doctorId,
    date: body.date,
    start: body.start,
    end: body.end
  });
  return ok(res, user, { appointment });
}));

router.post('/appointments/:id/cancel', requireAuth, wrap((req, res) => {
  const user = currentUser(req);
  const appointment = appointments.cancel(req.params.id, user);
  return ok(res, user, { appointment });
}));

router.post('/appointments/:id/check-in', requireRole('Admin', 'Doctor', 'Receptionist'), wrap((req, res) => {
  const user = currentUser(req);

  // الطبيب يسجل حضور حجوزاته هو بس (قبل أي تعديل في قاعدة البيانات)
  if (user.role === 'Doctor') {
    const appointment = appointments.findAppointment(req.params.id);
    if (!appointment) throw notFound('الحجز غير موجود.');
    if (appointment.doctorId !== user.doctorId) {
      throw forbidden('الطبيب يسجل حضور حجوزاته هو بس.');
    }
  }

  const result = appointments.checkIn(req.params.id);
  return ok(res, user, { appointment: result.appointment, ticket: result.ticket, queueNumber: result.queueNumber });
}));

/* ================================= الطابور ================================ */

router.get('/queue/today', wrap((req, res) => {
  return res.json({ ok: true, tickets: queue.ticketsForUser(req.user) });
}));

router.post('/queue/call-next', requireRole('Admin', 'Doctor', 'Receptionist'), wrap((req, res) => {
  const user = currentUser(req);
  const ticket = queue.callNext(user);
  return ok(res, user, { ticket });
}));

router.patch('/tickets/:id', requireRole('Admin', 'Doctor', 'Receptionist'), wrap((req, res) => {
  const user = currentUser(req);
  const ticket = queue.updateStatus(req.params.id, String((req.body || {}).status || ''), user);
  return ok(res, user, { ticket });
}));

/* ============================= السجل والروشتة ============================= */

router.get('/records', requireRole('Admin', 'Doctor', 'Patient'), wrap((req, res) => {
  return res.json({ ok: true, records: clinical.listRecords(currentUser(req), req.query.patientId) });
}));

router.get('/prescriptions', requireRole('Admin', 'Doctor', 'Patient'), wrap((req, res) => {
  return res.json({ ok: true, prescriptions: clinical.listPrescriptions(currentUser(req), req.query.patientId) });
}));

router.get('/treatment-plans', requireRole('Admin', 'Doctor', 'Patient'), wrap((req, res) => {
  return res.json({ ok: true, plans: clinical.listPlans(currentUser(req), req.query.patientId) });
}));

router.post('/records', requireRole('Doctor'), wrap((req, res) => {
  const user = currentUser(req);
  const record = clinical.saveClinical(user, req.body || {});
  return ok(res, user, { record });
}));

router.post('/treatment-plans/:id/complete', requireRole('Doctor', 'Admin'), wrap((req, res) => {
  const user = currentUser(req);
  const plan = clinical.completePlan(req.params.id, user);
  return ok(res, user, { plan });
}));

/* ================================ الإدارة ================================= */

router.post('/admin/doctors', requireRole('Admin'), wrap((req, res) => {
  const user = currentUser(req);
  const doctor = catalog.addDoctor(req.body || {});
  return ok(res, user, { doctor });
}));

router.patch('/admin/doctors/:id/active', requireRole('Admin'), wrap((req, res) => {
  const user = currentUser(req);
  const result = catalog.toggleDoctor(req.params.id, user);
  return ok(res, user, { active: result.active });
}));

router.post('/admin/receptionists', requireRole('Admin'), wrap((req, res) => {
  const user = currentUser(req);
  const receptionist = admin.addReceptionist(req.body || {});
  return ok(res, user, { receptionist });
}));

router.post('/admin/notifications', requireRole('Admin'), wrap((req, res) => {
  const user = currentUser(req);
  const notifications = admin.sendNotification(req.body || {});
  return ok(res, user, { notifications });
}));

router.delete('/admin/notifications/:id', requireRole('Admin'), wrap((req, res) => {
  admin.deleteNotification(req.params.id);
  return ok(res, currentUser(req));
}));

router.post('/admin/partners', requireRole('Admin'), wrap((req, res) => {
  const partners = admin.savePartner(req.body || {});
  return ok(res, currentUser(req), { partners });
}));

router.delete('/admin/partners/:id', requireRole('Admin'), wrap((req, res) => {
  admin.deletePartner(req.params.id);
  return ok(res, currentUser(req));
}));

router.post('/admin/faqs', requireRole('Admin'), wrap((req, res) => {
  const faqs = admin.saveFaq(req.body || {});
  return ok(res, currentUser(req), { faqs });
}));

router.delete('/admin/faqs/:id', requireRole('Admin'), wrap((req, res) => {
  admin.deleteFaq(req.params.id);
  return ok(res, currentUser(req));
}));

router.post('/admin/testimonials', requireRole('Admin'), wrap((req, res) => {
  const testimonials = admin.saveTestimonial(req.body || {});
  return ok(res, currentUser(req), { testimonials });
}));

router.delete('/admin/testimonials/:id', requireRole('Admin'), wrap((req, res) => {
  admin.deleteTestimonial(req.params.id);
  return ok(res, currentUser(req));
}));

/* ---------------------------- إعادة تهيئة الديمو -------------------------- */

router.post('/demo/reset', requireAuth, wrap((req, res) => {
  const user = currentUser(req);
  seedDatabase();

  // إعادة الزرع بتمسح الجلسات، فبنعمل جلسة جديدة لنفس المستخدم عشان ميتطردش
  const { token, expires } = auth.createSession(user.id);
  auth.setSessionCookie(res, token, expires);
  const refreshed = auth.currentUser({ headers: { cookie: `${auth.COOKIE_NAME}=${token}` } });
  return ok(res, refreshed);
}));

/* ------------------------------ محتوى الموقع ------------------------------ */

router.get('/content', wrap((req, res) => {
  const role = req.user ? req.user.role : null;
  return res.json({
    ok: true,
    notifications: admin.notificationsForRole(role),
    partners: admin.listPartners(),
    faqs: admin.listFaqs(),
    testimonials: admin.listTestimonials()
  });
}));

module.exports = router;
