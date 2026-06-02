# Forsa Finance — Base de données

## Architecture
Deux adapteurs implémentent `IStorageAdapter` :

### LocalStorageAdapter (fallback)
- Stockage synchrone via `localStorage`
- Préfixe : `forsa_finance_`
- 18 tables supportées (employees, invoices, products, etc.)
- Transactions : snapshots en mémoire avec rollback/commit
- `setTable()` pour écriture directe (backward compat)

### IndexedDBAdapter (recommandé)
- Stockage asynchrone avec cache synchrone localStorage (write-through)
- Database name: `forsa_finance_v2`, version 2
- 23 object stores
- `forceSync()` pour synchronisation manuelle cache→IndexedDB
- Auto-détection via `detectBestAdapter()` dans `src/lib/storage/factory.ts`

## Tables principales
| Table | Description |
|-------|------------|
| companies | Société / entreprise |
| employees | Employés |
| invoices | Factures clients |
| products | Produits / articles |
| clients | Clients |
| suppliers | Fournisseurs |
| payslips | Bulletins de paie |
| stock_movements | Mouvements de stock |
| journal_entries | Écritures comptables |
| chart_of_accounts | Plan comptable SCF |
| bank_accounts | Comptes bancaires |
| audit_logs | Journal d'audit |
| users | Utilisateurs de l'app |

## Utilisation
```ts
import { localDatabase } from '@/lib/database';

// CRUD
const emp = localDatabase.insert('employees', { first_name: 'Ahmed', salary: 80000 });
const found = localDatabase.findById('employees', emp.id);
localDatabase.update('employees', emp.id, { salary: 85000 });
localDatabase.delete('employees', emp.id);

// Transactions
localDatabase.withTransaction(() => {
  localDatabase.insert('invoices', { ... });
  localDatabase.update('products', id, { quantity: 5 });
});

// Backup
const backup = localDatabase.backup();
```

## Validation (Zod)
```ts
import { validateEmployee } from '@/lib/schemas';
const result = validateEmployee({ first_name: 'Ahmed', salary: 80000 });
if (!result.success) console.error(result.error);
```

## Integrity Check
```ts
const { valid, errors } = localDatabase.integrityCheck();
```
