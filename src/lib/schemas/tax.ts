import { z } from 'zod';
import { TAX_CONFIG } from '@/lib/config';

export const TaxSchema = z.object({
  id: z.string().min(1),
  declaration_type: z.enum(['tva', 'irg', 'ibs', 'das', 'g50', 'cnas']),
  period: z.string().min(1, 'Période requise'),
  month: z.number().int().min(1).max(12).optional(),
  year: z.number().int().min(2020).max(2100),
  amount_due: z.number().min(0),
  amount_paid: z.number().min(0).optional(),
  status: z.enum(['à_déclarer', 'déclarée', 'payée', 'en_retard']),
  due_date: z.string().min(1),
  paid_at: z.string().optional(),
  notes: z.string().optional().or(z.literal('')),
  company_id: z.string().optional(),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
});

export const TVADeclarationSchema = z.object({
  period: z.string(),
  ca_ht: z.number().min(0),
  tva_collectee: z.number().min(0),
  tva_deductible: z.number().min(0),
  tva_due: z.number(),
  taux_standard: z.literal(TAX_CONFIG.tva.standard),
  taux_reduit: z.literal(TAX_CONFIG.tva.reduced),
});

export const IRGBracketSchema = z.object({
  min: z.number().min(0),
  max: z.number(),
  rate: z.number().min(0).max(1),
});

export function validateTaxDeclaration(data: unknown): { success: boolean; data?: any; error?: string } {
  const result = TaxSchema.safeParse(data);
  if (result.success) return { success: true, data: result.data };
  return { success: false, error: result.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ') };
}
