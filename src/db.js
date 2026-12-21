/* ============================================================================
   طبقة الوصول لقاعدة البيانات (DAL)
   بتشتغل بـ node:sqlite المدمج في Node.js 22.5+ (من غير أي مكاتب native)،
   ولو النسخة أقدم بترجع لـ better-sqlite3 لو كان متثبت.
   الاتنين ليهم نفس الواجهة تقريبًا، فالتغليف هنا بيوحّدها.
   ============================================================================ */

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = process.env.MEDICARE_DB || path.join(DATA_DIR, 'medicare.db');
const SCHEMA_FILE = path.join(__dirname, 'schema.sql');

function openConnection(file) {
  try {
    // Node.js 22.5+ : قاعدة بيانات SQLite مدمجة، مش محتاجة أي تثبيت أو compiler
    const { DatabaseSync } = require('node:sqlite');
    const raw = new DatabaseSync(file);
    return { driver: 'node:sqlite', raw };
  } catch (err) {
    try {
      const Database = require('better-sqlite3');
      const raw = new Database(file);
      return { driver: 'better-sqlite3', raw };
    } catch (err2) {
      throw new Error(
        'مش لاقي محرك SQLite. استخدم Node.js 22.5 أو أحدث (فيه node:sqlite مدمج) ' +
        'أو ثبّت better-sqlite3. النسخة الحالية: ' + process.version
      );
    }
  }
}

if (DB_FILE !== ':memory:') {
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
}

const { driver, raw } = openConnection(DB_FILE);

raw.exec('PRAGMA foreign_keys = ON;');
if (driver === 'better-sqlite3') raw.pragma('journal_mode = WAL');
else raw.exec('PRAGMA journal_mode = WAL;');

const db = {
  driver,
  file: DB_FILE,
  raw,

  exec(sql) {
    raw.exec(sql);
  },

  /** تنفيذ أمر وإرجاع { changes, id } */
  run(sql, params = []) {
    const result = raw.prepare(sql).run(...params);
    return {
      changes: Number(result.changes || 0),
      id: result.lastInsertRowid === undefined ? null : Number(result.lastInsertRowid)
    };
  },

  /** صف واحد أو undefined */
  get(sql, params = []) {
    return raw.prepare(sql).get(...params);
  },

  /** كل الصفوف */
  all(sql, params = []) {
    return raw.prepare(sql).all(...params);
  },

  /** تنفيذ مجموعة عمليات في transaction واحدة */
  transaction(fn) {
    raw.exec('BEGIN');
    try {
      const result = fn();
      raw.exec('COMMIT');
      return result;
    } catch (err) {
      try { raw.exec('ROLLBACK'); } catch (e) { /* اتصال مقفول */ }
      throw err;
    }
  },

  /** إنشاء الجداول لو مش موجودة */
  migrate() {
    const schema = fs.readFileSync(SCHEMA_FILE, 'utf8');
    raw.exec(schema);
  },

  getMeta(key) {
    const row = db.get('SELECT value FROM app_meta WHERE key = ?', [key]);
    return row ? row.value : null;
  },

  setMeta(key, value) {
    db.run(
      'INSERT INTO app_meta (key, value) VALUES (?, ?) ' +
      'ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      [key, String(value)]
    );
  },

  close() {
    raw.close();
  }
};

module.exports = { db, DB_FILE };
