# Documentation Complète — Forsa Finance ERP

## Architecture
- **Frontend**: Next.js 14 SSG, TypeScript, Tailwind CSS, shadcn/ui
- **Stockage**: IndexedDB (primaire) + localStorage (fallback) + chiffrement AES-256
- **Backend** (optionnel): Express.js, JWT, SQLite WAL, multi-tenant, 2FA, webhooks
- **PWA**: Service Worker cache-first, offline page, install prompt, push notifications
- **Desktop**: Electron (main.js + preload.js + IPC bridge)

## Modules

### RH & Paie
- Gestion des employés (20+ champs, NSS, salaire, enfants, RIB)
- Pointage quotidien, heures suppléments (1.5x/2x)
- Congés (5 types, solde, workflow approbation)
- Notes de frais (catégories, statuts, workflow)
- Paie algérienne complète : Brut → CNAS 9% → IRG 0-35% → CACOBATPH 1.5% → Net
- Bulletins de paie PDF avec QR code

### Finance & Comptabilité
- Plan comptable SCF (700+ comptes, 6 classes)
- Journal, Grand Livre, Balance comptable
- Bilan et Compte de résultat automatiques
- Exercices comptables (ouverture/fermeture)
- Trésorerie : comptes bancaires, rapprochement, cashflow prévisionnel
- Budget : scénarios optimiste/pessimiste/réaliste
- Fiscalité algérienne : G50, TVA 19%/9%, IRG, DAS, Conformité fiscale
- Multi-devises avec taux de change

### Commercial
- Clients (CRUD, NIF, RC, conditions, historique)
- Factures (HT→TVA→TTC, timbre fiscal, statuts, PDF/Excel)
- Devis (CRUD → conversion facture)
- CRM (pipeline leads kanban, conversion)
- Fournisseurs (CRUD)
- Achats (bons de commande, réception)
- POS (point de vente, sessions, 4 modes paiement)

### Stock & Production
- Produits (SKU, prix, TVA, seuils min/max)
- Mouvements de stock (entrée/sortie/ajustement)
- Rapports (valorisation, rotation)
- Production (nomenclatures BOM, ordres de fabrication)

### IA & Analyse
- 11 agents IA spécialisés (stratégique, RH, stock, anomalies, compta, fiscal, etc.)
- Gemini API (optionnel) + FallbackProvider local
- BI Dashboard (tendances, marges, top clients)
- Détecteur d'anomalies (10 règles)
- Conseiller stratégique temps réel

### Sécurité
- RBAC (7 rôles, 29 permissions)
- 2FA TOTP (QR code)
- Anti-fraude (10 règles, score risque 0-100)
- Audit trail (2000 entrées, 11 types d'actions)
- Backup chiffré AES-256-GCM
- Conformité Algérie (SCF, DGI, calendrier fiscal)

### Automatisation
- Workflow multi-niveaux (N1/N2/N3, 8 modules)
- 12 règles d'automatisation
- Planificateur de tâches (cron)
- Webhooks (8 événements, HMAC-SHA256)

### Infrastructure
- Docker multi-stage, Docker Compose
- Kubernetes (5 manifests, ingress, cert-manager)
- CI/CD GitHub Actions
- Tests : 110 vitest + 32 Playwright e2e
