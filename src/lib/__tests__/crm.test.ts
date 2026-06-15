import { describe, it, expect, beforeEach } from 'vitest';
import { getStages, saveStages, getLeads, createLead, updateLead, moveLead, deleteLead, getPipelineStats } from '@/lib/crm/engine';
import { localDatabase } from '@/lib/database';

beforeEach(() => { localStorage.clear(); });

describe('CRM — Pipeline Stages', () => {
  it('getStages retourne les stages par défaut si aucun enregistré', () => {
    const stages = getStages();
    expect(stages.length).toBeGreaterThan(0);
    expect(stages[0].id).toBe('nouveau');
    expect(stages[0].name).toBe('Nouveau');
  });

  it('saveStages enregistre et getStages les récupère triés', () => {
    const customStages = [
      { id: 's1', name: 'Stage 1', order: 0, color: '#000', probability: 50 },
      { id: 's2', name: 'Stage 2', order: 1, color: '#fff', probability: 75 },
    ];
    saveStages(customStages);
    const loaded = getStages();
    expect(loaded).toHaveLength(2);
    expect(loaded[0].id).toBe('s1');
  });
});

describe('CRM — Leads CRUD', () => {
  it('createLead crée un lead', () => {
    const lead = createLead({ name: 'Test Client', value: 50000 });
    expect(lead.id).toBeDefined();
    expect(lead.name).toBe('Test Client');
    expect(lead.value).toBe(50000);
  });

  it('getLeads retourne tous les leads', () => {
    createLead({ name: 'Lead A' });
    createLead({ name: 'Lead B' });
    expect(getLeads()).toHaveLength(2);
  });

  it('createLead assigne le premier stage par défaut', () => {
    const lead = createLead({ name: 'New' });
    expect(lead.stage).toBe('nouveau');
  });

  it('updateLead modifie les champs', () => {
    const lead = createLead({ name: 'Original' });
    const updated = updateLead(lead.id, { name: 'Modifié', value: 999 });
    expect(updated?.name).toBe('Modifié');
    expect(updated?.value).toBe(999);
  });

  it('moveLead change le stage', () => {
    const stages = getStages();
    const lead = createLead({ name: 'Moving', stage: stages[0].id });
    const targetStage = stages[1]?.id || stages[0].id;
    const moved = moveLead(lead.id, targetStage);
    expect(moved?.stage).toBe(targetStage);
  });

  it('deleteLead supprime', () => {
    const lead = createLead({ name: 'ToDelete' });
    deleteLead(lead.id);
    expect(getLeads()).toHaveLength(0);
  });

  it('getPipelineStats retourne des stats', () => {
    createLead({ name: 'A', value: 1000, stage: 'nouveau' });
    createLead({ name: 'B', value: 2000, stage: 'nouveau' });
    const stats = getPipelineStats();
    expect(stats.length).toBeGreaterThan(0);
    const nouveau = stats.find(s => s.stage === 'nouveau');
    expect(nouveau?.count).toBe(2);
    expect(nouveau?.total).toBe(3000);
  });
});
