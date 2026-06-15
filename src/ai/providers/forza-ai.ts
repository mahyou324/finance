import type { AIProviderInterface, AICompletionRequest, AICompletionResponse, StreamChunk } from '../types';
import { logger } from '@/lib/logger';
import { buildSystemPrompt, buildEnterpriseContext } from '../config';
import { toolDefinitions, executeToolCall, type ToolCall } from './tools';

export interface OllamaModel {
  name: string;
  modified_at: string;
  size: number;
}

const DEFAULT_MODEL = 'qwen2.5:3b';
const STORAGE_KEY = 'forsa_ollama_model';

function getStoredModel(): string {
  if (typeof window === 'undefined') return DEFAULT_MODEL;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      localStorage.setItem(STORAGE_KEY, DEFAULT_MODEL);
      return DEFAULT_MODEL;
    }
    return stored;
  } catch {
    return DEFAULT_MODEL;
  }
}

export async function listOllamaModels(): Promise<OllamaModel[]> {
  try {
    const res = await fetch('http://127.0.0.1:11434/api/tags', {
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.models || []).map((m: any) => ({
      name: m.name,
      modified_at: m.modified_at,
      size: m.size,
    }));
  } catch {
    return [];
  }
}

type ChatMsg = {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_calls?: ToolCall[];
};

function buildChatMessages(request: AICompletionRequest, systemPrompt: string): ChatMsg[] {
  const msgs: ChatMsg[] = [{ role: 'system', content: systemPrompt }];
  for (const m of request.messages) {
    if (m.role === 'assistant') msgs.push({ role: 'assistant', content: m.content });
    else msgs.push({ role: 'user', content: m.content });
  }
  return msgs;
}

async function* chatCompletion(
  baseUrl: string,
  model: string,
  messages: ChatMsg[],
): AsyncGenerator<ChatMsg> {
  let currentMessages = [...messages];
  const maxRounds = 5;

  for (let round = 0; round < maxRounds; round++) {
    const body = {
      model,
      messages: currentMessages,
      tools: toolDefinitions,
      stream: true,
      options: { temperature: 0.5, num_predict: 8192 },
    };

    const response = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!response.ok) throw new Error(`Forza AI returned ${response.status}`);

    const reader = response.body?.getReader();
    if (!reader) throw new Error('No response body');

    const decoder = new TextDecoder();
    const buffer: string[] = [];
    let msgContent = '';
    let toolCalls: ToolCall[] | undefined;

    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        // Flush remaining buffer (last line without trailing \n)
        const rest = buffer.join('').trim();
        if (rest) {
          try {
            const data = JSON.parse(rest);
            const delta = data.message;
            if (delta?.content) {
              msgContent += delta.content;
              yield { role: 'assistant', content: delta.content };
            }
            if (delta?.tool_calls) {
              toolCalls = (toolCalls || []).concat(delta.tool_calls.map((tc: any) => ({
                id: tc.id || tc.function?.name || `tool_${Date.now()}`,
                type: 'function' as const,
                function: { name: tc.function?.name || '', arguments: tc.function?.arguments || '{}' },
              })));
            }
          } catch { /* skip malformed final line */ }
        }
        break;
      }

      const chunk = decoder.decode(value, { stream: true });
      buffer.push(chunk);
      const lines = buffer.join('').split('\n');
      buffer.length = 0;

      for (let i = 0; i < lines.length - 1; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        try {
          const data = JSON.parse(line);
          const delta = data.message;
          if (!delta) continue;

          if (delta.content) {
            msgContent += delta.content;
            yield { role: 'assistant', content: delta.content };
          }
          if (delta.tool_calls) {
            toolCalls = (toolCalls || []).concat(delta.tool_calls.map((tc: any) => ({
              id: tc.id || tc.function?.name || `tool_${Date.now()}`,
              type: 'function' as const,
              function: { name: tc.function?.name || '', arguments: tc.function?.arguments || '{}' },
            })));
          }
        } catch { /* skip malformed lines */ }
      }
      const last = lines[lines.length - 1];
      if (last.trim()) buffer.push(last);
    }

    // If no tool calls, yield done and return
    if (!toolCalls || toolCalls.length === 0) {
      yield { role: 'assistant', content: '' };
      return;
    }

    // Execute tool calls and add results to messages
    currentMessages.push({ role: 'assistant', content: msgContent || null, tool_calls: toolCalls });
    for (const tc of toolCalls) {
      const result = executeToolCall(tc);
      currentMessages.push({ role: 'tool', content: result, tool_calls: undefined as any });
    }
  }
}

export class ForzaAIProvider implements AIProviderInterface {
  readonly name = 'forza-ai' as const;
  private baseUrl = 'http://127.0.0.1:11434';
  private _available = false;

  constructor() {
    this.checkConnection().then(ok => { this._available = ok; }).catch(() => { this._available = false; });
  }

  get model(): string {
    return getStoredModel();
  }

  set model(val: string) {
    if (typeof window !== 'undefined') {
      try { localStorage.setItem(STORAGE_KEY, val); } catch { /* ignore */ }
    }
  }

  isAvailable(): boolean {
    return this._available;
  }

  async checkConnection(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/api/tags`, {
        method: 'GET',
        signal: AbortSignal.timeout(3000),
      });
      if (!response.ok) return false;
      const data = await response.json();
      return (data.models || []).length > 0;
    } catch {
      return false;
    }
  }

  async complete(request: AICompletionRequest): Promise<AICompletionResponse> {
    const context = buildEnterpriseContext();
    const systemPrompt = request.systemPrompt || buildSystemPrompt(context);
    let fullResponse = '';
    for await (const chunk of chatCompletion(this.baseUrl, this.model, buildChatMessages(request, systemPrompt))) {
      if (chunk.content) fullResponse += chunk.content;
    }
    return { content: fullResponse.trim() };
  }

  async *completeStream(request: AICompletionRequest): AsyncGenerator<StreamChunk> {
    const context = buildEnterpriseContext();
    const systemPrompt = request.systemPrompt || buildSystemPrompt(context);
    try {
      for await (const chunk of chatCompletion(this.baseUrl, this.model, buildChatMessages(request, systemPrompt))) {
        if (chunk.content) {
          yield { type: 'text', content: chunk.content };
        }
      }
      yield { type: 'done', content: '' };
    } catch (error: any) {
      logger.error('Forza AI streaming error', { error: error.message });
      yield { type: 'error', content: 'Forza AI n\'est pas disponible. Vérifiez que le service est lancé.' };
    }
  }
}
