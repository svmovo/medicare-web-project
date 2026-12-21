/* ============================================================================
   الكتالوج: التخصصات + الأطباء + ساعات العمل + المرضى والملف الشخصي
   ============================================================================ */

const { db } = require('../db');
const { badRequest, notFound, forbidden } = require('../errors');
const { hashPassword } = require('../auth');
const { dayName, isValidDate } = require('../time');
const { DAYS_EN } = require('../time');

/* ------------------------------ التخصصات --------------------------------- */

function listSpecializations() {
  return db.all('SELECT id, name, description FROM specializations ORDER BY id');
}

function addSpecialization({ name, description }) {
  const cleanName = String(name || '').trim();
  if (cleanName.length < 3) throw badRequest('اسم التخصص مطلوب (3 حروف على الأقل).');

  const exists = db.get('SELECT id FROM specializations WHERE name = ?', [cleanName]);
  if (exists) throw badRequest('التخصص ده موجود بالفعل.');

  const { id } = db.run('INSERT INTO specializations (name, description) VALUES (?, ?)', [
    cleanName,
    String(description || '').trim()
  ]);
  return db.get('SELECT id, name, description FROM specializations WHERE id = ?', [id]);
}

function deleteSpecialization(id) {
  const specialization = db.get('SELECT id FROM specializations WHERE id = ?', [Number(id)]);
  if (!specialization) throw notFound('التخصص غير موجود.');

  const used = db.get('SELECT COUNT(*) AS count FROM doctors WHERE specialization_id = ?', [specialization.id]);
  if (Number(used.count) > 0) {
    throw badRequest('لا يمكن حذف تخصص مرتبط بـ ' + used.count + ' طبيب.');
  }
  db.run('DELETE FROM specializations WHERE id = ?', [specialization.id]);
  return { deleted: true };
}

/* -------------------------------- الأطباء --------------------------------- */

function listDoctors() {
  return db.all(
    'SELECT d.id, u.full_name AS name, u.email, u.phone, d.specialization_id AS specializationId, ' +
    '       d.consultation_fee AS fee, d.years_experience AS years, d.is_active AS active ' +
    'FROM doctors d JOIN users u ON u.id = d.user_id ORDER BY d.id'
  ).map((doctor) => {
    doctor.active = Boolean(doctor.active);
    doctor.hours = db.all(
      'SELECT id, day_of_week AS day, start_time AS start, end_time AS end, slot_minutes AS slot ' +
      'FROM working_hours WHERE doctor_id = ? ORDER BY id',
      [doctor.id]
    ).map((h) => ({ id: h.id, day: h.day, start: h.start, end: h.end, slot: Number(h.slot) }));
    return doctor;
  });
}

function findDoctor(id) {
  return listDoctors().find((doctor) => doctor.id === Number(id)) || null;
}

function addDoctor({ fullName, email, password, phone, specializationId, fee, years }) {
  const name = String(fullName || '').trim();
  const mail = String(email || '').trim().toLowerCase();
  const pass = String(password || '');

  if (name.length < 3) throw badRequest('اسم الطبيب مطلوب.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) throw badRequest('البريد الإلكتروني غير صحيح.');
  if (pass.length < 6) throw badRequest('كلمة المرور لازم تكون 6 حروف على الأقل.');
  if (db.get('SELECT id FROM users WHERE email = ?', [mail])) {
    throw badRequest('هذا البريد الإلكتروني مسجل بالفعل.');
  }

  const specialization = db.get('SELECT id FROM specializations WHERE id = ?', [Number(specializationId)]);
  if (!specialization) throw badRequest('التخصص غير موجود.');

  const feeValue = Number(fee);
  const yearsValue = Number(years);
  if (!Number.isFinite(feeValue) || feeValue < 0) throw badRequest('سعر الكشف غير صحيح.');
  if (!Number.isFinite(yearsValue) || yearsValue < 0 || yearsValue > 70) throw badRequest('سنوات الخبرة غير صحيحة.');

  const doctorId = db.transaction(() => {
    const user = db.run(
      'INSERT INTO users (full_name, email, password_hash, phone, role) VALUES (?, ?, ?, ?, ?)',
      [name, mail, hashPassword(pass), String(phone || '').trim(), 'Doctor']
    );
    const doctor = db.run(
      'INSERT INTO doctors (user_id, specialization_id, consultation_fee, years_experience, is_active) VALUES (?, ?, ?, ?, 1)',
      [user.id, specialization.id, feeValue, yearsValue]
    );

    // نفس ساعات العمل الافتراضية: السبت والاتنين والأربع من 9 لـ 5
    [['Saturday', '09:00', '17:00'], ['Monday', '09:00', '17:00'], ['Wednesday', '09:00', '17:00']]
      .forEach(([day, start, end]) => {
        db.run(
          'INSERT INTO working_hours (doctor_id, day_of_week, start_time, end_time, slot_minutes) VALUES (?, ?, ?, ?, 30)',
          [doctor.id, day, start, end]
        );
      });

    return doctor.id;
  });

  return findDoctor(doctorId);
}

function toggleDoctor(id, user) {
  if (user.role !== 'Admin') throw forbidden();
  const doctor = db.get('SELECT id, is_active AS active FROM doctors WHERE id = ?', [Number(id)]);
  if (!doctor) throw notFound('الطبيب غير موجود.');

  const next = doctor.active ? 0 : 1;
  db.run('UPDATE doctors SET is_active = ? WHERE id = ?', [next, doctor.id]);
  db.run('UPDATE users SET account_status = ? WHERE id = (SELECT user_id FROM doctors WHERE id = ?)', [
    next ? 'Active' : 'Suspended',
    doctor.id
  ]);
  return { id: doctor.id, active: Boolean(next) };
}

/* ----------------------------- ساعات العمل -------------------------------- */

function addWorkingHour(doctorId, user, { day, start, end, slot }) {
  if (user.role === 'Doctor' && user.doctorId !== Number(doctorId)) {
    throw forbidden('مش مسموح تعدل ساعات عمل طبيب تاني.');
  }
  const doctor = db.get('SELECT id FROM doctors WHERE id = ?', [Number(doctorId)]);
  if (!doctor) throw notFound('الطبيب غير موجود.');

  if (!DAYS_EN.includes(day)) throw badRequest('اليوم غير صحيح.');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(start)) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(String(end))) {
    throw badRequest('الوقت غير صحيح.');
  }
  if (start >= end) throw badRequest('وقت البداية يجب أن يكون قبل وقت النهاية.');

  const slotMinutes = Number(slot) || 30;
  if (slotMinutes < 5 || slotMinutes > 240) throw badRequest('مدة الكشف لازم تكون بين 5 و 240 دقيقة.');

  const clash = db.get(
    'SELECT id, start_time AS start, end_time AS end FROM working_hours ' +
    'WHERE doctor_id = ? AND day_of_week = ? AND ? < end_time AND ? > start_time',
    [doctor.id, day, start, end]
  );
  if (clash) {
    throw badRequest('يوجد تعارض مع ميعاد آخر في نفس اليوم (' + clash.start + ' - ' + clash.end + ').');
  }

  const { id } = db.run(
    'INSERT INTO working_hours (doctor_id, day_of_week, start_time, end_time, slot_minutes) VALUES (?, ?, ?, ?, ?)',
    [doctor.id, day, start, end, slotMinutes]
  );
  return db.get(
    'SELECT id, day_of_week AS day, start_time AS start, end_time AS end, slot_minutes AS slot FROM working_hours WHERE id = ?',
    [id]
  );
}

function deleteWorkingHour(hourId, user) {
  const hour = db.get(
    'SELECT w.id, w.doctor_id AS doctorId, w.day_of_week AS day FROM working_hours w WHERE w.id = ?',
    [Number(hourId)]
  );
  if (!hour) throw notFound('ميعاد العمل غير موجود.');
  if (user.role === 'Doctor' && user.doctorId !== hour.doctorId) {
    throw forbidden('مش مسموح تعدل ساعات عمل طبيب تاني.');
  }

  // منع حذف ميعاد عليه حجوزات قادمة في نفس اليوم
  const upcoming = db.all(
    "SELECT appointment_date AS date FROM appointments WHERE doctor_id = ? AND status = 'Scheduled' AND appointment_date >= date('now', 'localtime')",
    [hour.doctorId]
  ).filter((row) => dayName(row.date) === hour.day);

  if (upcoming.length) {
    throw badRequest('فيه ' + upcoming.length + ' حجز قادم في اليوم ده، الغيهم الأول قبل حذف الميعاد.');
  }

  db.run('DELETE FROM working_hours WHERE id = ?', [hour.id]);
  return { deleted: true };
}

/* -------------------------- المرضى والملف الشخصي -------------------------- */

function listPatients() {
  return db.all(
    'SELECT p.id, u.full_name AS name, u.phone, p.date_of_birth AS dob, p.gender, p.address, ' +
    '       p.emergency_contact AS emergency, p.user_id AS userId ' +
    'FROM patients p JOIN users u ON u.id = p.user_id ORDER BY p.id'
  );
}

function findPatient(id) {
  return db.get(
    'SELECT p.id, u.full_name AS name, u.phone, p.date_of_birth AS dob, p.gender, p.address, ' +
    '       p.emergency_contact AS emergency, p.user_id AS userId ' +
    'FROM patients p JOIN users u ON u.id = p.user_id WHERE p.id = ?',
    [Number(id)]
  );
}

function createPatient({ fullName, email, password, phone, dob, gender, address, emergency }) {
  const name = String(fullName || '').trim();
  const mail = String(email || '').trim().toLowerCase();
  const pass = String(password || '');

  if (name.length < 3) throw badRequest('الاسم مطلوب (3 حروف على الأقل).');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) throw badRequest('البريد الإلكتروني غير صحيح.');
  if (pass.length < 6) throw badRequest('كلمة المرور لازم تكون 6 حروف على الأقل.');
  if (db.get('SELECT id FROM users WHERE email = ?', [mail])) {
    throw badRequest('هذا البريد الإلكتروني مسجل بالفعل.');
  }
  if (dob && !isValidDate(dob)) throw badRequest('تاريخ الميلاد غير صحيح.');
  if (dob && dob >= new Date().toISOString().slice(0, 10)) throw badRequest('تاريخ الميلاد لازم يكون قبل النهاردة.');

  const genderValue = ['Male', 'Female'].includes(gender) ? gender : 'Male';

  const patientId = db.transaction(() => {
    const user = db.run(
      'INSERT INTO users (full_name, email, password_hash, phone, role) VALUES (?, ?, ?, ?, ?)',
      [name, mail, hashPassword(pass), String(phone || '').trim(), 'Patient']
    );
    const patient = db.run(
      'INSERT INTO patients (user_id, date_of_birth, gender, address, emergency_contact) VALUES (?, ?, ?, ?, ?)',
      [user.id, dob || null, genderValue, String(address || '').trim(), String(emergency || '').trim()]
    );
    return patient.id;
  });

  return findPatient(patientId);
}

function updateOwnProfile(user, form) {
  const name = String(form.fullName || '').trim();
  const phone = String(form.phone || '').trim();

  if (name && name.length < 3) throw badRequest('الاسم لازم يكون 3 حروف على الأقل.');

  db.transaction(() => {
    db.run('UPDATE users SET full_name = COALESCE(NULLIF(?, \'\'), full_name), phone = COALESCE(NULLIF(?, \'\'), phone) WHERE id = ?', [
      name,
      phone,
      user.id
    ]);

    if (user.patientId) {
      const patient = findPatient(user.patientId);
      if (patient) {
        const dob = String(form.dob || '').trim() || patient.dob;
        const gender = ['Male', 'Female'].includes(form.gender) ? form.gender : patient.gender;
        if (dob && !isValidDate(dob)) throw badRequest('تاريخ الميلاد غير صحيح.');
        db.run(
          'UPDATE patients SET date_of_birth = ?, gender = ?, address = ?, emergency_contact = ? WHERE id = ?',
          [dob, gender, String(form.address || '').trim(), String(form.emergency || '').trim(), patient.id]
        );
      }
    }
  });

  return db.get('SELECT id, full_name AS name, email, phone, role FROM users WHERE id = ?', [user.id]);
}

module.exports = {
  listSpecializations,
  addSpecialization,
  deleteSpecialization,
  listDoctors,
  findDoctor,
  addDoctor,
  toggleDoctor,
  addWorkingHour,
  deleteWorkingHour,
  listPatients,
  findPatient,
  createPatient,
  updateOwnProfile
};
