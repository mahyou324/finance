'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { aiService } from '@/ai/service';
import { agents, getAgentsByKeyword, type AgentId } from '@/ai/agents';
import type { AIMessage } from '@/ai/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2, Bot, Send, X, Minimize2, Maximize2, Sparkles } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/LanguageContext';

interface ChatEntry {
  role: 'user' | 'ai';
  content: string;
  agentId?: AgentId;
  isWelcome?: boolean;
}

export function AIFloatingAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [startingAgent, setStartingAgent] = useState<AgentId | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const { language } = useLanguage();

  useEffect(() => {
    aiService.setLanguage(language);
  }, [language]);

  useEffect(() => {
    if (isOpen && messages.length === 0) {
      setMessages([{
        role: 'ai',
        content: `👋 **ForsaAI** à votre service !\n\nPosez-moi une question sur votre entreprise : finances, RH, stocks, investissements...`,
        isWelcome: true,
      }]);
    }
  }, [isOpen]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = useCallback(async (text?: string) => {
    const msg = text || input;
    if (!msg.trim()) return;

    const userMsg: ChatEntry = { role: 'user', content: msg };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    const aiMessages: AIMessage[] = messages
      .filter(m => !m.isWelcome)
      .map(m => ({ role: m.role === 'ai' ? 'assistant' : 'user', content: m.content }));
    aiMessages.push({ role: 'user', content: msg });

    const agentMatch = getAgentsByKeyword(msg);
    const agentId = agentMatch[0]?.id;
    if (agentId) setStartingAgent(agentId);

    try {
      const provider = (aiService as any).getProvider();
      if (provider?.completeStream) {
        const streamMsg: ChatEntry = { role: 'ai', content: '', agentId };
        setMessages(prev => [...prev, streamMsg]);
        let accumulated = '';
        const request = { messages: aiMessages };
        for await (const chunk of provider.completeStream(request)) {
          if (chunk.type === 'text') {
            accumulated += chunk.content;
            setMessages(prev => {
              const updated = [...prev];
              updated[updated.length - 1] = { ...updated[updated.length - 1], content: accumulated };
              return updated;
            });
          } else if (chunk.type === 'done') {
            break;
          } else if (chunk.type === 'error') {
            throw new Error(chunk.content);
          }
        }
      } else {
        const response = await aiService.chat(aiMessages);
        setMessages(prev => [...prev, {
          role: 'ai',
          content: response,
          agentId,
        }]);
      }
    } catch {
      setMessages(prev => [...prev, {
        role: 'ai',
        content: language === 'ar'
          ? 'عذراً، حدث خطأ. الرجاء المحاولة مرة أخرى.'
          : 'Désolé, une erreur est survenue. Veuillez réessayer.',
      }]);
    } finally {
      setLoading(false);
      setStartingAgent(null);
    }
  }, [input, messages, language]);

  if (!isOpen) {
    return (
      <Button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 h-14 w-14 rounded-full shadow-2xl z-50 bg-primary hover:bg-primary/90 animate-bounce-slow group"
      >
        <Bot className="h-6 w-6 group-hover:scale-110 transition-transform" />
      </Button>
    );
  }

  return (
    <Card className={`fixed right-6 z-50 shadow-2xl border-primary/20 transition-all duration-300 ${isMinimized ? 'bottom-6 w-72 h-12' : 'bottom-6 w-80 sm:w-96 h-[520px]'}`}>
      <CardHeader className={`p-3 border-b flex flex-row items-center justify-between bg-primary/5 ${isMinimized ? 'rounded-lg' : 'rounded-t-lg'}`}>
        <div className="flex items-center gap-2 cursor-pointer" onClick={() => setIsMinimized(!isMinimized)}>
          <div className="p-1.5 bg-primary/10 rounded-full">
            <Bot className="h-4 w-4 text-primary" />
          </div>
          <div>
            <p className="text-xs font-bold">ForsaAI</p>
            <p className="text-[9px] text-muted-foreground">{aiService.isRealAI() ? 'Gemini IA' : 'Mode Local'}</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setIsMinimized(!isMinimized)}>
            {isMinimized ? <Maximize2 className="h-3 w-3" /> : <Minimize2 className="h-3 w-3" />}
          </Button>
          <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive hover:text-destructive" onClick={() => setIsOpen(false)}>
            <X className="h-3 w-3" />
          </Button>
        </div>
      </CardHeader>

      {!isMinimized && (
        <>
          <CardContent className="flex-1 overflow-y-auto p-3 space-y-3 h-[380px]">
            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[90%] rounded-2xl p-2.5 text-xs shadow-sm ${
                  msg.role === 'user'
                    ? 'bg-primary text-primary-foreground rounded-tr-none'
                    : 'bg-muted border rounded-tl-none'
                }`}>
                  {msg.agentId && msg.role === 'ai' && (
                    <div className="text-[8px] opacity-60 mb-1 font-medium">
                      {agents.find(a => a.id === msg.agentId)?.icon} Agent {agents.find(a => a.id === msg.agentId)?.name || msg.agentId}
                    </div>
                  )}
                  <div className="whitespace-pre-line leading-relaxed">
                    {msg.content.split('\n').map((line, j) => {
                      if (line.startsWith('## ')) return <h4 key={j} className="text-xs font-bold mt-1.5 mb-0.5">{line.replace('## ', '')}</h4>;
                      if (line.startsWith('### ')) return <h5 key={j} className="text-[11px] font-bold mt-1 mb-0.5">{line.replace('### ', '')}</h5>;
                      if (line.startsWith('- ')) return <li key={j} className="ml-3 list-disc text-[11px]">{line.replace('- ', '')}</li>;
                      if (line.startsWith('|')) return null;
                      if (line.trim() === '---') return <hr key={j} className="my-1.5 border-border/50" />;
                      return <p key={j} className={line.trim() === '' ? 'h-1' : 'text-[11px]'}>{line}</p>;
                    })}
                  </div>
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-muted border rounded-2xl rounded-tl-none p-2.5 flex items-center gap-2">
                  <Loader2 className="h-3 w-3 animate-spin text-primary" />
                  <span className="text-[11px]">
                    {startingAgent
                      ? `${agents.find(a => a.id === startingAgent)?.icon || '🤖'} ${agents.find(a => a.id === startingAgent)?.name || 'Réflexion'}...`
                      : language === 'ar' ? 'جاري التفكير...' : 'Réflexion...'}
                  </span>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </CardContent>

          <div className="p-3 border-t bg-background flex gap-2">
            <Input
              placeholder="Une question ?"
              className="h-9 rounded-xl text-xs"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSend()}
            />
            <Button size="icon" className="h-9 w-9 shrink-0 rounded-xl" onClick={() => handleSend()}>
              <Send className="h-3.5 w-3.5" />
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}
