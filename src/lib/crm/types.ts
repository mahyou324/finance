export interface Lead {
  id: string;
  name: string;
  company?: string;
  email?: string;
  phone?: string;
  stage: string;
  value: number;
  probability: number;
  source?: string;
  assigned_to?: string;
  notes?: string;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface PipelineStage {
  id: string;
  name: string;
  color: string;
  order: number;
  probability: number;
}

export const DEFAULT_STAGES: PipelineStage[] = [
  { id: 'nouveau', name: 'Nouveau', color: '#6366f1', order: 0, probability: 10 },
  { id: 'qualifie', name: 'Qualifié', color: '#8b5cf6', order: 1, probability: 25 },
  { id: 'proposition', name: 'Proposition', color: '#3b82f6', order: 2, probability: 50 },
  { id: 'negociation', name: 'Négociation', color: '#f59e0b', order: 3, probability: 75 },
  { id: 'gagne', name: 'Gagné', color: '#10b981', order: 4, probability: 100 },
  { id: 'perdu', name: 'Perdu', color: '#ef4444', order: 5, probability: 0 },
];
