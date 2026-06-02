# Forsa Finance — Architecture

## Stack
- **Next.js 15.3** (SSG `output: 'export'`)
- **TypeScript** strict mode
- **Tailwind CSS** + shadcn/ui
- **localStorage** / **IndexedDB** via StorageAdapter pattern
- **Vitest** for testing
- **Electron** (desktop build)

## Core Architecture

### Storage Layer (`src/lib/storage/`)
```
IStorageAdapter (interface)
├── LocalStorageAdapter  (sync, legacy fallback)
└── IndexedDBAdapter     (async, write-through cache)
    └── Factory (detectBestAdapter → auto-select)
```

### Database (`src/lib/database.ts`)
Singleton `localDatabase` wrapping the active StorageAdapter. Exposes:
- `getTable<T>()`, `insert()`, `update()`, `delete()`, `findById()`, `findAll()`
- `beginTransaction()`, `commitTransaction()`, `rollbackTransaction()`
- `backup()`, `integrityCheck()`
- Auto-init silencieux au chargement du module

### Auth (`src/components/providers/auth-provider.tsx`)
- localStorage session (`forsa_session`)
- PBKDF2 (SHA-256 + sel) password hashing
- `useAuth()` hook: `{ user, loading, isAuthenticated, isFirstRun, signIn, signOut }`

### Routes
- `/auth/*` — Login / Register (first run)
- `/(app)/*` — 28 authenticated routes
- `/offline` — PWA offline fallback

### Key Libraries
| Library | Usage |
|---------|-------|
| recharts | Charts (dashboard, BI, cashflow) |
| lucide-react | Icons |
| zod | Runtime validation schemas |
| xlsx, jspdf, html2canvas | Export |
| @react-pdf/renderer | PDF generation |
| @google/generative-ai | AI (optional, Gemini) |

### PWA
- Service Worker (`/sw.js`): cache-first for static assets, network fallback
- Manifest (`/manifest.json`): standalone display, theme-color `#0ea5e9`
- Install prompt component
- 192x192 / 512x512 SVG icons

## Algeria Compliance
- IRG 2024: 6 progressive brackets (0%–35%)
- TVA: 19% standard / 9% réduit
- CNAS: 9% employé / 25% employeur
- CACOBATPH: 1.5%
- Barème config-driven in `TAX_CONFIG` (`src/lib/config.ts`)
