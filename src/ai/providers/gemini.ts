import { GoogleGenerativeAI, type GenerativeModel } from '@google/generative-ai';
import type { AIProviderInterface, AICompletionRequest, AICompletionResponse } from '../types';
import { logger } from '@/lib/logger';

export class GeminiProvider implements AIProviderInterface {
  readonly name = 'gemini' as const;
  private client: GoogleGenerativeAI | null = null;
  private model: GenerativeModel | null = null;
  private apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  private ensureClient(): void {
    if (this.client) return;
    this.client = new GoogleGenerativeAI(this.apiKey);
    this.model = this.client.getGenerativeModel({
      model: 'gemini-1.5-flash',
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 4096,
      },
    });
  }

  isAvailable(): boolean {
    return !!this.apiKey && this.apiKey !== 'your_google_ai_api_key_here';
  }

  async complete(request: AICompletionRequest): Promise<AICompletionResponse> {
    try {
      this.ensureClient();
      if (!this.model) throw new Error('Gemini model not initialized');

      const systemMsg = request.systemPrompt || '';
      const userMessages = request.messages
        .filter(m => m.role !== 'system')
        .map(m => m.content)
        .join('\n');

      const result = await this.model.generateContent({
        contents: [{ role: 'user', parts: [{ text: userMessages }] }],
        systemInstruction: systemMsg
          ? { role: 'system', parts: [{ text: systemMsg }] }
          : undefined,
      });

      const response = result.response;
      const content = response.text();

      return { content };
    } catch (error: any) {
      if (error?.message?.includes('SAFETY')) {
        return {
          content: "Je n'ai pas pu générer une réponse car le contenu a été filtré par les règles de sécurité. Veuillez reformuler votre question.",
        };
      }
      if (error?.message?.includes('API_KEY') || error?.message?.includes('API key')) {
        throw new Error('Clé API Google AI invalide ou manquante. Vérifiez votre fichier .env.local');
      }
      logger.error('Gemini API error', { error: error.message, status: error?.status });
      throw error;
    }
  }
}
