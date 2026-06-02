import { z } from 'zod';

export const AuditEntrySchema = z.object({
  id: z.string(),
  userId: z.string(),
  userName: z.string(),
  action: z.enum(['create', 'update', 'delete', 'login', 'logout', 'export', 'import', 'backup', 'restore', 'settings_change']),
  tableName: z.string(),
  recordId: z.string(),
  changes: z.record(z.object({ from: z.any(), to: z.any() })).optional(),
  ipAddress: z.string().optional(),
  createdAt: z.string(),
});

export const FraudAlertSchema = z.object({
  ruleId: z.string(),
  ruleName: z.string(),
  severity: z.enum(['low', 'medium', 'high', 'critical']),
  category: z.string(),
  message: z.string(),
  details: z.any(),
  score: z.number().int().min(0).max(100),
  timestamp: z.string(),
  acknowledged: z.boolean(),
});

export const APITokenSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(100),
  token: z.string(),
  permissions: z.array(z.enum(['read', 'write', 'admin'])),
  lastUsed: z.string().optional(),
  createdAt: z.string(),
  expiresAt: z.string().optional(),
  isActive: z.boolean(),
});

export const WebhookSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(100),
  url: z.string().url('URL invalide'),
  events: z.array(z.string()).min(1, 'Au moins un événement'),
  secret: z.string(),
  lastTriggered: z.string().optional(),
  createdAt: z.string(),
  isActive: z.boolean(),
});

export const GEDDocumentSchema = z.object({
  id: z.string(),
  title: z.string().min(1).max(200),
  category: z.enum(['facture', 'devis', 'bon_commande', 'contrat', 'bulletin_paie', 'declaration_fiscale', 'rapport', 'courrier', 'pv_reunion', 'autre']),
  fileName: z.string(),
  fileType: z.string(),
  fileSize: z.number().int().max(10485760, 'Max 10MB'),
  dataUri: z.string().min(1),
  uploaderId: z.string(),
  uploaderName: z.string(),
  referenceId: z.string().optional(),
  referenceTable: z.string().optional(),
  tags: z.array(z.string()),
  ocrText: z.string().optional(),
  ocrConfidence: z.number().min(0).max(1).optional(),
  notes: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
