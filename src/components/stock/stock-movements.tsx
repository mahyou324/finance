
'use client';

import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowUpCircle, ArrowDownCircle } from 'lucide-react';
import { localDatabase } from '@/lib/database';
import { Pagination } from '@/components/ui/pagination';

interface StockMovement {
  id: string;
  product_id: string;
  product_name: string;
  movement_type: 'in' | 'out' | 'adjustment';
  quantity: number;
  unit_price?: number;
  reference?: string;
  notes?: string;
  user_id: string;
  company_id: string;
  created_at: string;
}

const typeLabels: Record<string, string> = {
  in: 'Entrée',
  out: 'Sortie',
  adjustment: 'Ajustement',
};

const typeVariant = (type: string): 'default' | 'secondary' | 'destructive' | 'outline' => {
  switch (type) {
    case 'in': return 'default';
    case 'out': return 'destructive';
    case 'adjustment': return 'outline';
    default: return 'secondary';
  }
};

export function StockMovements() {
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [filterType, setFilterType] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  useEffect(() => {
    const data = localDatabase.getTable('stock_movements') as StockMovement[];
    setMovements(data.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()));
  }, []);

  const filtered = useMemo(() => {
    return movements.filter(m => {
      if (filterType !== 'all' && m.movement_type !== filterType) return false;
      if (search && !m.product_name.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [movements, filterType, search]);

  const totalPages = Math.ceil(filtered.length / pageSize);
  const paginatedItems = filtered.slice((page - 1) * pageSize, page * pageSize);
  useEffect(() => { setPage(1); }, [search, filterType]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>Mouvements de Stock</CardTitle>
          <CardDescription>Historique de toutes les entrées et sorties de stock.</CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <Input placeholder="Rechercher..." value={search} onChange={e => setSearch(e.target.value)} className="w-48" />
          <Select value={filterType} onValueChange={setFilterType}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Filtrer" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous</SelectItem>
              <SelectItem value="in">Entrées</SelectItem>
              <SelectItem value="out">Sorties</SelectItem>
              <SelectItem value="adjustment">Ajustements</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Produit</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="text-right">Quantité</TableHead>
              <TableHead>Référence</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground py-8">Aucun mouvement trouvé.</TableCell>
              </TableRow>
            ) : (
              paginatedItems.map(m => (
                <TableRow key={m.id}>
                  <TableCell>{new Date(m.created_at).toLocaleDateString('fr-FR')}</TableCell>
                  <TableCell className="font-medium">{m.product_name}</TableCell>
                  <TableCell>
                    <Badge variant={typeVariant(m.movement_type)}>{typeLabels[m.movement_type] || m.movement_type}</Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono">
                    <span className={`inline-flex items-center gap-1 ${m.movement_type === 'in' ? 'text-green-600' : 'text-red-600'}`}>
                      {m.movement_type === 'in' ? <ArrowUpCircle className="h-4 w-4" /> : <ArrowDownCircle className="h-4 w-4" />}
                      {m.movement_type === 'in' ? `+${m.quantity}` : `-${m.quantity}`}
                    </span>
                  </TableCell>
                  <TableCell>{m.reference || '-'}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <Pagination currentPage={page} totalPages={totalPages} totalItems={filtered.length} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={s => { setPageSize(s); setPage(1); }} />
      </CardContent>
    </Card>
  );
}
