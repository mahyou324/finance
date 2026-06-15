'use client';

import { localDatabase } from './database';
import { logger } from './logger';

export type FormeJuridique = 'SARL' | 'SPA' | 'EURL' | 'SNC' | 'Entreprise Individuelle' | 'Auto-entrepreneur';

export type RegimeFiscal = 'Reel normal' | 'Reel simplifie' | 'IFU forfaitaire';

export interface InfoLegale {
  raisonSociale: string;
  formeJuridique: FormeJuridique;
  nif: string;
  nis: string;
  rc: string;
  numeroArticle: string;
  activitePrincipale: string;
  wilaya: string;
  commune: string;
  adresseComplete: string;
  telephone: string;
  email: string;
  gerant: string;
  capitalSocial: number;
  dateCreation: string;
  logoBase64?: string;
}

export interface ConfigFiscale {
  regime: RegimeFiscal;
  ibs?: { taux: number; type: 'production' | 'services' | 'commerce' };
  tva: { taux: number; regime: string };
  tap: { taux: number };
  irg?: { type: 'barème progressif' | 'IFU'; taux?: number };
  g50: { obligatoire: boolean; periodicite: string };
  bilan: { type: string; periodicite: string };
  declarations: string[];
  acomptes: { ibs?: string; irg?: string };
}

export interface EntrepriseComplete {
  infosLegales: InfoLegale;
  configFiscale: ConfigFiscale;
  datePremierDemarrage?: string;
  derniereModification?: string;
}

const CONFIG_KEY = 'forsa_finance_entreprise';

export function getConfigFiscaleForFormeJuridique(forme: FormeJuridique, activite?: string): ConfigFiscale {
  const isProduction = activite?.toLowerCase().includes('production')
    || activite?.toLowerCase().includes('industrie')
    || activite?.toLowerCase().includes('fabrication');

  switch (forme) {
    case 'SARL':
    case 'SPA':
      return {
        regime: 'Reel normal',
        ibs: { taux: isProduction ? 0.19 : 0.26, type: isProduction ? 'production' : 'services' },
        tva: { taux: 0.19, regime: 'Mensuel' },
        tap: { taux: 0.02 },
        g50: { obligatoire: true, periodicite: 'Mensuel' },
        bilan: { type: 'G12 bis', periodicite: 'Annuel' },
        declarations: ['G50 mensuel', 'DAS annuel', 'Bilan G12 bis', 'Déclaration IBS'],
        acomptes: { ibs: 'Trimestriel', irg: 'Mensuel' },
      };

    case 'EURL':
      return {
        regime: 'Reel normal',
        ibs: { taux: isProduction ? 0.19 : 0.26, type: isProduction ? 'production' : 'services' },
        tva: { taux: 0.19, regime: 'Mensuel' },
        tap: { taux: 0.02 },
        irg: { type: 'barème progressif' },
        g50: { obligatoire: true, periodicite: 'Mensuel' },
        bilan: { type: 'G12 bis', periodicite: 'Annuel' },
        declarations: ['G50 mensuel', 'DAS annuel', 'Bilan G12 bis', 'Déclaration IBS/IRG'],
        acomptes: { ibs: 'Trimestriel', irg: 'Mensuel' },
      };

    case 'SNC':
      return {
        regime: 'Reel normal',
        tva: { taux: 0.19, regime: 'Mensuel' },
        tap: { taux: 0.02 },
        irg: { type: 'barème progressif' },
        g50: { obligatoire: true, periodicite: 'Mensuel si TVA' },
        bilan: { type: 'G12 bis', periodicite: 'Annuel' },
        declarations: ['G50 si TVA', 'DAS annuel', 'Bilan G12 bis', 'Répartition bénéfices'],
        acomptes: { irg: 'Mensuel' },
      };

    case 'Entreprise Individuelle':
      return {
        regime: 'Reel simplifie',
        tva: { taux: 0.19, regime: 'Mensuel' },
        tap: { taux: 0.02 },
        irg: { type: 'barème progressif' },
        g50: { obligatoire: false, periodicite: 'Si CA > seuil' },
        bilan: { type: 'G12 bis', periodicite: 'Annuel si reel' },
        declarations: ['IRG annuel', 'DAS', 'Déclaration TVA'],
        acomptes: { irg: 'Trimestriel' },
      };

    case 'Auto-entrepreneur':
      return {
        regime: 'IFU forfaitaire',
        tva: { taux: 0, regime: 'Exonéré' },
        tap: { taux: 0 },
        irg: { type: 'IFU', taux: activite?.toLowerCase().includes('commercial') ? 0.005 : activite?.toLowerCase().includes('prestation') ? 0.015 : 0.01 },
        g50: { obligatoire: false, periodicite: 'Non requis' },
        bilan: { type: 'Non requis', periodicite: 'N/A' },
        declarations: ['Déclaration annuelle IFU', 'Déclaration CNAS'],
        acomptes: {},
      };
  }
}

export function getDefaultEntreprise(): EntrepriseComplete {
  return {
    infosLegales: {
      raisonSociale: '',
      formeJuridique: 'SARL',
      nif: '',
      nis: '',
      rc: '',
      numeroArticle: '',
      activitePrincipale: '',
      wilaya: 'Alger',
      commune: '',
      adresseComplete: '',
      telephone: '',
      email: '',
      gerant: '',
      capitalSocial: 100000,
      dateCreation: new Date().toISOString().split('T')[0],
    },
    configFiscale: getConfigFiscaleForFormeJuridique('SARL'),
  };
}

export function loadEntrepriseConfig(): EntrepriseComplete | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function saveEntrepriseConfig(config: EntrepriseComplete): void {
  if (typeof window === 'undefined') return;
  try {
    config.derniereModification = new Date().toISOString();
    if (!config.datePremierDemarrage) {
      config.datePremierDemarrage = new Date().toISOString();
    }
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config));

    const companies = localDatabase.getTable('companies');
    if (companies.length > 0) {
      localDatabase.update('companies', companies[0].id, {
        name: config.infosLegales.raisonSociale,
        nif: config.infosLegales.nif,
        nis: config.infosLegales.nis,
        rc: config.infosLegales.rc,
        address: config.infosLegales.adresseComplete,
        phone: config.infosLegales.telephone,
        email: config.infosLegales.email,
        industry: config.infosLegales.activitePrincipale,
        gerant: config.infosLegales.gerant,
        capital_social: config.infosLegales.capitalSocial,
        forme_juridique: config.infosLegales.formeJuridique,
        logo: config.infosLegales.logoBase64,
      });
    }
    window.dispatchEvent(new CustomEvent('forsa-entreprise-changed'));
    logger.info('Entreprise config saved');
  } catch (e) {
    logger.error('Save entreprise config error', { error: e });
  }
}

export function isFirstRun(): boolean {
  if (typeof window === 'undefined') return false;
  return !localStorage.getItem(CONFIG_KEY);
}

export function getEntrepriseInfosForModule(): string {
  const config = loadEntrepriseConfig();
  if (!config) return '';
  const i = config.infosLegales;
  return [
    `${i.raisonSociale}`,
    `NIF: ${i.nif}`,
    `RC: ${i.rc}`,
    `Adresse: ${i.adresseComplete}`,
    `Tél: ${i.telephone}`,
    `Email: ${i.email}`,
    `Capital: ${i.capitalSocial.toLocaleString()} DZD`,
    `Forme juridique: ${i.formeJuridique}`,
    `Activité: ${i.activitePrincipale}`,
  ].join(' | ');
}

export function resetEntrepriseConfig(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(CONFIG_KEY);
}
