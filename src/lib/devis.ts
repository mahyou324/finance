import { localDatabase } from './database';

const TABLE = 'quotes';

export interface Quote {
  id: string; ref: string; client_id: string; client_name: string;
  status: 'brouillon' | 'envoye' | 'accepte' | 'refuse' | 'converti';
  items: { product_id: string; product_name: string; qty: number; price: number }[];
  total: number; tax: number; notes: string; valid_until?: string;
  invoice_id?: string;
  created_at: string; updated_at: string;
}

export function getQuotes(): Quote[] {
  return localDatabase.getTable(TABLE) as Quote[];
}

export function createQuote(data: Partial<Quote>): Quote {
  const ref = `DEVIS-${Date.now().toString(36).toUpperCase()}`;
  const total = (data.items || []).reduce((a, i) => a + i.qty * i.price, 0);
  const q = { ...data, id: `quote-${Date.now()}`, ref, status: 'brouillon', total, tax: total * 0.19, created_at: new Date().toISOString(), updated_at: new Date().toISOString() } as Quote;
  return localDatabase.insert(TABLE, q as any) as Quote;
}

export function convertQuoteToInvoice(quoteId: string): string | null {
  const quote = localDatabase.findById(TABLE, quoteId) as Quote | null;
  if (!quote || quote.status !== 'accepte') return null;
  const invoice = {
    id: `inv-${Date.now()}`,
    invoice_number: `FACT-${Date.now().toString(36).toUpperCase()}`,
    client_id: quote.client_id, client_name: quote.client_name,
    status: 'brouillon', items: quote.items,
    total_ht: quote.total, total_tva: quote.tax, total_ttc: quote.total + quote.tax,
    notes: `Issu du devis ${quote.ref}`,
    created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  };
  const created = localDatabase.insert('invoices', invoice as any);
  localDatabase.update(TABLE, quoteId, { status: 'converti', invoice_id: created.id, updated_at: new Date().toISOString() });
  return created.id;
}
