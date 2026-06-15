import { getDatabase, closeDatabase } from './database';
import { v4 as uuid } from 'uuid';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

function generateTempPassword(): string {
  return crypto.randomBytes(16).toString('hex');
}

function seed() {
  const db = getDatabase();
  const existing = db.prepare('SELECT COUNT(*) as c FROM users').get() as any;
  if (existing.c > 0) {
    console.log('Database already seeded. Skipping.');
    return;
  }

  const companyId = uuid();
  const adminId = uuid();
  const now = new Date().toISOString();
  const tempPassword = generateTempPassword();

  // Company
  db.prepare(`INSERT INTO companies (id, name, address, phone, email, nif, rc, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(companyId, 'Forsa Finance SARL', '128 Rue Didouche Mourad, Alger', '+213 23 00 00 00', 'contact@forsa-finance.dz', '0991160123456', '20B1234567', now, now);

  // Admin user
  const salt = bcrypt.genSaltSync(10);
  const hash = bcrypt.hashSync(tempPassword, salt);
  db.prepare(`INSERT INTO users (id, company_id, username, email, password_hash, salt, role, full_name, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(adminId, companyId, 'admin', 'admin@forsa.dz', hash, salt, 'super_admin', 'Admin Forsa', 1, now, now);

  // Clients
  const clients = [
    { name: 'SONATRACH', email: 'compta@sonatrach.dz', phone: '+213 21 00 00 01', nif: '0991160100001' },
    { name: 'SONELGAZ', email: 'factures@sonelgaz.dz', phone: '+213 21 00 00 02', nif: '0991160100002' },
    { name: 'Air Algérie', email: 'commercial@airalgerie.dz', phone: '+213 21 00 00 03', nif: '0991160100003' },
    { name: 'Algerian Telecom', email: 'compta@algerietelecom.dz', phone: '+213 21 00 00 04', nif: '0991160100004' },
  ];
  for (const c of clients) {
    const id = uuid();
    db.prepare(`INSERT INTO clients (id, company_id, name, email, phone, nif, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, companyId, c.name, c.email, c.phone, c.nif, now, now);
  }

  // Suppliers
  const suppliers = [
    { name: 'Dell Algérie', email: 'ventes@dell.dz', nif: '0991160200001' },
    { name: 'Microsoft DZ', email: 'licences@microsoft.dz', nif: '0991160200002' },
    { name: 'Logitech North Africa', email: 'contact@logitech.dz', nif: '0991160200003' },
  ];
  for (const s of suppliers) {
    const id = uuid();
    db.prepare(`INSERT INTO suppliers (id, company_id, name, email, nif, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .run(id, companyId, s.name, s.email, s.nif, now, now);
  }

  // Products
  const products = [
    { name: 'PC Portable Dell Latitude 5440', sku: 'LAT-5440', price: 185000, quantity: 15, min_qty: 3 },
    { name: 'Écran Dell 27" 4K', sku: 'MON-27-4K', price: 62000, quantity: 8, min_qty: 2 },
    { name: 'Clavier Logitech MX Keys', sku: 'KB-MX-KEY', price: 12500, quantity: 25, min_qty: 5 },
    { name: 'Souris Logitech MX Master 3S', sku: 'MS-MX-3S', price: 9800, quantity: 30, min_qty: 5 },
    { name: 'Casque Microsoft Teams', sku: 'HS-TEAMS', price: 7500, quantity: 12, min_qty: 3 },
  ];
  for (const p of products) {
    const id = uuid();
    db.prepare(`INSERT INTO products (id, company_id, name, sku, price, quantity, min_quantity, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, companyId, p.name, p.sku, p.price, p.quantity, p.min_qty, now, now);
  }

  // Employees
  const employees = [
    { first_name: 'Mohamed', last_name: 'Ben Ali', email: 'm.benali@forsa.dz', salary: 120000, nss: '197505012345678' },
    { first_name: 'Fatima', last_name: 'Zohra', email: 'f.zohra@forsa.dz', salary: 95000, nss: '198203152345679' },
    { first_name: 'Karim', last_name: 'Mansouri', email: 'k.mansouri@forsa.dz', salary: 80000, nss: '199007102345670' },
    { first_name: 'Nadia', last_name: 'Bensalem', email: 'n.bensalem@forsa.dz', salary: 110000, nss: '198811202345671' },
    { first_name: 'Rachid', last_name: 'Ouali', email: 'r.ouali@forsa.dz', salary: 65000, nss: '199512052345672' },
  ];
  for (const e of employees) {
    const id = uuid();
    db.prepare(`INSERT INTO employees (id, company_id, first_name, last_name, email, salary, nss, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, companyId, e.first_name, e.last_name, e.email, e.salary, e.nss, 'active', now, now);
  }

  // Invoices
  const clientRecords = db.prepare('SELECT id, name FROM clients WHERE company_id = ?').all(companyId) as any[];
  const statuses = ['Payée', 'En attente', 'En retard'];
  for (let i = 1; i <= 10; i++) {
    const client = clientRecords[i % clientRecords.length];
    const totalHT = Math.round(Math.random() * 500000 + 50000);
    const tva = Math.round(totalHT * 0.19);
    const totalTTC = totalHT + tva;
    const date = new Date(Date.now() - Math.random() * 90 * 86400000);
    const dueDate = new Date(date.getTime() + 30 * 86400000);
    const status = statuses[i % 3];
    db.prepare(`INSERT INTO invoices (id, company_id, number, client_id, client_name, date, due_date, totalHT, tva, totalTTC, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(uuid(), companyId, `FAC-${String(i).padStart(4, '0')}`, client.id, client.name, date.toISOString(), dueDate.toISOString(), totalHT, tva, totalTTC, status, now, now);
  }

  // Bank accounts
  const banks = [
    { name: 'CPA Compte Courant', account_number: 'CPA 001 234567 89', balance: 2500000 },
    { name: 'BNA Épargne', account_number: 'BNA 001 876543 21', balance: 850000 },
    { name: 'Al Baraka Business', account_number: 'BBS 001 456789 01', balance: 1250000 },
  ];
  for (const b of banks) {
    db.prepare(`INSERT INTO bank_accounts (id, company_id, name, account_number, balance, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .run(uuid(), companyId, b.name, b.account_number, b.balance, now, now);
  }

  console.log(`✓ Seed complete: 1 company, 1 admin, ${clients.length} clients, ${suppliers.length} suppliers, ${products.length} products, ${employees.length} employees, 10 invoices, ${banks.length} bank accounts`);
  console.log(`  Admin login: admin@forsa.dz / ${tempPassword}`);
  console.log('  ⚠️  CHANGE THIS PASSWORD IMMEDIATELY AFTER FIRST LOGIN');

  closeDatabase();
}

seed();
