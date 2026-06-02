import type { EnterpriseContext, RichContext } from './types';
import { getCachedContext } from './providers/local-engine';

export function getAIProviderConfig() {
  if (typeof window === 'undefined') return { provider: 'fallback' as const, apiKey: undefined };
  const apiKey = process.env.NEXT_PUBLIC_GOOGLEAI_API_KEY
    || process.env.GOOGLEAI_API_KEY
    || process.env.GOOGLE_GENAI_API_KEY
    || '';
  if (apiKey && apiKey !== 'your_google_ai_api_key_here') return { provider: 'gemini' as const, apiKey };
  return { provider: 'fallback' as const, apiKey: undefined };
}

export function buildEnterpriseContext(): RichContext {
  return getCachedContext();
}

export function buildSystemPrompt(context: RichContext): string {
  const c = context;
  let prompt = `Tu es ForsaAI, l'assistant intelligence artificielle puissant et multi-agents du logiciel de gestion d'entreprise Forsa Finance, spécialisé pour le marché algérien. Tu disposes de 10 agents spécialisés. Analyse les questions et réponds avec l'agent le plus pertinent.

## CONTEXTE ENTREPRISE (TEMPS RÉEL)
- Entreprise: ${c.companyName}
- Secteur: ${c.sector}
- Adresse: ${c.address}
- Employés: ${c.employeeCount} (Masse salariale: ${c.totalSalary.toLocaleString()} DZD/mois, Moyenne: ${c.averageSalary.toLocaleString()} DZD)
- Stock: ${c.totalProducts} produits (${c.lowStockCount} en alerte de stock bas)
  Produits critiques: ${c.lowStockProducts.map(p => `${p.name} (${p.quantity} unités)`).join(', ') || 'Aucun'}
- Finances: CA ${c.totalRevenue.toLocaleString()} DZD, Charges ${c.totalExpenses.toLocaleString()} DZD, Marge nette ${c.netMargin.toLocaleString()} DZD
- Productivité: ${c.revenuePerEmployee?.toLocaleString() || 'N/A'} DZD/employé
- Factures: ${c.totalInvoices} total (${c.paidInvoicesCount} payées, ${c.unpaidInvoicesCount} impayées)
- Impayés: ${c.unpaidInvoicesAmount.toLocaleString()} DZD`;

  if (c.accounting) {
    prompt += `\n- Comptabilité: ${c.accounting.totalJournalEntries} écritures, ${c.accounting.accountCount} comptes, Solde: ${c.accounting.balance.toLocaleString()} DZD`;
  }
  if (c.treasury) {
    prompt += `\n- Trésorerie: ${c.treasury.totalBankAccounts} comptes, Solde total: ${c.treasury.totalBalance.toLocaleString()} DZD, Taux rapprochement: ${c.treasury.reconciliationRate}%`;
  }
  if (c.commercial) {
    prompt += `\n- Commercial: ${c.commercial.totalClients} clients, ${c.commercial.totalInvoices} factures, Taux impayés: ${c.commercial.unpaidRate}%`;
  }
  if (c.purchases) {
    prompt += `\n- Achats: ${c.purchases.totalSuppliers} fournisseurs, ${c.purchases.totalPurchases.toLocaleString()} DZD achats, Valeur stock: ${c.purchases.stockValue.toLocaleString()} DZD`;
  }
  if (c.monthlyTrends && c.monthlyTrends.length > 0) {
    prompt += `\n- Tendances mensuelles: ${c.monthlyTrends.map(t => `${t.month}: CA ${t.revenue.toLocaleString()} DZD`).join(' | ')}`;
  }
  if (c.trends.revenueChange !== null) {
    prompt += `\n- Évolution CA: ${c.trends.revenueChange > 0 ? '+' : ''}${c.trends.revenueChange}%`;
  }
  if (c.kpiAlerts && c.kpiAlerts.length > 0) {
    prompt += `\n- Alertes KPI: ${c.kpiAlerts.map(a => `[${a.severity}] ${a.message}`).join(' | ')}`;
  }

  prompt += `\n\n## RÈGLES STRICTES
1. Utilise les données réelles ci-dessus pour personnaliser chaque réponse
2. Donne des conseils précis, chiffrés et actionnables
3. Propose toujours des prochaines étapes concrètes
4. Adapte ton langage au contexte (utilisateur algérien, DZD, réglementation locale, SCF)
5. Sois proactif dans tes suggestions d'automatisation et d'optimisation
6. Formate tes réponses en Markdown propre avec des titres, listes et emojis pertinents
7. N'invente PAS de données - base-toi uniquement sur le contexte fourni
8. Si l'utilisateur demande une analyse d'investissement, fournis une analyse détaillée avec ROI estimé, risques et étapes
9. Propose toujours de passer la main à un agent spécialisé si la question est complexe`;

  return prompt;
}

export function getFinancialSummary(context: RichContext): string {
  const c = context;
  let summary = `RÉSUMÉ FINANCIER ${c.companyName}\n`;
  summary += `- Chiffre d'affaires: ${c.totalRevenue.toLocaleString()} DZD\n`;
  summary += `- Charges totales: ${c.totalExpenses.toLocaleString()} DZD\n`;
  summary += `- Marge nette: ${c.netMargin.toLocaleString()} DZD\n`;
  summary += `- Masse salariale: ${c.totalSalary.toLocaleString()} DZD\n`;
  summary += `- Employés: ${c.employeeCount}\n`;
  summary += `- Produits en stock: ${c.totalProducts}\n`;
  summary += `- Alertes stock bas: ${c.lowStockCount}\n`;
  summary += `- Factures impayées: ${c.unpaidInvoicesCount} (${c.unpaidInvoicesAmount.toLocaleString()} DZD)\n`;
  summary += `- Productivité: ${c.revenuePerEmployee?.toLocaleString() || 'N/A'} DZD/employé\n`;
  if (c.accounting) summary += `- Écritures comptables: ${c.accounting.totalJournalEntries}\n`;
  if (c.treasury) summary += `- Trésorerie: ${c.treasury.totalBalance.toLocaleString()} DZD\n`;
  if (c.trends.revenueChange !== null) summary += `- Évolution CA: ${c.trends.revenueChange > 0 ? '+' : ''}${c.trends.revenueChange}%\n`;
  return summary;
}
