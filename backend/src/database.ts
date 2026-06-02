import Database from 'better-sqlite3';
import path from 'path';

let db: Database.Database | null = null;

export function getDatabase(): Database.Database {
  if (db) return db;
  const dbPath = process.env.FORSA_DB_PATH || path.join(process.cwd(), 'data', 'forsa.db');
  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  runMigrations(db);
  return db;
}

export function closeDatabase(): void {
  if (db) { db.close(); db = null; }
}

const MIGRATIONS: Array<{ version: number; name: string; sql: string }> = [
  {
    version: 1,
    name: 'initial_schema',
    sql: `
      CREATE TABLE IF NOT EXISTS companies (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL DEFAULT 'Entreprise',
        address TEXT DEFAULT '',
        phone TEXT DEFAULT '',
        email TEXT DEFAULT '',
        nif TEXT DEFAULT '',
        rc TEXT DEFAULT '',
        industry TEXT DEFAULT 'Services',
        logo TEXT DEFAULT '',
        fiscal_regime TEXT DEFAULT 'réel',
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        salt TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'admin',
        full_name TEXT DEFAULT '',
        active INTEGER DEFAULT 1,
        last_login TEXT,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS employees (
        id TEXT PRIMARY KEY,
        first_name TEXT NOT NULL DEFAULT '',
        last_name TEXT NOT NULL DEFAULT '',
        nss TEXT DEFAULT '',
        cin TEXT DEFAULT '',
        birth_date TEXT DEFAULT '',
        hire_date TEXT DEFAULT '',
        email TEXT DEFAULT '',
        phone TEXT DEFAULT '',
        address TEXT DEFAULT '',
        poste TEXT DEFAULT '',
        salary REAL DEFAULT 0,
        category TEXT DEFAULT '',
        children INTEGER DEFAULT 0,
        bank_account TEXT DEFAULT '',
        emergency_contact TEXT DEFAULT '',
        status TEXT DEFAULT 'Actif',
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL DEFAULT '',
        sku TEXT DEFAULT '',
        description TEXT DEFAULT '',
        quantity REAL DEFAULT 0,
        min_quantity REAL DEFAULT 10,
        unit_price REAL DEFAULT 0,
        cost_price REAL DEFAULT 0,
        category TEXT DEFAULT '',
        unit TEXT DEFAULT 'unité',
        location TEXT DEFAULT '',
        barcode TEXT DEFAULT '',
        active INTEGER DEFAULT 1,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS clients (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL DEFAULT '',
        rc TEXT DEFAULT '',
        nif TEXT DEFAULT '',
        email TEXT DEFAULT '',
        phone TEXT DEFAULT '',
        address TEXT DEFAULT '',
        totalPaid REAL DEFAULT 0,
        paidInvoices INTEGER DEFAULT 0,
        category TEXT DEFAULT '',
        notes TEXT DEFAULT '',
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS suppliers (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL DEFAULT '',
        rc TEXT DEFAULT '',
        nif TEXT DEFAULT '',
        email TEXT DEFAULT '',
        phone TEXT DEFAULT '',
        address TEXT DEFAULT '',
        totalPurchases REAL DEFAULT 0,
        category TEXT DEFAULT '',
        notes TEXT DEFAULT '',
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS invoices (
        id TEXT PRIMARY KEY,
        number TEXT NOT NULL DEFAULT '',
        client_id TEXT DEFAULT '',
        client_name TEXT DEFAULT '',
        date TEXT DEFAULT '',
        due_date TEXT DEFAULT '',
        status TEXT DEFAULT 'En attente',
        totalHT REAL DEFAULT 0,
        totalTVA REAL DEFAULT 0,
        totalTTC REAL DEFAULT 0,
        items TEXT DEFAULT '[]',
        notes TEXT DEFAULT '',
        payment_method TEXT DEFAULT '',
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS payslips (
        id TEXT PRIMARY KEY,
        employee_id TEXT NOT NULL,
        employee_name TEXT DEFAULT '',
        period_month INTEGER NOT NULL,
        period_year INTEGER NOT NULL,
        gross_salary REAL DEFAULT 0,
        net_salary REAL DEFAULT 0,
        cnasp REAL DEFAULT 0,
        irg REAL DEFAULT 0,
        cacobatph REAL DEFAULT 0,
        employer_charges REAL DEFAULT 0,
        total_cost REAL DEFAULT 0,
        data TEXT DEFAULT '{}',
        created_at TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS stock_movements (
        id TEXT PRIMARY KEY,
        product_id TEXT DEFAULT '',
        product_name TEXT DEFAULT '',
        type TEXT NOT NULL CHECK(type IN ('in','out','adjust')),
        quantity REAL NOT NULL DEFAULT 0,
        unit_cost REAL DEFAULT 0,
        cost REAL DEFAULT 0,
        reference TEXT DEFAULT '',
        notes TEXT DEFAULT '',
        user_id TEXT DEFAULT '',
        created_at TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS journal_entries (
        id TEXT PRIMARY KEY,
        account_code TEXT NOT NULL DEFAULT '',
        account_name TEXT DEFAULT '',
        label TEXT NOT NULL DEFAULT '',
        debit REAL DEFAULT 0,
        credit REAL DEFAULT 0,
        date TEXT DEFAULT '',
        reference TEXT DEFAULT '',
        notes TEXT DEFAULT '',
        created_at TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS chart_of_accounts (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL DEFAULT '',
        type TEXT DEFAULT '',
        nature TEXT DEFAULT '',
        active INTEGER DEFAULT 1,
        created_at TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS bank_accounts (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL DEFAULT '',
        bank_name TEXT DEFAULT '',
        account_number TEXT DEFAULT '',
        rib TEXT DEFAULT '',
        balance REAL DEFAULT 0,
        currency TEXT DEFAULT 'DZD',
        reconciled INTEGER DEFAULT 0,
        last_reconciliation TEXT,
        notes TEXT DEFAULT '',
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS audit_logs (
        id TEXT PRIMARY KEY,
        user_id TEXT DEFAULT '',
        user_name TEXT DEFAULT '',
        action TEXT NOT NULL DEFAULT '',
        table_name TEXT DEFAULT '',
        record_id TEXT DEFAULT '',
        changes TEXT DEFAULT '{}',
        ip_address TEXT DEFAULT '',
        created_at TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS sessions (
        session_id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        email TEXT NOT NULL,
        role TEXT DEFAULT 'admin',
        created_at TEXT DEFAULT (datetime('now')),
        expires_at TEXT DEFAULT (datetime('now', '+24 hours'))
      );

      CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);
      CREATE INDEX IF NOT EXISTS idx_invoices_date ON invoices(date);
      CREATE INDEX IF NOT EXISTS idx_invoices_client ON invoices(client_id);
      CREATE INDEX IF NOT EXISTS idx_employees_status ON employees(status);
      CREATE INDEX IF NOT EXISTS idx_products_quantity ON products(quantity);
      CREATE INDEX IF NOT EXISTS idx_stock_movements_product ON stock_movements(product_id);
      CREATE INDEX IF NOT EXISTS idx_stock_movements_type ON stock_movements(type);
      CREATE INDEX IF NOT EXISTS idx_journal_date ON journal_entries(date);
      CREATE INDEX IF NOT EXISTS idx_journal_account ON journal_entries(account_code);
      CREATE INDEX IF NOT EXISTS idx_payslips_employee ON payslips(employee_id);
      CREATE INDEX IF NOT EXISTS idx_payslips_period ON payslips(period_year, period_month);
      CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);
      CREATE INDEX IF NOT EXISTS idx_audit_logs_table ON audit_logs(table_name);
    `
  },
  {
    version: 2,
    name: 'add_company_settings',
    sql: `
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL DEFAULT '',
        category TEXT DEFAULT 'general',
        updated_at TEXT DEFAULT (datetime('now'))
      );
    `
  },
  {
    version: 3,
    name: 'jwt_auth_uploads',
    sql: `
      CREATE TABLE IF NOT EXISTS refresh_tokens (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        token TEXT NOT NULL UNIQUE,
        expires_at TEXT NOT NULL,
        created_at TEXT DEFAULT (datetime('now')),
        revoked INTEGER DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS uploads (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL DEFAULT '',
        company_id TEXT DEFAULT '',
        filename TEXT NOT NULL DEFAULT '',
        original_name TEXT NOT NULL DEFAULT '',
        mime_type TEXT DEFAULT '',
        size INTEGER DEFAULT 0,
        path TEXT NOT NULL DEFAULT '',
        category TEXT DEFAULT 'general',
        reference_type TEXT DEFAULT '',
        reference_id TEXT DEFAULT '',
        created_at TEXT DEFAULT (datetime('now'))
      );
      ALTER TABLE users ADD COLUMN company_id TEXT DEFAULT '';
      ALTER TABLE users ADD COLUMN refresh_token TEXT DEFAULT '';
    `
  },
  {
    version: 4,
    name: 'totp_2fa',
    sql: `
      CREATE TABLE IF NOT EXISTS user_totp (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL UNIQUE,
        secret TEXT NOT NULL DEFAULT '',
        otpauth_url TEXT DEFAULT '',
        enabled INTEGER DEFAULT 0,
        verified_at TEXT,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );
      ALTER TABLE users ADD COLUMN totp_enabled INTEGER DEFAULT 0;
    `
  },
  {
    version: 5,
    name: 'email_logs',
    sql: `
      CREATE TABLE IF NOT EXISTS email_logs (
        id TEXT PRIMARY KEY,
        user_id TEXT DEFAULT '',
        recipient TEXT NOT NULL DEFAULT '',
        subject TEXT DEFAULT '',
        status TEXT DEFAULT 'sent',
        error TEXT DEFAULT '',
        sent_at TEXT DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS idx_email_logs_sent ON email_logs(sent_at);
      CREATE INDEX IF NOT EXISTS idx_email_logs_status ON email_logs(status);
    `
  },
  {
    version: 6,
    name: 'webhooks',
    sql: `
      CREATE TABLE IF NOT EXISTS webhooks (
        id TEXT PRIMARY KEY,
        company_id TEXT NOT NULL DEFAULT '',
        url TEXT NOT NULL DEFAULT '',
        events TEXT NOT NULL DEFAULT '[]',
        secret TEXT NOT NULL DEFAULT '',
        active INTEGER DEFAULT 1,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );
      CREATE TABLE IF NOT EXISTS webhook_logs (
        id TEXT PRIMARY KEY,
        webhook_id TEXT DEFAULT '',
        event TEXT DEFAULT '',
        status TEXT DEFAULT 'pending',
        response_code INTEGER,
        error TEXT DEFAULT '',
        created_at TEXT DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS idx_webhooks_company ON webhooks(company_id);
      CREATE INDEX IF NOT EXISTS idx_webhook_logs_webhook ON webhook_logs(webhook_id);
      CREATE INDEX IF NOT EXISTS idx_webhook_logs_created ON webhook_logs(created_at);
    `
  }
];

function runMigrations(database: Database.Database): void {
  database.exec(`CREATE TABLE IF NOT EXISTS _migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT DEFAULT (datetime('now')))`);
  const applied = new Set(database.prepare('SELECT version FROM _migrations').all().map((r: any) => r.version));
  for (const m of MIGRATIONS) {
    if (!applied.has(m.version)) {
      const statements = m.sql.split(';').filter(s => s.trim().length > 0);
      for (const stmt of statements) {
        try {
          database.exec(stmt + ';');
        } catch (err: any) {
          // Ignore "duplicate column" errors from ALTER TABLE
          if (!err.message?.includes('duplicate column')) throw err;
        }
      }
      database.prepare('INSERT INTO _migrations (version, name) VALUES (?, ?)').run(m.version, m.name);
      console.log(`Migration ${m.version}: ${m.name} ✓`);
    }
  }
}

if (require.main === module) {
  console.log('Running migrations...');
  const d = getDatabase();
  console.log('Database ready at:', d.name);
  closeDatabase();
}
