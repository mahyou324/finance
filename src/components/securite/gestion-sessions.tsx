'use client';

import { useState, useEffect } from 'react';
import { getActiveSessions, terminateSession, terminateAllOtherSessions, getSecurityDashboard, type SessionInfo, type PasswordPolicy } from '@/lib/session-manager';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Smartphone, Monitor, Smartphone as Tablet, XCircle, ShieldAlert, Activity, LogOut } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export function GestionSessions() {
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [dashboard, setDashboard] = useState<ReturnType<typeof getSecurityDashboard> | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    setSessions(getActiveSessions());
    setDashboard(getSecurityDashboard());
  }, []);

  const handleTerminate = (sessionId: string) => {
    const ok = terminateSession(sessionId);
    if (ok) {
      toast({ title: 'Session terminée' });
      setSessions(getActiveSessions());
    }
  };

  const handleTerminateAll = () => {
    const current = sessions.find(s => s.isCurrent);
    if (!current) return;
    const ok = terminateAllOtherSessions(current.id);
    if (ok) {
      toast({ title: 'Autres sessions terminées', description: 'Toutes les sessions sauf celle-ci ont été déconnectées' });
      setSessions(getActiveSessions());
    }
  };

  const deviceIcon = (os: string) => {
    if (os.includes('Windows') || os.includes('macOS') || os.includes('Linux')) return <Monitor className="h-4 w-4" />;
    if (os.includes('Android') || os.includes('iOS')) return <Smartphone className="h-4 w-4" />;
    return <Monitor className="h-4 w-4" />;
  };

  return (
    <div className="space-y-6">
      {dashboard && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="bg-muted/30 p-4 text-center">
            <Activity className="h-5 w-5 mx-auto mb-1 text-primary" />
            <p className="text-2xl font-bold">{dashboard.sessionsActives}</p>
            <p className="text-xs text-muted-foreground">Sessions actives</p>
          </Card>
          <Card className="bg-muted/30 p-4 text-center">
            <ShieldAlert className="h-5 w-5 mx-auto mb-1 text-orange-500" />
            <p className="text-2xl font-bold">{dashboard.tentativesEchouees}</p>
            <p className="text-xs text-muted-foreground">Tentatives échouées (24h)</p>
          </Card>
          <Card className="bg-muted/30 p-4 text-center">
            <LogOut className="h-5 w-5 mx-auto mb-1 text-green-500" />
            <p className="text-2xl font-bold">{dashboard.tentativesReussies}</p>
            <p className="text-xs text-muted-foreground">Connexions réussies (24h)</p>
          </Card>
          <Card className="bg-muted/30 p-4 text-center">
            <XCircle className="h-5 w-5 mx-auto mb-1 text-destructive" />
            <p className="text-2xl font-bold">{dashboard.comptesBloques}</p>
            <p className="text-xs text-muted-foreground">Comptes bloqués</p>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-sm font-semibold">Sessions actives</CardTitle>
            <CardDescription>{sessions.length} session(s) active(s)</CardDescription>
          </div>
          {sessions.length > 1 && (
            <Button variant="destructive" size="sm" onClick={handleTerminateAll}>
              <XCircle className="h-4 w-4 mr-1" /> Déconnecter les autres
            </Button>
          )}
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Appareil</TableHead>
                <TableHead>Utilisateur</TableHead>
                <TableHead>Navigateur</TableHead>
                <TableHead>OS</TableHead>
                <TableHead>Connexion</TableHead>
                <TableHead>Expire</TableHead>
                <TableHead className="w-20"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sessions.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="flex items-center gap-2">
                    {deviceIcon(s.os)}
                    <span className="text-xs">{s.isCurrent ? 'Cet appareil' : s.device.slice(0, 20)}</span>
                  </TableCell>
                  <TableCell className="text-xs">{s.userName}</TableCell>
                  <TableCell className="text-xs">{s.browser}</TableCell>
                  <TableCell className="text-xs">{s.os}</TableCell>
                  <TableCell className="text-xs">{new Date(s.createdAt).toLocaleDateString('fr-FR')}</TableCell>
                  <TableCell className="text-xs">
                    {new Date(s.expiresAt) > new Date() ? (
                      <Badge variant="default" className="text-xs">Active</Badge>
                    ) : (
                      <Badge variant="destructive" className="text-xs">Expirée</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {!s.isCurrent && (
                      <Button variant="ghost" size="sm" onClick={() => handleTerminate(s.id)}>
                        <XCircle className="h-3 w-3 text-destructive" />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {sessions.length === 0 && (
                <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">Aucune session active</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
