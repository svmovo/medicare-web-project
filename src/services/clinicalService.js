/* ============================================================================
   الخدمات الطبية: السجل الطبي + الروشتة + الخطة العلاجية
   الكشف الواحد بيعمل سجل، ولو الطبيب كتب أدوية بتتعمل روشتة،
   ولو كتب خطة علاجية بتتعمل خطة - كله في transaction واحدة.
   ============================================================================ */

const { db } = require('../db');
const { badRequest, notFound, forbidden } = require('../errors');
const { todayISO, nowStamp } = require('../time');

const RECORD_SELECT =
  'SELECT r.id, r.appointment_id AS appointmentId, r.patient_id AS patientId, r.doctor_id AS doctorId, ' +
  '       r.recorded_at AS recordedAt, r.blood_type AS bloodType, r.allergies, ' +
  '       r.chronic_conditions AS chronic, r.symptoms, r.diagnosis, r.notes ' +
  'FROM medical_records r ';

const PLAN_SELECT =
  'SELECT p.id, p.record_id AS recordId, p.patient_id AS patientId, p.doctor_id AS doctorId, ' +
  '       p.description, p.start_date AS startDate, p.end_date AS endDate, p.status ' +
  'FROM treatment_plans p ';

function listRecords(user, patientId) {
  if (user.role === 'Patient') {
    return db.all(RECORD_SELECT + 'WHERE r.patient_id = ? ORDER BY r.recorded_at DESC', [user.patientId]);
  }
  if (patientId) {
    return db.all(RECORD_SELECT + 'WHERE r.patient_id = ? ORDER BY r.recorded_at DESC', [Number(patientId)]);
  }
  return db.all(RECORD_SELECT + 'ORDER BY r.recorded_at DESC');
}

function listPrescriptions(user, patientId) {
  const targetId = user.role === 'Patient' ? user.patientId : (patientId ? Number(patientId) : null);
  const rows = targetId
    ? db.all(
        'SELECT p.id, p.record_id AS recordId, p.patient_id AS patientId, p.doctor_id AS doctorId, ' +
        '       p.prescription_date AS date, p.notes, p.status ' +
        'FROM prescriptions p WHERE p.patient_id = ? ORDER BY p.prescription_date DESC, p.id DESC',
        [targetId]
      )
    : db.all(
        'SELECT p.id, p.record_id AS recordId, p.patient_id AS patientId, p.doctor_id AS doctorId, ' +
        '       p.prescription_date AS date, p.notes, p.status ' +
        'FROM prescriptions p ORDER BY p.prescription_date DESC, p.id DESC'
      );

  return rows.map((row) => Object.assign({}, row, { meds: prescriptionItems(row.id) }));
}

function prescriptionItems(prescriptionId) {
  return db.all(
    'SELECT name, dosage, frequency, duration FROM prescription_items WHERE prescription_id = ? ORDER BY position, id',
    [prescriptionId]
  );
}

function listPlans(user, patientId) {
  if (user.role === 'Patient') {
    return db.all(PLAN_SELECT + 'WHERE p.patient_id = ? ORDER BY p.start_date DESC', [user.patientId]);
  }
  if (patientId) {
    return db.all(PLAN_SELECT + 'WHERE p.patient_id = ? ORDER BY p.start_date DESC', [Number(patientId)]);
  }
  return db.all(PLAN_SELECT + 'ORDER BY p.start_date DESC');
}

/* ---------------------------- توثيق الكشف -------------------------------- */

function saveClinical(user, form) {
  const appointment = db.get(
    'SELECT id, patient_id AS patientId, doctor_id AS doctorId, status FROM appointments WHERE id = ?',
    [Number(form.appointmentId)]
  );
  if (!appointment) throw notFound('الحجز غير موجود.');

  if (user.role === 'Doctor' && appointment.doctorId !== user.doctorId) {
    throw forbidden('مش مسموح توثق كشف عند طبيب تاني.');
  }
  if (appointment.status === 'Cancelled') throw badRequest('مينفعش توثق كشف في حجز ملغي.');

  const existing = db.get('SELECT id FROM medical_records WHERE appointment_id = ?', [appointment.id]);
  if (existing) throw badRequest('تم توثيق الكشف ده بالفعل.');

  const symptoms = String(form.symptoms || '').trim();
  const diagnosis = String(form.diagnosis || '').trim();
  if (!symptoms || !diagnosis) throw badRequest('الأعراض والتشخيص مطلوبين.');

  const meds = (Array.isArray(form.meds) ? form.meds : [])
    .map((med) => ({
      name: String((med && med.name) || '').trim(),
      dosage: String((med && med.dosage) || '').trim(),
      frequency: String((med && med.frequency) || '').trim(),
      duration: String((med && med.duration) || '').trim()
    }))
    .filter((med) => med.name !== '');

  const planDescription = String(form.planDescription || '').trim();

  const recordId = db.transaction(() => {
    const record = db.run(
      'INSERT INTO medical_records (appointment_id, patient_id, doctor_id, recorded_at, blood_type, allergies, chronic_conditions, symptoms, diagnosis, notes) ' +
      'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        appointment.id,
        appointment.patientId,
        appointment.doctorId,
        nowStamp(),
        String(form.bloodType || '').trim(),
        String(form.allergies || '').trim(),
        String(form.chronic || '').trim(),
        symptoms,
        diagnosis,
        String(form.notes || '').trim()
      ]
    );

    if (meds.length) {
      const prescription = db.run(
        'INSERT INTO prescriptions (record_id, patient_id, doctor_id, prescription_date, notes, status) ' +
        "VALUES (?, ?, ?, ?, ?, 'Active')",
        [
          record.id,
          appointment.patientId,
          appointment.doctorId,
          todayISO(),
          String(form.prescriptionNotes || '').trim()
        ]
      );
      meds.forEach((med, index) => {
        db.run(
          'INSERT INTO prescription_items (prescription_id, position, name, dosage, frequency, duration) VALUES (?, ?, ?, ?, ?, ?)',
          [prescription.id, index, med.name, med.dosage, med.frequency, med.duration]
        );
      });
    }

    if (planDescription) {
      const startDate = String(form.planStart || '').trim() || todayISO();
      const endDate = String(form.planEnd || '').trim() || null;
      db.run(
        'INSERT INTO treatment_plans (record_id, patient_id, doctor_id, description, start_date, end_date, status) ' +
        "VALUES (?, ?, ?, ?, ?, ?, 'Active')",
        [record.id, appointment.patientId, appointment.doctorId, planDescription, startDate, endDate]
      );
    }

    db.run("UPDATE appointments SET status = 'Completed' WHERE id = ?", [appointment.id]);
    db.run(
      "UPDATE queue_tickets SET status = 'Completed', completed_at = ? WHERE appointment_id = ? AND status IN ('Waiting', 'Called', 'Serving')",
      [nowStamp(), appointment.id]
    );

    return record.id;
  });

  return db.get(RECORD_SELECT + 'WHERE r.id = ?', [recordId]);
}

function completePlan(planId, user) {
  const plan = db.get(PLAN_SELECT + 'WHERE p.id = ?', [Number(planId)]);
  if (!plan) throw notFound('الخطة غير موجودة.');
  if (user.role === 'Doctor' && plan.doctorId !== user.doctorId) {
    throw forbidden('مش مسموح تعدل خطة طبيب تاني.');
  }
  db.run("UPDATE treatment_plans SET status = 'Completed' WHERE id = ?", [plan.id]);
  return db.get(PLAN_SELECT + 'WHERE p.id = ?', [plan.id]);
}

module.exports = { listRecords, listPrescriptions, listPlans, saveClinical, completePlan };
