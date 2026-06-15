'use client';

import { ClientList } from '@/components/tiers/client-list';
import { SupplierList } from '@/components/tiers/supplier-list';

export default function TiersShell() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold font-headline">Tiers</h1>
      <ClientList />
      <SupplierList />
    </div>
  );
}
