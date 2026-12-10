/**
 * Phrases préenregistrées pour la saisie rapide (campagne, ordonnance rapide, consultation) :
 * un clic ajoute la phrase au champ. La clinique ajoute les siennes.
 */
import type { DemoDB } from "./types";

export const QUICK_PRESETS = {
  motif: ["Vaccination", "Rappel de vaccin", "Déparasitage", "Contrôle", "Diarrhée", "Vomissements", "Ne mange plus", "Toux", "Démangeaisons", "Puces ou tiques", "Plaie", "Boiterie", "Abattement", "Problème de peau", "Écoulement des yeux", "Stérilisation (demande)"],
  constat: ["Bon état général", "Animal vif", "Abattu", "Fièvre", "Déshydraté", "Maigre", "Puces visibles", "Tiques visibles", "Plaie", "Diarrhée", "Toux", "Jetage nasal", "Lésions de peau", "Boiterie", "Muqueuses pâles", "Rien d'anormal à l'examen rapide"],
  discussion: ["Traitement expliqué", "Revenir si l'état s'aggrave", "Rappel de vaccin programmé", "Déparasitage à prévoir", "Conseils d'alimentation donnés", "Stérilisation proposée", "Devis remis", "Consultation complète conseillée", "Hygiène du couchage expliquée", "Isoler l'animal malade"],
} as const;

export type PresetKind = keyof typeof QUICK_PRESETS;

export const PRESET_LABELS: Record<PresetKind, string> = { motif: "Motifs", constat: "Constats", discussion: "Échange avec le propriétaire" };

export const presetsOf = (db: DemoDB, kind: PresetKind) => [...QUICK_PRESETS[kind], ...(db.settings.quickPresets?.[kind] ?? []).filter((x) => !(QUICK_PRESETS[kind] as readonly string[]).includes(x))];

/** Ajoute une phrase à un texte (séparée par une virgule, sans doublon). */
export const addPhrase = (text: string, phrase: string) => {
  const t = text.trim();
  if (!t) return phrase;
  if (t.toLowerCase().includes(phrase.toLowerCase())) return t;
  return `${t.replace(/[.,;]\s*$/, "")}, ${phrase.charAt(0).toLowerCase()}${phrase.slice(1)}`;
};
