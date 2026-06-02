# CHANGELOG — Forsa Finance ERP

## Version 3.0.0 (Juin 2026)

### Phase 3 — Déploiement & Industrialisation
- **Docker**: Multi-stage frontend (nginx) + backend (node), docker-compose avec healthcheck
- **Kubernetes**: 5 manifests (namespace, configmap, backend/frontend deploy+service+PVC, ingress nginx+cert-manager)
- **CI/CD**: GitHub Actions (typecheck → test → build → docker)
- **Makefile**: 20 commandes (dev, build, test, docker-*, k8s-*, seed, electron-*)
- **PWA**: Service Worker v2, manifest, install prompt, offline page, push notifications
- **Electron**: main.js + preload.js + IPC bridge + provider
- **Seed data backend**: 1 admin, société, 4 clients, 3 fournisseurs, 5 produits, 5 employés, 10 factures

### Phase 2 — Backend API & Intégration
- **Backend Express** (port 9003): JWT, rate limiting, CORS, SQLite WAL (21 tables)
- **Auth JWT**: signToken/verifyToken, requireAuth/requireRole, refresh token rotation
- **Multi-tenant**: requireTenant/optionalTenant, isolation par company_id
- **2FA TOTP**: Setup/verify/disable avec QR code (speakeasy), login flow 2FA
- **Email SMTP**: Nodemailer pool, 4 templates HTML (facture/paie/rappel/alerte)
- **Webhooks**: HMAC-SHA256, 8 événements, logs livraison
- **Admin dashboard**: Stats, audit-logs, system-health, cleanup
- **Upload**: Multer 50MB, single/multiple/list/download/delete
- **Frontend hybride**: api-client.ts (JWT → fallback localStorage), AuthProvider 2FA, page login TOTP
- **Migrations**: v1-v6 SQLite appliquées automatiquement

### Phase 1 — ERP Offline Premium (44+ pages)
- **44 pages SSG**: Dashboard, RH, Paie, Facturation, Stock, Clients, Fournisseurs, Compta, Fiscalité, Trésorerie, Analyse, etc.
- **RBAC**: 7 rôles, 29 permissions, PermissionGuard, route guard
- **Pagination**: 25/page, sélecteur 10/25/50/100
- **ErrorBoundary**: Global, détails repliables + copie
- **Design**: Glassmorphism, sidebar premium 9 sections, header premium, dashboard CEO/CFO
- **IA multi-agents**: 11 agents (Gemini + FallbackProvider), analyse temps réel
- **Tests**: 110 vitest + 32 Playwright e2e
- **Modules**: Budget, POS, Import/Export, Multi-devises, Kanban, GED, OCR, Workflow, Anti-fraude, Sync, Notification engine, Audit trail, Conformité Algérie
- **Stockage**: IndexedDB + localStorage + chunking + chiffrement AES-256

## Version 1.0.0 (Juillet 2025)
- Migration Supabase → localStorage (100% offline)
- Calculs paie algériens (IRG, CNAS, CACOBATPH)
- Plan comptable SCF
- Facturation avec TVA 19%/9%
