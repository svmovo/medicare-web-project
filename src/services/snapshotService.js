/* ============================================================================
   لقطة البيانات (Bootstrap Snapshot)
   السيرفر بيحقنها في كل صفحة HTML عشان الواجهة ترسم فورًا من غير طلبات،
   وبيبعتها كمان مع كل عملية ناجحة عشان الصفحة تحدّث نفسها.
   البيانات بتتقص حسب صلاحية المستخدم: المريض بيشوف بياناته هو بس.
   ============================================================================ */

const { db } = require('../db');
const { todayISO } = require('../time');
const catalog = require('./catalogService');
const admin = require('./adminService');
const clinical = require('./clinicalService');
const queue = require('./queueService');

const EMPTY = {
  specializations: [],
  doctors: [],
  patients: [],
  users: [],
  appointments: [],
  tickets: [],
  records: [],
  prescriptions: [],
  plans: [],
  content: { notifications: [], partners: [], faqs: [], testimonials: [] }
};

function listUsers() {
  return db.all(
    'SELECT u.id, u.full_name AS name, u.email, u.phone, u.role, d.id AS doctorId, p.id AS patientId ' +
    'FROM users u ' +
    'LEFT JOIN doctors  d ON d.user_id = u.id ' +
    'LEFT JOIN patients p ON p.user_id = u.id ' +
    'ORDER BY u.id'
  );
}

function listAppointments() {
  return db.all(
    'SELECT id, patient_id AS patientId, doctor_id AS doctorId, appointment_date AS date, ' +
    '       start_time AS start, end_time AS end, status, queue_number AS queueNumber ' +
    'FROM appointments ORDER BY appointment_date DESC, start_time DESC'
  );
}

function listTickets() {
  return db.all(
    'SELECT id, appointment_id AS appointmentId, doctor_id AS doctorId, patient_id AS patientId, ' +
    '       code, queue_number AS queueNumber, status, check_in_time AS checkInTime, ticket_date AS date, ' +
    '       completed_at AS completedAt ' +
    'FROM queue_tickets ORDER BY ticket_date DESC, queue_number'
  );
}

function counts() {
  const today = todayISO();
  const activeDoctors = db.get('SELECT COUNT(*) AS c FROM doctors WHERE is_active = 1');
  const patients = db.get('SELECT COUNT(*) AS c FROM patients');
  const appointments = db.get('SELECT COUNT(*) AS c FROM appointments');
  const activeQueue = db.get(
    "SELECT COUNT(*) AS c FROM queue_tickets WHERE ticket_date = ? AND status IN ('Waiting', 'Called', 'Serving')",
    [today]
  );
  return {
    doctors: Number(activeDoctors.c),
    patients: Number(patients.c),
    appointments: Number(appointments.c),
    queue: Number(activeQueue.c)
  };
}

/**
 * @param {object|null} user المستخدم الحالي (من الجلسة) أو null للزائر
 */
function buildSnapshot(user) {
  const data = JSON.parse(JSON.stringify(EMPTY));

  data.specializations = catalog.listSpecializations();
  data.doctors = catalog.listDoctors();
  data.content = {
    notifications: admin.listNotifications(),
    partners: admin.listPartners(),
    faqs: admin.listFaqs(),
    testimonials: admin.listTestimonials()
  };

  const allAppointments = listAppointments();
  const allTickets = listTickets();
  const allPatients = catalog.listPatients();

  if (!user) {
    // الزائر: الكتالوج والمحتوى بس + أرقام إحصائية
    return { session: null, data, counts: counts() };
  }

  // قائمة المستخدمين كاملة للمدير بس، وأي حد تاني بيشوف حسابه هو
  data.users = user.role === 'Admin'
    ? listUsers()
    : [{ id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role, doctorId: user.doctorId, patientId: user.patientId }];
  data.tickets = allTickets;

  if (user.role === 'Admin') {
    data.patients = allPatients;
    data.appointments = allAppointments;
    data.records = clinical.listRecords(user);
    data.prescriptions = clinical.listPrescriptions(user);
    data.plans = clinical.listPlans(user);
  } else if (user.role === 'Receptionist') {
    data.patients = allPatients;
    data.appointments = allAppointments;
  } else if (user.role === 'Doctor') {
    data.patients = allPatients;
    data.appointments = allAppointments.filter((a) => a.doctorId === user.doctorId);
    data.records = clinical.listRecords(user);
    data.prescriptions = clinical.listPrescriptions(user);
    data.plans = clinical.listPlans(user);
  } else {
    // المريض: بياناته هو بس
    data.patients = allPatients.filter((p) => p.id === user.patientId);
    data.appointments = allAppointments.filter((a) => a.patientId === user.patientId);
    data.records = clinical.listRecords(user);
    data.prescriptions = clinical.listPrescriptions(user);
    data.plans = clinical.listPlans(user);
  }

  return { session: user, data, counts: counts() };
}

module.exports = { buildSnapshot, counts, queue };
