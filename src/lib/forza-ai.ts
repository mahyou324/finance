'use client';

import { localDatabase } from './database';
import { logger } from './logger';

export interface ForzaAIResponse {
  success: boolean;
  response?: string;
  error?: string;
  done?: boolean;
}

export interface ForzaAIStatus {
  available: boolean;
  engine: string;
  model: string;
}

function getLanguage(): string {
  if (typeof window === 'undefined') return 'fr';
  try {
    return localStorage.getItem('app-language') || 'fr';
  } catch {
    return 'fr';
  }
}

function buildPrompt(question: string, contexte: string, module: string): string {
  const lang = getLanguage();
  const entreprise = getCompanyContext();
  const langInstruction = lang === 'ar'
    ? 'Réponds en arabe (algérien). Utilise les termes comptables en français si nécessaire.'
    : lang === 'en'
    ? 'Answer in English.'
    : 'Réponds en français. Sois précis et professionnel.';

  return `[SYSTÈME]
Tu es Forza AI, l'assistant intelligence artificielle de Forza Finance ERP.
Tu aides les entreprises algériennes dans leur gestion financière et comptable.
${langInstruction}
Tu utilises TOUJOURS les données réelles de l'entreprise fournies en contexte.
Ne mentionne JAMAIS ton moteur sous-jacent. Tu es uniquement "Forza AI".

[CONTEXTE ENTREPRISE]
${entreprise}

[MODULE]
${module}

[CONTEXTE]
${contexte}

[QUESTION]
${question}

[RÈGLES]
1. Base-toi uniquement sur les données réelles fournies
2. Donne des conseils chiffrés et actionnables
3. Adapte-toi à la réglementation algérienne (DGI, SCF, CNAS)
4. Si tu ne sais pas, dis-le honnêtement
5. Sois concis et direct`;
}

function getCompanyContext(): string {
  try {
    const companies = localDatabase.getTable('companies');
    const company = companies[0] || {};
    const employees = localDatabase.getTable('employees');
    const invoices = localDatabase.getTable('invoices');
    const totalRev = invoices.reduce((s: number, i: any) => s + (Number(i.totalTTC) || 0), 0);
    const salaryMass = employees.reduce((s: number, e: any) => s + (Number(e.salary) || 0), 0);

    return [
      `- Entreprise: ${company.name || 'Non configurée'}`,
      `- NIF: ${company.nif || 'Non configuré'}`,
      `- RC: ${company.rc || 'Non configuré'}`,
      `- Adresse: ${company.address || 'Non configurée'}`,
      `- Activité: ${company.industry || 'Non spécifiée'}`,
      `- Employés: ${employees.length}`,
      `- Masse salariale: ${salaryMass.toLocaleString()} DZD`,
      `- CA Total: ${totalRev.toLocaleString()} DZD`,
    ].join('\n');
  } catch {
    return 'Aucune donnée entreprise disponible';
  }
}

export async function askForzaAI(
  question: string,
  contexte: string = '',
  module: string = 'Général'
): Promise<ForzaAIResponse> {
  if (typeof window !== 'undefined' && (window as any).electronAPI?.forzaAI) {
    try {
      return await (window as any).electronAPI.forzaAI.ask(question, contexte, module);
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  try {
    const model = typeof window !== 'undefined' ? localStorage.getItem('forsa_ollama_model') || 'qwen2.5:3b' : 'qwen2.5:3b';
    const payload = JSON.stringify({
      model,
      prompt: buildPrompt(question, contexte, module),
      stream: false,
      options: { temperature: 0.5, num_predict: 4096 }
    });

    const response = await fetch('http://127.0.0.1:11434/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
    });

    if (!response.ok) {
      return { success: false, error: 'Forza AI n\'est pas disponible actuellement.' };
    }

    const data = await response.json();
    return { success: true, response: data.response || '', done: true };
  } catch (e: any) {
    logger.error('Forza AI error', { error: e.message });
    return { success: false, error: 'Forza AI n\'est pas disponible. Vérifiez que le service est lancé.' };
  }
}

export async function checkForzaAIStatus(): Promise<ForzaAIStatus> {
  if (typeof window !== 'undefined' && (window as any).electronAPI?.forzaAI) {
    try {
      return await (window as any).electronAPI.forzaAI.status();
    } catch {
      return { available: false, engine: 'Forza AI', model: 'qwen2.5:3b' };
    }
  }

  try {
    const response = await fetch('http://127.0.0.1:11434/api/tags', {
      method: 'GET',
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) return { available: false, engine: 'Forza AI', model: 'qwen2.5:3b' };
    const data = await response.json();
    const models = (data.models || []).map((m: any) => m.name);
    const saved = typeof window !== 'undefined' ? localStorage.getItem('forsa_ollama_model') : null;
    const active = saved || 'qwen2.5:3b';
    return { available: models.length > 0, engine: 'Forza AI', model: active };
  } catch {
    return { available: false, engine: 'Forza AI', model: 'qwen2.5:3b' };
  }
}

export async function askForzaAIWithRetry(
  question: string,
  contexte: string = '',
  module: string = 'Général',
  maxRetries: number = 3
): Promise<ForzaAIResponse> {
  for (let i = 0; i < maxRetries; i++) {
    const result = await askForzaAI(question, contexte, module);
    if (result.success) return result;
    if (i < maxRetries - 1) await new Promise(r => setTimeout(r, 1000));
  }
  return { success: false, error: 'Forza AI indisponible après plusieurs tentatives.' };
}

export async function verifyG50WithAI(g50Data: any): Promise<ForzaAIResponse> {
  return askForzaAI(
    `Analyse cette déclaration G50 et vérifie la cohérence des montants. Signale toute anomalie: ${JSON.stringify(g50Data)}`,
    'Vérification fiscale G50 - Algérie DGI',
    'Fiscalité - G50'
  );
}

export async function analyzeBalanceSheetWithAI(bilanData: any): Promise<ForzaAIResponse> {
  return askForzaAI(
    `Analyse ce bilan G12 bis et donne des recommandations. Détecte les anomalies financières: ${JSON.stringify(bilanData)}`,
    'Analyse bilan annuel - Algérie DGI',
    'Fiscalité - Bilan G12 bis'
  );
}

export async function getFinancialAdvice(question: string): Promise<ForzaAIResponse> {
  return askForzaAI(question, 'Analyse financière complète avec données réelles', 'Analyse Financière');
}

export default {
  ask: askForzaAI,
  status: checkForzaAIStatus,
  verifyG50: verifyG50WithAI,
  analyzeBilan: analyzeBalanceSheetWithAI,
  advice: getFinancialAdvice,
};
