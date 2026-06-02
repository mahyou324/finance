import { localDatabase } from './database';

const TABLE = 'expense_reports';

export interface ExpenseReport {
  id: string; employee_id: string; employee_name: string;
  title: string; status: 'brouillon' | 'soumis' | 'valide' | 'rembourse' | 'refuse';
  items: { category: string; date: string; description: string; amount: number; receipt_url?: string }[];
  total: number; validated_by?: string; paid_at?: string;
  created_at: string; updated_at: string;
}

export const EXPENSE_CATEGORIES = [
  'Transport', 'Hébergement', 'Restauration', 'Fournitures',
  'Communication', 'Carburant', 'Péage/Stationnement', 'Formation',
  'Client (repas/cadeaux)', 'Autre',
];

export function getExpenseReports(): ExpenseReport[] {
  return localDatabase.getTable(TABLE) as ExpenseReport[];
}

export function createExpenseReport(data: Partial<ExpenseReport>): ExpenseReport {
  const total = (data.items || []).reduce((a, i) => a + i.amount, 0);
  const er = { ...data, id: `exp-${Date.now()}`, total, status: 'soumis', created_at: new Date().toISOString(), updated_at: new Date().toISOString() } as ExpenseReport;
  return localDatabase.insert(TABLE, er as any) as ExpenseReport;
}
