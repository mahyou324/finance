import { z } from 'zod';
import { TAX_CONFIG } from '@/lib/config';

export const PayrollSchema = z.object({
  id: z.string().min(1),
  employee_id: z.string().min(1, 'Employé requis'),
  employee_name: z.string().min(1),
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2020).max(2100),
  salary_base: z.number().min(0, 'Salaire de base >= 0'),
  salary_imposable: z.number().min(0).optional(),
  irg: z.number().min(0).optional(),
  irg_rate: z.number().min(0).max(1).optional(),
  cnas_employee: z.number().min(0).optional(),
  cnas_employer: z.number().min(0).optional(),
  cnas_rate_employee: z.literal(TAX_CONFIG.cnas.employee).optional(),
  cnas_rate_employer: z.literal(TAX_CONFIG.cnas.employer).optional(),
  cacobatph: z.number().min(0).optional(),
  cacobatph_rate: z.literal(TAX_CONFIG.cacobatph).optional().or(z.number().min(0).max(1)),
  absences: z.number().min(0).optional(),
  absences_deduction: z.number().min(0).optional(),
  heures_sup: z.number().min(0).optional(),
  heures_sup_montant: z.number().min(0).optional(),
  primes: z.number().min(0).optional(),
  avance: z.number().min(0).optional(),
  net_a_payer: z.number().min(0).optional(),
  net_imposable: z.number().min(0).optional(),
  status: z.enum(['calculé', 'validé', 'payé', 'annulé']).optional(),
  company_id: z.string().optional(),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
});

export const PayrollBatchSchema = z.object({
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2020).max(2100),
  payslips: z.array(PayrollSchema).min(1, 'Au moins un bulletin'),
  total_masse: z.number().min(0),
  total_irg: z.number().min(0),
  total_cnas: z.number().min(0),
  total_net: z.number().min(0),
  processed_at: z.string(),
});

export type PayrollInput = z.input<typeof PayrollSchema>;
export type PayrollOutput = z.output<typeof PayrollSchema>;

export function validatePayroll(data: unknown): { success: boolean; data?: PayrollOutput; error?: string } {
  const result = PayrollSchema.safeParse(data);
  if (result.success) return { success: true, data: result.data };
  return { success: false, error: result.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ') };
}
