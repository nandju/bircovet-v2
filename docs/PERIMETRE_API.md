# Périmètre du mode connecté (API) — tous les modules, comme en démo

> Le filtrage « MVP » (`MVP_MODULES`, `MVP_HIDDEN_NAV_KEYS`, masquage de
> Mini Marc) est supprimé : en mode API comme en démo, **seuls les droits du
> rôle** (matrice `src/lib/permissions.ts` + réglages du DG) décident de ce
> qu'un utilisateur voit et peut faire. La console éditeur (module
> `plateforme`) reste fermée à tout compte de clinique (cloison dans
> `letters`/`canWith`) et n'est jamais envoyée par `GET /api/state`.

## Opérations : écrans ↔ registre `OPERATIONS`

Compte produit par `npm run ops:coverage` (analyse statique de `src/`,
`scripts/opsCoverage.ts`) et vérifié par `npm run test:rules` (aucun manque toléré).

| | Avant (27/11/2026) | Après |
|---|---|---|
| Services appelés par les écrans | 263 | 263 |
| dont exclus (démo, synchro simulée, console éditeur) | 12 | 12 |
| Déclarés dans `OPERATIONS` | 154 | 258 |
| Écrans couverts | 147 / 251 | **251 / 251** |
| Manquants | 104 | **0** |

Exclusions volontaires (`NOT_IN_API` dans `scripts/opsCoverage.ts`) :
`platformService` (sauf `trackCampaign`), `syncService` (synchronisation
simulée), `restoreBackup` et `simulateReminder` (outils de démonstration).
En mode API, `run()` les refuse (« Fonction de démonstration indisponible en
mode connecté. »).

Droits du registre : chaque opération reprend la règle du bouton de l'écran.
Quand l'écran l'ouvre à plusieurs modules, l'entrée porte des droits
alternatifs (`or`, vérifiés par `canRunOperation`) — traitements
(hospitalisation ou consultation), dettes fournisseurs (achats ou finances).
Les écrans rattachés au module `dashboard` (équipe, personnel, budgets,
matériel, protocoles, avals) gardent leurs contrôles fins dans les services
(DG, auteur, `canManage`…).

## Anti-boucle

Aucune opération automatique (useEffect / setInterval) n'est envoyée au
serveur : les seules (`alertes.scanner`, `annonces.suivi`) sont marquées
`{ auto: true }` et listées dans `LOCAL_ONLY_API_OPS`
(`src/lib/localOnlyOps.ts`) — vérifié par `test:rules`.

## Données confidentielles (`redactForRole`)

- salaires : DG (ou rôle à qui le DG ouvre `salaires`) uniquement ;
- dépenses confidentielles (masse salariale) : montant seul hors de ces rôles
  (les soldes de comptes restent justes) ;
- budgets : les siens + les budgets validés (imputation des commandes) ;
- personnel : hors DG, ses évaluations, objectifs et absences ; des collègues,
  seules les absences approuvées, sans motif ni note ;
- notifications : uniquement celles destinées à l'utilisateur ;
- `platform` et `demoPassword` jamais envoyés ; confrère limité aux dossiers partagés.

## Taille des requêtes

`POST /api/ops` accepte jusqu'à 10 Mo de JSON (`app.setup.ts`) : photos de
rapport de mission, justificatifs de dépense, logo.
