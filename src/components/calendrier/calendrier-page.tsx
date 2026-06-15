'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { getEvents, createEvent, updateEvent, deleteEvent, getEventsForDate } from '@/lib/calendrier';
import type { CalendarEvent } from '@/lib/calendrier';
import { Plus, X, ChevronLeft, ChevronRight, Calendar as CalendarIcon, Clock, Users, Trash2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { localDatabase } from '@/lib/database';

const MONTHS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const DAYS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
const TYPE_COLORS: Record<string, string> = { reunion: 'bg-blue-500', rendez_vous: 'bg-purple-500', tache: 'bg-amber-500', rappel: 'bg-rose-500', conges: 'bg-emerald-500', autre: 'bg-gray-500' };

export default function CalendrierPage() {
  const { toast } = useToast();
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editEvent, setEditEvent] = useState<CalendarEvent | null>(null);
  const [form, setForm] = useState({ title: '', description: '', start_date: '', end_date: '', all_day: false, type: 'reunion' as string, participants: [] as string[], color: '' });

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date().toISOString().split('T')[0];

  const load = useCallback(() => {
    setEvents(getEvents());
    setEmployees(localDatabase.getTable('employees') as any[]);
  }, []);

  useEffect(() => { load(); }, [load]);

  const dayEvents = useMemo(() => selectedDate ? events.filter(e => e.start_date.startsWith(selectedDate)) : [], [selectedDate, events]);

  const handleDayClick = (day: number) => {
    const date = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    setSelectedDate(date === selectedDate ? null : date);
    setShowForm(false);
    setEditEvent(null);
  };

  const handleCreate = () => {
    if (!form.title || !form.start_date) { toast({ title: 'Titre et date requis', variant: 'destructive' }); return; }
    const data = { ...form, participants: form.participants.filter(Boolean), type: form.type as CalendarEvent['type'] };
    if (editEvent) {
      updateEvent(editEvent.id, data);
      toast({ title: 'Événement modifié' });
    } else {
      createEvent(data);
      toast({ title: 'Événement créé' });
    }
    setShowForm(false); setEditEvent(null);
    setForm({ title: '', description: '', start_date: '', end_date: '', all_day: false, type: 'reunion', participants: [], color: '' });
    load();
  };

  const handleEdit = (ev: CalendarEvent) => {
    setEditEvent(ev);
    setForm({ title: ev.title, description: ev.description || '', start_date: ev.start_date.slice(0, 16), end_date: ev.end_date ? ev.end_date.slice(0, 16) : '', all_day: ev.all_day, type: ev.type, participants: ev.participants || [], color: ev.color || '' });
    setShowForm(true);
  };

  const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));

  const days = useMemo(() => {
    const d: (number | null)[] = [];
    for (let i = 0; i < firstDay; i++) d.push(null);
    for (let i = 1; i <= daysInMonth; i++) d.push(i);
    return d;
  }, [firstDay, daysInMonth]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold font-headline">Calendrier</h1>
        <Button onClick={() => { setEditEvent(null); setForm({ title: '', description: '', start_date: new Date().toISOString().slice(0, 16), end_date: '', all_day: false, type: 'reunion', participants: [], color: '' }); setShowForm(true); }}>
          <Plus className="mr-2 h-4 w-4" />Nouvel événement
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <Button variant="ghost" size="icon" onClick={prevMonth}><ChevronLeft className="h-5 w-5" /></Button>
                <CardTitle className="text-xl">{MONTHS[month]} {year}</CardTitle>
                <Button variant="ghost" size="icon" onClick={nextMonth}><ChevronRight className="h-5 w-5" /></Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-7 gap-px bg-muted rounded-lg overflow-hidden">
                {DAYS.map(d => <div key={d} className="bg-background p-2 text-center text-xs font-medium text-muted-foreground">{d}</div>)}
                {days.map((day, i) => {
                  if (!day) return <div key={`e-${i}`} className="bg-background min-h-[80px]" />;
                  const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                  const dayEvts = events.filter(e => e.start_date.startsWith(dateStr));
                  const isToday = dateStr === today;
                  const isSelected = dateStr === selectedDate;
                  return (
                    <div key={day} className={`bg-background min-h-[80px] p-1 cursor-pointer hover:bg-muted/50 transition-colors ${isSelected ? 'ring-2 ring-primary ring-inset' : ''} ${isToday ? 'bg-primary/5' : ''}`}
                      onClick={() => handleDayClick(day)}>
                      <span className={`inline-flex items-center justify-center w-6 h-6 text-xs rounded-full ${isToday ? 'bg-primary text-primary-foreground font-bold' : ''}`}>{day}</span>
                      <div className="space-y-0.5 mt-1">
                        {dayEvts.slice(0, 2).map(ev => (
                          <div key={ev.id} className={`h-1.5 rounded-full ${TYPE_COLORS[ev.type] || 'bg-gray-400'}`} title={ev.title} />
                        ))}
                        {dayEvts.length > 2 && <span className="text-[10px] text-muted-foreground">+{dayEvts.length - 2}</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          {showForm && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between text-base">
                  {editEvent ? 'Modifier' : 'Nouvel événement'}
                  <Button variant="ghost" size="icon" onClick={() => { setShowForm(false); setEditEvent(null); }}><X className="h-4 w-4" /></Button>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Titre" />
                <div className="grid grid-cols-2 gap-2">
                  <Input type="datetime-local" value={form.start_date} onChange={e => setForm(f => ({ ...f, start_date: e.target.value }))} />
                  <Input type="datetime-local" value={form.end_date} onChange={e => setForm(f => ({ ...f, end_date: e.target.value }))} />
                </div>
                <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))}>
                  <option value="reunion">Réunion</option>
                  <option value="rendez_vous">Rendez-vous</option>
                  <option value="tache">Tâche</option>
                  <option value="rappel">Rappel</option>
                  <option value="conges">Congés</option>
                  <option value="autre">Autre</option>
                </select>
                <div className="flex items-center gap-2">
                  <input type="checkbox" id="all_day" checked={form.all_day} onChange={e => setForm(f => ({ ...f, all_day: e.target.checked }))} />
                  <label htmlFor="all_day" className="text-sm">Toute la journée</label>
                </div>
                <textarea className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm min-h-[60px]" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Description..." />
                <Button className="w-full" onClick={handleCreate}>{editEvent ? 'Modifier' : 'Créer'}</Button>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">
                {selectedDate ? new Date(selectedDate).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) : 'Événements'}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {dayEvents.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">Aucun événement</p>}
              {dayEvents.map(ev => (
                <div key={ev.id} className="flex items-start gap-3 p-2 rounded-lg hover:bg-muted/50 cursor-pointer group" onClick={() => handleEdit(ev)}>
                  <div className={`w-2 h-full min-h-[40px] rounded-full ${TYPE_COLORS[ev.type] || 'bg-gray-400'}`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{ev.title}</p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {ev.all_day ? 'Toute la journée' : new Date(ev.start_date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                    </p>
                    {ev.participants?.length > 0 && (
                      <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                        <Users className="h-3 w-3" />{ev.participants.length} participant(s)
                      </p>
                    )}
                  </div>
                  <Button variant="ghost" size="icon" className="h-6 w-6 opacity-0 group-hover:opacity-100" onClick={e => { e.stopPropagation(); deleteEvent(ev.id); load(); toast({ title: 'Événement supprimé' }); }}>
                    <Trash2 className="h-3 w-3 text-destructive" />
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
