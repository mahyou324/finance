import type { AIProviderInterface, AICompletionRequest, AICompletionResponse, StreamChunk } from '../types';
import { logger } from '@/lib/logger';
import type { RichContext } from '../types';
import { getCachedContext, detectTopic, isJsonRequest, generateProposals, detectAnomalies, invalidateContextCache, computeConfidence } from './local-engine';

type ConversationTurn = {
  role: 'user' | 'assistant';
  text: string;
  topic: string;
};

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function fill(template: string, ctx: RichContext, extras?: Record<string, string>): string {
  const data: Record<string, string> = {
    companyName: ctx.companyName,
    sector: ctx.sector,
    employeeCount: String(ctx.employeeCount),
    totalSalary: ctx.totalSalary.toLocaleString(),
    averageSalary: ctx.averageSalary.toLocaleString(),
    totalProducts: String(ctx.totalProducts),
    lowStockCount: String(ctx.lowStockCount),
    totalRevenue: ctx.totalRevenue.toLocaleString(),
    totalExpenses: ctx.totalExpenses.toLocaleString(),
    netMargin: ctx.netMargin.toLocaleString(),
    unpaidInvoicesCount: String(ctx.unpaidInvoicesCount),
    unpaidInvoicesAmount: ctx.unpaidInvoicesAmount.toLocaleString(),
    paidInvoicesCount: String(ctx.paidInvoicesCount),
    revenuePerEmployee: ctx.revenuePerEmployee.toLocaleString(),
    ...(extras || {}),
  };
  Object.entries(data).forEach(([k, v]) => { template = template.replaceAll(`{${k}}`, v); });
  return template;
}

function suffix(ctx: RichContext): string {
  if (ctx.netMargin < 0) return '\n\n⚠️ *Attention: marge négative — priorisez la réduction des coûts.*';
  if (ctx.unpaidInvoicesCount > 2) return '\n\n💡 *Conseil*: Priorisez le recouvrement des impayés avant tout nouvel investissement.';
  return '';
}

export class FallbackProvider implements AIProviderInterface {
  readonly name = 'fallback' as const;
  language: 'fr' | 'ar' = 'fr';

  private history: ConversationTurn[] = [];
  private topicSequence: string[] = [];

  setLanguage(lang: 'fr' | 'ar'): void {
    this.language = lang;
  }

  isAvailable(): boolean {
    return true;
  }

  private sanitize(input: string): string {
    return input
      .trim()
      .slice(0, 2000)
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/on\w+\s*=\s*"[^"]*"/gi, '')
      .replace(/on\w+\s*=\s*'[^']*'/gi, '');
  }

  async complete(request: AICompletionRequest): Promise<AICompletionResponse> {
    const ctx = getCachedContext();
    const messages = request.messages;
    const lastMessage = messages[messages.length - 1]?.content || '';
    const query = this.sanitize(lastMessage);

    // Utiliser le systemPrompt pour enrichir le contexte si fourni
    if (request.systemPrompt) {
      const sysLines = request.systemPrompt.split('\n').filter(l => l.includes(':') && !l.includes('*') && !l.startsWith('#'));
      sysLines.forEach(line => {
        const [k, ...v] = line.split(':');
        const val = v.join(':').trim();
        if (k.trim() === 'Nom de l\'entreprise' && ctx.companyName === 'Entreprise Demo') {
          (ctx as any).companyName = val;
        }
      });
    }

    this.history.push({ role: 'user', text: query, topic: '' });

    try {
      if (isJsonRequest(query)) {
        if (/\b(investissement|investir|proposition|placement|roi)\b/i.test(query)) {
          return { content: JSON.stringify(generateProposals(ctx)) };
        }
        if (/anomal|fraude|suspect/i.test(query)) {
          return { content: JSON.stringify(detectAnomalies(ctx)) };
        }
      }

      const topic = detectTopic(query, this.topicSequence);
      this.topicSequence.push(topic);
      const content = this.buildResponse(ctx, query, topic);

      this.history.push({ role: 'assistant', text: content, topic });
      if (this.history.length > 12) this.history = this.history.slice(-12);
      if (this.topicSequence.length > 8) this.topicSequence = this.topicSequence.slice(-8);

      return { content };
    } catch (error) {
      logger.error('Fallback error', { error });
      return { content: this.buildResponse(ctx, query, 'generic') };
    }
  }

  async *completeStream(request: AICompletionRequest): AsyncGenerator<StreamChunk> {
    const response = await this.complete(request);
    const words = response.content.split(' ');
    for (let i = 0; i < words.length; i++) {
      yield { type: 'text', content: words[i] + (i < words.length - 1 ? ' ' : '') };
      await new Promise(r => setTimeout(r, 15 + Math.random() * 25));
    }
    yield { type: 'done', content: '' };
  }

  private confidenceSuffix(ctx: RichContext): string {
    const c = computeConfidence(ctx);
    if (c.level === 'élevée') return '';
    return `\n\n_📊 ${c.label}_`;
  }

  private buildResponse(ctx: RichContext, query: string, topic: string): string {
    switch (topic) {
      case 'greeting': return this.greeting(ctx);
      case 'investment': return this.investment(ctx);
      case 'anomaly': return this.anomaly(ctx);
      case 'hr': return this.hr(ctx);
      case 'stock': return this.stock(ctx, query);
      case 'finance': return this.finance(ctx, query);
      case 'strategy': return this.strategy(ctx);
      case 'automation': return this.automation(ctx);
      case 'comptabilite': return this.comptabilite(ctx, query);
      case 'fiscalite': return this.fiscalite(ctx, query);
      case 'tresorerie': return this.tresorerie(ctx, query);
      case 'vente': return this.vente(ctx, query);
      case 'antiFraude': return this.antiFraude(ctx, query);
      default: return this.generic(ctx, query);
    }
  }

  private greeting(ctx: RichContext): string {
    if (this.language === 'ar') {
      return pick([
        `## 👋 مرحباً !\n\nأنا **ForsaAI**، مساعدك الإداري لـ **${ctx.companyName}**.`,
        `## ✨ أهلاً بك!\n\n**ForsaAI** جاهز لمساعدتك.`,
      ]) + `\n\nيمكنني مساعدتك في:\n- 📊 **التحليل المالي** للمحاسبة\n- 📦 **إدارة المخزون** والتوريد\n- 👥 **الموارد البشرية والرواتب** مع الامتثال الجزائري\n- 💡 **الاستثمارات** والاستراتيجية\n- ⚠️ **كشف الحالات الشاذة**\n\nبياناتك: **${ctx.employeeCount} موظف**، **${ctx.totalProducts} منتج**، الإيرادات **${ctx.totalRevenue.toLocaleString()} د.ج**.\n\nكيف يمكنني مساعدتك؟\n\n_اكتب "مساعدة" لرؤية مجالات خبرتي._`;
    }
    return pick([
      `## 👋 Bonjour !\n\nJe suis **ForsaAI**, votre assistant de gestion pour **${ctx.companyName}**.`,
      `## ✨ Bienvenue !\n\n**ForsaAI** prêt à vous assister pour **${ctx.companyName}**.`,
      `## 🚀 ForsaAI à votre service\n\nRavi de vous retrouver !`,
    ]) + `\n\nJe peux vous aider avec :\n- 📊 **Analyse financière** de votre comptabilité\n- 📦 **Gestion des stocks** et réapprovisionnement\n- 👥 **RH & Paie** avec conformité algérienne\n- 💡 **Investissements** et stratégie\n- ⚠️ **Détection d'anomalies**\n\nD'après vos données : **${ctx.employeeCount} employés**, **${ctx.totalProducts} produits**, CA **${ctx.totalRevenue.toLocaleString()} DZD**.\n\nQue souhaitez-vous examiner ?\n\n_Tapez "aide" pour voir tous mes domaines d'expertise._`;
  }

  private investment(ctx: RichContext): string {
    const proposals = generateProposals(ctx);
    const cap = Math.max(ctx.netMargin * 0.4, 500000);
    return pick([
      `## 💡 Opportunités d'Investissement\n\nCapacité estimée : **${cap.toLocaleString()} DZD**\n\n${proposals.map((p, i) => `### ${i + 1}. ${p.title}\n- **Budget**: ${p.requiredCapital.toLocaleString()} DZD\n- **ROI estimé**: ${p.estimatedROI}% (${p.timeframe})\n- **Risque**: ${p.riskLevel === 'low' ? 'Faible' : p.riskLevel === 'medium' ? 'Modéré' : 'Élevé'}\n- **Confiance**: ${(p.confidence * 100).toFixed(0)}%\n${p.description}`).join('\n\n')}\n\nQuel axe souhaitez-vous approfondir ?`,
      `## 📈 Analyse d'Investissement\n\n**${ctx.employeeCount} employés** | **${ctx.totalRevenue.toLocaleString()} DZD** CA | **${ctx.netMargin.toLocaleString()} DZD** marge\n\n${proposals.map((p, i) => `**${i + 1}. ${p.title}** — ${p.estimatedROI}% ROI, ${p.riskLevel === 'low' ? '✅ Faible risque' : '🟡 Risque modéré'}`).join('\n')}\n\n*Je peux détailler chaque proposition.*`,
    ]) + suffix(ctx);
  }

  private anomaly(ctx: RichContext): string {
    const report = detectAnomalies(ctx);
    if (report.anomalies.length === 1 && report.anomalies[0].severity === 'low' && report.anomalies[0].description.includes('Aucune')) {
      return pick([
        `## ✅ Analyse de Risque\n\n**Aucune anomalie détectée** — votre entreprise est en bonne santé.\n\n- 📋 Impayés: ${ctx.unpaidInvoicesCount}\n- 📦 Stock bas: ${ctx.lowStockCount}\n- 📊 Score: ${report.riskScore}/100\n\nContinuez à surveiller vos indicateurs régulièrement.`,
        `## 🔍 Vérification des Données\n\nTout est en ordre ! ✅ Comptes clients ✅ Niveaux de stock ✅ Opérations\n\n**Score de confiance**: Excellent.`,
      ]);
    }
    const sevIcon = (s: string) => s === 'high' ? '🔴' : s === 'medium' ? '🟡' : 'ℹ️';
    const healthLabel = report.overallHealth === 'good' ? '✅ Bonne' : report.overallHealth === 'fair' ? '🟡 Dégradée' : '🚨 Critique';
    let response = pick([
      `## ⚠️ Anomalies Détectées\n\n`,
      `## 🔍 Rapport d'Anomalies\n\n**${report.anomalies.length} point(s) d'attention** :\n\n`,
    ]);
    report.anomalies.forEach((a, i) => {
      response += `### ${i + 1}. ${sevIcon(a.severity)} ${a.description}\n- **Cause**: ${a.potentialCause}\n- **Recommandation**: ${a.recommendation}\n\n`;
    });
    response += `**Score de risque**: ${report.riskScore}/100 | **Santé**: ${healthLabel}`;
    return response;
  }

  private hr(ctx: RichContext): string {
    const cs = this.confidenceSuffix(ctx);
    const chargeRate = ctx.totalRevenue > 0 ? ((ctx.totalSalary / ctx.totalRevenue) * 100).toFixed(1) : 'N/A';
    const cnasEmp = Math.round(ctx.totalSalary * 0.09);
    const cnasEmpl = Math.round(ctx.totalSalary * 0.25);
    return pick([
      `## 👥 Ressources Humaines & Paie\n\n**${ctx.companyName}** — ${ctx.employeeCount} employés\n\n### 📊 Indicateurs\n| Métrique | Valeur |\n|---|---|\n| Masse salariale | ${ctx.totalSalary.toLocaleString()} DZD/mois |\n| Salaire moyen | ${ctx.averageSalary.toLocaleString()} DZD |\n| Ratio masse salariale/CA | ${chargeRate}% |\n| CNAS employé (9%) | ${cnasEmp.toLocaleString()} DZD |\n| CNAS employeur (25%) | ${cnasEmpl.toLocaleString()} DZD |\n\n### 🇩🇿 Conformité Algérienne\n- IRG: Barème 2024 (exonération < 30 000 DA/mois)\n- CNAS: 9% employé / 25% employeur\n- CACOBATPH: 1.5% (si BTP)\n\nSouhaitez-vous une simulation de paie ?${cs}`,
      `## 📋 Rapport Paie\n\n**Masse salariale**: ${ctx.totalSalary.toLocaleString()} DZD (${ctx.employeeCount} employés)\n\n**Charges**\n- CNAS employé (9%): ${cnasEmp.toLocaleString()} DZD\n- CNAS employeur (25%): ${cnasEmpl.toLocaleString()} DZD\n- Total: ${(ctx.totalSalary * 0.34).toLocaleString()} DZD\n\n✅ Barème IRG 2024 appliqué\n\n💡 *Optimisation: tickets restaurant défiscalisés, mutuelle d'entreprise.*${cs}`,
    ]);
  }

  private stock(ctx: RichContext, query: string): string {
    const cs = this.confidenceSuffix(ctx);
    const lowStock = ctx.lowStockProducts;
    if (lowStock.length === 0) {
      return pick([
        `## ✅ État des Stocks\n\n**${ctx.totalProducts} produits.** Tous les niveaux sont satisfaisants.\n\nSouhaitez-vous une analyse par catégorie ?${cs}`,
        `## 📦 Situation Saine\n\n${ctx.totalProducts} références — aucune alerte.\n\nContinuez la surveillance mensuelle.${cs}`,
      ]);
    }
    if (/\b(critique|urgent|prioritaire)\b/i.test(query)) {
      const critical = lowStock.filter(p => p.quantity < 5);
      let r = `## 🚨 Alertes Critiques\n\n**${critical.length} produit(s) en dessous de 5 unités** :\n`;
      critical.forEach(p => { r += `- 🔴 **${p.name}** — ${p.quantity} unité(s)\n`; });
      r += `\n**Action**: Commande fournisseur urgente.`;
      if (ctx.lowStockCount - critical.length > 0) r += `\n\n⚠️ ${ctx.lowStockCount - critical.length} autre(s) produit(s) sont aussi en alerte.`;
      return r + cs;
    }
    let r = pick([
      `## 📦 Analyse des Stocks\n\n**${ctx.totalProducts} produits** — **${ctx.lowStockCount} alerte(s)**\n\n`,
      `## 📊 État du Stock\n\n${ctx.lowStockCount}/${ctx.totalProducts} références sous le seuil :\n\n`,
    ]);
    lowStock.slice(0, 6).forEach(p => {
      r += `- ${p.quantity < 5 ? '🔴' : '🟡'} **${p.name}** — ${p.quantity} unité(s)${p.quantity < 5 ? ' (Critique)' : ''}\n`;
    });
    if (lowStock.length > 6) r += `- ...et ${lowStock.length - 6} autre(s)\n`;
    r += `\n### Actions\n1. Commander les produits critiques (< 5 unités)\n2. Augmenter le seuil de sécurité\n3. Paramétrer les alertes automatiques`;
    return r + cs;
  }

  private finance(ctx: RichContext, query: string): string {
    const cs = this.confidenceSuffix(ctx);
    const marginPct = ctx.totalRevenue > 0 ? ((ctx.netMargin / ctx.totalRevenue) * 100).toFixed(1) : '0';
    const salaryRatio = ctx.totalRevenue > 0 ? ((ctx.totalSalary / ctx.totalRevenue) * 100).toFixed(1) : '0';
    const trendLine = ctx.trends.labels.length > 0 ? `\n📈 **Tendances**: ${ctx.trends.labels.join(' | ')}` : '\n📈 *Première analyse — les tendances apparaîtront au prochain suivi.*';
    if (this.language === 'ar') {
      if (/\b(impayé|non pay|retard|recouvrement)\b/i.test(query)) {
        if (ctx.unpaidInvoicesCount === 0) return `## ✅ الفواتير\n\nلا توجد فواتير غير مدفوعة. الإيرادات المحصلة: **${ctx.totalRevenue.toLocaleString()} د.ج**`;
        return `## ⚠️ فواتير غير مدفوعة\n\n**${ctx.unpaidInvoicesCount} فاتورة** — **${ctx.unpaidInvoicesAmount.toLocaleString()} د.ج**\n\n### التأثير\n- المبلغ المحجوب: ${ctx.unpaidInvoicesAmount.toLocaleString()} د.ج (${ctx.totalRevenue > 0 ? ((ctx.unpaidInvoicesAmount / ctx.totalRevenue) * 100).toFixed(1) : 'N/A'}% من الإيرادات)\n\n### الإجراءات\n1. متابعة هاتفية للعملاء\n2. إرسال تذكير آلي\n3. اقتراح جدول سداد\n4. غرامات التأخير إن وجدت${cs}`;
      }
      if (/\b(مخزون|منتج|تخزين)\b/i.test(query)) {
        const lowStock = ctx.lowStockProducts;
        if (lowStock.length === 0) return `## ✅ المخزون\n\n**${ctx.totalProducts} منتج.** جميع المستويات مرضية.${cs}`;
        let r = `## 📦 المخزون\n\n**${ctx.totalProducts} منتج** — **${ctx.lowStockCount} تنبيه**\n\n`;
        lowStock.slice(0, 6).forEach(p => {
          r += `- ${p.quantity < 5 ? '🔴' : '🟡'} **${p.name}** — ${p.quantity} وحدة${p.quantity < 5 ? ' (حرج)' : ''}\n`;
        });
        if (lowStock.length > 6) r += `- ...و ${lowStock.length - 6} أخرى\n`;
        r += `\n### الإجراءات\n1. طلب المنتجات الحرجة (< 5 وحدات)\n2. رفع حد الأمان\n3. ضبط التنبيهات التلقائية${cs}`;
        return r;
      }
      return pick([
        `## 📊 التشخيص المالي\n\n**${ctx.companyName}**\n\n| المؤشر | القيمة |\n|---|---|\n| الإيرادات | ${ctx.totalRevenue.toLocaleString()} د.ج |\n| الرواتب | ${ctx.totalSalary.toLocaleString()} د.ج |\n| نسبة الرواتب | ${salaryRatio}% من الإيرادات |\n| الهامش الصافي | ${ctx.netMargin.toLocaleString()} د.ج (${marginPct}%) |\n| غير المدفوع | ${ctx.unpaidInvoicesCount} (${ctx.unpaidInvoicesAmount.toLocaleString()} د.ج) |\n| الإنتاجية | ${ctx.revenuePerEmployee.toLocaleString()} د.ج/موظف |\n\n${ctx.unpaidInvoicesCount > 0 ? `⚠️ ${ctx.unpaidInvoicesAmount.toLocaleString()} د.ج محجوبة في الفواتير غير المدفوعة.` : '✅ خزينة سليمة.'}\n${trendLine}\n\nهل تريد توقعات أو نصائح للتحسين؟`,
        `## 💰 الملخص المالي\n\n**الإيرادات**: ${ctx.totalRevenue.toLocaleString()} د.ج | **الهامش**: ${ctx.netMargin.toLocaleString()} د.ج (${marginPct}%)\n**الرواتب**: ${ctx.totalSalary.toLocaleString()} د.ج | **غير المدفوع**: ${ctx.unpaidInvoicesCount}`,
      ]) + suffix(ctx) + cs;
    }
    if (/\b(impayé|non pay|retard|recouvrement)\b/i.test(query)) {
      if (ctx.unpaidInvoicesCount === 0) return `## ✅ Factures\n\nAucune facture impayée. Total encaissé: **${ctx.totalRevenue.toLocaleString()} DZD**`;
      return `## ⚠️ Factures Impayées\n\n**${ctx.unpaidInvoicesCount} facture(s)** — **${ctx.unpaidInvoicesAmount.toLocaleString()} DZD**\n\n### Impact\n- Montant bloqué: ${ctx.unpaidInvoicesAmount.toLocaleString()} DZD (${ctx.totalRevenue > 0 ? ((ctx.unpaidInvoicesAmount / ctx.totalRevenue) * 100).toFixed(1) : 'N/A'}% du CA)\n\n### Actions\n1. Relance téléphonique clients\n2. Mailing de relance automatisé\n3. Proposition d'échéancier\n4. Pénalités de retard si applicable${cs}`;
    }
    return pick([
      `## 📊 Diagnostic Financier\n\n**${ctx.companyName}**\n\n| Indicateur | Valeur |\n|---|---|\n| Chiffre d'affaires | ${ctx.totalRevenue.toLocaleString()} DZD |\n| Masse salariale | ${ctx.totalSalary.toLocaleString()} DZD |\n| Ratio salarial | ${salaryRatio}% du CA |\n| Marge nette | ${ctx.netMargin.toLocaleString()} DZD (${marginPct}%) |\n| Impayés | ${ctx.unpaidInvoicesCount} (${ctx.unpaidInvoicesAmount.toLocaleString()} DZD) |\n| Productivité | ${ctx.revenuePerEmployee.toLocaleString()} DZD/employé |\n\n${ctx.unpaidInvoicesCount > 0 ? `⚠️ ${ctx.unpaidInvoicesAmount.toLocaleString()} DZD bloqués dans les impayés.` : '✅ Trésorerie saine.'}\n${trendLine}\n\nSouhaitez-vous des prévisions ou des conseils d'optimisation ?`,
      `## 💰 Synthèse Financière\n\n**CA**: ${ctx.totalRevenue.toLocaleString()} DZD | **Marge**: ${ctx.netMargin.toLocaleString()} DZD (${marginPct}%)\n**Masse salariale**: ${ctx.totalSalary.toLocaleString()} DZD | **Impayés**: ${ctx.unpaidInvoicesCount}\n**Productivité**: ${ctx.revenuePerEmployee.toLocaleString()} DZD/employé\n\n**Santé**: ${marginPct && parseFloat(marginPct) > 20 ? '✅ Bonne' : parseFloat(marginPct || '0') > 10 ? '🟡 Correcte' : '⚠️ À surveiller'}`,
    ]) + suffix(ctx) + cs;
  }

  private strategy(ctx: RichContext): string {
    const cs = this.confidenceSuffix(ctx);
    const marginPct = ctx.totalRevenue > 0 ? ((ctx.netMargin / ctx.totalRevenue) * 100).toFixed(1) : '0';
    return pick([
      `## 🎯 Plan Stratégique pour ${ctx.companyName}\n\n**Secteur**: ${ctx.sector} | **Effectif**: ${ctx.employeeCount} | **CA**: ${ctx.totalRevenue.toLocaleString()} DZD\n\n### Axes Prioritaires\n\n### 1️⃣ Transformation Numérique\n- Automatiser comptabilité et RH\n- Dématérialiser 100% des factures\n- Gain: ~20% productivité\n\n### 2️⃣ Développement Commercial\n- CRM pour fidélisation\n- Marketing digital ciblé\n- Objectif: +30% clients\n\n### 3️⃣ Optimisation RH\n- Formation continue\n- Fidélisation des talents\n\n*Quel axe approfondir ?*${cs}`,
      `## 📈 Recommandations Stratégiques\n\n**Forces**: ${ctx.employeeCount > 3 ? 'Équipe structurée' : 'Structure légère'}${ctx.totalRevenue > 500000 ? ', Bon CA' : ''}\n\n**Axes d'amélioration**: ${ctx.unpaidInvoicesCount > 0 ? 'Recouvrement, ' : ''}${ctx.lowStockCount > 0 ? 'Stocks, ' : ''}Digitalisation\n\n**Objectifs**:\n1. Réduire les impayés de 50% (3 mois)\n2. Atteindre 25% de marge nette\n3. Automatiser les tâches répétitives${cs}`,
    ]);
  }

  private automation(ctx: RichContext): string {
    const cs = this.confidenceSuffix(ctx);
    return pick([
      `## ⚡ Automatisations Disponibles\n\n### ✅ Actives\n- **Paie**: IRG, CNAS, CACOBATPH — automatique\n- **Facturation**: Suivi des impayés temps réel\n- **Stock**: ${ctx.lowStockCount > 0 ? `${ctx.lowStockCount} alerte(s)` : 'Surveillance des seuils'}\n\n### 🆕 À activer\n- Relances clients automatiques email\n- Prévisions de trésorerie hebdomadaires\n- Rapports automatiques\n\n*Je peux vous guider pour configurer ces options.*${cs}`,
      `## 🤖 Automatisation & Productivité\n\n| Processus | Gain | Statut |\n|---|---|---|\n| Paie & déclarations | 4h/mois | ✅ Actif |\n| Relances clients | 3h/mois | 📝 Configurable |\n| Réapro stock | 2h/mois | 📝 Configurable |\n| Reporting | 5h/mois | 📝 Configurable |\n\n**Gain potentiel**: jusqu'à 14h/mois libérées.${cs}`,
    ]);
  }

  private comptabilite(ctx: RichContext, _query: string): string {
    const cs = this.confidenceSuffix(ctx);
    if (!ctx.accounting) {
      return `## 📊 Comptabilité\n\nAucune écriture comptable enregistrée. Commencez par créer votre plan comptable et vos premières écritures.\n\n💡 *Conseil*: Utilisez le module Comptabilité dans le menu principal.${cs}`;
    }
    const a = ctx.accounting;
    return `## 📊 Analyse Comptable SCF Algérien\n\n### Journal Comptable\n- **${a.totalJournalEntries} écritures** enregistrées\n- **${a.accountCount} comptes** actifs\n- **Débit total**: ${a.totalDebit.toLocaleString()} DZD\n- **Crédit total**: ${a.totalCredit.toLocaleString()} DZD\n- **Solde**: ${a.balance.toLocaleString()} DZD ${a.balance === 0 ? '✅ Équilibré' : '⚠️ Déséquilibré'}\n- **Dernière écriture**: ${a.lastEntryDate || 'N/A'}\n\n### Conformité SCF\n✅ Plan comptable conforme au SCF algérien 2009\n✅ Principe de partie double respecté ${a.balance === 0 ? '✅' : '⚠️'}\n${a.balance !== 0 ? `\n⚠️ **Action**: Corriger le déséquilibre de ${a.balance.toLocaleString()} DZD dans les écritures comptables.\n` : ''}\n### Recommandations\n1. Effectuer les régularisations de fin de mois\n2. Vérifier les comptes de tiers (clients, fournisseurs)\n3. Préparer la balance générale mensuelle\n\n*Souhaitez-vous une analyse détaillée d'un compte spécifique ?*${cs}`;
  }

  private fiscalite(ctx: RichContext, _query: string): string {
    const cs = this.confidenceSuffix(ctx);
    const ca = ctx.totalRevenue;
    const tvaDue = Math.round(ca * 0.19);
    const irgEstimate = ctx.totalSalary > 30000 ? Math.round((ctx.totalSalary - 30000) * 0.23) : 0;
    return `## 🏛️ Fiscalité Algérienne\n\n### Déclarations Périodiques\n| Déclaration | Période | État |\n|---|---|---|\n| **G50** (TVA/TAP) | Mensuelle | ✅ Calculée |\n| **DAS** (Salaires) | Annuelle | ✅ Prête |\n| **IRG** | Mensuelle | ✅ Automatique |\n| **TAP** | Mensuelle | ✅ Intégrée |\n\n### Simulation Charges Fiscales\n- **TVA due** (19%): ${tvaDue.toLocaleString()} DZD\n- **IRG estimé**: ${irgEstimate.toLocaleString()} DZD/mois\n- **TAP** (2%): ${Math.round(ca * 0.02).toLocaleString()} DZD\n- **IBS** (26%): à calculer sur résultat net\n\n### Échéances à Venir\n- G50: ${new Date().getDate() > 20 ? 'Mois prochain' : 'Ce mois-ci (avant le 20)'}\n- DAS: Annuelle (avant le 30 avril N+1)\n\n### 💡 Optimisation Fiscale\n- Vérifier la récupération de TVA sur achats\n- Provision pour investissements (réduction IBS)\n- Crédit d'impôt recherche et innovation (si applicable)\n\n*Souhaitez-vous une simulation détaillée ?*${cs}`;
  }

  private tresorerie(ctx: RichContext, _query: string): string {
    const cs = this.confidenceSuffix(ctx);
    if (!ctx.treasury) {
      return `## 🏦 Trésorerie\n\nAucun compte bancaire configuré. Ajoutez vos comptes dans le module Trésorerie.\n\n💡 *Conseil*: Configurez au moins un compte bancaire pour le suivi de trésorerie.${cs}`;
    }
    const t = ctx.treasury;
    const cashflowStatus = t.monthlyCashflowIn - t.monthlyCashflowOut;
    return `## 🏦 Analyse de Trésorerie\n\n### Comptes Bancaires\n- **${t.totalBankAccounts} compte(s)** bancaire(s)\n- **Solde total**: ${t.totalBalance.toLocaleString()} DZD\n- **Taux de rapprochement**: ${t.reconciliationRate}%\n\n### Cashflow Mensuel\n- **Entrées estimées**: ${t.monthlyCashflowIn.toLocaleString()} DZD\n- **Sorties estimées**: ${t.monthlyCashflowOut.toLocaleString()} DZD\n- **Solde net mensuel**: ${cashflowStatus.toLocaleString()} DZD ${cashflowStatus >= 0 ? '✅ Positif' : '🔴 Négatif'}\n\n### Prévisions\n${t.totalBalance > 0 ? `✅ Trésorerie positive de ${t.totalBalance.toLocaleString()} DZD` : `🔴 Découvert de ${Math.abs(t.totalBalance).toLocaleString()} DZD — action urgente requise`}\n\n### Recommandations\n1. ${t.reconciliationRate < 100 ? `Finaliser le rapprochement bancaire (${100 - t.reconciliationRate}% restant)` : 'Rapprochement à jour ✅'}\n2. Suivre les encaissements clients quotidiennement\n3. Anticiper les échéances fiscales (G50, DAS)\n\n*Souhaitez-vous une projection sur 3 mois ?*${cs}`;
  }

  private vente(ctx: RichContext, _query: string): string {
    const cs = this.confidenceSuffix(ctx);
    if (!ctx.commercial) {
      return `## 📈 Analyse Commerciale\n\nAucune donnée commerciale disponible. Créez vos premières factures pour activer l'analyse.\n\n💡 *Conseil*: Renseignez vos clients et créez des devis/factures dans le module Facturation.${cs}`;
    }
    const c = ctx.commercial;
    const conversionRate = c.totalInvoices > 0 ? Math.round((c.totalPaid / (c.totalPaid + c.totalUnpaid)) * 100) : 0;
    return `## 📈 Analyse Commerciale\n\n### Indicateurs Clés\n- **${c.totalClients} clients** actifs\n- **${c.totalInvoices} factures** émises\n- **Chiffre d'affaires**: ${ctx.totalRevenue.toLocaleString()} DZD\n- **Taux de recouvrement**: ${conversionRate}%\n- **Panier moyen**: ${c.averageInvoiceAmount.toLocaleString()} DZD\n- **Taux d'impayés**: ${c.unpaidRate}%\n\n### Performance\n${conversionRate >= 70 ? '✅ Bon taux de recouvrement' : conversionRate >= 40 ? '⚠️ Taux de recouvrement moyen — à améliorer' : '🔴 Faible taux de recouvrement — action urgente'}\n\n### Actions Recommandées\n1. ${c.unpaidRate > 20 ? `Réduire les impayés (${c.unpaidRate}% — cible: <10%)` : 'Maintenir le bon taux de recouvrement'}\n2. Développer la base clients (${c.totalClients} actuellement)\n3. Fidéliser avec des relances personnalisées\n\n*Souhaitez-vous une analyse par produit ou par client ?*${cs}`;
  }

  private antiFraude(ctx: RichContext, _query: string): string {
    const cs = this.confidenceSuffix(ctx);
    const report = detectAnomalies(ctx);
    const sevIcon = (s: string) => s === 'high' ? '🔴' : s === 'medium' ? '🟡' : 'ℹ️';
    const fraudAnomalies = report.anomalies.filter(a => ['financial', 'accounting', 'treasury'].includes(a.category) && a.severity === 'high');
    return `## 🛡️ Contrôle Anti-Fraude\n\n### Score de Risque: ${report.riskScore}/100\n\n### Points de Contrôle\n${fraudAnomalies.length > 0 ? fraudAnomalies.map((a, i) => `**${i + 1}. ${sevIcon(a.severity)} ${a.description}**\n- Cause: ${a.potentialCause}\n- Action: ${a.recommendation}\n`).join('\n') : '✅ Aucune alerte de fraude détectée\n\n### Bonnes Pratiques\n- Séparation des tâches (saisie ≠ validation ≠ paiement)\n- Vérification systématique des doubles paiements\n- Contrôle des fournisseurs (RIB, RC, NIF)\n- Rapprochement bancaire mensuel\n- Audit trimestriel des écritures comptables'}\n\n### Recommandations de Sécurité\n1. Activer la validation multi-niveau pour les paiements > 100 000 DZD\n2. Configurer des alertes de seuil (achats, dépenses)\n3. Réviser les accès utilisateurs mensuellement\n\n*Souhaitez-vous un audit complet ?*${cs}`;
  }

  private generic(ctx: RichContext, query: string): string {
    const cs = this.confidenceSuffix(ctx);
    const lastTopic = this.topicSequence.length > 1 ? this.topicSequence[this.topicSequence.length - 2] : null;
    const lastAssistantMsg = [...this.history].reverse().find(m => m.role === 'assistant');

    // Follow-up response based on last topic
    if (lastTopic && /\b(suite|encore|plus|détail|approfondir|continue|explique|précise)\b/i.test(query)) {
      const followUps: Record<string, string> = {
        investment: this.investment(ctx),
        hr: this.hr(ctx),
        stock: this.stock(ctx, query),
        finance: this.finance(ctx, query),
        strategy: this.strategy(ctx),
        comptabilite: this.comptabilite(ctx, query),
        fiscalite: this.fiscalite(ctx, query),
        tresorerie: this.tresorerie(ctx, query),
        vente: this.vente(ctx, query),
      };
      if (followUps[lastTopic]) return followUps[lastTopic] + `\n\n---\n_Souhaitez-vous encore plus de détails ?_`;
    }

    if (this.language === 'ar' && /\b(مساعدة|مرحبا|help|é aide)\b/i.test(query)) {
      return `## 🤖 ForsaAI — مجالات الخبرة\n\n| الأمر | الوصف |\n|---|---|\n| *"التحليل المالي"* | تشخيص كامل للمحاسبة |\n| *"اقتراحات الاستثمار"* | توصيات مع العائد على الاستثمار والمخاطر |\n| *"تقرير الموارد البشرية"* | الموظفين، الرواتب، الامتثال |\n| *"حالة المخزون"* | المستويات، التنبيهات، إعادة التوريد |\n| *"كشف الحالات الشاذة"* | الاحتيال، الأخطاء، المخاطر |\n| *"الأتمتة"* | تكوين العمليات |\n\nاطرح سؤالك مباشرة.${cs}`;
    }
    if (/\b(aide|help|capacité|peux[- ]tu|que faire|commandes)\b/i.test(query)) {
      return `## 🤖 ForsaAI — Domaines d'Expertise\n\n| Commande | Description |\n|---|---|\n| *"Analyse financière"* | Diagnostic complet comptabilité |\n| *"Propositions d'investissement"* | Suggestions avec ROI et risques |\n| *"Rapport RH"* | Effectifs, paie, conformité |\n| *"État des stocks"* | Niveaux, alertes, réappro |\n| *"Détection d'anomalies"* | Fraudes, erreurs, risques |\n| *"Automatisations"* | Configuration processus |\n\nPosez votre question directement.${cs}`;
    }
    if (this.language === 'ar' && /\b(شكرا|merci|thanks)\b/i.test(query)) {
      return pick([
        `## 👍 بكل سرور!\n\nلا تتردد في طرح أي أسئلة أخرى حول **${ctx.companyName}**.`,
        `## 😊 سعيد بمساعدتك!\n\n*نصيحة اليوم*: المراجعة الشهرية لمؤشراتك الرئيسية تساعد في توقع المشاكل.${cs}`,
      ]);
    }
    if (/\b(merci|thanks|parfait|super|génial|bien|excellent|très bien|d'accord)\b/i.test(query)) {
      return pick([
        `## 👍 Avec plaisir !\n\nN'hésitez pas si vous avez d'autres questions sur **${ctx.companyName}**.`,
        `## 😊 Content d'avoir aidé !\n\n*Conseil du jour*: une révision mensuelle de vos indicateurs clés permet d'anticiper les problèmes.${cs}`,
      ]);
    }
    if (this.language === 'ar' && /\b(لا|توقف|مع السلامة|بعدين)\b/i.test(query)) {
      return `## 👌 حسناً\n\nأنا هنا عندما تحتاجني. اكتب "مساعدة" لمعرفة ما يمكنني فعله.\n\nيوم سعيد! 😊`;
    }
    if (/\b(non|rien|stop|arrêt|plus tard)\b/i.test(query)) {
      return `## 👌 D'accord\n\nJe reste à disposition. Tapez "aide" ou posez-moi une question quand vous voulez.\n\nBonne journée ! 😊`;
    }
    // Smart follow-up: detect intent in short queries
    if (lastTopic && query.split(/\s+/).length <= 3) {
      const quickMap: Record<string, string> = {
        investment: this.investment(ctx),
        hr: pick([this.hr(ctx), `## 👥 RH\n\n**${ctx.companyName}** — ${ctx.employeeCount} employés, masse salariale ${ctx.totalSalary.toLocaleString()} DZD\n\nVoulez-vous voir le détail de la paie ou les charges CNAS ?`]),
        stock: this.stock(ctx, query),
        finance: this.finance(ctx, query),
        comptabilite: this.comptabilite(ctx, query),
        fiscalite: this.fiscalite(ctx, query),
        tresorerie: this.tresorerie(ctx, query),
      };
      if (quickMap[lastTopic]) return quickMap[lastTopic] + cs;
    }
    if (this.language === 'ar') {
      return pick([
        `## 🤖 ForsaAI\n\n**${ctx.companyName}** في لمحة:\n\n- 👥 ${ctx.employeeCount} موظف | 📦 ${ctx.totalProducts} منتج\n- 💰 الإيرادات: ${ctx.totalRevenue.toLocaleString()} د.ج | 📊 الهامش: ${ctx.netMargin.toLocaleString()} د.ج\n- ⚠️ ${ctx.unpaidInvoicesCount} فاتورة غير مدفوعة | 📉 ${ctx.lowStockCount} تنبيه مخزون\n\nكيف يمكنني مساعدتك؟${cs}`,
        `## 📋 ملخص النشاط\n\n**${ctx.companyName}** — ${ctx.sector}\n- الإيرادات: ${ctx.totalRevenue.toLocaleString()} د.ج\n- الهامش: ${ctx.netMargin.toLocaleString()} د.ج\n- الموظفون: ${ctx.employeeCount}\n\nاقتراحات: "التحليل المالي"، "حالة المخزون"، "تقرير الموارد البشرية"${cs}`,
        `## 🔄 تحليل\n\n**${ctx.companyName}**\n\n| 📊 المؤشر | القيمة |\n|---|---|\n| الموظفون | ${ctx.employeeCount} |\n| الإيرادات | ${ctx.totalRevenue.toLocaleString()} د.ج |\n| الهامش | ${ctx.netMargin.toLocaleString()} د.ج |\n| المنتجات | ${ctx.totalProducts} |\n\nماذا تريد تحليله بالتفصيل؟${cs}`,
      ]);
    }
    return pick([
      `## 🤖 ForsaAI\n\n**${ctx.companyName}** en un coup d'œil :\n\n- 👥 ${ctx.employeeCount} employé(s) | 📦 ${ctx.totalProducts} produit(s)\n- 💰 CA: ${ctx.totalRevenue.toLocaleString()} DZD | 📊 Marge: ${ctx.netMargin.toLocaleString()} DZD\n- ⚠️ ${ctx.unpaidInvoicesCount} impayé(s) | 📉 ${ctx.lowStockCount} alerte(s) stock\n\nComment puis-je vous aider ?${cs}`,
      `## 📋 Résumé Activité\n\n**${ctx.companyName}** — ${ctx.sector}\n- CA: ${ctx.totalRevenue.toLocaleString()} DZD\n- Marge: ${ctx.netMargin.toLocaleString()} DZD\n- Effectif: ${ctx.employeeCount} personne(s)\n\nSuggestions: "Analyse financière", "État des stocks", "Rapport RH"${cs}`,
      `## 🔄 Analyse\n\n**${ctx.companyName}**\n\n| 📊 Indicateur | Valeur |\n|---|---|\n| Employés | ${ctx.employeeCount} |\n| CA | ${ctx.totalRevenue.toLocaleString()} DZD |\n| Marge | ${ctx.netMargin.toLocaleString()} DZD |\n| Produits | ${ctx.totalProducts} |\n\nQue souhaitez-vous analyser en détail ?${cs}`,
    ]);
  }

  clearHistory(): void {
    this.history = [];
    this.topicSequence = [];
  }
}
