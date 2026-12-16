/**
 * Messages types à placer sous un devis ou une estimation : ce que couvre la consultation,
 * et pourquoi son prix est indépendant de l'ordonnance, de la pharmacie et des soins.
 * Textes d'exemple écrits pour Cliva, modifiables dans Paramètres › Modèles de documents.
 */
import type { DemoDB } from "./types";

export interface PriceNote {
  id: string;
  title: string;
  text: string;
}

export const DEFAULT_PRICE_NOTES: PriceNote[] = [
  {
    id: "consultation",
    title: "Ce que comprend la consultation",
    text: [
      "Ce que comprend la consultation :",
      "• L'examen complet de l'animal par le vétérinaire, le diagnostic ou les hypothèses, les conseils et le plan de traitement.",
      "• Son prix est indépendant de l'ordonnance : les médicaments prescrits se paient à part, à notre pharmacie ou ailleurs.",
      "• Les soins et actes (injections, pansements, prélèvements, chirurgie…) sont facturés en plus, selon ce qui est fait.",
      "• Les analyses et examens complémentaires font l'objet d'un devis à part si besoin.",
      "Nous vous informons avant tout acte supplémentaire.",
    ].join("\n"),
  },
  {
    id: "visite-elevage",
    title: "Ce que comprend la visite d'élevage",
    text: [
      "Ce que comprend la visite d'élevage :",
      "• Le transport aller-retour jusqu'à l'exploitation.",
      "• La consultation du cheptel : examen des animaux et des bâtiments, autopsies si besoin, diagnostic, rapport écrit et recommandations.",
      "• Son prix est indépendant de l'ordonnance : les médicaments et vaccins se paient à part, selon les quantités utilisées ou prescrites.",
      "• Les actes réalisés sur place (vaccinations, traitements, prélèvements…) sont facturés en plus, au tarif indiqué.",
      "Le montant final dépend des actes réellement réalisés ; nous vous informons avant tout acte supplémentaire.",
    ].join("\n"),
  },
  {
    id: "estimation",
    title: "Estimation, pas facture",
    text: "Ce document est une estimation : il n'a pas de valeur de facture. Le document de vente est établi après la prestation, d'après les actes réalisés et les produits utilisés.",
  },
];

export const priceNotesOf = (db: DemoDB): PriceNote[] => {
  const custom = db.settings.docTemplate?.priceNotes;
  return custom?.length ? custom : DEFAULT_PRICE_NOTES;
};

/** Ajoute un message à la fin d'un texte de notes sans le dupliquer. */
export const appendNote = (current: string, text: string) => (current.includes(text.split("\n")[0]) ? current : [current.trim(), text].filter(Boolean).join("\n\n"));
