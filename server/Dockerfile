# Image du serveur Cliva (Node 22). Le code TypeScript est exécuté par tsx (pas d'étape de compilation à oublier).
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm install --no-save tsx@4.20.6
COPY src ./src
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -qO- http://127.0.0.1:4000/health || exit 1
CMD ["npx", "tsx", "src/main.ts"]
