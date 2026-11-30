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
| `JWT_REFRESH_SECRET` | second secret long aléatoire |
| `API_PUBLIC_ORIGIN` | `https://<front>.vercel.app` — origine publique (CORS/documentation) |
| `NODE_ENV` | `production` |
| `GEMINI_API_KEY` | Mini Marc (facultatif — sinon « Assistant non configuré ») |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT` | Web Push (facultatif). Générer une fois : `pnpm --filter api exec web-push generate-vapid-keys` ; `VAPID_SUBJECT=mailto:contact@…` |
| `SENTRY_DSN` | Suivi des erreurs API (facultatif, offre gratuite) |

`SEED_PASSWORD` et `DATABASE_URL_TEST` **ne sont pas requis** au démarrage de l'API (seed démo / tests uniquement).

## Vercel — front (racine)

| Variable | Valeur |
|---|---|
| `NEXT_PUBLIC_API_URL` | `/api` (adresse relative — same-origin) |
| `API_ORIGIN` | `https://<api>.onrender.com` (cible de la réécriture `/api/*`, serveur seul) |
| `NEXT_PUBLIC_SENTRY_DSN` | Suivi des erreurs front (facultatif, offre gratuite) |

Build : `pnpm install --frozen-lockfile && pnpm build` · Node ≥ 20.9. Laisser `NEXT_PUBLIC_API_URL` et `API_ORIGIN` vides pour le mode démo localStorage.

## Suivi des erreurs (Sentry)

Un projet gratuit [sentry.io](https://sentry.io) suffit (5 000 erreurs/mois). Créer un projet « Next.js » pour le front et un projet « Node.js » pour l'API — ou un seul projet partagé. Mettre `SENTRY_DSN` sur Render et `NEXT_PUBLIC_SENTRY_DSN` sur Vercel. **Confidentialité** : `sendDefaultPii: false` + nettoyage forcé — corps de requête, en-têtes, cookies et query strings ne partent jamais (les corps peuvent contenir l'état de la clinique). Sans DSN, tout fonctionne sans suivi.

## Mises à jour : code et migrations

Vercel et Render redéploient à chaque `git push` sur `main`. **Règle : si le push contient un nouveau dossier `apps/api/prisma/migrations/…`, lancer d'abord :**

```bash
pnpm --filter api migrate:deploy:prod   # lit apps/api/.env.prod (base de prod)
```

puis pousser. La migration doit être en place **avant** que la nouvelle version de l'API démarre, sinon elle plantera sur les tables/colonnes manquantes. En cas d'oubli : lancer la commande puis redémarrer le service Render (« Manual Deploy → Restart »).

Vérifier après coup : `GET /api/health` → `{"status":"ok","database":"ok"}`, et la page Administration → Santé (section « Système ») côté DG.

## Sauvegardes

Trois couches, visibles dans Administration → Sauvegardes et Santé :

1. **Copies serveur** (`clinic_snapshots`) : chaque nuit à 2 h UTC si la version a changé, 14 dernières conservées ; plus une copie « avant migration » et « avant restauration » à chaque opération à risque. (La couche gratuite Neon ne garde que ~6 h d'historique : ces copies sont le filet de sécurité.)
2. **Fichier local** : « Télécharger une sauvegarde maintenant » (fichier `cliva-AAAA-MM-JJ-HHmm.json`), chiffrement AES-GCM optionnel par mot de passe.
3. **Dossier automatique** (PC Chrome/Edge) : le DG choisit un dossier, l'application y écrit une sauvegarde par jour à la première ouverture, les 30 dernières sont gardées.

L'historique (qui, quand, quel appareil, chiffré ou non) est dans `backup_logs`, visible par le DG.

## Restauration et retour arrière

**Restaurer des données** (DG) : Administration → Sauvegardes → « Restaurer une sauvegarde » → choisir le fichier `cliva-*.json` et retaper le nom de la clinique. L'API copie d'abord l'état actuel dans `clinic_snapshots` (« avant restauration »), puis remplace l'état en une transaction ; les autres postes rechargent automatiquement.

**Retour arrière sur le code** :

```bash
git revert <commit fautif>
git push
# si la version restaurée correspond à un schéma Prisma plus ancien et que la
# nouvelle migration avait déjà été déployée : les migrations Prisma sont
# additives — en général rien à faire côté base ; si le schéma devait
# réellement reculer, contacter l'équipe technique (jamais de migrate reset en prod).
```

**Retour arrière sur les données** : restaurer le fichier `cliva-*.json` le plus récent (dossier automatique ou téléchargement). Si aucun fichier n'est disponible, les copies serveur `clinic_snapshots` (quotidiennes + « avant migration »/« avant restauration ») sont le dernier recours — récupération manuelle par l'équipe technique.

## Passage aux offres payantes — réglages à faire

| Offre | Réglage à revoir au moment du paiement |
|---|---|
| **Render** (Starter, ~7 $/mois) | Plus de mise en veille : le ping externe sur `/api/health/live` devient inutile ; activer « auto-deploy » et les notifications d'échec |
| **Neon** (Launch) | Historique (PITR) jusqu'à 30 j : les snapshots applicatifs restent utiles mais la fenêtre de secours s'élargit ; autoscaling possible |
| **Vercel** (Pro) | Rien à changer — le proxy `/api/*` et les variables restent identiques |
| **Sentry** (Team) | Au-delà de 5 000 erreurs/mois : ajuster les quotas, activer les alertes vers e-mail/Slack |
| **Gemini** (payant) | Si le quota gratuit de Mini Marc est atteint : facturation sur AI Studio ; `GEMINI_MODEL` peut passer à un modèle plus capable |
| **UptimeRobot** (Pro) | Intervalle 30 s + alertes SMS si souhaité (le ping gratuit 5 min suffit à réveiller Render Starter, devenu inutile) |
| **Domaine + DNS** | `API_ORIGIN` (Vercel) et `API_PUBLIC_ORIGIN`/CORS (Render) si l'API déménage sur un sous-domaine dédié |
| **Sauvegarde externe** | Le dossier automatique du DG + une copie chiffrée hebdomadaire sur un second support restent recommandés quelle que soit l'offre |

## Remise à zéro de la production

```bash
pnpm --filter api reset:prod        # lit apps/api/.env.prod
```

Vide TOUTES les données (clinics, accounts, clinic_states, operations, refresh_tokens, clinic_snapshots) — tables et migrations conservées. Sécurité : `DATABASE_URL` doit contenir `prod` et le nom exact de la clinique doit être retapé. **Après `reset:prod` puis `seed:prod`, redémarrer le service sur Render** : le cache mémoire contient l'ancien état.

## Test local « comme en production »

`.env.local` : `NEXT_PUBLIC_API_URL=/api` + `API_ORIGIN=http://localhost:3001`. Lancer `pnpm dev:api` + `pnpm dev` : le front appelle `localhost:3000/api/*` → réécrit vers `localhost:3001/api/*` — cookie et refresh identiques à la prod.

## Scan d'alertes

Tâche serveur : démarrage + toutes les 15 min, **uniquement entre 6 h et 21 h UTC** (Abidjan = UTC, économise Neon la nuit). Écriture seulement si nouvelle alerte. `ALERT_SCAN_DISABLED=1` pour désactiver.
