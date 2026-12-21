/* ============================================================================
   تهيئة قاعدة البيانات بالبيانات التجريبية
   التشغيل:  npm run seed      (بيمسح البيانات الحالية ويرجعها من الأول)
   أو تلقائي أول مرة السيرفر يشتغل.
   ============================================================================ */

const { db } = require('./db');
const { hashPassword } = require('./auth');
const { buildSeedData, iso } = require('./seed-data');

const TABLES_IN_DELETE_ORDER = [
  'prescription_items',
  'prescriptions',
  'treatment_plans',
  'medical_records',
  'queue_tickets',
  'appointments',
  'working_hours',
  'patients',
  'doctors',
  'specializations',
  'sessions',
  'users',
  'notifications',
  'partners',
  'faqs',
  'testimonials'
];

function wipe() {
  db.transaction(() => {
    TABLES_IN_DELETE_ORDER.forEach((table) => db.run(`DELETE FROM ${table}`));
    db.run("DELETE FROM sqlite_sequence WHERE name IN (" + TABLES_IN_DELETE_ORDER.map(() => '?').join(',') + ')', TABLES_IN_DELETE_ORDER);
  });
}

function seedDatabase() {
  db.migrate();
  const data = buildSeedData();

  wipe();

  return db.transaction(() => {
    /* ------------------------------ التخصصات ------------------------------ */
    const specIds = {};
    data.specializations.forEach((spec) => {
      const { id } = db.run(
        'INSERT INTO specializations (name, description) VALUES (?, ?)',
        [spec.name, spec.description]
      );
      specIds[spec.name] = id;
    });

    /* -------------------------------- الطاقم ------------------------------- */
    data.staff.forEach((member) => {
      db.run(
        'INSERT INTO users (full_name, email, password_hash, phone, role) VALUES (?, ?, ?, ?, ?)',
        [member.name, member.email, hashPassword(member.password), member.phone, member.role]
      );
    });

    /* -------------------------------- الأطباء ------------------------------ */
    const doctorIds = [];
    data.doctors.forEach((doctor) => {
      const user = db.run(
        'INSERT INTO users (full_name, email, password_hash, phone, role) VALUES (?, ?, ?, ?, ?)',
        [doctor.name, doctor.email, hashPassword(doctor.password), doctor.phone, 'Doctor']
      );
      const row = db.run(
        'INSERT INTO doctors (user_id, specialization_id, consultation_fee, years_experience, is_active) VALUES (?, ?, ?, ?, 1)',
        [user.id, doctor.specialization, doctor.fee, doctor.years]
      );
      doctorIds.push(row.id);
      doctor.hours.forEach((shift) => {
        db.run(
          'INSERT INTO working_hours (doctor_id, day_of_week, start_time, end_time, slot_minutes) VALUES (?, ?, ?, ?, ?)',
          [row.id, shift.day, shift.start, shift.end, shift.slot]
        );
      });
    });

    /* -------------------------------- المرضى ------------------------------- */
    const patientIds = [];
    data.patients.forEach((patient) => {
      const user = db.run(
        'INSERT INTO users (full_name, email, password_hash, phone, role) VALUES (?, ?, ?, ?, ?)',
        [patient.name, patient.email, hashPassword(patient.password), patient.phone, 'Patient']
      );
      const row = db.run(
        'INSERT INTO patients (user_id, date_of_birth, gender, address, emergency_contact) VALUES (?, ?, ?, ?, ?)',
        [user.id, patient.dob, patient.gender, patient.address, patient.emergency]
      );
      patientIds.push(row.id);
    });

    /* ------------------------------- المواعيد ------------------------------ */
    const appointmentIds = [];
    data.appointments.forEach((appointment) => {
      const row = db.run(
        'INSERT INTO appointments (patient_id, doctor_id, appointment_date, start_time, end_time, status, queue_number, is_demo) ' +
        'VALUES (?, ?, ?, ?, ?, ?, ?, 1)',
        [
          patientIds[appointment.patient - 1],
          doctorIds[appointment.doctor - 1],
          appointment.date,
          appointment.start,
          appointment.end,
          appointment.status,
          appointment.queueNumber
        ]
      );
      appointmentIds.push(row.id);
    });

    /* ------------------------------ تذاكر الطابور -------------------------- */
    data.tickets.forEach((ticket) => {
      const appointmentId = appointmentIds[ticket.appointment - 1];
      const appointment = db.get('SELECT patient_id, doctor_id FROM appointments WHERE id = ?', [appointmentId]);
      db.run(
        'INSERT INTO queue_tickets (appointment_id, doctor_id, patient_id, ticket_date, queue_number, code, status, check_in_time, is_demo) ' +
        'VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)',
        [
          appointmentId,
          appointment.doctor_id,
          appointment.patient_id,
          ticket.date,
          ticket.number,
          ticket.code,
          ticket.status,
          ticket.checkInTime
        ]
      );
    });

    /* ------------------------------ السجلات الطبية ------------------------- */
    const recordIds = [];
    data.records.forEach((record) => {
      const appointmentId = appointmentIds[record.appointment - 1];
      const appointment = db.get('SELECT patient_id, doctor_id FROM appointments WHERE id = ?', [appointmentId]);
      const row = db.run(
        'INSERT INTO medical_records (appointment_id, patient_id, doctor_id, recorded_at, blood_type, allergies, chronic_conditions, symptoms, diagnosis, notes, is_demo) ' +
        'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)',
        [
          appointmentId,
          appointment.patient_id,
          appointment.doctor_id,
          record.recordedAt,
          record.bloodType,
          record.allergies,
          record.chronic,
          record.symptoms,
          record.diagnosis,
          record.notes
        ]
      );
      recordIds.push(row.id);
    });

    /* -------------------------------- الروشتات ----------------------------- */
    data.prescriptions.forEach((prescription) => {
      const recordId = recordIds[prescription.record - 1];
      const record = db.get('SELECT patient_id, doctor_id FROM medical_records WHERE id = ?', [recordId]);
      const row = db.run(
        'INSERT INTO prescriptions (record_id, patient_id, doctor_id, prescription_date, notes, status, is_demo) ' +
        'VALUES (?, ?, ?, ?, ?, ?, 1)',
        [recordId, record.patient_id, record.doctor_id, prescription.date, prescription.notes, prescription.status]
      );
      prescription.meds.forEach((med, index) => {
        db.run(
          'INSERT INTO prescription_items (prescription_id, position, name, dosage, frequency, duration) VALUES (?, ?, ?, ?, ?, ?)',
          [row.id, index, med.name, med.dosage, med.frequency, med.duration]
        );
      });
    });

    /* ----------------------------- الخطط العلاجية -------------------------- */
    data.plans.forEach((plan) => {
      const recordId = recordIds[plan.record - 1];
      const record = db.get('SELECT patient_id, doctor_id FROM medical_records WHERE id = ?', [recordId]);
      db.run(
        'INSERT INTO treatment_plans (record_id, patient_id, doctor_id, description, start_date, end_date, status, is_demo) ' +
        'VALUES (?, ?, ?, ?, ?, ?, ?, 1)',
        [recordId, record.patient_id, record.doctor_id, plan.description, plan.startDate, plan.endDate, plan.status]
      );
    });

    /* ------------------------------ محتوى الموقع --------------------------- */
    data.content.notifications.forEach((notification) => {
      db.run(
        'INSERT INTO notifications (title, message, target_role, created_at) VALUES (?, ?, ?, ?)',
        [notification.title, notification.message, notification.target, notification.createdAt]
      );
    });

    data.content.partners.forEach((partner, index) => {
      db.run('INSERT INTO partners (name, tag, icon, position) VALUES (?, ?, ?, ?)', [
        partner.name, partner.tag, partner.icon, index
      ]);
    });

    data.content.faqs.forEach((faq, index) => {
      db.run('INSERT INTO faqs (question, answer, position) VALUES (?, ?, ?)', [faq.question, faq.answer, index]);
    });

    data.content.testimonials.forEach((testimonial, index) => {
      db.run(
        'INSERT INTO testimonials (name, role, tag, rating, quote, position) VALUES (?, ?, ?, ?, ?, ?)',
        [testimonial.name, testimonial.role, testimonial.tag, testimonial.rating, testimonial.quote, index]
      );
    });

    db.setMeta('seed_date', iso(0));

    return {
      specializations: data.specializations.length,
      doctors: data.doctors.length,
      patients: data.patients.length,
      appointments: data.appointments.length,
      tickets: data.tickets.length,
      records: data.records.length,
      prescriptions: data.prescriptions.length,
      plans: data.plans.length
    };
  });
}

function isEmpty() {
  const row = db.get('SELECT COUNT(*) AS count FROM users');
  return !row || Number(row.count) === 0;
}

/**
 * بتزحزح تواريخ البيانات التجريبية عشان تفضل "النهاردة" لو فتحت المشروع
 * في يوم تاني. بتزحزح البيانات التجريبية بس (is_demo = 1)، مش أي حجز
 * المستخدم عمله بنفسه.
 */
function shiftDemoDatesIfStale() {
  const seedDate = db.getMeta('seed_date');
  if (!seedDate) return 0;

  const today = iso(0);
  if (seedDate === today) return 0;

  const from = new Date(seedDate + 'T00:00:00');
  const to = new Date(today + 'T00:00:00');
  const delta = Math.round((to - from) / (24 * 60 * 60 * 1000));
  if (!Number.isFinite(delta) || delta <= 0 || delta > 90) return 0;

  const modifier = `+${delta} days`;
  try {
    db.transaction(() => {
      db.run("UPDATE appointments SET appointment_date = date(appointment_date, ?) WHERE is_demo = 1", [modifier]);
      db.run("UPDATE queue_tickets SET ticket_date = date(ticket_date, ?) WHERE is_demo = 1", [modifier]);
      db.run("UPDATE medical_records SET recorded_at = datetime(recorded_at, ?) WHERE is_demo = 1", [modifier]);
      db.run("UPDATE prescriptions SET prescription_date = date(prescription_date, ?) WHERE is_demo = 1", [modifier]);
      db.run("UPDATE treatment_plans SET start_date = date(start_date, ?), end_date = date(end_date, ?) WHERE is_demo = 1", [modifier, modifier]);
      db.setMeta('seed_date', today);
    });
  } catch (err) {
    // لو فيه تعارض مع حجز حقيقي في نفس السلوت، منسيبش التواريخ زي ما هي
    return 0;
  }
  return delta;
}

/** بيتشغل مع بداية السيرفر */
function ensureSeeded() {
  db.migrate();
  if (isEmpty()) {
    seedDatabase();
    return { seeded: true };
  }
  const shifted = shiftDemoDatesIfStale();
  return { seeded: false, shiftedDays: shifted };
}

module.exports = { seedDatabase, ensureSeeded, shiftDemoDatesIfStale, isEmpty };

/* التشغيل المباشر: node src/seed.js */
if (require.main === module) {
  const counts = seedDatabase();
  console.log('تمت تهيئة قاعدة البيانات بالبيانات التجريبية:');
  Object.entries(counts).forEach(([key, value]) => console.log(`  - ${key}: ${value}`));
  console.log(`  - ملف قاعدة البيانات: ${db.file}`);
  db.close();
}
