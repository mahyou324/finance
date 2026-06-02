# Forsa Finance ERP — Logiciel de Gestion pour Entreprises Algériennes

**Forsa Finance** est un ERP algérien complet, 100% hors ligne, avec 44+ pages, conçu pour la gestion financière, RH, commerciale et comptable des PME/PMI en Algérie.

## Fonctionnalités

| Module | Pages | Fonctionnalités clés |
|--------|-------|----------------------|
| **Tableau de bord** | 1 | KPIs CFO/CEO, graphiques revenus/dépenses |
| **Ressources Humaines** | 5 | Employés, pointage, congés, notes de frais, dashboard RH |
| **Paie** | 2 | Calcul IRG/CNAS/CACOBATPH, bulletins PDF |
| **Facturation** | 2 | Factures TVA 19%/9%, devis, suivi |
| **Stock** | 3 | Produits, mouvements, rapports, seuils |
| **Achats** | 1 | Bons de commande, réception |
| **Production** | 1 | Nomenclatures, ordres de fabrication |
| **Clients / CRM** | 2 | CRUD clients, pipeline leads kanban |
| **Fournisseurs** | 1 | CRUD fournisseurs |
| **Comptabilité** | 1 | Journal, grand livre, balance, bilan, SCF |
| **Fiscalité** | 1 | G50, TVA, IRG, DAS, Conformité |
| **Trésorerie** | 1 | Banques, rapprochement, cashflow |
| **Budget** | 1 | Scénarios, suivi vs réel |
| **Analyse / BI** | 3 | BI dashboard, conseiller IA, anomalies |
| **POS** | 1 | Point de vente, sessions, tickets |
| **Projets** | 1 | Tâches, timesheets, kanban |
| **Calendrier** | 1 | Événements, congés |
| **Messagerie / Email** | 2 | Chat interne, emails, templates |
| **GED** | 1 | Documents, OCR, catégories |
| **Workflow** | 1 | Approbations multi-niveaux |
| **Automatisation** | 1 | Règles auto, tâches planifiées |
| **Sécurité** | 1 | Backup, audit, 2FA, intégrité |
| **Anti-Fraude** | 1 | 10 règles détection, score risque |
| **API** | 1 | Tokens, webhooks, logs |
| **Portail** | 1 | Accès externe clients/fournisseurs |
| **Paramètres** | 1 | 9 onglets : société, users, taxes, sync, devises... |

## Stack Technique

- **Frontend**: Next.js 14 SSG + TypeScript + Tailwind CSS + shadcn/ui
- **Stockage**: IndexedDB + localStorage avec chiffrement AES-256
- **Backend** (optionnel): Express.js + SQLite + JWT + multi-tenant
- **PWA**: Service Worker, manifest, offline
- **Desktop**: Electron wrapper
- **Infra**: Docker, Kubernetes, Nginx
- **Tests**: Vitest (110) + Playwright (32 e2e)

## Démarrage Rapide

```bash
# Frontend (100% offline)
npm install
npm run dev -- -p 9002
# → http://localhost:9002

# Backend API (optionnel)
cd backend
npm install
npm run dev
# → http://127.0.0.1:9003
```

Première connexion : créer un compte admin sur `/auth/register`.

## Déploiement

```bash
# Docker
docker compose -f docker-compose.yml up -d

# Kubernetes
kubectl apply -f k8s/

# Build production
npm run build  # → out/
```
