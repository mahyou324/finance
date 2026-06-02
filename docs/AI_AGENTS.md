# Forsa Finance — Système IA Multi-Agents

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     AIService (service.ts)                   │
│  - chat() / generateInvestmentProposals() / detectAnomalies() │
│  - generateForecast() / generateKPIReport()                  │
│  - generateRecommendations() / getContext()                  │
└──────────┬──────────────────────────────────────┬───────────┘
           │                                      │
    ┌──────▼──────┐                      ┌───────▼────────┐
    │ GeminiProvider│                      │ FallbackProvider│
    │ (IA réelle)   │                      │ (IA locale)     │
    │ API Google AI │                      │ templates FR/AR │
    └───────────────┘                      └─────────────────┘
                                                      │
                                           ┌──────────▼──────────┐
                                           │  local-engine.ts     │
                                           │  - getCachedContext() │
                                           │  - generateProposals()│
                                           │  - detectAnomalies()  │
                                           │  - generateForecast() │
                                           │  - generateKPIReport()│
                                           └──────────────────────┘
```

## Providers

### GeminiProvider (`src/ai/providers/gemini.ts`)
- Utilise l'API Google AI (Gemini Pro)
- Nécessite `GOOGLE_GENAI_API_KEY` dans `.env.local`
- Activation automatique si la clé est présente
- Fallback vers FallbackProvider en cas d'erreur

### FallbackProvider (`src/ai/providers/fallback.ts`)
- Analyse les données réelles du localStorage
- Génère du JSON structuré (propositions, anomalies, prévisions)
- Support FR/AR via `setLanguage()`
- Fonctionne **100% hors-ligne**, sans API externe
- Utilisé par défaut si pas de clé Gemini

### Local Engine (`src/ai/providers/local-engine.ts`)
- Cache les snapshots des données entreprise
- Construit le `RichContext` (contexte enrichi)
- Détecte les anomalies multi-catégories
- Génère recommandations, KPIs, prévisions

## Agents Spécialisés (11)

| Agent | ID | Rôle |
|-------|----|------|
| Stratégique | `strategic` | Analyse financière, plans développement, objectifs SMART |
| Investissement | `investment` | ROI, risques, capital requis, étapes |
| RH & Paie | `hr` | Paie, CNAS, IRG, conformité sociale |
| Stock & Achats | `stock` | Stocks, réappro, fournisseurs |
| Comptable | `comptable` | SCF algérien, écritures, bilan |
| Fiscal | `fiscal` | TVA, IRG, IBS, TAP, DGI |
| Financier | `financier` | KPIs, trésorerie, cashflow, prévisions |
| Commercial | `commercial` | Ventes, clients, devis, fidélisation |
| Détection Anomalies | `anomalies` | 9 catégories, score risque, santé globale |
| Anti-Fraude | `antiFraude` | Fraude, contrôles internes, audit |
| Assistant Général | `chat` | Questions générales, automatisation |

### Détection automatique
Le système détecte l'agent pertinent par mots-clés dans la question :
```ts
getAgentsByKeyword(message) → Agent[]
```
Si la question contient "paie" → Agent RH, "TVA" → Agent Fiscal, "stock" → Agent Stock.

## Flux de données

1. `buildEnterpriseContext()` → snapshot localStorage (employés, factures, stock, etc.)
2. `buildSystemPrompt(context)` → prompt avec données réelles
3. `aiService.chat(messages, systemPrompt)` → réponse IA
4. Si Gemini échoue → `fallbackProvider.complete()` (mode dégradé)

## Tests

```bash
# 62 tests IA (constantes, détection sujets, JSON, confiance)
npx tsx src/lib/__tests__/ai-engine.test.ts
```

## Utilisation dans le code

```tsx
import { aiService } from '@/ai';
import { agents, getAgent, getAgentsByKeyword } from '@/ai/agents';

// Chat simple
const response = await aiService.chat([{ role: 'user', content: 'Message' }]);

// Propositions investissement
const proposals = await aiService.generateInvestmentProposals();

// Détection anomalies
const report = await aiService.detectAnomalies();

// Exécuter un agent spécifique
const agent = getAgent('fiscal');
if (agent) {
  const result = await agent.execute('Calcule l\'IRG pour 80000 DZD', context);
}

// Détection automatique d'agent
const matchedAgents = getAgentsByKeyword('Comment réduire ma TVA ?');
// → Agent Fiscal
```

## Interface utilisateur
- **AI Floating Assistant** : bouton flottant + popover de chat dans toute l'app
- **AI Status** : `/ai-status` affiche le provider actif (Gemini/local)
- **Configuration** : clé API Gemini dans `.env.local`

## Configuration

```env
# Activer Gemini (optionnel — fallback local automatique)
GOOGLE_GENAI_API_KEY=AIzaSy...
```
