
/* ============================ Tests ajoutés avec la v50 ============================
   Les noms d'opérations sont adaptés à NOTRE registre (« domaine.action »). */

test("Serveur d'opérations : registre complet, garde des droits, identifiants rejoués", () => {
  const files = fs.readdirSync("src/lib/services").filter((f) => f.endsWith("Service.ts")).map((f) => f.slice(0, -3));
  const missing = files.filter((f) => !SERVICE_FILES.includes(f));
  check(missing.length === 0, `tous les fichiers de services sont dans le registre (manquants : ${missing.join(", ") || "aucun"})`);
  const unguarded = files.filter((f) => !GUARDED_FILES.includes(f));
  check(unguarded.length === 0, `chaque fichier a sa règle de droits (sans règle : ${unguarded.join(", ") || "aucun"})`);
  check(serviceName(createClient) === "clients.creer" && serviceByName("clients.creer") === createClient, "nom stable aller-retour");
  check(guardOperation("accueil", "personnel.objectifs.enregistrer") !== null, "l'accueil ne fixe pas d'objectifs");
  check(guardOperation("dg", "personnel.objectifs.enregistrer") === null, "le DG si");
  check(guardOperation("accueil", "personnel.absence.demander") === null, "chacun demande ses congés");
  check(guardOperation("comptable", "factures.valider") !== null, "le comptable ne valide pas de facture");
  check(guardOperation("confrere", "relation.tache.creer") !== null, "le confrère ne modifie rien");
  check(guardOperation("vet", "inconnu.toutEffacer") !== null, "opération non répertoriée refusée");
  // Compatibilité « fichier.fonction » (code serveur du client conservé).
  check(serviceByName("clientsService.createClient") === createClient && guardOperation("accueil", "clientsService.createClient") === null, "noms « fichier.fonction » résolus");
  const db0 = createSeed(new Date());
  const input = { name: "Test bande", phone: "07 00 00 00 11", email: "", segment: "particulier", city: "Abidjan", address: "", preferredChannel: "whatsapp" } as never;
  const a = withIdTape("record", [], () => createClient(db0, ctx(DG), input));
  const b = withIdTape("replay", a.ids, () => createClient(db0, ctx(DG), input));
  check(a.out.ok && b.out.ok && a.out.data === b.out.data && a.ids.length > 0, "même identifiant quand le serveur rejoue l'opération");
});


test("Rôles de la clinique : 12 rôles, droits par défaut et règles héritées", () => {
  const staffRoles = (Object.keys(ROLE_LABELS) as RoleId[]).filter((r) => r !== "editeur" && r !== "confrere");
  check(staffRoles.length === 12 && ROLE_LABELS.dg === "Directeur Général" && ROLE_LABELS.stagiaire === "Stagiaire", "12 rôles d'équipe, dans l'ordre voulu");
  check(baseRole("vet_consultant") === "vet" && baseRole("gerant") === "accueil" && baseRole("dg") === "dg", "rôle de référence");
  check(guardOperation("stagiaire", "clients.creer") !== null, "le stagiaire ne crée pas de client");
  check(guardOperation("stagiaire", "personnel.absence.demander") === null, "le stagiaire demande ses congés");
  check(guardOperation("associe", "factures.valider") !== null, "l'associé ne modifie rien");
  check(can("associe", "finances", "read") && can("associe", "rapports", "read") && !can("associe", "finances", "export"), "l'associé lit tout, n'écrit rien");
  check(guardOperation("gerant", "stock.inventaire.demarrer") === null || can("gerant", "stock", "update"), "le gérant gère le stock");
  check(!can("gerant", "salaires", "read") && !can("comptabilite", "salaires", "read"), "salaires réservés au DG par défaut");
  check(guardOperation("comptabilite", "depenses.creer") === null || can("comptabilite", "finances", "create"), "la comptabilité saisit les dépenses");
  check(guardOperation("vet_consultant", "consultations.creer") === null, "le vétérinaire consultant consulte");
  const u = { ...db0User("u-vet1"), roleId: "vet_consultant" as RoleId };
  let threw = "";
  try { requireRole({ user: u, establishmentId: "est-abj", offline: false, now: "2026-11-28T10:00" }, ["dg", "vet"], "test"); } catch (e) { threw = String(e); }
  check(!threw, "une règle « réservée au vétérinaire » accepte le vétérinaire consultant");
});
test("Prophylaxie : produits, coûts par animal, prix figés, équivalents internes", () => {
  let db = createSeed(new Date());
  const pg = (db.prophylaxisPrograms ?? []).find((p) => p.id === "pgm-chair")!;
  const nd = pg.steps.find((s) => s.label.startsWith("Newcastle + bronchite"))!;
  check(!!nd.products?.some((l) => l.role === "principal") && !!nd.products?.some((l) => l.role === "equivalent"), "démo : produits principaux et équivalents");
  const c1000 = stepsCost(db, pg.steps, 1000);
  const c2500 = stepsCost(db, pg.steps, 2500);
  const ncd = c2500.lines.find((l) => l.stepId === nd.id)!;
  check(ncd.units === 3, "flacon de 1 000 doses pour 2 500 poulets : 3 flacons");
  check(c1000.perSubject === Math.round(c1000.total / 1000) && c1000.total > 0, "coût par animal");
  check(!c1000.lines.some((l) => l.line.role === "equivalent"), "les équivalents ne comptent pas dans le coût");
  check(lineUnits({ id: "x", name: "x", role: "principal", basis: "forfait", qty: 2 }, 500) === 2 && lineUnits({ id: "x", name: "x", role: "principal", basis: "par_sujet", qty: 0.5 }, 3) === 2, "forfait et demi-comprimé arrondis");
  // Application : prix figés, puis hausse du prix en pharmacie sans effet sur le devis
  const farm = db.farms[0]!;
  const lot = farm.lots.find((l) => l.status === "actif")!;
  const r = assignProphylaxis(db, ctx(DG), { programId: pg.id, target: "lot", farmId: farm.id, lotId: lot.id, count: 1000, startDate: "2026-12-01" });
  check(r.ok, r.ok ? "programme appliqué" : r.error);
  if (!r.ok) return;
  db = r.db;
  const plan = db.prophylaxisPlans!.find((p) => p.id === r.data)!;
  const before = planCost(db, plan).total;
  const vacId = plan.steps.flatMap((s) => s.products ?? []).find((l) => l.productId)!.productId!;
  db = { ...db, products: db.products.map((p) => (p.id === vacId ? { ...p, salePrice: p.salePrice * 2 } : p)) };
  check(planCost(db, plan).total === before, "le devis remis ne change pas quand le prix de la pharmacie change");
  check(stepsCost(db, pg.steps, 1000).total > c1000.total, "le modèle, lui, suit le prix de la pharmacie");
  const newcastle = nd.products!.find((l) => l.role === "principal")!.productId!;
  check(equivalentsOf(db, newcastle).length >= 1, "la pharmacie retrouve l'équivalent du vaccin Newcastle");
  const bad = saveProphylaxisProgram(db, ctx(DG), { ...pg, steps: [{ ...pg.steps[0]!, products: [{ id: "z", productId: vacId, name: "", role: "principal", basis: "pour_n", qty: 1 }] }] });
  check(!bad.ok, "« pour n animaux » sans n refusé");
});

test("Consultations : 5 photos au plus, figées après validation ; conseils sur consultation et ordonnance", () => {
  let d = createSeed(new Date());
  const open = d.consultations.find((c) => c.status !== "valide")!;
  const img = "data:image/jpeg;base64," + "A".repeat(2000);
  for (let i = 0; i < 5; i++) {
    const r = addConsultationPhoto(d, ctx(VET), { consultationId: open.id, dataUrl: img, caption: `vue ${i + 1}` });
    check(r.ok, r.ok ? `photo ${i + 1} ajoutée` : r.error);
    if (r.ok) d = r.db;
  }
  check(!addConsultationPhoto(d, ctx(VET), { consultationId: open.id, dataUrl: img }).ok, "6e photo refusée");
  check(!addConsultationPhoto(d, ctx(VET), { consultationId: open.id, dataUrl: "data:text/html;base64,AAAA" }).ok, "fichier qui n'est pas une image refusé");
  check(!addConsultationPhoto(d, ctx(VET), { consultationId: open.id, dataUrl: "data:image/jpeg;base64," + "A".repeat(700_000) }).ok, "photo trop lourde refusée");
  const ph = d.consultations.find((c) => c.id === open.id)!.photos![0]!;
  const rm = removeConsultationPhoto(d, ctx(VET), { consultationId: open.id, photoId: ph.id });
  check(rm.ok && rm.db.consultations.find((c) => c.id === open.id)!.photos!.length === 4, "photo retirée avant validation");
  const done = d.consultations.find((c) => c.status === "valide")!;
  const r2 = addConsultationPhoto(d, ctx(VET), { consultationId: done.id, dataUrl: img });
  check(r2.ok, "ajout possible après validation (complément du dossier)");
  if (r2.ok) {
    const pid = r2.db.consultations.find((c) => c.id === done.id)!.photos!.at(-1)!.id;
    check(!removeConsultationPhoto(r2.db, ctx(VET), { consultationId: done.id, photoId: pid }).ok, "retrait refusé après validation");
  }
  // Nettoyage des conseils
  const cl = cleanAdvice([{ id: "", title: " A ", body: "  texte  " }, { id: "x", title: "vide", body: "   " }])!;
  check(cl.length === 1 && cl[0]!.title === "A" && cl[0]!.body === "texte" && !!cl[0]!.id, "conseils vides retirés, textes nettoyés");
  const many = Array.from({ length: 16 }, (_, i) => ({ id: String(i), title: "", body: "x" }));
  check(!setConsultationAdvice(d, ctx(VET), { consultationId: done.id, advice: many }).ok, "plus de 15 conseils refusé (rien n'est coupé en silence)");
  check(!setConsultationAdvice(d, ctx(VET), { consultationId: done.id, advice: [{ id: "a", title: "", body: "x".repeat(4001) }] }).ok, "conseil de plus de 4 000 caractères refusé");
  const ca = setConsultationAdvice(d, ctx(VET), { consultationId: done.id, advice: [{ id: "n1", title: "Après", body: "Repos 48 h" }] });
  check(ca.ok && ca.db.consultations.find((c) => c.id === done.id)!.advice![0]!.body === "Repos 48 h", "conseils joints même à une consultation validée");
  // Ordonnance : les conseils vont sur toutes les lignes
  const pt = d.patients.find((p) => p.species === "Chien" && p.vitalStatus === "vivant")!;
  const [a, b] = d.products.filter((p) => p.status === "actif" && p.category === "medicament");
  const line = (productId: string) => ({ productId, form: "", route: "PO", quantity: 1, dose: "1 cp", frequency: "2 fois par jour", duration: "5 jours", instructions: "" });
  const o = createPrescriptionOrder(d, ctx(VET), { patientId: pt.id, vetId: VET, lines: [line(a!.id), line(b!.id)], advice: [{ id: "", title: "Bien donner", body: "Avec un peu de nourriture" }] });
  check(o.ok, o.ok ? "ordonnance avec conseils" : o.error);
  if (!o.ok) return;
  const rows = o.db.prescriptions.filter((p) => p.orderId === o.data);
  check(rows.length === 2 && rows.every((r) => r.orderAdvice?.[0]?.body === "Avec un peu de nourriture"), "conseils repris sur chaque ligne");
  const up = setOrderAdvice(o.db, ctx(VET), { orderId: o.data!, advice: [{ id: "z", title: "", body: "Nouveau conseil" }] });
  check(up.ok && up.db.prescriptions.filter((p) => p.orderId === o.data).every((r) => r.orderAdvice?.length === 1 && r.orderAdvice[0]!.body === "Nouveau conseil"), "conseils modifiés sur toute l'ordonnance");
  check(!setOrderAdvice(o.db, ctx(ACC), { orderId: o.data!, advice: [] }).ok, "l'accueil ne modifie pas les conseils d'une ordonnance");
});

test("Bibliothèque de conseils : exemples chargés une fois, base réelle vide", () => {
  const seed = createSeed(new Date());
  check((seed.adviceTemplates ?? []).length >= 10 && seed.adviceTemplates!.every((a) => a.example), "démo : exemples présents");
  const real = migrateToV33({ ...seed, schemaVersion: 32, adviceTemplates: undefined }, now, false);
  check(real.schemaVersion === 33 && real.adviceTemplates!.length === 0, "base réelle : bibliothèque vide après mise à jour");
  const l1 = loadAdviceExamples(real, ctx(VET), undefined);
  check(l1.ok && l1.data === l1.db.adviceTemplates!.length && l1.data >= 10, "exemples chargés");
  if (!l1.ok) return;
  const l2 = loadAdviceExamples(l1.db, ctx(VET), undefined);
  check(l2.ok && l2.db.adviceTemplates!.length === l1.db.adviceTemplates!.length, "pas de doublon au second chargement");
  check(!loadAdviceExamples(real, ctx(ACC), undefined).ok, "l'accueil ne charge pas la bibliothèque");
  const sv = saveAdvice(real, ctx(VET), { title: "Après détartrage", category: "apres_chirurgie", species: ["Chien"], body: "Alimentation molle 2 jours." });
  check(sv.ok && sv.db.adviceTemplates!.some((a) => a.title === "Après détartrage" && !a.example), "conseil personnel enregistré");
  check(!saveAdvice(real, ctx(VET), { title: "", category: "autre", body: "x" }).ok, "titre obligatoire");
});

test("Formations : formulaire importé, paiements par participant, facture, bilan, annuaire", () => {
  let d = createSeed(new Date());
  const go = <T,>(r: ServiceResult<T>, label: string) => {
    if (!r.ok) throw new Error(`${label} : ${r.error}`);
    d = r.db;
    return r.data as T;
  };
  const sid = go(createSession(d, ctx(DG), { trainingId: "trn-1", title: "Biosécurité", description: "", startDate: "2026-12-20", endDate: "2026-12-21", location: "Cocody", modality: "presentiel", capacity: 4, trainers: ["A"], price: 50000 }), "session");
  // Réponses d'un Google Forms exportées en CSV
  const csv = 'Horodateur,Nom,Prénoms,Numéro WhatsApp,Adresse e-mail,Structure,J\'accepte de recevoir les messages\n"01/12/2026 10:00",KONAN,Ama Esther,07 11 22 33 44,ama@exemple.ci,"Clinique ""Les Palmiers""",Oui\n"01/12/2026 11:00",TRAORE,Moussa,0511223344,,Ferme Moussa,Non\n"01/12/2026 12:00",KONAN,Ama,+225 07 11 22 33 44,,,\n"01/12/2026 13:00",,,,,,\n"01/12/2026 14:00",SANS CONTACT,Jean,12,,,';
  const table = parseTable(csv);
  check(table.length === 6 && table[1]![5] === 'Clinique "Les Palmiers"', "CSV lu (guillemets doublés)");
  const mapping = table[0]!.map(guessField);
  check(mapping.join() === "ignore,lastName,firstName,phone,email,organization,consent", "colonnes reconnues : " + mapping.join());
  const rows = rosterRows(table, mapping);
  check(rows[0]!.name === "KONAN Ama Esther" && rows[0]!.consent === true && rows[1]!.consent === false, "nom complet et accord");
  const imp = go(importParticipants(d, ctx(DG), { sessionId: sid, rows, status: "preinscrit" }), "import");
  check(imp.added === 2 && imp.duplicates === 1 && imp.invalid.length === 1, `import : ${JSON.stringify(imp)}`);
  const ses = () => d.sessions.find((x) => x.id === sid)!;
  const ama = ses().participants.find((p) => p.name.startsWith("KONAN"))!;
  const mou = ses().participants.find((p) => p.name.startsWith("TRAORE"))!;
  check(ama.source === "formulaire" && ama.status === "preinscrit" && ama.email === "ama@exemple.ci", "pré-inscription depuis le formulaire");
  // Tarif particulier pour Moussa (bourse)
  go(updateParticipant(d, ctx(DG), { sessionId: sid, participantId: mou.id, patch: { amountDue: 25000 } }), "tarif particulier");
  // Ama appelle et paie 20 000 en Mobile Money
  const mm = d.accounts.find((a) => a.type === "mobile_money")!;
  const cash = d.accounts.find((a) => a.type === "caisse")!;
  const clientsBefore = d.clients.length;
  go(recordTrainingPayment(d, ctx(ACC), { sessionId: sid, participantId: ama.id, amount: 20000, method: "mobile_money", accountId: mm.id, reference: "MM1", opKey: "op-ama-1" }), "avance Ama");
  check(d.clients.length === clientsBefore + 1, "fiche client créée pour la participante qui paie elle-même");
  const amaNow = ses().participants.find((p) => p.id === ama.id)!;
  check(amaNow.status === "confirme" && !!amaNow.payerClientId, "le paiement confirme l'inscription");
  go(recordTrainingPayment(d, ctx(ACC), { sessionId: sid, participantId: ama.id, amount: 20000, method: "mobile_money", accountId: mm.id, reference: "MM1", opKey: "op-ama-1" }), "rejoué");
  check(participantBalance(d, ses(), amaNow).paid === 20000, "paiement rejoué compté une seule fois");
  check(participantBalance(d, ses(), amaNow).state === "partiel" && participantBalance(d, ses(), amaNow).rest === 30000, "avance : reste 30 000");
  check(!recordTrainingPayment(d, ctx(ACC), { sessionId: sid, participantId: ama.id, amount: 5000, method: "especes", accountId: mm.id, reference: "", opKey: "op-x" }).ok, "espèces sur un compte Mobile Money refusées");
  // Facture FNE puis affectation des avances
  const inv = go(invoiceSessionPayer(d, ctx(ACC), { sessionId: sid, participantIds: [ama.id] }), "facture Ama");
  check(d.invoices.find((i) => i.id === inv)!.lines[0]!.unitPrice === 50000, "facture au tarif de la session");
  go(validateInvoice(d, ctx(DG), { id: inv }), "validation");
  const n = go(allocateTrainingPayments(d, ctx(ACC), { sessionId: sid }), "affectation");
  check(n === 1 && invoiceBalance(d, d.invoices.find((i) => i.id === inv)!) === 30000, "avance affectée à la facture");
  go(recordTrainingPayment(d, ctx(ACC), { sessionId: sid, participantId: ama.id, amount: 30000, method: "especes", accountId: cash.id, reference: "", opKey: "op-ama-2" }), "solde Ama");
  check(invoiceBalance(d, d.invoices.find((i) => i.id === inv)!) === 0 && participantBalance(d, ses(), ama).state === "solde", "solde payé directement sur la facture validée");
  // Bilan
  const t = sessionTotals(d, ses());
  check(t.expected === 75000 && t.paid === 50000 && t.rest === 25000 && t.settled === 1, `bilan : ${JSON.stringify(t)}`);
  // Désistement : la place se libère, le paiement reste
  go(updateParticipant(d, ctx(DG), { sessionId: sid, participantId: mou.id, patch: { status: "desiste" } }), "désistement");
  check(sessionTotals(d, ses()).expected === 50000, "un désisté ne doit plus rien");
  ko(removeParticipantSafe(d, sid, ama.id), "retrait d'une participante facturée", "avoir");
  // Ressources et message groupé
  ko(saveSessionResources(d, ctx(DG), { sessionId: sid, resources: [{ id: "", title: "Support", url: "http://x.y", when: "apres" }] }), "lien non https", "https");
  go(saveSessionResources(d, ctx(DG), { sessionId: sid, resources: [{ id: "", title: "Support PDF", url: "https://drive.google.com/x", when: "apres" }] }), "ressources");
  check(fillTemplate("Bonjour {prenom}, merci pour {formation} ! {inconnu}", { prenom: "Ama Esther", formation: "Biosécurité" }) === "Bonjour Ama Esther, merci pour Biosécurité ! {inconnu}", "modèle personnalisé");
  go(logTrainingCampaign(d, ctx(DG), { sessionId: sid, audience: "Soldés", template: "Merci {prenom}", recipients: [ama.id], channel: "whatsapp" }), "message groupé");
  check(ses().participants.find((p) => p.id === ama.id)!.contacts!.some((c) => !!c.campaignId), "envoi tracé sur la fiche");
  // Annuaire : même personne dans deux sessions
  const sid2 = go(createSession(d, ctx(DG), { trainingId: "trn-2", title: "Premiers soins", description: "", startDate: "2027-01-10", endDate: "2027-01-10", location: "En ligne", modality: "distanciel", capacity: 10, trainers: ["B"], price: 0 }), "session 2");
  go(importParticipants(d, ctx(DG), { sessionId: sid2, rows: [{ name: "Ama Konan", phone: "0711223344", email: "", organization: "", profession: "", city: "Abidjan" }], status: "confirme" }), "import 2");
  const dir = trainingDirectory(d).filter((e) => e.phone.includes("11 22 33 44") || e.phone.includes("0711223344"));
  check(dir.length === 1 && dir[0]!.sessions.length === 2 && dir[0]!.email === "ama@exemple.ci", "annuaire : une fiche, deux sessions");
  check(directoryCsv(dir).split("\n")[1]!.includes("Formations Cliva"), "export Google Contacts");
});

function removeParticipantSafe(d: DemoDB, sessionId: string, participantId: string) {
  return removeParticipant(d, ctx(DG), { sessionId, participantId });
}

test("Alimentation : énergie des aliments (NRC 2006), besoins, quantités, suggestions, rations", () => {
  // Pro Plan Medium Adult : le fabricant annonce 3 895 kcal/kg (NRC 2006)
  const pp = analyzeFood({ species: "chien", form: "sec", values: { proteines: 26, matieres_grasses: 16, cendres: 7.5, cellulose: 2, humidite: 8, calcium: 1.32, phosphore: 0.87 } });
  check(Math.abs(pp.meNrc - 3895) < 5, `NRC 2006 retrouve l'énergie du fabricant (${Math.round(pp.meNrc)})`);
  check(Math.abs(pp.perMcal.proteines! - 66.75) < 0.2, "protéines en g/Mcal");
  const noMoist = analyzeFood({ species: "chien", form: "sec", values: { proteines: 25, matieres_grasses: 14, cendres: 6.3, cellulose: 1.4 } });
  check(noMoist.moistureEstimated && noMoist.moisture === 9, "humidité absente : 9 % estimée pour un sec");
  // Chien adulte castré 27 kg, NEC 5 : 110 × 27^0,75 × 0,8
  const adult = { species: "chien" as const, stage: "adulte" as const, sterilised: true, breed: "autre", activity: "normal", bcs: 5, weight: 27 };
  const e = energyNeed(adult);
  check(Math.abs(e.energy - 110 * 27 ** 0.75 * 0.8) < 1 && Math.abs(e.kFinal - 0.8) < 1e-6, `chien castré : ${Math.round(e.energy)} kcal/j`);
  // Surpoids : calcul sur le poids maigre estimé
  check(Math.abs(leanWeight(30, 7) - 25) < 1e-9, "poids maigre : 30 kg en NEC 7 → 25 kg");
  const fat = energyNeed({ ...adult, weight: 30, bcs: 7, weightLoss: true, activity: "sedentaire" });
  check(Math.abs(fat.weightUsed - 25) < 1e-9 && fat.energy >= 70 * 25 ** 0.75 - 1e-6, "amaigrissement : poids visé, jamais sous le besoin au repos");
  // Besoins : protéines minimales relevées quand l'énergie baisse (45 / k)
  const n = nutrientNeeds(adult, e).rows.find((r) => r.key === "proteines")!;
  check(Math.abs(n.min! - 45 / 0.8) < 1e-6, "protéines mini ajustées à la restriction énergétique");
  check(checkNeed(n, pp).status === "ok", "Pro Plan couvre les protéines du chien castré");
  // Chiot : Klein
  const pup = energyNeed({ species: "chien", stage: "croissance", sterilised: false, breed: "autre", activity: "normal", bcs: 5, weight: 10, adultWeight: 25, ageMonths: 4 });
  check(Math.abs(pup.energy - (1.063 - 0.565 * 0.4) * 239 * 10 ** 0.75) < 1, "chiot : équation de Klein");
  // Chatte allaitante 4 kg, 4 chatons, semaine 3 : 100 × 4^0,67 + 60 × 4 × 1,2
  const cat = energyNeed({ species: "chat", stage: "lactation", sterilised: false, breed: "autre", activity: "interieur", bcs: 5, weight: 4, week: 3, litter: 4 });
  check(Math.abs(cat.energy - (100 * 4 ** 0.67 + 60 * 4 * 1.2)) < 1, "chatte allaitante (FEDIAF)");
  // Ration mixte
  const m = mixedRation(1000, 4000, 1000, 200);
  check(Math.abs(m.grams1 - 200) < 1e-9 && m.kcal2 === 200, "ration mixte : 200 g de pâtée → 200 g de croquettes");
  // Base et suggestions
  let d = createSeed(new Date());
  check((d.petFoods ?? []).length >= 6 && d.petFoods!.every((f) => f.example), "démo : aliments d'exemple");
  const real = migrateToV34({ ...d, schemaVersion: 33, petFoods: undefined, nutritionPlans: undefined }, now, false);
  check(real.schemaVersion === 34 && real.petFoods!.length === 0 && real.nutritionPlans!.length === 0, "base réelle : listes vides");
  check(!loadPetFoodExamples(d, ctx(VET), undefined).ok, "exemples déjà chargés : refus sans doublon");
  check(!savePetFood(d, ctx(VET), { name: "Test", brand: "X", species: "chien", form: "sec", stages: ["adulte"], values: { proteines: 60, matieres_grasses: 30, humidite: 20 } }).ok, "somme des constituants > 100 % refusée");
  const ok = savePetFood(d, ctx(VET), { name: "Light test", brand: "Démo", species: "chien", form: "sec", stages: ["adulte", "light", "sterilise"], values: { proteines: 30, matieres_grasses: 9, cellulose: 6, cendres: 7, humidite: 9, calcium: 1.2, phosphore: 0.9 } });
  check(ok.ok, ok.ok ? "aliment ajouté" : ok.error);
  if (!ok.ok) return;
  d = ok.db;
  const obese = { ...adult, weight: 30, bcs: 7, weightLoss: true };
  const sug = suggestFoods(obese, energyNeed(obese), d.petFoods!);
  check(sug[0]!.food.name === "Light test", `surpoids : l'aliment light est proposé en premier (${sug[0]!.food.name}, ${sug[0]!.score})`);
  check(sug.every((x) => x.food.species === "chien"), "seuls les aliments pour chien sont proposés");
  const dog = d.patients.find((p) => p.species === "Chien" && p.vitalStatus === "vivant")!;
  const plan = saveNutritionPlan(d, ctx(VET), { patientId: dog.id, profile: obese, energy: 900, method: "test", meals: 2, foods: [{ foodId: ok.data, name: "Démo Light test", me: 3200, grams: 281.25 }] });
  check(plan.ok && plan.db.nutritionPlans![0]!.foods[0]!.grams === 281, "ration enregistrée dans le dossier");
  const catP = d.patients.find((p) => !/^(chien|chat)/i.test(p.species));
  if (catP) check(!saveNutritionPlan(d, ctx(VET), { patientId: catP.id, profile: obese, energy: 900, method: "t", meals: 2, foods: [{ name: "x", me: 3000, grams: 100 }] }).ok, "ration refusée hors chien et chat");
  // Courbes de croissance
  const pos = percentilePosition(growthKey("chien", "male", "9-15"), 20, 6);
  check(!!pos, "position sur les percentiles calculée");
  check(guessDogClass("male", 30, 25) === "30-40", "gabarit deviné d'après le poids à l'âge");
});

test("Conseils d'élevage, suggestions d'après les signes, alimentation du bétail, aliment sur ordonnance", () => {
  const seed = createSeed(new Date());
  const lib = seed.adviceTemplates ?? [];
  check(lib.some((a) => a.title === "Méthode : faire de l'ensilage") && lib.some((a) => a.category === "naissance" && a.species?.includes("Bovin")), "démo : conseils d'élevage et de naissance présents");
  // Base réelle en v34 sans exemples : les conseils d'exemple sont ajoutés, sans doublon
  const v34 = { ...seed, schemaVersion: 34, adviceTemplates: [{ ...lib[0]!, keywords: undefined }], feedIngredients: undefined, farmRations: undefined };
  const up = migrateToV35(v34, now);
  check(up.schemaVersion === 35 && up.adviceTemplates!.filter((a) => a.title === lib[0]!.title).length === 1, "mise à jour : pas de doublon de titre");
  check(!!up.adviceTemplates!.find((a) => a.title === lib[0]!.title)!.keywords?.length, "mise à jour : mots-clés ajoutés aux exemples existants");
  check((up.feedIngredients ?? []).length >= 20 && up.farmRations!.length === 0, "mise à jour : matières premières de référence");
  // Suggestions
  const s1 = suggestAdvice(up.adviceTemplates!, "Veau de 3 jours, diarrhée liquide, yeux enfoncés", "Bovin");
  check(s1[0]?.advice.title === "Diarrhée du veau", `veau en diarrhée → ${s1[0]?.advice.title}`);
  check(s1.every((x) => !x.advice.species?.length || x.advice.species.includes("Bovin")), "suggestions limitées à l'espèce");
  const s2 = suggestAdvice(up.adviceTemplates!, "Mortalité brutale dans la bande, crêtes violacées", "Volaille");
  check(s2.some((x) => /Newcastle/.test(x.advice.title)), "volailles : mortalité brutale → biosécurité");
  check(suggestAdvice(up.adviceTemplates!, "ok", "Chien").length === 0, "texte trop court : aucune suggestion");
  check(suggestAdvice(up.adviceTemplates!, "chienne en mise bas depuis ce matin", "Chien").some((x) => x.advice.category === "naissance"), "chienne en mise bas → conseils de naissance");
  // Mot-clé personnel
  const sv = saveAdvice(up, ctx(VET), { title: "Mammite gangréneuse", category: "pathologie", species: ["Caprin"], body: "Isoler, appeler.", keywords: ["Mamelle noire", "x"] });
  check(sv.ok && sv.db.adviceTemplates![0]!.keywords?.join() === "mamelle noire", "mots-clés nettoyés (sans accents, 3 lettres au moins)");
  if (sv.ok) check(suggestAdvice(sv.db.adviceTemplates!, "chèvre avec mamelle noire et froide", "Caprin")[0]?.advice.title === "Mammite gangréneuse", "conseil personnel proposé d'après son mot-clé");
  check(!saveAdvice(up, ctx(VET), { title: "Diarrhée du veau", category: "pathologie", body: "x" }).ok, "titre déjà pris refusé");
  // Ruminants : vache de 300 kg, 6 L de lait
  const n = ruminantNeeds({ species: "bovin", state: "lactation", weight: 300, milk: 6 });
  check(Math.abs(n.uf - (1.4 + 1.8 + 2.4)) < 1e-9 && Math.abs(n.mad - (180 + 330)) < 1e-9, `vache 300 kg, 6 L : ${n.uf.toFixed(2)} UF, ${n.mad} g MAD`);
  check(Math.abs(n.dmMax - 7.5) < 1e-9, "capacité d'ingestion 2,5 % du poids");
  const ing = (name: string) => up.feedIngredients!.find((i) => i.name === name)!;
  const sup = rationSupply([{ ing: ing("Foin de graminées"), kg: 6 }]);
  check(Math.abs(sup.dm - 5.28) < 1e-9 && Math.abs(sup.uf - 2.64) < 1e-9 && Math.abs(sup.mad - 132) < 1e-9, "apports du foin (MS, UF, MAD)");
  const plan = supplementsFor({ uf: n.uf - sup.uf, mad: n.mad - sup.mad }, ing("Maïs grain"), ing("Tourteau de coton"));
  const after = rationSupply([{ ing: ing("Foin de graminées"), kg: 6 }, { ing: ing("Maïs grain"), kg: plan.kgA }, { ing: ing("Tourteau de coton"), kg: plan.kgB }]);
  check(plan.kgA > 0 && plan.kgB > 0 && Math.abs(after.uf - n.uf) < 1e-6 && Math.abs(after.mad - n.mad) < 1e-6, `compléments : ${plan.kgA.toFixed(1)} kg de maïs + ${plan.kgB.toFixed(1)} kg de tourteau couvrent exactement`);
  const one = supplementsFor({ uf: n.uf - sup.uf, mad: n.mad - sup.mad }, ing("Son de blé"), ing("Tourteau de coton"));
  check(one.kgB === 0 && Math.abs(one.kgA * 0.748 - (n.uf - sup.uf)) < 1e-9 && !!one.note, "son seul suffit : pas de tourteau proposé");
  // Pearson : 20 % de protéines avec maïs et soja, minéraux fixes
  const fixed = [{ ing: ing("Coquillage ou calcaire broyé"), pct: 1.2 }, { ing: ing("Sel de cuisine"), pct: 0.3 }];
  const pr = pearson(20, ing("Maïs grain"), ing("Tourteau de soja"), fixed);
  check(!("error" in pr), "carré de Pearson résolu");
  if (!("error" in pr)) {
    const mix = mixAnalysis([{ ing: ing("Maïs grain"), pct: pr.energyPct }, { ing: ing("Tourteau de soja"), pct: pr.proteinPct }, ...fixed], "volaille");
    check(Math.abs(mix.pb - 20) < 1e-9 && Math.abs(mix.total - 100) < 1e-9, `formule à ${mix.pb.toFixed(2)} % de protéines, total 100 %`);
    check(mix.warnings.some((w) => /CMV/.test(w)), "sans CMV : avertissement");
  }
  check("error" in pearson(50, ing("Maïs grain"), ing("Tourteau de soja"), []), "protéines impossibles à atteindre : refus expliqué");
  check(mixAnalysis([{ ing: ing("Paille de riz"), pct: 100 }], "porc").warnings.some((w) => /ruminants/.test(w)), "paille refusée aux porcs");
  check(mixAnalysis([{ ing: ing("Tourteau de coton"), pct: 20 }, { ing: ing("Maïs grain"), pct: 80 }], "volaille").warnings.some((w) => /maximum/.test(w)), "tourteau de coton au-delà du maximum signalé");
  // Ration enregistrée
  const farm = up.farms[0]!;
  check(!saveFarmRation(up, ctx(VET), { kind: "melange", title: "Test", target: "x", unit: "%", items: [{ name: "Maïs", qty: 90 }], summary: "" }).ok, "formule qui ne fait pas 100 % refusée");
  const fr = saveFarmRation(up, ctx(VET), { kind: "ruminant", title: "Vaches, saison sèche", farmId: farm.id, target: "Bovin 300 kg", unit: "kg/j", items: [{ name: "Foin", qty: 6 }, { name: "Son", qty: 0 }], summary: "texte" });
  check(fr.ok && fr.db.farmRations![0]!.items.length === 1 && fr.db.farmRations![0]!.farmId === farm.id, "ration enregistrée pour l'exploitation (lignes vides retirées)");
  // Aliment sur ordonnance : conseil d'usage
  const food = (seed.petFoods ?? [])[0]!;
  const adv = foodAdviceText({ food, grams: 283, meals: 2, duration: "1 mois", animal: "Rex" });
  check(adv.title.startsWith("Alimentation : ") && /280 g par jour/.test(adv.body) && /2 repas d'environ 140 g/.test(adv.body) && /Durée : 1 mois/.test(adv.body), "conseil d'usage : quantité arrondie, repas, durée");
  check(compositionLine(food).startsWith("protéines "), "composition résumée de l'étiquette");
});

test("Rachat des croquettes : durée du sac, conditionnement conseillé, rappel, achats réels, stock à prévoir", () => {
  // 170 g/j : 3 kg = 17,6 j ; 7,5 kg = 44 j (plus de 6 semaines)
  const o = packOptions(170, "chien", { packKg: 3, packPrice: 13500 });
  const three = o.find((x) => x.kg === 3)!;
  check(Math.abs(three.days - 3000 / 170) < 1e-9 && three.current && three.packPrice === 13500, "sac de 3 kg : 17,6 jours, prix de la fiche");
  check(o.find((x) => x.kg === 7.5)!.tooLong && recommendedPack(o)!.kg === 3, "7,5 kg ouvert plus de 6 semaines : 3 kg conseillé");
  check(Math.abs(o.find((x) => x.kg === 15)!.packPrice! - 67500) < 1 && Math.abs(three.costPerMonth! - 4500 * 0.17 * 30) < 1e-6, "prix et coût mensuel au prix du kilo");
  check(recommendedPack(packOptions(600, "chien"))!.kg === 20, "grand chien (600 g/j) : sac de 20 kg (33 jours)");
  check(/vers le/.test(repurchaseSentence(170, 3, "2026-12-01")), "phrase de rachat pour le propriétaire");
  // Démonstration : ration du chiot avec sac de 3 kg, 15 jours plus tôt
  const seed = createSeed(new Date());
  const today = now.slice(0, 10);
  const items = repurchaseItems(seed, today);
  const pup = items.find((x) => x.patient.id === "pat-demo-chiot");
  check(!!pup && pup.source === "ration" && pup.daysLeft >= 1 && pup.daysLeft <= 3, `démo : le sac du chiot finit dans ${pup?.daysLeft} jour(s)`);
  if (!pup) return;
  check(clientNextActions(seed, pup.clientId, today).some((a) => a.kind === "rachat" && a.templateId === "tpl-rachat"), "fiche client : rachat de croquettes à faire");
  check(seed.templates.some((t) => t.id === "tpl-rachat"), "modèle de message « Rachat de croquettes »");
  // Un achat réel de 2 sacs aujourd'hui repousse l'échéance
  const inv = { ...seed.invoices[0]!, id: "inv-rachat", clientId: pup.clientId, kind: "facture" as const, status: "payee" as const, date: `${today}T09:00`, lines: [{ id: "l1", label: "Croquettes", kind: "produit" as const, productId: pup.productId, qty: 2, unitPrice: 13500, discountPct: 0 }] };
  const bought = { ...seed, invoices: [inv, ...seed.invoices] };
  const after = repurchaseItems(bought, today).find((x) => x.patient.id === "pat-demo-chiot")!;
  check(after.source === "achat" && after.packs === 2 && after.daysLeft === Math.floor(6000 / 170), `2 sacs achetés aujourd'hui : ${after.daysLeft} jours`);
  const needs = repurchaseStockNeeds(seed, items, 30);
  check(needs.some((n) => n.productId === pup.productId && n.packs >= 2), "stock à prévoir sur 30 jours (prochain sac puis un tous les 17 jours)");
  // Ration enregistrée avec rappel
  const r = saveNutritionPlan(seed, ctx(VET), { patientId: pup.patient.id, profile: pup.plan.profile, energy: 680, method: "t", meals: 3, foods: pup.plan.foods, pack: { kg: 3, productId: pup.productId }, remind: true });
  check(r.ok && !!r.db.nutritionPlans![0]!.reminderTaskId && r.db.tasks[0]!.dueDate === addDays(today, 14) && r.db.tasks[0]!.category === "rappel", "rappel de rachat créé 3 jours avant la fin du sac");
  check(!saveNutritionPlan(seed, ctx(VET), { patientId: pup.patient.id, profile: pup.plan.profile, energy: 680, method: "t", meals: 3, foods: pup.plan.foods, remind: true }).ok, "rappel sans conditionnement refusé");
  const up = migrateToV36({ ...seed, schemaVersion: 35, templates: seed.templates.filter((t) => t.id !== "tpl-rachat") }, now);
  check(up.schemaVersion === 36 && up.templates.filter((t) => t.id === "tpl-rachat").length === 1, "mise à jour : modèle ajouté une fois");
});

