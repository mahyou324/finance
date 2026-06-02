# Forsa Finance — API Publique

## Présentation
L'API publique permet aux applications externes d'interagir avec Forsa Finance via des tokens API et webhooks.
Module : `src/lib/api-public.ts` | UI : `/api-management`

## Authentication
Chaque requête doit inclure un header `Authorization: Bearer <token>`.

### Tokens API
Créés dans `/api-management` avec 3 niveaux :
| Niveau | Accès |
|--------|-------|
| `read` | Lecture seule (GET) |
| `write` | Lecture + écriture (GET, POST, PUT, DELETE) |
| `admin` | Accès complet + gestion des tokens |

## Endpoints

### Health
```
GET /api/health → { status: 'ok', version: '2.0.0', timestamp }
```

### Stats
```
GET /api/stats → { tables, records, storage, lastBackup }
```

### Données
```
GET  /api/data/{table}          → Liste des enregistrements
GET  /api/data/{table}/{id}     → Détail d'un enregistrement
POST /api/data/{table}          → Créer (body JSON)
PUT  /api/data/{table}/{id}     → Mettre à jour
DELETE /api/data/{table}/{id}   → Supprimer
```

### Anti-Fraude
```
GET  /fraud/scan                  → Lancer scan
GET  /fraud/alerts                → Alertes
```

## Webhooks
8 événements disponibles :
- `invoice.created` / `invoice.updated` / `invoice.paid`
- `employee.created` / `employee.updated`
- `stock.low` (stock < 10)
- `fraud.alert` (nouvelle alerte fraude)
- `backup.completed`

Configuration dans `/api-management` (URL + événements).

## Exemples

### Lire les factures
```bash
curl -H "Authorization: Bearer <token>" https://localhost:9002/api/data/invoices
```

### Créer un employé
```bash
curl -X POST -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"first_name":"Ahmed","salary":80000}' \
  https://localhost:9002/api/data/employees
```

## Limites
- **100 requêtes/min** par token
- **1 MB max** par payload
- Tokens expirés : 403 Forbidden
