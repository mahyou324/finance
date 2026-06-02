# Forsa Finance — Sécurité

## Authentication
- **Hash**: PBKDF2 (SHA-256 + sel, itérable)
- **Stockage**: localStorage clé `forsa_session`
- **Provider**: `AuthProvider` dans `src/components/providers/auth-provider.tsx`
- **Hook**: `useAuth()` → `{ user, loading, isAuthenticated, signIn, signOut }`

## Chiffrement au repos (`src/lib/security.ts`)
- **Algorithme**: AES-256-GCM avec IV aléatoire (12 bytes)
- **Dérivation**: PBKDF2, 600 000 itérations
- **Fonctions**: `encryptAtRest(data, password)`, `decryptAtRest(ciphertext, password)`
- **SecretManager**: Chiffre les secrets avec un master password

## MFA / TOTP
- `generateTOTPSecret()` : Génère un secret TOTP (RFC 6238)
- `generateBackupCodes()` : 8 codes de secours à usage unique
- Interface dans `/securite` (onglet MFA)

## RBAC (Role-Based Access Control)
Rôles définis dans `src/lib/config.ts` :
| Rôle | Accès |
|------|-------|
| super_admin | Toutes les permissions |
| admin | Gestion complète (sauf super_admin) |
| manager | Opérations courantes + équipe |
| accountant | Comptabilité, TVA, trésorerie |
| hr_manager | RH et paie uniquement |
| employee | Dashboard uniquement |
| viewer | Lecture seule |

## CSP (Content Security Policy)
```ts
generateCSP(): string  // → default-src 'self'; script-src 'self' ...
```

## Tamper Detection
```ts
computeDataChecksum(data: any): string  // HMAC-SHA256
```

## Audit Trail (`src/lib/audit-trail.ts`)
Toutes les actions sont journalisées :
- create / update / delete (CRUD sur toutes les tables)
- login / logout
- export
- Filtrage par action, table, date, utilisateur

## Anti-Fraude (`src/lib/anti-fraud.ts`)
6 règles de détection :
| Code | Règle | Severité |
|------|-------|----------|
| F001 | Facture en double | haute |
| F002 | Montant anormal (> 1M DA) | moyenne |
| F003 | Connexions suspectes (> 5/h) | haute |
| F004 | Suppression en masse (> 10/10min) | critique |
| F005 | Écart TVA (> 10%) | moyenne |
| F006 | Stock négatif | haute |
