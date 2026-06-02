'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { notificationEngine, type NotificationPreferences } from '@/lib/notification-engine';
import { Bell, BellRing, Volume2, Monitor, Smartphone, BadgeIcon, CheckCircle2, XCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const CATEGORY_LABELS: Record<string, { label: string; desc: string }> = {
  paie: { label: 'Paie', desc: 'Bulletins de paie, déclarations CNAS, IRG' },
  facture: { label: 'Facture', desc: 'Création, échéances, rappels de paiement' },
  stock: { label: 'Stock', desc: 'Alertes de stock bas, mouvements' },
  securite: { label: 'Sécurité', desc: 'Connexions suspectes, alertes anti-fraude' },
  systeme: { label: 'Système', desc: 'Mises à jour, sauvegardes, sync' },
  echeance: { label: 'Échéances', desc: 'Rappels d\'échéances fiscales, contrats' },
};

export function NotificationSettings() {
  const { toast } = useToast();
  const [prefs, setPrefs] = useState<NotificationPreferences>(notificationEngine.getPreferences());
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unavailable'>('default');

  useEffect(() => {
    setNotifPerm(typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unavailable');
    notificationEngine.getPushSubscription().then(sub => setPushSubscribed(!!sub));
    const handler = () => {
      setPrefs(notificationEngine.getPreferences());
    };
    window.addEventListener('forsa-notification-prefs-changed', handler);
    return () => window.removeEventListener('forsa-notification-prefs-changed', handler);
  }, []);

  const updatePref = (key: keyof NotificationPreferences, value: boolean) => {
    const updated = { ...prefs, [key]: value };
    setPrefs(updated);
    notificationEngine.savePreferences(updated);
  };

  const toggleCategory = (cat: string, value: boolean) => {
    const updated = { ...prefs, categories: { ...prefs.categories, [cat]: value } };
    setPrefs(updated);
    notificationEngine.savePreferences(updated);
  };

  const handleRequestPermission = () => {
    notificationEngine.requestPermission();
    setTimeout(() => {
      setNotifPerm(typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unavailable');
    }, 500);
  };

  const handleTogglePush = async () => {
    setPushLoading(true);
    try {
      if (pushSubscribed) {
        const ok = await notificationEngine.unsubscribeFromPush();
        if (ok) setPushSubscribed(false);
        toast({ title: ok ? 'Push désactivé' : 'Erreur', variant: ok ? 'default' : 'destructive' });
      } else {
        const ok = await notificationEngine.subscribeToPush();
        if (ok) setPushSubscribed(true);
        toast({ title: ok ? 'Push activé' : 'Push non disponible', variant: ok ? 'default' : 'destructive' });
      }
    } finally { setPushLoading(false); }
  };

  const stats = notificationEngine.getAll();
  const unread = stats.filter(n => !n.read).length;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle>Notifications & PWA</CardTitle><CardDescription>Configure les alertes et notifications push</CardDescription></CardHeader>
        <CardContent className="space-y-6">
          {/* Stats */}
          <div className="flex gap-4">
            <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-muted/30">
              <BellRing className="h-4 w-4 text-primary" />
              <span className="text-sm">{stats.length} notifications</span>
            </div>
            <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-muted/30">
              <Bell className="h-4 w-4 text-amber-500" />
              <span className="text-sm">{unread} non lues</span>
            </div>
          </div>

          <Separator />

          {/* Desktop Notifications */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold">Notifications de bureau</h3>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Monitor className="h-4 w-4 text-muted-foreground" />
                <Label>Notifications desktop</Label>
              </div>
              <Switch checked={prefs.desktop} onCheckedChange={v => updatePref('desktop', v)} />
            </div>
            {notifPerm === 'default' && prefs.desktop && (
              <Button size="sm" variant="outline" onClick={handleRequestPermission}>
                Autoriser les notifications
              </Button>
            )}
            {notifPerm === 'denied' && (
              <p className="text-xs text-destructive">Notifications bloquées — mets à jour les permissions dans ton navigateur</p>
            )}
            {notifPerm === 'granted' && (
              <p className="text-xs text-green-600 flex items-center gap-1"><CheckCircle2 className="h-3 w-3" /> Permissions accordées</p>
            )}
          </div>

          <Separator />

          {/* Sound */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Volume2 className="h-4 w-4 text-muted-foreground" />
              <Label>Son de notification</Label>
            </div>
            <Switch checked={prefs.sound} onCheckedChange={v => updatePref('sound', v)} />
          </div>

          {/* Badge */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BadgeIcon className="h-4 w-4 text-muted-foreground" />
              <Label>Badge compteur</Label>
            </div>
            <Switch checked={prefs.badge} onCheckedChange={v => updatePref('badge', v)} />
          </div>

          <Separator />

          {/* Push notifications */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold">Notifications push</h3>
            <p className="text-xs text-muted-foreground">Reçois des notifications même quand l&apos;application est fermée.</p>
            <div className="flex items-center gap-3">
              <Button size="sm" variant={pushSubscribed ? 'destructive' : 'default'} onClick={handleTogglePush} disabled={pushLoading}>
                <Smartphone className="mr-2 h-4 w-4" />
                {pushLoading ? '...' : pushSubscribed ? 'Désactiver le push' : 'Activer le push'}
              </Button>
              {pushSubscribed && <Badge variant="default" className="text-xs">Push actif</Badge>}
            </div>
          </div>

          <Separator />

          {/* Category toggles */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold">Catégories de notifications</h3>
            {Object.entries(CATEGORY_LABELS).map(([key, { label, desc }]) => (
              <div key={key} className="flex items-center justify-between py-1.5">
                <div>
                  <Label className="text-sm">{label}</Label>
                  <p className="text-xs text-muted-foreground">{desc}</p>
                </div>
                <Switch checked={prefs.categories[key] ?? true} onCheckedChange={v => toggleCategory(key, v)} />
              </div>
            ))}
          </div>

          <Separator />

          {/* Clear all */}
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => { notificationEngine.markAllRead(); toast({ title: 'Toutes lues' }); }}>
              <CheckCircle2 className="mr-2 h-4 w-4" />Tout marquer lu
            </Button>
            <Button variant="outline" size="sm" onClick={() => { notificationEngine.clearAll(); toast({ title: 'Notifications effacées' }); }}>
              <XCircle className="mr-2 h-4 w-4" />Tout effacer
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
