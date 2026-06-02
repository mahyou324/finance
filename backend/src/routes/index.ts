import { Router, Request, Response } from 'express';
import { getDatabase } from '../database';

const router = Router();

const ENTITIES = [
  { table: 'companies', idField: 'id', searchFields: ['name', 'email', 'nif'] },
  { table: 'employees', idField: 'id', searchFields: ['first_name', 'last_name', 'email', 'nss'] },
  { table: 'products', idField: 'id', searchFields: ['name', 'sku', 'barcode'] },
  { table: 'clients', idField: 'id', searchFields: ['name', 'email', 'nif'] },
  { table: 'suppliers', idField: 'id', searchFields: ['name', 'email', 'nif'] },
  { table: 'invoices', idField: 'id', searchFields: ['number', 'client_name'] },
  { table: 'payslips', idField: 'id', searchFields: ['employee_name'] },
  { table: 'stock_movements', idField: 'id', searchFields: ['product_name', 'reference'] },
  { table: 'journal_entries', idField: 'id', searchFields: ['label', 'account_code'] },
  { table: 'chart_of_accounts', idField: 'id', searchFields: ['code', 'name'] },
  { table: 'bank_accounts', idField: 'id', searchFields: ['name', 'account_number'] },
  { table: 'audit_logs', idField: 'id', searchFields: ['action', 'table_name'] },
  { table: 'users', idField: 'id', searchFields: ['username', 'email', 'full_name'] },
  { table: 'settings', idField: 'key', searchFields: ['key'] },
];

function generateId(): string {
  const { v4: uuid } = require('uuid');
  return uuid();
}

// Generic CRUD for all entities
ENTITIES.forEach(({ table, idField, searchFields }) => {
  // GET /api/{table} — list all with optional search
  router.get(`/api/${table}`, (req: Request, res: Response) => {
    try {
      const db = getDatabase();
      const { search, limit, offset, sort, order } = req.query;
      let sql = `SELECT * FROM "${table}"`;
      const params: any[] = [];
      if (search && searchFields.length > 0) {
        sql += ` WHERE ${searchFields.map(f => `LOWER(${f}) LIKE ?`).join(' OR ')}`;
        searchFields.forEach(() => params.push(`%${String(search).toLowerCase()}%`));
      }
      sql += ` ORDER BY ${sort && typeof sort === 'string' ? `"${sort.replace(/[^a-zA-Z0-9_]/g, '')}"` : 'created_at'} ${order === 'asc' ? 'ASC' : 'DESC'}`;
      if (limit) { sql += ` LIMIT ?`; params.push(Number(limit)); }
      if (offset) { sql += ` OFFSET ?`; params.push(Number(offset)); }
      const rows = db.prepare(sql).all(...params);
      res.json({ success: true, data: rows, total: rows.length });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // GET /api/{table}/:id — get one record
  router.get(`/api/${table}/:id`, (req: Request, res: Response) => {
    try {
      const db = getDatabase();
      const row = db.prepare(`SELECT * FROM "${table}" WHERE ${idField} = ?`).get(req.params.id);
      if (!row) return res.status(404).json({ success: false, error: 'Not found' });
      res.json({ success: true, data: row });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // POST /api/{table} — create record
  router.post(`/api/${table}`, (req: Request, res: Response) => {
    try {
      const db = getDatabase();
      const data = { ...req.body };
      if (!data[idField]) data[idField] = generateId();
      const keys = Object.keys(data);
      const values = Object.values(data);
      const placeholders = keys.map(() => '?').join(', ');
      const columns = keys.map(k => `"${k}"`).join(', ');
      db.prepare(`INSERT INTO "${table}" (${columns}) VALUES (${placeholders})`).run(...values);
      const inserted = db.prepare(`SELECT * FROM "${table}" WHERE ${idField} = ?`).get(data[idField]);
      res.status(201).json({ success: true, data: inserted });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // PUT /api/{table}/:id — update record
  router.put(`/api/${table}/:id`, (req: Request, res: Response) => {
    try {
      const db = getDatabase();
      const existing = db.prepare(`SELECT * FROM "${table}" WHERE ${idField} = ?`).get(req.params.id);
      if (!existing) return res.status(404).json({ success: false, error: 'Not found' });
      const updates: Record<string, any> = { ...req.body, updated_at: new Date().toISOString() };
      delete updates[idField];
      const keys = Object.keys(updates);
      const values = Object.values(updates);
      if (keys.length === 0) return res.json({ success: true, data: existing });
      const setClause = keys.map(k => `"${k}" = ?`).join(', ');
      db.prepare(`UPDATE "${table}" SET ${setClause} WHERE ${idField} = ?`).run(...values, req.params.id);
      const updated = db.prepare(`SELECT * FROM "${table}" WHERE ${idField} = ?`).get(req.params.id);
      res.json({ success: true, data: updated });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // DELETE /api/{table}/:id — delete record
  router.delete(`/api/${table}/:id`, (req: Request, res: Response) => {
    try {
      const db = getDatabase();
      const existing = db.prepare(`SELECT * FROM "${table}" WHERE ${idField} = ?`).get(req.params.id);
      if (!existing) return res.status(404).json({ success: false, error: 'Not found' });
      db.prepare(`DELETE FROM "${table}" WHERE ${idField} = ?`).run(req.params.id);
      res.json({ success: true, data: existing });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });
});

// POST /api/auth/login
router.post('/api/auth/login', (req: Request, res: Response) => {
  try {
    const db = getDatabase();
    const { email, password } = req.body;
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as any;
    if (!user) return res.status(401).json({ success: false, error: 'Identifiants invalides' });
    const crypto = require('crypto');
    const hash = crypto.createHash('sha256').update(password + user.salt).digest('hex');
    if (hash !== user.password_hash) return res.status(401).json({ success: false, error: 'Identifiants invalides' });
    const sessionId = generateId();
    db.prepare('INSERT INTO sessions (session_id, user_id, email, role) VALUES (?, ?, ?, ?)').run(sessionId, user.id, user.email, user.role);
    db.prepare('UPDATE users SET last_login = datetime(\'now\') WHERE id = ?').run(user.id);
    res.json({ success: true, data: { user: { id: user.id, email: user.email, role: user.role, full_name: user.full_name }, sessionId } });
  } catch (e: any) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// POST /api/auth/register
router.post('/api/auth/register', (req: Request, res: Response) => {
  try {
    const db = getDatabase();
    const { email, password, full_name } = req.body;
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) return res.status(409).json({ success: false, error: 'Email déjà utilisé' });
    const crypto = require('crypto');
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.createHash('sha256').update(password + salt).digest('hex');
    const id = generateId();
    const userCount = (db.prepare('SELECT COUNT(*) as c FROM users').get() as any).c;
    const role = userCount === 0 ? 'super_admin' : 'employee';
    db.prepare('INSERT INTO users (id, username, email, password_hash, salt, role, full_name) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, email, email, hash, salt, role, full_name || '');
    if (userCount === 0) {
      db.prepare('INSERT INTO companies (id, name) VALUES (?, ?)').run(generateId(), email);
    }
    const sessionId = generateId();
    db.prepare('INSERT INTO sessions (session_id, user_id, email, role) VALUES (?, ?, ?, ?)').run(sessionId, id, email, role);
    res.status(201).json({ success: true, data: { user: { id, email, role, full_name: full_name || '' }, sessionId } });
  } catch (e: any) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// POST /api/auth/logout
router.post('/api/auth/logout', (req: Request, res: Response) => {
  try {
    const db = getDatabase();
    const { sessionId } = req.body;
    if (sessionId) db.prepare('DELETE FROM sessions WHERE session_id = ?').run(sessionId);
    res.json({ success: true });
  } catch (e: any) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// GET /api/health — health check
router.get('/api/health', (_req: Request, res: Response) => {
  try {
    const db = getDatabase();
    const tables = db.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT GLOB '_*'`).all();
    res.json({ success: true, data: { status: 'ok', tables: tables.map((t: any) => t.name), dbPath: db.name } });
  } catch (e: any) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// GET /api/stats — aggregated statistics
router.get('/api/stats', (_req: Request, res: Response) => {
  try {
    const db = getDatabase();
    const employeeCount = (db.prepare('SELECT COUNT(*) as c FROM employees').get() as any).c;
    const productCount = (db.prepare('SELECT COUNT(*) as c FROM products').get() as any).c;
    const clientCount = (db.prepare('SELECT COUNT(*) as c FROM clients').get() as any).c;
    const supplierCount = (db.prepare('SELECT COUNT(*) as c FROM suppliers').get() as any).c;
    const invoiceCount = (db.prepare('SELECT COUNT(*) as c FROM invoices').get() as any).c;
    const revenue = (db.prepare('SELECT COALESCE(SUM(totalTTC), 0) as t FROM invoices WHERE status = ?').get('Payée') as any).t;
    const unpaid = (db.prepare('SELECT COUNT(*) as c, COALESCE(SUM(totalTTC), 0) as t FROM invoices WHERE status != ?').get('Payée') as any);
    const totalSalary = (db.prepare('SELECT COALESCE(SUM(salary), 0) as t FROM employees').get() as any).t;
    const lowStock = (db.prepare(`SELECT COUNT(*) as c FROM products WHERE quantity < COALESCE(min_quantity, 10)`).get() as any).c;
    const journalEntries = (db.prepare('SELECT COUNT(*) as c FROM journal_entries').get() as any).c;
    const bankBalance = (db.prepare('SELECT COALESCE(SUM(balance), 0) as t FROM bank_accounts').get() as any).t;
    res.json({ success: true, data: { employeeCount, productCount, clientCount, supplierCount, invoiceCount, revenue, unpaidCount: unpaid.c, unpaidAmount: unpaid.t, totalSalary, lowStock, journalEntries, bankBalance } });
  } catch (e: any) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// POST /api/backup — export all data
router.post('/api/backup', (_req: Request, res: Response) => {
  try {
    const db = getDatabase();
    const tables = db.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT GLOB '_*'`).all() as any[];
    const backup: Record<string, any[]> = {};
    tables.forEach((t: any) => { backup[t.name] = db.prepare(`SELECT * FROM "${t.name}"`).all(); });
    res.json({ success: true, data: { timestamp: new Date().toISOString(), tables: backup } });
  } catch (e: any) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// GET /api/backup — export all data (GET convenience for clients)
router.get('/api/backup', (_req: Request, res: Response) => {
  try {
    const db = getDatabase();
    const tables = db.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT GLOB '_*'`).all() as any[];
    const backup: Record<string, any[]> = {};
    tables.forEach((t: any) => { backup[t.name] = db.prepare(`SELECT * FROM "${t.name}"`).all(); });
    res.json({ success: true, data: { timestamp: new Date().toISOString(), tables: backup } });
  } catch (e: any) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// POST /api/restore — import backup
router.post('/api/restore', (req: Request, res: Response) => {
  try {
    const db = getDatabase();
    const { tables } = req.body;
    if (!tables) return res.status(400).json({ success: false, error: 'No backup data provided' });
    const transaction = db.transaction(() => {
      for (const [table, records] of Object.entries(tables)) {
        if (typeof table !== 'string' || !Array.isArray(records)) continue;
        db.prepare(`DELETE FROM "${table}"`).run();
        if (records.length === 0) continue;
        const keys = Object.keys(records[0]);
        const cols = keys.map(k => `"${k}"`).join(', ');
        const placeholders = keys.map(() => '?').join(', ');
        const insert = db.prepare(`INSERT INTO "${table}" (${cols}) VALUES (${placeholders})`);
        for (const record of records) {
          insert.run(...keys.map(k => (record as any)[k]));
        }
      }
    });
    transaction();
    res.json({ success: true, message: 'Restauration effectuée' });
  } catch (e: any) {
    res.status(500).json({ success: false, error: e.message });
  }
});

export default router;
