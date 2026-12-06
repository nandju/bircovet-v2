/**
 * Conseils d'exemple pour l'élevage (animaux de rente), les naissances et l'alimentation.
 * Textes généraux de départ, rédigés pour être lus par un éleveur ou un propriétaire :
 * le vétérinaire les relit, les adapte au cas et à sa pratique avant de les remettre.
 * Ils ne remplacent ni l'examen ni la déclaration des maladies réglementées aux services vétérinaires.
 * `keywords` : débuts de mots (sans accents) qui font proposer le conseil quand ils apparaissent
 * dans le motif, l'examen, les constatations ou le diagnostic.
 */
import type { AdviceTemplate } from "./types";

export type AdviceExample = Pick<AdviceTemplate, "title" | "category" | "species" | "body" | "keywords">;

const RUMINANTS = ["Bovin", "Ovin", "Caprin"];
const SMALL_RUM = ["Ovin", "Caprin"];

export const FARM_ADVICE_EXAMPLES: AdviceExample[] = [
  /* ---------------- Bovins ---------------- */
  {
    title: "Naissance du veau : les premières heures",
    category: "naissance",
    species: ["Bovin"],
    keywords: ["velage", "veau nouveau", "nouveau-ne", "naissance", "mise bas", "colostrum"],
    body: "- Le veau doit boire le colostrum (premier lait) le plus tôt possible : dans les 2 heures, et au moins 4 litres dans les 12 premières heures. Après 24 heures, il ne protège presque plus.\n- S'il ne tète pas seul, traire la mère et donner le colostrum au biberon ou au seau.\n- Désinfecter le cordon (teinture d'iode) dès la naissance, puis le lendemain.\n- Veau au sec, à l'abri du vent et de la pluie, sur une litière propre.\n- Vérifier que la mère délivre (expulse le placenta) dans les 12 heures. Ne jamais tirer sur le placenta.\n- Appelez-nous si : le veau ne se lève pas ou ne tète pas dans les 3 heures, respiration difficile, mère couchée qui ne se relève pas, ou placenta toujours là après 24 heures.",
  },
  {
    title: "Veau privé de colostrum ou orphelin",
    category: "naissance",
    species: ["Bovin"],
    keywords: ["orphelin", "sans colostrum", "mere morte", "refus de tetee", "agalaxie", "pas de lait"],
    body: "- Priorité : trouver du colostrum. Celui d'une autre vache du troupeau, traite dans la journée, ou du colostrum congelé d'avance (décongeler au bain-marie tiède, jamais au feu vif).\n- Ensuite, lait entier de vache ou lait de remplacement pour veau, tiède (environ 38 °C), en 2 ou 3 repas par jour : environ 10 % du poids du veau par jour (4 litres pour un veau de 40 kg).\n- Toujours le même horaire, la même température, un seau ou un biberon lavé après chaque repas.\n- Eau propre à volonté dès la première semaine, foin de bonne qualité et un peu d'aliment concentré à disposition dès 2 semaines pour préparer le sevrage.\n- Diarrhée, veau qui ne boit plus ou yeux enfoncés : appelez-nous le jour même.\n- Conseil d'élevage : congelez à l'avance 1 à 2 litres de colostrum de vos meilleures vaches (bouteilles d'un litre étiquetées).",
  },
  {
    title: "Diarrhée du veau",
    category: "pathologie",
    species: ["Bovin"],
    keywords: ["diarrhee", "diarrhee du veau", "deshydrat", "yeux enfonces", "colibacill", "cryptospori"],
    body: "- La diarrhée tue surtout par la perte d'eau et de sels : donnez la solution de réhydratation prescrite, 2 litres 2 à 3 fois par jour, en plus du lait.\n- Ne supprimez pas le lait plus d'une journée : le veau a besoin d'énergie. Donnez la solution de réhydratation à au moins 2 heures d'écart du lait.\n- Isolez le veau malade, litière sèche, seau et tétine réservés à lui, lavage des mains après.\n- Nettoyez et désinfectez la case avant le prochain veau.\n- Revenez vers nous si : le veau ne se lève plus, ne tète plus, a la bouche froide, ou si la peau pincée reste plissée.",
  },
  {
    title: "Mammite : lait anormal, quartier chaud",
    category: "pathologie",
    species: ["Bovin", "Caprin", "Ovin"],
    keywords: ["mammite", "lait grumeleux", "grumeaux", "quartier", "mamelle", "pis chaud", "pis dur"],
    body: "- Traire la femelle atteinte en dernier, et vider complètement le quartier malade à chaque traite.\n- Jeter le lait du quartier malade ; ne pas le donner aux veaux ni aux chiens.\n- Respecter le délai d'attente du traitement pour le lait de tout l'animal (date inscrite sur l'ordonnance) : ce lait ne doit pas être vendu ni consommé.\n- Mains propres, mamelle lavée et essuyée avec un linge propre par animal, trempage des trayons après la traite.\n- Aire de couchage sèche et propre.\n- Fièvre, animal qui ne mange plus ou quartier qui devient froid et noir : appelez-nous en urgence.",
  },
  {
    title: "Ventre gonflé (météorisation)",
    category: "pathologie",
    species: RUMINANTS,
    keywords: ["meteoris", "ballonn", "panse gonfl", "ventre gonfl", "flanc gauche gonfl"],
    body: "- C'est une urgence : appelez-nous tout de suite.\n- En attendant : retirez l'animal du pâturage ou de l'aliment en cause, faites-le marcher doucement, gardez-le debout, avant-main plus haut que l'arrière.\n- Ne donnez rien à boire de force.\n- Pour éviter que cela recommence : pas de mise à l'herbe le ventre vide sur un fourrage jeune très riche en légumineuses ou mouillé de rosée ; donnez d'abord du foin ou de la paille ; changements d'alimentation progressifs.",
  },
  {
    title: "Excès de céréales ou de concentré (acidose)",
    category: "alimentation",
    species: RUMINANTS,
    keywords: ["acidose", "exces de cereales", "exces de concentr", "trop de mais", "boiterie et diarrhee", "rumination"],
    body: "- Le ruminant digère d'abord des fibres : le fourrage (herbe, foin, paille, ensilage) doit rester la base de la ration, au moins la moitié de la matière sèche.\n- Introduisez les céréales et les sons progressivement, sur 2 à 3 semaines, en partant d'une petite quantité.\n- Répartissez le concentré en au moins 2 repas ; jamais plus de 2 à 3 kg par repas pour une vache.\n- Donnez le fourrage avant le concentré.\n- Animal qui ne rumine plus, diarrhée mousseuse, abattement ou boiterie après un repas riche : appelez-nous.",
  },
  {
    title: "Saison sèche : maintenir l'état des ruminants",
    category: "ration",
    species: RUMINANTS,
    keywords: ["saison seche", "amaigr", "maigre", "manque de fourrage", "perte d'etat", "secheresse"],
    body: "- Constituez des réserves avant la saison sèche : foin, ensilage, fanes d'arachide ou de niébé, paille de riz.\n- Améliorez la paille par le traitement à l'urée (voir la fiche méthode) : l'animal en mange plus et en tire plus d'énergie et d'azote.\n- Blocs multinutritionnels ou pierre à lécher à disposition.\n- Réservez le concentré (son, tourteau, graine de coton) aux animaux qui en ont le plus besoin : femelles en fin de gestation, en lactation, jeunes en croissance.\n- Eau propre à volonté : un bovin boit 30 à 50 litres par jour, plus quand il fait chaud.\n- Déparasitez au bon moment et triez les animaux trop maigres pour les nourrir à part.",
  },
  {
    title: "Tiques et maladies transmises par les tiques",
    category: "prevention",
    species: RUMINANTS,
    keywords: ["tique", "anaplasm", "babesi", "piroplasm", "cowdri", "dermatophil", "anemie", "urine rouge"],
    body: "- Détiquez régulièrement selon le programme convenu (bain, pulvérisation ou pour-on), en respectant la dose et le délai d'attente pour le lait et la viande.\n- Insistez sur les zones cachées : oreilles, entre les cuisses, sous la queue, mamelles.\n- Alternez les familles de produits selon nos conseils pour éviter les résistances.\n- Surveillez : fièvre, muqueuses pâles ou jaunes, urine rouge, abattement. Appelez-nous dès ces signes.\n- Gardez le pourtour des enclos dégagé (herbes hautes = tiques).",
  },
  {
    title: "Déparasitage des ruminants",
    category: "prevention",
    species: RUMINANTS,
    keywords: ["parasit", "vers", "strongl", "muqueuses pales", "oedeme de l'auge", "poil pique", "diarrhee chronique"],
    body: "- Déparasitez selon le calendrier convenu, surtout en début et en fin de saison des pluies.\n- Pesez ou estimez correctement le poids : une dose trop faible favorise les résistances.\n- Changez de pâturage après le traitement si possible ; évitez les zones humides où stagne l'eau.\n- Jeunes animaux et femelles qui viennent de mettre bas sont les plus sensibles : surveillez leurs muqueuses (paupière pâle = anémie).\n- Respectez le délai d'attente avant de vendre le lait ou l'animal.",
  },
  {
    title: "Boiterie : pieds et onglons",
    category: "pathologie",
    species: RUMINANTS,
    keywords: ["boiter", "pietin", "onglon", "panaris", "pododermat", "pied gonfle"],
    body: "- Sol sec et propre : évitez la boue et le fumier accumulés autour des abreuvoirs et des mangeoires.\n- Pédiluve à l'entrée de la bergerie ou de l'étable selon nos indications.\n- Parage des onglons trop longs.\n- Isolez les animaux atteints de piétin (odeur forte entre les onglons) : la maladie est contagieuse.\n- Animal qui ne pose plus le pied, pied gonflé et chaud ou fièvre : appelez-nous.",
  },
  {
    title: "Vêlage, agnelage ou mise bas difficile",
    category: "naissance",
    species: RUMINANTS,
    keywords: ["dystoc", "mise bas difficile", "velage difficile", "agnelage difficile", "poche des eaux"],
    body: "- Après la rupture de la poche des eaux, le petit doit sortir dans les 30 minutes à 1 heure (vache) ou 30 minutes (brebis, chèvre).\n- Appelez-nous si : efforts depuis plus d'une heure sans progrès, une seule patte ou la tête seule visible, petit en position anormale, mère épuisée.\n- En attendant : mère au calme, endroit propre, eau tiède, savon et linge propre prêts. Ne tirez jamais fort ni avec une corde attachée à un véhicule.\n- Après la mise bas : vérifier qu'il n'y a pas d'autre petit, que le petit respire et tète.",
  },
  /* ---------------- Petits ruminants ---------------- */
  {
    title: "Agnelage, chevrotage : les nouveau-nés",
    category: "naissance",
    species: SMALL_RUM,
    keywords: ["agneau", "chevreau", "agnelage", "chevrotage", "nouveau-ne", "colostrum"],
    body: "- Colostrum dans les 2 premières heures, environ 10 % du poids du petit le premier jour (soit 300 à 400 ml pour un agneau de 3 à 4 kg), en plusieurs tétées.\n- Désinfection du cordon à l'iode.\n- Abri sec, sans courant d'air, litière propre ; regrouper la mère et ses petits quelques jours dans un enclos à part.\n- Jumeaux : vérifier que chacun tète. Un petit faible ou froid doit être réchauffé puis nourri au biberon.\n- Orphelin : colostrum d'une autre femelle, puis lait de remplacement pour agneau ou chevreau, tiède, en 4 à 5 petits repas par jour la première semaine.\n- Foin fin et eau à disposition dès 2 semaines.",
  },
  {
    title: "Suspicion de peste des petits ruminants (PPR)",
    category: "biosecurite",
    species: SMALL_RUM,
    keywords: ["ppr", "peste des petits", "jetage", "erosions buccales", "lesions buccales", "diarrhee et toux", "mortalite"],
    body: "- Isolez immédiatement les animaux malades et ne déplacez ni ne vendez aucun animal du troupeau.\n- La PPR est une maladie à déclarer : nous prévenons les services vétérinaires.\n- Pas de nouvel animal dans le troupeau, pas de prêt de bouc ou de bélier, pas de visite d'autres éleveurs dans les enclos.\n- Lavez et désinfectez abreuvoirs, mangeoires et sols ; enfouissez ou brûlez les cadavres, ne les jetez pas en brousse.\n- Soins de soutien selon l'ordonnance (eau propre, aliment appétent, traitement des complications).\n- Prévention : vaccination de tout le troupeau selon le programme officiel, et quarantaine de 3 semaines pour tout animal acheté.",
  },
  {
    title: "Toux et pneumonie chez les petits ruminants",
    category: "pathologie",
    species: SMALL_RUM,
    keywords: ["toux", "pneumon", "jetage", "respiration difficile", "pasteurell", "dyspnee"],
    body: "- Abri ventilé mais sans courant d'air froid, au sec la nuit et sous la pluie.\n- Évitez la surpopulation dans la bergerie.\n- Séparez les animaux qui toussent ; eau et aliment à portée.\n- Suivez le traitement jusqu'au bout, en respectant le délai d'attente.\n- Respiration bouche ouverte, animal couché qui ne mange plus : appelez-nous.",
  },
  /* ---------------- Porcins ---------------- */
  {
    title: "Mise bas de la truie et porcelets",
    category: "naissance",
    species: ["Porcin"],
    keywords: ["truie", "porcelet", "mise bas", "parturition", "portee", "nouveau-ne"],
    body: "- Case de mise bas nettoyée et désinfectée, truie lavée, entrée une semaine avant la date prévue.\n- Coin chaud pour les porcelets (lampe ou caisson) : 30 à 32 °C la première semaine, sans chauffer la truie.\n- Chaque porcelet doit téter le colostrum dans les premières heures ; aidez les plus petits à trouver une tétine.\n- Désinfection du cordon ; apport de fer aux porcelets dans les premiers jours selon notre programme (anémie sinon).\n- Truie : eau fraîche à volonté (elle boit beaucoup), aliment truie allaitante augmenté progressivement.\n- Appelez-nous si : plus de 45 minutes entre deux porcelets avec efforts, truie qui ne mange pas, fièvre ou mamelles dures, porcelets qui pleurent et maigrissent.",
  },
  {
    title: "Suspicion de peste porcine africaine",
    category: "biosecurite",
    species: ["Porcin"],
    keywords: ["peste porcine", "ppa", "mortalite brutale", "taches rouges", "oreilles violacees", "hemorrag"],
    body: "- Maladie grave à déclarer, sans vaccin ni traitement : nous prévenons les services vétérinaires.\n- Aucune sortie ni vente de porc ou de viande de l'élevage, aucune entrée de visiteur.\n- Ne donnez jamais d'eaux grasses ni de restes de cuisine contenant du porc.\n- Tenue et bottes réservées à la porcherie, pédiluve à l'entrée, mains lavées.\n- Les cadavres ne quittent pas l'élevage : enfouissement profond avec chaux ou destruction selon les consignes officielles.\n- Le virus survit longtemps dans la viande et le matériel : nettoyage et désinfection complets, puis vide sanitaire avant de repeupler.",
  },
  {
    title: "Diarrhée des porcelets",
    category: "pathologie",
    species: ["Porcin"],
    keywords: ["diarrhee", "porcelet", "sevrage", "deshydrat"],
    body: "- Coin chaud et sec : un porcelet qui a froid fait plus facilement la diarrhée.\n- Hygiène de la case : retirer les déjections chaque jour, litière sèche.\n- Eau propre à volonté et solution de réhydratation si prescrite.\n- Au sevrage : changement d'aliment progressif, petites quantités plusieurs fois par jour.\n- Mortalité, porcelets qui ne tètent plus ou diarrhée qui touche toute la portée : appelez-nous.",
  },
  {
    title: "Coup de chaleur chez les porcs",
    category: "elevage",
    species: ["Porcin"],
    keywords: ["coup de chaleur", "chaleur", "halet", "hyperthermie", "temperature elevee"],
    body: "- Le porc transpire très peu : il lui faut de l'ombre, une bonne ventilation et de l'eau fraîche à volonté.\n- Mouillez le sol ou aspergez les animaux aux heures chaudes ; pas d'eau glacée.\n- Distribuez l'aliment tôt le matin et le soir.\n- Évitez de transporter ou de manipuler les porcs entre 11 h et 16 h.\n- Porc couché qui halète, peau rouge violacée : arrosez-le progressivement à l'ombre et appelez-nous.",
  },
  /* ---------------- Volailles ---------------- */
  {
    title: "Coccidiose des volailles",
    category: "pathologie",
    species: ["Volaille"],
    keywords: ["coccidi", "diarrhee sanglante", "fientes sanglantes", "sang dans les fientes", "plumes ebouriffees"],
    body: "- Litière sèche avant tout : retirez les plaques humides autour des abreuvoirs chaque jour et ajoutez de la litière propre.\n- Traitement dans l'eau de boisson selon l'ordonnance : préparez la solution chaque jour, sans autre produit mélangé.\n- Abreuvoirs lavés tous les jours et surélevés à hauteur du dos des oiseaux.\n- Respectez la densité (pas trop d'oiseaux au m²) et le délai d'attente avant l'abattage ou la vente des œufs.\n- Notez chaque jour la mortalité : si elle augmente, appelez-nous.",
  },
  {
    title: "Mortalité brutale : suspicion de Newcastle ou de grippe aviaire",
    category: "biosecurite",
    species: ["Volaille"],
    keywords: ["mortalite", "newcastle", "grippe aviaire", "influenza", "torticolis", "crete violacee", "chute de ponte brutale"],
    body: "- Appelez-nous immédiatement : ces maladies doivent être déclarées.\n- Aucune sortie d'oiseaux, d'œufs, de fumier ni de matériel ; aucun visiteur dans les bâtiments.\n- Ramassez les cadavres plusieurs fois par jour, gardez-en quelques-uns au frais pour les analyses, détruisez les autres (enfouissement profond avec chaux).\n- Tenue et bottes réservées, pédiluve, lavage des mains.\n- Prévention : vaccination selon le programme, filets contre les oiseaux sauvages, une seule bande d'âge par bâtiment, vide sanitaire entre les bandes.",
  },
  {
    title: "Coup de chaleur des volailles",
    category: "elevage",
    species: ["Volaille"],
    keywords: ["coup de chaleur", "chaleur", "halet", "ailes ecartees", "bec ouvert", "mortalite en journee"],
    body: "- Eau fraîche à volonté, renouvelée plusieurs fois par jour ; abreuvoirs supplémentaires aux heures chaudes.\n- Électrolytes et vitamine C dans l'eau selon nos indications pendant les périodes chaudes.\n- Ne distribuez pas l'aliment entre 11 h et 16 h : nourrissez tôt le matin et le soir.\n- Ouvrez les rideaux, ventilez, réduisez la densité ; toiture claire ou ombragée.\n- Ne dérangez pas les oiseaux aux heures chaudes (pas de pesée, pas de vaccination).",
  },
  {
    title: "Picage et cannibalisme",
    category: "elevage",
    species: ["Volaille"],
    keywords: ["picage", "cannibal", "plumes arrachees", "blessures du cloaque"],
    body: "- Retirez tout de suite les oiseaux blessés : le sang attire les autres.\n- Réduisez la densité et la lumière trop forte ; évitez les lampes blanches très vives.\n- Vérifiez l'aliment : manque de protéines ou de sel fréquent. Utilisez l'aliment complet adapté à l'âge.\n- Occupez les oiseaux (herbe, paille, légumes à picorer).\n- Assez de mangeoires et d'abreuvoirs pour que tous mangent en même temps.",
  },
  {
    title: "Chute de ponte",
    category: "elevage",
    species: ["Volaille"],
    keywords: ["chute de ponte", "baisse de ponte", "oeufs mous", "coquille fragile", "oeufs deformes"],
    body: "- Lumière : 16 heures par jour en ponte, sans jamais diminuer la durée d'éclairage.\n- Aliment pondeuse complet, avec assez de calcium (coquillage en complément selon nos indications) ; pas d'aliment poulet de chair.\n- Eau propre à volonté : une poule qui manque d'eau arrête de pondre.\n- Recherchez un stress : chaleur, changement d'aliment, déménagement, prédateur, parasites (poux, acariens).\n- Œufs mous ou déformés et poules malades : appelez-nous pour rechercher une maladie.",
  },
  {
    title: "Vide sanitaire entre deux bandes",
    category: "biosecurite",
    species: ["Volaille", "Porcin", "Lapin"],
    keywords: ["vide sanitaire", "desinfection", "nouvelle bande", "nettoyage du batiment"],
    body: "1. Sortez tous les animaux, la litière et le fumier.\n2. Démontez et sortez le matériel (mangeoires, abreuvoirs, radiants).\n3. Balayez puis lavez à l'eau et au détergent : murs, sol, plafond, matériel.\n4. Laissez sécher, puis désinfectez avec le produit conseillé, à la bonne dilution.\n5. Traitez contre les insectes et les rongeurs.\n6. Laissez le bâtiment fermé et vide au moins 15 jours.\n7. Remettez une litière propre et le matériel désinfecté ; chauffez 24 heures avant l'arrivée des animaux.",
  },
  {
    title: "Programme de vaccination des volailles",
    category: "prevention",
    species: ["Volaille"],
    keywords: ["vaccin", "gumboro", "newcastle", "bronchite", "rappel"],
    body: "- Respectez les dates du programme remis ; notez chaque vaccination (date, produit, lot).\n- Vaccin dans l'eau : eau sans chlore, assoiffez les oiseaux 1 à 2 heures avant, le vaccin doit être bu en moins de 2 heures.\n- Gardez les vaccins au frais (2 à 8 °C), à l'abri du soleil, jusqu'au moment de l'emploi.\n- Ne vaccinez pas des oiseaux malades ou stressés par la chaleur.\n- Brûlez ou enfouissez les flacons vides.",
  },
  /* ---------------- Lapins ---------------- */
  {
    title: "Diarrhée du lapin",
    category: "pathologie",
    species: ["Lapin"],
    keywords: ["diarrhee", "enterite", "ventre gonfle", "lapereau"],
    body: "- Le lapin a besoin de beaucoup de fibres : foin ou fourrage sec à volonté, aliment granulé adapté.\n- Changements d'aliment très progressifs, sur une semaine au moins.\n- Pas d'herbe mouillée ou fermentée, pas de restes de cuisine.\n- Cages propres et sèches, eau propre tous les jours.\n- Séparez les lapins malades ; si plusieurs lapereaux meurent, appelez-nous.",
  },
  /* ---------------- Équidés ---------------- */
  {
    title: "Naissance du poulain",
    category: "naissance",
    species: ["Équidé"],
    keywords: ["poulain", "poulinage", "jument", "nouveau-ne", "colostrum"],
    body: "- Le poulain doit se lever dans l'heure et téter dans les 2 heures : le colostrum le protège.\n- La jument doit expulser le placenta dans les 3 heures : appelez-nous au-delà. Gardez-le pour que nous l'examinions.\n- Désinfection du cordon à l'iode.\n- Le poulain doit émettre son premier crottin (méconium) dans les 12 heures : efforts sans résultat, queue relevée, coliques = appelez-nous.\n- Contrôle de l'immunité du poulain conseillé entre 12 et 24 heures.\n- Paddock propre, jument et poulain au calme.",
  },
  {
    title: "Coliques du cheval",
    category: "pathologie",
    species: ["Équidé"],
    keywords: ["colique", "se roule", "gratte le sol", "regarde son flanc", "douleur abdominale"],
    body: "- Urgence : appelez-nous tout de suite.\n- En attendant : retirez l'aliment, laissez l'eau, faites marcher le cheval au pas s'il veut se rouler violemment.\n- Ne donnez aucun médicament sans notre avis.\n- Prévention : eau propre à volonté, fourrage en quantité suffisante, concentré en plusieurs petits repas, changements d'alimentation progressifs, vermifugation régulière, dents contrôlées.",
  },
  /* ---------------- Poissons ---------------- */
  {
    title: "Mortalité dans un bassin ou un étang",
    category: "elevage",
    species: ["Poisson"],
    keywords: ["poisson", "bassin", "etang", "tilapia", "silure", "poissons en surface", "mortalite"],
    body: "- Poissons qui viennent respirer en surface le matin = manque d'oxygène : arrêtez de nourrir, renouvelez l'eau, aérez.\n- Ne distribuez que ce qui est mangé en 10 à 15 minutes ; l'aliment en trop pourrit et pollue l'eau.\n- Retirez les poissons morts tous les jours.\n- Évitez la surpopulation ; notez la température, la couleur de l'eau et les quantités d'aliment.\n- Apportez-nous des poissons malades vivants pour l'examen.",
  },
  /* ---------------- Biosécurité générale ---------------- */
  {
    title: "Biosécurité : protéger son élevage",
    category: "biosecurite",
    species: ["Bovin", "Ovin", "Caprin", "Porcin", "Volaille", "Lapin"],
    keywords: ["biosecurite", "contagion", "epidemie", "nouvel animal", "achat", "quarantaine"],
    body: "- Quarantaine de 3 semaines, à l'écart, pour tout animal acheté ou qui revient d'un marché.\n- Pédiluve et lavage des mains à l'entrée ; tenue réservée à l'élevage.\n- Visiteurs limités, jamais dans les bâtiments sans raison.\n- Clôture, lutte contre les rongeurs, oiseaux sauvages et chiens errants.\n- Cadavres retirés vite et détruits (enfouissement avec chaux ou incinération), jamais jetés.\n- Registre d'élevage à jour : entrées, sorties, traitements, vaccinations, mortalité.",
  },
  /* ---------------- Méthodes d'alimentation (fiches pour l'éleveur) ---------------- */
  {
    title: "Méthode : faire de l'ensilage",
    category: "ration",
    species: RUMINANTS,
    keywords: ["ensilage", "conserver le fourrage", "reserve de fourrage"],
    body: "L'ensilage conserve un fourrage vert par fermentation, sans air, pour la saison sèche.\n\nFourrages : maïs ou sorgho fourrager récoltés quand le grain est laiteux-pâteux, Panicum ou Brachiaria jeunes.\n\n1. Hachez finement le fourrage (2 à 3 cm) : il se tasse mieux.\n2. Il doit être ni trop sec ni trop mouillé : une poignée serrée ne doit pas laisser couler de jus. Trop humide, laissez-le se ressuyer quelques heures au soleil.\n3. Remplissez le silo (tranchée, fosse, fût ou sacs plastiques épais) par couches de 20 à 30 cm, en tassant fort à chaque couche (piétinement, véhicule).\n4. Fermez sans attendre avec une bâche épaisse, recouverte de terre ou de pneus, pour chasser l'air.\n5. Attendez 3 à 6 semaines avant d'ouvrir.\n6. À l'ouverture : bonne odeur aigrelette, couleur vert-jaune. Moisi, noirâtre ou odeur de pourri : ne pas le donner.\n7. Prenez chaque jour une tranche sur toute la face et refermez bien.\n\nUn bovin adulte peut en recevoir environ 15 à 25 kg par jour, introduits progressivement, avec un complément azoté (tourteau, fanes de légumineuses).",
  },
  {
    title: "Méthode : traiter la paille à l'urée",
    category: "ration",
    species: RUMINANTS,
    keywords: ["paille", "uree", "traitement de la paille", "fourrage pauvre", "saison seche"],
    body: "Le traitement à l'urée rend la paille (riz, maïs, sorgho) plus digeste et plus riche en azote. Réservé aux ruminants.\n\nPour 100 kg de paille :\n- 4 à 5 kg d'urée (engrais 46 % azote) dissous dans 50 litres d'eau propre.\n\n1. Hachez la paille si possible.\n2. Disposez-la par couches de 20 cm dans une fosse, un tas bâché ou des sacs.\n3. Arrosez chaque couche avec la solution, en mélangeant bien, puis tassez fort.\n4. Fermez hermétiquement (bâche, terre) pendant 3 semaines (2 semaines s'il fait très chaud).\n5. À l'ouverture, aérez la paille 1 à 2 heures avant de la donner (odeur d'ammoniac).\n6. Introduisez-la progressivement sur une semaine.\n\nPrécautions : l'urée en poudre ou en solution est un poison si elle est mangée ou bue directement. Rangez-la hors de portée des animaux et des enfants. Ne jamais donner de paille traitée aux porcs, volailles, lapins, chevaux, ni aux veaux qui ne ruminent pas encore.",
  },
  {
    title: "Méthode : blocs multinutritionnels",
    category: "ration",
    species: RUMINANTS,
    keywords: ["bloc", "pierre a lecher", "complement mineral", "saison seche"],
    body: "Les blocs à lécher apportent un peu d'énergie, d'azote et de minéraux aux ruminants qui mangent des fourrages pauvres.\n\nRecette courante (exemple pour 100 kg, à adapter à ce qui est disponible) :\n- Mélasse : 40 à 50 kg\n- Son de blé ou de riz : 25 à 30 kg\n- Urée : 5 à 10 kg\n- Chaux vive ou ciment : 10 kg (pour durcir)\n- Sel : 5 kg\n- Complément minéral (CMV) : 1 à 2 kg\n\n1. Dissolvez l'urée et le sel dans la mélasse.\n2. Ajoutez le son et le CMV, puis la chaux ou le ciment, en mélangeant bien.\n3. Moulez dans des seaux ou des caisses, tassez, laissez durcir 1 à 2 semaines à l'ombre.\n4. Mettez les blocs à disposition, à l'abri de la pluie.\n\nUn bovin en consomme environ 300 à 500 g par jour, une chèvre ou un mouton 50 à 100 g. Bloc qui fond vite ou consommé en excès = trop mou ou animaux affamés : surveillez. Jamais pour les porcs, volailles et chevaux.",
  },
  {
    title: "Méthode : faire du foin",
    category: "ration",
    species: RUMINANTS.concat(["Équidé", "Lapin"]),
    keywords: ["foin", "fenaison", "reserve de fourrage"],
    body: "- Fauchez l'herbe au début de la floraison : plus tard, elle est plus abondante mais moins nourrissante.\n- Fauchez par temps sec, retournez le fourrage 2 fois par jour pendant 2 à 4 jours.\n- Le foin est prêt quand les tiges cassent net quand on les tord.\n- Bottelez ou stockez en meule sous abri, sur des palettes, à l'abri de la pluie et du sol humide.\n- Foin moisi ou poussiéreux : ne pas le donner, surtout aux chevaux.",
  },
  {
    title: "Remplacer une matière première qui manque",
    category: "ration",
    species: ["Bovin", "Ovin", "Caprin", "Porcin", "Volaille", "Lapin"],
    keywords: ["rupture", "manque de mais", "manque de soja", "prix de l'aliment", "aliment trop cher", "remplacer"],
    body: "Remplacez une matière première par une autre de même rôle, puis vérifiez la formule avec nous (énergie, protéines, minéraux).\n\nSources d'énergie (si le maïs manque) : sorgho, mil, brisures de riz, cossettes de manioc bien séchées (ajouter alors une source de protéines), son de riz en quantité limitée.\n\nSources de protéines (si le tourteau de soja manque) : tourteau d'arachide (vérifier l'absence de moisissure), tourteau de coton (limité chez les volailles et les porcs, à éviter chez les pondeuses), farine de poisson en petite quantité, et pour les ruminants graine de coton, fanes de niébé ou d'arachide, feuilles de Leucaena (au plus 30 % de la ration).\n\nFourrages pour ruminants en saison sèche : paille traitée à l'urée, fanes de légumineuses, ensilage, ligneux fourragers.\n\nToute nouvelle formule s'introduit progressivement, sur 5 à 7 jours. Gardez toujours le complément minéral (CMV) et le sel.",
  },
  /* ---------------- Animaux de compagnie : naissances et alternatives ---------------- */
  {
    title: "Mise bas de la chienne ou de la chatte",
    category: "naissance",
    species: ["Chien", "Chat"],
    keywords: ["mise bas", "gestation", "chiot", "chaton", "portee", "nouveau-ne", "dystoc"],
    body: "- Préparez un coin calme, propre et chaud (caisse avec rebords, vieux draps), une semaine avant la date prévue.\n- La mise bas commence souvent quand la température de la mère baisse et qu'elle gratte son nid.\n- Appelez-nous si : efforts forts depuis 30 minutes sans petit, plus de 2 heures entre deux petits, écoulement vert ou sanglant avant le premier petit, mère abattue.\n- Chaque petit doit téter dans les premières heures ; pesez-les chaque jour à la même heure : ils doivent prendre du poids dès le 2e jour.\n- Mère : aliment pour chiot ou chaton à volonté pendant l'allaitement, eau fraîche toujours disponible.\n- Tremblements, raideur, agitation de la mère dans les semaines qui suivent la mise bas : urgence (manque de calcium), appelez-nous.",
  },
  {
    title: "Chiots ou chatons orphelins : biberon",
    category: "naissance",
    species: ["Chien", "Chat"],
    keywords: ["orphelin", "biberon", "pas de lait", "mere absente", "chiot faible", "chaton faible", "hypotherm"],
    body: "- Chaleur d'abord : un petit froid ne digère pas. Environ 30 °C la première semaine (bouillotte enveloppée, lampe à distance), puis on baisse peu à peu.\n- Lait maternisé pour chiot ou pour chaton, préparé selon la notice. Le lait de vache donne la diarrhée et ne convient pas.\n- Repas toutes les 2 à 3 heures la première semaine (nuit comprise), puis toutes les 4 heures. Le petit est couché sur le ventre, jamais sur le dos.\n- Après chaque repas, massez doucement le bas-ventre avec un coton humide tiède pour le faire uriner et déféquer (la mère le fait normalement).\n- Pesez chaque jour : le petit doit grossir régulièrement.\n- En attendant d'avoir le lait maternisé : quelques gouttes d'eau tiède sucrée pour éviter le manque de sucre, et venez vite au cabinet.\n- Dès 3 à 4 semaines, proposez une bouillie d'aliment chiot ou chaton trempé.",
  },
  {
    title: "Sevrage des chiots et des chatons",
    category: "naissance",
    species: ["Chien", "Chat"],
    keywords: ["sevrage", "bouillie", "chiot", "chaton"],
    body: "- Dès 3 à 4 semaines : bouillie d'aliment pour chiot ou chaton trempé dans de l'eau tiède, 4 repas par jour.\n- Diminuez l'eau peu à peu : vers 6 à 8 semaines, les petits mangent l'aliment sec.\n- Une gamelle pour quelques petits, pour que les plus faibles mangent aussi.\n- Premier vermifuge à 2 semaines, puis toutes les 2 semaines jusqu'au sevrage ; vaccination selon le calendrier.\n- Les petits ne quittent pas la mère avant 8 semaines.",
  },
  {
    title: "Ration ménagère du chien : les bases",
    category: "alimentation",
    species: ["Chien"],
    keywords: ["ration menagere", "fait maison", "riz", "restes", "refuse les croquettes", "pas de croquettes"],
    body: "Si l'aliment industriel n'est pas possible, une ration faite maison peut convenir si elle est équilibrée.\n\nPour une journée, en proportions (à ajuster au poids, voir la quantité conseillée) :\n- Viande, poisson ou abats cuits : environ un tiers.\n- Féculent bien cuit (riz, pâtes, igname, banane plantain, attiéké) : environ un tiers.\n- Légumes cuits (carotte, haricot vert, courgette, gombo, épinard) : environ un tiers.\n- Une cuillère à café d'huile végétale.\n- Un complément minéral et vitaminé (CMV) pour chien, chaque jour : sans lui, la ration manque de calcium et de vitamines.\n\nÀ éviter : os cuits, oignon, ail, chocolat, raisin, avocat, piment, sauces et bouillons très salés.\n\nPesez le chien chaque mois pour ajuster les quantités.",
  },
  {
    title: "Ration ménagère du chat : les bases",
    category: "alimentation",
    species: ["Chat"],
    keywords: ["ration menagere", "fait maison", "poisson", "refuse les croquettes"],
    body: "Le chat est un carnivore strict : sa ration faite maison doit être surtout composée de viande ou de poisson.\n- Environ trois quarts de viande, d'abats ou de poisson cuits, un quart de riz bien cuit ou de légumes.\n- Une cuillère à café d'huile, et un complément minéral et vitaminé (CMV) pour chat chaque jour : le chat a besoin de taurine et de calcium que la viande seule n'apporte pas assez.\n- Poisson : pas plus de 2 à 3 repas par semaine, sans arêtes.\n- Pas de lait de vache, pas d'oignon ni d'ail.\n- Eau fraîche à volonté, plusieurs points d'eau.",
  },
];
