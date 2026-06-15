'use client';

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { getChannels, createChannel, getMessages, sendMessage, markAsRead, getUnreadCount } from '@/lib/messagerie';
import type { MessageChannel, Message } from '@/lib/messagerie';
import { Send, Plus, X, MessageSquare, Users, Hash, Circle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { localDatabase } from '@/lib/database';

export default function MessageriePage() {
  const { toast } = useToast();
  const [channels, setChannels] = useState<MessageChannel[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [activeChannel, setActiveChannel] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMsg, setNewMsg] = useState('');
  const [showNewChannel, setShowNewChannel] = useState(false);
  const [channelForm, setChannelForm] = useState({ name: '', members: [] as string[] });
  const scrollRef = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    const user = localStorage.getItem('forsa_session');
    if (user) {
      try {
        const parsed = JSON.parse(user);
        const users = localDatabase.getTable('users') as any[];
        const found = users.find((u: any) => u.id === parsed.userId);
        if (found) setCurrentUser(found);
      } catch {}
    }
    setEmployees(localDatabase.getTable('employees') as any[]);
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!currentUser) return;
    const allChannels = getChannels(currentUser.id || currentUser.email);
    setChannels(allChannels);
    if (allChannels.length > 0 && !activeChannel) setActiveChannel(allChannels[0].id);
  }, [currentUser, activeChannel]);

  useEffect(() => {
    if (!activeChannel) return;
    setMessages(getMessages(activeChannel));
    if (currentUser) markAsRead(activeChannel, currentUser.id || currentUser.email);
  }, [activeChannel, currentUser]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  useEffect(() => {
    const handler = () => { if (activeChannel) setMessages(getMessages(activeChannel)); };
    window.addEventListener('forsa-new-message', handler);
    return () => window.removeEventListener('forsa-new-message', handler);
  }, [activeChannel]);

  const handleSend = () => {
    if (!newMsg.trim() || !activeChannel || !currentUser) return;
    sendMessage({
      channel_id: activeChannel,
      sender_id: currentUser.id || currentUser.email,
      sender_name: `${currentUser.first_name || ''} ${currentUser.last_name || ''}`.trim() || currentUser.email,
      content: newMsg.trim(),
    });
    setNewMsg('');
    setMessages(getMessages(activeChannel));
  };

  const handleCreateChannel = () => {
    if (!channelForm.name) { toast({ title: 'Nom requis', variant: 'destructive' }); return; }
    const members = [currentUser?.id || currentUser?.email || '', ...channelForm.members];
    const ch = createChannel({ name: channelForm.name, type: channelForm.members.length === 1 ? 'direct' : 'groupe', members });
    setShowNewChannel(false);
    setChannelForm({ name: '', members: [] });
    setActiveChannel(ch.id);
    const allChannels = currentUser ? getChannels(currentUser.id || currentUser.email) : [];
    setChannels(allChannels);
    toast({ title: 'Salon créé' });
  };

  const activeChannelData = useMemo(() => channels.find(c => c.id === activeChannel), [channels, activeChannel]);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold font-headline">Messagerie</h1>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 h-[calc(100vh-200px)]">
        <Card className="lg:col-span-1 flex flex-col">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Salons</CardTitle>
              <Button size="sm" variant="ghost" onClick={() => setShowNewChannel(true)}><Plus className="h-4 w-4" /></Button>
            </div>
          </CardHeader>
          <CardContent className="flex-1 p-2">
            {showNewChannel && (
              <div className="space-y-2 p-2 border-b mb-2">
                <Input value={channelForm.name} onChange={e => setChannelForm(f => ({ ...f, name: e.target.value }))} placeholder="Nom du salon" />
                <Button size="sm" className="w-full" onClick={handleCreateChannel}>Créer</Button>
              </div>
            )}
            <ScrollArea className="h-full">
              <div className="space-y-1">
                {channels.map(ch => {
                  const unread = currentUser ? getUnreadCount(ch.id, currentUser.id || currentUser.email) : 0;
                  return (
                    <div key={ch.id} className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer text-sm hover:bg-muted/50 transition-colors ${activeChannel === ch.id ? 'bg-muted font-medium' : ''}`}
                      onClick={() => setActiveChannel(ch.id)}>
                      {ch.type === 'direct' ? <Circle className="h-3 w-3 text-green-500" /> : <Hash className="h-3 w-3" />}
                      <span className="flex-1 truncate">{ch.name}</span>
                      {unread > 0 && <Badge className="h-5 min-w-[20px] text-[10px]">{unread}</Badge>}
                    </div>
                  );
                })}
                {channels.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">Aucun salon</p>}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3 flex flex-col">
          {activeChannelData ? (
            <>
              <CardHeader className="pb-2 border-b">
                <CardTitle className="text-base flex items-center gap-2">
                  {activeChannelData.type === 'direct' ? <Circle className="h-4 w-4 text-green-500" /> : <Hash className="h-4 w-4" />}
                  {activeChannelData.name}
                  <span className="text-xs text-muted-foreground font-normal">{activeChannelData.members.length} membres</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col p-0">
                <ScrollArea ref={scrollRef} className="flex-1 p-4">
                  <div className="space-y-3">
                    {messages.map(msg => {
                      const isMe = msg.sender_id === (currentUser?.id || currentUser?.email);
                      return (
                        <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                          <div className={`max-w-[80%] rounded-2xl px-4 py-2 ${isMe ? 'bg-primary text-primary-foreground rounded-br-md' : 'bg-muted rounded-bl-md'}`}>
                            {!isMe && <p className="text-xs font-medium mb-0.5 opacity-70">{msg.sender_name}</p>}
                            <p className="text-sm">{msg.content}</p>
                            <p className="text-[10px] mt-1 opacity-60 text-right">{new Date(msg.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</p>
                          </div>
                        </div>
                      );
                    })}
                    {messages.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">Aucun message. Commencez la conversation !</p>}
                  </div>
                </ScrollArea>
                <div className="p-4 border-t flex gap-2">
                  <Input value={newMsg} onChange={e => setNewMsg(e.target.value)} placeholder="Écrivez un message..." className="flex-1"
                    onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }} />
                  <Button onClick={handleSend} disabled={!newMsg.trim()}><Send className="h-4 w-4" /></Button>
                </div>
              </CardContent>
            </>
          ) : (
            <div className="flex items-center justify-center h-full text-muted-foreground">
              <div className="text-center">
                <MessageSquare className="h-12 w-12 mx-auto mb-4 opacity-30" />
                <p>Sélectionnez un salon ou créez-en un nouveau</p>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
