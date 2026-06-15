import { localDatabase } from '@/lib/database';

export interface ToolDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, any>;
  };
}

export interface ToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
}

type ToolHandler = (args: Record<string, any>) => any;

function fmt(n: number): string {
  return n.toLocaleString();
}

function avg(arr: number[]): number {
  return arr.length > 0 ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0;
}

function sum(arr: number[]): number {
  return arr.reduce((a, b) => a + (Number(b) || 0), 0);
}

const handlers: Record<string, ToolHandler> = {
  get_financial_summary: () => {
    const employees = localDatabase.getTable<any>('employees');
    const invoices = localDatabase.getTable<any>('invoices');
    const products = localDatabase.getTable<any>('products');
    const companies = localDatabase.getTable<any>('companies');
    const company = companies[0] || {};
    const salaryMass = sum(employees.map(e => Number(e.salary) || 0));
    const socialCharges = Math.round(salaryMass * 0.35);
    const stockMovements = localDatabase.getTable<any>('stock_movements');
    const purchaseCost = sum(stockMovements.filter(m => m.type === 'in').map(m => (Number(m.cost) || Number(m.unitCost) || 0) * (Number(m.quantity) || 0)));
    let revenue = 0, unpaid = 0, unpaidAmt = 0, paid = 0;
    invoices.forEach((inv: any) => {
      const amt = Number(inv.totalTTC) || 0;
      if (inv.status === 'Payée') { revenue += amt; paid++; }
      else { unpaid++; unpaidAmt += amt; }
    });
    const expenses = salaryMass + socialCharges + purchaseCost;
    return {
      company: company.name || 'N/A', secteur: company.industry || 'N/A',
      revenue: fmt(revenue), expenses: fmt(expenses), net_margin: fmt(revenue - expenses),
      salary_mass: fmt(salaryMass), employees: employees.length,
      products: products.length, unpaid_invoices: unpaid, unpaid_amount: fmt(unpaidAmt),
      paid_invoices: paid,
    };
  },

  get_stock_alerts: () => {
    const products = localDatabase.getTable<any>('products');
    const lowStock = products
      .filter((p: any) => (Number(p.quantity) || 0) < 10)
      .map((p: any) => ({ name: p.name, sku: p.sku || 'N/A', quantity: Number(p.quantity) || 0 }));
    return { total_products: products.length, alerts: lowStock.length, items: lowStock.slice(0, 20) };
  },

  get_unpaid_invoices: () => {
    const invoices = localDatabase.getTable<any>('invoices');
    const unpaid = invoices.filter((inv: any) => inv.status !== 'Payée');
    return {
      count: unpaid.length,
      total_amount: fmt(sum(unpaid.map(i => Number(i.totalTTC) || 0))),
      invoices: unpaid.slice(0, 15).map((i: any) => ({
        ref: i.reference || i.id, client: i.clientName || i.client,
        amount: fmt(Number(i.totalTTC) || 0), date: i.date || i.createdAt,
      })),
    };
  },

  get_employees: () => {
    const employees = localDatabase.getTable<any>('employees');
    const salaries = employees.map(e => Number(e.salary) || 0);
    return {
      count: employees.length,
      total_salary: fmt(sum(salaries)),
      average_salary: fmt(avg(salaries)),
      employees: employees.slice(0, 20).map((e: any) => ({
        name: `${e.firstName || ''} ${e.lastName || ''}`.trim() || e.name || 'N/A',
        poste: e.position || e.role || 'N/A', salary: fmt(Number(e.salary) || 0),
      })),
    };
  },

  get_accounting_summary: () => {
    const entries = localDatabase.getTable<any>('journal_entries');
    const accounts = localDatabase.getTable<any>('accounts');
    const totalDebit = sum(entries.map(e => Number(e.debit) || 0));
    const totalCredit = sum(entries.map(e => Number(e.credit) || 0));
    return {
      total_entries: entries.length,
      total_accounts: accounts.length,
      total_debit: fmt(totalDebit),
      total_credit: fmt(totalCredit),
      balance: fmt(totalDebit - totalCredit),
      balanced: totalDebit === totalCredit,
    };
  },

  get_treasury: () => {
    const accounts = localDatabase.getTable<any>('bank_accounts');
    const reconciliation = localDatabase.getTable<any>('reconciliation');
    const totalBalance = sum(accounts.map(a => Number(a.balance) || 0));
    const reconciled = reconciliation.filter((r: any) => r.status === 'reconciled').length;
    const totalRec = reconciliation.length;
    return {
      bank_accounts: accounts.length,
      total_balance: fmt(totalBalance),
      reconciliation_rate: totalRec > 0 ? Math.round((reconciled / totalRec) * 100) : 0,
      accounts: accounts.slice(0, 10).map((a: any) => ({
        name: a.name || a.bankName || 'N/A', balance: fmt(Number(a.balance) || 0),
      })),
    };
  },

  get_commercial: () => {
    const clients = localDatabase.getTable<any>('clients');
    const suppliers = localDatabase.getTable<any>('suppliers');
    return {
      total_clients: clients.length,
      total_suppliers: suppliers.length,
      clients: clients.slice(0, 10).map((c: any) => ({ name: c.name || c.companyName || 'N/A' })),
      suppliers: suppliers.slice(0, 10).map((s: any) => ({ name: s.name || s.companyName || 'N/A' })),
    };
  },

  search_products: (args: { query?: string }) => {
    const q = (args.query || '').toLowerCase();
    const products = localDatabase.getTable<any>('products');
    const filtered = q ? products.filter((p: any) =>
      (p.name || '').toLowerCase().includes(q) || (p.sku || '').toLowerCase().includes(q)
    ) : products;
    return {
      total: filtered.length,
      products: filtered.slice(0, 15).map((p: any) => ({
        name: p.name, sku: p.sku || 'N/A',
        quantity: Number(p.quantity) || 0, price: fmt(Number(p.price) || 0),
      })),
    };
  },

  search_invoices: (args: { status?: string; client?: string }) => {
    let invoices = localDatabase.getTable<any>('invoices');
    if (args.status) {
      invoices = invoices.filter((i: any) => (i.status || '').toLowerCase().includes(args.status!.toLowerCase()));
    }
    if (args.client) {
      invoices = invoices.filter((i: any) =>
        (i.clientName || i.client || '').toLowerCase().includes(args.client!.toLowerCase())
      );
    }
    return {
      count: invoices.length,
      total_amount: fmt(sum(invoices.map(i => Number(i.totalTTC) || 0))),
      invoices: invoices.slice(0, 15).map((i: any) => ({
        ref: i.reference || i.id, client: i.clientName || i.client,
        amount: fmt(Number(i.totalTTC) || 0), status: i.status || 'N/A',
      })),
    };
  },
};

export const toolDefinitions: ToolDefinition[] = Object.entries(handlers).map(([name, _fn]) => {
  const defs: Record<string, { description: string; parameters: Record<string, any> }> = {
    get_financial_summary: { description: "Get the company's complete financial summary including revenue, expenses, net margin, salary mass, unpaid invoices", parameters: { type: 'object', properties: {} } },
    get_stock_alerts: { description: 'Get products with low stock levels and inventory alerts', parameters: { type: 'object', properties: {} } },
    get_unpaid_invoices: { description: 'Get all unpaid invoices with client names, amounts, and dates', parameters: { type: 'object', properties: {} } },
    get_employees: { description: 'Get employee list with salaries, positions, and HR statistics', parameters: { type: 'object', properties: {} } },
    get_accounting_summary: { description: 'Get accounting summary with journal entries, accounts, and balance', parameters: { type: 'object', properties: {} } },
    get_treasury: { description: 'Get treasury data including bank accounts, balances, and reconciliation rate', parameters: { type: 'object', properties: {} } },
    get_commercial: { description: 'Get client and supplier lists', parameters: { type: 'object', properties: {} } },
    search_products: { description: 'Search products by name or SKU', parameters: { type: 'object', properties: { query: { type: 'string', description: 'Search query for product name or SKU' } } } },
    search_invoices: { description: 'Search invoices by status or client name', parameters: { type: 'object', properties: { status: { type: 'string', description: 'Filter by status (e.g. Payée, En attente)' }, client: { type: 'string', description: 'Filter by client name' } } } },
  };
  const d = defs[name];
  return { type: 'function' as const, function: { name, description: d.description, parameters: d.parameters } };
});

export function executeToolCall(toolCall: ToolCall): string {
  const handler = handlers[toolCall.function.name];
  if (!handler) return JSON.stringify({ error: `Tool ${toolCall.function.name} not found` });
  try {
    const args = JSON.parse(toolCall.function.arguments || '{}');
    const result = handler(args);
    return JSON.stringify(result);
  } catch (e: any) {
    return JSON.stringify({ error: e.message });
  }
}
