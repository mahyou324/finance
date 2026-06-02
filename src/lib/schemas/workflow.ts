import { z } from 'zod';

export const WorkflowRequestSchema = z.object({
  id: z.string().min(1),
  module: z.enum(['conges', 'absence', 'achat', 'facture', 'depense', 'embauche', 'prime', 'avance_salaire', 'devis']),
  title: z.string().min(1, 'Titre requis').max(200),
  description: z.string().max(2000).optional().or(z.literal('')),
  requesterId: z.string().min(1),
  requesterName: z.string().min(1),
  amount: z.number().min(0).optional(),
  currency: z.string().optional(),
  referenceId: z.string().optional(),
  referenceTable: z.string().optional(),
  status: z.enum(['brouillon', 'en_attente', 'valide_n1', 'valide_n2', 'valide_n3', 'approuve', 'rejete', 'annule']),
  currentLevel: z.number().int().min(1),
  maxLevel: z.number().int().min(1),
  steps: z.array(z.object({
    level: z.number().int().min(1),
    label: z.string(),
    approverRole: z.string(),
    approvedAt: z.string().optional(),
    approvedBy: z.string().optional(),
    approvedByName: z.string().optional(),
    comment: z.string().optional(),
  })),
  createdAt: z.string(),
  updatedAt: z.string(),
  attachments: z.array(z.string()).optional(),
});

export const NotificationSchema = z.object({
  id: z.string(),
  userId: z.string(),
  title: z.string().max(200),
  message: z.string().max(1000),
  requestId: z.string().optional(),
  type: z.enum(['approval', 'info', 'urgent']),
  read: z.boolean(),
  createdAt: z.string(),
});

export function validateWorkflowRequest(data: unknown): { success: boolean; data?: z.output<typeof WorkflowRequestSchema>; error?: string } {
  const result = WorkflowRequestSchema.safeParse(data);
  if (result.success) return { success: true, data: result.data };
  return { success: false, error: result.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ') };
}
