import { z } from 'zod';

export const ProductSchema = z.object({
  id: z.string().min(1),
  sku: z.string().optional().or(z.literal('')),
  name: z.string().min(1, 'Nom requis'),
  category: z.string().optional().or(z.literal('')),
  price: z.number().min(0, 'Prix >= 0'),
  tvaRate: z.number().min(0).max(1),
  quantity: z.number().int().min(0).optional(),
  stock: z.number().int().min(0).optional(),
  stock_min: z.number().int().min(0).optional(),
  imageUrl: z.string().optional().or(z.literal('')),
  description: z.string().optional().or(z.literal('')),
  company_id: z.string().optional(),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
});

export const StockMovementSchema = z.object({
  id: z.string().min(1),
  product_id: z.string().min(1, 'Produit requis'),
  type: z.enum(['entrée', 'sortie', 'ajustement', 'inventaire']),
  quantity: z.number().int({ message: 'Quantité entière requise' }),
  quantity_before: z.number().int(),
  quantity_after: z.number().int(),
  reason: z.string().optional().or(z.literal('')),
  reference: z.string().optional().or(z.literal('')),
  user_id: z.string().optional(),
  company_id: z.string().optional(),
  created_at: z.string().optional(),
});

export function validateProduct(data: unknown): { success: boolean; data?: z.output<typeof ProductSchema>; error?: string } {
  const result = ProductSchema.safeParse(data);
  if (result.success) return { success: true, data: result.data };
  return { success: false, error: result.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ') };
}

export function validateStockMovement(data: unknown): { success: boolean; data?: z.output<typeof StockMovementSchema>; error?: string } {
  const result = StockMovementSchema.safeParse(data);
  if (result.success) return { success: true, data: result.data };
  return { success: false, error: result.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ') };
}
