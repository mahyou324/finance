'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { notificationEngine } from '@/lib/notification-engine';
import type { AppNotification } from '@/lib/notification-engine';
import { Bell, BellRing, CheckCheck, Info, AlertTriangle, AlertCircle, CheckCircle2, X } from 'lucide-react';

const typeIcons = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  error: AlertCircle,
};

const typeColors = {
  info: 'text-blue-500',
  success: 'text-green-500',
  warning: 'text-amber-500',
  error: 'text-destructive',
};

export function NotificationBell() {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [open, setOpen] = useState(false);

  const refresh = useCallback(() => {
    setNotifications(notificationEngine.getAll());
  }, []);

  useEffect(() => {
    refresh();
    const handler = () => refresh();
    window.addEventListener('forsa-notification', handler);
    window.addEventListener('forsa-db-changed', handler);
    return () => {
      window.removeEventListener('forsa-notification', handler);
      window.removeEventListener('forsa-db-changed', handler);
    };
  }, [refresh]);

  const unread = notifications.filter(n => !n.read).length;

  const timeAgo = (ts: number) => {
    const diff = Date.now() - ts;
    if (diff < 60000) return 'à l\'instant';
    if (diff < 3600000) return `il y a ${Math.floor(diff / 60000)} min`;
    if (diff < 86400000) return `il y a ${Math.floor(diff / 3600000)}h`;
    return new Date(ts).toLocaleDateString('fr-FR');
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative touch-target" aria-label="Notifications">
          {unread > 0 ? <BellRing className="h-5 w-5" /> : <Bell className="h-5 w-5" />}
          {unread > 0 && (
            <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 sm:w-96 p-0" align="end">
        <div className="flex items-center justify-between px-4 py-3">
          <h3 className="font-semibold">Notifications</h3>
          {unread > 0 && (
            <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => { notificationEngine.markAllRead(); refresh(); }}>
              <CheckCheck className="mr-1 h-3 w-3" />
              Tout lire
            </Button>
          )}
        </div>
        <Separator />
        {notifications.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8 text-muted-foreground">
            <Bell className="h-8 w-8" />
            <p className="text-sm">Aucune notification</p>
          </div>
        ) : (
          <ScrollArea className="max-h-96">
            <div className="py-1">
              {notifications.slice(0, 50).map((n) => {
                const Icon = typeIcons[n.type];
                return (
                  <div
                    key={n.id}
                    className={`flex gap-3 px-4 py-3 transition-colors hover:bg-muted/50 ${!n.read ? 'bg-muted/20' : ''}`}
                  >
                    <div className={`mt-0.5 shrink-0 ${typeColors[n.type]}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className={`text-sm ${!n.read ? 'font-medium' : ''}`}>{n.title}</p>
                        <button
                          onClick={() => { notificationEngine.remove(n.id); refresh(); }}
                          className="shrink-0 text-muted-foreground hover:text-foreground"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2">{n.message}</p>
                      <div className="mt-1 flex items-center gap-2">
                        <span className="text-[10px] text-muted-foreground">{timeAgo(n.createdAt)}</span>
                        <Badge variant="outline" className="text-[9px] px-1 py-0">{n.category}</Badge>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </ScrollArea>
        )}
        <Separator />
        <div className="px-4 py-2">
          <Button variant="ghost" size="sm" className="w-full text-xs" onClick={() => { notificationEngine.clearAll(); refresh(); }}>
            Tout effacer
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
