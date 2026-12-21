/* ============================================================================
   خدمة الطابور الذكي (QR queue)
   التذكرة بتتولد بتسجيل الحضور، ورقم الدور بيتزود كل يوم من أول واحد.
   ============================================================================ */

const { db } = require('../db');
const { badRequest, notFound } = require('../errors');
const { todayISO, nowStamp } = require('../time');

const TICKET_SELECT =
  'SELECT t.id, t.appointment_id AS appointmentId, t.doctor_id AS doctorId, t.patient_id AS patientId, ' +
  '       t.code, t.queue_number AS queueNumber, t.status, t.check_in_time AS checkInTime, ' +
  '       t.ticket_date AS date, t.completed_at AS completedAt ' +
  'FROM queue_tickets t ';

const ALLOWED_STATUSES = ['Waiting', 'Called', 'Serving', 'Completed', 'Skipped', 'Cancelled'];

function todayTickets() {
  return db.all(TICKET_SELECT + 'WHERE t.ticket_date = ? ORDER BY t.queue_number', [todayISO()]);
}

function findTicket(id) {
  return db.get(TICKET_SELECT + 'WHERE t.id = ?', [Number(id)]);
}

/** الطبيب يشوف تذاكر عيادته بس */
function ticketsForUser(user) {
  const all = todayTickets();
  if (user && user.role === 'Doctor') return all.filter((t) => t.doctorId === user.doctorId);
  return all;
}

function updateStatus(ticketId, status, user) {
  if (!ALLOWED_STATUSES.includes(status)) throw badRequest('حالة التذكرة غير معروفة.');
  const ticket = findTicket(ticketId);
  if (!ticket) throw notFound('التذكرة غير موجودة.');
  if (user.role === 'Doctor' && ticket.doctorId !== user.doctorId) {
    throw badRequest('الطبيب يقدر يتحكم في تذاكر عيادته هو بس.');
  }

  db.transaction(() => {
    db.run('UPDATE queue_tickets SET status = ?, completed_at = ? WHERE id = ?', [
      status,
      status === 'Completed' ? nowStamp() : ticket.completedAt || null,
      ticket.id
    ]);

    if (status === 'Completed') {
      db.run("UPDATE appointments SET status = 'Completed' WHERE id = ?", [ticket.appointmentId]);
    }
    if (status === 'Waiting' || status === 'Called' || status === 'Serving') {
      db.run("UPDATE appointments SET status = 'CheckedIn' WHERE id = ? AND status <> 'Completed'", [
        ticket.appointmentId
      ]);
    }
    if (status === 'Cancelled' || status === 'Skipped') {
      db.run("UPDATE appointments SET status = 'CheckedIn' WHERE id = ? AND status = 'CheckedIn'", [
        ticket.appointmentId
      ]);
    }
  });

  return findTicket(ticket.id);
}

/**
 * نداء التذكرة التالية: اللي داخل الكشف يخلص، اللي اتنادى يدخل،
 * وأول واحد في الانتظار يتنادى.
 */
function callNext(user) {
  const tickets = ticketsForUser(user).filter((t) => ['Waiting', 'Called', 'Serving'].includes(t.status));
  if (!tickets.length) throw badRequest('لا توجد تذاكر في الانتظار حالياً.');

  const serving = tickets.find((t) => t.status === 'Serving');
  const called = tickets.find((t) => t.status === 'Called');
  const waiting = tickets.find((t) => t.status === 'Waiting');

  db.transaction(() => {
    if (serving) {
      db.run("UPDATE queue_tickets SET status = 'Completed', completed_at = ? WHERE id = ?", [nowStamp(), serving.id]);
      db.run("UPDATE appointments SET status = 'Completed' WHERE id = ?", [serving.appointmentId]);
    }
    if (called) {
      db.run("UPDATE queue_tickets SET status = 'Serving' WHERE id = ?", [called.id]);
    }
    if (waiting) {
      db.run("UPDATE queue_tickets SET status = 'Called' WHERE id = ?", [waiting.id]);
    }
  });

  if (!waiting) throw badRequest('لا توجد تذاكر في الانتظار حالياً.');
  return findTicket(waiting.id);
}

module.exports = { todayTickets, ticketsForUser, findTicket, updateStatus, callNext, ALLOWED_STATUSES };
