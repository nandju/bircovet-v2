# Serveur Cliva

Monolithe **modulaire** : un seul serveur, découpé en modules isolés. **Un bug dans un module n'arrête pas les autres.**

## Lancer

```bash
npm install
npm test          # 20 tests de résilience (PostgreSQL en mémoire, aucune installation)
npm run dev       # serveur de développement sur :4000 (PostgreSQL en mémoire)
DATABASE_URL=postgres://… CLIVA_SECRET=… npm start   # avec un vrai PostgreSQL
```

Déploiement sur VPS : `deploy/docker-compose.yml` (PostgreSQL 17, deux copies du serveur, HTTPS par Caddy, sauvegarde nocturne).

## Les 7 protections

| # | Panne | Ce qui se passe |
|---|---|---|
| 1 | Un module plante **au démarrage** (migration fausse, init en erreur) | Migration annulée en entier ; module « en échec » (503) ; **le serveur démarre quand même**. Seuls les modules `critical` bloquent le démarrage. |
| 2 | Un **bug dans une route** | La transaction est annulée (rien d'écrit à moitié), réponse 500 avec une **référence d'incident**, incident enregistré ; les autres requêtes et modules continuent. |
| 3 | Un module **enchaîne les erreurs** | Coupure **automatique** (règle `autoTrip`) ; il répond 503 ; le DG le rétablit après correction. |
| 4 | Le DG veut **couper un module** | `POST /admin/modules/:id { enabled:false, reason }` — effet immédiat, sans redémarrer. |
| 5 | Un **service extérieur** tombe (FNE, SMS, Telegram, Google) | L'appel ne se fait jamais pendant la vente : **file d'envois différés** (outbox) écrite dans la même transaction, **disjoncteur** (3 échecs → pause), réessais espacés (30 s → 6 h), « en échec » + incident après 8 essais. La vente n'est jamais bloquée. |
| 6 | Le **réseau coupe** pendant une vente et le téléphone renvoie | En-tête `Idempotency-Key` : la deuxième demande renvoie la première réponse, **pas de double vente**. |
| 7 | Un **bug de requête SQL** oublie le filtre clinique | **RLS PostgreSQL** : chaque transaction tourne sous le rôle `cliva_app` limité à `app.clinic_id` ; impossible de lire une autre clinique. Contraintes en base (stock jamais négatif, montants ≥ 0). |

Supervision : `GET /health` (vivant), `GET /health/ready` (base joignable), `GET /health/modules` (état de chaque module, disjoncteurs, envois en attente), `GET /admin/incidents` (DG).

## Écrire un module

```ts
export const monModule: ModuleDef = {
  id: "hospitalisation",            // routes sous /api/hospitalisation
  label: "Hospitalisation",
  migrations: [{ name: "001_tables", sql: `CREATE TABLE hospi_sejours (...clinic_id text NOT NULL...); ${rls("hospi_sejours")}` }],
  provides: { /* interface pour les autres modules */ },
  autoTrip: { errors: 10, windowMs: 60_000 },
  routes(r) {
    r.get("/sejours", async (_in, t) => t.sql.query("SELECT * FROM hospi_sejours"));   // RLS : clinique courante seulement
    r.post("/sejours", async ({ body }, t) => { t.requireRole("dg", "vet"); /* … */ }, { idempotent: true });
  },
  jobs: { "hospi.rappel": async (payload, jc) => { /* envoi différé */ } },
};
```

Règles :
- **Jamais** de lecture ou d'écriture dans les tables d'un autre module : passer par `t.use<Api>("autre")`. Si l'autre module est coupé, `use` lève une erreur 503 propre.
- Tout appel à un service extérieur passe par un **job** (`t.outbox.push`) et `jc.breaker("nom")`.
- Toute table métier a `clinic_id` et `${rls("table")}`.
- Toute écriture sensible (vente, paiement, entrée de stock) est `{ idempotent: true }`.
- Les règles métier lèvent `fail("message clair")` (400) ; tout le reste est un incident (500).

## Paiements en ligne et licences

Deux modules, isolés comme les autres :

- **`paiements`** : liens de paiement Mobile Money / carte via un intégrateur (CinetPay, PayDunya, Paystack, Wave…).
  - Une clinique encaisse ses factures sur **son** compte marchand (`POST /api/paiements/comptes`, clés chiffrées AES-256-GCM) ; l'éditeur encaisse licences et maintenance sur le sien. Cliva ne détient jamais l'argent d'une clinique.
  - Création du lien et vérification passent par la file d'envois, derrière un disjoncteur par intégrateur : s'il tombe, espèces, chèque et virement fonctionnent comme avant.
  - Webhook `POST /api/paiements/webhook/<intégrateur>` : signature vérifiée, journalisé (`payment_events`), puis **vérification auprès de l'intégrateur** avant de constater quoi que ce soit. Rejoué n fois = un seul paiement.
  - Montant encaissé enregistré en entier ; frais de l'intégrateur notés à part (dépense).
  - `POST /api/paiements/rapprochement` (à lancer chaque jour) : reconstate les paiements dont le webhook n'est jamais arrivé.
  - Seul l'intégrateur **simulé** est fourni. Un vrai branchement implémente l'interface `PaymentProvider` (création, vérification, signature) à partir de la documentation et du bac à sable de l'intégrateur choisi, puis `configurePayments({ providers: [...] })` dans `main.ts`.
- **`plateforme`** : suivi des licences et de la maintenance des cabinets, dans l'espace `editeur` (rôle `editeur`).
  - L'éditeur ne lit aucune donnée des cliniques ; chaque clinique a sa fiche `licence_status` dans son propre espace (`GET /api/plateforme/ma-licence`).
  - Le DG d'un cabinet demande un lien (`POST /api/plateforme/payer`) ; le paiement confirmé prolonge la couverture.
  - `POST /api/plateforme/rappels` (à lancer chaque jour) : un lien pour chaque échéance proche, au plus un par semaine et par cabinet, envoyé au DG.
  - Aucun blocage d'accès aux données en cas d'impayé.

Variables : `PUBLIC_URL` (adresse publique pour les webhooks).

## Reprise de l'application existante

Les écrans actuels appellent des **services** (`src/lib/services/*.ts` côté application) avec la même forme que ces routes. Le passage au serveur se fait module par module : on remplace un service local par un appel `fetch` vers `/api/<module>`, les écrans ne changent pas.
