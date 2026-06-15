import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { getDatabase } from '../database';
import { requireAuth } from '../middleware/auth';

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

const LEGACY_TABLES_WITH_TENANT = new Set([
  'employees', 'products', 'clients', 'suppliers', 'invoices',
  'payslips', 'stock_movements', 'journal_entries', 'chart_of_accounts',
  'bank_accounts', 'audit_logs',
]);

function tenantClause(table: string, req: Request): { clause: string; params: any[] } {
  if (LEGACY_TABLES_WITH_TENANT.has(table) && (req as any).user?.companyId) {
    return { clause: 'company_id = ?', params: [(req as any).user.companyId] };
  }
  return { clause: '', params: [] };
}

const LEGACY_ALLOWED_FIELDS = new Set([
  'id', 'company_id', 'created_at', 'updated_at',
  'first_name', 'last_name', 'full_name', 'email', 'phone', 'mobile',
  'address', 'avatar_url', 'role', 'is_active', 'password_hash', 'salt',
  'name', 'sku', 'barcode', 'unit_price', 'price', 'quantity', 'min_quantity', 'category',
  'nif', 'nis', 'rc', 'nss', 'bank_name', 'account_number', 'iban',
  'salary', 'warehouse_id', 'movement_type', 'product_id', 'product_name',
  'reference', 'date', 'status', 'totalHT', 'totalTTC', 'tva', 'remise', 'notes',
  'client_id', 'client_name', 'supplier_id', 'supplier_name',
  'employee_id', 'employee_name', 'label', 'account_code',
  'debit', 'credit', 'balance', 'description', 'amount', 'currency',
  'company_name', 'username', 'type', 'original_name', 'file_path',
  'mime_type', 'file_size', 'password', 'full_name',
]);

function sanitizeLegacyColumns(data: Record<string, any>): Record<string, any> {
  const sanitized: Record<string, any> = {};
  for (const [key, value] of Object.entries(data)) {
    if (LEGACY_ALLOWED_FIELDS.has(key)) sanitized[key] = value;
  }
  return sanitized;
}

// Generic CRUD for all entities — requires JWT auth + tenant isolation
ENTITIES.forEach(({ table, idField, searchFields }) => {
  // GET /api/{table} — list all with optional search + tenant filter
  router.get(`/api/${table}`, requireAuth, (req: Request, res: Response) => {
    try {
      const db = getDatabase();
      const { search, limit, offset, sort, order } = req.query;
      const { clause: tClause, params: tParams } = tenantClause(table, req);
      let sql = `SELECT * FROM "${table}"`;
      const params: any[] = [];
      const conditions: string[] = [];
      if (tClause) conditions.push(tClause);
      if (search && searchFields.length > 0) {
        conditions.push(`(${searchFields.map(f => `LOWER(${f}) LIKE ?`).join(' OR ')})`);
        searchFields.forEach(() => params.push(`%${String(search).toLowerCase()}%`));
      }
      if (conditions.length > 0) sql += ` WHERE ${conditions.join(' AND ')}`;
      params.push(...tParams);
      sql += ` ORDER BY ${sort && typeof sort === 'string' ? `"${sort.replace(/[^a-zA-Z0-9_]/g, '')}"` : 'created_at'} ${order === 'asc' ? 'ASC' : 'DESC'}`;
      if (limit) { sql += ` LIMIT ?`; params.push(Number(limit)); }
      if (offset) { sql += ` OFFSET ?`; params.push(Number(offset)); }
      const rows = db.prepare(sql).all(...params);
      res.json({ success: true, data: rows, total: rows.length });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // GET /api/{table}/:id — get one record (tenant-scoped)
  router.get(`/api/${table}/:id`, requireAuth, (req: Request, res: Response) => {
    try {
      const db = getDatabase();
      const { clause, params } = tenantClause(table, req);
      const sql = clause
        ? `SELECT * FROM "${table}" WHERE ${idField} = ? AND ${clause}`
        : `SELECT * FROM "${table}" WHERE ${idField} = ?`;
      const row = db.prepare(sql).get(req.params.id, ...params);
      if (!row) return res.status(404).json({ success: false, error: 'Enregistrement introuvable' });
      res.json({ success: true, data: row });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // POST /api/{table} — create record (tenant-scoped)
  router.post(`/api/${table}`, requireAuth, (req: Request, res: Response) => {
    try {
      const db = getDatabase();
      const data = sanitizeLegacyColumns({ ...req.body });
      if (!data[idField]) data[idField] = generateId();
      if (LEGACY_TABLES_WITH_TENANT.has(table) && (req as any).user?.companyId && !data.company_id) {
        data.company_id = (req as any).user.companyId;
      }
      const keys = Object.keys(data);
      const values = Object.values(data);
      if (keys.length === 0) return res.status(400).json({ success: false, error: 'Aucune donnée valide fournie' });
      const placeholders = keys.map(() => '?').join(', ');
      const columns = keys.map(k => `"${k}"`).join(', ');
      db.prepare(`INSERT INTO "${table}" (${columns}) VALUES (${placeholders})`).run(...values);
      const inserted = db.prepare(`SELECT * FROM "${table}" WHERE ${idField} = ?`).get(data[idField]);
      res.status(201).json({ success: true, data: inserted });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // PUT /api/{table}/:id — update record (tenant-scoped)
  router.put(`/api/${table}/:id`, requireAuth, (req: Request, res: Response) => {
    try {
      const db = getDatabase();
      const { clause, params } = tenantClause(table, req);
      const checkSql = clause
        ? `SELECT * FROM "${table}" WHERE ${idField} = ? AND ${clause}`
        : `SELECT * FROM "${table}" WHERE ${idField} = ?`;
      const existing = db.prepare(checkSql).get(req.params.id, ...params);
      if (!existing) return res.status(404).json({ success: false, error: 'Enregistrement introuvable' });
      const updates = sanitizeLegacyColumns({ ...req.body, updated_at: new Date().toISOString() });
      delete updates[idField];
      delete updates.company_id;
      const keys = Object.keys(updates);
      const values = Object.values(updates);
      if (keys.length === 0) return res.json({ success: true, data: existing });
      const setClause = keys.map(k => `"${k}" = ?`).join(', ');
      const updateSql = clause
        ? `UPDATE "${table}" SET ${setClause} WHERE ${idField} = ? AND ${clause}`
        : `UPDATE "${table}" SET ${setClause} WHERE ${idField} = ?`;
      db.prepare(updateSql).run(...values, req.params.id, ...params);
      const updated = db.prepare(checkSql).get(req.params.id, ...params);
      res.json({ success: true, data: updated });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // DELETE /api/{table}/:id — delete record (tenant-scoped)
  router.delete(`/api/${table}/:id`, requireAuth, (req: Request, res: Response) => {
    try {
      const db = getDatabase();
      const { clause, params } = tenantClause(table, req);
      const checkSql = clause
        ? `SELECT * FROM "${table}" WHERE ${idField} = ? AND ${clause}`
        : `SELECT * FROM "${table}" WHERE ${idField} = ?`;
      const existing = db.prepare(checkSql).get(req.params.id, ...params);
      if (!existing) return res.status(404).json({ success: false, error: 'Enregistrement introuvable' });
      const delSql = clause
        ? `DELETE FROM "${table}" WHERE ${idField} = ? AND ${clause}`
        : `DELETE FROM "${table}" WHERE ${idField} = ?`;
      db.prepare(delSql).run(req.params.id, ...params);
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
    const valid = bcrypt.compareSync(password, user.password_hash);
    if (!valid) return res.status(401).json({ success: false, error: 'Identifiants invalides' });
    const sessionId = generateId();
    db.prepare('INSERT INTO sessions (session_id, user_id, email, role) VALUES (?, ?, ?, ?)').run(sessionId, user.id, user.email, user.role);
    db.prepare('UPDATE users SET last_login = datetime(\'now\') WHERE id = ?').run(user.id);
    res.json({ success: true, data: { user: { id: user.id, email: user.email, role: user.role, full_name: user.full_name }, sessionId } });
  } catch (e: any) {
    res.status(500).json({ success: false, error: 'Erreur lors de la connexion' });
  }
});

// POST /api/auth/register
router.post('/api/auth/register', (req: Request, res: Response) => {
  try {
    const db = getDatabase();
    const { email, password, full_name } = req.body;
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) return res.status(409).json({ success: false, error: 'Email déjà utilisé' });
    const salt = bcrypt.genSaltSync(10);
    const hash = bcrypt.hashSync(password, salt);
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
    res.status(500).json({ success: false, error: 'Erreur lors de l\'inscription' });
  }
});

// POST /api/auth/logout
router.post('/api/auth/logout', requireAuth, (req: Request, res: Response) => {
  try {
    const db = getDatabase();
    const { sessionId } = req.body;
    if (sessionId) db.prepare('DELETE FROM sessions WHERE session_id = ?').run(sessionId);
    res.json({ success: true });
  } catch (e: any) {
    res.status(500).json({ success: false, error: 'Erreur lors de la déconnexion' });
  }
});

// GET /api/health — health check (no auth required)
router.get('/api/health', (_req: Request, res: Response) => {
  try {
    const db = getDatabase();
    res.json({ success: true, data: { status: 'ok' } });
  } catch (e: any) {
    res.status(500).json({ success: false, error: 'Erreur de santé' });
  }
});

// GET /api/stats — aggregated statistics (tenant-scoped)
router.get('/api/stats', requireAuth, (req: Request, res: Response) => {
  try {
    const db = getDatabase();
    const cid = (req as any).user?.companyId;
    const withTenant = (table: string, extraClause = '') => {
      if (!cid) return { sql: extraClause ? `WHERE ${extraClause}` : '', params: [] as any[] };
      const tClause = `company_id = ?`;
      return extraClause
        ? { sql: `WHERE ${tClause} AND ${extraClause}`, params: [cid] }
        : { sql: `WHERE ${tClause}`, params: [cid] };
    };
    const ec = withTenant('employees');
    const employeeCount = (db.prepare(`SELECT COUNT(*) as c FROM employees ${ec.sql}`).get(...ec.params) as any).c;
    const productCount = (db.prepare(`SELECT COUNT(*) as c FROM products ${withTenant('products').sql}`).get(...withTenant('products').params) as any).c;
    const clientCount = (db.prepare(`SELECT COUNT(*) as c FROM clients ${withTenant('clients').sql}`).get(...withTenant('clients').params) as any).c;
    const supplierCount = (db.prepare(`SELECT COUNT(*) as c FROM suppliers ${withTenant('suppliers').sql}`).get(...withTenant('suppliers').params) as any).c;
    const ic = withTenant('invoices');
    const invoiceCount = (db.prepare(`SELECT COUNT(*) as c FROM invoices ${ic.sql}`).get(...ic.params) as any).c;
    const rev = withTenant('invoices', "status = 'Payée'");
    const revenue = (db.prepare(`SELECT COALESCE(SUM(totalTTC), 0) as t FROM invoices ${rev.sql}`).get(...rev.params) as any).t;
    const un = withTenant('invoices', "status != 'Payée'");
    const unpaid = (db.prepare(`SELECT COUNT(*) as c, COALESCE(SUM(totalTTC), 0) as t FROM invoices ${un.sql}`).get(...un.params) as any);
    const totalSalary = (db.prepare(`SELECT COALESCE(SUM(salary), 0) as t FROM employees ${withTenant('employees').sql}`).get(...withTenant('employees').params) as any).t;
    const ls = cid
      ? { sql: `WHERE company_id = ? AND quantity < COALESCE(min_quantity, 10)`, params: [cid] }
      : { sql: `WHERE quantity < COALESCE(min_quantity, 10)`, params: [] as any[] };
    const lowStock = (db.prepare(`SELECT COUNT(*) as c FROM products ${ls.sql}`).get(...ls.params) as any).c;
    const journalEntries = (db.prepare(`SELECT COUNT(*) as c FROM journal_entries ${withTenant('journal_entries').sql}`).get(...withTenant('journal_entries').params) as any).c;
    const bankBalance = (db.prepare(`SELECT COALESCE(SUM(balance), 0) as t FROM bank_accounts ${withTenant('bank_accounts').sql}`).get(...withTenant('bank_accounts').params) as any).t;
    res.json({ success: true, data: { employeeCount, productCount, clientCount, supplierCount, invoiceCount, revenue, unpaidCount: unpaid.c, unpaidAmount: unpaid.t, totalSalary, lowStock, journalEntries, bankBalance } });
  } catch (e: any) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// POST /api/backup — export tenant-scoped data
router.post('/api/backup', requireAuth, (req: Request, res: Response) => {
  try {
    const db = getDatabase();
    const cid = (req as any).user?.companyId || '';
    const tables = db.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT GLOB '_*'`).all() as any[];
    const backup: Record<string, any[]> = {};
    tables.forEach((t: any) => {
      if (LEGACY_TABLES_WITH_TENANT.has(t.name) && cid) {
        backup[t.name] = db.prepare(`SELECT * FROM "${t.name}" WHERE company_id = ?`).all(cid);
      } else {
        backup[t.name] = db.prepare(`SELECT * FROM "${t.name}"`).all();
      }
    });
    res.json({ success: true, data: { timestamp: new Date().toISOString(), company_id: cid, tables: backup } });
  } catch (e: any) {
    res.status(500).json({ success: false, error: 'Erreur lors de l\'export' });
  }
});

// GET /api/backup — export tenant-scoped data
router.get('/api/backup', requireAuth, (req: Request, res: Response) => {
  try {
    const db = getDatabase();
    const cid = (req as any).user?.companyId || '';
    const tables = db.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT GLOB '_*'`).all() as any[];
    const backup: Record<string, any[]> = {};
    tables.forEach((t: any) => {
      if (LEGACY_TABLES_WITH_TENANT.has(t.name) && cid) {
        backup[t.name] = db.prepare(`SELECT * FROM "${t.name}" WHERE company_id = ?`).all(cid);
      } else {
        backup[t.name] = db.prepare(`SELECT * FROM "${t.name}"`).all();
      }
    });
    res.json({ success: true, data: { timestamp: new Date().toISOString(), company_id: cid, tables: backup } });
  } catch (e: any) {
    res.status(500).json({ success: false, error: 'Erreur lors de l\'export' });
  }
});

export default router;
