import { localDatabase } from './database';
import { TABLES } from './config';
import { logger } from './logger';

export interface LettrageInput {
  compteId: string;
  type: 'client' | 'fournisseur' | 'compte';
}

export interface Encours {
  id: string;
  reference: string;
  date: string;
  dateEcheance: string;
  montant: number;
  solde: number;
  type: 'facture' | 'paiement' | 'avoir' | 'note_credit';
  sens: 'debiteur' | 'crediteur';
  tiersName: string;
  tiersId: string;
}

export interface PropositionLettrage {
  ecritures: string[];
  montant: number;
  score: number;
}

export interface LettrageResult {
  compteCode: string;
  compteNom: string;
  encours: Encours[];
  totalDebit: number;
  totalCredit: number;
  solde: number;
  propositions: PropositionLettrage[];
  lettragesExistants: LettrageEffectue[];
}

export interface LettrageEffectue {
  id: string;
  date: string;
  ecrituresIds: string[];
  montant: number;
  type: 'client' | 'fournisseur' | 'compte';
  reference: string;
  userId: string;
  userName: string;
}

export interface LettrageEffectueInput {
  ecrituresIds: string[];
  montant: number;
  type: 'client' | 'fournisseur' | 'compte';
  reference: string;
  userId: string;
  userName: string;
}

export function getSoldesCompte(compteCode: string): LettrageResult {
  try {
    const entries = localDatabase.getTable(TABLES.JOURNAL_ENTRIES);
    const accounts = localDatabase.getTable(TABLES.ACCOUNTS);
    const invoices = localDatabase.getTable(TABLES.INVOICES);
    const clients = localDatabase.getTable(TABLES.CLIENTS);
    const suppliers = localDatabase.getTable(TABLES.SUPPLIERS);

    const account = (accounts as any[]).find((a: any) => a.code === compteCode);

    const relevantEntries = (entries as any[]).filter((e: any) =>
      e.lines?.some((l: any) => l.account_id === compteCode || l.account_code === compteCode)
    );

    const encours: Encours[] = [];
    let totalDebit = 0;
    let totalCredit = 0;

    for (const entry of relevantEntries) {
      for (const line of (entry.lines || [])) {
        if (line.account_id !== compteCode && line.account_code !== compteCode) continue;

        const isDebit = (line.debit || 0) > 0;
        const montant = isDebit ? line.debit : line.credit;

        if (isDebit) totalDebit += montant;
        else totalCredit += montant;

        let tiersName = '';
        let tiersId = '';
        const invRef = entry.reference || '';
        const matchedInv = (invoices as any[]).find((i: any) =>
          i.id === invRef || i.invoice_number === invRef
        );
        if (matchedInv) {
          const client = (clients as any[]).find((c: any) => c.id === matchedInv.client_id);
          tiersName = client?.name || matchedInv.clientName || '';
          tiersId = matchedInv.client_id || '';
        }

        encours.push({
          id: line.id || `${entry.id}-${line.line_number || 0}`,
          reference: entry.entry_number || entry.reference || entry.id,
          date: entry.date || entry.created_at,
          dateEcheance: matchedInv?.due_date || entry.date,
          montant,
          solde: montant,
          type: isDebit ? 'facture' : 'paiement',
          sens: isDebit ? 'debiteur' : 'crediteur',
          tiersName,
          tiersId,
        });
      }
    }

    const lettrages = getLettragesExistants(compteCode);

    const propositions = genererPropositionsLettrage(encours);

    return {
      compteCode: compteCode || account?.code || '',
      compteNom: account?.name || '',
      encours,
      totalDebit: Math.round(totalDebit * 100) / 100,
      totalCredit: Math.round(totalCredit * 100) / 100,
      solde: Math.round((totalDebit - totalCredit) * 100) / 100,
      propositions,
      lettragesExistants: lettrages,
    };
  } catch (error) {
    logger.error('Lettrage calculation error', { error });
    throw new Error('Erreur lors du calcul du lettrage');
  }
}

function genererPropositionsLettrage(encours: Encours[]): PropositionLettrage[] {
  const propositions: PropositionLettrage[] = [];
  const debiteurs = encours.filter(e => e.sens === 'debiteur');
  const crediteurs = encours.filter(e => e.sens === 'crediteur');

  for (const d of debiteurs) {
    for (const c of crediteurs) {
      if (d.tiersId && c.tiersId && d.tiersId === c.tiersId) {
        const montant = Math.min(d.montant, c.montant);
        propositions.push({
          ecritures: [d.id, c.id],
          montant,
          score: 100,
        });
      }
    }
  }

  for (const d of debiteurs) {
    let reste = d.montant;
    const matched: string[] = [d.id];
    for (const c of crediteurs) {
      if (reste <= 0) break;
      if (c.tiersId && d.tiersId && c.tiersId !== d.tiersId) continue;
      if (matched.includes(c.id)) continue;
      matched.push(c.id);
      reste -= c.montant;
    }
    if (matched.length > 1 && reste <= 0) {
      propositions.push({
        ecritures: matched,
        montant: d.montant,
        score: 80,
      });
    }
  }

  return propositions.sort((a, b) => b.score - a.score).slice(0, 10);
}

function getLettragesExistants(compteCode: string): LettrageEffectue[] {
  const raw = localStorage.getItem('forsa_finance_lettrages');
  if (!raw) return [];
  try {
    const all: LettrageEffectue[] = JSON.parse(raw);
    return all.filter(l => l.reference === compteCode || l.type === 'compte');
  } catch {
    return [];
  }
}

export function effectuerLettrage(input: LettrageEffectueInput): boolean {
  try {
    const raw = localStorage.getItem('forsa_finance_lettrages');
    const all: LettrageEffectue[] = raw ? JSON.parse(raw) : [];

    const lettrage: LettrageEffectue = {
      id: `let-${Date.now()}`,
      date: new Date().toISOString(),
      ecrituresIds: input.ecrituresIds,
      montant: input.montant,
      type: input.type,
      reference: input.reference,
      userId: input.userId,
      userName: input.userName,
    };

    all.push(lettrage);
    localStorage.setItem('forsa_finance_lettrages', JSON.stringify(all));

    const entries = localDatabase.getTable(TABLES.JOURNAL_ENTRIES);
    for (const entry of entries as any[]) {
      for (const line of (entry.lines || [])) {
        if (input.ecrituresIds.includes(line.id)) {
          line.lettrage_id = lettrage.id;
          line.lettrage_date = lettrage.date;
        }
      }
      localDatabase.update(TABLES.JOURNAL_ENTRIES, entry.id, entry);
    }

    logger.info(`Lettrage effectué: ${input.reference} pour ${input.montant} DZD`);
    return true;
  } catch (error) {
    logger.error('Lettrage error', { error });
    return false;
  }
}

export function annulerLettrage(lettrageId: string): boolean {
  try {
    const raw = localStorage.getItem('forsa_finance_lettrages');
    if (!raw) return false;
    const all: LettrageEffectue[] = JSON.parse(raw);
    const idx = all.findIndex(l => l.id === lettrageId);
    if (idx === -1) return false;
    all.splice(idx, 1);
    localStorage.setItem('forsa_finance_lettrages', JSON.stringify(all));

    const entries = localDatabase.getTable(TABLES.JOURNAL_ENTRIES);
    for (const entry of entries as any[]) {
      for (const line of (entry.lines || [])) {
        if (line.lettrage_id === lettrageId) {
          delete line.lettrage_id;
          delete line.lettrage_date;
        }
      }
      localDatabase.update(TABLES.JOURNAL_ENTRIES, entry.id, entry);
    }

    logger.info(`Lettrage annulé: ${lettrageId}`);
    return true;
  } catch (error) {
    logger.error('Annulation lettrage error', { error });
    return false;
  }
}

export function getEcheancier(tiersId?: string, type?: 'client' | 'fournisseur'): {
  aEchoir: number;
  echues: Array<{ reference: string; montant: number; joursRetard: number }>;
  totalEchu: number;
} {
  try {
    const invoices = localDatabase.getTable(TABLES.INVOICES);
    const now = new Date();
    const echues: Array<{ reference: string; montant: number; joursRetard: number }> = [];
    let totalEchu = 0;
    let aEchoir = 0;

    for (const inv of invoices as any[]) {
      if (tiersId && inv.client_id !== tiersId) continue;
      if (inv.status === 'paid' || inv.status === 'cancelled') continue;

      const solde = (Number(inv.total_amount) || Number(inv.totalTTC) || 0) - (Number(inv.paid_amount) || 0);
      if (solde <= 0) continue;

      const dueDate = new Date(inv.due_date);
      if (dueDate < now) {
        const joursRetard = Math.floor((now.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));
        echues.push({
          reference: inv.invoice_number || inv.number || inv.id,
          montant: solde,
          joursRetard,
        });
        totalEchu += solde;
      } else {
        aEchoir += solde;
      }
    }

    return {
      aEchoir: Math.round(aEchoir * 100) / 100,
      echues: echues.sort((a, b) => b.joursRetard - a.joursRetard),
      totalEchu: Math.round(totalEchu * 100) / 100,
    };
  } catch (error) {
    logger.error('Echéancier error', { error });
    return { aEchoir: 0, echues: [], totalEchu: 0 };
  }
}
