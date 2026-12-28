// Correspondance UNIQUE entre les collections de DemoDB et les tables SQL.
//
// Ce fichier est la source de vérité pour TROIS choses :
//   1. la génération du schéma Prisma (apps/api/prisma/gen-tables.ts) ;
//   2. l'écriture des lignes par différence (clinic-tables.service.ts) ;
//   3. la reconstitution de l'état DemoDB à la lecture.
//
// Principe des lignes : `data` (jsonb) contient l'entité COMPLÈTE — la
// reconstitution est donc fidèle champ par champ. Les colonnes typées
// (code, nom, dates, montants, FK…) sont des duplicatas destinés à la
// recherche et aux jointures : si une référence n'existe pas dans l'état
// (ex. client supprimé mais patient conservé), la colonne FK reste NULL
// et l'identifiant original est conservé dans `data`.
// `position` conserve l'ordre du tableau de la collection (un SELECT sans
// ORDER BY ne garantit rien — l'ordre fait partie de l'état).
//
// L'ORDRE de COLLECTIONS compte : les parents précèdent les enfants pour
// que les FK soient renseignées quand les lignes enfants sont insérées.

export type ScalarKind = "text" | "int" | "float" | "date" | "bool";

/** Colonne typée dupliquée : column SQL ← champ de l'entité (chemin pointé possible). */
export interface ScalarSpec {
  column: string;
  /** Champ de l'entité ; chemin pointé accepté (ex. "allocations.0.invoiceId"). */
  field: string;
  kind: ScalarKind;
}

/** Colonne clé étrangère : pointe vers l'id d'une autre table d'état (même clinic_id). */
export interface FkSpec {
  column: string;
  /** Champ de l'entité contenant l'identifiant cible (chemin pointé accepté). */
  field: string;
  /** Table d'état référencée (ex. "clients"). */
  ref: string;
}

export interface CollectionSpec {
  /** Clé de la collection dans DemoDB. */
  key: string;
  /** Nom du modèle Prisma (délégué = première lettre en minuscule). */
  model: string;
  /** Nom de la table SQL. */
  table: string;
  scalars: ScalarSpec[];
  fks: FkSpec[];
  /** Colonnes supplémentaires indexées (clinic_id déjà indexé par la PK). */
  index?: string[];
  /**
   * Champ qui porte l'identifiant de la ligne quand l'entité n'a pas de champ « id »
   * (ex. DashboardPrefs : une disposition par personne, identifiée par userId).
   */
  idField?: string;
  /**
   * Objet UNIQUE (pas un tableau) stocké comme une seule ligne dont l'id est
   * cette valeur fixe (ex. BonusRules : db.bonusRules est un objet). L'id
   * synthétique n'apparaît ni dans `data` ni dans l'état reconstitué.
   */
  objectRow?: string;
}

const S = (column: string, field: string, kind: ScalarKind = "text"): ScalarSpec => ({ column, field, kind });
const F = (column: string, field: string, ref: string): FkSpec => ({ column, field, ref });

// Colonnes fréquentes (champ identique à la colonne sauf mention).
const code = S("code", "code");
const name = S("name", "name");
const status = S("status", "status");
const dateCol = S("day", "date", "date");
const amountCol = S("amount", "amount", "int");
const qtyCol = S("quantity", "qty", "float");
const estab = F("establishment_id", "establishmentId", "establishments");

export const COLLECTIONS: CollectionSpec[] = [
  // --- Socle : établissements, utilisateurs, clients ---
  { key: "establishments", model: "DataEstablishment", table: "establishments", index: ["name"], scalars: [name, S("status", "active", "bool")], fks: [] },
  { key: "users", model: "DataUser", table: "users", index: ["name", "role_id"], scalars: [name, S("email", "email"), S("phone", "phone"), S("role_id", "roleId"), S("status", "active", "bool")], fks: [estab] },
  { key: "clients", model: "DataClient", table: "clients", index: ["code", "name", "phone"], scalars: [code, name, S("phone", "phone"), status], fks: [estab] },
  { key: "prospects", model: "DataProspect", table: "prospects", index: ["code", "name"], scalars: [code, name, S("phone", "phone"), S("status", "stage")], fks: [estab, F("client_id", "convertedClientId", "clients")] },
  { key: "patients", model: "DataPatient", table: "patients", index: ["code", "name", "client_id"], scalars: [code, name, S("status", "vitalStatus")], fks: [F("client_id", "ownerId", "clients")] },
  { key: "farms", model: "DataFarm", table: "farms", index: ["code", "name", "client_id"], scalars: [code, name, status], fks: [F("client_id", "clientId", "clients")] },
  { key: "suppliers", model: "DataSupplier", table: "suppliers", index: ["code", "name", "phone"], scalars: [code, name, S("phone", "phone"), status], fks: [] },

  // --- Agenda ---
  { key: "unavailabilities", model: "DataUnavailability", table: "unavailabilities", index: ["user_id"], scalars: [S("day", "start", "date")], fks: [F("user_id", "userId", "users")] },
  { key: "appointments", model: "DataAppointment", table: "appointments", index: ["day", "status", "client_id", "patient_id"], scalars: [S("day", "start", "date"), status], fks: [estab, F("client_id", "clientId", "clients"), F("patient_id", "patientId", "patients"), F("user_id", "practitionerId", "users")] },
  { key: "agendaEvents", model: "DataAgendaEvent", table: "agenda_events", index: ["day", "user_id"], scalars: [S("name", "title"), S("day", "start", "date")], fks: [F("user_id", "ownerId", "users")] },

  // --- Clinique ---
  { key: "consultations", model: "DataConsultation", table: "consultations", index: ["code", "day", "client_id", "patient_id"], scalars: [code, dateCol, status], fks: [estab, F("client_id", "clientId", "clients"), F("patient_id", "patientId", "patients"), F("user_id", "vetId", "users"), F("appointment_id", "appointmentId", "appointments")] },
  { key: "prescriptions", model: "DataPrescription", table: "prescriptions", index: ["code", "day", "patient_id", "consultation_id"], scalars: [code, dateCol, status, qtyCol], fks: [F("client_id", "clientId", "clients"), F("patient_id", "patientId", "patients"), F("consultation_id", "consultationId", "consultations"), F("product_id", "productId", "products"), F("user_id", "vetId", "users")] },
  { key: "hospitalizations", model: "DataHospitalization", table: "hospitalizations", index: ["code", "patient_id", "status"], scalars: [code, S("day", "admittedAt", "date"), status, S("amount", "dailyRate", "int")], fks: [estab, F("client_id", "clientId", "clients"), F("patient_id", "patientId", "patients"), F("user_id", "vetId", "users")] },
  { key: "missions", model: "DataMission", table: "missions", index: ["code", "day", "status"], scalars: [code, dateCol, status], fks: [estab, F("user_id", "leaderId", "users")] },
  { key: "treatments", model: "DataTreatmentCourse", table: "treatment_courses", index: ["code", "patient_id", "status"], scalars: [code, S("name", "label"), S("day", "startDate", "date"), status], fks: [F("client_id", "clientId", "clients"), F("patient_id", "patientId", "patients"), F("product_id", "productId", "products"), F("user_id", "vetId", "users")] },
  { key: "careCases", model: "DataCareCase", table: "care_cases", index: ["code", "farm_id", "status"], scalars: [code, S("day", "openedAt", "date"), status], fks: [F("farm_id", "farmId", "farms"), F("lot_id", "lotId", "stock_lots"), F("patient_id", "animalId", "patients"), F("mission_id", "missionId", "missions"), F("user_id", "vetId", "users")] },

  // --- Stock ---
  { key: "products", model: "DataProduct", table: "products", index: ["code", "name"], scalars: [code, name, status, S("amount", "salePrice", "int")], fks: [F("supplier_id", "supplierId", "suppliers")] },
  { key: "lots", model: "DataStockLot", table: "stock_lots", index: ["code", "product_id", "status"], scalars: [S("code", "ref"), S("day", "expiryDate", "date"), status, S("quantity", "qtyAvailable", "float")], fks: [estab, F("product_id", "productId", "products"), F("supplier_id", "supplierId", "suppliers"), F("reception_id", "receptionId", "receptions")] },
  { key: "movements", model: "DataStockMovement", table: "stock_movements", index: ["day", "product_id", "lot_id"], scalars: [dateCol, qtyCol], fks: [estab, F("product_id", "productId", "products"), F("lot_id", "lotId", "stock_lots"), F("user_id", "userId", "users")] },
  { key: "corrections", model: "DataStockCorrection", table: "stock_corrections", index: ["day", "lot_id", "status"], scalars: [dateCol, status, qtyCol], fks: [F("product_id", "productId", "products"), F("lot_id", "lotId", "stock_lots"), F("inventory_id", "inventoryId", "inventories"), F("user_id", "requestedById", "users")] },
  { key: "inventories", model: "DataInventory", table: "inventories", index: ["code", "day", "status"], scalars: [code, dateCol, status], fks: [estab, F("user_id", "authorId", "users")] },
  { key: "stockTransfers", model: "DataStockTransfer", table: "stock_transfers", index: ["code", "day", "status"], scalars: [code, dateCol, status, qtyCol], fks: [F("lot_id", "lotId", "stock_lots"), F("user_id", "userId", "users")] },
  { key: "openContainers", model: "DataOpenContainer", table: "open_containers", index: ["product_id", "lot_id"], scalars: [S("day", "openedAt", "date"), S("quantity", "remaining", "float")], fks: [estab, F("product_id", "productId", "products"), F("lot_id", "lotId", "stock_lots"), F("user_id", "openedById", "users")] },
  { key: "repackagings", model: "DataRepackaging", table: "repackagings", index: ["code", "day"], scalars: [code, dateCol], fks: [estab, F("product_id", "parentProductId", "products"), F("lot_id", "parentLotId", "stock_lots"), F("user_id", "userId", "users")] },

  // --- Achats ---
  { key: "purchaseOrders", model: "DataPurchaseOrder", table: "purchase_orders", index: ["code", "day", "status", "supplier_id"], scalars: [code, dateCol, status], fks: [estab, F("supplier_id", "supplierId", "suppliers"), F("user_id", "authorId", "users")] },
  { key: "receptions", model: "DataReception", table: "receptions", index: ["code", "day", "status", "supplier_id"], scalars: [code, dateCol, status], fks: [estab, F("supplier_id", "supplierId", "suppliers"), F("purchase_order_id", "poId", "purchase_orders"), F("user_id", "authorId", "users")] },
  { key: "bills", model: "DataSupplierBill", table: "supplier_bills", index: ["code", "day", "status", "supplier_id"], scalars: [code, dateCol, status, amountCol], fks: [F("supplier_id", "supplierId", "suppliers"), F("reception_id", "receptionId", "receptions"), F("user_id", "createdById", "users")] },
  { key: "orderReviews", model: "DataOrderReview", table: "order_reviews", index: ["day"], scalars: [dateCol], fks: [F("user_id", "userId", "users")] },

  // --- Facturation / trésorerie ---
  { key: "quotes", model: "DataQuote", table: "quotes", index: ["code", "day", "status", "client_id"], scalars: [code, dateCol, status], fks: [estab, F("client_id", "clientId", "clients"), F("patient_id", "patientId", "patients"), F("user_id", "authorId", "users")] },
  { key: "invoices", model: "DataInvoice", table: "invoices", index: ["code", "day", "status", "client_id"], scalars: [code, dateCol, status], fks: [estab, F("client_id", "clientId", "clients"), F("user_id", "authorId", "users"), F("quote_id", "quoteId", "quotes")] },
  { key: "accounts", model: "DataCashAccount", table: "cash_accounts", index: ["name"], scalars: [name, S("amount", "openingBalance", "int")], fks: [estab, F("user_id", "holderId", "users")] },
  { key: "payments", model: "DataPayment", table: "payments", index: ["code", "day", "client_id", "invoice_id"], scalars: [code, dateCol, amountCol], fks: [F("client_id", "clientId", "clients"), F("invoice_id", "allocations.0.invoiceId", "invoices"), F("account_id", "accountId", "cash_accounts"), F("user_id", "userId", "users")] },
  { key: "expenses", model: "DataExpense", table: "expenses", index: ["code", "day", "status", "account_id"], scalars: [code, dateCol, status, amountCol], fks: [F("account_id", "accountId", "cash_accounts"), F("project_id", "projectId", "projects"), F("user_id", "requestedById", "users")] },
  { key: "voidReceipts", model: "DataVoidReceipt", table: "void_receipts", index: ["day"], scalars: [S("day", "at", "date"), S("amount", "payment.amount", "int"), S("author", "by")], fks: [F("payment_id", "payment.id", "payments")] },
  { key: "accountTransfers", model: "DataAccountTransfer", table: "account_transfers", index: ["code", "day"], scalars: [code, dateCol, amountCol], fks: [F("from_account_id", "fromAccountId", "cash_accounts"), F("to_account_id", "toAccountId", "cash_accounts"), F("user_id", "userId", "users")] },
  { key: "fundings", model: "DataFunding", table: "fundings", index: ["code", "day", "status"], scalars: [code, dateCol, status, amountCol], fks: [F("account_id", "accountId", "cash_accounts"), F("user_id", "createdById", "users")] },
  { key: "closings", model: "DataCashClosing", table: "cash_closings", index: ["day", "account_id"], scalars: [dateCol, S("amount", "counted", "int")], fks: [F("account_id", "accountId", "cash_accounts"), F("user_id", "userId", "users")] },
  { key: "credits", model: "DataCreditRequest", table: "credit_requests", index: ["code", "day", "status", "client_id"], scalars: [code, dateCol, status, S("amount", "ceiling", "int")], fks: [F("client_id", "clientId", "clients"), F("user_id", "requestedById", "users")] },
  { key: "openingReceivables", model: "DataOpeningReceivable", table: "opening_receivables", index: ["code", "client_id"], scalars: [code, S("name", "label"), S("day", "originDate", "date"), amountCol], fks: [F("client_id", "clientId", "clients")] },
  { key: "cashBoxes", model: "DataCashBox", table: "cash_boxes", index: ["code", "name"], scalars: [code, name, S("status", "active", "bool")], fks: [F("account_id", "accountId", "cash_accounts")] },
  { key: "salaries", model: "DataSalary", table: "salaries", index: ["user_id"], scalars: [S("code", "month"), S("amount", "net", "int")], fks: [F("user_id", "userId", "users")] },
  { key: "consignments", model: "DataConsignment", table: "consignments", index: ["code", "day", "status", "client_id"], scalars: [code, dateCol, status, qtyCol], fks: [F("client_id", "clientId", "clients"), F("product_id", "productId", "products")] },
  { key: "licences", model: "DataLicenceRecord", table: "licences", index: ["status"], scalars: [S("code", "period"), status, amountCol, S("day", "dueDate", "date")], fks: [] },

  // --- Équipe / tâches / pilotage ---
  { key: "tasks", model: "DataTask", table: "tasks", index: ["day", "status", "user_id"], scalars: [S("name", "title"), S("day", "dueDate", "date"), status], fks: [F("user_id", "assigneeId", "users"), F("client_id", "clientId", "clients"), F("patient_id", "patientId", "patients")] },
  { key: "staffPosts", model: "DataStaffPost", table: "staff_posts", index: ["day"], scalars: [dateCol], fks: [F("user_id", "authorId", "users"), F("mission_id", "missionId", "missions")] },
  { key: "meetings", model: "DataMeeting", table: "meetings", index: ["code", "day"], scalars: [code, S("name", "title"), dateCol], fks: [] },
  { key: "leaves", model: "DataLeaveRequest", table: "leave_requests", index: ["user_id", "status"], scalars: [S("day", "start", "date"), status], fks: [F("user_id", "userId", "users")] },
  { key: "orgPositions", model: "DataOrgPosition", table: "org_positions", index: ["name"], scalars: [S("name", "title")], fks: [F("parent_id", "parentId", "org_positions"), F("backup_id", "backupId", "org_positions")] },
  { key: "processes", model: "DataProcessSheet", table: "process_sheets", index: ["code", "status"], scalars: [code, S("name", "title"), status], fks: [F("user_id", "authorId", "users")] },
  { key: "objectives", model: "DataStaffObjective", table: "staff_objectives", index: ["user_id", "status"], scalars: [S("name", "title"), S("day", "dueDate", "date"), status], fks: [F("user_id", "userId", "users")] },
  { key: "evaluations", model: "DataStaffEvaluation", table: "staff_evaluations", index: ["user_id", "day"], scalars: [dateCol], fks: [F("user_id", "userId", "users")] },
  { key: "budgets", model: "DataBudget", table: "budgets", index: ["code", "status"], scalars: [code, S("name", "title"), status], fks: [estab, F("user_id", "preparedById", "users")] },
  { key: "projects", model: "DataProject", table: "projects", index: ["code", "name", "status"], scalars: [code, name, status], fks: [estab, F("user_id", "ownerId", "users")] },
  { key: "equipment", model: "DataEquipment", table: "equipment", index: ["code", "name"], scalars: [code, name, S("status", "condition"), S("quantity", "quantity", "float")], fks: [estab] },
  { key: "adminFiles", model: "DataAdminFile", table: "admin_files", index: ["code", "name", "status"], scalars: [S("code", "number"), name, S("day", "dueDate", "date"), status], fks: [] },
  { key: "adminDirectory", model: "DataAdminDirectoryEntry", table: "admin_directory_entries", index: ["name"], scalars: [name], fks: [] },
  { key: "adminObligations", model: "DataAdminObligation", table: "admin_obligations", index: ["name"], scalars: [S("code", "month"), S("name", "label")], fks: [] },

  // --- Relation client / communication ---
  { key: "templates", model: "DataMessageTemplate", table: "message_templates", index: ["name"], scalars: [name], fks: [] },
  { key: "interactions", model: "DataInteraction", table: "interactions", index: ["day", "client_id"], scalars: [dateCol], fks: [F("client_id", "clientId", "clients"), F("user_id", "userId", "users")] },
  { key: "followUps", model: "DataFollowUpPlan", table: "follow_up_plans", index: ["client_id", "status"], scalars: [S("name", "label"), S("day", "startDate", "date"), status], fks: [estab, F("client_id", "clientId", "clients"), F("patient_id", "patientId", "patients"), F("farm_id", "farmId", "farms"), F("user_id", "ownerId", "users")] },
  { key: "announcements", model: "DataAnnouncement", table: "announcements", index: ["name"], scalars: [S("name", "title"), S("status", "active", "bool")], fks: [] },
  { key: "news", model: "DataNewsItem", table: "news_items", index: ["day"], scalars: [S("name", "title"), dateCol], fks: [] },
  { key: "trainings", model: "DataTraining", table: "trainings", index: ["code", "name"], scalars: [code, S("name", "title")], fks: [] },
  { key: "sessions", model: "DataTrainingSession", table: "training_sessions", index: ["code", "status"], scalars: [code, S("name", "title"), S("day", "startDate", "date"), status], fks: [F("training_id", "trainingId", "trainings")] },
  { key: "tutorials", model: "DataTutorial", table: "tutorials", index: ["name"], scalars: [S("name", "title")], fks: [] },
  { key: "documents", model: "DataDocument", table: "documents", index: ["name", "day", "status"], scalars: [S("name", "title"), dateCol, status], fks: [F("user_id", "authorId", "users")] },
  { key: "links", model: "DataExternalLink", table: "external_links", index: [], scalars: [S("name", "label")], fks: [F("user_id", "addedById", "users")] },
  { key: "protocols", model: "DataProtocol", table: "protocols", index: ["code", "status"], scalars: [code, S("name", "title"), status], fks: [F("user_id", "authorId", "users")] },
  { key: "prophylaxisPrograms", model: "DataProphylaxisProgram", table: "prophylaxis_programs", index: ["code", "name"], scalars: [code, name, S("status", "active", "bool")], fks: [] },
  { key: "prophylaxisPlans", model: "DataProphylaxisPlan", table: "prophylaxis_plans", index: ["code", "status", "patient_id", "farm_id"], scalars: [code, name, S("day", "startDate", "date"), status], fks: [F("patient_id", "patientId", "patients"), F("farm_id", "farmId", "farms"), F("lot_id", "lotId", "stock_lots"), F("program_id", "programId", "prophylaxis_programs"), F("user_id", "vetId", "users")] },
  { key: "approvals", model: "DataApprovalRequest", table: "approval_requests", index: ["code", "status", "user_id"], scalars: [code, S("name", "title"), S("day", "requestedAt", "date"), status, amountCol], fks: [F("user_id", "requestedById", "users")] },
  { key: "aiConversations", model: "DataAiConversation", table: "ai_conversations", index: ["day"], scalars: [S("name", "title"), dateCol], fks: [] },

  // --- Journal / notifications / sync ---
  { key: "audit", model: "DataAuditEntry", table: "audit_log", index: ["day", "user_id"], scalars: [dateCol, S("code", "action")], fks: [F("user_id", "userId", "users")] },
  { key: "notifications", model: "DataNotification", table: "notifications", index: ["day"], scalars: [S("name", "title"), dateCol, S("status", "read", "bool")], fks: [] },
  { key: "syncQueue", model: "DataSyncOp", table: "sync_queue", index: ["day", "status"], scalars: [dateCol, status], fks: [F("user_id", "userId", "users")] },

  // --- Nouveautés v30-v36 du client (v50) : tarifs/forfaits, trousses, conseils,
  //     alimentation animale et élevage. En fin de liste : les tables référencées
  //     (users, patients, products, consultations, tasks, farms) sont déjà écrites.
  { key: "tariffs", model: "DataActTariff", table: "act_tariffs", index: ["code", "name", "status"], scalars: [code, name, S("category", "category"), S("unit", "unit"), S("amount", "price", "int"), S("floor", "floorPrice", "int"), status], fks: [] },
  { key: "carePackages", model: "DataCarePackage", table: "care_packages", index: ["code", "name", "status"], scalars: [code, name, S("category", "category"), S("validity", "validDays", "int"), status], fks: [] },
  { key: "kits", model: "DataKit", table: "kits", index: ["code", "name", "status", "user_id"], scalars: [code, name, S("kind", "kind"), status, S("day", "createdAt", "date")], fks: [estab, F("user_id", "holderId", "users")] },
  { key: "adviceTemplates", model: "DataAdviceTemplate", table: "advice_templates", index: ["name", "category", "status"], scalars: [S("name", "title"), S("category", "category"), S("status", "active", "bool"), S("day", "updatedAt", "date")], fks: [F("user_id", "authorId", "users")] },
  { key: "petFoods", model: "DataPetFood", table: "pet_foods", index: ["name", "status"], scalars: [name, S("brand", "brand"), S("species", "species"), S("form", "form"), S("amount", "packPrice", "int"), S("status", "active", "bool"), S("day", "updatedAt", "date")], fks: [F("product_id", "productId", "products"), F("user_id", "authorId", "users")] },
  { key: "nutritionPlans", model: "DataNutritionPlan", table: "nutrition_plans", index: ["day", "patient_id"], scalars: [dateCol, S("energy", "energy", "int")], fks: [F("patient_id", "patientId", "patients"), F("consultation_id", "consultationId", "consultations"), F("user_id", "byId", "users"), F("task_id", "reminderTaskId", "tasks")] },
  // Matières premières et prix : propres à chaque clinique (clinic_id), jamais partagés.
  { key: "feedIngredients", model: "DataFeedIngredient", table: "feed_ingredients", index: ["name", "status"], scalars: [name, S("grp", "group"), S("dm", "dm", "float"), S("uf", "uf", "float"), S("mad", "mad", "float"), S("price", "price", "int"), S("status", "active", "bool"), S("day", "updatedAt", "date")], fks: [] },
  { key: "farmRations", model: "DataFarmRation", table: "farm_rations", index: ["day", "farm_id"], scalars: [S("name", "title"), S("kind", "kind"), dateCol], fks: [F("farm_id", "farmId", "farms"), F("user_id", "byId", "users")] },

  // --- v37 → v42 du client ---
  // Corbeille : une ligne par suppression tracée (qui, quand, pourquoi, copie JSON de l'élément retiré).
  // deleted_at = moment de la suppression de l'élément (cohérent avec products.deleted_at pour un article masqué).
  { key: "trash", model: "DataTrash", table: "trash", index: ["kind", "day"], scalars: [S("kind", "kind"), S("name", "label"), S("day", "deletedAt", "date")], fks: [F("user_id", "deletedById", "users")] },
  // Disposition de l'accueil : une ligne par personne (identifiant = userId, l'entité n'a pas de champ id).
  { key: "dashboardPrefs", model: "DataDashboardPref", table: "dashboard_prefs", idField: "userId", scalars: [S("day", "updatedAt", "date")], fks: [F("user_id", "userId", "users")] },
  { key: "campaigns", model: "DataCampaign", table: "campaigns", index: ["code", "status", "day"], scalars: [code, name, status, S("kind", "kind"), S("day", "startDate", "date")], fks: [F("user_id", "vetId", "users")] },
  // Liens de la bibliothèque (formation interne, documents à envoyer aux clients).
  { key: "library", model: "DataLibraryItem", table: "library_items", index: ["name", "category"], scalars: [S("name", "title"), S("category", "category"), S("audience", "audience")], fks: [F("user_id", "createdById", "users")] },
  // Comptes rendus écrits (réunions, visites, rapports…). Normes des constantes et phrases rapides : dans settings (enveloppe).
  { key: "writtenReports", model: "DataWrittenReport", table: "written_reports", index: ["code", "day", "client_id"], scalars: [code, S("name", "title"), S("kind", "type"), dateCol], fks: [F("user_id", "authorId", "users"), F("client_id", "clientId", "clients"), F("farm_id", "farmId", "farms"), F("mission_id", "missionId", "missions")] },
  // Charges fixes (échéancier) : le paiement crée une dépense ordinaire dans « expenses ».
  { key: "fixedCharges", model: "DataFixedCharge", table: "fixed_charges", index: ["status"], scalars: [S("name", "label"), S("category", "category"), S("amount", "amount", "int"), S("frequency", "frequency"), S("status", "active", "bool")], fks: [F("account_id", "accountId", "cash_accounts")] },

  // --- Nouveautés v43-v45 du client : portées, reproduction, autopsies,
  //     rapports d'examens, journées, lexique, clôture du mois, primes,
  //     frais de déplacement. Les chaleurs/examens des jeunes vivent dans
  //     patients.data (champs heats, youngExams, litterId).
  { key: "litters", model: "DataLitter", table: "litters", index: ["code", "status"], scalars: [code, S("day", "birthDate", "date"), status], fks: [F("patient_id", "motherId", "patients"), F("user_id", "createdById", "users")] },
  { key: "necropsies", model: "DataNecropsy", table: "necropsies", index: ["code", "day", "status"], scalars: [code, dateCol, status, S("species", "species")], fks: [estab, F("patient_id", "patientId", "patients"), F("client_id", "clientId", "clients"), F("farm_id", "farmId", "farms"), F("user_id", "vetId", "users"), F("author_id", "authorId", "users")] },
  { key: "examReports", model: "DataExamReport", table: "exam_reports", index: ["code", "day", "status", "patient_id"], scalars: [code, dateCol, S("kind", "kind"), status], fks: [F("patient_id", "patientId", "patients"), F("client_id", "clientId", "clients"), F("consultation_id", "consultationId", "consultations"), F("order_id", "orderId", "prescriptions"), F("user_id", "vetId", "users"), F("author_id", "authorId", "users")] },
  { key: "clinicDays", model: "DataClinicDay", table: "clinic_days", index: ["kind", "day"], scalars: [S("name", "title"), S("kind", "kind"), S("cat", "cat"), dateCol], fks: [F("user_id", "createdById", "users")] },
  { key: "lexiconTerms", model: "DataLexiconTerm", table: "lexicon_terms", index: ["name", "cat"], scalars: [S("name", "term"), S("cat", "cat"), S("day", "updatedAt", "date")], fks: [F("user_id", "authorId", "users")] },
  { key: "monthClosings", model: "DataMonthClosing", table: "month_closings", index: ["code"], scalars: [S("code", "month"), S("day", "closedAt", "date")], fks: [F("user_id", "byId", "users")] },
  // Réglages de primes : objet unique (pas un tableau) → une ligne « rules ».
  { key: "bonusRules", model: "DataBonusRule", table: "bonus_rules", objectRow: "rules", index: [], scalars: [S("weekend_pct", "weekendPct", "float"), S("outing_pct", "outingPct", "float"), S("overall_pct", "overallPct", "float"), S("threshold", "threshold", "int")], fks: [] },
  { key: "bonusProposals", model: "DataBonusProposal", table: "bonus_proposals", index: ["code", "status"], scalars: [S("code", "month"), status, S("day", "createdAt", "date")], fks: [F("user_id", "createdById", "users")] },
  { key: "travelFees", model: "DataTravelFee", table: "travel_fees", index: ["day", "status", "user_id"], scalars: [dateCol, status, amountCol], fks: [F("user_id", "userId", "users"), F("client_id", "clientId", "clients"), F("patient_id", "patientId", "patients"), F("appointment_id", "appointmentId", "appointments"), F("author_id", "createdById", "users")] },

  // Nouveautés v97 : analyses de sang et pré-inscriptions (lien public).
  { key: "labResults", model: "DataLabResult", table: "lab_results", index: ["code", "day", "patient_id"], scalars: [code, dateCol, S("lab", "lab")], fks: [F("patient_id", "patientId", "patients"), F("client_id", "clientId", "clients"), F("consultation_id", "consultationId", "consultations"), F("author_id", "authorId", "users")] },
  { key: "preRegistrations", model: "DataPreRegistration", table: "pre_registrations", index: ["status", "day"], scalars: [S("day", "receivedAt", "date"), status], fks: [F("client_id", "clientId", "clients"), F("known_client_id", "knownClientId", "clients"), F("farm_id", "farmId", "farms"), F("prospect_id", "prospectId", "prospects"), F("user_id", "decidedById", "users")] },
  // Nouveautés v105 : demandes (appels), relevés d'aliment, pesées de cheptel, lots de reproduction.
  { key: "clientRequests", model: "DataClientRequest", table: "client_requests", index: ["code", "status", "day"], scalars: [code, S("day", "at", "date"), status, S("kind", "kind")], fks: [F("client_id", "clientId", "clients"), F("patient_id", "patientId", "patients"), F("user_id", "createdById", "users")] },
  { key: "feedLogs", model: "DataFeedLog", table: "feed_logs", index: ["day", "farm_id"], scalars: [dateCol, S("species", "species"), S("lot_id", "lotId")], fks: [F("farm_id", "farmId", "farms"), F("patient_id", "patientId", "patients"), F("user_id", "byId", "users")] },
  { key: "herdWeighings", model: "DataHerdWeighing", table: "herd_weighings", index: ["day", "farm_id"], scalars: [dateCol, S("species", "species")], fks: [F("farm_id", "farmId", "farms"), F("user_id", "byId", "users")] },
  { key: "reproBatches", model: "DataReproBatch", table: "repro_batches", index: ["day", "farm_id"], scalars: [S("day", "startDate", "date"), S("species", "species"), S("closed", "closed", "bool")], fks: [F("farm_id", "farmId", "farms")] },
  // Nouveautés v106-2 : forfaits d'élevage (modèles de tournées).
  { key: "herdTemplates", model: "DataHerdTemplate", table: "herd_templates", index: ["name"], scalars: [S("name", "label"), S("archived", "archived", "bool")], fks: [] },
  // Nouveautés v106-3 : fiches du soir (« Rapports individuels »), une ligne par journée (idField « day »).
  { key: "staffBriefs", model: "DataStaffBrief", table: "staff_briefs", idField: "day", index: ["day"], scalars: [S("day", "day", "date"), S("at", "at", "date")], fks: [] },
  // Nouveautés v119 : validations des posologies d’antidotes — objets uniques (une ligne « current »), comme bonusRules.
  { key: "toxValidation", model: "DataToxValidation", table: "tox_validation", objectRow: "current", index: [], scalars: [S("hash", "hash"), S("at", "at", "date"), S("by_id", "byId")], fks: [] },
  { key: "toxFarmValidation", model: "DataToxFarmValidation", table: "tox_farm_validation", objectRow: "current", index: [], scalars: [S("hash", "hash"), S("at", "at", "date"), S("by_id", "byId")], fks: [] },
  // Nouveautés v126 : dossiers de reproduction (la fiche complète vit dans `data`) ;
  // validations des repères du guide — objet unique « current » (le dictionnaire par espèce est dans `data`).
  { key: "reproCases", model: "DataReproCase", table: "repro_cases", index: ["code", "patient_id", "day"], scalars: [code, S("day", "createdAt", "date"), S("status", "closed.result"), S("planned_on", "plannedOn", "date"), S("day_zero", "dayZero", "date")], fks: [F("patient_id", "femaleId", "patients"), F("male_id", "maleId", "patients"), F("litter_id", "litterId", "litters"), F("user_id", "createdById", "users")] },
  { key: "reproValidation", model: "DataReproValidation", table: "repro_validation", objectRow: "current", index: [], scalars: [], fks: [] },
];

/** Tables singleton (une ligne par clinique ; contenu intégral en jsonb). */
export const SINGLETONS = [
  // settings + seededAt + schemaVersion applicatif de la clinique.
  { key: "settings", model: "DataClinicSettings", table: "clinic_settings" },
  { key: "pharma", model: "DataPharmaState", table: "pharma_state" },
  { key: "gcal", model: "DataGcalState", table: "gcal_state" },
  { key: "drugIndex", model: "DataDrugIndexState", table: "drug_index_state" },
  { key: "platform", model: "DataPlatformState", table: "platform_state" },
] as const;

/** Tables clé/valeur (une ligne par entrée). */
export const KV_TABLES = [
  // counters : Record<string, number>
  { key: "counters", model: "DataCounter", table: "counters", value: "int" },
  // alertLog : Record<string, ISODate> (déduplication des alertes)
  { key: "alertLog", model: "DataAlertLog", table: "alert_log", value: "text" },
  // agendaAlertLog : Record<idAlerte, jour d’envoi> — déduplication des alertes d’agenda (v119).
  { key: "agendaAlertLog", model: "DataAgendaAlertLog", table: "agenda_alert_log", value: "text" },
] as const;
