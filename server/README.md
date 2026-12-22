# Serveur Cliva

Monolithe **modulaire** : un seul serveur, découpé en modules isolés. **Un bug dans un module n'arrête pas les autres.**

## Lancer

```bash
npm install
npm test          # 62 tests : résilience, paiements, licences, serveur d'opérations, maintenance, CLIVA AI (PostgreSQL en mémoire, aucune installation)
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

## Serveur d'opérations : l'application multi-postes (module `synchro`)

C'est ce qui rend l'application **fonctionnelle à plusieurs postes dès maintenant**, sans réécrire ses 320 opérations.

- Le serveur garde la copie de référence de chaque clinique : une ligne par collection (`clinic_data`), une version (`clinic_head.rev`), le journal des opérations (`clinic_ops`), les comptes de connexion (`clinic_accounts`, mots de passe hachés scrypt). RLS sur toutes ces tables.
- Un poste envoie une **opération** (`POST /api/synchro/operation` : nom du service, saisie, clé d'opération, heure, identifiants créés). Le serveur exécute **la même fonction** que l'application (`src/lib/services`, via `src/lib/serverEntry.ts`), sous le compte du jeton, sur sa copie verrouillée (`FOR UPDATE`) : deux postes ne vendent pas le même dernier flacon.
- Droits : `src/lib/services/guard.ts` (matrice des droits + réglages du DG) puis les règles des services (`requireRole`). Le poste ne choisit jamais l'utilisateur.
- Même clé d'opération renvoyée = une seule exécution (réseau coupé). Opération sans effet = pas de nouvelle version.
- Le poste reçoit seulement les collections changées depuis sa version (`GET /api/synchro/etat?depuis=N`, interrogé toutes les 5 s). Les salaires ne quittent pas le serveur pour un autre rôle que le DG.
- Hors ligne : le poste garde ses opérations et les envoie au retour ; une opération refusée ensuite (stock pris par un autre poste) est annulée à l'écran avec un message.
- Installation : `POST /api/synchro/installer` (clé `CLIVA_SETUP_KEY`, une fois) avec les données du navigateur du DG ; connexion `POST /api/synchro/connexion` ; mots de passe de l'équipe `POST /api/synchro/comptes` (DG) ; `POST /api/synchro/mot-de-passe` ; journal `GET /api/synchro/journal` (DG).
- Côté application : `src/context/useServerSync.ts`, `src/lib/serverClient.ts`, page **Administration → Serveur et postes**.

Variables : `CLIVA_SECRET` (jetons), `CLIVA_SETUP_KEY` (installation), `CLIVA_ORIGINS` (adresses de l'application autorisées, CORS).

Limites connues (étape suivante) : la copie de référence est chargée en mémoire par clinique (adapté à une clinique, quelques dizaines de Mo) ; les photos voyagent dans les données (à sortir vers un stockage de fichiers) ; chaque poste reçoit toutes les données de la clinique, sauf les salaires. La migration vers des tables par module (ci-dessous) reste la cible.

## CLIVA AI (module `assistant`)

Conversation, rédaction et dictée par **DeepSeek** (`deepseek-flash`, transcription `POST /v1/tools/asr`), servies par le serveur Cliva :
connexion obligatoire, rôle pris dans le jeton, clé `DEEPSEEK_API_KEY` seulement sur le serveur, limite de débit par personne.
Seul le texte de la conversation (12 derniers messages) ou l'audio dicté part chez DeepSeek ; l'audio est converti en WAV 16 kHz
sur l'appareil, découpé en morceaux de 110 s par le serveur, jamais conservé. Routes : `POST /api/assistant/chat`, `POST /api/assistant/transcription`, `GET /api/assistant/etat`.

## Reprise module par module (cible)

Les écrans appellent des **services** (`src/lib/services/*.ts` côté application). Pour aller plus loin que le serveur d'opérations, on remplace un service par un module à tables (`/api/<module>`), un par un ; les écrans ne changent pas.

## Préenregistrement Cliva

Déployer le frontal Next et le serveur PostgreSQL de cette version. Initialiser la clinique, ses comptes et la synchronisation. Servir /inscription et /clients/inscriptions en HTTPS sur un domaine stable. Transmettre /api/synchro/portail au serveur sur cette même origine, sans cache ni journalisation des corps. Conserver les routes privées derrière leur authentification. Restreindre CLIVA_ORIGINS aux origines autorisées. Limiter aussi les requêtes au niveau du proxy et vérifier les quotas avec plusieurs téléphones derrière le même réseau.

Configurer sur le serveur uniquement, pour une clinique par portail.

- CLIVA_INTAKE_CLINIC correspond à l’identifiant serveur de la clinique.
- CLIVA_INTAKE_ORIGIN est l’origine HTTPS du frontal sans barre finale.
- CLIVA_INTAKE_WHATSAPP est le numéro de réception au format international, uniquement des chiffres.
- CLIVA_INTAKE_KEY est une clé stable de 64 caractères hexadécimaux, générée par exemple avec openssl rand -hex 32. La conserver hors du dépôt et la sauvegarder séparément. Toutes les instances doivent utiliser la même clé. Ne pas la remplacer sans migration des données.
- CLIVA_INTAKE_DAYS règle la conservation des demandes (30 jours par défaut).
- TWILIO_ACCOUNT_SID, TWILIO_VERIFY_SID et TWILIO_AUTH_TOKEN activent la vérification facultative du téléphone par SMS à la demande de l’équipe. Configurer les restrictions et le budget du fournisseur avant activation.

Connecter le poste au serveur dans Administration. Depuis les préenregistrements clients, tester le QR et le lien individuel avec des données fictives. Vérifier la réception, le rapprochement client et animal et le motif avant validation. WhatsApp envoie sur initiative du client une référence avec un lien destiné au personnel. La référence seule ne donne aucun accès au dossier. Vérifier l’identité même lorsque le téléphone est connu.

Le chiffrement applicatif couvre la collection serveur de préenregistrement configurée. Protéger séparément les postes, les dossiers importés, les sauvegardes et les journaux. Valider les accès et les durées de conservation avant ouverture au public.

## État corporel

Les silhouettes sont des repères graphiques indicatifs. Les planches fournies sont séparées. Vérifier les droits de diffusion avant toute publication. La comparaison de poids repose sur les limites en kg saisies par le praticien. Elle ne calcule pas la NEC. Examiner les animaux et adapter le barème au contexte. Les résultats d’un échantillon ne décrivent pas automatiquement tout le cheptel.

- [AAHA, Body condition scoring](https://www.aaha.org/globalassets/02-guidelines/weight-management/weightmgmt_bodyconditionscoring.pdf)
- [IFCE, Évaluer la note d’état corporel de son cheval](https://equipedia.ifce.fr/elevage-et-entretien/alimentation/nutrition-et-ration/evaluer-la-note-detat-corporel-de-son-cheval-une-necessite)
- [Penn State Extension, Body Condition Scoring as a Tool for Dairy Herd Management](https://extension.psu.edu/body-condition-scoring-as-a-tool-for-dairy-herd-management)
- [UNC, Body Condition Scoring Rabbit](https://research.unc.edu/wp-content/uploads/sites/61/2012/11/Body-Condition-Scoring-Rabbit.pdf)

## Relevé individuel du soir

Dans Rapports, ouvrir le rapport du jour et choisir la date avec le profil DG. Les fiches concernent tous les établissements. La notification interne du soir ouvre ce relevé. Les boutons de partage du rapport général restent séparés pour ne pas transmettre les fiches individuelles par erreur.

Le serveur vérifie chaque minute si la dernière échéance a déjà été traitée. CLIVA_REPORT_HOUR règle l’heure entière en UTC (20 par défaut, soit 20 h à Abidjan). Conserver le serveur et sa base actifs. Les postes transmettent leur activité par synchronisation. Les 90 derniers relevés restent disponibles et le bouton « Voir les mises à jour » recalcule la journée avec les données arrivées plus tard. Les missions affectées ne constituent pas une preuve de présence. Les actions reposent sur les comptes et opérations effectivement journalisées. Utiliser un compte nominatif par collaborateur.

En mode autonome, le minuteur fonctionne uniquement lorsque Cliva est ouvert, à 20 h UTC. À la réouverture, il reprend la dernière échéance manquée avec les données locales. Aucune livraison entre appareils indépendants. Pour une réception centralisée même si le DG ferme son navigateur, déployer la mise à jour serveur et connecter tous les postes à la même clinique. Aucun envoi par courriel ou WhatsApp.

Le champ « Famille des rapports » de la fiche article a priorité sur la catégorie, le rayon et les autres indications. Vérifier les anciens médicaments sans classement. Les sorties de stock au tarif indicatif et les ventes facturées en réunion sont deux mesures distinctes.

## Prophylaxie, bandes et reliquats

Mettre à jour ensemble les postes et le serveur. Sauvegarder la base avant migration. Les anciennes lignes de produit conservent leur mode de calcul par unité. Utiliser le nouveau mode seulement si l’article peut être fractionné.

1. Sur la fiche de pharmacie, préciser dans Usage clinique le contenu par unité de stock, l’unité utilisable et le délai de conservation autorisé après ouverture. Vérifier que les prix d’achat et de vente correspondent au contenant. Préférer une unité assez petite pour garder au plus trois décimales lors du prélèvement.
2. Dans Prophylaxie, ouvrir un modèle, déplier Produits et coût puis choisir le produit principal et Calculer par dose. Les champs de texte libre servent à documenter les consignes. Seuls les paramètres numériques structurés alimentent le calcul. Contrôler leur concordance avant impression. Pour un contenant d’un litre saisi en ml, indiquer 1 000 ml et exprimer la dose en ml.
3. Choisir l’effectif et la consommation moyenne par jour. Laisser l’effectif de la ligne vide pour utiliser celui de la bande. Une valeur saisie remplace cet effectif pour la ligne. Créer une nouvelle action en cas de variation de dose, de mortalité ou de changement de ration. Pour une ligne couvrant plusieurs jours, la prévision suppose que toute la quantité de produit est prélevée au début, sans présumer de la stabilité d’un mélange. Pour des prélèvements distincts, créer des actions distinctes aux dates réelles.
4. Le volume d’eau en litres est la consommation en ml par sujet et par jour multipliée par le nombre de sujets et la durée, divisée par 1 000. Pour l’aliment en tonnes, diviser les grammes cumulés par 1 000 000. Pour une dose en mg/kg vif, multiplier par la masse vive totale et la durée puis diviser par la concentration en mg par unité de produit. Ces calculs ne déterminent aucune posologie. La notice et l’avis vétérinaire restent nécessaires.
5. Vérifier le bilan dans le modèle puis à l’application. La vente au prorata et la marge sont des estimations, sans génération de facture. Le coût consommé utilise le coût par contenant. Le budget d’achat tient compte des stocks compatibles disponibles lors du calcul. Ne pas additionner les simulations de programmes concurrents comme si les stocks étaient réservés. Actualiser après chaque intervention.
6. Dans le détail du programme, confirmer les quantités réellement prélevées. Cocher la sortie du stock pour les lignes dosées du poste uniquement, le jour du prélèvement. Laisser décoché pour les produits déjà sortis, fournis par l’éleveur ou comptabilisés dans une autre intervention. Utiliser des actions séparées pour des provenances distinctes. L’historique des prélèvements conserve les références de lots. Les reliquats utilisables sont communs aux bandes du même établissement. Respecter les conditions de réutilisation et fermer les contenants non réutilisables avant tout nouveau prélèvement. Un contenant non configuré, à usage unique ou sans délai confirmé ne doit pas être géré comme un reliquat réutilisable. Les historiques ne sont pas déduits rétroactivement.
7. Dans le suivi des exploitations, sélectionner la bande et ouvrir Fiches techniques. Les références sont des exemples documentés, pas des normes locales. Les tableaux indiquent les unités et les valeurs manquantes. Les liens ouvrent les sources. Les interpolations sont des estimations à effectif constant dans la plage connue. Un ratio d’eau saisi par le praticien ou repris des relevés permet d’estimer l’abreuvement quand seule l’ingestion est renseignée. Les relevés saisis restent distincts. La somme des relevés ne comble pas les jours sans relevé.
