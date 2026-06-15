'use client';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import SecuritePage from '@/components/securite/securite-page';
import { GestionSessions } from '@/components/securite/gestion-sessions';
import { PolitiqueMDP } from '@/components/securite/politique-mdp';
import { Shield, Smartphone, Key } from 'lucide-react';

export default function Page() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold font-headline">Sécurité</h1>
        <p className="text-sm text-muted-foreground mt-1">Audit, sessions, politique de mots de passe et sécurité avancée</p>
      </div>
      <Tabs defaultValue="general">
        <TabsList>
          <TabsTrigger value="general"><Shield className="mr-2 h-4 w-4" />Général</TabsTrigger>
          <TabsTrigger value="sessions"><Smartphone className="mr-2 h-4 w-4" />Sessions</TabsTrigger>
          <TabsTrigger value="password"><Key className="mr-2 h-4 w-4" />Mots de passe</TabsTrigger>
        </TabsList>
        <TabsContent value="general"><SecuritePage /></TabsContent>
        <TabsContent value="sessions"><GestionSessions /></TabsContent>
        <TabsContent value="password"><PolitiqueMDP /></TabsContent>
      </Tabs>
    </div>
  );
}
