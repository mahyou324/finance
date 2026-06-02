import { localDatabase } from './database';
import type { DatabaseRecord } from './storage/types';

export interface ImportMapping {
  tableField: string;
  columnIndex: number;
  defaultValue?: string;
}

export interface ImportConfig {
  table: string;
  label: string;
  requiredFields: string[];
  fieldLabels: Record<string, string>;
  fieldDefaults: Record<string, string>;
  transform: (row: Record<string, string>, mappings: ImportMapping[]) => Record<string, any>;
}

const IMPORT_CONFIGS: Record<string, ImportConfig> = {
  clients: {
    table: 'clients', label: 'Clients',
    requiredFields: ['name'],
    fieldLabels: { name: 'Nom', email: 'Email', phone: 'Téléphone', address: 'Adresse', nif: 'NIF', rc: 'RC', payment_terms: 'Délai paiement' },
    fieldDefaults: { status: 'Actif', payment_terms: '30 jours' },
    transform: (row) => ({
      name: row.name || row.Nom || row.nom || '',
      email: row.email || row.Email || row.mail || '',
      phone: row.phone || row.Téléphone || row.telephone || row.tel || '',
      address: row.address || row.Adresse || row.adresse || '',
      nif: row.nif || row.NIF || '',
      rc: row.rc || row.RC || '',
      payment_terms: row.payment_terms || '30 jours',
      status: 'Actif', created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    }),
  },
  suppliers: {
    table: 'suppliers', label: 'Fournisseurs',
    requiredFields: ['name'],
    fieldLabels: { name: 'Nom', email: 'Email', phone: 'Téléphone', nif: 'NIF', rc: 'RC' },
    fieldDefaults: { status: 'Actif' },
    transform: (row) => ({
      name: row.name || row.Nom || row.nom || '',
      email: row.email || row.Email || '',
      phone: row.phone || row.Téléphone || row.telephone || '',
      nif: row.nif || row.NIF || '',
      rc: row.rc || row.RC || '',
      status: 'Actif',
    }),
  },
  products: {
    table: 'products', label: 'Produits',
    requiredFields: ['name'],
    fieldLabels: { name: 'Nom/Désignation', sku: 'SKU/Réf', price: 'Prix HT', tva_rate: 'TVA %', quantity: 'Stock', category: 'Catégorie', unit: 'Unité', min_stock_level: 'Stock min' },
    fieldDefaults: { status: 'Actif', unit: 'Unité', tva_rate: '0.19', quantity: '0', min_stock_level: '10' },
    transform: (row) => ({
      name: row.name || row.Nom || row.designation || row.Désignation || row.nom || '',
      sku: row.sku || row.SKU || row.Réf || row.ref || row.reference || `IMP-${Date.now().toString(36).toUpperCase()}`,
      price: parseFloat(row.price || row['Prix HT'] || row.prix || '0') || 0,
      tva_rate: parseFloat(row.tva_rate || row['TVA %'] || row.tva || '0.19') || 0.19,
      quantity: parseInt(row.quantity || row.Stock || row.stock || '0') || 0,
      category: row.category || row.Catégorie || row.categorie || 'Général',
      unit: row.unit || row.Unité || row.unite || 'Unité',
      min_stock_level: parseInt(row.min_stock_level || row['Stock min'] || '10') || 10,
      status: 'Actif',
    }),
  },
  employees: {
    table: 'employees', label: 'Employés',
    requiredFields: ['first_name', 'last_name'],
    fieldLabels: { first_name: 'Prénom', last_name: 'Nom', email: 'Email', position: 'Poste', department: 'Département', salary: 'Salaire', nss: 'NSS' },
    fieldDefaults: { status: 'active' },
    transform: (row) => ({
      first_name: row.first_name || row.Prénom || row.prenom || row.firstname || '',
      last_name: row.last_name || row.Nom || row.nom || row.lastname || '',
      email: row.email || row.Email || '',
      position: row.position || row.Poste || row.poste || row.fonction || '',
      department: row.department || row.Département || row.departement || row.service || '',
      salary: parseFloat(row.salary || row.Salaire || row.salaire || '0') || 0,
      nss: row.nss || row.NSS || '',
      status: 'active', employee_number: `EMP-${Date.now().toString(36).toUpperCase()}`,
    }),
  },
};

export function getImportConfigs(): ImportConfig[] {
  return Object.values(IMPORT_CONFIGS);
}

export function parseCSV(text: string): string[][] {
  const lines: string[][] = [];
  let current = '';
  let inQuotes = false;
  let row: string[] = [];
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') { inQuotes = !inQuotes; continue; }
    if (c === ',' && !inQuotes) { row.push(current.trim()); current = ''; continue; }
    if ((c === '\n' || c === '\r') && !inQuotes) {
      if (current.trim() || row.length > 0) { row.push(current.trim()); current = ''; }
      if (row.length > 0) { lines.push(row); row = []; }
      if (c === '\r' && i + 1 < text.length && text[i + 1] === '\n') i++;
      continue;
    }
    current += c;
  }
  if (current.trim() || row.length > 0) { row.push(current.trim()); lines.push(row); }
  return lines;
}

export function parseExcelBinary(data: ArrayBuffer): string[][] {
  const { read, utils } = require('xlsx');
  const workbook = read(data, { type: 'array' });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  return utils.sheet_to_json(sheet, { header: 1 }) as string[][];
}

export function importData(
  config: ImportConfig,
  headers: string[],
  rows: string[][],
  onProgress?: (imported: number, total: number) => void,
): { imported: number; errors: string[]; skipped: number } {
  let imported = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (let i = 0; i < rows.length; i++) {
    try {
      const row: Record<string, string> = {};
      for (let j = 0; j < headers.length; j++) {
        row[headers[j].toLowerCase().replace(/[^a-z0-9_]/g, '')] = rows[i][j] || '';
      }
      const record = config.transform(row, []);
      const missing = config.requiredFields.filter(f => !record[f]?.toString().trim());
      if (missing.length > 0) {
        skipped++;
        errors.push(`Ligne ${i + 2}: champ(s) requis manquant(s) : ${missing.join(', ')}`);
        continue;
      }
      for (const [k, v] of Object.entries(config.fieldDefaults)) {
        if (!record[k] && v !== undefined) record[k] = v;
      }
      record.id = `imp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      localDatabase.insert(config.table, record as DatabaseRecord);
      imported++;
    } catch (e) {
      errors.push(`Ligne ${i + 2}: ${String(e)}`);
      skipped++;
    }
    onProgress?.(imported + skipped, rows.length);
  }

  window.dispatchEvent(new CustomEvent('forsa-db-changed'));
  return { imported, errors, skipped };
}

export function guessDelimiter(sample: string): string {
  const comma = (sample.match(/,/g) || []).length;
  const semicolon = (sample.match(/;/g) || []).length;
  return semicolon > comma ? ';' : ',';
}
