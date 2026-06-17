## Goal
- Implémenter toutes les fonctionnalités manquantes (P0 à P3) identifiées dans la roadmap vs Odoo, étape par étape.

## Constraints & Preferences
- Ordre strict : P0 → P1 → P2 → P3
- Suivre les conventions du code existant (shadcn/ui, TypeScript strict, Tailwind, Next.js App Router)
- Chaque feature doit avoir : types, logique métier dans `src/lib/`, composants UI, page route
- L'utilisateur travaille aussi depuis l'app opencode → toujours vérifier `git status`/`git diff` avant modification
- 0 erreurs TypeScript après chaque modification (tsc --noEmit)
- 0 warnings ESLint après chaque modification

## Progress

### Done
- **P0** Multi-devises, Immobilisations, e-Invoicing DGI, Backup Cloud, Portail Employé
- **P1** Report Builder, Dashboard Builder, Multi-sociétés, Lot/N° série, MRP II, Signature électronique
- **P2** Fleet, CMMS, QMS, Help Desk, ATS, E-commerce, Paiement, Contrats (libs + pages + nav + rbac)
- **P3.1** Workflows email automatisés — `src/lib/email-workflows.ts`, `src/app/(app)/email/workflows/page.tsx`, + nav
- **P3.2** Timeline Activités — `src/lib/activity-timeline.ts`, `src/app/(app)/activites/page.tsx`, + nav
- **P3.3** GED Versioning — `src/lib/ged-versioning.ts`, `src/app/(app)/ged/versions/page.tsx`, + nav
- **P3.4** Planning Ordonnancement — `src/lib/planning.ts`, `src/app/(app)/planning/page.tsx`, + nav
- **P3.5** API Gateway avancée — usage tracking, webhook delivery logs + retry, `api-public.ts` étendu, page enrichie
- **P4.1** Tâches (Tasks) — `src/lib/taches.ts`, `src/app/(app)/taches/page.tsx`, + nav
- **P4.2** Notes (Sticky notes) — `src/lib/notes.ts`, `src/app/(app)/notes/page.tsx`, + nav
- **P4.3** Email Marketing / Campagnes — `src/lib/email-marketing.ts`, `src/app/(app)/email/marketing/page.tsx`, + nav
- **P4.4** Sondages & Formulaires — `src/lib/sondages.ts`, `src/app/(app)/sondages/page.tsx`, + nav
- **P4.5** Live Chat — `src/lib/live-chat.ts`, `src/app/(app)/live-chat/page.tsx`, + nav
- **P4.6** Field Service — `src/lib/field-service.ts`, `src/app/(app)/field-service/page.tsx`, + nav
- **P4.7** Approbations multi-niveaux — `src/lib/approbations.ts`, `src/app/(app)/approbations/page.tsx`, + nav
- **P4.8** Tableurs (Spreadsheet) — `src/lib/tableur.ts`, `src/app/(app)/tableur/page.tsx`, + nav
- **P4.9** VoIP / Téléphonie — `src/lib/voip.ts`, `src/app/(app)/voip/page.tsx`, + nav
- **P3.8** Mode mobile / PWA — `public/offline.html`, `src/components/pwa/offline-indicator.tsx`, SW v3 avec app shell caching, indicateur hors-ligne
- **P3.7** CI/CD — `.github/workflows/ci.yml`, `.github/workflows/release.yml`, `nginx.conf`, `.env.example`

### In Progress
- (none)

### Blocked
- (none)

## Key Decisions
- Modularité maintenue : chaque feature dans son fichier `src/lib/*.ts` + page route dédiée + navigation/rbac
- Toutes les nouvelles pages suivent le pattern existant : `'use client'`, hooks React, shadcn/ui, localStorage
- P3.5 étend le code existant (`api-public.ts`, page api-management) plutôt que de créer des fichiers séparés
- Planning utilise une semaine de 6 jours avec auto-planification basique intégrée
- P4.x ajoute les 9 modules manquants vs Odoo (Tâches, Notes, Email Marketing, Sondages, Live Chat, Field Service, Approbations, Tableurs, VoIP)

## Next Steps
- _(aucun — toutes les priorités P0 à P4 sont terminées)_

## Relevant Files
- `src/lib/rbac.ts` : toutes les routes et nav items pour P0-P4
- `src/components/layout/sidebar-nav.tsx` : ICON_MAP mis à jour pour toutes les nouvelles icônes
- `src/lib/*.ts` (P4) : taches.ts, notes.ts, email-marketing.ts, sondages.ts, live-chat.ts, field-service.ts, approbations.ts, tableur.ts, voip.ts
