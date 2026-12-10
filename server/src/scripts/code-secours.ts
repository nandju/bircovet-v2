/**
 * Dernier recours quand le DG a oublié son mot de passe et n'a plus de code de secours.
 * À lancer SUR LE SERVEUR, par la personne qui en a l'accès (le propriétaire de la clinique) :
 *   DATABASE_URL=postgres://… npm run code-secours -- dg@clinique.ci
 * Affiche un code à usage unique, valable 30 minutes, à saisir dans « Mot de passe oublié » sur l'écran de connexion.
 * Le mot de passe lui-même n'est jamais affiché ni connu du serveur.
 */
import { postgresDb } from "../core/db.ts";
import { issueResetCode } from "../modules/synchro.ts";

const email = (process.argv[2] ?? "").trim().toLowerCase();
const url = process.env.DATABASE_URL;
if (!email || !email.includes("@")) {
  console.error("Usage : npm run code-secours -- adresse@e-mail");
  process.exit(1);
}
if (!url) {
  console.error("DATABASE_URL manquant : lancez la commande sur le serveur, avec le même fichier .env que Cliva.");
  process.exit(1);
}
const db = postgresDb(url, 1);
try {
  const acc = (await db.query<{ clinic_id: string; user_id: string }>("SELECT clinic_id, user_id FROM clinic_accounts WHERE lower(email) = $1", [email]))[0];
  if (!acc) {
    console.error(`Aucun compte avec l'adresse ${email} sur ce serveur.`);
    process.exitCode = 1;
  } else {
    const { code, expiresAt } = await issueResetCode(db, acc.clinic_id, acc.user_id, "serveur");
    await db.query("INSERT INTO audit_log (clinic_id, user_id, module, action, target, detail) VALUES ($1,$2,'synchro','code_reinitialisation_serveur',$2,$3)", [acc.clinic_id, acc.user_id, JSON.stringify({ par: "commande sur le serveur" })]);
    console.log(`Code de réinitialisation pour ${email} (clinique ${acc.clinic_id}) : ${code}`);
    console.log(`Valable jusqu'à ${expiresAt} (30 minutes), une seule fois. Écran de connexion → « Mot de passe oublié ? » → « J'ai un code ».`);
  }
} finally {
  await db.close();
}
