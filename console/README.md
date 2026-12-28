# Cliva Console

Application **séparée** de Cliva, réservée à l'éditeur et à son équipe : cliniques clientes, formules,
abonnements et paiements, clés de licence, statistiques d'usage, équipe et journal.

Cliva (le logiciel des cliniques) ne contient plus aucun écran éditeur.

## Construire

```bash
npm install              # à la racine du dépôt (react, tailwind, esbuild…)
npm run console:build    # → console/dist/index.html (une seule page)
```

Avec le serveur de l'éditeur : `CLIVA_CONSOLE_API=https://api.editeur.example npm run console:build`.
Sans cette variable, la console fonctionne en **démonstration** (données d'exemple dans le navigateur,
clé de signature de démonstration).

## Clés de licence

- Une clé = contenu (clinique, formule, fonctions, utilisateurs, sites, échéance) + signature ECDSA P-256.
- La **clé privée** n'existe que sur le serveur de l'éditeur (`LICENCE_PRIVATE_KEY`, voir `server/deploy`).
  Générez la paire une fois : `cd server && npm run cle-licence`.
- La **clé publique** est donnée à Cliva au moment de sa construction (`NEXT_PUBLIC_LICENCE_PUBLIC_KEY`).
  Cliva vérifie la clé même sans Internet ; personne ne peut en fabriquer une.
- `console/src/demoKey.ts` contient une clé privée **de démonstration**, publique par nature : ne jamais
  l'utiliser pour de vraies licences.
- Une licence échue ou révoquée ne bloque jamais les données : la clinique revient au cœur de Cliva
  (patients, consultations, ordonnances, facturation, stock, caisse) et garde l'accès à tous ses dossiers.

## Statistiques d'usage

Chaque clinique envoie, une fois par jour, des **compteurs** (animaux, consultations, vaccinations,
animaux vaccinés en élevage, missions, ventes au comptoir, diagnostics posés et suspicions…) :
jamais un nom, un montant ou un dossier. Le serveur retire tout champ qui ne serait pas un nombre.
Si le DG de la clinique l'accepte (case « Envoyer aussi la liste des maladies comptées »), la liste
des maladies part aussi : un libellé de 60 caractères au plus et deux nombres (posés, suspectés).
La page Statistiques montre les maladies les plus notées, toutes cliniques confondues.

## Utilisateurs supplémentaires

Chaque formule a un prix d'utilisateur supplémentaire (10 000 FCFA par mois par défaut ; sans objet
pour une formule à utilisateurs illimités). Sur la fiche d'une clinique, « Utilisateurs supplémentaires »
s'ajoute au montant dû par période (×12 en annuel) et au nombre d'utilisateurs écrit dans la clé.
Route : `POST /api/plateforme/usage` (clinique) → file d'envois → `plat_usage` (espace éditeur).

## Rôles de la console

| Rôle | Peut |
|---|---|
| Propriétaire | tout, dont l'équipe, les formules et la révocation des clés |
| Développeur | voir, délivrer des clés, statistiques, fiches des cliniques |
| Assistant paiements et licences | voir, enregistrer des paiements, délivrer des clés, statistiques |
| Lecture seule | voir, statistiques |

Côté serveur : rôles `editeur` (propriétaire), `editeur_tech`, `editeur_paiements`.

## À faire pour la mise en production

- Connexion par e-mail, mot de passe et double authentification (la démo choisit un profil).
- Brancher les écrans sur les routes `/api/plateforme/*` (cliniques, paiements, licences, usage) à la place
  du stockage local de démonstration (`src/store.ts` regroupe toutes les actions).
- Héberger la console sur sa propre adresse (ex. `console.votre-domaine.ci`), distincte de Cliva.

## Publicités

Les cliniques ne créent pas de publicités : elles sont créées ici (page Publicités), ciblées par ville ou par
clinique, et poussées dans l'application des cliniques. Avec le serveur : `POST /api/plateforme/publicites`
(équipe éditeur) → file d'envois → table `clinic_ads` de chaque clinique ciblée → lue une fois par jour par
l'application (`GET /api/plateforme/publicites-recues`). Sans serveur : « Code de diffusion » d'une clinique,
à coller dans Cliva (Administration → Annonces). Les vues et les clics reviennent avec les compteurs d'usage.

## Analyses sanitaires

Page Analyses : par période et par zone (ville de la clinique), maladies à déclaration obligatoire (liste de
départ à valider avec les services vétérinaires officiels), campagnes, vaccinations par maladie visée,
molécules dispensées, et croisements maladie × molécule (où, quand). Ces nombres n'arrivent que des cliniques
dont le DG a accepté le partage des statistiques sanitaires.

## Ouvert ou fermé (v121)

- Catalogue des pages : `src/lib/navData.ts` (le menu de Cliva) ; fonctions dans les pages : `ZONES` dans `src/lib/opening.ts`, entourées de `<Zone id="…">` dans l'application.
- Livrer une nouveauté sans la montrer : ajouter son adresse (ou sa zone) à `NEW_ENTRIES`. Elle reste fermée chez les clients jusqu'à ce que la console l'ouvre ou la mette à l'essai.
- Le réglage de chaque clinique est signé avec la clé de l'éditeur. Avec le serveur : `POST /api/plateforme/ouvertures`, puis l'application le lit (`/mon-ouverture`) à l'ouverture et toutes les 30 minutes, sur le poste du directeur. Sans serveur : code à coller dans « Licence et abonnement ».
- Fermer masque la page ; ce n'est pas une barrière de sécurité, et rien n'est effacé.
