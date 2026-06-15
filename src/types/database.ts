// Database row types — correspondent aux colonnes SQLite (backend/src/database.ts)
// Ces types représentent les données brutes retournées par localDatabase.getTable()

export interface DbInvoice {
  id: string;
  company_id: string;
  number: string;
  client_id: string;
  client_name: string;
  date: string;
  due_date: string;
  totalHT: number;
  totalTVA: number;
  totalTTC: number;
  status: string;
  items?: string;
  notes?: string;
  payment_method?: string;
  created_at: string;
  updated_at: string;
}

export interface DbProduct {
  id: string;
  company_id: string;
  name: string;
  sku: string;
  description?: string;
  quantity: number;
  min_quantity: number;
  unit_price: number;
  cost_price?: number;
  category?: string;
  unit?: string;
  location?: string;
  barcode?: string;
  active: number;
  created_at: string;
  updated_at: string;
}

export interface DbEmployee {
  id: string;
  company_id: string;
  first_name: string;
  last_name: string;
  nss: string;
  cin?: string;
  birth_date?: string;
  hire_date?: string;
  email: string;
  phone?: string;
  address?: string;
  poste?: string;
  salary: number;
  category?: string;
  children?: number;
  bank_account?: string;
  emergency_contact?: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface DbClient {
  id: string;
  company_id: string;
  name: string;
  rc?: string;
  nif: string;
  email: string;
  phone: string;
  address?: string;
  totalPaid?: number;
  paidInvoices?: number;
  category?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface DbCrmLead {
  id: string;
  company_id?: string;
  name?: string;
  email?: string;
  phone?: string;
  status: string;
  created_at?: string;
  updated_at?: string;
}

export interface DbPurchaseOrder {
  id: string;
  company_id?: string;
  status: string;
  created_at?: string;
  updated_at?: string;
}

export interface DbProject {
  id: string;
  company_id?: string;
  status: string;
  created_at?: string;
  updated_at?: string;
}
