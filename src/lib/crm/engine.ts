import { localDatabase } from '@/lib/database';
import type { Lead, PipelineStage, DEFAULT_STAGES } from './types';

const TABLE = 'crm_leads';
const STAGES_TABLE = 'crm_stages';

export function getStages(): PipelineStage[] {
  const stored = localDatabase.getTable(STAGES_TABLE) as PipelineStage[];
  if (stored.length === 0) {
    const { DEFAULT_STAGES } = require('./types');
    return DEFAULT_STAGES;
  }
  return stored.sort((a, b) => a.order - b.order);
}

export function saveStages(stages: PipelineStage[]): void {
  stages.forEach(s => localDatabase.insert(STAGES_TABLE, s as any));
}

export function getLeads(stage?: string): Lead[] {
  const leads = localDatabase.getTable(TABLE) as Lead[];
  return stage ? leads.filter(l => l.stage === stage) : leads;
}

export function createLead(data: Partial<Lead>): Lead {
  const { DEFAULT_STAGES } = require('./types');
  const lead: Lead = {
    id: `lead-${Date.now()}`,
    name: data.name || '',
    company: data.company || '',
    email: data.email || '',
    phone: data.phone || '',
    stage: data.stage || DEFAULT_STAGES[0].id,
    value: data.value || 0,
    probability: data.probability || 10,
    source: data.source || '',
    assigned_to: data.assigned_to || '',
    notes: data.notes || '',
    tags: data.tags || [],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  return localDatabase.insert(TABLE, lead as any) as Lead;
}

export function updateLead(id: string, changes: Partial<Lead>): Lead | null {
  const rec = localDatabase.update(TABLE, id, { ...changes, updated_at: new Date().toISOString() });
  return rec as unknown as Lead;
}

export function moveLead(id: string, stage: string): Lead | null {
  return updateLead(id, { stage, updated_at: new Date().toISOString() });
}

export function deleteLead(id: string): boolean {
  return localDatabase.delete(TABLE, id);
}

export function getPipelineStats(): { stage: string; count: number; total: number }[] {
  const stages = getStages();
  const leads = getLeads();
  return stages.map(s => {
    const stageLeads = leads.filter(l => l.stage === s.id);
    return { stage: s.id, count: stageLeads.length, total: stageLeads.reduce((a, b) => a + b.value, 0) };
  });
}
