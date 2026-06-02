import type {
  InvestmentProposal, AnomalyReport, EnterpriseContext, RichContext,
  AccountingSummary, TreasurySummary, CommercialSummary, PurchaseSummary,
  MonthlyTrend, KPIAlert, FinancialForecast, KPIReport, StrategicRecommendation
} from '../types';
import { localDatabase } from '@/lib/database';
import { logger } from '@/lib/logger';
import { STOCK_CONFIG } from '@/lib/config';

export const LOW_STOCK_THRESHOLD = STOCK_CONFIG.LOW_STOCK_THRESHOLD;

export interface TrendData {
  revenueChange: number | null;
  marginChange: number | null;
  labels: string[];
}

export function buildRichContext(): RichContext {
  if (typeof window === 'undefined') return emptyContext();
  try {
    const companies = localDatabase.getTable('companies');
    const company = companies[0] || {};
    const employees = localDatabase.getTable('employees');
    const totalSalary = employees.reduce((sum: number, e: any) => sum + (Number(e.salary) || 0), 0);
    const avgSalary = employees.length > 0 ? Math.round(totalSalary / employees.length) : 0;
    const products = localDatabase.getTable('products');
    const lowStockItems = products
      .filter((p: any) => (Number(p.quantity) || 0) < LOW_STOCK_THRESHOLD)
      .map((p: any) => ({ name: p.name, sku: p.sku || 'N/A', quantity: Number(p.quantity) || 0 }));
    const clients = localDatabase.getTable('clients');
    const totalClients = clients.length;
    const clientPayments = clients.filter((c: any) => c.totalPaid > 0 || c.paidInvoices > 0).length;
    const suppliers = localDatabase.getTable('suppliers');
    const invoices = localDatabase.getTable('invoices');
    let totalRevenue = 0, unpaidCount = 0, unpaidAmount = 0, paidCount = 0;
    invoices.forEach((inv: any) => {
      const amount = Number(inv.totalTTC) || 0;
      if (inv.status === 'Payée') { totalRevenue += amount; paidCount++; }
      else { unpaidCount++; unpaidAmount += amount; }
    });
    const salaryExpenses = employees.reduce((sum: number, e: any) => sum + (Number(e.salary) || 0), 0);
    const socialCharges = Math.round(salaryExpenses * 0.35);
    const stockMovements = localDatabase.getTable('stock_movements');
    const stockPurchaseCost = stockMovements
      .filter((m: any) => m.type === 'in')
      .reduce((sum: number, m: any) => sum + (Number(m.cost) || Number(m.unitCost) || 0) * (Number(m.quantity) || 0), 0);
    const totalExpenses = salaryExpenses + socialCharges + stockPurchaseCost;
    const netMargin = totalRevenue - totalExpenses;
    const empCount = employees.length || 1;

    const accounting = buildAccountingSummary();
    const treasury = buildTreasurySummary(totalRevenue, totalExpenses);
    const commercial = buildCommercialSummary(invoices, totalRevenue, unpaidAmount, paidCount, unpaidCount);
    const purchases = buildPurchaseSummary(suppliers, stockMovements, products);
    const monthlyTrends = buildMonthlyTrends(invoices, salaryExpenses, socialCharges, stockPurchaseCost);
    const kpiAlerts = buildKPIAlerts({ totalRevenue, netMargin, totalSalary: salaryExpenses, employeeCount: employees.length, totalProducts: products.length, lowStockCount: lowStockItems.length, unpaidInvoicesCount: unpaidCount, unpaidInvoicesAmount: unpaidAmount });

    const ctx: RichContext = {
      companyName: company.name || 'Entreprise Demo',
      sector: company.industry || 'Services',
      address: company.address || 'Alger, Algérie',
      employeeCount: employees.length,
      totalSalary: salaryExpenses,
      averageSalary: avgSalary,
      totalProducts: products.length,
      lowStockCount: lowStockItems.length,
      lowStockProducts: lowStockItems,
      totalRevenue,
      totalExpenses,
      netMargin,
      unpaidInvoicesCount: unpaidCount,
      unpaidInvoicesAmount: unpaidAmount,
      paidInvoicesCount: paidCount,
      totalInvoices: invoices.length,
      revenuePerEmployee: Math.round(totalRevenue / empCount),
      salaryToRevenueRatio: totalRevenue > 0 ? salaryExpenses / totalRevenue : 0,
      stockPurchaseCost,
      estimatedExpenses: true,
      totalClients,
      totalSuppliers: suppliers.length,
      clientPaymentRate: totalClients > 0 ? Math.round((clientPayments / totalClients) * 100) : 0,
      trends: { revenueChange: null, marginChange: null, labels: [] },
      accounting,
      treasury,
      commercial,
      purchases,
      monthlyTrends,
      kpiAlerts,
    };
    ctx.trends = getTrends(ctx);
    return ctx;
  } catch (error) {
    logger.error('Context error', { error });
    return emptyContext();
  }
}

function buildAccountingSummary(): AccountingSummary | undefined {
  try {
    const entries = localDatabase.getTable('journal_entries');
    const accounts = localDatabase.getTable('chart_of_accounts');
    if (!entries || entries.length === 0) return undefined;
    let totalDebit = 0, totalCredit = 0;
    entries.forEach((e: any) => {
      totalDebit += Number(e.debit) || 0;
      totalCredit += Number(e.credit) || 0;
    });
    const dates = entries.map((e: any) => e.date).filter(Boolean).sort();
    return {
      totalJournalEntries: entries.length,
      totalDebit, totalCredit,
      balance: totalDebit - totalCredit,
      accountCount: accounts?.length || 0,
      lastEntryDate: dates.length > 0 ? dates[dates.length - 1] : null,
    };
  } catch { return undefined; }
}

function buildTreasurySummary(rev?: number, exp?: number): TreasurySummary | undefined {
  try {
    const accounts = localDatabase.getTable('bank_accounts');
    if (!accounts || accounts.length === 0) return undefined;
    let totalBalance = 0;
    accounts.forEach((a: any) => { totalBalance += Number(a.balance) || 0; });
    const reconciled = accounts.filter((a: any) => a.reconciled).length;
    return {
      totalBankAccounts: accounts.length,
      totalBalance,
      reconciliationRate: accounts.length > 0 ? Math.round((reconciled / accounts.length) * 100) : 0,
      lastReconciliationDate: null,
      monthlyCashflowIn: Math.round((rev || 0) * 0.8),
      monthlyCashflowOut: Math.round((exp || 0) * 0.9),
    };
  } catch { return undefined; }
}

function buildCommercialSummary(invoices: any[], totalRevenue: number, unpaidAmount: number, paidCount: number, unpaidCount: number): CommercialSummary | undefined {
  try {
    if (invoices.length === 0) return undefined;
    const totalInvoices = invoices.length;
    const totalPaid = invoices.filter((i: any) => i.status === 'Payée').reduce((s: number, i: any) => s + (Number(i.totalTTC) || 0), 0);
    const avgAmount = totalInvoices > 0 ? Math.round(totalRevenue / totalInvoices) : 0;
    const clients = localDatabase.getTable('clients');
    return {
      totalClients: clients.length,
      totalInvoices,
      totalPaid,
      totalUnpaid: unpaidAmount,
      unpaidRate: totalRevenue > 0 ? Math.round((unpaidAmount / (totalRevenue + unpaidAmount)) * 100) : 0,
      averageInvoiceAmount: avgAmount,
      topProducts: [],
    };
  } catch { return undefined; }
}

function buildPurchaseSummary(suppliers: any[], stockMovements: any[], products: any[]): PurchaseSummary | undefined {
  try {
    const totalPurchases = stockMovements
      .filter((m: any) => m.type === 'in')
      .reduce((s: number, m: any) => s + (Number(m.cost) || Number(m.unitCost) || 0) * (Number(m.quantity) || 0), 0);
    const totalMovements = stockMovements.length;
    const stockValue = products.reduce((s: number, p: any) => s + (Number(p.quantity) || 0) * (Number(p.costPrice) || Number(p.sellingPrice) || 0), 0);
    const inCount = stockMovements.filter((m: any) => m.type === 'in').length;
    return {
      totalSuppliers: suppliers.length,
      totalPurchases,
      stockValue,
      stockMovementCount: totalMovements,
      avgPurchaseCost: inCount > 0 ? Math.round(totalPurchases / inCount) : 0,
    };
  } catch { return undefined; }
}

const MONTHS = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];

function buildMonthlyTrends(invoices: any[], salaryExpenses: number, socialCharges: number, stockPurchases: number): MonthlyTrend[] {
  try {
    const currentMonth = new Date().getMonth();
    const trends: MonthlyTrend[] = [];
    for (let i = 5; i >= 0; i--) {
      const m = (currentMonth - i + 12) % 12;
      const monthInvoices = invoices.filter((inv: any) => {
        const d = inv.date ? new Date(inv.date) : null;
        return d && d.getMonth() === m;
      });
      const revenue = monthInvoices.reduce((s: number, inv: any) => s + (inv.status === 'Payée' ? (Number(inv.totalTTC) || 0) : 0), 0);
      const expenses = Math.round((salaryExpenses + socialCharges + stockPurchases) / 6);
      trends.push({ month: MONTHS[m], revenue, expenses, netMargin: revenue - expenses });
    }
    return trends;
  } catch { return []; }
}

function buildKPIAlerts(data: {
  totalRevenue: number; netMargin: number; totalSalary: number;
  employeeCount: number; totalProducts: number; lowStockCount: number;
  unpaidInvoicesCount: number; unpaidInvoicesAmount: number;
}): KPIAlert[] {
  const alerts: KPIAlert[] = [];
  if (data.totalRevenue === 0) alerts.push({ metric: 'CA', value: 0, threshold: 1, severity: 'warning', message: 'Aucun chiffre d\'affaires enregistré' });
  if (data.netMargin < 0) alerts.push({ metric: 'Marge nette', value: data.netMargin, threshold: 0, severity: 'critical', message: `Marge négative: ${data.netMargin.toLocaleString()} DZD` });
  if (data.lowStockCount > 0) alerts.push({ metric: 'Stock bas', value: data.lowStockCount, threshold: 0, severity: data.lowStockCount > 3 ? 'critical' : 'warning', message: `${data.lowStockCount} produit(s) sous seuil` });
  if (data.unpaidInvoicesCount > 0) alerts.push({ metric: 'Impayés', value: data.unpaidInvoicesAmount, threshold: 0, severity: data.unpaidInvoicesCount > 3 ? 'critical' : 'warning', message: `${data.unpaidInvoicesCount} facture(s) impayée(s): ${data.unpaidInvoicesAmount.toLocaleString()} DZD` });
  return alerts;
}

function emptyContext(): RichContext {
  return {
    companyName: 'Entreprise Demo', sector: 'Services', address: 'Alger, Algérie',
    employeeCount: 5, totalSalary: 280000, averageSalary: 56000,
    totalProducts: 4, lowStockCount: 2,
    lowStockProducts: [{ name: 'Papier A4', sku: 'PAP-A4-5X', quantity: 8 }, { name: 'Clavier Mécanique', sku: 'CRSR-K95-RGB', quantity: 8 }],
    totalRevenue: 1250000, totalExpenses: 780000, netMargin: 470000,
    unpaidInvoicesCount: 2, unpaidInvoicesAmount: 405699,
    paidInvoicesCount: 1, totalInvoices: 3,
    revenuePerEmployee: 250000, salaryToRevenueRatio: 0.22,
    stockPurchaseCost: 0, estimatedExpenses: true,
    totalClients: 0, totalSuppliers: 0, clientPaymentRate: 0,
    trends: { revenueChange: null, marginChange: null, labels: [] },
  };
}

const cache = new Map<string, { data: RichContext; expiresAt: number }>();
const CACHE_TTL = 10_000;

export function getCachedContext(): RichContext {
  const key = 'enterprise_context';
  const now = Date.now();
  const entry = cache.get(key);
  if (entry && entry.expiresAt > now) return entry.data;
  const data = buildRichContext();
  cache.set(key, { data, expiresAt: now + CACHE_TTL });
  return data;
}

export function invalidateContextCache(): void {
  cache.delete('enterprise_context');
}

if (typeof window !== 'undefined') {
  const originalSetItem = localStorage.setItem.bind(localStorage);
  localStorage.setItem = function (key: string, value: string) {
    originalSetItem(key, value);
    if (key.startsWith('forsa_finance_')) invalidateContextCache();
  };
}

function deterministicROI(base: number, ctx: RichContext, sensitivity: number): number {
  const hash = ctx.totalRevenue + ctx.employeeCount * 1000 + ctx.totalProducts * 100 + ctx.lowStockCount * 10;
  const variation = ((hash % 31) - 15) * sensitivity;
  return Math.max(0, base + variation);
}

function deterministicConfidence(base: number, _ctx: RichContext): number {
  const c = computeConfidence(_ctx);
  return Math.min(1, Math.max(0.3, base * (c.score / 100)));
}

export function generateProposals(ctx: RichContext): InvestmentProposal[] {
  const capital = Math.max(ctx.netMargin * 0.4, 500000);
  const props: InvestmentProposal[] = [];
  if (ctx.employeeCount < 10 && ctx.totalRevenue > 0) {
    props.push({
      id: `prop-recruit-${ctx.employeeCount}`,
      title: 'Recrutement & Développement Commercial',
      description: `Renforcer l'équipe (${ctx.employeeCount} pers.) avec un commercial dédié pour atteindre de nouveaux marchés. CA actuel: ${ctx.totalRevenue.toLocaleString()} DZD`,
      type: 'expansion',
      estimatedROI: deterministicROI(140, ctx, 10),
      riskLevel: 'medium',
      requiredCapital: Math.round(capital * 0.35),
      timeframe: '6-10 mois',
      steps: ['Définir le profil cible', 'Recrutement et intégration', 'Campagne prospection', 'Suivi trimestriel des résultats'],
      confidence: deterministicConfidence(0.75, ctx),
    });
  }
  props.push({
    id: `prop-digital-${ctx.employeeCount}`,
    title: 'Transformation Digitale',
    description: `Automatiser la gestion de ${ctx.companyName}: facturation électronique, signature numérique, tableau de bord temps réel (${ctx.employeeCount} utilisateurs)`,
    type: 'digitalization',
    estimatedROI: deterministicROI(110, ctx, 8),
    riskLevel: 'low',
    requiredCapital: Math.round(capital * 0.25),
    timeframe: '4-8 mois',
    steps: ['Audit des processus', 'Sélection des outils', 'Déploiement progressif', 'Formation et accompagnement'],
    confidence: deterministicConfidence(0.85, ctx),
  });
  props.push({
    id: `prop-supply-${ctx.lowStockCount}`,
    title: ctx.lowStockCount > 0
      ? 'Optimisation de la Chaîne d\'Approvisionnement'
      : 'Diversification des Produits / Services',
    description: ctx.lowStockCount > 0
      ? `Système automatisé pour gérer ${ctx.totalProducts} références (${ctx.lowStockCount} en alerte). Réduction des ruptures de stock et optimisation des commandes fournisseurs`
      : `Étendre l'offre de ${ctx.companyName} pour capter de nouveaux segments de marché et réduire la dépendance à l'activité actuelle`,
    type: ctx.lowStockCount > 0 ? 'optimization' : 'diversification',
    estimatedROI: ctx.lowStockCount > 0 ? deterministicROI(85, ctx, 5) : deterministicROI(130, ctx, 10),
    riskLevel: 'low',
    requiredCapital: Math.round(capital * 0.2),
    timeframe: ctx.lowStockCount > 0 ? '2-4 mois' : '8-14 mois',
    steps: ctx.lowStockCount > 0
      ? ['Analyse des rotations', 'Seuils dynamiques', 'Commandes automatisées', 'Tableau de bord logistique']
      : ['Étude de marché', 'Développement offre', 'Test pilote', 'Lancement commercial'],
    confidence: deterministicConfidence(0.85, ctx),
  });
  if (ctx.unpaidInvoicesCount > 0) {
    props.push({
      id: `prop-recovery-${ctx.unpaidInvoicesCount}`,
      title: 'Recouvrement & Gestion des Créances',
      description: `Système de relance automatisé pour réduire les ${ctx.unpaidInvoicesCount} impayés (${ctx.unpaidInvoicesAmount.toLocaleString()} DZD) et améliorer le BFR`,
      type: 'optimization',
      estimatedROI: deterministicROI(180, ctx, 12),
      riskLevel: 'low',
      requiredCapital: Math.round(capital * 0.1),
      timeframe: '1-3 mois',
      steps: ['Audit des créances', 'Mise en place des relances automatiques', 'Négociation échéanciers', 'Suivi des encaissements'],
      confidence: deterministicConfidence(0.9, ctx),
    });
  }
  if (props.length < 3) {
    props.push({
      id: `prop-marketing-${ctx.totalClients}`,
      title: 'Marketing Digital & E-réputation',
      description: `Développer la présence en ligne de ${ctx.companyName} pour générer de nouveaux leads et fidéliser la clientèle existante`,
      type: 'expansion',
      estimatedROI: deterministicROI(130, ctx, 10),
      riskLevel: 'medium',
      requiredCapital: Math.round(capital * 0.15),
      timeframe: '3-6 mois',
      steps: ['Création site vitrine/SEO', 'Campagnes réseaux sociaux', 'Email marketing', 'Analyse des retombées'],
      confidence: deterministicConfidence(0.7, ctx),
    });
  }
  return props;
}

export function detectAnomalies(ctx: RichContext): AnomalyReport {
  const anomalies: AnomalyReport['anomalies'] = [];
  if (ctx.unpaidInvoicesCount > 0) {
    anomalies.push({
      description: `${ctx.unpaidInvoicesCount} facture(s) impayée(s) — ${ctx.unpaidInvoicesAmount.toLocaleString()} DZD bloqués`,
      severity: ctx.unpaidInvoicesCount > 2 ? 'high' : 'medium',
      potentialCause: 'Absence de procédure de recouvrement structurée',
      recommendation: 'Mettre en place des relances automatiques (J+7, J+15, J+30) et des pénalités de retard contractuelles',
      category: 'financial',
    });
  }
  if (ctx.lowStockCount > 0) {
    anomalies.push({
      description: `${ctx.lowStockCount} produit(s) sous le seuil de sécurité (${LOW_STOCK_THRESHOLD} unités)`,
      severity: ctx.lowStockCount > 3 ? 'high' : 'medium',
      potentialCause: ctx.lowStockCount > 3
        ? 'Absence de pilotage des approvisionnements'
        : 'Consommation ponctuelle non anticipée',
      recommendation: 'Configurer des alertes automatiques et définir des quantités minimales par produit',
      category: 'inventory',
    });
  }
  if (ctx.salaryToRevenueRatio > 0.4 && ctx.totalRevenue > 0) {
    anomalies.push({
      description: `Masse salariale trop élevée (${(ctx.salaryToRevenueRatio * 100).toFixed(0)}% du CA). Seuil recommandé: <35%`,
      severity: 'medium',
      potentialCause: 'Effectif surdimensionné ou CA insuffisant par rapport à la masse salariale',
      recommendation: 'Analyser la productivité par employé et envisager des solutions d\'automatisation pour réduire les coûts fixes',
      category: 'financial',
    });
  }
  if (ctx.netMargin < 0) {
    anomalies.push({
      description: `Marge nette négative: ${ctx.netMargin.toLocaleString()} DZD. L'entreprise est en perte`,
      severity: 'high',
      potentialCause: 'Charges supérieures au chiffre d\'affaires, nécessité de revoir le modèle économique',
      recommendation: 'Réduction immédiate des charges non essentielles, renégociation des contrats fournisseurs, plan de redressement',
      category: 'financial',
    });
  }
  if (ctx.revenuePerEmployee < 200000 && ctx.employeeCount > 2) {
    anomalies.push({
      description: `Faible productivité: ${ctx.revenuePerEmployee.toLocaleString()} DZD/employé (référence marché: >500 000 DZD)`,
      severity: 'medium',
      potentialCause: 'Processus manuels chronophages ou manque de formation',
      recommendation: 'Automatiser les tâches répétitives et former le personnel aux outils digitaux pour améliorer l\'efficacité',
      category: 'operational',
    });
  }
  if (ctx.accounting && ctx.accounting.balance !== 0) {
    anomalies.push({
      description: `Déséquilibre comptable: débit ${ctx.accounting.totalDebit.toLocaleString()} DZD ≠ crédit ${ctx.accounting.totalCredit.toLocaleString()} DZD (solde: ${ctx.accounting.balance.toLocaleString()} DZD)`,
      severity: Math.abs(ctx.accounting.balance) > 100000 ? 'high' : 'medium',
      potentialCause: 'Erreur de saisie dans les écritures comptables ou écriture non équilibrée',
      recommendation: 'Vérifier les dernières écritures comptables et corriger les déséquilibres pour respecter le principe de partie double',
      category: 'accounting',
    });
  }
  if (ctx.treasury && ctx.treasury.totalBalance < 0) {
    anomalies.push({
      description: `Solde bancaire négatif: ${ctx.treasury.totalBalance.toLocaleString()} DZD — risque de découvert`,
      severity: 'high',
      potentialCause: 'Dépenses supérieures aux encaissements ou décalage de trésorerie',
      recommendation: 'Contacter la banque pour un découvert autorisé et accélérer le recouvrement des créances clients',
      category: 'treasury',
    });
  }
  if (ctx.kpiAlerts) {
    ctx.kpiAlerts.filter(a => a.severity === 'critical').forEach(a => {
      if (!anomalies.some(x => x.description.includes(a.metric))) {
        anomalies.push({
          description: a.message,
          severity: 'high',
          potentialCause: 'Dégradation d\'un indicateur clé de performance',
          recommendation: `Analyser la cause racine de l'alerte "${a.metric}" et mettre en place un plan d'action correctif`,
          category: 'kpi',
        });
      }
    });
  }
  if (anomalies.length === 0) {
    anomalies.push({
      description: 'Aucune anomalie détectée — tous les indicateurs sont dans les normes',
      severity: 'low',
      potentialCause: 'Gestion saine et régulière',
      recommendation: 'Continuer à surveiller les indicateurs clés mensuellement',
      category: 'general',
    });
  }
  const highCount = anomalies.filter(a => a.severity === 'high').length;
  const medCount = anomalies.filter(a => a.severity === 'medium').length;
  const riskScore = Math.min(100, highCount * 30 + medCount * 15);
  const health: AnomalyReport['overallHealth'] = highCount > 1 ? 'critical' : highCount > 0 || medCount > 2 ? 'fair' : 'good';
  return {
    summary: anomalies.length > 1
      ? `${anomalies.length} point(s) d'attention détectés (${highCount} critique(s), ${medCount} moyen(s))`
      : anomalies[0]?.description || 'Analyse terminée',
    anomalies,
    riskScore,
    overallHealth: health,
  };
}

export function generateForecast(ctx: RichContext): FinancialForecast {
  const months = ctx.monthlyTrends || [];
  const avgRevenue = months.length > 0 ? Math.round(months.reduce((s, m) => s + m.revenue, 0) / months.length) : ctx.totalRevenue;
  const avgExpenses = months.length > 0 ? Math.round(months.reduce((s, m) => s + m.expenses, 0) / months.length) : ctx.totalExpenses;
  const trend = months.length >= 2 ? (months[months.length - 1].revenue - months[0].revenue) / months.length : 0;
  const nextRevenue = Math.max(0, avgRevenue + trend);
  const nextExpenses = Math.round(avgExpenses * 1.02);
  const now = new Date();
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const monthNames = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
  const riskFactors: string[] = [];
  const recommendations: string[] = [];
  if (ctx.unpaidInvoicesCount > 0) { riskFactors.push(`${ctx.unpaidInvoicesCount} facture(s) impayée(s) impactant le BFR`); recommendations.push('Lancer une campagne de recouvrement des créances'); }
  if (ctx.lowStockCount > 0) { riskFactors.push(`${ctx.lowStockCount} produit(s) en rupture de stock imminente`); recommendations.push('Réapprovisionner les stocks critiques'); }
  if (ctx.salaryToRevenueRatio > 0.35) { riskFactors.push('Masse salariale élevée rapport au CA'); recommendations.push('Optimiser les charges de personnel'); }
  if (riskFactors.length === 0) { riskFactors.push('Aucun risque majeur identifié'); recommendations.push('Maintenir la trajectoire actuelle'); }
  return {
    currentMonth: monthNames[now.getMonth()],
    nextMonth: monthNames[nextMonth.getMonth()],
    predictedRevenue: nextRevenue,
    predictedExpenses: nextExpenses,
    predictedNetMargin: nextRevenue - nextExpenses,
    confidence: months.length >= 3 ? 0.75 : months.length >= 1 ? 0.5 : 0.3,
    riskFactors,
    recommendations,
  };
}

export function generateKPIReport(ctx: RichContext): KPIReport {
  const months = ctx.monthlyTrends || [];
  const revTrend = months.length >= 2 ? months[months.length - 1].revenue - months[0].revenue : 0;
  const marginRate = ctx.totalRevenue > 0 ? (ctx.netMargin / ctx.totalRevenue) * 100 : 0;
  return {
    revenue: {
      value: ctx.totalRevenue,
      trend: months.length >= 2 ? Math.round((revTrend / Math.max(months[0].revenue, 1)) * 100) : 0,
      status: ctx.totalRevenue > 0 ? (ctx.totalRevenue > ctx.totalExpenses ? 'good' : 'warning') : 'critical',
    },
    margin: {
      value: Math.round(marginRate * 100) / 100,
      trend: ctx.trends.marginChange || 0,
      status: marginRate > 15 ? 'good' : marginRate > 0 ? 'warning' : 'critical',
    },
    cashflow: {
      value: ctx.netMargin,
      trend: ctx.trends.revenueChange || 0,
      status: ctx.netMargin > 0 ? 'good' : 'critical',
    },
    payroll: {
      value: Math.round(ctx.salaryToRevenueRatio * 100),
      trend: ctx.employeeCount > 0 ? Math.round((ctx.totalSalary / ctx.employeeCount) / 1000) : 0,
      status: ctx.salaryToRevenueRatio < 0.30 ? 'good' : ctx.salaryToRevenueRatio < 0.45 ? 'warning' : 'critical',
    },
    stock: {
      value: ctx.lowStockCount,
      trend: 0,
      status: ctx.lowStockCount === 0 ? 'good' : ctx.lowStockCount <= 3 ? 'warning' : 'critical',
    },
    client: {
      value: ctx.clientPaymentRate,
      trend: 0,
      status: ctx.clientPaymentRate >= 70 ? 'good' : ctx.clientPaymentRate >= 40 ? 'warning' : 'critical',
    },
  };
}

export function generateRecommendations(ctx: RichContext): StrategicRecommendation[] {
  const recs: StrategicRecommendation[] = [];
  if (ctx.unpaidInvoicesCount > 0) recs.push({ priority: 'high', category: 'Trésorerie', title: 'Réduire les impayés', description: `${ctx.unpaidInvoicesCount} factures impayées totalisant ${ctx.unpaidInvoicesAmount.toLocaleString()} DZD`, expectedImpact: 'Amélioration du BFR de 80%', effort: 'Faible', timeline: '1 mois' });
  if (ctx.lowStockCount > 0) recs.push({ priority: 'high', category: 'Stock', title: 'Réapprovisionnement urgent', description: `${ctx.lowStockCount} produits sous seuil critique`, expectedImpact: 'Éviter les ruptures de stock', effort: 'Moyen', timeline: '1-2 semaines' });
  if (ctx.salaryToRevenueRatio > 0.35) recs.push({ priority: 'medium', category: 'RH', title: 'Optimiser la masse salariale', description: `Ratio masse salariale/CA de ${(ctx.salaryToRevenueRatio * 100).toFixed(0)}%`, expectedImpact: 'Économie de 10-15% sur les charges', effort: 'Moyen', timeline: '3 mois' });
  if (ctx.employeeCount < 5 && ctx.totalRevenue > 0) recs.push({ priority: 'medium', category: 'Commercial', title: 'Renforcer l\'équipe commerciale', description: `Équipe de ${ctx.employeeCount} personnes`, expectedImpact: 'Croissance du CA de 20-30%', effort: 'Élevé', timeline: '6 mois' });
  if (ctx.totalClients === 0) recs.push({ priority: 'medium', category: 'Commercial', title: 'Développer la base clients', description: 'Aucun client enregistré dans le système', expectedImpact: 'CA récurrent stabilisé', effort: 'Moyen', timeline: '3 mois' });
  if (ctx.accounting && ctx.accounting.totalJournalEntries === 0) recs.push({ priority: 'medium', category: 'Comptabilité', title: 'Initialiser la comptabilité', description: 'Aucune écriture comptable enregistrée', expectedImpact: 'Visibilité financière complète', effort: 'Moyen', timeline: '1 mois' });
  if (ctx.treasury && ctx.treasury.totalBankAccounts === 0) recs.push({ priority: 'low', category: 'Trésorerie', title: 'Configurer les comptes bancaires', description: 'Aucun compte bancaire suivi dans le système', expectedImpact: 'Gestion de trésorerie temps réel', effort: 'Faible', timeline: '1 semaine' });
  if (recs.length === 0) recs.push({ priority: 'low', category: 'Général', title: 'Maintenir les bonnes pratiques', description: 'Tous les indicateurs sont au vert', expectedImpact: 'Pérennité de l\'entreprise', effort: 'Faible', timeline: 'Continue' });
  return recs;
}

const TOPIC_RULES: Array<{ topic: string; patterns: RegExp[] }> = [
  { topic: 'greeting', patterns: [/^(bonjour|salut|hello|hi|coucou|bonsoir|hey)\b/i, /^bonjour/i] },
  { topic: 'investment', patterns: [/\b(investissement|investir|proposition|placement|roi|rentabilité|rendement)\b/i] },
  { topic: 'anomaly', patterns: [/\b(anomalie|fraude|suspect|alerte|problème|incident|erreur|dysfonctionnement)\b/i] },
  { topic: 'hr', patterns: [/\b(rh|paie|salaire|employé|recrutement|congé|personnel|cnas|irg|cacobatph|contrat)/i] },
  { topic: 'stock', patterns: [/\b(stock|produit|inventaire|approvisionnement|commande|fournisseur|logistique|réappro|entrepôt)/i] },
  { topic: 'finance', patterns: [/\b(finance|marge|revenu|facture|trésorerie|cash|dépense|coût|bilan|comptabilité|créance|bénéfice)/i, /chiffre d'affaire/i] },
  { topic: 'strategy', patterns: [/\b(stratégie|développement|croissance|objectif|plan|vision|expansion|marché|concurrence)/i] },
  { topic: 'automation', patterns: [/\b(automatisation|automatique|gain|optimisation|amélioration|efficacité|productivité)/i] },
  { topic: 'comptabilite', patterns: [/\b(comptabilité|écriture|journal|bilan|compte|partie double|SCF|plan comptable)/i] },
  { topic: 'fiscalite', patterns: [/\b(fiscalité|impôt|TVA|TAP|IBS|déclaration|DGI|CNAS|CASNOS|barème|régime)/i] },
  { topic: 'tresorerie', patterns: [/\b(trésorerie|cash flow|cashflow|bank|banque|découvert|solde|reconciliation|rapprochement)/i] },
  { topic: 'vente', patterns: [/\b(vente|commercial|client|facture|devis|commande|chiffre d'affaire|CA|marge commerciale)/i] },
  { topic: 'antiFraude', patterns: [/\b(fraude|double|paiement|suspect|blanchiment|conformité|contrôle|vérification)/i] },
];

export function detectTopic(query: string, historyTopics: string[]): string {
  for (const rule of TOPIC_RULES) {
    if (rule.patterns.some(p => p.test(query))) return rule.topic;
  }
  const lastTopic = historyTopics[historyTopics.length - 1];
  if (lastTopic && /\b(oui|encore|détail|plus|explique|suivant|continue|ok|d'accord|après|et ensuite)\b/i.test(query)) {
    return lastTopic;
  }
  return 'generic';
}

const SNAPSHOT_KEY = 'forsa_ai_snapshot';

interface TrendSnapshot {
  timestamp: string;
  totalRevenue: number;
  totalExpenses: number;
  netMargin: number;
  employeeCount: number;
  unpaidInvoicesCount: number;
  unpaidInvoicesAmount: number;
  lowStockCount: number;
}

export function saveTrendSnapshot(ctx: RichContext): void {
  if (typeof window === 'undefined') return;
  try {
    const snapshot: TrendSnapshot = {
      timestamp: new Date().toISOString(),
      totalRevenue: ctx.totalRevenue,
      totalExpenses: ctx.totalExpenses,
      netMargin: ctx.netMargin,
      employeeCount: ctx.employeeCount,
      unpaidInvoicesCount: ctx.unpaidInvoicesCount,
      unpaidInvoicesAmount: ctx.unpaidInvoicesAmount,
      lowStockCount: ctx.lowStockCount,
    };
    localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snapshot));
  } catch { /* stockage plein — ignoré */ }
}

export function getTrends(ctx: RichContext): { revenueChange: number | null; marginChange: number | null; labels: string[] } {
  if (typeof window === 'undefined') return { revenueChange: null, marginChange: null, labels: [] };
  try {
    const raw = localStorage.getItem(SNAPSHOT_KEY);
    if (!raw) { saveTrendSnapshot(ctx); return { revenueChange: null, marginChange: null, labels: [] }; }
    const prev: TrendSnapshot = JSON.parse(raw);
    const revenueChange = prev.totalRevenue > 0 ? Math.round(((ctx.totalRevenue - prev.totalRevenue) / prev.totalRevenue) * 100) : null;
    const prevMargin = prev.totalRevenue > 0 ? (prev.netMargin / prev.totalRevenue) * 100 : 0;
    const currMargin = ctx.totalRevenue > 0 ? (ctx.netMargin / ctx.totalRevenue) * 100 : 0;
    const marginChange = prevMargin > 0 ? Math.round((currMargin - prevMargin) * 10) / 10 : null;
    saveTrendSnapshot(ctx);
    return {
      revenueChange,
      marginChange,
      labels: [
        revenueChange !== null ? `CA: ${revenueChange > 0 ? '+' : ''}${revenueChange}%` : '',
        marginChange !== null ? `Marge: ${marginChange > 0 ? '+' : ''}${marginChange}pts` : '',
      ].filter(Boolean),
    };
  } catch { return { revenueChange: null, marginChange: null, labels: [] }; }
}

export function isJsonRequest(query: string): boolean {
  return /format\s+json|retourne\s+uniquement|return\s+only|json\s+valide|tableau\s+json|format\s+json\s*$/i.test(query);
}

export type ConfidenceLevel = 'élevée' | 'moyenne' | 'faible';

export function computeConfidence(ctx: RichContext): { level: ConfidenceLevel; score: number; label: string } {
  let score = 0;
  if (ctx.totalInvoices > 0) score += 10;
  if (ctx.totalInvoices > 5) score += 10;
  if (ctx.employeeCount > 0) score += 10;
  if (ctx.totalProducts > 0) score += 10;
  if (ctx.totalRevenue > 0) score += 10;
  if (ctx.paidInvoicesCount > 0) score += 5;
  if (ctx.totalClients > 0) score += 5;
  if (ctx.totalSuppliers > 0) score += 5;
  if (ctx.accounting) score += 10;
  if (ctx.treasury) score += 10;
  if (ctx.monthlyTrends && ctx.monthlyTrends.length >= 3) score += 10;
  if (!ctx.estimatedExpenses) score += 5;
  if (ctx.kpiAlerts && ctx.kpiAlerts.length > 0) score += 5;
  if (ctx.lowStockCount > 0) score += 5;
  if (ctx.clientPaymentRate > 50) score += 5;
  const level: ConfidenceLevel = score >= 65 ? 'élevée' : score >= 30 ? 'moyenne' : 'faible';
  return { level, score, label: `Confiance: ${level} (${score}/100)` };
}
