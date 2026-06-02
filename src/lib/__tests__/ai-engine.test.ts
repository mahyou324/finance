// Tests unitaires — IA: local-engine.ts
// Lancer avec: npx tsx src/lib/__tests__/ai-engine.test.ts

import {
  LOW_STOCK_THRESHOLD, detectTopic, isJsonRequest, computeConfidence,
  generateProposals, detectAnomalies, getCachedContext, invalidateContextCache,
  saveTrendSnapshot, getTrends,
} from '../../ai/providers/local-engine';
import type { RichContext } from '../../ai/types';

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

// Mock window + localStorage for Node (local-engine checks typeof window)
if (typeof globalThis.window === 'undefined') {
  (globalThis as any).window = globalThis;
}
if (typeof globalThis.localStorage === 'undefined') {
  const store: Record<string, string> = {};
  (globalThis as any).localStorage = {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => { store[key] = value; },
    removeItem: (key: string) => { delete store[key]; },
    clear: () => { Object.keys(store).forEach(k => delete store[k]); },
    get length() { return Object.keys(store).length; },
    key: (i: number) => Object.keys(store)[i] ?? null,
  };
}

function makeMockContext(overrides?: Partial<RichContext>): RichContext {
  return {
    companyName: 'Test',
    sector: 'Services',
    address: 'Alger',
    employeeCount: 5,
    totalSalary: 280000,
    averageSalary: 56000,
    totalProducts: 4,
    lowStockCount: 0,
    lowStockProducts: [],
    totalRevenue: 1250000,
    totalExpenses: 780000,
    netMargin: 470000,
    unpaidInvoicesCount: 0,
    unpaidInvoicesAmount: 0,
    paidInvoicesCount: 1,
    totalInvoices: 1,
    revenuePerEmployee: 250000,
    salaryToRevenueRatio: 0.22,
    stockPurchaseCost: 0,
    estimatedExpenses: true,
    totalClients: 1,
    totalSuppliers: 1,
    clientPaymentRate: 100,
    trends: { revenueChange: null, marginChange: null, labels: [] },
    ...overrides,
  };
}

// Re-initialize localStorage mock state before each test group
function resetLocalStorage(): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.clear();
    // Re-register the setItem wrapper that local-engine installs
  }
}

function testConstants(): void {
  console.log('\n[AI] Constantes');
  assert(LOW_STOCK_THRESHOLD === 10, 'LOW_STOCK_THRESHOLD = 10');
}

function testDetectTopic(): void {
  console.log('\n[AI] Détection de sujet');

  assert(detectTopic('bonjour', []) === 'greeting', 'bonjour → greeting');
  assert(detectTopic('hello', []) === 'greeting', 'hello → greeting');
  assert(detectTopic('investissement proposition', []) === 'investment', 'investissement → investment');
  assert(detectTopic('quel est le ROI', []) === 'investment', 'ROI → investment');
  assert(detectTopic('anomalie détectée', []) === 'anomaly', 'anomalie → anomaly');
  assert(detectTopic('alerte stock', []) === 'anomaly', 'alerte → anomaly');
  assert(detectTopic('salaire employé', []) === 'hr', 'salaire → hr');
  assert(detectTopic('congé payé', []) === 'hr', 'congé → hr');
  assert(detectTopic('gestion des stocks', []) === 'stock', 'stocks → stock');
  assert(detectTopic('commande fournisseur', []) === 'stock', 'fournisseur → stock');
  assert(detectTopic('chiffre d\'affaire', []) === 'finance', 'chiffre d\'affaire → finance');
  assert(detectTopic('marge nette', []) === 'finance', 'marge → finance');

  // Test follow-up with history
  assert(detectTopic('oui', ['investment']) === 'investment', 'follow-up oui après investment → investment');
  assert(detectTopic('détail', ['hr']) === 'hr', 'follow-up détail après hr → hr');
  assert(detectTopic('encore', ['stock']) === 'stock', 'follow-up encore après stock → stock');

  // Test word boundaries (no false positive)
  assert(detectTopic('marche', []) === 'generic', 'marche ≠ generic (ne contient pas rh)');
  assert(detectTopic('parle moi', []) === 'generic', 'parle ≠ generic');

  // Test empty history
  assert(detectTopic('', []) === 'generic', 'chaîne vide → generic');
}

function testIsJsonRequest(): void {
  console.log('\n[AI] Détection JSON');

  assert(isJsonRequest('format json'), 'format json → true');
  assert(isJsonRequest('Retourne uniquement le JSON'), 'Retourne uniquement le JSON → true');
  assert(isJsonRequest('return only json'), 'return only json → true');
  assert(isJsonRequest('en format json valide'), 'format json valide → true');
  assert(isJsonRequest('un tableau json'), 'tableau json → true');

  assert(!isJsonRequest('donne moi les chiffres'), 'phrase normale → false');
  assert(!isJsonRequest(''), 'chaîne vide → false');
}

function testComputeConfidence(): void {
  console.log('\n[AI] Score de confiance');

  // Full data → élevée
  const fullCtx = makeMockContext({
    totalInvoices: 10,
    employeeCount: 10,
    totalProducts: 20,
    totalRevenue: 5000000,
    paidInvoicesCount: 5,
    totalClients: 3,
    totalSuppliers: 2,
  });
  const full = computeConfidence(fullCtx);
  assert(full.level === 'élevée', `plein de données → confiance élevée (${full.score}/100)`);
  assert(full.score >= 60, `score >= 60 (actuel: ${full.score})`);

  // Minimal data → faible
  const emptyCtx = makeMockContext({
    totalInvoices: 0,
    employeeCount: 0,
    totalProducts: 0,
    totalRevenue: 0,
    paidInvoicesCount: 0,
    totalClients: 0,
    totalSuppliers: 0,
  });
  const empty = computeConfidence(emptyCtx);
  assert(empty.level === 'faible', `peu de données → confiance faible (${empty.score}/100)`);
  assert(empty.score < 35, `score < 35 (actuel: ${empty.score})`);

  // Partial data → moyenne
  const midCtx = makeMockContext({
    totalInvoices: 2,
    employeeCount: 0,
    totalProducts: 0,
    totalRevenue: 100000,
    paidInvoicesCount: 1,
    totalClients: 0,
    totalSuppliers: 0,
  });
  const midScore = computeConfidence(midCtx).score;
  assert(midScore >= 30 && midScore < 70, `données partielles → confiance moyenne (${midScore}/100)`);
}

function testGenerateProposals(): void {
  console.log('\n[AI] Propositions investissement');

  const ctx = makeMockContext({ netMargin: 10000000, totalRevenue: 5000000, employeeCount: 2, lowStockCount: 0, unpaidInvoicesCount: 0 });
  const props = generateProposals(ctx);

  assert(props.length >= 3, 'generates at least 3 proposals');
  assert(props.every(p => p.title && p.description), 'every proposal has title and description');
  assert(props.every(p => p.estimatedROI > 0), 'every proposal has positive ROI');
  assert(props.every(p => p.requiredCapital > 0), 'every proposal has positive capital');
  assert(props.every(p => p.timeframe), 'every proposal has timeframe');
  assert(props.every(p => p.steps.length > 0), 'every proposal has steps');

  // High unpaid invoices → should include recouvrement proposal
  const ctxWithUnpaid = makeMockContext({ unpaidInvoicesCount: 5, unpaidInvoicesAmount: 500000, netMargin: 10000000 });
  const propsWithUnpaid = generateProposals(ctxWithUnpaid);
  const hasRecovery = propsWithUnpaid.some(p => p.title.toLowerCase().includes('recouvrement'));
  assert(hasRecovery, 'unpaid invoices → recouvrement proposal included');

  // Low stock → supply chain proposal
  const ctxLowStock = makeMockContext({ lowStockCount: 3, lowStockProducts: [{ name: 'X', sku: 'X', quantity: 2 }], netMargin: 10000000 });
  const propsLowStock = generateProposals(ctxLowStock);
  const hasSupply = propsLowStock.some(p => p.title.toLowerCase().includes('approvisionnement'));
  assert(hasSupply, 'low stock → supply chain proposal included');

  // Small company < 10 employees → recrutement proposal
  const ctxSmall = makeMockContext({ employeeCount: 3, totalRevenue: 10000000, netMargin: 2000000 });
  const propsSmall = generateProposals(ctxSmall);
  const hasRecruitment = propsSmall.some(p => p.title.toLowerCase().includes('recrutement'));
  assert(hasRecruitment, 'small team → recrutement proposal included');
}

function testDetectAnomalies(): void {
  console.log('\n[AI] Détection anomalies');

  // Healthy company → "aucune anomalie"
  const healthy = makeMockContext({
    unpaidInvoicesCount: 0, lowStockCount: 0, salaryToRevenueRatio: 0.2,
    netMargin: 500000, revenuePerEmployee: 600000, employeeCount: 5,
    totalProducts: 10, totalInvoices: 10,
  });
  const r1 = detectAnomalies(healthy);
  assert(r1.overallHealth === 'good', 'healthy company → good health');
  assert(r1.riskScore <= 30, `healthy → risk score ≤ 30 (got ${r1.riskScore})`);
  assert(r1.anomalies.some(a => a.description.includes('Aucune')), 'healthy → "aucune anomalie" message');

  // Unpaid invoices
  const unpaid = makeMockContext({ unpaidInvoicesCount: 3, unpaidInvoicesAmount: 300000 });
  const r2 = detectAnomalies(unpaid);
  assert(r2.anomalies.some(a => a.category === 'financial'), 'unpaid → financial anomaly');
  assert(r2.riskScore > 0, 'unpaid → risk score > 0');

  // Low stock
  const lowStock = makeMockContext({ lowStockCount: 4, lowStockProducts: [{ name: 'A', sku: 'A', quantity: 2 }, { name: 'B', sku: 'B', quantity: 1 }] });
  const r3 = detectAnomalies(lowStock);
  assert(r3.anomalies.some(a => a.category === 'inventory'), 'low stock → inventory anomaly');

  // High salary ratio
  const highSalary = makeMockContext({ salaryToRevenueRatio: 0.5, totalRevenue: 1000000 });
  const r4 = detectAnomalies(highSalary);
  assert(r4.anomalies.some(a => a.description.includes('Masse salariale')), 'high salary ratio → salary anomaly');

  // Negative margin
  const negative = makeMockContext({ netMargin: -100000, totalRevenue: 500000 });
  const r5 = detectAnomalies(negative);
  assert(r5.anomalies.some(a => a.description.includes('Marge nette négative')), 'negative margin → loss anomaly');
  assert(r5.overallHealth === 'fair' || r5.overallHealth === 'critical', 'negative margin → fair or critical health');

  // No products
  const noProducts = makeMockContext({ totalProducts: 0 });
  const r6 = detectAnomalies(noProducts);
  assert(r6.anomalies.some(a => a.category === 'general'), 'no products → general anomaly');

  // Low productivity
  const lowProd = makeMockContext({ revenuePerEmployee: 100000, employeeCount: 5, totalRevenue: 1000000 });
  const r7 = detectAnomalies(lowProd);
  assert(r7.anomalies.some(a => a.description.includes('productivité')), 'low prod → productivity anomaly');
}

function testCacheAndTrends(): void {
  console.log('\n[AI] Cache & tendances');

  // First call should build fresh context
  invalidateContextCache();
  const ctx1 = getCachedContext();
  assert(ctx1.companyName.length > 0, 'cached context has company name');

  // Second call should return cached (same object)
  const ctx2 = getCachedContext();
  assert(ctx2.companyName === ctx1.companyName, 'cached context consistent');

  // Trends — save then get
  resetLocalStorage();
  const testCtx = makeMockContext({ totalRevenue: 1000000, totalExpenses: 600000, netMargin: 400000 });
  saveTrendSnapshot(testCtx);

  // Simulate growth: revenue up, margin up
  const grownCtx = makeMockContext({ totalRevenue: 1500000, totalExpenses: 800000, netMargin: 700000 });
  const trends = getTrends(grownCtx);
  assert(trends.revenueChange !== null, 'trends have revenue change');
  if (trends.revenueChange !== null) assert(trends.revenueChange > 0, `revenue increased (${trends.revenueChange}%)`);
  assert(trends.labels.length > 0, 'trends have labels');
}

function testAnomalyWithMultipleIssues(): void {
  console.log('\n[AI] Anomalies combinées');

  // Multiple issues → high risk score + critical health
  const badCtx = makeMockContext({
    unpaidInvoicesCount: 5,
    unpaidInvoicesAmount: 500000,
    lowStockCount: 4,
    lowStockProducts: [{ name: 'A', sku: 'A', quantity: 2 }, { name: 'B', sku: 'B', quantity: 1 }, { name: 'C', sku: 'C', quantity: 0 }, { name: 'D', sku: 'D', quantity: 3 }],
    salaryToRevenueRatio: 0.5,
    netMargin: -100000,
    totalRevenue: 1000000,
    revenuePerEmployee: 50000,
    employeeCount: 10,
  });
  const r = detectAnomalies(badCtx);
  assert(r.anomalies.length >= 4, `multiple issues → 4+ anomalies (got ${r.anomalies.length})`);
  assert(r.riskScore >= 50, `high risk company → score ≥ 50 (got ${r.riskScore})`);
  assert(r.overallHealth === 'critical', 'multiple critical issues → critical health');
}

function testProposalConfidenceBounds(): void {
  console.log('\n[AI] Confiance des propositions');

  const ctx = makeMockContext({ netMargin: 10000000, totalRevenue: 5000000, employeeCount: 5, lowStockCount: 0, unpaidInvoicesCount: 0 });
  const props = generateProposals(ctx);
  props.forEach(p => {
    assert(p.confidence > 0 && p.confidence <= 1, `confidence in [0,1] for ${p.title} (${p.confidence})`);
  });
}

testConstants();
testDetectTopic();
testIsJsonRequest();
testComputeConfidence();
testGenerateProposals();
testDetectAnomalies();
testCacheAndTrends();
testAnomalyWithMultipleIssues();
testProposalConfidenceBounds();

console.log(`\n📊 Bilan: ${passed} réussis, ${failed} échoués`);
if (failed > 0) process.exit(1);
