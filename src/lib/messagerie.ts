import { localDatabase } from '@/lib/database';

const TABLE = 'messages';
const CHANNEL_TABLE = 'message_channels';

export interface MessageChannel {
  id: string; name: string; type: 'direct' | 'groupe';
  members: string[]; last_message?: string; last_message_at?: string;
  created_at: string;
}

export interface Message {
  id: string; channel_id: string; sender_id: string; sender_name: string;
  content: string; attachment_url?: string; read_by: string[];
  created_at: string;
}

export function getChannels(userId: string): MessageChannel[] {
  const channels = localDatabase.getTable(CHANNEL_TABLE) as MessageChannel[];
  return channels.filter(c => c.members.includes(userId));
}

export function createChannel(data: Partial<MessageChannel>): MessageChannel {
  const ch = { ...data, id: `chan-${Date.now()}`, members: data.members || [], created_at: new Date().toISOString() } as MessageChannel;
  return localDatabase.insert(CHANNEL_TABLE, ch as any) as MessageChannel;
}

export function getMessages(channelId: string): Message[] {
  const msgs = localDatabase.getTable(TABLE) as Message[];
  return msgs.filter(m => m.channel_id === channelId).sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export function sendMessage(data: Partial<Message>): Message {
  const msg = {
    ...data, id: `msg-${Date.now()}`,
    read_by: [data.sender_id || ''],
    created_at: new Date().toISOString(),
  } as Message;
  const result = localDatabase.insert(TABLE, msg as any) as Message;
  localDatabase.update(CHANNEL_TABLE, data.channel_id!, { last_message: data.content, last_message_at: result.created_at, updated_at: result.created_at } as any);
  window.dispatchEvent(new CustomEvent('forsa-new-message', { detail: { channelId: data.channel_id } }));
  return result;
}

export function getUnreadCount(channelId: string, userId: string): number {
  const msgs = getMessages(channelId);
  return msgs.filter(m => !m.read_by.includes(userId)).length;
}

export function markAsRead(channelId: string, userId: string): void {
  const msgs = getMessages(channelId);
  for (const msg of msgs) {
    if (!msg.read_by.includes(userId)) {
      msg.read_by.push(userId);
      localDatabase.update(TABLE, msg.id, { read_by: msg.read_by } as any);
    }
  }
}
