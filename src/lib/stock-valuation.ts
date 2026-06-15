import { localDatabase } from './database';
import { TABLES } from './config';
import { logger } from './logger';

export type MethodeValorisation = 'cump' | 'fifo' | 'lifo' | 'prix_moyen';

export interface Entrepot {
  id: string;
  code: string;
  nom: string;
  adresse: string;
  responsable: string;
  actif: boolean;
  company_id: string;
  created_at: string;
  updated_at: string;
}

export interface StockParEntrepot {
  entrepotId: string;
  entrepotNom: string;
  quantite: number;
  valeurUnitaire: number;
  valeurTotale: number;
}

export interface ValorisationStockResult {
  produitId: string;
  produitNom: string;
  produitSku: string;
  methode: MethodeValorisation;
  quantiteTotale: number;
  coutUnitaire: number;
  valeurTotale: number;
  entrepots: StockParEntrepot[];
  mouvements: Array<{
    date: string;
    type: string;
    quantite: number;
    coutUnitaire: number;
    valeur: number;
    stockApres: number;
  }>;
  dateCalcul: string;
}

export interface MouvementStockDetail {
  id: string;
  date: string;
  type: 'entree' | 'sortie' | 'ajustement';
  quantite: number;
  prixUnitaire: number;
  valeur: number;
  stockCumpApres: number;
  reference: string;
  entrepotId: string;
}

export function getEntrepots(): Entrepot[] {
  const raw = localStorage.getItem('forsa_finance_entrepots');
  if (!raw) {
    const defaut: Entrepot = {
      id: 'ent-001',
      code: 'PRINCIPAL',
      nom: 'Entrepôt Principal',
      adresse: 'Siège social',
      responsable: '',
      actif: true,
      company_id: '',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    localStorage.setItem('forsa_finance_entrepots', JSON.stringify([defaut]));
    return [defaut];
  }
  try { return JSON.parse(raw); } catch { return []; }
}

export function saveEntrepot(entrepot: Entrepot): boolean {
  try {
    const all = getEntrepots();
    const idx = all.findIndex(e => e.id === entrepot.id);
    if (idx >= 0) all[idx] = { ...entrepot, updated_at: new Date().toISOString() };
    else all.push({ ...entrepot, created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
    localStorage.setItem('forsa_finance_entrepots', JSON.stringify(all));
    logger.info(`Entrepôt sauvegardé: ${entrepot.code}`);
    return true;
  } catch (error) {
    logger.error('Save entrepot error', { error });
    return false;
  }
}

export function deleteEntrepot(entrepotId: string): boolean {
  try {
    const all = getEntrepots().filter(e => e.id !== entrepotId);
    localStorage.setItem('forsa_finance_entrepots', JSON.stringify(all));
    return true;
  } catch { return false; }
}

export function getMouvementsStock(produitId: string): MouvementStockDetail[] {
  const movements = localDatabase.getTable(TABLES.STOCK_MOVEMENTS) as any[];
  return movements
    .filter((m: any) => m.product_id === produitId)
    .sort((a: any, b: any) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    .map((m: any) => ({
      id: m.id,
      date: m.created_at,
      type: m.movement_type === 'in' ? 'entree' : m.movement_type === 'out' ? 'sortie' : 'ajustement',
      quantite: Math.abs(Number(m.quantity) || 0),
      prixUnitaire: Number(m.unit_price) || 0,
      valeur: Math.abs(Number(m.quantity) || 0) * (Number(m.unit_price) || 0),
      stockCumpApres: 0,
      reference: m.reference || '',
      entrepotId: m.warehouse_id || 'ent-001',
    }));
}

export function valoriserStockCUMP(produitId: string): ValorisationStockResult {
  try {
    const products = localDatabase.getTable(TABLES.PRODUCTS) as any[];
    const product = products.find(p => p.id === produitId);
    if (!product) throw new Error('Produit introuvable');

    const mouvements = getMouvementsStock(produitId);
    const entrepots = getEntrepots();

    let quantiteCump = 0;
    let valeurCump = 0;

    const mouvementsCalc = mouvements.map(m => {
      if (m.type === 'entree') {
        valeurCump += m.valeur;
        quantiteCump += m.quantite;
      } else if (m.type === 'sortie') {
        const coutUnitaire = quantiteCump > 0 ? valeurCump / quantiteCump : 0;
        valeurCump -= m.quantite * coutUnitaire;
        quantiteCump -= m.quantite;
      }
      const coutUnitaire = quantiteCump > 0 ? valeurCump / quantiteCump : 0;
      return { ...m, stockCumpApres: quantiteCump, coutUnitaireCalcule: coutUnitaire };
    });

    const entrepotIds = [...new Set(mouvements.map(m => m.entrepotId))];
    const stockParEntrepot: StockParEntrepot[] = entrepotIds.map(eId => {
      const entrepot = entrepots.find(e => e.id === eId);
      const qte = mouvements
        .filter(m => m.entrepotId === eId)
        .reduce((s, m) => s + (m.type === 'entree' ? m.quantite : -m.quantite), 0);
      const coutUnitaire = quantiteCump > 0 ? valeurCump / quantiteCump : 0;
      return {
        entrepotId: eId,
        entrepotNom: entrepot?.nom || 'Inconnu',
        quantite: Math.max(0, qte),
        valeurUnitaire: coutUnitaire,
        valeurTotale: Math.max(0, qte * coutUnitaire),
      };
    });

    const coutUnitaireFinal = quantiteCump > 0 ? valeurCump / quantiteCump : 0;

    logger.info(`Stock valorisé (CUMP) pour ${product.name}: ${quantiteCump} unités à ${coutUnitaireFinal.toFixed(2)} DZD`);

    return {
      produitId: product.id,
      produitNom: product.name,
      produitSku: product.sku || '',
      methode: 'cump',
      quantiteTotale: Math.max(0, quantiteCump),
      coutUnitaire: coutUnitaireFinal,
      valeurTotale: Math.max(0, valeurCump),
      entrepots: stockParEntrepot,
      mouvements: mouvementsCalc.map(m => ({
        date: m.date,
        type: m.type,
        quantite: m.quantite,
        coutUnitaire: m.coutUnitaireCalcule,
        valeur: m.valeur,
        stockApres: m.stockCumpApres,
      })),
      dateCalcul: new Date().toISOString(),
    };
  } catch (error) {
    logger.error('Stock valuation error', { error });
    throw new Error('Erreur lors de la valorisation du stock');
  }
}

export function valoriserStockFIFO(produitId: string): ValorisationStockResult {
  try {
    const products = localDatabase.getTable(TABLES.PRODUCTS) as any[];
    const product = products.find(p => p.id === produitId);
    if (!product) throw new Error('Produit introuvable');

    const mouvements = getMouvementsStock(produitId);
    const entrepots = getEntrepots();
    const lots: Array<{ quantite: number; prix: number }> = [];
    const mouvementsCalc: any[] = [];

    for (const m of mouvements) {
      if (m.type === 'entree') {
        lots.push({ quantite: m.quantite, prix: m.prixUnitaire });
        const qteLots = lots.reduce((s, l) => s + l.quantite, 0);
        mouvementsCalc.push({ ...m, coutUnitaireCalcule: m.prixUnitaire, stockApres: qteLots });
      } else if (m.type === 'sortie') {
        let reste = m.quantite;
        let coutSortie = 0;
        while (reste > 0 && lots.length > 0) {
          const lot = lots[0];
          const pris = Math.min(reste, lot.quantite);
          coutSortie += pris * lot.prix;
          lot.quantite -= pris;
          reste -= pris;
          if (lot.quantite <= 0) lots.shift();
        }
        const qteLots = lots.reduce((s, l) => s + l.quantite, 0);
        mouvementsCalc.push({ ...m, coutUnitaireCalcule: m.quantite > 0 ? coutSortie / m.quantite : 0, stockApres: qteLots });
      }
    }

    const quantiteTotale = lots.reduce((s, l) => s + l.quantite, 0);
    const valeurTotale = lots.reduce((s, l) => s + l.quantite * l.prix, 0);
    const coutUnitaire = quantiteTotale > 0 ? valeurTotale / quantiteTotale : 0;

    const entrepotIds = [...new Set(mouvements.map(m => m.entrepotId))];
    const stockParEntrepot: StockParEntrepot[] = entrepotIds.map(eId => {
      const entrepot = entrepots.find(e => e.id === eId);
      const qte = mouvements
        .filter(m => m.entrepotId === eId)
        .reduce((s, m) => s + (m.type === 'entree' ? m.quantite : -m.quantite), 0);
      return {
        entrepotId: eId,
        entrepotNom: entrepot?.nom || 'Inconnu',
        quantite: Math.max(0, qte),
        valeurUnitaire: coutUnitaire,
        valeurTotale: Math.max(0, qte * coutUnitaire),
      };
    });

    return {
      produitId: product.id,
      produitNom: product.name,
      produitSku: product.sku || '',
      methode: 'fifo',
      quantiteTotale,
      coutUnitaire,
      valeurTotale,
      entrepots: stockParEntrepot,
      mouvements: mouvementsCalc,
      dateCalcul: new Date().toISOString(),
    };
  } catch (error) {
    logger.error('FIFO valuation error', { error });
    throw new Error('Erreur lors du calcul FIFO');
  }
}

export function valoriserStockLIFO(produitId: string): ValorisationStockResult {
  try {
    const products = localDatabase.getTable(TABLES.PRODUCTS) as any[];
    const product = products.find(p => p.id === produitId);
    if (!product) throw new Error('Produit introuvable');

    const mouvements = getMouvementsStock(produitId);
    const entrepots = getEntrepots();
    const lots: Array<{ quantite: number; prix: number }> = [];
    const mouvementsCalc: any[] = [];

    for (const m of mouvements) {
      if (m.type === 'entree') {
        lots.push({ quantite: m.quantite, prix: m.prixUnitaire });
        const qteLots = lots.reduce((s, l) => s + l.quantite, 0);
        mouvementsCalc.push({ ...m, coutUnitaireCalcule: m.prixUnitaire, stockApres: qteLots });
      } else if (m.type === 'sortie') {
        let reste = m.quantite;
        let coutSortie = 0;
        while (reste > 0 && lots.length > 0) {
          const lot = lots[lots.length - 1];
          const pris = Math.min(reste, lot.quantite);
          coutSortie += pris * lot.prix;
          lot.quantite -= pris;
          reste -= pris;
          if (lot.quantite <= 0) lots.pop();
        }
        const qteLots = lots.reduce((s, l) => s + l.quantite, 0);
        mouvementsCalc.push({ ...m, coutUnitaireCalcule: m.quantite > 0 ? coutSortie / m.quantite : 0, stockApres: qteLots });
      }
    }

    const quantiteTotale = lots.reduce((s, l) => s + l.quantite, 0);
    const valeurTotale = lots.reduce((s, l) => s + l.quantite * l.prix, 0);
    const coutUnitaire = quantiteTotale > 0 ? valeurTotale / quantiteTotale : 0;

    const entrepotIds = [...new Set(mouvements.map(m => m.entrepotId))];
    const stockParEntrepot: StockParEntrepot[] = entrepotIds.map(eId => {
      const entrepot = entrepots.find(e => e.id === eId);
      const qte = mouvements
        .filter(m => m.entrepotId === eId)
        .reduce((s, m) => s + (m.type === 'entree' ? m.quantite : -m.quantite), 0);
      return {
        entrepotId: eId,
        entrepotNom: entrepot?.nom || 'Inconnu',
        quantite: Math.max(0, qte),
        valeurUnitaire: coutUnitaire,
        valeurTotale: Math.max(0, qte * coutUnitaire),
      };
    });

    return {
      produitId: product.id,
      produitNom: product.name,
      produitSku: product.sku || '',
      methode: 'lifo',
      quantiteTotale,
      coutUnitaire,
      valeurTotale,
      entrepots: stockParEntrepot,
      mouvements: mouvementsCalc,
      dateCalcul: new Date().toISOString(),
    };
  } catch (error) {
    logger.error('LIFO valuation error', { error });
    throw new Error('Erreur lors du calcul LIFO');
  }
}

export function getValorisationGlobale(): {
  valeurCUMP: number; valeurFIFO: number; coutTotal: number;
  produitsValorises: number; produitsSansStock: number;
} {
  try {
    const products = localDatabase.getTable(TABLES.PRODUCTS) as any[];
    let valeurCUMP = 0;
    let valeurFIFO = 0;
    let coutTotal = 0;
    let produitsAvecStock = 0;
    let produitsSansStock = 0;

    for (const p of products as any[]) {
      const qte = Number(p.quantity) || 0;
      const prix = Number(p.unit_price) || Number(p.price) || 0;
      if (qte > 0) {
        try {
          const cump = valoriserStockCUMP(p.id);
          valeurCUMP += cump.valeurTotale;
        } catch {
          valeurCUMP += qte * prix;
        }
        try {
          const fifo = valoriserStockFIFO(p.id);
          valeurFIFO += fifo.valeurTotale;
        } catch {
          valeurFIFO += qte * prix;
        }
        coutTotal += qte * prix;
        produitsAvecStock++;
      } else {
        produitsSansStock++;
      }
    }

    return {
      valeurCUMP: Math.round(valeurCUMP * 100) / 100,
      valeurFIFO: Math.round(valeurFIFO * 100) / 100,
      coutTotal: Math.round(coutTotal * 100) / 100,
      produitsValorises: produitsAvecStock,
      produitsSansStock,
    };
  } catch (error) {
    logger.error('Global valuation error', { error });
    return { valeurCUMP: 0, valeurFIFO: 0, coutTotal: 0, produitsValorises: 0, produitsSansStock: 0 };
  }
}
