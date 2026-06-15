import type {
  AIProviderInterface, AICompletionRequest, AIMessage, AgentResult,
  InvestmentProposal, AnomalyReport, FinancialForecast, KPIReport, StrategicRecommendation, RichContext, StreamChunk
} from './types';
import { FallbackProvider } from './providers/fallback';
import { ForzaAIProvider } from './providers/forza-ai';
import { getAIProviderConfig, buildSystemPrompt } from './config';
import {
  getCachedContext, generateProposals, detectAnomalies,
  generateForecast, generateKPIReport, generateRecommendations
} from './providers/local-engine';
import { logger } from '@/lib/logger';

class AIService {
  private provider: AIProviderInterface = new FallbackProvider();
  private fallbackProvider = new FallbackProvider();
  private forzaAIProvider = new ForzaAIProvider();
  private config = getAIProviderConfig();

  private getProvider(): AIProviderInterface {
    if (this.forzaAIProvider.isAvailable()) {
      this.provider = this.forzaAIProvider;
    } else {
      this.provider = this.fallbackProvider;
    }
    return this.provider;
  }

  isRealAI(): boolean {
    return this.forzaAIProvider.isAvailable();
  }

  setLanguage(lang: 'fr' | 'ar'): void {
    this.fallbackProvider.setLanguage(lang);
  }

  async chat(messages: AIMessage[], systemPrompt?: string): Promise<string> {
    const provider = this.getProvider();
    const context = getCachedContext();
    const prompt = systemPrompt || buildSystemPrompt(context);
    const request: AICompletionRequest = { messages, systemPrompt: prompt };
    try {
      const response = await provider.complete(request);
      return response.content;
    } catch (error: any) {
      logger.error('AI chat failed, fallback', { error: error.message, provider: provider.name });
      const fbResponse = await this.fallbackProvider.complete(request);
      return fbResponse.content + '\n\n> ⚠️ *Mode dégradé: réponse générée localement*';
    }
  }

  async *streamChat(messages: AIMessage[], systemPrompt?: string): AsyncGenerator<StreamChunk> {
    const provider = this.getProvider();
    const context = getCachedContext();
    const prompt = systemPrompt || buildSystemPrompt(context);
    const request: AICompletionRequest = { messages, systemPrompt: prompt };
    const streamer = provider.completeStream!(request);
    try {
      for await (const chunk of streamer) {
        yield chunk;
        if (chunk.type === 'done') return;
      }
    } catch {
      yield { type: 'text', content: '\n\n> ⚠️ *Mode dégradé: réponse générée localement*' };
      const fbStreamer = this.fallbackProvider.completeStream(request);
      for await (const chunk of fbStreamer) {
        if (chunk.type === 'text') yield chunk;
        if (chunk.type === 'done') break;
      }
      yield { type: 'done', content: '' };
    }
  }

  async generateInvestmentProposals(): Promise<InvestmentProposal[]> {
    const provider = this.getProvider();
    if (provider.name === 'fallback') return generateProposals(getCachedContext());
    const context = getCachedContext();
    const systemPrompt = buildSystemPrompt(context);
    const result = await this.chat(
      [{ role: 'user', content: 'Génère 3 propositions d\'investissement détaillées avec ROI, risques, capital requis et étapes. Format JSON valide avec les champs: title, description, type (parmi: expansion, diversification, digitalization, optimization, acquisition), estimatedROI (nombre), riskLevel (low/medium/high), requiredCapital (nombre), timeframe, steps (tableau), confidence (nombre entre 0 et 1). Retourne UNIQUEMENT le tableau JSON, sans autre texte.' }],
      systemPrompt
    );
    try {
      const jsonStr = result.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      return JSON.parse(jsonStr).map((p: any, i: number) => ({ ...p, id: `proposal-${Date.now()}-${i}` }));
    } catch {
      return generateProposals(getCachedContext());
    }
  }

  async detectAnomalies(): Promise<AnomalyReport> {
    const provider = this.getProvider();
    if (provider.name === 'fallback') return detectAnomalies(getCachedContext());
    const context = getCachedContext();
    const systemPrompt = buildSystemPrompt(context);
    const result = await this.chat(
      [{ role: 'user', content: 'Analyse les données de l\'entreprise et détecte les anomalies financières, de stock, comptables, de trésorerie et opérationnelles. Retourne un JSON valide avec: summary (string), anomalies (tableau avec: description, severity low/medium/high, potentialCause, recommendation, category parmi: financial/inventory/operational/accounting/treasury/kpi/general), riskScore (0-100), overallHealth (good/fair/critical). Retourne UNIQUEMENT le JSON.' }],
      systemPrompt
    );
    try {
      const jsonStr = result.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      return JSON.parse(jsonStr);
    } catch {
      return detectAnomalies(getCachedContext());
    }
  }

  async generateForecast(): Promise<FinancialForecast> {
    return generateForecast(getCachedContext());
  }

  async generateKPIReport(): Promise<KPIReport> {
    return generateKPIReport(getCachedContext());
  }

  async generateRecommendations(): Promise<StrategicRecommendation[]> {
    return generateRecommendations(getCachedContext());
  }

  async getContext(): Promise<RichContext> {
    return getCachedContext();
  }

  async getAgentCapabilities(): Promise<string> {
    return `## 🤖 Agents IA Disponibles\n\n` +
      `### 🎯 Agent Stratégique\nAnalyse financière, plans de développement, conseils stratégiques\n\n` +
      `### 💼 Agent Investissement\nPropositions d'investissement avec ROI, risques, étapes + prévisions\n\n` +
      `### 👥 Agent RH & Paie\nGestion des effectifs, paie, CNAS, IRG, conformité sociale\n\n` +
      `### 📦 Agent Stock & Achats\nGestion des stocks, réapprovisionnement, fournisseurs\n\n` +
      `### 📊 Agent Comptable\nComptabilité SCF, écritures, bilan, partie double\n\n` +
      `### 🏛️ Agent Fiscal\nTVA, IRG, IBS, TAP, déclarations G50/DAS, échéances\n\n` +
      `### 💰 Agent Financier\nKPIs temps réel, trésorerie, cashflow, prévisions, recommandations\n\n` +
      `### 📈 Agent Commercial\nAnalyse ventes, clients, fidélisation, devis\n\n` +
      `### 🔍 Agent Anomalies\nDétection multi-catégories (financier, stock, compta, trésorerie)\n\n` +
      `### 🛡️ Agent Anti-Fraude\nDétection fraude, contrôles internes, audit, conformité\n\n` +
      `### 🤖 Assistant Général\nChat intelligent, questions générales, automatisation\n\n` +
      `> **Posez votre question** ou tapez le nom d'un agent pour commencer !`;
  }
}

export const aiService = new AIService();
