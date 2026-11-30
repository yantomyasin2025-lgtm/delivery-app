import { Pool } from 'pg';
import bcrypt from 'bcryptjs';

let pool: Pool | null = null;

function getPool(): Pool {
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL_POOLED ?? process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
    });
  }
  return pool;
}

export async function initDb() {
  const client = await getPool().connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        name TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'driver',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS surat_jalan (
        id TEXT PRIMARY KEY,
        nomor_sj TEXT UNIQUE NOT NULL,
        tanggal_cetak TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        status TEXT NOT NULL DEFAULT 'printed',
        driver_id TEXT REFERENCES users(id),
        created_by TEXT NOT NULL REFERENCES users(id),
        tujuan TEXT NOT NULL,
        keterangan TEXT,
        delivered_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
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
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    // Seed admin users if none exist
    const { rows } = await client.query("SELECT COUNT(*) as c FROM users WHERE role = 'admin'");
    if (parseInt(rows[0].c) === 0) {
      const defaultPassword = await bcrypt.hash('admin123', 10);
      const driverPassword = await bcrypt.hash('sopir123', 10);

      const admins = [
        ['user-1', 'admin', defaultPassword, 'Admin', 'admin'],
        ['user-2', 'yanto', defaultPassword, 'Pak Yanto', 'admin'],
        ['user-3', 'prima', defaultPassword, 'Prima', 'admin'],
        ['user-4', 'iwan', defaultPassword, 'Iwan', 'admin'],
        ['user-5', 'ipang', defaultPassword, 'Ipang', 'admin'],
      ];
      const drivers = [
        ['driver-1', 'budi', driverPassword, 'Budi Santoso', 'driver'],
        ['driver-2', 'agus', driverPassword, 'Agus Prasetyo', 'driver'],
        ['driver-3', 'dedi', driverPassword, 'Dedi Kurniawan', 'driver'],
      ];

      for (const u of [...admins, ...drivers]) {
        await client.query(
          'INSERT INTO users (id, username, password, name, role) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',
          u
        );
      }
    }
  } finally {
    client.release();
  }
}

export async function getUserByUsername(username: string) {
  const { rows } = await getPool().query('SELECT * FROM users WHERE username = $1', [username]);
  return rows[0] || null;
}

export async function getUserById(id: string) {
  const { rows } = await getPool().query('SELECT id, username, name, role FROM users WHERE id = $1', [id]);
  return rows[0] || null;
}

export async function getDrivers() {
  const { rows } = await getPool().query("SELECT id, username, name FROM users WHERE role = 'driver' ORDER BY name");
  return rows;
}

export async function getAllUsers() {
  const { rows } = await getPool().query('SELECT id, username, name, role, created_at FROM users ORDER BY name');
  return rows;
}

export async function createUser(id: string, username: string, password: string, name: string, role: string) {
  await getPool().query(
    'INSERT INTO users (id, username, password, name, role) VALUES ($1,$2,$3,$4,$5)',
    [id, username, password, name, role]
  );
}

export async function getSuratJalanList(filters?: { status?: string; driverId?: string }) {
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

  if (filters?.status) { conditions.push(`sj.status = $${params.length + 1}`); params.push(filters.status); }
  if (filters?.driverId) { conditions.push(`sj.driver_id = $${params.length + 1}`); params.push(filters.driverId); }

  if (conditions.length) query += ' WHERE ' + conditions.join(' AND ');
  query += ' GROUP BY sj.id, u.name, c.name ORDER BY sj.created_at DESC';

  const { rows } = await getPool().query(query, params);
  return rows;
}

export async function getSuratJalanById(id: string) {
  const { rows: sjRows } = await getPool().query(`
    SELECT sj.*, u.name as driver_name, c.name as created_by_name
    FROM surat_jalan sj
    LEFT JOIN users u ON sj.driver_id = u.id
    LEFT JOIN users c ON sj.created_by = c.id
    WHERE sj.id = $1
  `, [id]);

  if (!sjRows[0]) return null;

  const { rows: items } = await getPool().query('SELECT * FROM sj_items WHERE surat_jalan_id = $1', [id]);
  const { rows: docs } = await getPool().query(`
    SELECT dd.*, u.name as uploader_name
    FROM delivery_docs dd
    LEFT JOIN users u ON dd.uploaded_by = u.id
    WHERE dd.surat_jalan_id = $1
    ORDER BY dd.created_at DESC
  `, [id]);

  return { ...sjRows[0], items, docs };
}

export async function createSuratJalan(data: {
  id: string;
  nomor_sj: string;
  tujuan: string;
  keterangan?: string;
  created_by: string;
  items: { id: string; nama_barang: string; qty: number; satuan: string }[];
}) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    await client.query(
      'INSERT INTO surat_jalan (id, nomor_sj, tujuan, keterangan, created_by) VALUES ($1,$2,$3,$4,$5)',
      [data.id, data.nomor_sj, data.tujuan, data.keterangan || null, data.created_by]
    );
    for (const item of data.items) {
      await client.query(
        'INSERT INTO sj_items (id, surat_jalan_id, nama_barang, qty, satuan) VALUES ($1,$2,$3,$4,$5)',
        [item.id, data.id, item.nama_barang, item.qty, item.satuan]
      );
    }
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

export async function assignDriver(sjId: string, driverId: string) {
  await getPool().query(
    "UPDATE surat_jalan SET driver_id=$1, status='assigned', updated_at=NOW() WHERE id=$2",
    [driverId, sjId]
  );
}

export async function markDelivered(sjId: string) {
  await getPool().query(
    "UPDATE surat_jalan SET status='delivered', delivered_at=NOW(), updated_at=NOW() WHERE id=$1",
    [sjId]
  );
}

export async function addDeliveryDoc(data: {
  id: string;
  surat_jalan_id: string;
  uploaded_by: string;
  file_url: string;
  file_name: string;
  notes?: string;
}) {
  await getPool().query(
    'INSERT INTO delivery_docs (id, surat_jalan_id, uploaded_by, file_url, file_name, notes) VALUES ($1,$2,$3,$4,$5,$6)',
    [data.id, data.surat_jalan_id, data.uploaded_by, data.file_url, data.file_name, data.notes || null]
  );
}

export async function getReportData(period: 'day' | 'week' | 'month', date?: string) {
  const refDate = date || new Date().toISOString().split('T')[0];
  let startDate: string;
  let endDate: string;

  if (period === 'day') {
    startDate = refDate + 'T00:00:00Z';
    endDate = refDate + 'T23:59:59Z';
  } else if (period === 'week') {
    const d = new Date(refDate);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    d.setDate(diff);
    startDate = d.toISOString().split('T')[0] + 'T00:00:00Z';
    const end = new Date(d);
    end.setDate(end.getDate() + 6);
    endDate = end.toISOString().split('T')[0] + 'T23:59:59Z';
  } else {
    const d = new Date(refDate);
    startDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01T00:00:00Z`;
    const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    endDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${lastDay.getDate()}T23:59:59Z`;
  }

  const pool = getPool();
  const { rows: summary } = await pool.query(`
    SELECT
      COUNT(*) as total,
      SUM(CASE WHEN status='printed' THEN 1 ELSE 0 END) as printed,
      SUM(CASE WHEN status='assigned' THEN 1 ELSE 0 END) as assigned,
      SUM(CASE WHEN status='delivered' THEN 1 ELSE 0 END) as delivered
    FROM surat_jalan WHERE created_at BETWEEN $1 AND $2
  `, [startDate, endDate]);

  const { rows: byDriver } = await pool.query(`
    SELECT u.name as driver_name, COUNT(*) as total,
      SUM(CASE WHEN sj.status='delivered' THEN 1 ELSE 0 END) as delivered
    FROM surat_jalan sj
    LEFT JOIN users u ON sj.driver_id = u.id
    WHERE sj.created_at BETWEEN $1 AND $2 AND sj.driver_id IS NOT NULL
    GROUP BY sj.driver_id, u.name ORDER BY total DESC
  `, [startDate, endDate]);

  const { rows: list } = await pool.query(`
    SELECT sj.*, u.name as driver_name
    FROM surat_jalan sj LEFT JOIN users u ON sj.driver_id = u.id
    WHERE sj.created_at BETWEEN $1 AND $2
    ORDER BY sj.created_at DESC
  `, [startDate, endDate]);

  return { summary: summary[0], byDriver, list, startDate, endDate };
}
