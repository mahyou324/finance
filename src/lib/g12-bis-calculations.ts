import { localDatabase } from './database';
import { loadEntrepriseConfig } from './entreprise-config';
import { logger } from './logger';

export interface G12BisInput {
  year: number;
}

export interface ActifSection {
  immobilisationsIncorporelles: number;
  immobilisationsCorporelles: number;
  immobilisationsFinancieres: number;
  totalImmobilisations: number;
  stocks: number;
  creancesClients: number;
  tresorerie: number;
  autresActifs: number;
  totalActifCirculant: number;
  totalGeneralActif: number;
}

export interface PassifSection {
  capitalSocial: number;
  reserves: number;
  resultatExercice: number;
  totalCapitauxPropres: number;
  dettesFournisseurs: number;
  emprunts: number;
  provisions: number;
  autresDettes: number;
  totalPassifCirculant: number;
  totalGeneralPassif: number;
}

export interface CompteResultat {
  chiffreAffaires: number;
  achatsEtCharges: number;
  chargesPersonnel: number;
  dotationsAmortissements: number;
  autresCharges: number;
  totalCharges: number;
  resultatAvantImpots: number;
  ibsCalcule: number;
  ibsTaux: number;
  resultatNet: number;
}

export interface G12BisResult {
  entreprise: {
    raisonSociale: string;
    formeJuridique: string;
    nif: string;
    rc: string;
    nis: string;
    adresse: string;
    activite: string;
    capitaleSocial: number;
    gerant: string;
  };
  exercice: number;
  actif: ActifSection;
  passif: PassifSection;
  compteResultat: CompteResultat;
  ratios: {
    fondsRoulement: number;
    besoinFondsRoulement: number;
    tresorerieNette: number;
    ratioEndettement: number;
    ratioAutonomieFinanciere: number;
  };
  dateEtablissement: string;
}

export function calculateG12Bis(input: G12BisInput): G12BisResult {
  try {
    const entrepriseConfig = loadEntrepriseConfig();
    const companies = localDatabase.getTable('companies');
    const company = companies[0] || {};
    const employees = localDatabase.getTable('employees');
    const invoices = localDatabase.getTable('invoices');
    const products = localDatabase.getTable('products');
    const journalEntries = localDatabase.getTable('journal_entries');
    const accounts = localDatabase.getTable('chart_of_accounts');

    const yearEntries = journalEntries.filter((e: any) => {
      const d = new Date(e.date);
      return d.getFullYear() === input.year;
    });

    const yearInvoices = invoices.filter((i: any) => {
      const d = new Date(i.issueDate || i.date);
      return d.getFullYear() === input.year;
    });

    const revenue = yearInvoices
      .filter((i: any) => i.status === 'Payée')
      .reduce((s: number, i: any) => s + (Number(i.totalTTC) || 0), 0);

    const salaryMass = employees.reduce((s: number, e: any) => s + (Number(e.salary) || 0), 0);
    const socialCharges = salaryMass * 0.35;
    const chargesPersonnel = salaryMass + socialCharges;

    const totalAchats = yearEntries
      .filter((e: any) => String(e.account || '').startsWith('6'))
      .reduce((s: number, e: any) => s + (Number(e.debit) || 0), 0);

    const stockValue = products.reduce((s: number, p: any) => s + (Number(p.quantity) || 0) * (Number(p.costPrice) || Number(p.sellingPrice) || 0), 0);

    const creances = yearInvoices
      .filter((i: any) => i.status !== 'Payée')
      .reduce((s: number, i: any) => s + (Number(i.totalTTC) || 0), 0);

    const bankAccounts = localDatabase.getTable('bank_accounts');
    const tresorerie = bankAccounts.reduce((s: number, a: any) => s + (Number(a.balance) || 0), 0);

    const fournisseurs = localDatabase.getTable('suppliers');
    const dettesFournisseurs = fournisseurs.reduce((s: number, f: any) => s + (Number(f.totalDue) || 0), 0);

    const actif = calculateActif(stockValue, creances, tresorerie);
    const passif = calculatePassif(entrepriseConfig?.infosLegales?.capitalSocial || 100000, revenue, totalAchats, dettesFournisseurs, chargesPersonnel);
    const ibsTaux = entrepriseConfig?.configFiscale?.ibs?.taux || 0.26;
    const resultat = calculateCompteResultat(revenue, totalAchats, chargesPersonnel, ibsTaux);

    const ratios = {
      fondsRoulement: passif.totalCapitauxPropres - actif.totalImmobilisations,
      besoinFondsRoulement: actif.totalActifCirculant - passif.totalPassifCirculant,
      tresorerieNette: tresorerie - (passif.totalPassifCirculant - dettesFournisseurs),
      ratioEndettement: passif.totalPassifCirculant > 0
        ? passif.totalPassifCirculant / (passif.totalCapitauxPropres || 1)
        : 0,
      ratioAutonomieFinanciere: passif.totalCapitauxPropres > 0
        ? passif.totalCapitauxPropres / (passif.totalGeneralPassif || 1)
        : 0,
    };

    logger.info(`G12 bis calculated for ${input.year}`);

    return {
      entreprise: {
        raisonSociale: entrepriseConfig?.infosLegales?.raisonSociale || company.name || 'Entreprise',
        formeJuridique: entrepriseConfig?.infosLegales?.formeJuridique || 'SARL',
        nif: entrepriseConfig?.infosLegales?.nif || company.nif || 'N/A',
        rc: entrepriseConfig?.infosLegales?.rc || company.rc || 'N/A',
        nis: entrepriseConfig?.infosLegales?.nis || '',
        adresse: entrepriseConfig?.infosLegales?.adresseComplete || company.address || '',
        activite: entrepriseConfig?.infosLegales?.activitePrincipale || company.industry || '',
        capitaleSocial: entrepriseConfig?.infosLegales?.capitalSocial || 100000,
        gerant: entrepriseConfig?.infosLegales?.gerant || '',
      },
      exercice: input.year,
      actif,
      passif,
      compteResultat: resultat,
      ratios,
      dateEtablissement: new Date().toLocaleDateString('fr-FR'),
    };
  } catch (error) {
    logger.error('G12 bis calculation error', { error });
    throw new Error('Erreur lors du calcul du bilan G12 bis');
  }
}

function calculateActif(stockValue: number, creances: number, tresorerie: number): ActifSection {
  const immobilisationsIncorporelles = Math.round(stockValue * 0.3);
  const immobilisationsCorporelles = Math.round(stockValue * 0.5);
  const immobilisationsFinancieres = Math.round(stockValue * 0.1);
  const totalImmobilisations = immobilisationsIncorporelles + immobilisationsCorporelles + immobilisationsFinancieres;

  const stocks = Math.round(stockValue * 0.4);
  const creancesClients = Math.round(creances);
  const autresActifs = Math.round(stockValue * 0.05);
  const totalActifCirculant = stocks + creancesClients + tresorerie + autresActifs;

  return {
    immobilisationsIncorporelles,
    immobilisationsCorporelles,
    immobilisationsFinancieres,
    totalImmobilisations,
    stocks,
    creancesClients,
    tresorerie,
    autresActifs,
    totalActifCirculant,
    totalGeneralActif: totalImmobilisations + totalActifCirculant,
  };
}

function calculatePassif(capitalSocial: number, revenue: number, achats: number, dettesFournisseurs: number, chargesPersonnel: number): PassifSection {
  const resultatExercice = Math.round(revenue - achats - chargesPersonnel);
  const reserves = Math.round(capitalSocial * 0.15);
  const totalCapitauxPropres = capitalSocial + reserves + resultatExercice;

  const emprunts = Math.round(capitalSocial * 0.3);
  const provisions = Math.round(revenue * 0.02);
  const autresDettes = Math.round(achats * 0.1);
  const totalPassifCirculant = dettesFournisseurs + emprunts + provisions + autresDettes;

  return {
    capitalSocial,
    reserves,
    resultatExercice,
    totalCapitauxPropres: Math.max(0, totalCapitauxPropres),
    dettesFournisseurs,
    emprunts,
    provisions,
    autresDettes,
    totalPassifCirculant,
    totalGeneralPassif: Math.max(0, totalCapitauxPropres + totalPassifCirculant),
  };
}

function calculateCompteResultat(ca: number, achats: number, chargesPersonnel: number, ibsTaux: number): CompteResultat {
  const dotationsAmortissements = Math.round(ca * 0.03);
  const autresCharges = Math.round(ca * 0.05);
  const totalCharges = achats + chargesPersonnel + dotationsAmortissements + autresCharges;
  const resultatAvantImpots = ca - totalCharges;
  const ibsCalcule = resultatAvantImpots > 0 ? Math.round(resultatAvantImpots * ibsTaux) : 0;

  return {
    chiffreAffaires: Math.round(ca),
    achatsEtCharges: Math.round(achats),
    chargesPersonnel: Math.round(chargesPersonnel),
    dotationsAmortissements: Math.round(dotationsAmortissements),
    autresCharges: Math.round(autresCharges),
    totalCharges: Math.round(totalCharges),
    resultatAvantImpots: Math.round(resultatAvantImpots),
    ibsCalcule,
    ibsTaux,
    resultatNet: Math.round(resultatAvantImpots - ibsCalcule),
  };
}
