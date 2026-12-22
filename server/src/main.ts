/**
 * Point d'entrée du serveur Cliva.
 *   DATABASE_URL=postgres://…  CLIVA_SECRET=…  npm start
 * Sans DATABASE_URL : base PostgreSQL en mémoire (PGlite), pour le développement uniquement.
 */
import { configureLicences } from "./modules/plateforme.ts";
import { pgliteDb, postgresDb } from "./core/db.ts";
import { createKernel } from "./core/kernel.ts";
import { MODULES } from "./modules/index.ts";
import { configurePayments } from "./modules/paiements.ts";
import { deliverStaffReports,pruneIntake,configureSynchro } from "./modules/synchro.ts";

const secret = process.env.CLIVA_SECRET;
if (!secret && process.env.NODE_ENV === "production") throw new Error("CLIVA_SECRET est obligatoire en production.");

// Paiements en ligne : clé de chiffrement des identifiants marchands, adresse publique pour les webhooks.
// Les intégrateurs réels (CinetPay, Paystack, Wave…) s'ajoutent ici : configurePayments({ ..., providers: [cinetpay] }).
configurePayments({ secret: secret ?? "dev-secret-a-changer", publicUrl: process.env.PUBLIC_URL });

// Licences : clé privée de signature de l'éditeur (JWK JSON). Sans elle, la console ne peut pas délivrer de clé.
configureLicences({ privateJwk: process.env.LICENCE_PRIVATE_KEY });

// Serveur d'opérations : signature des jetons, clé d'installation (envoi initial des données d'une clinique).
configureSynchro({ secret: secret ?? "dev-secret-a-changer", setupKey: process.env.CLIVA_SETUP_KEY ?? (process.env.NODE_ENV === "production" ? "" : "installation-locale") });

const db = process.env.DATABASE_URL ? postgresDb(process.env.DATABASE_URL) : await pgliteDb();
const kernel = await createKernel({ db, modules: MODULES, secret: secret ?? "dev-secret-a-changer", logger: true, origins: (process.env.CLIVA_ORIGINS ?? "").split(",").map((x) => x.trim()).filter(Boolean) });

// Une erreur oubliée quelque part ne doit jamais arrêter le serveur : elle est notée, le service continue.
process.on("unhandledRejection", (e) => void kernel.recordIncident("processus", "promesse_non_traitee", e));
process.on("uncaughtException", (e) => void kernel.recordIncident("processus", "exception_non_traitee", e));

if(process.env.CLIVA_INTAKE_CLINIC){
  const purge=()=>db.tx(sql=>pruneIntake(sql)).catch(e=>kernel.recordIncident("synchro","purge_inscriptions",e));
  void purge();
  setInterval(purge,3600000).unref();
}
// Abidjan, UTC. Le verrou de la clinique protège les relances concurrentes.
const eveningHour=Number(process.env.CLIVA_REPORT_HOUR||20);
if(!Number.isInteger(eveningHour)||eveningHour<0||eveningHour>23)throw Error("Heure de rapport invalide");
let busy=false;
async function evening(){
 if(busy)return;
 busy=true;
 try{
  const now=new Date().toISOString();
  for(const {clinic_id:clinicId} of await db.query<{clinic_id:string}>("SELECT clinic_id FROM clinic_head")){
   try{await db.tx(sql=>deliverStaffReports(sql,clinicId,now,eveningHour),{clinicId})}
   catch(e){await kernel.recordIncident("synchro","rapports_individuels",e)}
  }
 }catch(e){await kernel.recordIncident("synchro","minuteur_rapports",e)}
 finally{busy=false}
}
void evening();
setInterval(evening,60000).unref();
kernel.startWorker(Number(process.env.OUTBOX_INTERVAL_MS ?? 5000));
await kernel.app.listen({ host: "0.0.0.0", port: Number(process.env.PORT ?? 4000) });

for (const sig of ["SIGINT", "SIGTERM"] as const)
  process.on(sig, async () => {
    await kernel.stop();
    await db.close();
    process.exit(0);
  });
