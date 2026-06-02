# Forsa Finance — Tests

## Stack
- **Vitest** v4.1.7
- **jsdom** (environment navigateur)
- **@testing-library/jest-dom** (matchers DOM)
- Coverage target : 85%

## Lancement
```bash
npm test                  # vitest run
npm run test:watch        # vitest watch mode
npm run test:coverage     # vitest run --coverage
```

## Fichiers de test
| Fichier | Tests | Description |
|---------|-------|-------------|
| `payroll-calculations.test.ts` | 30 | IRG, CNAS, CACOBATPH, TVA, scénarios complets |
| `database.test.ts` | 21 | CRUD, transactions, backup/restore, StorageAdapter |
| `anti-fraud.test.ts` | 12 | 6 règles F001-F006, score risque, alertes |
| `backup.test.ts` | 4 | Export/import backup, validation format |

## Tests non-vitest (exécution via `npx tsx`)
```bash
npx tsx src/lib/__tests__/ai-engine.test.ts       # 62 tests IA
npx tsx src/lib/__tests__/fallback-provider.test.ts # Tests FallbackProvider
npx tsx src/lib/__tests__/financial-calculations.test.ts # Tests calculs financiers
```

## Configuration (`vitest.config.ts`)
- `globals: true`
- `environment: 'jsdom'`
- Alias `@` → `./src`
- Exclut : `ai-engine`, `fallback-provider`, `financial-calculations` (custom runners)

## Setup (`src/lib/__tests__/setup.ts`)
- Mock localStorage (implémentation complète avec `key()`, `length`)
- Mock crypto.subtle (digest, encrypt, decrypt)
- Mock window events (dispatchEvent, addEventListener)

## Conventions d'écriture
- Importer depuis `@/lib/...` (alias)
- Utiliser `describe` / `it` / `expect` de vitest
- Prioriser `toBeCloseTo` pour les flottants
- Nettoyer localStorage dans `beforeEach` (via `localStorage.clear()`)
- Tests isolés : chaque `it()` ne dépend pas d'un autre
