import type { AIProviderInterface, AICompletionRequest, AICompletionResponse } from '../types';
import { logger } from '@/lib/logger';

export class GeminiProvider implements AIProviderInterface {
  readonly name = 'gemini' as const;
  private apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  isAvailable(): boolean {
    return this.apiKey === 'proxy' || (!!this.apiKey && this.apiKey !== 'your_google_ai_api_key_here');
  }

  async complete(request: AICompletionRequest): Promise<AICompletionResponse> {
    try {
      if (this.apiKey === 'proxy') {
        return await this.completeViaProxy(request);
      }
      return await this.completeDirect(request);
    } catch (error: any) {
      if (error?.message?.includes('SAFETY')) {
        return {
          content: "Je n'ai pas pu générer une réponse car le contenu a été filtré par les règles de sécurité. Veuillez reformuler votre question.",
        };
      }
      if (error?.message?.includes('API_KEY') || error?.message?.includes('API key')) {
        throw new Error('Clé API Google AI invalide ou manquante.');
      }
      logger.error('Gemini API error', { error: error.message, status: error?.status });
      throw error;
    }
  }

  private async completeViaProxy(request: AICompletionRequest): Promise<AICompletionResponse> {
    const systemMsg = request.systemPrompt || '';
    const userMessages = request.messages
      .filter(m => m.role !== 'system')
      .map(m => m.content)
      .join('\n');

    const response = await fetch('/api/v1/ai/proxy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [{ role: 'user', content: userMessages }],
        systemPrompt: systemMsg,
        config: { temperature: 0.7, maxTokens: 4096 },
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({ error: 'Erreur proxy' }));
      throw new Error(err.error || `HTTP ${response.status}`);
    }

    const data = await response.json();
    return { content: data.content };
  }

  private async completeDirect(request: AICompletionRequest): Promise<AICompletionResponse> {
    const { GoogleGenerativeAI } = await import('@google/generative-ai');
    const client = new GoogleGenerativeAI(this.apiKey);
    const model = client.getGenerativeModel({
      model: 'gemini-1.5-flash',
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 4096,
      },
    });

    const systemMsg = request.systemPrompt || '';
    const userMessages = request.messages
      .filter(m => m.role !== 'system')
      .map(m => m.content)
      .join('\n');

    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: userMessages }] }],
      systemInstruction: systemMsg
        ? { role: 'system', parts: [{ text: systemMsg }] }
        : undefined,
    });

    return { content: result.response.text() };
  }
}
