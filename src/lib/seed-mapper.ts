// Mapping DB → UI : transforme les colonnes SQLite (snake_case) en propriétés camelCase
import type { DbInvoice, DbProduct, DbEmployee } from '@/types/database';

export interface DashboardInvoice {
  id: string;
  number: string;
  clientName: string;
  issueDate: string;
  dueDate: string;
  totalHT: number;
  totalTVA: number;
  totalTTC: number;
  status: string;
}

export interface DashboardEmployee {
  id: string;
  salary: number;
  status: string;
  firstName: string;
  lastName: string;
}

export interface DashboardProduct {
  id: string;
  name: string;
  quantity: number;
  price: number;
}

const STATUS_NORMALIZE: Record<string, string> = {
  payée: 'Payée', en_retard: 'En retard', en_attente: 'En attente',
  brouillon: 'Brouillon', annulée: 'Annulée', impayée: 'Impayée',
  due: 'En attente', sent: 'Envoyée', paid: 'Payée',
  cancelled: 'Annulée', draft: 'Brouillon',
};

function normalizeStatus(s: string): string {
  return STATUS_NORMALIZE[s.toLowerCase().replace(/ /g, '_')] || s;
}

export function toDashboardInvoice(db: DbInvoice): DashboardInvoice {
  return {
    id: db.id,
    number: db.number,
    clientName: db.client_name,
    issueDate: db.date,
    dueDate: db.due_date,
    totalHT: db.totalHT,
    totalTVA: db.totalTVA,
    totalTTC: db.totalTTC,
    status: normalizeStatus(db.status),
  };
}

export function toDashboardEmployee(db: DbEmployee): DashboardEmployee {
  return {
    id: db.id,
    salary: db.salary,
    status: db.status,
    firstName: db.first_name,
    lastName: db.last_name,
  };
}

export function toDashboardProduct(db: DbProduct): DashboardProduct {
  return {
    id: db.id,
    name: db.name,
    quantity: db.quantity,
    price: db.unit_price,
  };
}
