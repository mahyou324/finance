# Forsa Finance — Déploiement

## Modes de déploiement

### 1. Navigateur (web statique)
```bash
# Build frontend
cd finance
npm run build            # → out/

# Héberger sur n'importe quel serveur statique
npx serve out/           # ou Nginx, Netlify, GitHub Pages...
```
- Fonctionne sans backend (localStorage seulement)
- Pas d'API REST, pas de SQLite
- Idéal pour usage individuel

### 2. Mono-utilisateur (serveur Express)
```bash
# 1. Build frontend
cd finance
npm run build

# 2. Build backend
cd backend
npm run build

# 3. Lancer (frontend servi par Express sur :9003,
#    API REST sur :9003, SQLite dans backend/data/)
node dist/server.js
```
- Le backend sert `out/` en static + API REST sur le même port
- Port configurable via `FORSA_API_PORT` (défaut: 9003)
- SQLite journal WAL, migrations automatiques

### 3. Desktop (Electron + auto-updater)
```bash
# 1. Build frontend
cd finance
npm run build

# 2. Build backend
cd backend
npm run build

# 3. Package Electron
cd finance
npx electron-builder --win   # ou --mac, --linux
# → dist/Forsa Finance Setup-1.0.0.exe
```
- Serveur Node intégré (port aléatoire)
- Auto-updater via `electron-updater` (GitHub Releases)
- Menu natif (Fichier, Édition, Affichage, Aide)
- Fenêtre 1400×900, min 1200×700

## Prérequis

| Technologie | Version min |
|-------------|-------------|
| Node.js | 18+ |
| npm | 9+ |
| TypeScript | 5.x |
| better-sqlite3 | 11.x (backend) |
| Electron | 37.x (desktop) |

## Variables d'environnement

Copier `finance/.env.local` → adapter :

```env
# Port du backend API
FORSA_API_PORT=9003

# Chemin SQLite (défaut: backend/data/forsa.db)
FORSA_DB_PATH=C:/data/forsa.db

# App
APP_NAME=Forsa Finance
APP_ENVIRONMENT=production

# Clé API Gemini (optionnelle — fallback IA locale)
GOOGLE_GENAI_API_KEY=AIzaSy...

# SMTP notifications (optionnel)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=contact@forsatech.dz
SMTP_PASS=...
```

## Nginx (production web)

```nginx
server {
    listen 80;
    server_name forsa.finance;
    root /var/www/forsa/out;

    # SSG static files
    location / {
        try_files $uri $uri.html $uri/ /index.html;
    }

    # Cache immuable pour assets build
    location /_next/static {
        expires 365d;
        add_header Cache-Control "public, immutable";
    }

    # Proxy API vers backend Express
    location /api/ {
        proxy_pass http://127.0.0.1:9003;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

## Docker

```dockerfile
FROM node:20-alpine AS frontend
WORKDIR /app
COPY finance/package*.json ./
RUN npm ci
COPY finance/ .
RUN npm run build

FROM node:20-alpine AS backend
WORKDIR /app
COPY backend/package*.json ./
RUN npm ci
COPY backend/ .
RUN npm run build

FROM node:20-alpine
RUN apk add --no-cache python3 make g++  # better-sqlite3 native
WORKDIR /app
COPY --from=frontend /app/out ./out
COPY --from=backend /app/dist ./dist
COPY backend/node_modules ./node_modules
EXPOSE 9003
CMD ["node", "dist/server.js"]
```

## CI/CD (GitHub Actions)

```yaml
name: Build & Deploy
on: [push]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: cd finance && npm ci && npm run typecheck && npm run build
      - run: cd backend && npm ci && npm run build
      # Frontend: déploiement sur pages branch
      - run: cd finance && npx gh-pages -d out
```

## Mise à jour

- **Web**: rebuild frontend → remplacer `out/`
- **Serveur**: rebuild complet → redémarrer `node dist/server.js`
- **Desktop**: auto-updater ou télécharger nouvel installer
