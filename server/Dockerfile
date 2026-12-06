# Image du serveur Cliva (Node 22). Le code TypeScript est exécuté par tsx (pas d'étape de compilation à oublier).
# Construite depuis la RACINE du dépôt : le serveur d'opérations exécute les règles de l'application (src/lib).
FROM node:22-alpine
WORKDIR /app/server
ENV NODE_ENV=production
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev && npm install --no-save tsx@4.20.6
COPY server/src ./src
COPY src/lib /app/src/lib
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -qO- http://127.0.0.1:4000/health || exit 1
CMD ["npx", "tsx", "src/main.ts"]
