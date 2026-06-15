// Base de données locale blindée pour la production — Forsa Finance
// Architecture StorageAdapter (IndexedDB préféré, fallback localStorage)
// Transactions, vérification d'intégrité, rollback automatique, logs
import { logger } from './logger';
import { getStorageAdapter, getStorageType, initializeStorage, setEncryptionEnabled } from './storage/factory';
import type { IStorageAdapter, DatabaseRecord } from './storage/types';
import './sync-engine';

// Ré-export pour backward compat
export type { DatabaseRecord } from './storage/types';

class LocalDatabase {
  private adapter: IStorageAdapter;

  constructor() {
    this.adapter = getStorageAdapter();
  }

  private getAdapter(): IStorageAdapter {
    this.adapter = getStorageAdapter();
    return this.adapter;
  }

  getTable<T = DatabaseRecord>(tableName: string): T[] {
    return (this.getAdapter().getTable as any)(tableName) as T[];
  }

  setTable(tableName: string, records: DatabaseRecord[], event: string = 'update'): void {
    const adapter = this.getAdapter();
    if ('setTable' in adapter) {
      (adapter as any).setTable(tableName, records, event);
    } else {
      // Pour IndexedDB, on fait un delete+insert batch
      throw new Error('setTable not supported in current adapter — use insert/update/delete instead');
    }
  }

  beginTransaction(): string {
    return this.getAdapter().beginTransaction();
  }

  commitTransaction(): boolean {
    return this.getAdapter().commitTransaction();
  }

  rollbackTransaction(): boolean {
    return this.getAdapter().rollbackTransaction();
  }

  withTransaction<T>(callback: () => T): T {
    return this.getAdapter().withTransaction(callback);
  }

  insert(tableName: string, record: DatabaseRecord): DatabaseRecord {
    const result = (this.getAdapter().insert as any)(tableName, record);
    try {
      window.dispatchEvent(new CustomEvent('forsa-sync-change', {
        detail: { table: tableName, recordId: result.id, operation: 'insert', data: result },
      }));
    } catch { /* sync non disponible */ }
    return result;
  }

  insertBatch(tableName: string, records: DatabaseRecord[]): DatabaseRecord[] {
    const results = (this.getAdapter().insertBatch as any)(tableName, records);
    try {
      for (const r of results) {
        window.dispatchEvent(new CustomEvent('forsa-sync-change', {
          detail: { table: tableName, recordId: r.id, operation: 'insert', data: r },
        }));
      }
    } catch { /* sync non disponible */ }
    return results;
  }

  findById(tableName: string, id: string): DatabaseRecord | null {
    return (this.getAdapter().getRecord as any)(tableName, id);
  }

  findAll(tableName: string, filters?: Record<string, any>): DatabaseRecord[] {
    return (this.getAdapter().findAll as any)(tableName, filters);
  }

  update(tableName: string, id: string, updates: Partial<DatabaseRecord>): DatabaseRecord | null {
    const result = (this.getAdapter().update as any)(tableName, id, updates);
    if (result) {
      try {
        window.dispatchEvent(new CustomEvent('forsa-sync-change', {
          detail: { table: tableName, recordId: id, operation: 'update', data: result },
        }));
      } catch { /* sync non disponible */ }
    }
    return result;
  }

  delete(tableName: string, id: string): boolean {
    const result = (this.getAdapter().delete as any)(tableName, id);
    if (result) {
      try {
        window.dispatchEvent(new CustomEvent('forsa-sync-change', {
          detail: { table: tableName, recordId: id, operation: 'delete', data: null },
        }));
      } catch { /* sync non disponible */ }
    }
    return result;
  }

  integrityCheck(): { valid: boolean; errors: string[] } {
    return this.getAdapter().integrityCheck();
  }

  backup(): { timestamp: string; tables: string[]; size: number } {
    return this.getAdapter().backup();
  }

  clearAllData(): void {
    this.getAdapter().clearAllData();
  }

  initializeDefaultData(): void {
    this.getAdapter().initializeDefaultData();
    this.initializeEmployees();
    if (typeof process === 'undefined' || !process.env.VITEST) {
      this.seedDemoData();
    }
  }

  private seedDemoData(): void {
    const existingClients = this.getTable('clients');
    if (existingClients.length > 0) return;
    const clients = [
      { id: 'client-001', name: 'SARL EURL Nord Africaine', email: 'contact@nordafricaine.dz', phone: '0550 12 34 56', address: 'Cité des Oliviers, Blida', type: 'entreprise', nif: '199712345678901', nis: '123456789012345', rc: 'B1234567890', art: '9012345678', created_at: '2025-09-01T00:00:00.000Z' },
      { id: 'client-002', name: 'ETS Hamouda Frères', email: 'info@hamouda.dz', phone: '0560 98 76 54', address: 'Rue Didouche Mourad, Alger', type: 'entreprise', nif: '199812345678902', nis: '234567890123456', rc: 'A0987654321', art: '8123456790', created_at: '2025-10-15T00:00:00.000Z' },
      { id: 'client-003', name: 'Monsieur Ali Tebboune', email: 'ali.tebboune@email.dz', phone: '0540 11 22 33', address: 'Villa 15, Hydra, Alger', type: 'particulier', nif: '199912345678903', created_at: '2025-11-01T00:00:00.000Z' },
    ];
    clients.forEach(c => this.insert('clients', c));
    const existingProducts = this.getTable('products');
    if (existingProducts.length > 0) return;
    const products = [
      { id: 'prod-001', name: 'Service Conseil ERP', price: 120000, quantity: 10, unit: 'forfait', category: 'Service', description: 'Accompagnement déploiement ERP' },
      { id: 'prod-002', name: 'Licence Forsa Finance', price: 45000, quantity: 20, unit: 'an', category: 'Licence', description: 'Abonnement annuel Forsa Finance' },
      { id: 'prod-003', name: 'Audit Comptable', price: 80000, quantity: 5, unit: 'mission', category: 'Service', description: 'Audit de conformité fiscale' },
      { id: 'prod-004', name: 'Formation Paie DZ', price: 25000, quantity: 15, unit: 'session', category: 'Formation', description: 'Formation paie algérienne' },
      { id: 'prod-005', name: 'Support Technique', price: 15000, quantity: 30, unit: 'mois', category: 'Service', description: 'Support technique mensuel' },
      { id: 'prod-006', name: 'Pack Fiscalité', price: 95000, quantity: 8, unit: 'forfait', category: 'Service', description: 'Déclarations G50 TAP IBS' },
      { id: 'prod-007', name: 'Maintenance Réseau', price: 35000, quantity: 12, unit: 'mois', category: 'Maintenance', description: 'Maintenance réseau mensuelle' },
      { id: 'prod-008', name: 'Développement Spécifique', price: 200000, quantity: 3, unit: 'projet', category: 'Service', description: 'Développement sur mesure' },
    ];
    products.forEach(p => this.insert('products', p));
    const existingInvoices = this.getTable('invoices');
    if (existingInvoices.length > 0) return;
    const invData = [
      { id: 'inv-001', number: 'F-2025-001', client_id: 'client-001', clientName: 'SARL EURL Nord Africaine', issueDate: '2025-09-15T00:00:00.000Z', dueDate: '2025-10-15T00:00:00.000Z', totalTTC: 142000, totalHT: 120000, status: 'Payée', notes: 'Conseil ERP septembre' },
      { id: 'inv-002', number: 'F-2025-002', client_id: 'client-002', clientName: 'ETS Hamouda Frères', issueDate: '2025-10-01T00:00:00.000Z', dueDate: '2025-10-31T00:00:00.000Z', totalTTC: 45000, totalHT: 38136, status: 'Payée', notes: 'Licence annuelle' },
      { id: 'inv-003', number: 'F-2025-003', client_id: 'client-001', clientName: 'SARL EURL Nord Africaine', issueDate: '2025-10-15T00:00:00.000Z', dueDate: '2025-11-15T00:00:00.000Z', totalTTC: 95000, totalHT: 80508, status: 'En retard', notes: 'Pack fiscalité' },
      { id: 'inv-004', number: 'F-2025-004', client_id: 'client-003', clientName: 'Monsieur Ali Tebboune', issueDate: '2025-11-01T00:00:00.000Z', dueDate: '2025-12-01T00:00:00.000Z', totalTTC: 25000, totalHT: 21186, status: 'En attente', notes: 'Formation paie' },
      { id: 'inv-005', number: 'F-2025-005', client_id: 'client-002', clientName: 'ETS Hamouda Frères', issueDate: '2025-11-15T00:00:00.000Z', dueDate: '2025-12-15T00:00:00.000Z', totalTTC: 80000, totalHT: 67797, status: 'Payée', notes: 'Audit comptable' },
      { id: 'inv-006', number: 'F-2025-006', client_id: 'client-001', clientName: 'SARL EURL Nord Africaine', issueDate: '2025-12-01T00:00:00.000Z', dueDate: '2025-12-31T00:00:00.000Z', totalTTC: 35000, totalHT: 29661, status: 'En attente', notes: 'Maintenance décembre' },
      { id: 'inv-007', number: 'F-2025-007', client_id: 'client-003', clientName: 'Monsieur Ali Tebboune', issueDate: '2025-12-15T00:00:00.000Z', dueDate: '2026-01-15T00:00:00.000Z', totalTTC: 15000, totalHT: 12712, status: 'En attente', notes: 'Support technique mensuel' },
      { id: 'inv-008', number: 'F-2026-001', client_id: 'client-002', clientName: 'ETS Hamouda Frères', issueDate: '2026-01-05T00:00:00.000Z', dueDate: '2026-02-05T00:00:00.000Z', totalTTC: 200000, totalHT: 169492, status: 'Payée', notes: 'Développement spécifique' },
      { id: 'inv-009', number: 'F-2026-002', client_id: 'client-001', clientName: 'SARL EURL Nord Africaine', issueDate: '2026-01-20T00:00:00.000Z', dueDate: '2026-02-20T00:00:00.000Z', totalTTC: 120000, totalHT: 101695, status: 'En attente', notes: 'Conseil ERP janvier' },
      { id: 'inv-010', number: 'F-2026-003', client_id: 'client-003', clientName: 'Monsieur Ali Tebboune', issueDate: '2026-02-01T00:00:00.000Z', dueDate: '2026-03-01T00:00:00.000Z', totalTTC: 45000, totalHT: 38136, status: 'Brouillon', notes: 'Licence annuelle renouvellement' },
    ];
    invData.forEach(inv => this.insert('invoices', inv));
    const existingAccounts = this.getTable('accounts');
    if (existingAccounts.length === 0) {
      const accounts = [
        { id: 'acct-101', code: '101', name: 'Capital social', type: 'capitaux' },
        { id: 'acct-401', code: '401', name: 'Fournisseurs', type: 'tiers' },
        { id: 'acct-411', code: '411', name: 'Clients', type: 'tiers' },
        { id: 'acct-421', code: '421', name: 'Personnel - Rémunérations dues', type: 'tiers' },
        { id: 'acct-431', code: '431', name: 'Sécurité sociale', type: 'tiers' },
        { id: 'acct-442', code: '442', name: 'Etat - TVA collectée', type: 'tiers' },
        { id: 'acct-443', code: '443', name: 'Etat - IRG', type: 'tiers' },
        { id: 'acct-446', code: '446', name: 'Etat - TVA déductible', type: 'tiers' },
        { id: 'acct-512', code: '512', name: 'Banque', type: 'tresorerie' },
        { id: 'acct-53', code: '53', name: 'Caisse', type: 'tresorerie' },
        { id: 'acct-60', code: '60', name: 'Achats', type: 'charges' },
        { id: 'acct-64', code: '64', name: 'Charges de personnel', type: 'charges' },
        { id: 'acct-70', code: '70', name: 'Ventes de services', type: 'produits' },
        { id: 'acct-701', code: '701', name: 'Ventes de marchandises', type: 'produits' },
        { id: 'acct-631', code: '631', name: 'Impôts et taxes', type: 'charges' },
      ];
      accounts.forEach(a => this.insert('accounts', a));
    }
    const existingJournals = this.getTable('journal_entries');
    if (existingJournals.length === 0) {
      const journalData = [
        { id: 'journ-001', entry_number: 'J-2025-001', date: '2025-09-15T00:00:00.000Z', label: 'Vente Conseil ERP sept 2025', type: 'vente', reference: 'inv-001', lines: [{ account_code: '411', label: 'Client Nord Africaine', debit: 142000, credit: 0 }, { account_code: '70', label: 'Ventes prestations', debit: 0, credit: 120000 }, { account_code: '442', label: 'TVA collectée 19%', debit: 0, credit: 22000 }] },
        { id: 'journ-002', entry_number: 'J-2025-002', date: '2025-10-01T00:00:00.000Z', label: 'Vente Licence Forsa oct 2025', type: 'vente', reference: 'inv-002', lines: [{ account_code: '411', label: 'Client Hamouda Frères', debit: 45000, credit: 0 }, { account_code: '70', label: 'Ventes services', debit: 0, credit: 38136 }, { account_code: '442', label: 'TVA collectée 19%', debit: 0, credit: 6864 }] },
        { id: 'journ-003', entry_number: 'J-2025-003', date: '2025-10-15T00:00:00.000Z', label: 'Vente Pack Fiscalité oct 2025', type: 'vente', reference: 'inv-003', lines: [{ account_code: '411', label: 'Client Nord Africaine', debit: 95000, credit: 0 }, { account_code: '70', label: 'Ventes services', debit: 0, credit: 80508 }, { account_code: '442', label: 'TVA collectée 19%', debit: 0, credit: 14492 }] },
        { id: 'journ-004', entry_number: 'J-2025-004', date: '2025-10-20T00:00:00.000Z', label: 'Encaissement client Nord Africaine', type: 'banque', reference: 'inv-001', lines: [{ account_code: '512', label: 'Banque encaissement', debit: 142000, credit: 0 }, { account_code: '411', label: 'Client Nord Africaine', debit: 0, credit: 142000 }] },
        { id: 'journ-005', entry_number: 'J-2025-005', date: '2025-11-01T00:00:00.000Z', label: 'Vente Formation Paie nov 2025', type: 'vente', reference: 'inv-004', lines: [{ account_code: '411', label: 'Client Ali Tebboune', debit: 25000, credit: 0 }, { account_code: '70', label: 'Ventes services', debit: 0, credit: 21186 }, { account_code: '442', label: 'TVA collectée 19%', debit: 0, credit: 3814 }] },
        { id: 'journ-006', entry_number: 'J-2025-006', date: '2025-11-15T00:00:00.000Z', label: 'Vente Audit Comptable nov 2025', type: 'vente', reference: 'inv-005', lines: [{ account_code: '411', label: 'Client Hamouda Frères', debit: 80000, credit: 0 }, { account_code: '70', label: 'Ventes services', debit: 0, credit: 67797 }, { account_code: '442', label: 'TVA collectée 19%', debit: 0, credit: 12203 }] },
        { id: 'journ-007', entry_number: 'J-2025-007', date: '2025-11-20T00:00:00.000Z', label: 'Encaissement Hamouda Frères', type: 'banque', reference: 'inv-002', lines: [{ account_code: '512', label: 'Banque encaissement', debit: 45000, credit: 0 }, { account_code: '411', label: 'Client Hamouda Frères', debit: 0, credit: 45000 }] },
        { id: 'journ-008', entry_number: 'J-2025-008', date: '2025-11-30T00:00:00.000Z', label: 'Paie novembre 2025', type: 'paie', reference: 'paie-2025-11', lines: [{ account_code: '64', label: 'Salaires bruts', debit: 280000, credit: 0 }, { account_code: '421', label: 'Personnel - salaires nets', debit: 0, credit: 226200 }, { account_code: '431', label: 'CNAS part salariale 9%', debit: 0, credit: 25200 }, { account_code: '443', label: 'IRG retenue à la source', debit: 0, credit: 28600 }] },
        { id: 'journ-009', entry_number: 'J-2025-009', date: '2025-12-01T00:00:00.000Z', label: 'Vente Maintenance déc 2025', type: 'vente', reference: 'inv-006', lines: [{ account_code: '411', label: 'Client Nord Africaine', debit: 35000, credit: 0 }, { account_code: '70', label: 'Ventes services', debit: 0, credit: 29661 }, { account_code: '442', label: 'TVA collectée 19%', debit: 0, credit: 5339 }] },
        { id: 'journ-010', entry_number: 'J-2025-010', date: '2025-12-20T00:00:00.000Z', label: 'Encaissement Hamouda Frères audit', type: 'banque', reference: 'inv-005', lines: [{ account_code: '512', label: 'Banque encaissement', debit: 80000, credit: 0 }, { account_code: '411', label: 'Client Hamouda Frères', debit: 0, credit: 80000 }] },
      ];
      journalData.forEach(j => this.insert('journal_entries', j));
    }
    const existingSuppliers = this.getTable('suppliers');
    if (existingSuppliers.length === 0) {
      const suppliers = [
        { id: 'supp-001', name: 'Sarl Informatique DZ', email: 'contact@informatique-dz.dz', phone: '021 45 67 89', address: 'Zone Industrielle Oued Smar, Alger', nif: '199612345678904', rc: 'B9876543210', contact_person: 'M. Rachid', payment_terms: 30, status: 'active', company_id: 'default-company' },
        { id: 'supp-002', name: 'EURL Fourniture Bureau', email: 'info@fourbureau.dz', phone: '023 78 90 12', address: 'Rue Ben M_hidi, Bab Ezzouar', nif: '199512345678905', rc: 'A1234509876', contact_person: 'Mme Salima', payment_terms: 45, status: 'active', company_id: 'default-company' },
        { id: 'supp-003', name: 'SPA Services Généraux', email: 'contact@servicesgen.dz', phone: '025 34 56 78', address: 'Cité 5 Juillet, Blida', nif: '199412345678906', rc: 'B1122334455', contact_person: 'M. Kamel', payment_terms: 60, status: 'active', company_id: 'default-company' },
      ];
      suppliers.forEach(s => this.insert('suppliers', s));
    }
    const existingStockMovements = this.getTable('stock_movements');
    if (existingStockMovements.length === 0) {
      const movements = [
        { id: 'mov-001', product_id: 'prod-001', movement_type: 'in', quantity: 10, unit_price: 120000, reference: 'CMD-2025-001', notes: 'Approvisionnement initial', user_id: 'admin', company_id: 'default-company', created_at: '2025-09-01T00:00:00.000Z' },
        { id: 'mov-002', product_id: 'prod-002', movement_type: 'in', quantity: 20, unit_price: 45000, reference: 'CMD-2025-002', notes: 'Approvisionnement initial', user_id: 'admin', company_id: 'default-company', created_at: '2025-09-05T00:00:00.000Z' },
        { id: 'mov-003', product_id: 'prod-003', movement_type: 'in', quantity: 5, unit_price: 80000, reference: 'CMD-2025-003', notes: 'Missions audit', user_id: 'admin', company_id: 'default-company', created_at: '2025-09-10T00:00:00.000Z' },
        { id: 'mov-004', product_id: 'prod-006', movement_type: 'in', quantity: 8, unit_price: 95000, reference: 'CMD-2025-004', notes: 'Forfaits fiscalité', user_id: 'admin', company_id: 'default-company', created_at: '2025-10-01T00:00:00.000Z' },
        { id: 'mov-005', product_id: 'prod-001', movement_type: 'out', quantity: 1, unit_price: 120000, reference: 'inv-001', notes: 'Facture F-2025-001', user_id: 'admin', company_id: 'default-company', created_at: '2025-09-15T00:00:00.000Z' },
        { id: 'mov-006', product_id: 'prod-002', movement_type: 'out', quantity: 1, unit_price: 45000, reference: 'inv-002', notes: 'Facture F-2025-002', user_id: 'admin', company_id: 'default-company', created_at: '2025-10-01T00:00:00.000Z' },
      ];
      movements.forEach(m => this.insert('stock_movements', m));
    }
    const existingLeads = this.getTable('crm_leads');
    if (existingLeads.length > 0) return;
    const leads = [
      { id: 'lead-001', name: 'SPA Building Services', email: 'contact@buildingservices.dz', phone: '0551 11 22 33', status: 'new', source: 'site_web', notes: 'Intéressé par pack fiscalité', created_at: '2026-01-10T00:00:00.000Z' },
      { id: 'lead-002', name: 'EURL Pharma Med', email: 'info@pharmamed.dz', phone: '0552 22 33 44', status: 'contacted', source: 'recommendation', notes: 'Recommandé par client 001', created_at: '2026-01-15T00:00:00.000Z' },
      { id: 'lead-003', name: 'SARL Tech Solutions', email: 'ceo@techsolutions.dz', phone: '0553 33 44 55', status: 'qualified', source: 'salon', notes: 'Rencontré au salon Digital 2026', created_at: '2026-01-25T00:00:00.000Z' },
      { id: 'lead-004', name: 'Mme Fatima Zohra', email: 'fz@email.dz', phone: '0554 44 55 66', status: 'new', source: 'reseau', notes: 'Auto-entrepreneur besoin compta', created_at: '2026-02-01T00:00:00.000Z' },
      { id: 'lead-005', name: 'SPA Agro DZ', email: 'contact@agrodz.dz', phone: '0555 55 66 77', status: 'negotiation', source: 'site_web', notes: 'Négociation en cours déploiement ERP', created_at: '2026-02-05T00:00:00.000Z' },
    ];
    leads.forEach(l => this.insert('crm_leads', l));
  }

  initializeEmployees(): void {
    const existing = this.getTable('employees');
    if (existing.length > 0) return;
    const sample = [
      { id: 'emp-001', employee_number: 'EMP001', first_name: 'Ahmed', last_name: 'Benali', email: 'ahmed@entreprise.dz', position: 'Développeur', department: 'IT', salary: 80000, status: 'active' },
      { id: 'emp-002', employee_number: 'EMP002', first_name: 'Fatima', last_name: 'Khelifi', email: 'fatima@entreprise.dz', position: 'Comptable', department: 'Finance', salary: 65000, status: 'active' },
      { id: 'emp-003', employee_number: 'EMP003', first_name: 'Mohamed', last_name: 'Saidi', email: 'mohamed@entreprise.dz', position: 'Commercial', department: 'Ventes', salary: 55000, status: 'active' },
      { id: 'emp-004', employee_number: 'EMP004', first_name: 'Amina', last_name: 'Boudiaf', email: 'amina@entreprise.dz', position: 'Secrétaire', department: 'Administration', salary: 35000, status: 'active' },
      { id: 'emp-005', employee_number: 'EMP005', first_name: 'Karim', last_name: 'Meziane', email: 'karim@entreprise.dz', position: 'Technicien', department: 'Maintenance', salary: 45000, status: 'active' },
    ];
    sample.forEach(r => this.insert('employees', r));
  }

  getEmployees(): Promise<any[]> {
    return Promise.resolve(this.getTable('employees'));
  }

  addEmployee(employee: any): Promise<any> {
    return Promise.resolve(this.insert('employees', {
      ...employee,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }));
  }

  updateEmployee(employee: any): Promise<any> {
    return Promise.resolve(this.update('employees', employee.id, {
      ...employee,
      updated_at: new Date().toISOString(),
    }));
  }

  deleteEmployee(employeeId: string): Promise<void> {
    this.delete('employees', employeeId);
    return Promise.resolve();
  }

  getEmployee(employeeId: string): Promise<any | null> {
    return Promise.resolve(this.findById('employees', employeeId));
  }

  getStorageType(): string {
    return getStorageType();
  }
}

export const localDatabase = new LocalDatabase();

// Synchronisation multi-onglets
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e: StorageEvent) => {
    if (e.key && e.key.startsWith('forsa_finance_')) {
      window.dispatchEvent(new CustomEvent('forsa-db-changed', {
        detail: { key: e.key, table: e.key.replace('forsa_finance_', '') }
      }));
    }
  });
}

export async function initDatabase(): Promise<LocalDatabase> {
  await initializeStorage();
  setEncryptionEnabled(true);
  localDatabase.initializeDefaultData();
  return localDatabase;
}

export async function getDatabase(): Promise<LocalDatabase> {
  return localDatabase;
}

export function closeDatabase(): void {
  getStorageAdapter().destroy();
}

// Alerte capacité localStorage (< 20% restant)
export function checkStorageCapacity(): { ok: boolean; usedPercent: number; remaining: number; total: number } {
  if (typeof window === 'undefined') return { ok: true, usedPercent: 0, remaining: 0, total: 0 };
  try {
    let totalUsed = 0;
    const limit = 5 * 1024 * 1024; // 5 MB
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k) totalUsed += localStorage.getItem(k)?.length || 0;
    }
    const percent = (totalUsed / limit) * 100;
    const remaining = limit - totalUsed;
    return { ok: percent < 80, usedPercent: Math.round(percent), remaining, total: limit };
  } catch { return { ok: true, usedPercent: 0, remaining: 0, total: 0 }; }
}

// Auto-init silencieux avec migration IndexedDB
if (typeof window !== 'undefined') {
  initializeStorage().then(async () => {
    try {
      setEncryptionEnabled(true);
      if (getStorageType() === 'indexedDB') {
        const { migrateToIndexedDB } = await import('./storage/factory');
        await migrateToIndexedDB();
        logger.info('[DB] Migration IndexedDB effectuée');
      }
      localDatabase.initializeDefaultData();
      const { installAuditHooks } = await import('./audit-trail');
      await installAuditHooks();

      const cap = checkStorageCapacity();
      if (!cap.ok) {
        logger.warn('[DB] Capacité faible', { usedPercent: cap.usedPercent });
        window.dispatchEvent(new CustomEvent('forsa-storage-warning', {
          detail: { usedPercent: cap.usedPercent, remaining: cap.remaining }
        }));
      }
    } catch (e) {
      logger.error('[DB] Échec initialisation auto', { error: String(e) });
    }
  });
}

// Récupération depuis IndexedDB si localStorage vidé
export async function recoverFromIndexedDB(): Promise<boolean> {
  if (getStorageType() !== 'indexedDB') return false;
  try {
    const { indexeddDBAdapter } = await import('./storage/indexed-db-adapter');
    const tables = ['companies','employees','products','invoices','invoice_items','payslips','clients','suppliers','stock_movements','journal_entries','chart_of_accounts','bank_accounts','bank_transactions','audit_logs','sessions','settings','ged_documents','workflow_requests','portal_access','api_tokens','api_webhooks','fraud_alerts','users'];
    let recovered = 0;
    for (const table of tables) {
      const records = await indexeddDBAdapter.idbGetAll(table);
      if (records.length > 0) {
        localStorage.setItem(`forsa_finance_${table}`, JSON.stringify(records));
        recovered += records.length;
      }
    }
    logger.info(`[DB] Récupération IndexedDB: ${recovered} enregistrements`);
    window.dispatchEvent(new CustomEvent('forsa-db-changed', { detail: { event: 'recovery', table: '*' } }));
    return recovered > 0;
  } catch (e) {
    logger.error('[DB] Échec récupération IndexedDB', { error: String(e) });
    return false;
  }
}
