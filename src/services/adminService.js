/* ============================================================================
   لوحة الإدارة: موظفي الاستقبال + محتوى الموقع (إشعارات / شركاء / أسئلة / آراء)
   ============================================================================ */

const { db } = require('../db');
const { badRequest, notFound } = require('../errors');
const { hashPassword } = require('../auth');

/* --------------------------- موظف الاستقبال ------------------------------- */

function addReceptionist({ fullName, email, password, phone }) {
  const name = String(fullName || '').trim();
  const mail = String(email || '').trim().toLowerCase();
  const pass = String(password || '');

  if (name.length < 3) throw badRequest('اسم الموظف مطلوب.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) throw badRequest('البريد الإلكتروني غير صحيح.');
  if (pass.length < 6) throw badRequest('كلمة المرور لازم تكون 6 حروف على الأقل.');
  if (db.get('SELECT id FROM users WHERE email = ?', [mail])) {
    throw badRequest('هذا البريد الإلكتروني مسجل بالفعل.');
  }

  const { id } = db.run(
    'INSERT INTO users (full_name, email, password_hash, phone, role) VALUES (?, ?, ?, ?, ?)',
    [name, mail, hashPassword(pass), String(phone || '').trim(), 'Receptionist']
  );
  return db.get('SELECT id, full_name AS name, email, phone, role FROM users WHERE id = ?', [id]);
}

/* ------------------------------- الإشعارات -------------------------------- */

function listNotifications() {
  return db.all(
    'SELECT id, title, message, target_role AS target, created_at AS createdAt FROM notifications ORDER BY id DESC'
  ).map((row) => Object.assign({}, row, { id: 'n' + row.id }));
}

function sendNotification({ title, message, targetRole }) {
  const cleanTitle = String(title || '').trim();
  const cleanMessage = String(message || '').trim();
  if (!cleanTitle || !cleanMessage) throw badRequest('العنوان والرسالة مطلوبين.');

  const target = ['All', 'Patient', 'Doctor', 'Receptionist', 'Admin'].includes(targetRole) ? targetRole : 'All';
  db.run('INSERT INTO notifications (title, message, target_role) VALUES (?, ?, ?)', [cleanTitle, cleanMessage, target]);
  return listNotifications();
}

function deleteNotification(id) {
  const numericId = numericIdFromString(id);
  const { changes } = db.run('DELETE FROM notifications WHERE id = ?', [numericId]);
  if (!changes) throw notFound('الإشعار غير موجود.');
  return { deleted: true };
}

function notificationsForRole(role) {
  const all = listNotifications();
  if (role === 'Admin') return all.slice(0, 15);
  return all.filter((n) => n.target === 'All' || n.target === role).slice(0, 10);
}

/* -------------------------------- الشركاء --------------------------------- */

function listPartners() {
  return db.all('SELECT id, name, tag, icon FROM partners ORDER BY position, id')
    .map((row) => Object.assign({}, row, { id: 'p' + row.id }));
}

function savePartner({ id, name, tag, icon }) {
  const cleanName = String(name || '').trim();
  if (!cleanName) throw badRequest('اسم الشريك مطلوب.');
  const cleanTag = String(tag || '').trim();
  const cleanIcon = String(icon || 'building-2').trim() || 'building-2';

  if (id) {
    const numericId = numericIdFromString(id);
    const exists = db.get('SELECT id FROM partners WHERE id = ?', [numericId]);
    if (!exists) throw notFound('الشريك غير موجود.');
    db.run('UPDATE partners SET name = ?, tag = ?, icon = ? WHERE id = ?', [cleanName, cleanTag, cleanIcon, numericId]);
  } else {
    const max = db.get('SELECT COALESCE(MAX(position), -1) AS maxPosition FROM partners');
    db.run('INSERT INTO partners (name, tag, icon, position) VALUES (?, ?, ?, ?)', [
      cleanName, cleanTag, cleanIcon, Number(max.maxPosition) + 1
    ]);
  }
  return listPartners();
}

function deletePartner(id) {
  const { changes } = db.run('DELETE FROM partners WHERE id = ?', [numericIdFromString(id)]);
  if (!changes) throw notFound('الشريك غير موجود.');
  return { deleted: true };
}

/* ---------------------------- الأسئلة الشائعة ----------------------------- */

function listFaqs() {
  return db.all('SELECT id, question, answer FROM faqs ORDER BY position, id')
    .map((row) => Object.assign({}, row, { id: 'f' + row.id }));
}

function saveFaq({ id, question, answer }) {
  const cleanQuestion = String(question || '').trim();
  const cleanAnswer = String(answer || '').trim();
  if (!cleanQuestion || !cleanAnswer) throw badRequest('السؤال والإجابة مطلوبين.');

  if (id) {
    const numericId = numericIdFromString(id);
    const exists = db.get('SELECT id FROM faqs WHERE id = ?', [numericId]);
    if (!exists) throw notFound('السؤال غير موجود.');
    db.run('UPDATE faqs SET question = ?, answer = ? WHERE id = ?', [cleanQuestion, cleanAnswer, numericId]);
  } else {
    const max = db.get('SELECT COALESCE(MAX(position), -1) AS maxPosition FROM faqs');
    db.run('INSERT INTO faqs (question, answer, position) VALUES (?, ?, ?)', [
      cleanQuestion, cleanAnswer, Number(max.maxPosition) + 1
    ]);
  }
  return listFaqs();
}

function deleteFaq(id) {
  const { changes } = db.run('DELETE FROM faqs WHERE id = ?', [numericIdFromString(id)]);
  if (!changes) throw notFound('السؤال غير موجود.');
  return { deleted: true };
}

/* ------------------------------ آراء المرضى ------------------------------- */

function listTestimonials() {
  return db.all('SELECT id, name, role, tag, rating, quote FROM testimonials ORDER BY position, id')
    .map((row) => Object.assign({}, row, { id: 't' + row.id }));
}

function saveTestimonial({ id, name, role, tag, rating, quote }) {
  const cleanName = String(name || '').trim();
  const cleanQuote = String(quote || '').trim();
  if (!cleanName || !cleanQuote) throw badRequest('اسم صاحب الرأي ونص الرأي مطلوبين.');

  const values = [
    cleanName,
    String(role || '').trim(),
    String(tag || '').trim(),
    String(rating || '5.0').trim(),
    cleanQuote
  ];

  if (id) {
    const numericId = numericIdFromString(id);
    const exists = db.get('SELECT id FROM testimonials WHERE id = ?', [numericId]);
    if (!exists) throw notFound('الرأي غير موجود.');
    db.run('UPDATE testimonials SET name = ?, role = ?, tag = ?, rating = ?, quote = ? WHERE id = ?', values.concat([numericId]));
  } else {
    const max = db.get('SELECT COALESCE(MAX(position), -1) AS maxPosition FROM testimonials');
    db.run('INSERT INTO testimonials (name, role, tag, rating, quote, position) VALUES (?, ?, ?, ?, ?, ?)',
      values.concat([Number(max.maxPosition) + 1]));
  }
  return listTestimonials();
}

function deleteTestimonial(id) {
  const { changes } = db.run('DELETE FROM testimonials WHERE id = ?', [numericIdFromString(id)]);
  if (!changes) throw notFound('الرأي غير موجود.');
  return { deleted: true };
}

/* -------------------------------------------------------------------------- */

/** الـ id في العميل جاي بشكل 'p3' / 'f2' / 'n5' - بناخد الرقم منه */
function numericIdFromString(id) {
  const numeric = Number(String(id).replace(/[^0-9]/g, ''));
  if (!Number.isFinite(numeric) || numeric <= 0) throw badRequest('المعرّف غير صحيح.');
  return numeric;
}

module.exports = {
  addReceptionist,
  listNotifications,
  sendNotification,
  deleteNotification,
  notificationsForRole,
  listPartners,
  savePartner,
  deletePartner,
  listFaqs,
  saveFaq,
  deleteFaq,
  listTestimonials,
  saveTestimonial,
  deleteTestimonial
};
