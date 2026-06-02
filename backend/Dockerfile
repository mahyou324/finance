# Backend Express + SQLite
FROM node:20-alpine
WORKDIR /app

RUN apk add --no-cache python3 make g++ sqlite

COPY backend/package*.json ./
RUN npm ci

COPY backend/ .

RUN npm run build

EXPOSE 9003

VOLUME [ "/app/data" ]

ENV FORSA_API_PORT=9003
# Production: override JWT_SECRET and JWT_REFRESH_SECRET via env or docker-compose
# If unset, a random 256-bit secret is generated at each startup (invalidates sessions on restart)

CMD ["node", "dist/server.js"]
