import { localDatabase } from '@/lib/database';

const TABLE = 'calendar_events';

export interface CalendarEvent {
  id: string;
  title: string;
  description: string;
  start_date: string;
  end_date: string;
  all_day: boolean;
  type: 'reunion' | 'rendez_vous' | 'tache' | 'rappel' | 'conges' | 'autre';
  participants: string[];
  creator_id: string;
  color?: string;
  created_at: string;
  updated_at: string;
}

export function getEvents(startDate?: string, endDate?: string): CalendarEvent[] {
  let events = localDatabase.getTable(TABLE) as CalendarEvent[];
  if (startDate) events = events.filter(e => e.end_date >= startDate);
  if (endDate) events = events.filter(e => e.start_date <= endDate);
  return events.sort((a, b) => a.start_date.localeCompare(b.start_date));
}

export function createEvent(data: Partial<CalendarEvent>): CalendarEvent {
  const ev = {
    ...data,
    id: `evt-${Date.now()}`,
    type: data.type || 'autre',
    participants: data.participants || [],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  } as CalendarEvent;
  return localDatabase.insert(TABLE, ev as any) as CalendarEvent;
}

export function updateEvent(id: string, changes: Partial<CalendarEvent>): CalendarEvent | null {
  return localDatabase.update(TABLE, id, { ...changes, updated_at: new Date().toISOString() }) as unknown as CalendarEvent;
}

export function deleteEvent(id: string): boolean {
  return localDatabase.delete(TABLE, id);
}

export function getEventsForDate(date: string): CalendarEvent[] {
  return getEvents().filter(e => e.start_date.startsWith(date.split('T')[0]));
}

export function getUpcomingEvents(days: number = 7): CalendarEvent[] {
  const now = new Date();
  const future = new Date(now.getTime() + days * 86400000);
  return getEvents(now.toISOString(), future.toISOString()).slice(0, 20);
}
