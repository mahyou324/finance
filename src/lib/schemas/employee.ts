import { z } from 'zod';

export const EmployeeSchema = z.object({
  id: z.string().min(1, 'ID requis'),
  employee_number: z.string().min(1, 'Matricule requis').optional(),
  first_name: z.string().min(1, 'Prénom requis').max(100),
  last_name: z.string().min(1, 'Nom requis').max(100),
  email: z.string().email('Email invalide').optional().or(z.literal('')),
  phone: z.string().max(20).optional().or(z.literal('')),
  address: z.string().max(500).optional().or(z.literal('')),
  position: z.string().max(200).optional().or(z.literal('')),
  department: z.string().max(200).optional().or(z.literal('')),
  hire_date: z.string().optional().or(z.literal('')),
  salary: z.number().min(0, 'Salaire >= 0').optional(),
  status: z.enum(['active', 'inactive', 'suspended', 'resigned']).optional(),
  company_id: z.string().optional(),
  nss: z.string().max(50).optional().or(z.literal('')),
  category: z.string().max(100).optional().or(z.literal('')),
  birth_date: z.string().optional().or(z.literal('')),
  birth_place: z.string().max(200).optional().or(z.literal('')),
  nationality: z.string().max(100).optional().or(z.literal('')),
  family_situation: z.string().max(50).optional().or(z.literal('')),
  children_count: z.number().int().min(0).optional(),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
});

export type EmployeeInput = z.input<typeof EmployeeSchema>;
export type EmployeeOutput = z.output<typeof EmployeeSchema>;

export function validateEmployee(data: unknown): { success: boolean; data?: EmployeeOutput; error?: string } {
  const result = EmployeeSchema.safeParse(data);
  if (result.success) return { success: true, data: result.data };
  return { success: false, error: result.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ') };
}
