import { localDatabase } from './database';
import { logger } from './logger';

export interface ForecastPoint {
  month: string;
  label: string;
  actualIncome: number;
  actualExpenses: number;
  forecastedIncome: number;
  forecastedExpenses: number;
  confidence: number;
}

export interface ForecastResult {
  history: ForecastPoint[];
  forecast: ForecastPoint[];
  totalProjectedIncome: number;
  totalProjectedExpenses: number;
  netProjected: number;
  recommendation: string;
  riskLevel: 'low' | 'medium' | 'high';
}

export function generateCashFlowForecast(monthsAhead: number = 6): ForecastResult {
  const invoices = localDatabase.getTable('invoices');
  const employees = localDatabase.getTable('employees');
  const products = localDatabase.getTable('products');

  const monthlyData = buildMonthlyHistory(invoices, employees);
  const forecast = forecastMonths(monthlyData, monthsAhead);
  const history = monthlyData.map(m => ({
    month: m.month,
    label: m.label,
    actualIncome: m.income,
    actualExpenses: m.expenses,
    forecastedIncome: 0,
    forecastedExpenses: 0,
    confidence: 1,
  }));

  const totalProjectedIncome = forecast.reduce((s, f) => s + f.forecastedIncome, 0);
  const totalProjectedExpenses = forecast.reduce((s, f) => s + f.forecastedExpenses, 0);
  const netProjected = totalProjectedIncome - totalProjectedExpenses;

  const recentIncomes = history.slice(-3).map(h => h.actualIncome);
  const trend = recentIncomes.length >= 2 && recentIncomes[recentIncomes.length - 1] > recentIncomes[0]
    ? 'croissance' : 'stagnation';

  const riskLevel: 'low' | 'medium' | 'high' = netProjected < 0 ? 'high'
    : netProjected < totalProjectedExpenses * 0.1 ? 'medium' : 'low';

  const recommendation = riskLevel === 'high'
    ? '🚨 Risque de trésorerie négative détecté. Réduisez les dépenses et accélérez le recouvrement des créances.'
    : riskLevel === 'medium'
    ? `⚠️ Marge de trésorerie faible. Envisagez d'optimiser vos coûts ou d'augmenter vos revenus.`
    : `✅ Trésorerie saine avec une tendance à la ${trend}. Continuez à surveiller vos indicateurs.`;

  logger.info(`Cash flow forecast generated: ${monthsAhead} months, net: ${netProjected.toLocaleString()} DZD`);

  return { history, forecast, totalProjectedIncome, totalProjectedExpenses, netProjected, recommendation, riskLevel };
}

interface MonthlyStats {
  month: string;
  label: string;
  income: number;
  expenses: number;
  count: number;
}

function buildMonthlyHistory(invoices: any[], employees: any[]): MonthlyStats[] {
  const monthly: Record<string, MonthlyStats> = {};
  const now = new Date();

  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, '0')}`;
    monthly[key] = {
      month: key,
      label: d.toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' }),
      income: 0,
      expenses: 0,
      count: 0,
    };
  }

  invoices.forEach((inv: any) => {
    try {
      const invDate = new Date(inv.date || inv.created_at);
      const key = `${invDate.getFullYear()}-${(invDate.getMonth() + 1).toString().padStart(2, '0')}`;
      if (monthly[key]) {
        const amount = Number(inv.totalTTC) || Number(inv.amount) || 0;
        if (inv.status === 'Payée') monthly[key].income += amount;
        else monthly[key].expenses += amount;
        monthly[key].count++;
      }
    } catch { /* ligne ignorée si données invalides */ }
  });

  const monthlySalary = employees.reduce((sum: number, e: any) => sum + (Number(e.salary) || 0) * 1.35, 0);
  Object.values(monthly).forEach(m => { m.expenses += monthlySalary; });

  return Object.values(monthly).sort((a, b) => a.month.localeCompare(b.month));
}

function forecastMonths(history: MonthlyStats[], monthsAhead: number): ForecastPoint[] {
  const incomes = history.map(h => h.income);
  const expenses = history.map(h => h.expenses);

  const incomeTrend = linearTrend(incomes);
  const expenseTrend = linearTrend(expenses);

  const lastIncome = incomes.length > 0 ? incomes[incomes.length - 1] : 0;
  const lastExpense = expenses.length > 0 ? expenses[expenses.length - 1] : 0;

  const seasonality = detectSeasonality(incomes);

  const forecast: ForecastPoint[] = [];
  const now = new Date();

  for (let i = 1; i <= monthsAhead; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const key = `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, '0')}`;
    const seasonalFactor = seasonality[d.getMonth()] || 1;

    const stochasticIncome = 0.95 + (i * 0.02) % 0.1;
    const stochasticExpenses = 0.97 + (i * 0.01) % 0.06;
    const projectedIncome = Math.max(0, Math.round(
      (lastIncome + incomeTrend.slope * i) * seasonalFactor * stochasticIncome
    ));
    const projectedExpenses = Math.max(0, Math.round(
      (lastExpense + expenseTrend.slope * i) * stochasticExpenses
    ));
    const confidence = Math.max(0.3, 1 - i * 0.12);

    forecast.push({
      month: key,
      label: d.toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' }),
      actualIncome: 0,
      actualExpenses: 0,
      forecastedIncome: projectedIncome,
      forecastedExpenses: projectedExpenses,
      confidence: Math.round(confidence * 100) / 100,
    });
  }

  return forecast;
}

function linearTrend(values: number[]): { slope: number; intercept: number } {
  const n = values.length;
  if (n < 2) return { slope: 0, intercept: values[0] || 0 };

  const indices = values.map((_, i) => i);
  const sumX = indices.reduce((s, x) => s + x, 0);
  const sumY = values.reduce((s, y) => s + y, 0);
  const sumXY = indices.reduce((s, x, i) => s + x * values[i], 0);
  const sumXX = indices.reduce((s, x) => s + x * x, 0);

  const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;

  return { slope: isNaN(slope) ? 0 : slope, intercept: isNaN(intercept) ? 0 : intercept };
}

function detectSeasonality(values: number[]): Record<number, number> {
  const monthlyAvg: Record<number, number[]> = {};
  const now = new Date();

  values.forEach((v, i) => {
    const month = new Date(now.getFullYear(), now.getMonth() - (values.length - 1 - i), 1).getMonth();
    if (!monthlyAvg[month]) monthlyAvg[month] = [];
    monthlyAvg[month].push(v);
  });

  const allAvg = values.reduce((s, v) => s + v, 0) / values.length || 1;
  const factors: Record<number, number> = {};

  for (const [month, vals] of Object.entries(monthlyAvg)) {
    const avg = vals.reduce((s, v) => s + v, 0) / vals.length;
    factors[Number(month)] = avg / allAvg;
  }

  return factors;
}
