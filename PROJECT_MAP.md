# Project Map — Forsa Finance ERP

## Structure

```
finance/
├── src/                    # Frontend Next.js 14 SSG
│   ├── app/               # 44+ routes SSG
│   │   ├── (app)/         # Pages authentifiées (dashboard, RH, paie, etc.)
│   │   ├── auth/          # Login / Register (avec 2FA TOTP)
│   │   ├── portal/        # Portail externe clients/fournisseurs
│   │   ├── offline/       # Page PWA hors ligne
│   │   ├── layout.tsx     # Root layout (AuthProvider, LanguageProvider)
│   │   └── globals.css    # Styles globaux + design system
│   ├── components/        # UI Components
│   │   ├── ui/            # shadcn/ui primitives + VirtualTable + Pagination + PermissionGuard
│   │   ├── layout/        # Sidebar, Header, NotificationBell
│   │   ├── providers/     # AuthProvider, ElectronProvider
│   │   ├── ai/            # AI Floating Assistant
│   │   ├── electron/      # Electron badge + provider
│   │   ├── pwa/           # ServiceWorkerRegister, InstallPrompt
│   │   └── [modules]/     # Components par module (rh/, paie/, stock/, etc.)
│   ├── lib/               # Business logic
│   │   ├── storage/       # Storage adapters (IndexedDB, localStorage, encrypted, chunking)
│   │   ├── i18n/          # LanguageContext FR/AR
│   │   ├── schemas/       # Zod schemas
│   │   ├── crm/           # CRM engine
│   │   ├── __tests__/     # 110 tests vitest
│   │   └── *.ts           # Modules métier (30+ fichiers)
│   ├── ai/                # Multi-agent AI system
│   │   ├── providers/     # Gemini, FallbackProvider, LocalEngine
│   │   ├── agents/        # 11 specialized agents
│   │   ├── flows/         # AI flows (generate-payslip)
│   │   └── service.ts     # Central AI service
│   ├── hooks/             # use-toast, use-mobile
│   └── types/             # TypeScript types
├── backend/               # Express.js API (optionnel)
│   └── src/
│       ├── middleware/    # Auth JWT, Tenant, Validate
│       ├── routes/        # Auth, TOTP, CRUD v1, Admin, Email, Webhooks, Upload
│       ├── services/      # Email, EmailTemplates, Webhook, Notifications
│       ├── database.ts    # SQLite + migrations v1-v6
│       ├── seed.ts        # Seed data
│       └── server.ts      # Entry point
├── public/                # PWA assets (manifest.json, sw.js, icons)
├── e2e/                   # 32 Playwright e2e tests
├── k8s/                   # 5 Kubernetes manifests
├── docs/                  # Documentation
├── electron/              # Electron main.js + preload.js
├── .github/workflows/     # CI/CD GitHub Actions
├── docker-compose.yml     # Docker orchestration
├── Dockerfile             # Frontend multi-stage
├── nginx.conf             # Nginx config
└── Makefile               # 20 commands
```
