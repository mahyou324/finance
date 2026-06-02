'use client';

import { useState, useTransition, useEffect, useRef } from 'react';
import { aiService } from '@/ai/service';
import { buildEnterpriseContext, getFinancialSummary } from '@/ai/config';
import type { EnterpriseContext } from '@/ai/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2, Lightbulb, TrendingUp, DollarSign, Zap, Rocket, BrainCircuit, Upload, Brain, Send, Image, FileText, Trash2, CheckCircle2, ChevronRight } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { useToast } from '@/hooks/use-toast';

interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
  files?: {
    name: string;
    type: string;
    url: string;
  }[];
}

export function StrategicAdvisor() {
  const [isPending, startTransition] = useTransition();
  const [context, setContext] = useState<EnterpriseContext | null>(null);
  const [analysisResult, setAnalysisResult] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [uploadedFiles, setUploadedFiles] = useState<{ name: string; type: string; url: string }[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const ctx = buildEnterpriseContext();
      setContext(ctx);
    }
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  const handleAnalyze = () => {
    const ctx = context || buildEnterpriseContext();
    startTransition(async () => {
      try {
        const result = await aiService.chat(
          [{ role: 'user', content: `Analyse complète de l'entreprise ${ctx.companyName}. Donne un diagnostic stratégique détaillé avec recommandations prioritaires basées sur les données réelles.` }]
        );
        setAnalysisResult(result);
        toast({
          title: 'Analyse Terminée',
          description: 'L\'IA a analysé les données de votre entreprise.',
        });
      } catch {
        toast({
          title: 'Erreur',
          description: 'L\'analyse a échoué. Veuillez réessayer.',
          variant: 'destructive',
        });
      }
    });
  };

  const handleSendMessage = async (textToSend?: string) => {
    const messageText = textToSend || chatInput;
    if (!messageText.trim() && uploadedFiles.length === 0) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: messageText,
      timestamp: new Date().toISOString(),
      files: uploadedFiles.length > 0 ? uploadedFiles : undefined
    };

    const updatedHistory = [...chatMessages, userMsg];
    setChatMessages(updatedHistory);
    setChatInput('');
    setUploadedFiles([]);
    setChatLoading(true);

    try {
      const aiMessages = updatedHistory
        .filter(m => m.sender !== 'ai')
        .map(m => ({ role: 'user' as const, content: m.text }));

      const aiResponseText = await aiService.chat(aiMessages);

      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        sender: 'ai',
        text: aiResponseText,
        timestamp: new Date().toISOString()
      };
      setChatMessages(prev => [...prev, aiMsg]);
    } catch {
      setChatMessages(prev => [...prev, {
        id: `ai-${Date.now()}`,
        sender: 'ai',
        text: 'Désolé, une erreur est survenue lors de l\'analyse. Veuillez réessayer.',
        timestamp: new Date().toISOString()
      }]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    const newFile = {
      name: file.name,
      type: file.type,
      url: URL.createObjectURL(file)
    };

    setUploadedFiles(prev => [...prev, newFile]);
    toast({
      title: 'Fichier Chargé',
      description: `"${file.name}" est prêt à être envoyé pour analyse IA.`,
    });
  };

  const handleClearHistory = () => {
    setChatMessages([]);
    toast({
      title: 'Historique Effacé',
      description: 'La conversation a été réinitialisée.',
    });
  };

  return (
    <div className="space-y-6">
      {context && (
        <Card className="border-primary/20 bg-gradient-to-r from-background via-primary/5 to-background overflow-hidden">
          <div className="p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-primary/10 rounded-xl text-primary">
                <BrainCircuit className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-foreground">IA Diagnostic Actif</h3>
                <p className="text-xs text-muted-foreground">Données synchronisées automatiquement</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Badge variant="outline" className="bg-background/80 py-1 px-2.5 font-medium border-primary/15">
                🏢 {context.companyName} ({context.sector})
              </Badge>
              <Badge variant="outline" className="bg-background/80 py-1 px-2.5 font-medium border-primary/15">
                👥 {context.employeeCount} employés
              </Badge>
              <Badge variant="outline" className="bg-background/80 py-1 px-2.5 font-medium border-primary/15">
                📦 {context.totalProducts} produits ({context.lowStockCount} alertes)
              </Badge>
              <Badge variant="outline" className="bg-background/80 py-1 px-2.5 font-medium border-primary/15">
                📊 CA: {context.totalRevenue.toLocaleString()} DA
              </Badge>
            </div>
          </div>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-6">
          <Card className="h-full border-primary/10">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-xl font-headline">
                <Rocket className="h-5 w-5 text-primary" />
                Analyse Stratégique
              </CardTitle>
              <CardDescription>
                Analyse complète de votre entreprise basée sur les données réelles.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!analysisResult && !isPending && (
                <div className="text-center py-12 space-y-4 border border-dashed rounded-xl p-6 bg-muted/20">
                  <Lightbulb className="h-10 w-10 text-yellow-500 mx-auto animate-bounce" />
                  <p className="text-sm text-muted-foreground">Analysez vos données pour obtenir des recommandations stratégiques.</p>
                  <Button onClick={handleAnalyze} className="w-full py-5 rounded-xl shadow-md font-semibold">
                    Lancer l'Analyse IA
                  </Button>
                </div>
              )}

              {isPending && (
                <div className="flex flex-col items-center justify-center py-16 space-y-4">
                  <Loader2 className="h-10 w-10 animate-spin text-primary" />
                  <p className="text-sm text-muted-foreground animate-pulse font-medium">Analyse des données en cours...</p>
                </div>
              )}

              {analysisResult && (
                <div className="space-y-4 max-h-[600px] overflow-y-auto pr-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Analyse IA</span>
                    <Button variant="ghost" size="sm" onClick={() => setAnalysisResult(null)} className="text-xs">Réinitialiser</Button>
                  </div>
                  <div className="prose prose-sm max-w-none whitespace-pre-line text-sm">
                    {analysisResult}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-7">
          <Card className="h-[680px] flex flex-col border-primary/10 overflow-hidden bg-background">
            <CardHeader className="border-b bg-muted/10 p-4 flex flex-row justify-between items-center">
              <div>
                <CardTitle className="text-lg font-bold flex items-center gap-2">
                  <BrainCircuit className="h-5 w-5 text-primary" />
                  Chat IA & Consultation
                </CardTitle>
                <CardDescription className="text-xs">
                  Posez des questions sur le stock, les finances, les RH ou envoyez un document.
                </CardDescription>
              </div>
              <Button variant="ghost" size="icon" onClick={handleClearHistory} title="Effacer l'historique" className="text-muted-foreground hover:text-destructive">
                <Trash2 className="h-4 w-4" />
              </Button>
            </CardHeader>

            <div className="px-4 py-2 border-b bg-muted/5 flex gap-2 overflow-x-auto whitespace-nowrap">
              <Button variant="outline" size="sm" className="h-7 text-[10px] rounded-full" onClick={() => handleSendMessage('Analyser le Stock')}>
                📦 Analyser le Stock
              </Button>
              <Button variant="outline" size="sm" className="h-7 text-[10px] rounded-full" onClick={() => handleSendMessage('Rapport Masse Salariale')}>
                👥 Analyser la Paie & RH
              </Button>
              <Button variant="outline" size="sm" className="h-7 text-[10px] rounded-full" onClick={() => handleSendMessage('Diagnostic Financier')}>
                📊 Analyser les Finances
              </Button>
              <Button variant="outline" size="sm" className="h-7 text-[10px] rounded-full" onClick={() => handleSendMessage('Comment automatiser les processus ?')}>
                ⚡ Automatiser
              </Button>
            </div>

            <CardContent className="flex-1 overflow-y-auto p-4 space-y-4 bg-gradient-to-b from-background to-muted/10">
              {chatMessages.length === 0 && (
                <div className="text-center py-12 text-muted-foreground">
                  <BrainCircuit className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">Posez une question sur votre entreprise</p>
                </div>
              )}
              {chatMessages.map((msg) => (
                <div key={msg.id} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] rounded-2xl p-3.5 text-xs shadow-sm ${
                    msg.sender === 'user'
                      ? 'bg-primary text-primary-foreground rounded-tr-none'
                      : 'bg-muted border border-border rounded-tl-none text-foreground'
                  }`}>
                    {msg.files && msg.files.map((file, idx) => (
                      <div key={idx} className="mb-2 p-2 bg-background/25 rounded-lg border border-white/10 flex items-center gap-2">
                        {file.type.startsWith('image/') ? (
                          <div className="relative h-12 w-12 rounded overflow-hidden border bg-background/50 flex-shrink-0">
                            <img src={file.url} alt={file.name} className="object-cover h-full w-full" />
                          </div>
                        ) : (
                          <FileText className="h-8 w-8 text-primary-foreground/80 shrink-0" />
                        )}
                        <div className="overflow-hidden">
                          <p className="font-bold truncate text-[10px]">{file.name}</p>
                          <p className="text-[8px] opacity-75">{file.type.split('/')[1]?.toUpperCase() || 'FILE'}</p>
                        </div>
                      </div>
                    ))}

                    <div className="whitespace-pre-line leading-relaxed leading-5">
                      {msg.text}
                    </div>
                    <span className="text-[8px] opacity-60 mt-1.5 block text-right">
                      {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>
              ))}

              {chatLoading && (
                <div className="flex justify-start">
                  <div className="bg-muted border rounded-2xl rounded-tl-none p-4 flex items-center gap-2 text-xs">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    <span>Analyse en cours...</span>
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </CardContent>

            {uploadedFiles.length > 0 && (
              <div className="p-3 border-t bg-muted/40 flex flex-wrap items-center gap-2">
                {uploadedFiles.map((file, idx) => (
                  <div key={idx} className="flex items-center gap-2 text-xs bg-background rounded-lg px-2 py-1 border">
                    {file.type.startsWith('image/') ? <Image className="h-3 w-3 text-primary" /> : <FileText className="h-3 w-3 text-primary" />}
                    <span className="font-medium truncate max-w-[120px]">{file.name}</span>
                    <Button variant="ghost" size="sm" className="h-5 w-5 p-0" onClick={() => setUploadedFiles(prev => prev.filter((_, i) => i !== idx))}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
              </div>
            )}

            <CardFooter className="p-3 border-t bg-background flex gap-2">
              <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
                onChange={handleFileUpload}
                multiple
              />
              <Button
                variant="outline"
                size="icon"
                className="h-10 w-10 shrink-0 rounded-xl"
                onClick={() => fileInputRef.current?.click()}
                title="Ajouter un document ou une photo"
              >
                <Upload className="h-4 w-4" />
              </Button>
              <Input
                placeholder="Écrivez votre message..."
                className="flex-1 h-10 rounded-xl"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
              />
              <Button onClick={() => handleSendMessage()} size="icon" className="h-10 w-10 shrink-0 rounded-xl">
                <Send className="h-4 w-4" />
              </Button>
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  );
}
