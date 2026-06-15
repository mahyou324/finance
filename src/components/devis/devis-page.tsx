'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { getQuotes, createQuote, convertQuoteToInvoice } from '@/lib/devis';
import type { Quote } from '@/lib/devis';
import { Plus, Search, FileText, FileCheck, X, ArrowRight } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { localDatabase } from '@/lib/database';

const statusColors: Record<string, string> = { brouillon: 'bg-gray-500', envoye: 'bg-blue-500', accepte: 'bg-green-500', refuse: 'bg-red-500', converti: 'bg-purple-500' };

export default function DevisPage() {
  const { toast } = useToast();
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ client_id: '', client_name: '', notes: '', valid_until: '', items: [] as { product_id: string; product_name: string; qty: number; price: number }[] });

  const load = useCallback(() => {
    setQuotes(getQuotes());
    setClients(localDatabase.getTable('clients') as any[]);
    setProducts(localDatabase.getTable('products') as any[]);
  }, []);

  useEffect(() => { load(); }, [load]);

  const filteredQuotes = useMemo(() => {
    return quotes.filter(q => !search || q.ref.toLowerCase().includes(search) || q.client_name?.toLowerCase().includes(search));
  }, [quotes, search]);

  const handleConvert = (id: string) => {
    const invId = convertQuoteToInvoice(id);
    if (invId) { toast({ title: 'Devis converti en facture' }); load(); }
    else toast({ title: 'Le devis doit être accepté', variant: 'destructive' });
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold font-headline">Devis</h1>
        <Button onClick={() => setShowForm(true)}><Plus className="mr-2 h-4 w-4" />Nouveau devis</Button>
      </div>
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input className="pl-10" placeholder="Rechercher..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {showForm && (
        <Card><CardHeader><CardTitle className="flex items-center justify-between">Nouveau devis <Button variant="ghost" size="icon" onClick={() => setShowForm(false)}><X className="h-4 w-4" /></Button></CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium">Client</label>
              <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.client_id} onChange={e => {
                const c = clients.find(cl => cl.id === e.target.value);
                setForm(f => ({ ...f, client_id: e.target.value, client_name: c?.name || '' }));
              }}>
                <option value="">Sélectionner...</option>
                {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium">Valide jusqu'au</label>
              <Input type="date" value={form.valid_until} onChange={e => setForm(f => ({ ...f, valid_until: e.target.value }))} />
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between"><span className="text-sm font-medium">Articles</span>
              <Button size="sm" variant="outline" onClick={() => setForm(f => ({ ...f, items: [...f.items, { product_id: '', product_name: '', qty: 1, price: 0 }] }))}>+ Ajouter</Button>
            </div>
            {form.items.map((item, i) => (
              <div key={i} className="flex gap-2 items-center">
                <select className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm" value={item.product_id} onChange={e => {
                  const p = products.find(p => p.id === e.target.value);
                  const items = [...form.items]; items[i] = { ...items[i], product_id: e.target.value, product_name: p?.name || '', price: p?.price || 0 };
                  setForm(f => ({ ...f, items }));
                }}>
                  <option value="">Produit...</option>
                  {products.map(p => <option key={p.id} value={p.id}>{p.name} - {p.price} DZD</option>)}
                </select>
                <Input type="number" className="w-20" value={item.qty} onChange={e => { const items = [...form.items]; items[i].qty = Number(e.target.value); setForm(f => ({ ...f, items })); }} />
                <Input type="number" className="w-24" value={item.price} onChange={e => { const items = [...form.items]; items[i].price = Number(e.target.value); setForm(f => ({ ...f, items })); }} />
                <Button size="sm" variant="ghost" onClick={() => setForm(f => ({ ...f, items: f.items.filter((_, j) => j !== i) }))}><X className="h-3 w-3" /></Button>
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowForm(false)}>Annuler</Button>
            <Button onClick={() => {
              createQuote(form); setShowForm(false); setForm({ client_id: '', client_name: '', notes: '', valid_until: '', items: [] }); load();
              toast({ title: 'Devis créé' });
            }}>Créer le devis</Button>
          </div>
        </CardContent></Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredQuotes.map(quote => (
          <Card key={quote.id}><CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-medium">{quote.ref}</span>
              <Badge className={`${statusColors[quote.status]} text-white`}>{quote.status}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">{quote.client_name} · {quote.items?.length || 0} articles</p>
            <p className="text-lg font-bold">{quote.total.toLocaleString()} DZD</p>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="flex-1" onClick={() => {
                const newStatus = prompt('Nouveau statut (envoye/accepte/refuse):');
                if (newStatus && ['envoye', 'accepte', 'refuse'].includes(newStatus)) {
                  localDatabase.update('quotes', quote.id, { status: newStatus, updated_at: new Date().toISOString() } as any);
                  load();
                }
              }}><FileText className="mr-1 h-3 w-3" />Changer statut</Button>
              {quote.status === 'accepte' && (
                <Button size="sm" onClick={() => handleConvert(quote.id)}>
                  <ArrowRight className="mr-1 h-3 w-3" />Facturer
                </Button>
              )}
            </div>
          </CardContent></Card>
        ))}
      </div>
    </div>
  );
}
