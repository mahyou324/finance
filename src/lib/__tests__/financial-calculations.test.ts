// Tests unitaires — Calculs financiers (TVA, ratios)
// Lancer avec: npx ts-node src/lib/__tests__/financial-calculations.test.ts

import { TVACalculator, FinancialAnalyzer, CurrencyFormatter } from '../financial-calculations';

let passed = 0;
let failed = 0;

function assert(condition: boolean, label: string): void {
  if (condition) { console.log(`  ✅ ${label}`); passed++; }
  else { console.error(`  ❌ ${label}`); failed++; }
}

function assertApprox(actual: number, expected: number, tol: number, label: string): void {
  const diff = Math.abs(actual - expected);
  if (diff <= tol) { console.log(`  ✅ ${label} (${actual})`); passed++; }
  else { console.error(`  ❌ ${label} — got ${actual}, expected ${expected} ±${tol}`); failed++; }
}

function testTVACalculations(): void {
  console.log('\n[Compta] Calculs TVA');

  const ht = 100000;
  const tva = TVACalculator.calculateTVA(ht, 0.19);
  assert(tva === 19000, 'TVA 19% sur 100k = 19 000 DZD');

  const tva9 = TVACalculator.calculateTVA(ht, 0.09);
  assert(tva9 === 9000, 'TVA 9% sur 100k = 9 000 DZD');

  const ttc = TVACalculator.calculateAmountTTC(ht, 0.19);
  assert(ttc === 119000, 'TTC sur 100k à 19% = 119 000 DZD');

  const htBack = TVACalculator.calculateAmountHT(119000, 0.19);
  assertApprox(htBack, 100000, 0.01, 'Récupération HT depuis TTC (100 000)');

  const tvaFromTTC = TVACalculator.getTVAFromTTC(119000, 0.19);
  assertApprox(tvaFromTTC, 19000, 0.01, 'TVA extraite du TTC (19 000)');

  const htZero = TVACalculator.calculateAmountTTC(0, 0.19);
  assert(htZero === 0, 'TVA sur 0 = 0');
}

function testFinancialRatios(): void {
  console.log('\n[Compta] Ratios financiers');

  const margin = FinancialAnalyzer.calculateProfitMargin(100000, 60000);
  assert(margin === 40, 'Marge bénéficiaire 40%');

  const roi = FinancialAnalyzer.calculateROI(150000, 100000);
  assert(roi === 50, 'ROI = 50%');

  const currentRatio = FinancialAnalyzer.calculateCurrentRatio(500000, 250000);
  assert(currentRatio === 2, 'Ratio de liquidité = 2');

  const debtEquity = FinancialAnalyzer.calculateDebtToEquityRatio(300000, 600000);
  assert(debtEquity === 0.5, "Ratio d'endettement = 0.5");

  const workingCap = FinancialAnalyzer.calculateWorkingCapital(500000, 300000);
  assert(workingCap === 200000, 'Fonds de roulement = 200 000 DZD');

  const bep = FinancialAnalyzer.calculateBreakEvenPoint(100000, 500, 300);
  assert(bep === 500, 'Seuil de rentabilité = 500 unités');

  const bepZero = FinancialAnalyzer.calculateBreakEvenPoint(100000, 300, 300);
  assert(bepZero === 0, 'Seuil impossible si marge nulle = 0');

  const zeroRevenue = FinancialAnalyzer.calculateProfitMargin(0, 0);
  assert(zeroRevenue === 0, 'Marge sur revenu zéro = 0');
}

function testCurrencyFormatter(): void {
  console.log('\n[Compta] Formatage monétaire');

  const formatted = CurrencyFormatter.formatDZD(123456.78);
  assert(formatted.includes('DZD'), 'Contient DZD');
  assert(formatted.includes('123'), 'Contient le nombre formaté');

  const raw = CurrencyFormatter.formatDZD(123456.78, false);
  assert(!raw.includes('DZD'), 'Sans devise = pas de DZD');

  const parsed = CurrencyFormatter.parseAmount('150 000,50');
  assertApprox(parsed, 150000.50, 0.01, 'Parsing 150 000,50 → 150000.50');

  const parsedSimple = CurrencyFormatter.parseAmount('123.45');
  assert(parsedSimple === 123.45, 'Parsing 123.45 → 123.45');
}

function testCashFlowForecast(): void {
  console.log('\n[Trésorerie] Génération de prévisions');

  const { generateCashFlowForecast } = require('../cash-flow-forecast');
  const result = generateCashFlowForecast(3);

  assert(result.forecast.length === 3, '3 mois de prévision');
  assert(result.history.length > 0, 'Données historiques > 0');
  assert(typeof result.totalProjectedIncome === 'number', 'Revenu projeté est un nombre');
  assert(typeof result.totalProjectedExpenses === 'number', 'Dépenses projetées sont un nombre');
  assert(['low', 'medium', 'high'].includes(result.riskLevel), 'Niveau de risque valide');
  assert(result.recommendation.length > 0, 'Recommandation non vide');
}

console.log('========================================');
console.log('  TESTS — Calculs Financiers & Trésorerie');
console.log('  Forsa Finance');
console.log('========================================');

testTVACalculations();
testFinancialRatios();
testCurrencyFormatter();
testCashFlowForecast();

console.log('\n========================================');
console.log(`  RÉSULTATS : ${passed} réussis, ${failed} échoués`);
console.log('========================================');

process.exit(failed > 0 ? 1 : 0);
