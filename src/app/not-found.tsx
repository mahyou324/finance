import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-8">
      <div className="text-center space-y-4">
        <h1 className="text-6xl font-bold text-muted-foreground">404</h1>
        <h2 className="text-xl font-semibold">Page non trouv&eacute;e</h2>
        <p className="text-muted-foreground max-w-md">
          La page que vous recherchez n&apos;existe pas ou a &eacute;t&eacute; d&eacute;plac&eacute;e.
        </p>
        <Button asChild variant="default">
          <Link href="/dashboard">Tableau de bord</Link>
        </Button>
      </div>
    </div>
  );
}
