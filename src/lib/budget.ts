import { localDatabase } from './database';

export interface BudgetLine {
  id: string;
  budgetId: string;
  accountCode: string;
  accountLabel: string;
  category: 'charge' | 'produit' | 'investissement';
  annualAmount: number;
  monthlyAmounts: number[];
  notes?: string;
}

export interface BudgetScenario {
  id: string;
  label: string;
  type: 'optimiste' | 'pessimiste' | 'realiste' | 'personnalise';
  coefficient: number;
  lines: BudgetLine[];
}

export interface Budget {
  id: string;
  year: number;
  title: string;
  status: 'brouillon' | 'actif' | 'clos';
  scenarios: BudgetScenario[];
  activeScenarioId: string;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetTracking {
  budgetId: string;
  month: number;
  year: number;
  accountCode: string;
  budgetedAmount: number;
  actualAmount: number;
  variance: number;
  variancePercent: number;
}

const BUDGET_KEY = 'forsa_budgets';
const TRACKING_KEY = 'forsa_budget_trackings';

function generateId(): string { return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`; }

export function getBudgets(): Budget[] {
  try { const r = localStorage.getItem(BUDGET_KEY); return r ? JSON.parse(r) : []; } catch { return []; }
}

function saveBudgets(budgets: Budget[]): void {
  localStorage.setItem(BUDGET_KEY, JSON.stringify(budgets));
}

export function getTrackings(): BudgetTracking[] {
  try { const r = localStorage.getItem(TRACKING_KEY); return r ? JSON.parse(r) : []; } catch { return []; }
}

function saveTrackings(trackings: BudgetTracking[]): void {
  localStorage.setItem(TRACKING_KEY, JSON.stringify(trackings));
}

export function createBudget(year: number, title: string): Budget {
  const budgets = getBudgets();
  const scenario: BudgetScenario = {
    id: generateId(), label: 'Réaliste', type: 'realiste', coefficient: 1.0,
    lines: [
      { id: generateId(), budgetId: '', accountCode: '70', accountLabel: 'Ventes de marchandises', category: 'produit', annualAmount: 0, monthlyAmounts: Array(12).fill(0) },
      { id: generateId(), budgetId: '', accountCode: '60', accountLabel: 'Achats', category: 'charge', annualAmount: 0, monthlyAmounts: Array(12).fill(0) },
      { id: generateId(), budgetId: '', accountCode: '64', accountLabel: 'Charges de personnel', category: 'charge', annualAmount: 0, monthlyAmounts: Array(12).fill(0) },
      { id: generateId(), budgetId: '', accountCode: '61', accountLabel: 'Services extérieurs', category: 'charge', annualAmount: 0, monthlyAmounts: Array(12).fill(0) },
      { id: generateId(), budgetId: '', accountCode: '63', accountLabel: 'Impôts et taxes', category: 'charge', annualAmount: 0, monthlyAmounts: Array(12).fill(0) },
      { id: generateId(), budgetId: '', accountCode: '66', accountLabel: 'Frais financiers', category: 'charge', annualAmount: 0, monthlyAmounts: Array(12).fill(0) },
    ],
  };
  const budget: Budget = {
    id: generateId(), year, title, status: 'brouillon',
    scenarios: [scenario], activeScenarioId: scenario.id,
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  };
  scenario.lines = scenario.lines.map(l => ({ ...l, budgetId: budget.id }));
  budgets.push(budget);
  saveBudgets(budgets);
  return budget;
}

export function updateBudget(id: string, updates: Partial<Budget>): Budget | null {
  const budgets = getBudgets();
  const idx = budgets.findIndex(b => b.id === id);
  if (idx === -1) return null;
  budgets[idx] = { ...budgets[idx], ...updates, updatedAt: new Date().toISOString() };
  saveBudgets(budgets);
  return budgets[idx];
}

export function updateBudgetLine(budgetId: string, scenarioId: string, lineId: string, updates: Partial<BudgetLine>): Budget | null {
  const budgets = getBudgets();
  const bIdx = budgets.findIndex(b => b.id === budgetId);
  if (bIdx === -1) return null;
  const sIdx = budgets[bIdx].scenarios.findIndex(s => s.id === scenarioId);
  if (sIdx === -1) return null;
  const lIdx = budgets[bIdx].scenarios[sIdx].lines.findIndex(l => l.id === lineId);
  if (lIdx === -1) return null;
  budgets[bIdx].scenarios[sIdx].lines[lIdx] = { ...budgets[bIdx].scenarios[sIdx].lines[lIdx], ...updates };
  if (updates.annualAmount !== undefined) {
    const m = updates.annualAmount / 12;
    budgets[bIdx].scenarios[sIdx].lines[lIdx].monthlyAmounts = Array(12).fill(Math.round(m));
  }
  budgets[bIdx].updatedAt = new Date().toISOString();
  saveBudgets(budgets);
  return budgets[bIdx];
}

export function addScenario(budgetId: string, label: string, type: BudgetScenario['type'], coefficient: number): Budget | null {
  const budgets = getBudgets();
  const bIdx = budgets.findIndex(b => b.id === budgetId);
  if (bIdx === -1) return null;
  const base = budgets[bIdx].scenarios.find(s => s.type === 'realiste');
  const lines: BudgetLine[] = (base ? base.lines : []).map(l => ({
    ...l, id: generateId(), budgetId,
    annualAmount: Math.round(l.annualAmount * coefficient),
    monthlyAmounts: l.monthlyAmounts.map(m => Math.round(m * coefficient)),
  }));
  budgets[bIdx].scenarios.push({
    id: generateId(), label, type, coefficient, lines,
  });
  budgets[bIdx].updatedAt = new Date().toISOString();
  saveBudgets(budgets);
  return budgets[bIdx];
}

export function computeTracking(budgetId: string): BudgetTracking[] {
  const budget = getBudgets().find(b => b.id === budgetId);
  if (!budget) return [];
  const scenario = budget.scenarios.find(s => s.id === budget.activeScenarioId);
  if (!scenario) return [];

  const invoices = localDatabase.getTable('invoices') as any[];
  const expenses = localDatabase.getTable('expense_reports') as any[];
  const payroll = localDatabase.getTable('payslips') as any[];

  const trackings: BudgetTracking[] = [];
  for (const line of scenario.lines) {
    for (let m = 0; m < 12; m++) {
      const budgetedAmount = line.monthlyAmounts[m] || 0;
      let actualAmount = 0;
      if (line.category === 'produit') {
        actualAmount = invoices
          .filter((i: any) => new Date(i.issueDate || i.date).getMonth() === m && i.status === 'Payée')
          .reduce((s: number, i: any) => s + (Number(i.totalTTC) || 0), 0);
      } else if (line.category === 'charge') {
        if (line.accountCode.startsWith('64')) {
          actualAmount = payroll
            .filter((p: any) => (p.month || new Date(p.period_start).getMonth()) === m)
            .reduce((s: number, p: any) => s + (Number(p.grossSalary) || 0) * 1.25, 0);
        } else {
          actualAmount = expenses
            .filter((e: any) => new Date(e.date || e.created_at).getMonth() === m)
            .reduce((s: number, e: any) => s + (Number(e.totalAmount) || 0), 0);
        }
      }
      const variance = actualAmount - budgetedAmount;
      const variancePercent = budgetedAmount > 0 ? (variance / budgetedAmount) * 100 : 0;
      trackings.push({ budgetId, month: m, year: budget.year, accountCode: line.accountCode, budgetedAmount, actualAmount, variance, variancePercent });
    }
  }
  saveTrackings(trackings);
  return trackings;
}

export function getBudgetsSummary(): { totalBudgeted: number; totalActual: number; totalVariance: number; healthy: boolean; budgetCount: number } {
  const budgets = getBudgets().filter(b => b.status === 'actif');
  const trackings = getTrackings();
  const totalBudgeted = trackings.reduce((s, t) => s + t.budgetedAmount, 0);
  const totalActual = trackings.reduce((s, t) => s + t.actualAmount, 0);
  return {
    totalBudgeted, totalActual, totalVariance: totalActual - totalBudgeted,
    healthy: totalActual <= totalBudgeted * 1.1,
    budgetCount: budgets.length,
  };
}

export function deleteBudget(id: string): void {
  const budgets = getBudgets().filter(b => b.id !== id);
  saveBudgets(budgets);
  const trackings = getTrackings().filter(t => t.budgetId !== id);
  saveTrackings(trackings);
}
