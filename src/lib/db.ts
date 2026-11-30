import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const DB_PATH = path.join(process.cwd(), 'data', 'delivery.db');

// Ensure data directory exists
const dataDir = path.join(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

let db: Database.Database;

function getDb(): Database.Database {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    initDb(db);
  }
  return db;
}

function initDb(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'driver',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS surat_jalan (
      id TEXT PRIMARY KEY,
      nomor_sj TEXT UNIQUE NOT NULL,
      tanggal_cetak TEXT NOT NULL DEFAULT (datetime('now')),
      status TEXT NOT NULL DEFAULT 'printed',
      driver_id TEXT REFERENCES users(id),
      created_by TEXT NOT NULL REFERENCES users(id),
      tujuan TEXT NOT NULL,
      keterangan TEXT,
      delivered_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sj_items (
      id TEXT PRIMARY KEY,
      surat_jalan_id TEXT NOT NULL REFERENCES surat_jalan(id) ON DELETE CASCADE,
      nama_barang TEXT NOT NULL,
      qty INTEGER NOT NULL,
      satuan TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS delivery_docs (
      id TEXT PRIMARY KEY,
      surat_jalan_id TEXT NOT NULL REFERENCES surat_jalan(id) ON DELETE CASCADE,
      uploaded_by TEXT NOT NULL REFERENCES users(id),
      file_url TEXT NOT NULL,
      file_name TEXT NOT NULL,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Seed admin users if not exists
  const adminCount = (db.prepare('SELECT COUNT(*) as c FROM users WHERE role = ?').get('admin') as { c: number }).c;
  if (adminCount === 0) {
    const bcrypt = require('bcryptjs');
    const defaultPassword = bcrypt.hashSync('admin123', 10);

    const insert = db.prepare('INSERT OR IGNORE INTO users (id, username, password, name, role) VALUES (?, ?, ?, ?, ?)');
    const admins = [
      ['user-1', 'admin', defaultPassword, 'Admin', 'admin'],
      ['user-2', 'yanto', defaultPassword, 'Pak Yanto', 'admin'],
      ['user-3', 'prima', defaultPassword, 'Prima', 'admin'],
      ['user-4', 'iwan', defaultPassword, 'Iwan', 'admin'],
      ['user-5', 'ipang', defaultPassword, 'Ipang', 'admin'],
    ];
    for (const a of admins) insert.run(...a);

    // Seed some drivers
    const driverPassword = bcrypt.hashSync('sopir123', 10);
    const drivers = [
      ['driver-1', 'budi', driverPassword, 'Budi Santoso', 'driver'],
      ['driver-2', 'agus', driverPassword, 'Agus Prasetyo', 'driver'],
      ['driver-3', 'dedi', driverPassword, 'Dedi Kurniawan', 'driver'],
    ];
    for (const d of drivers) insert.run(...d);
  }
}

export function getAllUsers() {
  return getDb().prepare('SELECT id, username, name, role, created_at FROM users ORDER BY name').all();
}

export function getDrivers() {
  return getDb().prepare('SELECT id, username, name FROM users WHERE role = ? ORDER BY name').all('driver');
}

export function getUserByUsername(username: string) {
  return getDb().prepare('SELECT * FROM users WHERE username = ?').get(username);
}

export function getUserById(id: string) {
  return getDb().prepare('SELECT id, username, name, role FROM users WHERE id = ?').get(id);
}

export function createUser(id: string, username: string, password: string, name: string, role: string) {
  return getDb().prepare('INSERT INTO users (id, username, password, name, role) VALUES (?, ?, ?, ?, ?)').run(id, username, password, name, role);
}

export function getSuratJalanList(filters?: { status?: string; driverId?: string }) {
  let query = `
    SELECT sj.*,
      u.name as driver_name,
      c.name as created_by_name,
      COUNT(DISTINCT si.id) as item_count,
      COUNT(DISTINCT dd.id) as doc_count
    FROM surat_jalan sj
    LEFT JOIN users u ON sj.driver_id = u.id
    LEFT JOIN users c ON sj.created_by = c.id
    LEFT JOIN sj_items si ON sj.id = si.surat_jalan_id
    LEFT JOIN delivery_docs dd ON sj.id = dd.surat_jalan_id
  `;
  const conditions: string[] = [];
  const params: string[] = [];

  if (filters?.status) { conditions.push('sj.status = ?'); params.push(filters.status); }
  if (filters?.driverId) { conditions.push('sj.driver_id = ?'); params.push(filters.driverId); }

  if (conditions.length) query += ' WHERE ' + conditions.join(' AND ');
  query += ' GROUP BY sj.id ORDER BY sj.created_at DESC';

  return getDb().prepare(query).all(...params);
}

export function getSuratJalanById(id: string) {
  const sj = getDb().prepare(`
    SELECT sj.*, u.name as driver_name, c.name as created_by_name
    FROM surat_jalan sj
    LEFT JOIN users u ON sj.driver_id = u.id
    LEFT JOIN users c ON sj.created_by = c.id
    WHERE sj.id = ?
  `).get(id);

  if (!sj) return null;

  const items = getDb().prepare('SELECT * FROM sj_items WHERE surat_jalan_id = ?').all(id);
  const docs = getDb().prepare(`
    SELECT dd.*, u.name as uploader_name
    FROM delivery_docs dd
    LEFT JOIN users u ON dd.uploaded_by = u.id
    WHERE dd.surat_jalan_id = ?
    ORDER BY dd.created_at DESC
  `).all(id);

  return { ...sj as object, items, docs };
}

export function createSuratJalan(data: {
  id: string;
  nomor_sj: string;
  tujuan: string;
  keterangan?: string;
  created_by: string;
  items: { id: string; nama_barang: string; qty: number; satuan: string }[];
}) {
  const db = getDb();
  const insertSJ = db.prepare(`
    INSERT INTO surat_jalan (id, nomor_sj, tujuan, keterangan, created_by)
    VALUES (?, ?, ?, ?, ?)
  `);
  const insertItem = db.prepare(`
    INSERT INTO sj_items (id, surat_jalan_id, nama_barang, qty, satuan)
    VALUES (?, ?, ?, ?, ?)
  `);

  const transaction = db.transaction(() => {
    insertSJ.run(data.id, data.nomor_sj, data.tujuan, data.keterangan || null, data.created_by);
    for (const item of data.items) {
      insertItem.run(item.id, data.id, item.nama_barang, item.qty, item.satuan);
    }
  });
  transaction();
}

export function assignDriver(sjId: string, driverId: string) {
  return getDb().prepare(`
    UPDATE surat_jalan SET driver_id = ?, status = 'assigned', updated_at = datetime('now')
    WHERE id = ?
  `).run(driverId, sjId);
}

export function markDelivered(sjId: string) {
  return getDb().prepare(`
    UPDATE surat_jalan SET status = 'delivered', delivered_at = datetime('now'), updated_at = datetime('now')
    WHERE id = ?
  `).run(sjId);
}

export function addDeliveryDoc(data: {
  id: string;
  surat_jalan_id: string;
  uploaded_by: string;
  file_url: string;
  file_name: string;
  notes?: string;
}) {
  return getDb().prepare(`
    INSERT INTO delivery_docs (id, surat_jalan_id, uploaded_by, file_url, file_name, notes)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(data.id, data.surat_jalan_id, data.uploaded_by, data.file_url, data.file_name, data.notes || null);
}

export function getReportData(period: 'day' | 'week' | 'month', date?: string) {
  const db = getDb();
  const refDate = date || new Date().toISOString().split('T')[0];

  let startDate: string;
  let endDate: string = refDate + ' 23:59:59';

  if (period === 'day') {
    startDate = refDate + ' 00:00:00';
  } else if (period === 'week') {
    const d = new Date(refDate);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    d.setDate(diff);
    startDate = d.toISOString().split('T')[0] + ' 00:00:00';
    const end = new Date(d);
    end.setDate(end.getDate() + 6);
    endDate = end.toISOString().split('T')[0] + ' 23:59:59';
  } else {
    const d = new Date(refDate);
    startDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01 00:00:00`;
    const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    endDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${lastDay.getDate()} 23:59:59`;
  }

  const summary = db.prepare(`
    SELECT
      COUNT(*) as total,
      SUM(CASE WHEN status = 'printed' THEN 1 ELSE 0 END) as printed,
      SUM(CASE WHEN status = 'assigned' THEN 1 ELSE 0 END) as assigned,
      SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) as delivered
    FROM surat_jalan
    WHERE created_at BETWEEN ? AND ?
  `).get(startDate, endDate);

  const byDriver = db.prepare(`
    SELECT u.name as driver_name, COUNT(*) as total,
      SUM(CASE WHEN sj.status = 'delivered' THEN 1 ELSE 0 END) as delivered
    FROM surat_jalan sj
    LEFT JOIN users u ON sj.driver_id = u.id
    WHERE sj.created_at BETWEEN ? AND ? AND sj.driver_id IS NOT NULL
    GROUP BY sj.driver_id
    ORDER BY total DESC
  `).all(startDate, endDate);

  const list = db.prepare(`
    SELECT sj.*, u.name as driver_name
    FROM surat_jalan sj
    LEFT JOIN users u ON sj.driver_id = u.id
    WHERE sj.created_at BETWEEN ? AND ?
    ORDER BY sj.created_at DESC
  `).all(startDate, endDate);

  return { summary, byDriver, list, startDate, endDate };
}
