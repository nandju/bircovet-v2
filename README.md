# Cliva — logiciel de gestion de clinique ou de cabinet vétérinaire

Cliva gère une clinique ou un cabinet vétérinaire, animaux de compagnie et de rente, en Côte d'Ivoire et en Afrique de l'Ouest : agenda, consultations, ordonnances, analyses, élevages, prophylaxie, pharmacie et stock, facturation en FCFA et Mobile Money, finances, équipe et organisation. Il fonctionne aussi hors réseau.

Version de l'application : voir `APP_VERSION` dans `src/lib/incidents.ts` (v86 au 14/12/2026). Schéma des données : `SCHEMA_VERSION` 45.

> Les données de démonstration sont fictives. La documentation complète (mode d'emploi, tutoriels, architecture, passation, grille tarifaire) est tenue dans les documents du projet.

## Dossiers

| Dossier | Contenu |
| --- | --- |
| `src/` | Application (Next.js, App Router). Pages dans `src/app/[locale]/(admin)/`, services métier dans `src/lib/services/`, référentiels dans `src/lib/` (pharmacie, normes biologiques, races, nouveau-nés, lexique…) |
| `console/` | Console de l'éditeur (licences, compteurs anonymes, publicités, analyses). Ne voit jamais les données des cliniques |
| `server/` | Socle serveur (synchronisation, paiements, licences, CLIVA AI, maintenance) ; secrets dans le `.env` du serveur, jamais dans git |
| `brand/` | Logo officiel et couleurs (bleu nuit #0E1822, lime #DEDF69, crème #F0EAE5) ; voir `brand/README.md` |
| `scripts/` | Tests des règles métier |

## Lancement

```bash
npm install
npm run dev           # http://localhost:3000
npm run build         # build de production
npm run lint
npm run test:rules    # 125 tests des règles métier
npm run console:build # console de l'éditeur (fichier HTML unique)
cd server && npm test # 63 tests du socle serveur
```

## Règles à garder

- Comptes, code, domaine et comptes marchands au nom de l'éditeur.
- L'éditeur ne voit jamais les données d'une clinique ; Cliva ne détient jamais l'argent d'une clinique.
- Toutes les ventes passent par la facture normalisée (FNE) ; pas de sous-déclaration.
- `LICENCE_PRIVATE_KEY` uniquement sur le serveur de l'éditeur, jamais sur un serveur de clinique ni dans git.
- Données médicales (posologies, normes) affichées comme repères « à valider », avec leur source.
- Documents imprimés : identité et coordonnées de la clinique (`Settings` et `docTemplate`), jamais un identifiant de connexion.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · next-intl (fr) · ApexCharts · FullCalendar.
