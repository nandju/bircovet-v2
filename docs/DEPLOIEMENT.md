# Déploiement — mise en ligne de test

Architecture : **front** Next.js (racine du dépôt) sur **Vercel**, **API** NestJS (`apps/api`) sur **Render** (offre gratuite, région Frankfurt — le service s'endort après 15 min sans requête), base PostgreSQL **Neon** dédiée « cliva-prod ».

Le front appelle l'API **via son propre domaine** (`/api/...`), réécrit par `next.config.ts` vers l'API Render. Indispensable : le cookie de renouvellement (`httpOnly`, `SameSite=Lax`, `Secure`, `path=/api/auth`) ne fonctionne qu'en same-origin. Ne jamais mettre l'URL Render dans `NEXT_PUBLIC_API_URL` en production.

## Ordre des opérations (première mise en ligne)

1. **Neon** : créer le projet et la base `cliva-prod` ; récupérer `DATABASE_URL` (pooler) et `DIRECT_URL` (sans `-pooler`).
2. **Local** : copier `apps/api/.env.prod.example` → `apps/api/.env.prod`, remplir toutes les valeurs (`PROD_*`, mots de passe temporaires).
3. `pnpm --filter api migrate:deploy:prod` — applique les migrations sur cliva-prod.
4. (optionnel) copier `apps/api/prisma/equipe-prod.example.json` → `equipe-prod.json` (ignoré par Git) : `[{ "name", "email", "roleId", "title", "phone" }]`.
5. `pnpm --filter api seed:prod` — crée LA clinique vide (schéma v23, un seul établissement, le DG + comptes d'équipe, compteurs à zéro, numérotation `FAC-0001`…, aucune donnée fictive). **Refuse de tourner si une clinique existe déjà.**
6. **Render** : créer le Web Service (voir variables ci-dessous), déployer.
7. **Vérifier** : `GET https://<api>.onrender.com/api/health` → `db: "up"` ; `/api/health/live` → `{"status":"ok"}`.
8. **Vercel** : importer le dépôt (racine), renseigner les variables, déployer. Tester : connexion DG → changement de mot de passe → F5 (session conservée) → création d'un client.
9. **Réveil Render** (optionnel) : ping externe toutes les 5-10 min sur `/api/health/live` (UptimeRobot, cron-job.org — ne touche pas Neon).

## Render — `apps/api`

| Champ | Valeur |
|---|---|
| Root directory | `apps/api` |
| Build | `pnpm install --frozen-lockfile && pnpm --filter api build` (depuis la racine : `pnpm install --frozen-lockfile && pnpm --filter api build`) |
| Start | `pnpm --filter api start` (ou `node dist/main.js` si root = `apps/api` : `node dist/main.js`) |

`build` lance `prisma generate` avant `tsup` (le client généré n'est pas dans Git). Le service écoute `process.env.PORT` sur `0.0.0.0`, `trust proxy` activé (limitation par IP du login via `X-Forwarded-For`).

| Variable | Rôle |
|---|---|
| `DATABASE_URL` | Neon pooler — cliva-prod |
| `DIRECT_URL` | Neon direct — migrations |
| `JWT_SECRET` | secret long aléatoire |
| `API_PUBLIC_ORIGIN` | `https://<front>.vercel.app` — origine publique (CORS/documentation) |
| `NODE_ENV` | `production` |

`SEED_PASSWORD` et `DATABASE_URL_TEST` **ne sont pas requis** au démarrage de l'API (seed démo / tests uniquement).

## Vercel — front (racine)

| Variable | Valeur |
|---|---|
| `NEXT_PUBLIC_API_URL` | `/api` (adresse relative — same-origin) |
| `API_ORIGIN` | `https://<api>.onrender.com` (cible de la réécriture `/api/*`, serveur seul) |

Build : `pnpm install --frozen-lockfile && pnpm build` · Node ≥ 20.9. Laisser les deux vides pour le mode démo localStorage.

## Sauvegardes

Base gratuite ≈ 6 h d'historique → l'API maintient une table `clinic_snapshots` : copie chaque nuit à 2 h (UTC) **seulement si la version a changé**, 14 dernières copies conservées. Le DG peut aussi télécharger l'état complet : `GET /api/backup/export` (bouton « Exporter la sauvegarde » sur `/administration/demo`, accessible au DG connecté).

## Remise à zéro de la production

```bash
pnpm --filter api reset:prod        # lit apps/api/.env.prod
```

Vide TOUTES les données (clinics, accounts, clinic_states, operations, refresh_tokens, clinic_snapshots) — tables et migrations conservées. Sécurité : `DATABASE_URL` doit contenir `prod` et le nom exact de la clinique doit être retapé. **Après `reset:prod` puis `seed:prod`, redémarrer le service sur Render** : le cache mémoire contient l'ancien état.

## Test local « comme en production »

`.env.local` : `NEXT_PUBLIC_API_URL=/api` + `API_ORIGIN=http://localhost:3001`. Lancer `pnpm dev:api` + `pnpm dev` : le front appelle `localhost:3000/api/*` → réécrit vers `localhost:3001/api/*` — cookie et refresh identiques à la prod.

## Scan d'alertes

Tâche serveur : démarrage + toutes les 15 min, **uniquement entre 6 h et 21 h UTC** (Abidjan = UTC, économise Neon la nuit). Écriture seulement si nouvelle alerte. `ALERT_SCAN_DISABLED=1` pour désactiver.
