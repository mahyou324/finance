'use client';

import { Button } from '@/components/ui/button';
import { WifiOff } from 'lucide-react';

export default function OfflinePage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-8 text-center">
      <div className="mb-6 rounded-full bg-primary/10 p-6">
        <WifiOff className="h-16 w-16 text-primary" />
      </div>
      <h1 className="mb-3 text-3xl font-bold">Hors ligne</h1>
      <p className="mb-8 max-w-md text-muted-foreground">
        Forsa Finance fonctionne principalement hors ligne, mais certaines ressources
        doivent être chargées une première fois. Vérifie ta connexion et réessaie.
      </p>
      <Button onClick={() => window.location.reload()}>
        Réessayer
      </Button>
    </div>
  );
}
