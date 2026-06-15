'use client';

import { useState, useEffect } from 'react';
import { getPasswordPolicy, savePasswordPolicy, validatePassword, type PasswordPolicy } from '@/lib/session-manager';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Shield, Key, CheckCircle2, XCircle, Save } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export function PolitiqueMDP() {
  const [policy, setPolicy] = useState<PasswordPolicy>(getPasswordPolicy());
  const [testPassword, setTestPassword] = useState('');
  const [testResult, setTestResult] = useState<{ valid: boolean; errors: string[] } | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    setPolicy(getPasswordPolicy());
  }, []);

  const handleSave = () => {
    const ok = savePasswordPolicy(policy);
    if (ok) {
      toast({ title: 'Politique sauvegardée', description: 'La politique de mots de passe a été mise à jour' });
    }
  };

  const handleTest = () => {
    if (!testPassword) return;
    setTestResult(validatePassword(testPassword));
  };

  return (
    <div className="space-y-6">
      <Card className="border-primary/10">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl font-headline">
            <Shield className="h-5 w-5 text-primary" />
            Politique de mots de passe
          </CardTitle>
          <CardDescription>Configurez les règles de sécurité pour les mots de passe</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <h3 className="font-semibold text-sm">Règles de complexité</h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label>Longueur minimale</Label>
                  <Input
                    type="number"
                    value={policy.minLength}
                    onChange={e => setPolicy({ ...policy, minLength: parseInt(e.target.value) || 8 })}
                    className="w-20"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label>Majuscule requise</Label>
                  <Switch checked={policy.requireUppercase} onCheckedChange={v => setPolicy({ ...policy, requireUppercase: v })} />
                </div>
                <div className="flex items-center justify-between">
                  <Label>Minuscule requise</Label>
                  <Switch checked={policy.requireLowercase} onCheckedChange={v => setPolicy({ ...policy, requireLowercase: v })} />
                </div>
                <div className="flex items-center justify-between">
                  <Label>Chiffre requis</Label>
                  <Switch checked={policy.requireNumbers} onCheckedChange={v => setPolicy({ ...policy, requireNumbers: v })} />
                </div>
                <div className="flex items-center justify-between">
                  <Label>Caractère spécial requis</Label>
                  <Switch checked={policy.requireSpecialChars} onCheckedChange={v => setPolicy({ ...policy, requireSpecialChars: v })} />
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="font-semibold text-sm">Durée et verrouillage</h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label>Expiration (jours)</Label>
                  <Input
                    type="number"
                    value={policy.maxAgeDays}
                    onChange={e => setPolicy({ ...policy, maxAgeDays: parseInt(e.target.value) || 90 })}
                    className="w-20"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label>Historique (nb. mots de passe)</Label>
                  <Input
                    type="number"
                    value={policy.historySize}
                    onChange={e => setPolicy({ ...policy, historySize: parseInt(e.target.value) || 5 })}
                    className="w-20"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label>Tentatives avant verrouillage</Label>
                  <Input
                    type="number"
                    value={policy.lockoutThreshold}
                    onChange={e => setPolicy({ ...policy, lockoutThreshold: parseInt(e.target.value) || 5 })}
                    className="w-20"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label>Durée de verrouillage (min)</Label>
                  <Input
                    type="number"
                    value={policy.lockoutDurationMinutes}
                    onChange={e => setPolicy({ ...policy, lockoutDurationMinutes: parseInt(e.target.value) || 30 })}
                    className="w-20"
                  />
                </div>
              </div>
            </div>
          </div>

          <Button onClick={handleSave}>
            <Save className="h-4 w-4 mr-2" /> Sauvegarder la politique
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Key className="h-4 w-4" />
            Testeur de mot de passe
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              type="password"
              value={testPassword}
              onChange={e => setTestPassword(e.target.value)}
              placeholder="Tapez un mot de passe pour le tester"
              className="max-w-md"
            />
            <Button variant="outline" onClick={handleTest}>Tester</Button>
          </div>
          {testResult && (
            <div className="space-y-2">
              {testResult.valid ? (
                <Badge variant="default" className="bg-green-500">
                  <CheckCircle2 className="h-3 w-3 mr-1" /> Mot de passe valide
                </Badge>
              ) : (
                <div className="space-y-1">
                  <Badge variant="destructive">
                    <XCircle className="h-3 w-3 mr-1" /> Mot de passe invalide
                  </Badge>
                  <ul className="text-xs text-muted-foreground space-y-1">
                    {testResult.errors.map((e, i) => (
                      <li key={i} className="flex items-center gap-1">
                        <XCircle className="h-3 w-3 text-destructive" /> {e}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
