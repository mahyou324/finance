import { z } from 'zod';

export const JournalEntrySchema = z.object({
  id: z.string().min(1),
  entry_number: z.string().optional(),
  date: z.string().min(1, 'Date requise'),
  account: z.string().min(1, 'Compte requis'),
  account_label: z.string().optional(),
  label: z.string().min(1, 'Libellé requis'),
  debit: z.number().min(0, 'Débit >= 0').optional(),
  credit: z.number().min(0, 'Crédit >= 0').optional(),
  amount: z.number().min(0).optional(),
  type: z.enum(['achat', 'vente', 'banque', 'caisse', 'OD', 'paie', 'tva', 'amortissement']).optional(),
  reference: z.string().optional().or(z.literal('')),
  company_id: z.string().optional(),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
});

export const BalanceSchema = z.object({
  account: z.string().min(1),
  account_label: z.string().optional(),
  total_debit: z.number().min(0),
  total_credit: z.number().min(0),
  solde: z.number(),
});

export function validateJournalEntry(data: unknown): { success: boolean; data?: z.output<typeof JournalEntrySchema>; error?: string } {
  const result = JournalEntrySchema.safeParse(data);
  if (result.success) return { success: true, data: result.data };
  return { success: false, error: result.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ') };
}
