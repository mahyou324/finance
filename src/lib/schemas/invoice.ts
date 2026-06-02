import { z } from 'zod';

export const InvoiceItemSchema = z.object({
  id: z.string().optional(),
  description: z.string().min(1, 'Description requise'),
  quantity: z.number().min(0.001, 'Quantité > 0'),
  unitPriceHT: z.number().min(0, 'Prix >= 0'),
  tvaRate: z.number().min(0).max(1, 'Taux TVA invalide'),
  totalHT: z.number().optional(),
  totalTVA: z.number().optional(),
});

export const InvoiceSchema = z.object({
  id: z.string().min(1),
  number: z.string().min(1, 'Numéro facture requis'),
  clientName: z.string().min(1, 'Client requis'),
  clientAddress: z.string().optional().or(z.literal('')),
  clientNif: z.string().optional().or(z.literal('')),
  clientRC: z.string().optional().or(z.literal('')),
  clientAI: z.string().optional().or(z.literal('')),
  clientIB: z.string().optional().or(z.literal('')),
  issueDate: z.string().min(1, 'Date requis'),
  dueDate: z.string().min(1, 'Date échéance requise'),
  totalHT: z.number().min(0),
  totalTVA: z.number().min(0),
  totalTTC: z.number().min(0),
  timbre: z.number().min(0).optional(),
  status: z.enum(['brouillon', 'émise', 'envoyée', 'payée', 'en_retard', 'annulée', 'impayée', 'due', 'en_attente']),
  type: z.enum(['vente', 'achat', 'devis', 'avoir']).optional(),
  items: z.array(InvoiceItemSchema).optional(),
  notes: z.string().optional().or(z.literal('')),
  company_id: z.string().optional(),
  client_id: z.string().optional(),
  supplier_id: z.string().optional(),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
});

export type InvoiceInput = z.input<typeof InvoiceSchema>;
export type InvoiceOutput = z.output<typeof InvoiceSchema>;

export function validateInvoice(data: unknown): { success: boolean; data?: InvoiceOutput; error?: string } {
  const result = InvoiceSchema.safeParse(data);
  if (result.success) return { success: true, data: result.data };
  return { success: false, error: result.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ') };
}
