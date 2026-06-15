import { localDatabase } from './database';
import { TABLES, TAX_CONFIG } from './config';
import { logger } from './logger';
import { sendEmail, renderTemplate, getTemplates } from './email';

export type NiveauRelance = 'amiable' | 'mise_en_demeure' | 'contentieux';

export interface RegleRelance {
  niveau: NiveauRelance;
  joursRetard: number;
  frais: number;
  templateSujet: string;
  templateCorps: string;
}

export interface Relance {
  id: string;
  clientId: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  factureReference: string;
  factureId: string;
  montantDu: number;
  dateEcheance: string;
  joursRetard: number;
  niveau: NiveauRelance;
  dateEnvoi: string | null;
  datePlanification: string;
  statut: 'planifiee' | 'envoyee' | 'payee' | 'echouee';
  historique: RelanceHistorique[];
  fraisAdditionnels: number;
}

export interface RelanceHistorique {
  date: string;
  action: string;
  canal: 'email' | 'telephone' | 'courrier';
  details: string;
}

export interface RelanceResult {
  relancesGenerees: Relance[];
  totalImpayes: number;
  montantTotal: number;
  relancesParNiveau: Record<NiveauRelance, number>;
}

const REGLES_RELANCE: RegleRelance[] = [
  {
    niveau: 'amiable',
    joursRetard: 30,
    frais: 0,
    templateSujet: 'Relance amiable - Facture {{reference}}',
    templateCorps: 'Bonjour {{client}},\n\nNous vous rappelons que la facture {{reference}} d\'un montant de {{montant}} DZD est arrivée à échéance le {{echeance}}.\n\nNous vous remercions de bien vouloir procéder au règlement dans les plus brefs délais.\n\nCordialement,\n{{entreprise}}',
  },
  {
    niveau: 'mise_en_demeure',
    joursRetard: 30,
    frais: 5000,
    templateSujet: 'Mise en demeure - Facture {{reference}}',
    templateCorps: 'Bonjour {{client}},\n\nPar la présente, nous vous mettons en demeure de nous régler la somme de {{montant}} DZD correspondant à la facture {{reference}} du {{echeance}}.\n\nPassé un délai de 8 jours, des pénalités de retard de {{taux}}% par an seront appliquées conformément à la réglementation en vigueur.\n\nCordialement,\n{{entreprise}}',
  },
  {
    niveau: 'contentieux',
    joursRetard: 90,
    frais: 15000,
    templateSujet: 'Avis de contentieux - Facture {{reference}}',
    templateCorps: 'Bonjour {{client}},\n\nFaute de règlement de la facture {{reference}} d\'un montant de {{montant}} DZD, nous sommes au regret de vous informer que nous allons confier votre dossier à notre service contentieux et à notre avocat.\n\nLes frais de procédure s\'élèveront à {{frais}} DZD et seront à votre charge.\n\nCordialement,\n{{entreprise}}',
  },
];

export function genererRelances(): RelanceResult {
  try {
    const invoices = localDatabase.getTable(TABLES.INVOICES) as any[];
    const clients = localDatabase.getTable(TABLES.CLIENTS) as any[];
    const companies = localDatabase.getTable(TABLES.COMPANIES) as any[];
    const company = companies[0] || { name: 'Entreprise' };
    const nomEntreprise = company.name || 'Entreprise';

    const now = new Date();
    const relances: Relance[] = [];

    for (const inv of invoices) {
      if (inv.status === 'paid' || inv.status === 'cancelled' || inv.status === 'draft') continue;

      const dueDate = new Date(inv.due_date);
      if (dueDate >= now) continue;

      const joursRetard = Math.floor((now.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));
      const montantDu = (Number(inv.total_amount) || Number(inv.totalTTC) || 0) - (Number(inv.paid_amount) || 0);
      if (montantDu <= 0) continue;

      const client = clients.find((c: any) => c.id === inv.client_id);

      let niveau: NiveauRelance = 'amiable';
      let frais = 0;
      for (const regle of REGLES_RELANCE) {
        if (joursRetard >= regle.joursRetard) {
          niveau = regle.niveau;
          frais = regle.frais;
        }
      }

      const relance: Relance = {
        id: `rel-${inv.id}-${Date.now()}`,
        clientId: inv.client_id || '',
        clientName: client?.name || inv.clientName || 'Client',
        clientEmail: client?.email || '',
        clientPhone: client?.phone || '',
        factureReference: inv.invoice_number || inv.number || inv.id,
        factureId: inv.id,
        montantDu,
        dateEcheance: inv.due_date,
        joursRetard,
        niveau,
        dateEnvoi: null,
        datePlanification: now.toISOString(),
        statut: 'planifiee',
        historique: [],
        fraisAdditionnels: frais,
      };
      relances.push(relance);
    }

    const relancesParNiveau: Record<NiveauRelance, number> = {
      amiable: relances.filter(r => r.niveau === 'amiable').length,
      mise_en_demeure: relances.filter(r => r.niveau === 'mise_en_demeure').length,
      contentieux: relances.filter(r => r.niveau === 'contentieux').length,
    };

    localStorage.setItem('forsa_finance_relances', JSON.stringify(relances));

    logger.info(`Relances générées: ${relances.length} (amiable: ${relancesParNiveau.amiable}, mise en demeure: ${relancesParNiveau.mise_en_demeure}, contentieux: ${relancesParNiveau.contentieux})`);

    return {
      relancesGenerees: relances,
      totalImpayes: relances.length,
      montantTotal: relances.reduce((s, r) => s + r.montantDu, 0),
      relancesParNiveau,
    };
  } catch (error) {
    logger.error('Generation relances error', { error });
    throw new Error('Erreur lors de la génération des relances');
  }
}

export function getRelances(filtreNiveau?: NiveauRelance): Relance[] {
  try {
    const raw = localStorage.getItem('forsa_finance_relances');
    if (!raw) return [];
    const all: Relance[] = JSON.parse(raw);
    if (filtreNiveau) return all.filter(r => r.niveau === filtreNiveau);
    return all;
  } catch {
    return [];
  }
}

export function marquerEnvoyee(relanceId: string, canal: 'email' | 'telephone' | 'courrier' = 'email'): boolean {
  try {
    const raw = localStorage.getItem('forsa_finance_relances');
    if (!raw) return false;
    const all: Relance[] = JSON.parse(raw);
    const idx = all.findIndex(r => r.id === relanceId);
    if (idx === -1) return false;
    all[idx].statut = 'envoyee';
    all[idx].dateEnvoi = new Date().toISOString();
    all[idx].historique.push({
      date: new Date().toISOString(),
      action: `Relance ${all[idx].niveau} envoyée par ${canal}`,
      canal,
      details: '',
    });
    localStorage.setItem('forsa_finance_relances', JSON.stringify(all));
    logger.info(`Relance marquée envoyée: ${relanceId} via ${canal}`);
    return true;
  } catch (error) {
    logger.error('Marquage relance error', { error });
    return false;
  }
}

export function relancePlanifiee(relanceId: string, datePlanification: string): boolean {
  try {
    const raw = localStorage.getItem('forsa_finance_relances');
    if (!raw) return false;
    const all: Relance[] = JSON.parse(raw);
    const idx = all.findIndex(r => r.id === relanceId);
    if (idx === -1) return false;
    all[idx].datePlanification = datePlanification;
    all[idx].statut = 'planifiee';
    localStorage.setItem('forsa_finance_relances', JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
}

export function genererTemplateRelance(relance: Relance): string {
  const regle = REGLES_RELANCE.find(r => r.niveau === relance.niveau);
  if (!regle) return '';

  const companies = localDatabase.getTable(TABLES.COMPANIES) as any[];
  const company = companies[0] || { name: 'Entreprise' };

  let corps = regle.templateCorps;
  corps = corps.replace(/{{client}}/g, relance.clientName);
  corps = corps.replace(/{{reference}}/g, relance.factureReference);
  corps = corps.replace(/{{montant}}/g, relance.montantDu.toLocaleString());
  corps = corps.replace(/{{echeance}}/g, new Date(relance.dateEcheance).toLocaleDateString('fr-FR'));
  corps = corps.replace(/{{entreprise}}/g, company.name || 'Entreprise');
  corps = corps.replace(/{{taux}}/g, '12');
  corps = corps.replace(/{{frais}}/g, relance.fraisAdditionnels.toLocaleString());

  return corps;
}

export function envoyerRelanceEmail(relanceId: string): boolean {
  try {
    const raw = localStorage.getItem('forsa_finance_relances');
    if (!raw) return false;
    const all: Relance[] = JSON.parse(raw);
    const idx = all.findIndex(r => r.id === relanceId);
    if (idx === -1) return false;

    const relance = all[idx];
    if (!relance.clientEmail) {
      logger.warn(`Aucun email pour le client ${relance.clientName}`);
      return false;
    }

    const regle = REGLES_RELANCE.find(r => r.niveau === relance.niveau);
    const companies = localDatabase.getTable(TABLES.COMPANIES) as any[];
    const company = companies[0] || { name: 'Entreprise' };

    const corps = genererTemplateRelance(relance);
    const sujet = (regle?.templateSujet || 'Relance {{reference}}')
      .replace(/{{reference}}/g, relance.factureReference);

    const email = sendEmail(relance.clientEmail, sujet, corps, `tpl-relance-${relance.niveau}`);

    all[idx].statut = 'envoyee';
    all[idx].dateEnvoi = email.sentAt;
    all[idx].historique.push({
      date: email.sentAt,
      action: `Relance ${relance.niveau} envoyée par email à ${relance.clientEmail}`,
      canal: 'email',
      details: `Sujet: ${sujet}`,
    });
    localStorage.setItem('forsa_finance_relances', JSON.stringify(all));

    logger.info(`Relance email envoyée: ${relanceId} -> ${relance.clientEmail}`);
    return true;
  } catch (error) {
    logger.error('Envoi email relance error', { error });
    return false;
  }
}

export function getStatistiquesRelances() {
  const relances = getRelances();
  return {
    total: relances.length,
    envoyees: relances.filter(r => r.statut === 'envoyee').length,
    planifiees: relances.filter(r => r.statut === 'planifiee').length,
    payees: relances.filter(r => r.statut === 'payee').length,
    montantTotal: relances.reduce((s, r) => s + r.montantDu, 0),
    montantRecouvre: relances.filter(r => r.statut === 'payee').reduce((s, r) => s + r.montantDu, 0),
    parNiveau: {
      amiable: relances.filter(r => r.niveau === 'amiable').length,
      mise_en_demeure: relances.filter(r => r.niveau === 'mise_en_demeure').length,
      contentieux: relances.filter(r => r.niveau === 'contentieux').length,
    },
  };
}
