/**
 * Schéma v25 : organisation de la clinique. Ajoute un organigramme de démonstration (postes,
 * fiches de poste, remplaçants, interactions) et une première série de fiches de process.
 */
import { isoDay } from "./format";
import type { DemoDB, OrgPosition, ProcessSheet } from "./types";

let n = 0;
const t = (text: string, frequency: OrgPosition["tasks"][number]["frequency"] = "quotidien") => ({ id: `tk-${++n}`, text, frequency });
const ii = (withPositionId: string, subject: string, frequency?: string) => ({ id: `it-${++n}`, kind: "interne" as const, withPositionId, subject, frequency });
const ie = (partner: string, subject: string, frequency?: string) => ({ id: `it-${++n}`, kind: "externe" as const, partner, subject, frequency });

function positions(now: string, users: Set<string>): OrgPosition[] {
  const h = (...ids: string[]) => ids.filter((x) => users.has(x));
  const list: Omit<OrgPosition, "updatedAt">[] = [
    {
      id: "pos-dg", order: 1, title: "Directrice générale, vétérinaire", department: "Direction", holderIds: h("u-dg"), backupId: "pos-vet",
      mission: "Diriger la clinique, garantir la qualité des soins et l'équilibre financier, décider des recrutements, des congés et des investissements.",
      tasks: [t("Valider les consultations, les remises et les sorties de stock sensibles"), t("Décider des congés et permissions sous 72 h", "hebdomadaire"), t("Suivre la caisse, les marges et les impayés", "hebdomadaire"), t("Animer la réunion d'équipe", "mensuel"), t("Valider les fiches de process et les protocoles", "ponctuel")],
      responsibilities: ["Décisions financières et achats importants", "Gestion du personnel", "Conformité (Ordre, ARTCI, services vétérinaires)"],
      skills: ["Médecine vétérinaire", "Gestion d'entreprise", "Management"],
      interactions: [ii("pos-vet", "Cas complexes, planning des consultations", "Chaque jour"), ii("pos-acc", "Caisse, stock, réclamations", "Chaque jour"), ii("pos-cpt", "Comptabilité, déclarations, paie", "Chaque mois"), ie("Services vétérinaires de l'État", "Déclarations, campagnes de vaccination", "Au besoin"), ie("Banque", "Trésorerie, crédits", "Chaque mois")],
      leaveRule: "Pas de congé en même temps que le vétérinaire praticien.",
    },
    {
      id: "pos-vet", order: 2, parentId: "pos-dg", title: "Vétérinaire praticien", department: "Clinique", holderIds: h("u-vet1"), backupId: "pos-dg",
      mission: "Assurer les consultations, la chirurgie, l'hospitalisation et les ordonnances des animaux de compagnie.",
      tasks: [t("Consulter, poser le diagnostic et rédiger le compte rendu"), t("Rédiger et valider les ordonnances"), t("Suivre les animaux hospitalisés matin et soir"), t("Mettre à jour les protocoles de soins", "mensuel")],
      responsibilities: ["Actes médicaux et chirurgicaux", "Prescription", "Encadrement de l'assistant"],
      skills: ["Médecine et chirurgie des carnivores", "Imagerie de base", "Relation client"],
      interactions: [ii("pos-asst", "Préparation des soins, hospitalisation", "Chaque jour"), ii("pos-acc", "Rendez-vous, file d'attente, ordonnances à délivrer", "Chaque jour"), ie("Clients propriétaires", "Explications, compte rendu, consentement", "Chaque jour"), ie("Laboratoires d'analyses", "Prélèvements et résultats", "Chaque semaine")],
    },
    {
      id: "pos-vet-rural", order: 3, parentId: "pos-dg", title: "Vétérinaire productions animales", department: "Rural et élevages", holderIds: h("u-vet2"), backupId: "pos-vet",
      mission: "Suivre les élevages clients : visites, prophylaxie, prises en charge, rapports de visite.",
      tasks: [t("Planifier et réaliser les visites d'élevage", "hebdomadaire"), t("Appliquer et suivre les programmes de prophylaxie", "hebdomadaire"), t("Rédiger les rapports de visite"), t("Conseiller les éleveurs sur la biosécurité", "ponctuel")],
      responsibilities: ["Santé des cheptels suivis", "Rapports de visite", "Encadrement de l'assistante terrain"],
      skills: ["Productions animales", "Épidémiologie", "Conduite d'élevage"],
      interactions: [ii("pos-asst-terrain", "Tournées, matériel, prélèvements", "Chaque jour"), ii("pos-acc", "Commandes de vaccins et de médicaments", "Chaque semaine"), ie("Éleveurs", "Visites, conseils, rapports", "Chaque semaine"), ie("Fournisseurs de vaccins", "Disponibilité, chaîne du froid", "Chaque mois")],
    },
    {
      id: "pos-asst", order: 4, parentId: "pos-vet", title: "Assistant technique vétérinaire", department: "Clinique", holderIds: h("u-asst1"), backupId: "pos-asst-terrain",
      mission: "Préparer les soins, assister le vétérinaire, entretenir le matériel et l'hospitalisation.",
      tasks: [t("Préparer la salle et le matériel avant chaque consultation"), t("Administrer les soins prescrits et les noter"), t("Nettoyer et désinfecter les locaux selon le protocole d'hygiène"), t("Vérifier les stocks de consommables", "hebdomadaire")],
      responsibilities: ["Hygiène des salles", "Soins délégués", "Matériel"],
      skills: ["Contention", "Soins infirmiers", "Hygiène"],
      interactions: [ii("pos-vet", "Soins et hospitalisation", "Chaque jour"), ii("pos-acc", "Consommables à commander", "Chaque semaine")],
      leaveRule: "Jamais en congé en même temps que l'assistante terrain.",
    },
    {
      id: "pos-asst-terrain", order: 5, parentId: "pos-vet-rural", title: "Assistante technique terrain", department: "Rural et élevages", holderIds: h("u-asst2"), backupId: "pos-asst",
      mission: "Accompagner les visites d'élevage, réaliser les vaccinations de masse et tenir les fiches de prophylaxie.",
      tasks: [t("Préparer la glacière, les vaccins et le matériel de tournée"), t("Vacciner et traiter les bandes selon le programme"), t("Remplir les fiches de prophylaxie après chaque visite")],
      responsibilities: ["Chaîne du froid en tournée", "Fiches de prophylaxie"],
      skills: ["Vaccination de masse", "Contention des animaux de rente"],
      interactions: [ii("pos-vet-rural", "Tournées et comptes rendus", "Chaque jour"), ie("Éleveurs", "Rendez-vous de vaccination", "Chaque semaine")],
    },
    {
      id: "pos-acc", order: 6, parentId: "pos-dg", title: "Chargée d'accueil et de pharmacie", department: "Accueil et pharmacie", holderIds: h("u-acc"), backupId: "pos-asst",
      mission: "Accueillir les clients, gérer les rendez-vous, la vente au comptoir, la caisse et le stock.",
      tasks: [t("Accueillir, enregistrer et orienter chaque client"), t("Gérer l'agenda et la file d'attente"), t("Encaisser et clôturer la caisse le soir"), t("Réceptionner les livraisons et contrôler les lots", "hebdomadaire"), t("Relancer les rappels de vaccins", "hebdomadaire")],
      responsibilities: ["Caisse du jour", "Accueil téléphonique", "Réception des commandes"],
      skills: ["Relation client", "Caisse", "Gestion de stock"],
      interactions: [ii("pos-dg", "Caisse, écarts, réclamations", "Chaque jour"), ii("pos-cpt", "Pièces comptables", "Chaque mois"), ie("Clients propriétaires", "Rendez-vous, paiements, réclamations", "Chaque jour"), ie("Fournisseurs", "Commandes et livraisons", "Chaque semaine"), ie("Délégués de laboratoires", "Présentation de produits, échantillons", "Chaque mois")],
    },
    {
      id: "pos-cpt", order: 7, parentId: "pos-dg", title: "Comptable (prestataire)", department: "Prestataires externes", holderIds: h("u-cpt"),
      mission: "Tenir la comptabilité, préparer les déclarations fiscales et sociales.",
      tasks: [t("Saisir les pièces et rapprocher la banque", "mensuel"), t("Préparer les déclarations fiscales et sociales", "mensuel"), t("Présenter le bilan annuel", "ponctuel")],
      responsibilities: ["Comptabilité", "Déclarations"],
      skills: ["Comptabilité SYSCOHADA", "Fiscalité ivoirienne"],
      interactions: [ii("pos-acc", "Pièces de caisse et factures", "Chaque mois"), ie("Administration fiscale", "Déclarations", "Chaque mois")],
    },
  ];
  return list.map((p) => ({ ...p, updatedAt: now }));
}

let s = 0;
const st = (text: string, positionId?: string, delay?: string, tool?: string) => ({ id: `ps-${++s}`, text, positionId, delay, tool });

function processes(now: string): ProcessSheet[] {
  const base = { version: 1, authorId: "u-dg", validatedById: "u-dg", updatedAt: now, status: "valide" as const };
  return [
    {
      ...base, id: "prc-001", code: "PRC-001", title: "Demander un congé ou une permission", scope: "interne", domain: "Personnel", ownerPositionId: "pos-dg",
      objective: "Prévoir les absences pour que chaque poste reste tenu, et que chacun connaisse sa réponse rapidement.",
      trigger: "Un membre de l'équipe souhaite s'absenter (congé, permission, formation).",
      steps: [
        st("Vérifier son solde de congés et le planning de l'équipe sur la période souhaitée.", undefined, "Avant la demande", "Personnel → Demandes ; Organisation → Planning des congés"),
        st("Vérifier que son remplaçant (indiqué sur la fiche de poste) est présent pendant l'absence.", undefined, "Avant la demande", "Organisation → Fiches de poste"),
        st("Déposer la demande dans Cliva avec les dates et le motif.", undefined, "15 jours avant pour un congé, 48 h pour une permission", "Personnel → Demander une absence"),
        st("Examiner la demande et le planning, puis approuver ou refuser avec un motif.", "pos-dg", "Sous 72 h", "Personnel → Demandes"),
        st("Transmettre ses dossiers en cours et ses consignes au remplaçant.", undefined, "La veille du départ"),
      ],
      documents: ["Planning annuel des congés imprimé", "Fiche de poste du remplaçant"],
      indicators: ["Demandes traitées sous 72 h", "Aucun poste vide sans remplaçant"],
      faq: [
        { q: "Combien de jours de congés ai-je par an ?", a: "26 jours ouvrables par an (lundi au samedi). Votre solde à jour est dans Personnel → Demandes." },
        { q: "Combien de temps avant faut-il demander un congé ?", a: "Au moins 15 jours avant pour un congé et 48 heures avant pour une permission, sauf urgence." },
        { q: "Qui me remplace pendant mon congé ?", a: "Le poste remplaçant indiqué sur votre fiche de poste, dans Organisation → Fiches de poste. Vérifiez qu'il n'est pas absent aux mêmes dates." },
        { q: "Qui valide mon congé ?", a: "La directrice générale, sous 72 heures. Vous recevez une notification dès sa décision." },
      ],
      keywords: ["congé", "congés", "vacances", "absence", "permission", "repos", "solde"],
    },
    {
      ...base, id: "prc-002", code: "PRC-002", title: "Prendre un rendez-vous pour un client", scope: "externe", domain: "Accueil et rendez-vous", ownerPositionId: "pos-acc",
      objective: "Donner au client un créneau adapté sans surcharger les vétérinaires.",
      trigger: "Un client appelle, écrit ou se présente pour un rendez-vous.",
      steps: [
        st("Rechercher le client et son animal ; les créer s'ils sont nouveaux.", "pos-acc", "Pendant l'appel", "Clients → Rechercher"),
        st("Demander le motif et vérifier s'il s'agit d'une urgence ; une urgence passe en file d'attente immédiate.", "pos-acc", "Pendant l'appel"),
        st("Choisir un créneau libre du vétérinaire adapté (compagnie ou rente).", "pos-acc", "Pendant l'appel", "Agenda"),
        st("Confirmer au client la date, l'heure et ce qu'il doit apporter (carnet, analyses).", "pos-acc", "À la fin de l'appel"),
      ],
      documents: ["Carnet de santé de l'animal"],
      indicators: ["Délai moyen avant rendez-vous", "Rendez-vous non honorés"],
      faq: [{ q: "Comment prendre un rendez-vous pour un client ?", a: "Agenda → nouveau rendez-vous : choisissez le client, l'animal, le motif et un créneau libre, puis confirmez au client." }],
      keywords: ["rendez-vous", "rdv", "agenda", "créneau", "planning client"],
    },
    {
      ...base, id: "prc-003", code: "PRC-003", title: "Clôturer la caisse du jour", scope: "interne", domain: "Caisse et facturation", ownerPositionId: "pos-acc",
      objective: "Que l'argent compté corresponde aux encaissements enregistrés, chaque soir.",
      trigger: "Fin de la journée, avant la fermeture.",
      steps: [
        st("Vérifier qu'aucune facture du jour n'est restée en brouillon.", "pos-acc", "Avant la fermeture", "Facturation"),
        st("Compter les espèces et relever les paiements Mobile Money et carte.", "pos-acc", "À la fermeture", "Caisse"),
        st("Saisir la clôture ; expliquer tout écart.", "pos-acc", "À la fermeture", "Caisse → Clôturer"),
        st("Contrôler la clôture et les écarts.", "pos-dg", "Le lendemain matin", "Caisse"),
      ],
      documents: ["Relevé de caisse imprimé"],
      indicators: ["Écart de caisse", "Clôtures faites le jour même"],
      faq: [{ q: "Que faire en cas d'écart de caisse ?", a: "Recomptez, vérifiez les paiements Mobile Money, puis saisissez l'écart avec son explication : la directrice le contrôle le lendemain." }],
      keywords: ["caisse", "clôture", "écart", "encaissement", "argent"],
    },
    {
      ...base, id: "prc-004", code: "PRC-004", title: "Réceptionner une livraison fournisseur", scope: "externe", domain: "Fournisseurs et partenaires", ownerPositionId: "pos-acc",
      objective: "N'accepter en stock que ce qui a été commandé, en bon état et avec des dates de péremption correctes.",
      trigger: "Un fournisseur livre une commande.",
      steps: [
        st("Comparer le bon de livraison à la commande.", "pos-acc", "À l'arrivée du livreur", "Achats → Réceptions"),
        st("Contrôler les lots, les dates de péremption et la chaîne du froid des vaccins.", "pos-acc", "À l'arrivée du livreur"),
        st("Saisir la réception ; noter les refus et les manquants.", "pos-acc", "Le jour même", "Achats → Réceptions"),
        st("Valider la réception et l'entrée en stock.", "pos-dg", "Sous 24 h", "Achats → Réceptions"),
      ],
      documents: ["Bon de commande", "Bon de livraison", "Facture fournisseur"],
      indicators: ["Écarts de livraison", "Produits refusés"],
      faq: [{ q: "Que faire si un vaccin arrive hors chaîne du froid ?", a: "Le refuser, le noter dans la réception et prévenir le fournisseur le jour même." }],
      keywords: ["livraison", "réception", "fournisseur", "commande", "stock"],
    },
    {
      ...base, id: "prc-005", code: "PRC-005", title: "Accueillir et orienter un client", scope: "externe", domain: "Accueil et rendez-vous", ownerPositionId: "pos-acc",
      objective: "Que chaque client soit accueilli dans la minute et sache quand il sera reçu.",
      trigger: "Un client arrive à la clinique.",
      steps: [
        st("Saluer le client, vérifier son rendez-vous ou enregistrer son arrivée.", "pos-acc", "Dans la minute", "Agenda → File d'attente"),
        st("Repérer une urgence (détresse respiratoire, saignement, convulsions) et prévenir le vétérinaire tout de suite.", "pos-acc", "Immédiatement"),
        st("Indiquer le temps d'attente estimé.", "pos-acc", "À l'arrivée"),
        st("Appeler le client et l'animal en salle.", "pos-asst", "À son tour"),
      ],
      documents: [],
      indicators: ["Temps d'attente moyen"],
      faq: [{ q: "Que faire si un client arrive avec une urgence ?", a: "Prévenir immédiatement le vétérinaire et passer l'animal en priorité dans la file d'attente." }],
      keywords: ["accueil", "client", "urgence", "attente", "file"],
    },
    {
      ...base, id: "prc-006", code: "PRC-006", title: "Traiter une réclamation client", scope: "externe", domain: "Clients et réclamations", ownerPositionId: "pos-dg", status: "brouillon", validatedById: undefined, authorId: "u-acc",
      objective: "Répondre à chaque réclamation sous 48 heures et en tirer une amélioration.",
      trigger: "Un client se plaint (prix, attente, soin, comportement).",
      steps: [
        st("Écouter le client sans l'interrompre et noter sa réclamation.", "pos-acc", "Sur le moment", "Relation client"),
        st("Transmettre la réclamation à la directrice.", "pos-acc", "Le jour même"),
        st("Rappeler le client avec une réponse.", "pos-dg", "Sous 48 h"),
      ],
      documents: [],
      indicators: ["Réclamations traitées sous 48 h"],
      faq: [],
      keywords: ["réclamation", "plainte", "mécontent"],
    },
  ];
}

export function migrateToV25(db: DemoDB, now: string, demo = false): DemoDB {
  if (db.orgPositions?.length || db.processes?.length) return { ...db, schemaVersion: 25 };
  // États réels : nouvelles collections initialisées vides, sans contenu d'exemple.
  if (!demo) return { ...db, schemaVersion: 25, orgPositions: db.orgPositions ?? [], processes: db.processes ?? [], counters: { ...db.counters, prc: db.counters.prc ?? 0 } };
  n = 0;
  s = 0;
  const users = new Set(db.users.map((u) => u.id));
  // Une demande en attente qui chevauche le congé de l'assistant : le planning signale le conflit avant la décision.
  const lv1 = (db.leaves ?? []).find((l) => l.id === "lv-1");
  const leaves = [...(db.leaves ?? [])];
  if (lv1 && users.has("u-asst2") && !leaves.some((l) => l.id === "lv-org-1")) {
    const d = new Date(`${lv1.start}T00:00:00`);
    d.setDate(d.getDate() + 2);
    const start = isoDay(d);
    d.setDate(d.getDate() + 2);
    leaves.unshift({ id: "lv-org-1", userId: "u-asst2", kind: "formation", start, end: isoDay(d), reason: "Formation à la vaccination de masse (démonstration).", status: "en_attente", requestedAt: now });
  }
  return { ...db, schemaVersion: 25, leaves, orgPositions: positions(now, users), processes: processes(now), counters: { ...db.counters, prc: Math.max(db.counters.prc ?? 0, 6) } };
}
