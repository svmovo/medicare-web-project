/* ============================================================================
   خدمة المواعيد (BLL) - كل قواعد الحجز هنا في مكان واحد،
   ومفيش أي طريقة للعميل يتحايل عليها لأنها بتتنفذ في السيرفر.
   ============================================================================ */

const { db } = require('../db');
const { badRequest, notFound, forbidden } = require('../errors');
const { todayISO, nowTime, toMinutes, dayName, isValidDate, isValidTime } = require('../time');

const DAYS_AR = {
  Saturday: 'السبت', Sunday: 'الأحد', Monday: 'الاثنين', Tuesday: 'الثلاثاء',
  Wednesday: 'الأربعاء', Thursday: 'الخميس', Friday: 'الجمعة'
};

const APPOINTMENT_SELECT =
  'SELECT a.id, a.patient_id AS patientId, a.doctor_id AS doctorId, a.appointment_date AS date, ' +
  '       a.start_time AS start, a.end_time AS end, a.status, a.queue_number AS queueNumber ' +
  'FROM appointments a ';

function findAppointment(id) {
  return db.get(APPOINTMENT_SELECT + 'WHERE a.id = ?', [Number(id)]);
}

function doctorWithHours(doctorId) {
  const doctor = db.get(
    'SELECT d.id, u.full_name AS name, u.phone, d.specialization_id AS specializationId, ' +
    '       d.consultation_fee AS fee, d.years_experience AS years, d.is_active AS active ' +
    'FROM doctors d JOIN users u ON u.id = d.user_id WHERE d.id = ?',
    [Number(doctorId)]
  );
  if (!doctor) return null;
  doctor.active = Boolean(doctor.active);
  doctor.hours = db.all(
    'SELECT id, day_of_week AS day, start_time AS start, end_time AS end, slot_minutes AS slot ' +
    'FROM working_hours WHERE doctor_id = ? ORDER BY id',
    [doctor.id]
  ).map((h) => ({ id: h.id, day: h.day, start: h.start, end: h.end, slot: Number(h.slot) }));
  return doctor;
}

/** المواعيد المتاحة لطبيب في يوم معين (نفس شبكة مواعيده ناقص المحجوز) */
function availableSlots(doctorId, date) {
  if (!isValidDate(date)) throw badRequest('التاريخ غير صحيح.');
  const doctor = doctorWithHours(doctorId);
  if (!doctor) throw notFound('الطبيب غير موجود.');
  if (!doctor.active) throw badRequest('هذا الطبيب غير متاح للحجز حالياً.');

  const shift = doctor.hours.find((h) => h.day === dayName(date));
  if (!shift) return { date, day: dayName(date), working: false, slots: [] };

  const booked = new Set(
    db.all(
      "SELECT start_time AS start FROM appointments WHERE doctor_id = ? AND appointment_date = ? AND status <> 'Cancelled'",
      [doctor.id, date]
    ).map((row) => row.start)
  );

  const slots = [];
  doctor.hours.filter((h) => h.day === shift.day).forEach((s) => {
    for (let t = toMinutes(s.start); t + s.slot <= toMinutes(s.end); t += s.slot) {
      const start = padTime(t);
      slots.push({ start, end: padTime(t + s.slot), available: !booked.has(start) });
    }
  });
  return { date, day: shift.day, working: true, shift, slots };
}

function padTime(minutes) {
  return String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
}

/* --------------------------------- الحجز --------------------------------- */

function book({ patientId, doctorId, date, start, end }) {
  const patient = db.get('SELECT id FROM patients WHERE id = ?', [Number(patientId)]);
  if (!patient) throw badRequest('المريض غير موجود.');

  const doctor = doctorWithHours(doctorId);
  if (!doctor) throw badRequest('الطبيب غير موجود.');
  if (!doctor.active) throw badRequest('هذا الطبيب غير متاح للحجز حالياً.');

  if (!isValidDate(date)) throw badRequest('من فضلك اختر التاريخ.');
  if (!isValidTime(start) || !isValidTime(end)) throw badRequest('من فضلك اختر الوقت.');
  if (toMinutes(end) <= toMinutes(start)) throw badRequest('وقت نهاية الحجز لازم يكون بعد وقت البداية.');

  const today = todayISO();
  if (date < today) throw badRequest('لا يمكن الحجز في تاريخ سابق.');
  if (date === today && toMinutes(start) <= toMinutes(nowTime())) {
    throw badRequest('الوقت ده فات خلاص، اختر وقت لاحق.');
  }

  const day = dayName(date);
  const dayShifts = doctor.hours.filter((h) => h.day === day);
  if (!dayShifts.length) {
    const workingDays = doctor.hours.map((h) => DAYS_AR[h.day]).join(' • ');
    throw badRequest('الطبيب لا يعمل يوم ' + (DAYS_AR[day] || day) + '. أيام العمل: ' + workingDays + '.');
  }

  // ممكن يكون للطبيب أكتر من ميعاد في نفس اليوم، فبندور على الميعاد اللي الوقت جواه
  const shift = dayShifts.find((s) =>
    toMinutes(start) >= toMinutes(s.start) && toMinutes(end) <= toMinutes(s.end)
  );
  if (!shift) {
    throw badRequest('الوقت المختار خارج ساعات عمل الطبيب في هذا اليوم.');
  }

  if ((toMinutes(start) - toMinutes(shift.start)) % shift.slot !== 0) {
    throw badRequest('الوقت المختار غير متوافق مع مدة الكشف (' + shift.slot + ' دقيقة).');
  }
  if ((toMinutes(end) - toMinutes(start)) % shift.slot !== 0) {
    throw badRequest('مدة الكشف لازم تكون ' + shift.slot + ' دقيقة أو مضاعفاتها.');
  }

  const doctorClash = db.get(
    "SELECT id FROM appointments WHERE doctor_id = ? AND appointment_date = ? AND status <> 'Cancelled' " +
    'AND ? < end_time AND ? > start_time',
    [doctor.id, date, start, end]
  );
  if (doctorClash) throw badRequest('هذا الموعد محجوز بالفعل، من فضلك اختر وقتاً آخر.');

  const patientClash = db.get(
    "SELECT id FROM appointments WHERE patient_id = ? AND appointment_date = ? AND status <> 'Cancelled' " +
    'AND ? < end_time AND ? > start_time',
    [patient.id, date, start, end]
  );
  if (patientClash) throw badRequest('لديك حجز آخر في نفس الوقت.');

  let appointmentId;
  try {
    const inserted = db.run(
      'INSERT INTO appointments (patient_id, doctor_id, appointment_date, start_time, end_time, status) ' +
      "VALUES (?, ?, ?, ?, ?, 'Scheduled')",
      [patient.id, doctor.id, date, start, end]
    );
    appointmentId = inserted.id;
  } catch (err) {
    // لو اتنين حجزوا نفس السلوت في نفس اللحظة، الفهرس الفريد بيمنع التاني
    if (/UNIQUE|constraint/i.test(String(err && err.message))) {
      throw badRequest('هذا الموعد محجوز بالفعل، من فضلك اختر وقتاً آخر.');
    }
    throw err;
  }

  return findAppointment(appointmentId);
}

/* -------------------------------- الإلغاء -------------------------------- */

function cancel(appointmentId, user) {
  const appointment = findAppointment(appointmentId);
  if (!appointment) throw notFound('الحجز غير موجود.');

  if (user.role === 'Patient' && appointment.patientId !== user.patientId) {
    throw forbidden('مش مسموح تلغي حجز مريض تاني.');
  }
  if (user.role === 'Doctor' && appointment.doctorId !== user.doctorId) {
    throw forbidden('الطبيب يقدر يلغي حجوزاته هو بس.');
  }

  if (appointment.status === 'Cancelled') throw badRequest('هذا الحجز ملغي بالفعل.');
  if (appointment.status === 'Completed') throw badRequest('لا يمكن إلغاء حجز مكتمل.');
  if (appointment.status === 'CheckedIn') {
    throw badRequest('المريض سجل حضوره بالفعل، مينفعش تلغي الحجز دلوقتي.');
  }

  db.transaction(() => {
    db.run("UPDATE appointments SET status = 'Cancelled' WHERE id = ?", [appointment.id]);
    db.run("UPDATE queue_tickets SET status = 'Cancelled' WHERE appointment_id = ?", [appointment.id]);
  });

  return findAppointment(appointment.id);
}

/* ------------------------------- تسجيل الحضور ---------------------------- */

function checkIn(appointmentId) {
  const appointment = findAppointment(appointmentId);
  if (!appointment) throw notFound('الحجز غير موجود.');

  if (appointment.status === 'CheckedIn') throw badRequest('تم تسجيل حضور هذا الحجز بالفعل.');
  if (appointment.status === 'Cancelled') throw badRequest('لا يمكن تسجيل حضور حجز ملغي.');
  if (appointment.status === 'Completed') throw badRequest('هذا الحجز مكتمل بالفعل.');

  const today = todayISO();
  if (appointment.date !== today) {
    throw badRequest('تسجيل الحضور متاح في يوم الموعد فقط (' + appointment.date + ').');
  }

  const result = db.transaction(() => {
    const last = db.get(
      'SELECT MAX(queue_number) AS maxNumber FROM queue_tickets WHERE ticket_date = ?',
      [today]
    );
    const nextNumber = Number((last && last.maxNumber) || 0) + 1;
    const code = 'Q-' + String(nextNumber).padStart(3, '0');

    const ticket = db.run(
      'INSERT INTO queue_tickets (appointment_id, doctor_id, patient_id, ticket_date, queue_number, code, status, check_in_time) ' +
      "VALUES (?, ?, ?, ?, ?, ?, 'Waiting', ?)",
      [appointment.id, appointment.doctorId, appointment.patientId, today, nextNumber, code, nowTime()]
    );

    db.run("UPDATE appointments SET status = 'CheckedIn', queue_number = ? WHERE id = ?", [
      nextNumber,
      appointment.id
    ]);

    return { ticketId: ticket.id, queueNumber: nextNumber, code };
  });

  return {
    appointment: findAppointment(appointment.id),
    ticket: findTicket(result.ticketId),
    queueNumber: result.queueNumber
  };
}

function findTicket(id) {
  return db.get(
    'SELECT id, appointment_id AS appointmentId, doctor_id AS doctorId, patient_id AS patientId, ' +
    '       code, queue_number AS queueNumber, status, check_in_time AS checkInTime, ticket_date AS date, ' +
    '       completed_at AS completedAt ' +
    'FROM queue_tickets WHERE id = ?',
    [Number(id)]
  );
}

/* ------------------------------ قراءة المواعيد --------------------------- */

function listAppointments(user, filters = {}) {
  const where = [];
  const params = [];

  if (user.role === 'Doctor') {
    where.push('a.doctor_id = ?');
    params.push(user.doctorId);
  } else if (user.role === 'Patient') {
    where.push('a.patient_id = ?');
    params.push(user.patientId);
  }

  if (filters.status) {
    where.push('a.status = ?');
    params.push(filters.status);
  }
  if (filters.doctorId) {
    where.push('a.doctor_id = ?');
    params.push(Number(filters.doctorId));
  }
  if (filters.patientId) {
    where.push('a.patient_id = ?');
    params.push(Number(filters.patientId));
  }
  if (filters.date) {
    where.push('a.appointment_date = ?');
    params.push(filters.date);
  }

  const sql = APPOINTMENT_SELECT + (where.length ? 'WHERE ' + where.join(' AND ') + ' ' : '') +
    'ORDER BY a.appointment_date DESC, a.start_time DESC';
  return db.all(sql, params);
}

module.exports = {
  book,
  cancel,
  checkIn,
  listAppointments,
  findAppointment,
  findTicket,
  doctorWithHours,
  availableSlots,
  DAYS_AR
};
