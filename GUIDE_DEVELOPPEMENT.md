# Guide de Développement — Forsa Finance ERP

## Prérequis
- Node.js 20+
- npm

## Installation

```bash
git clone https://github.com/mahyou324/finance.git
cd finance
npm install
```

## Commandes

```bash
npm run dev -- -p 9002    # Serveur développement
npm run typecheck          # Vérification TypeScript
npm run build              # Build SSG → out/
npm test                   # Tests vitest (110)
npm run test:e2e           # Tests Playwright (32)
```

## Backend (optionnel)

```bash
cd backend
npm install
npm run dev                # API sur port 9003
npm run seed               # Données de démo
```

## Architecture

- **SSG**: `output: 'export'` en production, `undefined` en dev
- **Stockage**: LocalDatabase → IndexedDB → localStorage fallback
- **Auth**: localStorage (SHA-256 + salt) ou JWT backend
- **Composants**: shadcn/ui, Tailwind CSS, glassmorphism
- **Tests**: Vitest (jsdom) + Playwright

## Conventions

- Types dans `src/types/index.ts`
- Composants UI dans `src/components/ui/`
- Logique métier dans `src/lib/`
- Langue française, i18n FR/AR via LanguageContext
- Toujours `npm run typecheck` avant `npm run build`
