/* أدوات التاريخ والوقت (كل الحسابات بالتوقيت المحلي للجهاز) */

const DAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function pad(n) {
  return String(n).padStart(2, '0');
}

function todayISO() {
  const d = new Date();
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}

function nowTime() {
  const d = new Date();
  return pad(d.getHours()) + ':' + pad(d.getMinutes());
}

function nowStamp() {
  const d = new Date();
  return todayISO() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
}

function toMinutes(time) {
  const parts = String(time).split(':');
  return Number(parts[0]) * 60 + Number(parts[1] || 0);
}

function toTime(minutes) {
  return pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60);
}

function dayName(isoDate) {
  const parts = String(isoDate).split('-');
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return DAYS_EN[d.getDay()];
}

function isValidDate(isoDate) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(isoDate || '')) && !Number.isNaN(Date.parse(isoDate));
}

function isValidTime(value) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value || ''));
}

module.exports = { DAYS_EN, todayISO, nowTime, nowStamp, toMinutes, toTime, dayName, isValidDate, isValidTime };
