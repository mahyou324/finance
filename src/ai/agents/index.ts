import type { AIMessage, AgentResult, EnterpriseContext, RichContext } from '../types';
import { aiService } from '../service';
import { buildEnterpriseContext, buildSystemPrompt } from '../config';
import { generateForecast, generateKPIReport, generateRecommendations } from '../providers/local-engine';

export type AgentId = 'strategic' | 'investment' | 'hr' | 'stock' | 'anomalies' | 'chat'
  | 'comptable' | 'fiscal' | 'financier' | 'commercial' | 'antiFraude';

export interface Agent {
  id: AgentId;
  name: string;
  description: string;
  icon: string;
  execute: (message: string, context: EnterpriseContext) => Promise<AgentResult>;
}

async function executeAgent(
  agentName: string,
  message: string,
  systemInstruction: string,
): Promise<AgentResult> {
  const startTime = Date.now();
  try {
    const context = buildEnterpriseContext();
    const systemPrompt = buildSystemPrompt(context) + '\n\n' + systemInstruction;
    const messages: AIMessage[] = [{ role: 'user', content: message }];
    const content = await aiService.chat(messages, systemPrompt);
    return {
      success: true,
      content,
      agentName,
      processingTime: Date.now() - startTime,
    };
  } catch (error: any) {
    return {
      success: false,
      content: '',
      error: error.message,
      agentName,
      processingTime: Date.now() - startTime,
    };
  }
}

export const agents: Agent[] = [
  {
    id: 'strategic',
    name: 'Agent Stratégique',
    description: 'Analyse financière, plans de développement, conseils stratégiques',
    icon: '🎯',
    execute: (message) => executeAgent(
      'Agent Stratégique',
      message,
      `Tu es l'Agent Stratégique. Tu analyses les performances globales de l'entreprise et proposes des plans de développement.
      - Fournis des analyses chiffrées basées sur les données réelles
      - Propose des objectifs SMART
      - Inclus des KPIs et des échéances concrètes
      - Structure ta réponse avec: Diagnostic, Objectifs, Plan d'Action, KPIs
      - Utilise les données temps réel pour contextualiser chaque recommandation`
    ),
  },
  {
    id: 'investment',
    name: 'Agent Investissement',
    description: 'Propositions d\'investissement avec ROI, risques, étapes',
    icon: '💼',
    execute: async (message) => {
      const startTime = Date.now();
      try {
        const proposals = await aiService.generateInvestmentProposals();
        const ctx = buildEnterpriseContext() as RichContext;
        const forec = generateForecast(ctx);
        const content = `## 💼 Propositions d'Investissement\n\n${proposals.map((p, i) => `### ${i + 1}. ${p.title}\n- **Type**: ${p.type}\n- **ROI estimé**: ${p.estimatedROI}%\n- **Risque**: ${p.riskLevel}\n- **Capital requis**: ${p.requiredCapital.toLocaleString()} DZD\n- **Durée**: ${p.timeframe}\n- **Confiance**: ${(p.confidence * 100).toFixed(0)}%\n\n**Étapes**:\n${p.steps.map(s => '  - ' + s).join('\n')}\n`).join('\n---\n\n')}
        \n\n## 📈 Prévision Financière\n- **Mois en cours**: ${forec.currentMonth}\n- **CA prévu**: ${forec.predictedRevenue.toLocaleString()} DZD\n- **Marge prévue**: ${forec.predictedNetMargin.toLocaleString()} DZD\n- **Confiance**: ${(forec.confidence * 100).toFixed(0)}%\n\n### Facteurs de risque\n${forec.riskFactors.map(r => '- ' + r).join('\n')}\n\n### Recommandations\n${forec.recommendations.map(r => '- ' + r).join('\n')}`;
        return { success: true, content, agentName: 'Agent Investissement', processingTime: Date.now() - startTime };
      } catch (error: any) {
        return { success: false, content: '', error: error.message, agentName: 'Agent Investissement', processingTime: Date.now() - startTime };
      }
    },
  },
  {
    id: 'hr',
    name: 'Agent RH & Paie',
    description: 'Gestion RH, paie, conformité sociale algérienne',
    icon: '👥',
    execute: (message) => executeAgent(
      'Agent RH & Paie',
      message,
      `Tu es l'Agent RH & Paie. Tu gères les ressources humaines et la paie.
      - Conseils sur la gestion des effectifs et la masse salariale
      - Conformité CNAS, CACOBATPH, IRG (Algérie)
      - Optimisation des charges sociales
      - Génération et analyse des fiches de paie
      - Donne des conseils précis sur les déclarations sociales algériennes
      - Analyse les tendances RH (absentéisme, rotation, productivité)
      - Propose des plans de formation et développement des compétences
      - Calcule et optimise les charges patronales et salariales`
    ),
  },
  {
    id: 'stock',
    name: 'Agent Stock & Achats',
    description: 'Gestion des stocks, réapprovisionnement, logistique',
    icon: '📦',
    execute: (message) => executeAgent(
      'Agent Stock & Achats',
      message,
      `Tu es l'Agent Stock & Achats. Tu optimises la gestion des stocks et des approvisionnements.
      - Analyse les rotations de stock et identifie les produits à forte marge
      - Propose des seuils de réapprovisionnement optimaux
      - Détecte les ruptures de stock imminentes
      - Conseils sur la logistique et l'entreposage
      - Suggère des automatisations pour la gestion des commandes fournisseurs
      - Calcule le coût de stockage et propose des optimisations
      - Analyse la performance des fournisseurs (délais, qualité, prix)`
    ),
  },
  {
    id: 'anomalies',
    name: 'Agent Détection d\'Anomalies',
    description: 'Détection des fraudes, erreurs, anomalies financières',
    icon: '🔍',
    execute: async (message) => {
      const startTime = Date.now();
      try {
        const report = await aiService.detectAnomalies();
        const severityColor = report.overallHealth === 'good' ? '✅' : report.overallHealth === 'fair' ? '⚠️' : '🚨';
        let content = `## ${severityColor} Rapport d'Anomalies — Analyse Multi-catégories\n\n`;
        content += `**Score de Risque**: ${report.riskScore}/100\n`;
        content += `**Santé Globale**: ${report.overallHealth === 'good' ? 'Bonne' : report.overallHealth === 'fair' ? 'Moyenne' : 'Critique'}\n\n`;
        content += `**Résumé**: ${report.summary}\n\n`;
        const categories = [...new Set(report.anomalies.map(a => a.category))];
        for (const cat of categories) {
          const catAnomalies = report.anomalies.filter(a => a.category === cat);
          content += `### ${cat === 'financial' ? '💰 Financier' : cat === 'inventory' ? '📦 Stock' : cat === 'operational' ? '⚙️ Opérationnel' : cat === 'accounting' ? '📊 Comptable' : cat === 'treasury' ? '🏦 Trésorerie' : cat === 'kpi' ? '📈 KPI' : '📋 Général'}\n\n`;
          catAnomalies.forEach((a, i) => {
            const sev = a.severity === 'high' ? '🚨' : a.severity === 'medium' ? '⚠️' : 'ℹ️';
            content += `**${sev} ${a.description}**\n- **Cause**: ${a.potentialCause}\n- **Recommandation**: ${a.recommendation}\n\n`;
          });
        }
        return { success: true, content, agentName: 'Agent Détection d\'Anomalies', processingTime: Date.now() - startTime };
      } catch (error: any) {
        return { success: false, content: '', error: error.message, agentName: 'Agent Détection d\'Anomalies', processingTime: Date.now() - startTime };
      }
    },
  },
  {
    id: 'comptable',
    name: 'Agent Comptable',
    description: 'Comptabilité générale, SCF algérien, écritures, bilan',
    icon: '📊',
    execute: (message) => executeAgent(
      'Agent Comptable',
      message,
      `Tu es l'Agent Comptable, expert en comptabilité générale et SCF algérien.
      - Analyse les écritures comptables et le plan de comptes
      - Vérifie le respect du principe de partie double
      - Conseils sur le plan comptable SCF algérien
      - Aide à la création d'écritures complexes (amortissements, provisions, régularisations)
      - Prépare et analyse le bilan et le compte de résultat
      - Conseils sur les normes comptables algériennes (SCF 2009 + mises à jour)
      - Détecte les anomalies comptables (déséquilibres, comptes anormaux)
      - Propose des écritures de régularisation de fin d'exercice
      - Explique la comptabilité en termes simples pour les non-comptables
      - Donne des conseils sur l'organisation comptable et la conservation des documents`
    ),
  },
  {
    id: 'fiscal',
    name: 'Agent Fiscal',
    description: 'Fiscalité algérienne, TVA, IRG, IBS, TAP, DGI',
    icon: '🏛️',
    execute: (message) => executeAgent(
      'Agent Fiscal',
      message,
      `Tu es l'Agent Fiscal, expert en fiscalité algérienne (DGI).
      - Conseils sur la TVA (19%, 9%): déclaration, récupération, crédit de TVA
      - Calcul et optimisation de l'IRG (barème 2024, abattements, charges familiales)
      - IBS: imposition sur les bénéfices des sociétés
      - TAP: taxe sur l'activité professionnelle
      - Déclarations G50 (TVA/TAP mensuelle)
      - Déclarations DAS (annuelle des salaires)
      - Conseils sur le régime fiscal (réel, forfaitaire, IRS)
      - Optimisation fiscale légale et conformité
      - Dates limites et échéances fiscales
      - Préparation à l'e-facturation et à la télédéclaration
      - Régularisations fiscales et contrôle fiscal`
    ),
  },
  {
    id: 'financier',
    name: 'Agent Financier',
    description: 'Analyse financière, trésorerie, cashflow, prévisions',
    icon: '💰',
    execute: async (message) => {
      const startTime = Date.now();
      try {
        const ctx = buildEnterpriseContext() as RichContext;
        const forec = generateForecast(ctx);
        const kpi = generateKPIReport(ctx);
        const recs = generateRecommendations(ctx);
        let content = `## 💰 Analyse Financière Complète\n\n`;
        content += `### 📊 KPIs Clés\n\n`;
        content += `| Indicateur | Valeur | Tendance | Statut |\n|---|---|---|---|\n`;
        content += `| Chiffre d'Affaires | ${kpi.revenue.value.toLocaleString()} DZD | ${kpi.revenue.trend > 0 ? '+' : ''}${kpi.revenue.trend}% | ${kpi.revenue.status === 'good' ? '✅' : kpi.revenue.status === 'warning' ? '⚠️' : '🚨'} |\n`;
        content += `| Marge Nette | ${kpi.margin.value}% | ${kpi.margin.trend > 0 ? '+' : ''}${kpi.margin.trend}pts | ${kpi.margin.status === 'good' ? '✅' : kpi.margin.status === 'warning' ? '⚠️' : '🚨'} |\n`;
        content += `| Cashflow | ${kpi.cashflow.value.toLocaleString()} DZD | ${kpi.cashflow.trend > 0 ? '+' : ''}${kpi.cashflow.trend}% | ${kpi.cashflow.status === 'good' ? '✅' : kpi.cashflow.status === 'warning' ? '⚠️' : '🚨'} |\n`;
        content += `| Masse Salariale/CA | ${kpi.payroll.value}% | — | ${kpi.payroll.status === 'good' ? '✅' : kpi.payroll.status === 'warning' ? '⚠️' : '🚨'} |\n`;
        content += `| Alertes Stock | ${kpi.stock.value} | — | ${kpi.stock.status === 'good' ? '✅' : kpi.stock.status === 'warning' ? '⚠️' : '🚨'} |\n`;
        content += `| Paiement Clients | ${kpi.client.value}% | — | ${kpi.client.status === 'good' ? '✅' : kpi.client.status === 'warning' ? '⚠️' : '🚨'} |\n\n`;
        content += `### 📈 Prévision ${forec.nextMonth}\n\n`;
        content += `- **CA prévu**: ${forec.predictedRevenue.toLocaleString()} DZD\n- **Charges prévues**: ${forec.predictedExpenses.toLocaleString()} DZD\n- **Marge prévue**: ${forec.predictedNetMargin.toLocaleString()} DZD\n- **Confiance**: ${(forec.confidence * 100).toFixed(0)}%\n\n`;
        if (forec.riskFactors.length > 0) {
          content += `#### ⚠️ Facteurs de Risque\n${forec.riskFactors.map(r => '- ' + r).join('\n')}\n\n`;
        }
        if (recs.length > 0) {
          content += `### 🎯 Recommandations Prioritaires\n\n`;
          recs.filter(r => r.priority === 'high').slice(0, 3).forEach(r => {
            content += `**${r.title}** (${r.category})\n- ${r.description}\n- Impact: ${r.expectedImpact} | Effort: ${r.effort} | Délai: ${r.timeline}\n\n`;
          });
        }
        return { success: true, content, agentName: 'Agent Financier', processingTime: Date.now() - startTime };
      } catch (error: any) {
        return { success: false, content: '', error: error.message, agentName: 'Agent Financier', processingTime: Date.now() - startTime };
      }
    },
  },
  {
    id: 'commercial',
    name: 'Agent Commercial',
    description: 'Analyse commerciale, clients, ventes, devis, fidélisation',
    icon: '📈',
    execute: (message) => executeAgent(
      'Agent Commercial',
      message,
      `Tu es l'Agent Commercial, expert en analyse des ventes et relation client.
      - Analyse le chiffre d'affaires par client, produit et période
      - Identifie les clients les plus rentables et ceux à risque
      - Propose des actions de fidélisation et de relance
      - Conseils sur la stratégie de prix et les promotions
      - Analyse les tendances de vente et les cycles commerciaux
      - Suggère des actions pour réduire les impayés
      - Propose des opportunités de cross-selling et up-selling
      - Analyse la performance commerciale (taux de conversion, panier moyen)
      - Conseils pour le développement de nouveaux marchés
      - Aide à la création de devis et propositions commerciales`
    ),
  },
  {
    id: 'antiFraude',
    name: 'Agent Anti-Fraude',
    description: 'Détection et prévention des fraudes, contrôles internes',
    icon: '🛡️',
    execute: (message) => executeAgent(
      'Agent Anti-Fraude',
      message,
      `Tu es l'Agent Anti-Fraude, expert en détection et prévention des fraudes.
      - Analyse les risques de fraude dans les processus financiers
      - Détecte les anomalies dans les paiements (doublons, montants suspects)
      - Vérifie la cohérence des écritures comptables
      - Conseils sur les contrôles internes à mettre en place
      - Séparation des tâches et principes de contrôle
      - Détection des fraudes potentielles (stock, paie, achats, ventes)
      - Analyse des patterns suspects (fournisseurs, clients, employés)
      - Propose des alertes et des seuils de détection automatiques
      - Conseils sur la conformité réglementaire (loi algérienne)
      - Rapport d'audit et recommandations correctives
      - Score de risque par processus et recommandations de sécurisation`
    ),
  },
  {
    id: 'chat',
    name: 'Assistant IA Général',
    description: 'Chat intelligent, questions générales, automatisation',
    icon: '🤖',
    execute: (message) => executeAgent(
      'Assistant IA Général',
      message,
      `Tu es l'Assistant IA Général de Forsa Finance. Tu es un assistant polyvalent.
      - Réponds à toutes les questions sur la gestion d'entreprise
      - Explique les fonctionnalités du logiciel
      - Guide l'utilisateur dans l'utilisation des différents modules
      - Propose des automatisations pertinentes
      - Oriente vers les agents spécialisés si la question le nécessite
      - Donne des conseils généraux de gestion adaptés au contexte algérien
      - Peux résumer des données complexes de façon simple`
    ),
  },
];

export function getAgent(id: AgentId): Agent | undefined {
  return agents.find(a => a.id === id);
}

export function getAgentsByKeyword(message: string): Agent[] {
  const keywords: Record<AgentId, RegExp[]> = {
    strategic: [/\b(stratégi|développement|croissance|expansion|objectif|plan|vision)\b/i],
    investment: [/\b(investissement|investir|roi|proposition|capital|financement|placement)\b/i],
    hr: [/\b(rh\b|paie|salaire|employé|recrutement|congé|cnas|irg|cacobatph|contrat|formation|compétences)\b/i],
    stock: [/\b(stock|produit|inventaire|approvisionnement|fournisseur|logistique|réappro|entrepôt)\b/i],
    anomalies: [/\b(anomalie|fraude|erreur|suspect|alerte|risque|incident)\b/i],
    comptable: [/\b(comptabilité|écriture|journal|bilan|compte|partie double|SCF|plan comptable|amortissement)\b/i],
    fiscal: [/\b(fiscalité|impôt|TVA|TAP|IBS|déclaration|DGI|CNAS|CASNOS|barème|régime|déclaratif)\b/i],
    financier: [/\b(financier|trésorerie|cash|cashflow|rentabilité|solvabilité|liquidité|ratio|prévision)\b/i],
    commercial: [/\b(commercial|vente|client|devis|fidélisation|marché|prospection|panier)\b/i],
    antiFraude: [/\b(fraude|contrôle|vérification|audit|sécurité|conformité|blanchiment|détection)\b/i],
    chat: [],
  };

  const matched: Agent[] = [];
  for (const [id, patterns] of Object.entries(keywords)) {
    if (patterns.some(p => p.test(message))) {
      const agent = getAgent(id as AgentId);
      if (agent) matched.push(agent);
    }
  }
  return matched.length > 0 ? matched : [getAgent('chat')!];
}
