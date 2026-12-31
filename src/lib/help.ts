/**
 * Aide contextuelle : pour chaque page, à quoi elle sert et comment faire, en mots simples.
 * Les tutoriels vidéo liés sont retrouvés par leur `routes`.
 */
export interface PageHelp {
  title: string;
  what: string;
  steps: string[];
  tip?: string;
}

const H: Record<string, PageHelp> = {
  "/": {
    title: "Vue d'ensemble",
    what: "Votre tableau de bord : ce qui se passe aujourd'hui et ce qui attend une action.",
    steps: ["Choisissez l'onglet Clinique, Rural ou Gestion selon ce que vous voulez voir.", "La carte « À traiter maintenant » liste ce qui est urgent : cliquez sur une ligne pour y aller.", "Les gros boutons verts lancent les actions les plus courantes."],
    tip: "Perdu ? Le bouton « Que voulez-vous faire ? » en haut propose les tâches en mots simples.",
  },
  "/agenda": {
    title: "Agenda",
    what: "Tous les rendez-vous de la clinique, par jour ou par semaine.",
    steps: ["Cliquez sur une case vide de l'agenda pour créer un rendez-vous à cette heure.", "Choisissez le client, l'animal, le vétérinaire et le motif, puis « Créer ».", "Cliquez sur un rendez-vous pour le déplacer, le confirmer ou l'annuler."],
    tip: "Un rendez-vous en pointillés attend l'accord du vétérinaire.",
  },
  "/agenda/file-attente": {
    title: "File d'attente",
    what: "Qui est arrivé, qui attend, qui est en consultation, aujourd'hui.",
    steps: ["Quand le client arrive, cliquez « Arrivé ».", "Le vétérinaire clique « En consultation » quand il le reçoit.", "À la fin, « Terminé » libère la place."],
  },
  "/agenda/demandes": {
    title: "Demandes de rendez-vous",
    what: "Les rendez-vous pris par l'équipe pour votre agenda attendent votre accord.",
    steps: ["Regardez votre journée affichée sous la demande : en rouge, ce qui chevauche.", "« Accepter » confirme le rendez-vous.", "« Proposer un autre horaire » le déplace ; « Refuser » demande un motif.", "Le collaborateur est prévenu et rappelle le client."],
  },
  "/clients": {
    title: "Clients",
    what: "L'annuaire de tous vos clients, avec leurs animaux, factures et relances.",
    steps: ["Tapez un nom ou un numéro dans la recherche.", "Cliquez sur un client pour ouvrir sa fiche complète.", "« Nouveau client » pour l'enregistrer."],
  },
  "/patients": {
    title: "Patients",
    what: "Les animaux suivis, avec leur dossier médical.",
    steps: ["Un nouveau client avec son animal ? « Enregistrement rapide » : nom, téléphone, nom de l'animal, espèce. C'est tout.", "Complétez la fiche plus tard : un bandeau orange vous le rappelle.", "Cliquez sur un animal pour voir ses consultations, vaccins et poids."],
  },
  "/consultations/nouvelle": {
    title: "Nouvelle consultation",
    what: "Le compte rendu de l'examen, les actes réalisés et la facture.",
    steps: ["Choisissez l'animal.", "Remplissez le motif, l'examen et le diagnostic.", "Ajoutez les actes et produits : la facture se prépare toute seule.", "Validez pour enregistrer."],
  },
  "/consultations/groupe": {
    title: "Visite groupée",
    what: "Vacciner ou consulter plusieurs animaux d'un même client en une seule saisie.",
    steps: ["Choisissez le client, puis cochez les animaux présents.", "Choisissez le vaccin une fois par espèce ; changez-le pour un seul animal si besoin.", "Pour chaque animal, indiquez s'il est apte ou non, puis enregistrez."],
    tip: "Chaque animal garde sa fiche et son carnet. Une seule facture peut être préparée pour tout le groupe.",
  },
  "/consultations/domicile": {
    title: "Consultations à domicile",
    what: "Les urgences et visites chez le client.",
    steps: ["« Nouvelle visite à domicile » : choisissez Urgence ou À la demande.", "L'adresse et le téléphone du client se remplissent seuls ; collez le lien Google Maps si vous l'avez.", "Sur place : « Départ », « Arrivée », puis « Démarrer la consultation »."],
  },
  "/hospitalisation": {
    title: "Hospitalisation",
    what: "Suivre un animal hospitalisé jour par jour : soins, prix du jour, message au client et paiement.",
    steps: ["Admission : cochez les premiers soins et l'ordonnance qui passent au séjour. La consultation reste payée à part.", "« Jour par jour » : ajoutez les soins à faire. « Prévoir », puis « Fait » quand c'est donné.", "« Envoyer au client » : il reçoit ce qui est fait, ce qui est prévu et le prix.", "« Encaisser » : tout, une partie ou une avance. Le reste est repris le lendemain."],
    tip: "Le matin, touchez « Reprendre les soins de la veille ».",
  },
  "/stock/express": {
    title: "Vente express",
    what: "Encaisser une consultation notée sur papier, puis relier la vente à l'animal et remplir la fiche plus tard.",
    steps: ["Ajoutez les actes et les produits que le client emporte. Le nom et le téléphone sont facultatifs.", "Les médicaments vont tout seuls sur l'ordonnance : écrivez la posologie et les consignes, ou décochez « Sur l'ordonnance ».", "Encaissez. La vente va dans « À compléter ».", "Quand vous avez le temps : « Relier à l'animal », puis « Remplir la fiche »."],
    tip: "Notez le numéro de la fiche papier : vous retrouverez la vente tout de suite. À la ferme, touchez « Ferme, animaux de rente » : soins du troupeau, transport, ordonnance, puis « Compléter la visite ».",
  },
  "/stock/vente": {
    title: "Vente au comptoir",
    what: "Vendre des produits de la pharmacie, avec ou sans fiche client.",
    steps: ["Choisissez : Déjà client, Nouveau, ou De passage (notez son téléphone si possible).", "Cherchez le produit et ajoutez-le au panier.", "Choisissez le paiement (espèces, Mobile Money…) puis « Valider la vente »."],
    tip: "Le stock sort automatiquement, en commençant par les lots qui périment le plus tôt.",
  },
  "/stock": {
    title: "Pharmacie et stock",
    what: "Le chiffre de la pharmacie, la valeur du stock et ce qui manque.",
    steps: ["En haut : le chiffre d'affaires du jour, d'hier, du mois ou de l'année.", "Les cartes signalent le stock faible et les péremptions proches.", "Cliquez sur un rayon pour voir ses articles."],
  },
  "/stock/catalogue": {
    title: "Catalogue des articles",
    what: "La liste de tous les produits vendus ou utilisés, avec leurs prix.",
    steps: ["« Nouvel article » pour ajouter un produit.", "Le DG range les produits avec « Gérer les catégories »."],
  },
  "/agenda/google": {
    title: "Google Agenda",
    what: "Envoyer vos rendez-vous, les actions de prophylaxie et les rappels de vaccins dans votre Google Agenda, avec les rappels de votre choix.",
    steps: ["Reliez votre compte Google (simulé dans la démo).", "Réglez vos rappels par défaut : jusqu'à 5, en minutes, heures, jours ou semaines avant, par notification ou par e-mail.", "Choisissez ce qui part dans Google et le niveau de détail (minimum conseillé : pas de nom de client).", "« Ajouter » sur un événement : ajustez les rappels et la répétition (tous les jours, semaines, mois ou ans, et le nombre de fois).", "« Tout envoyer » part avec vos rappels par défaut."],
    tip: "Le bouton « Google Agenda » existe aussi dans chaque rendez-vous et dans chaque programme de prophylaxie.",
  },
  "/organisation": {
    title: "Organisation de la clinique",
    what: "L'organigramme, la fiche de poste de chacun, le planning annuel des congés et qui travaille avec qui.",
    steps: ["Organigramme : touchez un poste pour lire sa fiche ; « absent » signale un congé en cours.", "Fiches de poste : mission, tâches par fréquence, responsabilités, remplaçant et interactions.", "Planning des congés : l'année entière, poste par poste ; un point rouge signale un poste sans personne ni remplaçant.", "Interactions : la matrice des échanges entre postes et la liste des partenaires extérieurs.", "« Imprimer » donne le document A4 de l'onglet ouvert ; le DG ajoute et modifie les postes."],
    tip: "Désignez un remplaçant pour chaque poste : c'est lui que le planning vérifie avant d'approuver un congé.",
  },
  "/processus": {
    title: "Fiches de process",
    what: "Comment on travaille ici, étape par étape : qui fait quoi, quand et dans quel écran.",
    steps: ["Posez une question à l'assistant en haut de la page (« comment demander un congé ? »).", "Filtrez les fiches internes ou externes, ou par domaine.", "« Nouvelle fiche » : chacun peut proposer une fiche, qui reste en brouillon jusqu'à la validation du DG.", "Ajoutez des questions fréquentes : l'assistant s'en sert pour répondre.", "« Imprimer le classeur » donne toutes les fiches affichées, une par page."],
    tip: "Construisez les fiches petit à petit : commencez par les situations qui posent le plus de questions à l'équipe.",
  },
  "/stock/comparateur": {
    title: "Comparateur de produits",
    what: "Trouver tous les produits qui contiennent une molécule et comparer leurs prix d'achat, prix de vente, marges et indications.",
    steps: ["Tapez une molécule (ex. « ivermectine »), un nom commercial, une indication ou un laboratoire, ou touchez un raccourci « Comparer ».", "Filtrez par espèce, forme, voie, disponibilité ou usage humain.", "Chaque molécule montre ses produits côte à côte : le moins cher à l'achat, le moins cher pour le client et la meilleure marge sont signalés.", "Le prix pour 1 g de principe actif compare des présentations de tailles différentes.", "Touchez une ligne pour ouvrir la fiche article ; « Export CSV » donne le tableau."],
    tip: "Un produit n'est comparé que s'il est relié à l'Index des molécules : faites-le depuis sa fiche article, bloc « Pharmacie ».",
  },
  "/stock/composition": {
    title: "Recherche par composition",
    what: "Trouver un aliment, un prémix ou une vitamine d'après sa composition : protéines brutes, énergie, calcium, vitamines A, D3, E…, exactement ou à peu près.",
    steps: ["Renseignez la composition de l'étiquette dans la fiche article (Modifier → Composition analytique), avec le contenu du sac pour le prix au kilo.", "Choisissez un ou plusieurs critères : environ, au moins, au plus.", "Réglez la tolérance : les produits proches apparaissent avec leur écart.", "Comparez le prix au kilo et le coût d'un kilo de protéines."],
    tip: "Le coût du kilo de protéines aide à comparer deux aliments de prix et de teneur différents.",
  },
  "/finances/banque": {
    title: "Banque",
    what: "Suivre ce qu'il y a vraiment en banque : versements d'espèces avec bordereau, chèques et virements émis, paiements.",
    steps: ["« Versement en banque » : caisse d'origine, montant, n° de bordereau et photo du reçu.", "Un chèque ou un virement émis (dépense, facture fournisseur) est déduit tout de suite : c'est le solde réaliste.", "Quand il apparaît sur le relevé, cliquez « Débité sur le relevé » ; le solde attendu sur le relevé doit alors égaler celui de la banque.", "Le relevé montre chaque opération avec le solde après."],
    tip: "Comparez chaque mois le « solde attendu sur le relevé » avec votre relevé bancaire.",
  },
  "/finances/apports": {
    title: "Apports et financements",
    what: "Enregistrer l'argent apporté par un associé (compte courant ou capital) ou prêté par une banque : la trésorerie augmente, sans que cela compte comme une recette.",
    steps: ["« Nouvel apport » : type, associé ou prêteur, montant, compte qui reçoit l'argent, référence et justificatif.", "Compte courant et prêt : indiquez la date de remboursement prévue et, s'il y en a, le taux d'intérêt.", "« Rembourser » en une ou plusieurs fois : la page suit ce qui reste dû.", "« Trésorerie hors apports » montre ce que l'activité a réellement produit."],
    tip: "Pour un apport important, une courte convention signée (montant, durée, intérêts) évite tout malentendu entre associés.",
  },
  "/finances/caisses-depenses": {
    title: "Caisses de dépenses",
    what: "Argent confié à un employé pour les dépenses courantes, une mission ou un événement, avec un plafond et une alerte de réapprovisionnement.",
    steps: ["« Nouvelle caisse » : nom, employé qui la tient, plafond (ex. 200 000 F) et seuil d'alerte (ex. 50 000 F).", "« Approvisionner » propose le montant qui ramène au plafond, prélevé sur la caisse principale ou la banque.", "L'employé saisit ses dépenses depuis « Ma caisse de dépenses » (menu de son profil), avec la photo du reçu.", "Sous le seuil, vous êtes prévenu ; à la fin d'un événement, « Clôturer » restitue le reste."],
    tip: "Une caisse par usage (dépenses courantes, campagne de vaccination…) garde des comptes clairs.",
  },
  "/stock/usage-clinique": {
    title: "Usage en clinique",
    what: "Suivre les injectables utilisés au cabinet par petites quantités : ce qu'il reste dans le flacon entamé et en réserve, la consommation et la date de rupture prévue.",
    steps: ["Dans la fiche de l'injectable : Modifier → Usage en clinique (contenance du flacon, quantité habituelle, tarif de l'injection par espèce).", "En consultation, section « Soins administrés au cabinet » : produit, quantité, voie ; le prix suit l'espèce de l'animal.", "À l'enregistrement, la quantité est tirée du flacon entamé ; un nouveau flacon est entamé (et sort du stock) quand le précédent est vide.", "Ici : reste par flacon, flacons pleins, consommation sur 30 jours et jours avant rupture ; « Fermer » un flacon jeté ou périmé après ouverture."],
    tip: "Les injections ne figurent jamais sur l'ordonnance : elles sont dans le compte rendu et sur la facture.",
  },
  "/stock/reprise": {
    title: "Reprise du stock",
    what: "Faire entrer en stock les produits déjà présents dans la pharmacie (ou reçus hors commande), avec leurs lots et dates de péremption, sans passer par une commande et une réception.",
    steps: ["Saisie rapide : une ligne par lot — article (code ou nom), n° de lot, péremption, quantité, coût.", "Article absent du catalogue : « Nouvel article » (photo, prix, et stock déjà présent dans le même formulaire).", "Beaucoup de produits : téléchargez le modèle de tableau, remplissez-le dans Excel ou Google Sheets, enregistrez en CSV et importez-le ; les articles manquants sont créés.", "Chaque entrée est tracée « Entrée directe » dans les mouvements et signalée à la direction."],
    tip: "Commencez par les produits qui se vendent le plus : la vente au comptoir les trouvera aussitôt.",
  },
  "/stock/reconditionnement": {
    title: "Reconditionnement",
    what: "Ouvrir un flacon ou une boîte et le vendre au détail (ex. 100 ml en 10 × 10 ml), puis suivre le moment où les ventes au détail dépassent le prix du conditionnement entier.",
    steps: ["« Reconditionner » : choisissez le produit d'origine, l'article au détail (ou créez-le : nombre d'unités, contenance, prix), le lot et le nombre à ouvrir.", "La projection montre le gain par rapport à la vente entière et le nombre d'unités à vendre pour retrouver ce prix.", "Les unités se vendent ensuite au comptoir comme tout article ; elles gardent le lot et la péremption d'origine.", "La passerelle suit chaque ouverture : recettes, seuil du prix entier (le trait), date à laquelle il est atteint et gain obtenu."],
    tip: "Renseignez la durée d'utilisation après ouverture : la péremption des unités est alors raccourcie automatiquement.",
  },
  "/stock/index-therapeutique": {
    title: "Index thérapeutique",
    what: "Vos posologies de référence par espèce : molécule, indication, dose, voie et AMM, consultables en quelques secondes.",
    steps: ["Cherchez une molécule ou une indication (ex. « sédation »), ou touchez une lettre.", "Filtrez par espèce si l'index en contient plusieurs.", "Le vétérinaire ou le DG importe un tableau Excel ou CSV avec « Importer un tableau », ou ajoute une ligne à la main.", "« Imprimer » donne la liste A4 filtrée, avec les abréviations."],
    tip: "Réimporter un tableau sous le même nom remplace ses anciennes lignes : pratique pour une nouvelle édition.",
  },
  "/stock/calculateur": {
    title: "Calculateur de dose",
    what: "Calcule la dose à administrer selon l'espèce et le poids.",
    steps: ["Choisissez l'espèce.", "Tapez le nom de la molécule ou du produit.", "Saisissez le poids : la dose et le volume s'affichent.", "« Créer l'ordonnance » reprend le calcul."],
  },
  "/finances/depenses": {
    title: "Dépenses",
    what: "Toutes les sorties d'argent, avec leurs preuves.",
    steps: ["« Nouvelle dépense » : libellé, montant, compte.", "« Prendre en photo » photographie la facture avec le téléphone.", "Collez le lien Drive si la facture est déjà en ligne.", "Rattachez-la à un projet si elle en fait partie."],
    tip: "Les dépenses sans preuve sont signalées en orange : ouvrez-les pour ajouter la photo.",
  },
  "/finances/projets": {
    title: "Projets",
    what: "Suivre ce qu'a coûté un projet (travaux, campagne, équipement).",
    steps: ["« Nouveau projet » : nom et enveloppe prévue.", "Rattachez les dépenses au projet.", "La carte montre ce qui est dépensé et ce qui reste."],
  },
  "/finances/encaissements": {
    title: "Encaissements",
    what: "L'argent reçu des clients.",
    steps: ["« Nouvel encaissement » : client, montant, moyen de paiement.", "Affectez-le aux factures qu'il règle."],
  },
  "/finances": {
    title: "Finances",
    what: "La situation de la caisse, des comptes et de la trésorerie.",
    steps: ["Les soldes des comptes sont en haut.", "Utilisez les sous-menus pour les encaissements, dépenses et créances."],
  },
  "/facturation": {
    title: "Factures",
    what: "Toutes les factures, leur statut et ce qui reste à payer.",
    steps: ["Filtrez par statut pour voir les impayés.", "Cliquez sur une facture pour l'imprimer ou l'encaisser."],
  },
  "/exploitations/": {
    title: "Exploitation",
    what: "Tout l'élevage : cheptel, prises en charge, visites et interventions.",
    steps: ["« Consultation / prise en charge » : un animal malade, une visite ou un traitement de routine, ou tout le cheptel.", "Choisissez l'espèce puis l'animal (n° de boucle), la bande ou tout le cheptel.", "Notez l'examen, le diagnostic, le traitement et les conseils ; choisissez quand reprendre des nouvelles.", "Cochez « Consigner dans le rapport de visite » pour l'ajouter au rapport du jour."],
  },
  "/exploitations": {
    title: "Exploitations et élevages",
    what: "Les fermes suivies, leurs bandes et leurs visites.",
    steps: ["Cliquez sur une exploitation pour voir ses animaux, interventions et rapports.", "« Nouvelle exploitation » pour en ajouter une."],
  },
  "/rapports/recettes": {
    title: "Recettes par famille",
    what: "Voir quel pan de l'activité rapporte le plus et lequel pousser.",
    steps: ["Choisissez la période (mois, année…).", "Le classement montre chaque famille avec sa part, son évolution et sa marge.", "Cliquez sur une famille pour le détail et l'évolution sur 6 mois.", "Lisez les « Pistes d'action » à droite."],
    tip: "Le DG range les actes et produits dans les familles avec « Organiser les familles ».",
  },
  "/exploitations/suivi": {
    title: "Suivi des prises en charge",
    what: "Les animaux et cheptels traités en élevage, et quand prendre des nouvelles.",
    steps: ["L'onglet « Nouvelles à prendre » liste les éleveurs à appeler aujourd'hui.", "Ouvrez une prise en charge : boutons Appeler et WhatsApp pour joindre l'éleveur.", "Notez ses nouvelles (amélioration, aggravation, morts) : le prochain rappel se programme seul.", "Si un animal révèle une maladie du troupeau : « Prendre en charge tout le cheptel »."],
  },
  "/prophylaxie": {
    title: "Prophylaxie",
    what: "Les programmes de vaccins, déparasitages et soins préventifs, pour les élevages comme pour les chiens et chats, avec la date de chaque action.",
    steps: ["« À faire » liste ce qui est en retard, aujourd'hui et cette semaine : touchez « Fait aujourd'hui » quand c'est fait.", "« Appliquer un programme » : choisissez un modèle, puis la bande, le cheptel, l'animal identifié ou l'animal de compagnie, et la date de départ (arrivée des poussins, naissance…). Les dates se calculent seules.", "Ouvrez un programme pour noter une action faite, la reporter (le reste du calendrier peut suivre), en ajouter une ou l'imprimer pour l'éleveur.", "« Modèles » : vos programmes types, à modifier, dupliquer ou créer. Un programme adapté sur le terrain peut devenir un nouveau modèle."],
    tip: "Une action notée faite rejoint l'historique de l'exploitation ou le carnet de vaccination de l'animal.",
  },
  "/equipe/taches": {
    title: "Tâches de l'équipe",
    what: "Confier du travail, le suivre et le vérifier.",
    steps: ["« Confier une tâche » : quoi, qui, pour quand. Choisissez « Un document » si c'est un document à produire.", "La personne reçoit une notification et la voit dans « Mes tâches ».", "Quand c'est fait, elle touche « C'est fait » et colle le lien Drive du document.", "Vous validez dans « À vérifier », ou demandez une reprise avec un mot."],
  },
  "/finances/caisses": {
    title: "Caisses de suivi",
    what: "Suivre l'argent d'une activité : campagne, ferme, partenaire, chirurgie…",
    steps: ["Le DG crée la caisse : nom, objectif, couleur.", "« Affecter » : cochez les prestations ou encaissements qui en font partie (filtre par famille et période).", "Ajoutez une « Autre entrée » pour un apport ou un don (suivi seulement).", "La carte montre le total de la période et la progression vers l'objectif."],
  },
  "/rapports/marges": {
    title: "Marges",
    what: "Ce que rapportent vraiment vos ventes après le prix d'achat.",
    steps: ["Choisissez la période.", "Lisez la marge par activité, puis par article."],
  },
  "/materiel": {
    title: "Matériel et équipements",
    what: "L'inventaire de ce qui est à la clinique, avec son prix d'achat.",
    steps: ["« Ajouter du matériel » : nom, quantité, prix, état.", "Imprimez l'inventaire avec « Imprimer / PDF »."],
  },
  "/administration/categories": {
    title: "Catégories",
    what: "Vos catégories de produits et de dépenses.",
    steps: ["Renommez une catégorie directement dans la case.", "Ajoutez-en une en bas de la liste.", "Pour en supprimer une qui contient des produits, choisissez où les déplacer.", "Cliquez « Enregistrer »."],
  },
  "/aide": {
    title: "Centre d'aide",
    what: "Les tutoriels vidéo pour apprendre à utiliser Cliva.",
    steps: ["Commencez par « Prise en main ».", "Cliquez sur un tutoriel pour le regarder.", "Cochez « Vu » quand c'est fait."],
  },
};

/** Aide de la page : correspondance exacte, sinon le préfixe le plus long. */
export function helpFor(path: string): PageHelp | undefined {
  if (H[path]) return H[path];
  let best: string | undefined;
  for (const k of Object.keys(H)) if (k !== "/" && (path.startsWith(`${k}/`) || (k.endsWith("/") && path.startsWith(k))) && (!best || k.length > best.length)) best = k;
  return best ? H[best] : undefined;
}
