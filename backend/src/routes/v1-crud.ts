import { Router, Request, Response } from 'express';
import { v4 as uuid } from 'uuid';
import { getDatabase } from '../database';
import { requireAuth, optionalAuth } from '../middleware/auth';
import { tenantWhere } from '../middleware/tenant';
import { validate } from '../middleware/validate';
import { fireNotifications } from '../services/notifications';

const router = Router();

const ENTITIES = [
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
  { table: 'companies', idField: 'id', searchFields: ['name', 'email', 'nif'] },
  { table: 'uploads', idField: 'id', searchFields: ['original_name', 'category'] },
];

function sanitizeColumns(table: string, data: Record<string, any>, knownTables: typeof ENTITIES): Record<string, any> {
  const entity = knownTables.find(e => e.table === table);
  if (!entity) return {};
  const allowedFields = new Set([
    entity.idField, ...entity.searchFields,
    'company_id', 'created_at', 'updated_at', 'date', 'status', 'reference',
    'quantity', 'unit_price', 'totalHT', 'totalTTC', 'tva', 'remise',
    'notes', 'address', 'phone', 'mobile', 'nif', 'nis', 'rc', 'nss',
    'bank_name', 'account_number', 'iban', 'salary', 'min_quantity',
    'warehouse_id', 'movement_type', 'product_id', 'product_name',
    'client_id', 'client_name', 'supplier_id', 'supplier_name',
    'employee_id', 'employee_name', 'label', 'account_code',
    'debit', 'credit', 'balance', 'barcode', 'category',
    'original_name', 'file_path', 'mime_type', 'file_size',
    'password_hash', 'salt', 'is_active', 'avatar_url',
    'first_name', 'last_name', 'full_name', 'username',
    'type', 'description', 'amount', 'currency',
    'company_name', 'email', 'password',
  ]);
  const sanitized: Record<string, any> = {};
  for (const [key, value] of Object.entries(data)) {
    if (allowedFields.has(key)) sanitized[key] = value;
  }
  return sanitized;
}

// V1 CRUD — all routes require JWT auth + multi-tenant isolation
ENTITIES.forEach(({ table, idField, searchFields }) => {

  // GET /api/v1/:table — list with search + tenant filter
  router.get(`/api/v1/${table}`, requireAuth, (req: Request, res: Response) => {
    try {
      const db = getDatabase();
      const { search, limit, offset, sort, order } = req.query;
      const { clause, params } = tenantWhere(table, req.user);

      let whereClause = '';
      if (search && searchFields.length > 0) {
        const searchCond = searchFields.map(f => `LOWER(${f}) LIKE ?`).join(' OR ');
        whereClause = clause ? `WHERE (${searchCond}) AND ${clause}` : `WHERE ${searchCond}`;
        searchFields.forEach(() => params.push(`%${String(search).toLowerCase()}%`));
      } else if (clause) {
        whereClause = `WHERE ${clause}`;
      }

      const sortCol = sort && typeof sort === 'string' ? `"${sort.replace(/[^a-zA-Z0-9_]/g, '')}"` : 'created_at';
      const sortDir = order === 'asc' ? 'ASC' : 'DESC';

      let sql = `SELECT * FROM "${table}" ${whereClause} ORDER BY ${sortCol} ${sortDir}`;
      if (limit) { sql += ' LIMIT ?'; params.push(Number(limit)); }
      if (offset) { sql += ' OFFSET ?'; params.push(Number(offset)); }

      const rows = db.prepare(sql).all(...params);
      const countRow = db.prepare(`SELECT COUNT(*) as c FROM "${table}" ${whereClause}`).get(...params) as any;

      res.json({ success: true, data: rows, total: countRow?.c || rows.length });
    } catch {
      res.status(500).json({ success: false, error: 'Erreur lors de la récupération' });
    }
  });

  // GET /api/v1/:table/:id — one record (tenant-scoped)
  router.get(`/api/v1/${table}/:id`, requireAuth, (req: Request, res: Response) => {
    try {
      const db = getDatabase();
      const { clause, params } = tenantWhere(table, req.user);
      const sql = clause
        ? `SELECT * FROM "${table}" WHERE ${idField} = ? AND ${clause}`
        : `SELECT * FROM "${table}" WHERE ${idField} = ?`;
      const row = db.prepare(sql).get(req.params.id, ...params);
      if (!row) return res.status(404).json({ success: false, error: 'Introuvable' });
      res.json({ success: true, data: row });
    } catch {
      res.status(500).json({ success: false, error: 'Erreur lors de la récupération' });
    }
  });

  // POST /api/v1/:table — create (auto-sets company_id)
  router.post(`/api/v1/${table}`, requireAuth, (req: Request, res: Response) => {
    try {
      const db = getDatabase();
      const data = sanitizeColumns(table, { ...req.body }, ENTITIES);
      if (!data[idField]) data[idField] = uuid();
      if (req.user?.companyId && !data.company_id) data.company_id = req.user.companyId;

      const keys = Object.keys(data);
      const values = Object.values(data);
      const cols = keys.map(k => `"${k}"`).join(', ');
      const placeholders = keys.map(() => '?').join(', ');
      db.prepare(`INSERT INTO "${table}" (${cols}) VALUES (${placeholders})`).run(...values);

      const inserted = db.prepare(`SELECT * FROM "${table}" WHERE ${idField} = ?`).get(data[idField]);
      fireNotifications(table, 'insert', inserted, req.user!.companyId).catch(() => {});
      res.status(201).json({ success: true, data: inserted });
    } catch {
      res.status(500).json({ success: false, error: 'Erreur lors de la création' });
    }
  });

  // PUT /api/v1/:table/:id — update (tenant-scoped)
  router.put(`/api/v1/${table}/:id`, requireAuth, (req: Request, res: Response) => {
    try {
      const db = getDatabase();
      const { clause, params: whereParams } = tenantWhere(table, req.user);
      const checkSql = clause
        ? `SELECT * FROM "${table}" WHERE ${idField} = ? AND ${clause}`
        : `SELECT * FROM "${table}" WHERE ${idField} = ?`;
      const existing = db.prepare(checkSql).get(req.params.id, ...whereParams) as any;
      if (!existing) return res.status(404).json({ success: false, error: 'Introuvable' });

      const updates = sanitizeColumns(table, { ...req.body, updated_at: new Date().toISOString() }, ENTITIES);
      delete updates[idField];
      delete updates.company_id; // never allow changing company_id
      const keys = Object.keys(updates);
      const values = Object.values(updates);
      if (keys.length === 0) return res.json({ success: true, data: existing });

      const setClause = keys.map(k => `"${k}" = ?`).join(', ');
      const updateSql = clause
        ? `UPDATE "${table}" SET ${setClause} WHERE ${idField} = ? AND ${clause}`
        : `UPDATE "${table}" SET ${setClause} WHERE ${idField} = ?`;
      db.prepare(updateSql).run(...values, req.params.id, ...whereParams);

      const updated = db.prepare(checkSql).get(req.params.id, ...whereParams);
      fireNotifications(table, 'update', updated, req.user!.companyId).catch(() => {});
      res.json({ success: true, data: updated });
    } catch {
      res.status(500).json({ success: false, error: 'Erreur lors de la mise à jour' });
    }
  });

  // DELETE /api/v1/:table/:id (tenant-scoped)
  router.delete(`/api/v1/${table}/:id`, requireAuth, (req: Request, res: Response) => {
    try {
      const db = getDatabase();
      const { clause, params: whereParams } = tenantWhere(table, req.user);
      const checkSql = clause
        ? `SELECT * FROM "${table}" WHERE ${idField} = ? AND ${clause}`
        : `SELECT * FROM "${table}" WHERE ${idField} = ?`;
      const existing = db.prepare(checkSql).get(req.params.id, ...whereParams);
      if (!existing) return res.status(404).json({ success: false, error: 'Introuvable' });

      const delSql = clause
        ? `DELETE FROM "${table}" WHERE ${idField} = ? AND ${clause}`
        : `DELETE FROM "${table}" WHERE ${idField} = ?`;
      db.prepare(delSql).run(req.params.id, ...whereParams);

      fireNotifications(table, 'delete', existing, req.user!.companyId).catch(() => {});
      res.json({ success: true, data: existing });
    } catch {
      res.status(500).json({ success: false, error: 'Erreur lors de la suppression' });
    }
  });
});

// GET /api/v1/stats — tenant-scoped aggregated stats
router.get('/api/v1/stats', requireAuth, (req: Request, res: Response) => {
  try {
    const db = getDatabase();
    const cid = req.user!.companyId;

    const multi = (table: string, column: string, agg: string = 'COUNT(*) as c') => {
      return db.prepare(`SELECT ${agg} FROM "${table}" WHERE company_id = ? ${column ? `AND ${column}` : ''}`).get(cid) as any;
    };

    const employeeCount = multi('employees', '');
    const productCount = multi('products', '');
    const clientCount = multi('clients', '');
    const supplierCount = multi('suppliers', '');
    const invoiceCount = multi('invoices', '');
    const revenue = multi('invoices', "status = 'Payée'", "COALESCE(SUM(totalTTC), 0) as t");
    const unpaid = multi('invoices', "status != 'Payée'", "COUNT(*) as c, COALESCE(SUM(totalTTC), 0) as t");
    const totalSalary = multi('employees', '', "COALESCE(SUM(salary), 0) as t");
    const lowStock = db.prepare(`SELECT COUNT(*) as c FROM products WHERE company_id = ? AND quantity < COALESCE(min_quantity, 10)`).get(cid) as any;
    const journalEntries = multi('journal_entries', '');
    const bankBalance = multi('bank_accounts', '', "COALESCE(SUM(balance), 0) as t");

    res.json({
      success: true,
      data: {
        employeeCount: employeeCount?.c || 0,
        productCount: productCount?.c || 0,
        clientCount: clientCount?.c || 0,
        supplierCount: supplierCount?.c || 0,
        invoiceCount: invoiceCount?.c || 0,
        revenue: revenue?.t || 0,
        unpaidCount: unpaid?.c || 0,
        unpaidAmount: unpaid?.t || 0,
        totalSalary: totalSalary?.t || 0,
        lowStock: lowStock?.c || 0,
        journalEntries: journalEntries?.c || 0,
        bankBalance: bankBalance?.t || 0,
      }
    });
  } catch {
    res.status(500).json({ success: false, error: 'Erreur lors du calcul des statistiques' });
  }
});

// GET /api/v1/backup — tenant-scoped backup
router.get('/api/v1/backup', requireAuth, (req: Request, res: Response) => {
  try {
    const db = getDatabase();
    const cid = req.user!.companyId;
    const tables = db.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT GLOB '_*'`).all() as any[];
    const backup: Record<string, any[]> = {};

    for (const t of tables) {
      const { clause, params } = tenantWhere(t.name, req.user);
      const sql = clause
        ? `SELECT * FROM "${t.name}" WHERE ${clause}`
        : `SELECT * FROM "${t.name}"`;
      backup[t.name] = db.prepare(sql).all(...params);
    }

    res.json({ success: true, data: { timestamp: new Date().toISOString(), company_id: cid, tables: backup } });
  } catch {
    res.status(500).json({ success: false, error: 'Erreur lors du backup' });
  }
});

export default router;
