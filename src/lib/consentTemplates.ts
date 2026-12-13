/**
 * Modèles de formulaires de consentement (textes génériques rédigés pour Cliva).
 * Ce sont des modèles : chaque clinique les relit, les adapte et les fait valider (conseil juridique, ordre professionnel).
 */
export interface ConsentTemplate {
  id: string;
  title: string;
  /** Champs à remplir avant impression. */
  needsAct: boolean;
  body: string;
}

export const CONSENT_TEMPLATES: ConsentTemplate[] = [
  {
    id: "chirurgie",
    title: "Consentement éclairé : chirurgie et anesthésie",
    needsAct: true,
    body: `Je soussigné(e), propriétaire ou représentant du propriétaire de l'animal désigné ci-dessus, autorise l'équipe vétérinaire à pratiquer l'intervention suivante : {acte}.

Le vétérinaire m'a expliqué la nature de l'intervention, son but, son déroulement, les alternatives possibles et les soins à prévoir après l'opération.

J'ai été informé(e) que toute anesthésie et toute chirurgie comportent des risques, même chez un animal en bonne santé (réactions aux produits, complications cardiaques ou respiratoires, saignement, infection, retard de cicatrisation), pouvant aller exceptionnellement jusqu'au décès.

J'autorise le vétérinaire à réaliser les gestes complémentaires rendus nécessaires par une découverte ou une complication pendant l'intervention, dans l'intérêt de l'animal ; je serai prévenu(e) dès que possible.

Je déclare avoir signalé tout traitement en cours, maladie connue ou incident lors d'une anesthésie précédente, et avoir respecté les consignes de jeûne.

Coût estimé : {cout}. Ce montant peut évoluer en cas de complication ou de soins supplémentaires ; je serai informé(e) de tout dépassement significatif.`,
  },
  {
    id: "sedation",
    title: "Consentement : sédation ou anesthésie pour examen ou soin",
    needsAct: true,
    body: `J'autorise la sédation ou l'anesthésie de mon animal pour : {acte}.

Le vétérinaire m'a informé(e) des bénéfices attendus et des risques liés aux produits utilisés. J'ai signalé les traitements en cours et les antécédents connus.

Coût estimé : {cout}.`,
  },
  {
    id: "hospitalisation",
    title: "Consentement : hospitalisation",
    needsAct: true,
    body: `J'autorise l'hospitalisation de mon animal pour : {acte}.

J'ai été informé(e) des examens et traitements prévus, de la durée estimée du séjour, des horaires de visite et des modalités de nouvelles. J'autorise les soins d'urgence nécessaires en cas d'aggravation ; l'équipe s'efforcera de me joindre au préalable.

Coût estimé : {cout} (hors complications). Un acompte peut être demandé.`,
  },
  {
    id: "soins",
    title: "Consentement : consultation, examens et soins",
    needsAct: true,
    body: `J'autorise l'équipe vétérinaire à examiner mon animal et à réaliser les examens et soins suivants : {acte}.

Le vétérinaire m'a expliqué leur intérêt, leurs limites et leur coût estimé : {cout}.`,
  },
  {
    id: "euthanasie",
    title: "Demande et consentement : euthanasie",
    needsAct: false,
    body: `Je soussigné(e), propriétaire ou représentant habilité du propriétaire de l'animal désigné ci-dessus, demande et autorise son euthanasie.

Je certifie être le propriétaire de l'animal ou habilité à prendre cette décision, et que l'animal n'a mordu ni griffé personne au cours des 15 derniers jours (à défaut, je l'ai signalé au vétérinaire).

Le vétérinaire m'a expliqué le déroulement de l'acte. Devenir du corps choisi : {devenir}.`,
  },
  {
    id: "autopsie",
    title: "Demande et autorisation d'autopsie",
    needsAct: true,
    body: `Je soussigné(e), propriétaire ou représentant du propriétaire de l'animal ou du lot désigné ci-dessus, demande et autorise la réalisation d'une autopsie : {acte}.

Le vétérinaire m'a expliqué que l'autopsie consiste à examiner le corps et les organes pour rechercher la cause de la mort, que des prélèvements peuvent être envoyés à un laboratoire, et qu'elle ne permet pas toujours de conclure, notamment si le cadavre n'est pas frais.

Le corps ne pourra pas être restitué dans son état d'origine. Devenir du corps après l'autopsie : {devenir}.

Coût estimé (autopsie et analyses éventuelles) : {cout}.`,
  },
  {
    id: "refus",
    title: "Refus de soins ou sortie contre avis",
    needsAct: true,
    body: `Je reconnais que le vétérinaire m'a recommandé : {acte}.

Il m'a informé(e) des risques que présente pour mon animal l'absence de ces soins ou sa sortie anticipée. Je refuse néanmoins cette recommandation, en connaissance de cause, et dégage la clinique de toute responsabilité quant aux conséquences de ce refus.`,
  },
];
