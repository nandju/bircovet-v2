/** Illustrations décoratives : les libellés restent accessibles et traduisibles. */
export function FarmIcon({label,tabKey}:{label:string;tabKey?:string}) {
  if (typeof label!=="string") return null;
  // Les onglets conservent leur pictogramme même après traduction.
  const tabs:Record<string,string> = {
    general:"Vue générale",lots:"Cheptel",care:"Santé et prises",interventions:"Vaccins",
    prophylaxis:"Prophylaxie",suivi:"Pesées",visits:"Visites",billing:"Facturation",docs:"Documents",
    patients:"Animaux identifiés",rdv:"Date",finance:"Facturation",history:"Historique",notes:"Notes",
    consultations:"Santé et prises",media:"Photos",hosp:"Santé et prises",analyses:"Analyses",
    equipe:"Équipe",clients:"Équipe",messages:"Messages",calendrier:"Date",aliments:"Aliment"
  };
  const text=(tabKey && Object.prototype.hasOwnProperty.call(tabs,tabKey)?tabs[tabKey]:label).normalize("NFC").trim();
  const icon: [string,string,string][]=[
    ["^(Vaccin|Dose|Traitement de routine)", "M15 4l5 5M18 2l4 4M20 4l-3 3M16 6L5 17l2 2L18 8M4 15l5 5M6 18l-4 4M10 12l2 2M13 9l2 2","teal"],
    ["^(Prophylaxie|Déparasitage|Traiter un groupe)", "M12 2l8 3v6q0 7-8 11Q4 18 4 11V5zM8 11l3 3 5-6","green"],
    ["^(Poids|Pesé|Moyenne|Identifier, peser)", "M5 3h14q3 0 3 3l-2 13q0 2-2 2H6q-2 0-2-2L2 6q0-3 3-3ZM7 8q5-4 10 0l-2 4H9zM12 12l2-4","blue"],
    ["^(Relevés|Notes|Ajouter une note|Rapports|Protocole|Carnet|Journal)", "M9 5H5v16h14V5h-4M9 3h6v4H9zM8 11h8M8 15h5M15 17l2-2","teal"],
    ["^(Aliment|Ration|Base des aliments|Formuler un aliment)", "M2 12h20q-2 8-10 8T2 12ZM12 12V7Q12 2 6 3q0 5 6 5M12 10q0-6 7-6 0 6-7 6","green"],
    ["^Eau", "M12 2C9 7 5 10 5 14a7 7 0 0 0 14 0c0-4-4-7-7-12ZM8 14q0 3 3 4","blue"],
    ["^(Cheptel|Effectif|Identifier des animaux|Animaux identifiés|Prise en charge du cheptel)", "M5 9Q1 9 2 4l5 2M19 9q4 0 3-5l-5 2M6 8q0-4 6-4t6 4l-1 9H7ZM9 10v1M15 10v1M8 15h8a3 3 0 0 1 0 6H8a3 3 0 0 1 0-6ZM10 18h.2M14 18h.2","amber"],
    ["^(Santé et prises|Sous prise|Suivi du troupeau|Un animal ne va pas)", "M8 6V3h8v3M3 6h18v14H3zM12 9v8M8 13h8","rose"],
    ["^(Reproduction|Reproductrices|Chaleurs|Mises? à la reproduction|Taux de gestation|Taux de mise bas)", "M12 21C-8 8 6-1 12 7c6-8 20 1 0 14ZM7 12h3l1-2 2 5 1-3h3","rose"],
    ["^Vue générale$", "M2 11l10-8 10 8M5 9v12h14V9M10 21v-7h4v7","blue"],
    ["^(Factur|Préfactur|Financ|Budget|Paiement|Dépense)","M5 2h10l4 4v16H5ZM14 2v6h5M8 12h8M8 16h6","amber"],
    ["^(Documents|Dossier|Fichiers|Modèles)", "M2 6V4h8l2 3h10v13H2zM2 10h20","blue"],
    ["^(Visite|Date|Calendrier|Rendez-vous|Absences|Échéances|Réunions)", "M3 5h18v16H3zM7 3v5M17 3v5M3 10h18M8 15l3 3 5-5","teal"],
    ["^(Historique|En attente|À valider)", "M3 10a9 9 0 1 1 1 7M3 4v6h6M12 7v6l4 2","blue"],
    ["^(Informations|Conseils|Guides)", "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M11 11h1v6m-1 0h3M12 7h.1","blue"],
    ["^(Contacts|Missions|Transport|Localisation)", "M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13ZM15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0","rose"],
    ["^Photos", "M2 7h5l2-3h6l2 3h5v13H2zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0","teal"],
    ["^(Superficies|Établissements|En clinique)", "M2 10l3-5 7-3 7 3 3 5M4 9v12h16V9M8 21V11h8v10M8 11l8 10M16 11 8 21","amber"],
    ["^(Programmes|Actes reportés|Résultat|Bilan)", "M9 5H4v16h16V5h-5M9 3h6v4H9zM8 14l3 3 5-6","green"],
    ["^(Interventions|Consultation|Soins|Hospitalisation|Activité clinique)", "M3 3v6a5 5 0 0 0 10 0V3M3 3h2M11 3h2M8 14v1a6 6 0 0 0 12 0v-3M22 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0","rose"],
    ["^(Jeunes|Nés vivants|Mise bas)", "M12 3v18M12 15Q2 15 2 6q10 0 10 9ZM12 12q0-9 10-9 0 9-10 9ZM7 21h10","green"],
    ["^(Catégorie|Répartition|Liste|Tout)", "M3 4h4v4H3zM3 15h4v4H3zM11 6h10M11 17h10","blue"],
    ["^Femelle", "M18 9a6 6 0 1 1-12 0 6 6 0 1 1 12 0M12 15v7M8 19h8","rose"],
    ["^(Nés morts|Morts|Mortalité)", "M12 3 2 21h20ZM12 10v5M12 18h.1","rose"],
    ["^(Longueur|Tour de poitrine)", "M2 17 17 2l5 5L7 22ZM7 12l3 3M11 8l2 2M15 4l3 3","amber"],
    ["^(Inséminations|Saillies|Analyses|Concentration|Produits et doses|Molécules)", "M8 3h8M10 3v7L3 21h18L14 10V3M7 15h10","teal"],
    ["^(Messages|Envoyées)", "M2 5h20v14H2ZM2 6l10 8L22 6","blue"],
    ["^(Équipe|Annuaire|Éleveurs|Clients|Responsables)", "M12 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 20v-2q0-4 6-4t6 4v2M16 5q6 3 0 6M17 14q5 0 5 6","teal"]
  ];
  const match=icon.find(([pattern])=>new RegExp(pattern,"i").test(text))
    ?? (tabKey ? ["","M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z","teal"] : null);
  return match?<svg aria-hidden="true" className={"cr-icon cr-"+match[2]} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={match[1]}/></svg>:null;
}
