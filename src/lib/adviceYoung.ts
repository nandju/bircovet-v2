/**
 * Conseils d'exemple : mères qui allaitent, nouveau-nés, chaleurs. Textes généraux, sans dose,
 * à relire et adapter par le vétérinaire avant usage.
 */
import type { AdviceExample } from "./adviceFarm";

export const YOUNG_ADVICE_EXAMPLES: AdviceExample[] = [
  {
    title: "Chienne ou chatte qui allaite",
    category: "naissance",
    species: ["Chien", "Chat"],
    keywords: ["lactation", "allaitement", "portee", "mere", "mamelle"],
    body: "Pendant l'allaitement :\n- Aliment pour chiots ou chatons donné à la mère, à volonté ou en plusieurs repas : ses besoins augmentent fortement avec la taille de la portée.\n- Eau propre toujours disponible, près du nid.\n- Nid au calme, au chaud, à l'abri des courants d'air, que la mère peut quitter librement.\n- Regardez les mamelles chaque jour : une mamelle dure, chaude, rouge ou douloureuse demande un avis rapide.\n- Pesez les petits comme convenu avec le cabinet : un petit qui ne prend pas de poids doit être vu.\n\nAppelez-nous si la mère tremble, s'agite, ne mange plus, a de la fièvre ou des pertes malodorantes.",
  },
  {
    title: "Chaleurs et saillie de la chienne ou de la chatte",
    category: "reproduction",
    species: ["Chien", "Chat"],
    keywords: ["chaleurs", "oestrus", "saillie", "accouplement", "progesterone", "frottis"],
    body: "Pour suivre les chaleurs :\n- Notez le premier jour des pertes ou des signes de chaleurs, et chaque saillie : le cabinet en déduit les dates à surveiller.\n- Chez la chienne, le bon moment de la saillie varie d'une chienne à l'autre : un frottis ou un dosage sanguin aide à le situer.\n- Pendant les chaleurs, surveillez les sorties pour éviter une saillie non voulue.\n- Après la saillie, un contrôle permet de confirmer la gestation et de préparer la mise bas.\n\nSi vous ne voulez pas de portée, parlons de la stérilisation.",
  },
  {
    title: "Repérer les chaleurs en élevage",
    category: "reproduction",
    species: ["Bovin", "Ovin", "Caprin", "Porcin", "Équidé"],
    keywords: ["chaleurs", "oestrus", "insemination", "saillie", "retour en chaleur", "gestation"],
    body: "Pour ne pas manquer les chaleurs :\n- Observez les femelles au moins deux fois par jour, à heures fixes, en dehors des repas.\n- Notez chaque signe (acceptation du mâle ou du chevauchement, agitation, glaires, vulve rouge) et sa date.\n- Notez chaque saillie ou insémination et le mâle ou la semence utilisés.\n- Surveillez un éventuel retour en chaleur environ un cycle plus tard : il signale souvent une saillie qui n'a pas pris.\n- Faites confirmer la gestation au moment conseillé par le vétérinaire.\n\nDes femelles qui ne reviennent pas en chaleur, ou qui reviennent sans cesse, doivent être examinées.",
  },
  {
    title: "Couvée à la maison : poussins et canetons avec leur mère",
    category: "naissance",
    species: ["Volaille", "Oiseau"],
    keywords: ["couvee", "eclosion", "poussin", "caneton", "pintadeau", "couveuse"],
    body: "Les premières semaines :\n- Abri propre, sec, sans courant d'air, fermé la nuit contre les prédateurs (chats, rats, serpents, rapaces).\n- Eau propre dans un abreuvoir peu profond, avec des cailloux pour éviter les noyades.\n- Aliment de démarrage adapté, à volonté.\n- Ne mélangez pas la couvée avec les adultes ou des oiseaux achetés récemment.\n- Comptez les petits chaque jour et notez les morts : une hausse soudaine doit être signalée au cabinet.\n- Suivez le programme de vaccination conseillé par le vétérinaire.\n\nAppelez-nous si les petits se tassent, ne mangent plus, ont des fientes anormales ou meurent en nombre.",
  },
  {
    title: "Lapereaux au nid",
    category: "naissance",
    species: ["Lapin"],
    keywords: ["lapereau", "mise bas", "nid", "lapine"],
    body: "Après la mise bas :\n- La lapine n'allaite souvent qu'une ou deux fois par jour : c'est normal de la voir peu au nid.\n- Vérifiez chaque jour, sans déranger longtemps, que les lapereaux ont le ventre rond et restent au chaud dans le nid.\n- Retirez les lapereaux morts.\n- Eau propre et aliment à volonté pour la lapine.\n- Pas de changement brutal d'aliment au moment du sevrage.\n\nAppelez-nous si les lapereaux sont froids, ont le ventre creux ou la diarrhée.",
  },
];
