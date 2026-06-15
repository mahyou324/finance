import { localDatabase } from './database';
import { TABLES } from './config';
import { logger } from './logger';

export type TypeContrat = 'CDI' | 'CDD' | 'CTTA' | 'stage' | 'apprentissage' | 'interim';
export type StatutContrat = 'actif' | 'termine' | 'resilie' | 'renouvele';

export interface ContratTravail {
  id: string;
  employeeId: string;
  employeeName: string;
  type: TypeContrat;
  statut: StatutContrat;
  dateDebut: string;
  dateFin: string | null;
  dureeMois: number;
  poste: string;
  departement: string;
  salaireBase: number;
  periodicite: 'mensuel' | 'horaire' | 'journalier';
  horaires: string;
  motif: string;
  renouvelable: boolean;
  nbRenouvellements: number;
  maxRenouvellements: number;
  dateSignature: string;
  dateFinPeriodeEssai: string | null;
  documents: string[];
  notes: string;
  company_id: string;
  created_at: string;
  updated_at: string;
}

export interface Formation {
  id: string;
  employeeId: string;
  employeeName: string;
  titre: string;
  organisme: string;
  dateDebut: string;
  dateFin: string;
  dureeHeures: number;
  cout: number;
  type: 'interne' | 'externe' | 'certification' | 'seminaire';
  statut: 'planifiee' | 'en_cours' | 'terminee' | 'annulee';
  competences: string[];
  certificateur: string;
  dateObtentionCertificat: string | null;
  evaluation: number | null;
  financement: 'employeur' | 'employe' | 'fonds' | 'mixte';
  notes: string;
  company_id: string;
  created_at: string;
  updated_at: string;
}

export interface PlanFormation {
  id: string;
  annee: number;
  objectifs: string;
  budget: number;
  budgetConsomme: number;
  formations: string[];
  statut: 'brouillon' | 'valide' | 'en_cours' | 'termine';
  validePar: string;
  company_id: string;
  created_at: string;
  updated_at: string;
}

const TABLE_CONTRATS = 'contrats_travail';
const TABLE_FORMATIONS = 'formations';
const TABLE_PLANS = 'plans_formation';

export function getContrats(employeeId?: string): ContratTravail[] {
  const all = localStorage.getItem(`forsa_finance_${TABLE_CONTRATS}`);
  if (!all) return [];
  try {
    const parsed: ContratTravail[] = JSON.parse(all);
    return employeeId ? parsed.filter(c => c.employeeId === employeeId) : parsed;
  } catch { return []; }
}

export function saveContrat(contrat: ContratTravail): boolean {
  try {
    const all = getContrats();
    const idx = all.findIndex(c => c.id === contrat.id);
    const now = new Date().toISOString();
    if (idx >= 0) all[idx] = { ...contrat, updated_at: now };
    else all.push({ ...contrat, id: `ctr-${Date.now()}`, created_at: now, updated_at: now });
    localStorage.setItem(`forsa_finance_${TABLE_CONTRATS}`, JSON.stringify(all));
    logger.info(`Contrat sauvegardé: ${contrat.type} - ${contrat.employeeName}`);
    return true;
  } catch (error) {
    logger.error('Save contrat error', { error });
    return false;
  }
}

export function getFormations(employeeId?: string): Formation[] {
  const all = localStorage.getItem(`forsa_finance_${TABLE_FORMATIONS}`);
  if (!all) return [];
  try {
    const parsed: Formation[] = JSON.parse(all);
    return employeeId ? parsed.filter(f => f.employeeId === employeeId) : parsed;
  } catch { return []; }
}

export function saveFormation(formation: Formation): boolean {
  try {
    const all = getFormations();
    const idx = all.findIndex(f => f.id === formation.id);
    const now = new Date().toISOString();
    if (idx >= 0) all[idx] = { ...formation, updated_at: now };
    else all.push({ ...formation, id: `fmt-${Date.now()}`, created_at: now, updated_at: now });
    localStorage.setItem(`forsa_finance_${TABLE_FORMATIONS}`, JSON.stringify(all));
    logger.info(`Formation sauvegardée: ${formation.titre} - ${formation.employeeName}`);
    return true;
  } catch (error) {
    logger.error('Save formation error', { error });
    return false;
  }
}

export function getContratsExpirant(jours: number = 30): ContratTravail[] {
  const now = new Date();
  const limite = new Date(now.getTime() + jours * 24 * 60 * 60 * 1000);
  return getContrats().filter(c => {
    if (!c.dateFin || c.statut !== 'actif') return false;
    const fin = new Date(c.dateFin);
    return fin >= now && fin <= limite;
  });
}

export function getContratsExpires(): ContratTravail[] {
  const now = new Date();
  return getContrats().filter(c => {
    if (!c.dateFin || c.statut !== 'actif') return false;
    return new Date(c.dateFin) < now;
  });
}

export function getStatistiquesRH() {
  const employes = localDatabase.getTable(TABLES.EMPLOYEES) as any[];
  const contrats = getContrats();
  const formations = getFormations();

  return {
    totalEmployes: employes.length,
    employesActifs: employes.filter((e: any) => e.status === 'active').length,
    contratsActifs: contrats.filter(c => c.statut === 'actif').length,
    contratsCDI: contrats.filter(c => c.type === 'CDI' && c.statut === 'actif').length,
    contratsCDD: contrats.filter(c => c.type === 'CDD' && c.statut === 'actif').length,
    contratsExpirant: getContratsExpirant(30).length,
    contratsExpires: getContratsExpires().length,
    formationsEnCours: formations.filter(f => f.statut === 'en_cours').length,
    formationsTerminees: formations.filter(f => f.statut === 'terminee').length,
    budgetFormationTotal: formations.reduce((s, f) => s + f.cout, 0),
    turnover: calculerTurnover(employes),
  };
}

function calculerTurnover(employes: any[]): number {
  if (employes.length === 0) return 0;
  const totalEmployes = employes.length;
  const recents = employes.filter((e: any) => {
    if (!e.hire_date) return false;
    const d = new Date(e.hire_date);
    const limite = new Date();
    limite.setMonth(limite.getMonth() - 12);
    return d >= limite;
  });
  const termines = employes.filter((e: any) => e.status === 'terminated');
  return totalEmployes > 0 ? Math.round(((termines.length + recents.length) / totalEmployes) * 100) : 0;
}

export function generePlanFormation(annee: number): PlanFormation {
  const existants = localStorage.getItem(`forsa_finance_${TABLE_PLANS}`);
  const plans: PlanFormation[] = existants ? JSON.parse(existants) : [];
  const existant = plans.find(p => p.annee === annee);
  if (existant) return existant;

  const plan: PlanFormation = {
    id: `plan-${annee}-${Date.now()}`,
    annee,
    objectifs: '',
    budget: 0,
    budgetConsomme: 0,
    formations: [],
    statut: 'brouillon',
    validePar: '',
    company_id: '',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  plans.push(plan);
  localStorage.setItem(`forsa_finance_${TABLE_PLANS}`, JSON.stringify(plans));
  return plan;
}

export function ajouterFormationAuPlan(planId: string, formationId: string): boolean {
  const existants = localStorage.getItem(`forsa_finance_${TABLE_PLANS}`);
  if (!existants) return false;
  const plans: PlanFormation[] = JSON.parse(existants);
  const idx = plans.findIndex(p => p.id === planId);
  if (idx === -1) return false;
  if (!plans[idx].formations.includes(formationId)) {
    plans[idx].formations.push(formationId);
  }
  const formation = getFormations().find(f => f.id === formationId);
  if (formation) plans[idx].budgetConsomme += formation.cout;
  plans[idx].updated_at = new Date().toISOString();
  localStorage.setItem(`forsa_finance_${TABLE_PLANS}`, JSON.stringify(plans));
  return true;
}
