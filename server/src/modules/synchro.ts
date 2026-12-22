/**
 * Serveur d'opérations : rend l'application Cliva multi-postes SANS réécrire ses règles.
 *
 * Principe :
 *  - le serveur garde, pour chaque clinique, une copie de référence des données (une ligne par collection) ;
 *  - un poste n'envoie pas « les données », il envoie une OPÉRATION (nom du service + saisie) ;
 *  - le serveur exécute la même fonction que l'application (src/lib/services), sous le compte de la
 *    personne connectée, sur la copie de référence, dans une transaction verrouillée : deux postes ne
 *    peuvent pas vendre le même dernier flacon ;
 *  - il renvoie les collections modifiées depuis la dernière version connue du poste.
 *
 * Les droits sont ceux des services eux-mêmes (requireRole…), appliqués avec l'utilisateur du jeton,
 * jamais celui que le poste prétend être.
 */
import { createHmac,createHash,createCipheriv,createDecipheriv,randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { signToken } from "../core/auth.ts";
import type { Sql } from "../core/db.ts";
import { rls } from "../core/db.ts";
import { DomainError, ForbiddenError, UnauthorizedError } from "../core/errors.ts";
import { respond, type ModuleDef, type Role } from "../core/module.ts";
// Code de l'application, exécuté tel quel par le serveur (le fichier de l'application est un module CommonJS :
// on passe par son objet d'exports complet, plus fiable que la détection des noms).
import * as appNs from "../../../src/lib/serverEntry.ts";
import type { ActionCtx, DemoDB, User } from "../../../src/lib/serverEntry.ts";

type AppLib = typeof appNs;
const app: AppLib = ((appNs as unknown as { default?: AppLib }).default ?? appNs) as AppLib;
const { withIdTape, refreshDerived, serviceByName, SCHEMA_VERSION, isValidDb, upgrade, guardOperation, maintenanceRefusal, applyRoleSettings } = app;

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

let conf = { secret: "dev-secret-a-changer", setupKey: "" as string, tokenHours: 12 };
/** `setupKey` : clé d'installation (variable CLIVA_SETUP_KEY), demandée une seule fois pour envoyer les données d'une clinique. */
export function configureSynchro(c: { secret: string; setupKey?: string; tokenHours?: number }) {
  conf = { ...conf, ...c, setupKey: c.setupKey ?? "" };
}

/** Collections réservées à certains rôles : elles ne quittent pas le serveur pour les autres. */
const RESTRICTED: Record<string, string[]> = { salaries: ["dg"], staffBriefs:["dg"] };

// ── Mots de passe ─────────────────────────────────────────────────────────────
export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  const h = await scrypt(pw, salt, 32);
  return `scrypt$${salt.toString("base64url")}$${h.toString("base64url")}`;
}
async function checkPassword(pw: string, stored: string): Promise<boolean> {
  const [kind, s, h] = stored.split("$");
  if (kind !== "scrypt" || !s || !h) return false;
  const want = Buffer.from(h, "base64url");
  const got = await scrypt(pw, Buffer.from(s, "base64url"), want.length);
  return timingSafeEqual(want, got);
}
function checkStrength(pw: unknown): string {
  if (typeof pw !== "string" || pw.length < 8) throw new DomainError("Le mot de passe doit contenir au moins 8 caractères.");
  if (pw.length > 200) throw new DomainError("Mot de passe trop long.");
  return pw;
}

/* ───── Mot de passe oublié ─────
 * Pas d'envoi d'e-mail ni de SMS (aucun service extérieur) : le DG crée un code à usage unique, valable 30 minutes,
 * qu'il donne à la personne de vive voix ou par message ; elle choisit elle-même son nouveau mot de passe.
 * Le DG, lui, garde des codes de secours (à imprimer) ; en dernier recours, le propriétaire du serveur lance
 * « npm run code-secours -- adresse@e-mail » sur le serveur.
 */
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sans 0/O, 1/I/L
const RESET_MINUTES = 30;
export function newResetCode(): string {
  const b = randomBytes(10);
  const c = Array.from(b, (x) => CODE_ALPHABET[x % CODE_ALPHABET.length]).join("");
  return `${c.slice(0, 5)}-${c.slice(5)}`;
}
const normCode = (c: unknown) => String(c ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const codeId = () => `rc-${randomBytes(9).toString("base64url")}`;

/** Code de réinitialisation pour un compte (remplace les précédents non utilisés du même type). */
export async function issueResetCode(sql: Sql, clinicId: string, userId: string, by: string, kind: "reinit" | "secours" = "reinit"): Promise<{ code: string; expiresAt: string | null }> {
  const code = newResetCode();
  const expires = kind === "reinit" ? new Date(Date.now() + RESET_MINUTES * 60_000).toISOString() : null;
  if (kind === "reinit") await sql.query("UPDATE clinic_reset_codes SET used_at = now() WHERE clinic_id = $1 AND user_id = $2 AND kind = 'reinit' AND used_at IS NULL", [clinicId, userId]);
  await sql.query("INSERT INTO clinic_reset_codes (id, clinic_id, user_id, kind, code_hash, created_by, expires_at) VALUES ($1,$2,$3,$4,$5,$6,$7)", [codeId(), clinicId, userId, kind, await hashPassword(normCode(code)), by, expires]);
  return { code, expiresAt: expires };
}

// Trop d'essais : 5 échecs → 15 minutes d'attente pour cette adresse.
const failures = new Map<string, { n: number; until: number }>();
function throttle(email: string) {
  const f = failures.get(email);
  if (f && f.until > Date.now()) throw new DomainError("Trop d'essais. Réessayez dans 15 minutes.", "TROP_D_ESSAIS");
}
function noteFailure(email: string) {
  const f = failures.get(email) ?? { n: 0, until: 0 };
  f.n++;
  if (f.n >= 5) {
    f.until = Date.now() + 15 * 60_000;
    f.n = 0;
  }
  failures.set(email, f);
}

// ── Copie de référence ────────────────────────────────────────────────────────
type Head = { rev: number; schema_version: number; stamp: string };
interface Cached {
  /** Tampon écrit avec chaque version : une transaction annulée ne laisse jamais une copie fausse en mémoire. */
  stamp: string;
  rev: number;
  db: DemoDB;
  json: Map<string, string>;
}
/** Copie en mémoire, contrôlée par la version : avec deux serveurs, une copie dépassée est relue. */
const cache = new Map<string, Cached>();

async function head(sql: Sql, clinicId: string, lock = false): Promise<Head | undefined> {
  const r = await sql.query<Head>(`SELECT rev::int AS rev, schema_version, stamp FROM clinic_head WHERE clinic_id = $1${lock ? " FOR UPDATE" : ""}`, [clinicId]);
  return r[0];
}

async function loadAll(sql: Sql, clinicId: string, h: Head): Promise<Cached> {
  const rev = h.rev;
  const c = cache.get(clinicId);
  if (c && c.rev === rev && c.stamp === h.stamp) return c;
  const rows = await sql.query<{ key: string; value: unknown }>("SELECT key, value FROM clinic_data WHERE clinic_id = $1", [clinicId]);
  for(const r of rows)if(r.key==="preRegistrations")r.value=readIntake(clinicId,r.value);
  const db = Object.fromEntries(rows.map((r) => [r.key, r.value])) as unknown as DemoDB;
  const json = new Map(rows.map((r) => [r.key, JSON.stringify(r.value)]));
  const out = { stamp: h.stamp, rev, db, json };
  cache.set(clinicId, out);
  return out;
}

/** Écrit seulement les collections qui ont changé ; renvoie leurs noms. */
async function saveChanged(sql: Sql, clinicId: string, prev: Cached | undefined, next: DemoDB, rev: number): Promise<string[]> {
  const json = new Map<string, string>();
  const changed: string[] = [];
  for (const [k, v] of Object.entries(next)) {
    const s = JSON.stringify(v ?? null);
    json.set(k, s);
    if (prev?.json.get(k) !== s) changed.push(k);
  }
  const removed = [...(prev?.json.keys() ?? [])].filter((k) => !json.has(k));
  // Rien de changé (ex. vérification des alertes sans nouvelle alerte) : pas de nouvelle version.
  if (prev && !changed.length && !removed.length) return [];
  for (const k of changed)
    await sql.query(
      "INSERT INTO clinic_data (clinic_id, key, rev, value) VALUES ($1,$2,$3,$4) ON CONFLICT (clinic_id, key) DO UPDATE SET rev = EXCLUDED.rev, value = EXCLUDED.value",
      [clinicId, k, rev, k==="preRegistrations"&&process.env.CLIVA_INTAKE_CLINIC===clinicId?sealIntake(clinicId,json.get(k)!):json.get(k)!],
    );
  for (const k of removed) await sql.query("DELETE FROM clinic_data WHERE clinic_id = $1 AND key = $2", [clinicId, k]);
  const stamp = randomBytes(9).toString("base64url");
  await sql.query("UPDATE clinic_head SET rev = $2, schema_version = $3, stamp = $4, updated_at = now() WHERE clinic_id = $1", [clinicId, rev, next.schemaVersion, stamp]);
  cache.set(clinicId, { stamp, rev, db: next, json });
  return changed;
}

/** Après une mise à jour de l'application, la copie du serveur passe au nouveau format (une fois, sous verrou). */
async function ensureCurrent(sql: Sql, clinicId: string): Promise<Head> {
  const h = await head(sql, clinicId);
  if (!h) throw new UnauthorizedError("Clinique inconnue sur ce serveur.");
  if (h.schema_version >= SCHEMA_VERSION) return h;
  const locked = (await head(sql, clinicId, true))!;
  if (locked.schema_version >= SCHEMA_VERSION) return locked;
  const cur = await loadAll(sql, clinicId, locked);
  const next = upgrade(structuredClone(cur.db));
  await saveChanged(sql, clinicId, cur, next, locked.rev + 1);
  return (await head(sql, clinicId))!;
}

/** Ce que le poste reçoit : collections modifiées depuis `since`, sans ce que son rôle ne doit pas voir. */
async function changesSince(sql: Sql, clinicId: string, since: number, role: string): Promise<Record<string, unknown>> {
  const rows = await sql.query<{ key: string; value: unknown }>("SELECT key, value FROM clinic_data WHERE clinic_id = $1 AND rev > $2", [clinicId, since]);
  const out: Record<string, unknown> = {};
  for (const r of rows) {
    const allowed = RESTRICTED[r.key];
    if(r.key==="preRegistrations")out[r.key]=intakeAllowed(role)?readIntake(clinicId,r.value):[];
    else if (allowed && !allowed.includes(role)) out[r.key] = [];
    else if (r.key === "users") out[r.key] = (r.value as User[]).map((u) => ({ ...u, demoPassword: "" }));
    else out[r.key] = r.value;
  }
  return out;
}

const tokenFor = (clinicId: string, user: User) =>
  signToken({ userId: user.id, clinicId, role: user.roleId as Role, exp: Math.floor(Date.now() / 1000) + conf.tokenHours * 3600 }, conf.secret);

const asString = (x: unknown, what: string, max = 200) => {
  if (typeof x !== "string" || !x.trim() || x.length > max) throw new DomainError(`${what} manquant ou invalide.`);
  return x.trim();
};
const AT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/;
const localNow = () => new Date().toISOString().slice(0, 19);

function portalConfig(){
  const clinic=process.env.CLIVA_INTAKE_CLINIC,origin=process.env.CLIVA_INTAKE_ORIGIN;
  const whatsapp=process.env.CLIVA_INTAKE_WHATSAPP;
  if(!clinic||!origin||!/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(origin)||!whatsapp||!/^\d{8,15}$/.test(whatsapp))throw new DomainError("Portail d’inscription indisponible.");
  portalKey();
  return {clinic,origin,whatsapp};
}
function portalKey(){
  const raw=process.env.CLIVA_INTAKE_KEY||"";
  if(!/^[a-f0-9]{64}$/i.test(raw))throw new DomainError("Clé du portail indisponible.");
  return Buffer.from(raw,"hex");
}
function sealIntake(clinic:string,text:string){
  const iv=randomBytes(12),cipher=createCipheriv("aes-256-gcm",portalKey(),iv);
  cipher.setAAD(Buffer.from("intake:"+clinic));
  const data=Buffer.concat([cipher.update(text,"utf8"),cipher.final()]);
  return JSON.stringify({sealed:1,iv:iv.toString("base64"),tag:cipher.getAuthTag().toString("base64"),data:data.toString("base64")});
}
function readIntake(clinic:string,value:unknown){
  if(Array.isArray(value))return value;
  const box=value as {iv:string;data:string;tag:string;sealed:number};
  if(box?.sealed!==1)throw new DomainError("Données d’inscription invalides.");
  const decipher=createDecipheriv("aes-256-gcm",portalKey(),Buffer.from(box.iv,"base64"));
  decipher.setAAD(Buffer.from("intake:"+clinic));
  decipher.setAuthTag(Buffer.from(box.tag,"base64"));
  return JSON.parse(Buffer.concat([decipher.update(Buffer.from(box.data,"base64")),decipher.final()]).toString("utf8"));
}
function intakeAllowed(role:string){return ["dg","vet","assistant","accueil","vet_consultant"].includes(role)}
async function checkStaff(sql:Sql,clinic:string,user:string,role:string){
  const staff=(await sql.query<{value:User[]}>("SELECT value FROM clinic_data WHERE clinic_id=$1 AND key='users'",[clinic]))[0]?.value;
  if(!staff?.some(x=>x.id===user&&x.active&&x.roleId===role))throw new UnauthorizedError("Reconnectez-vous.");
}
export async function deliverStaffReports(sql:Sql,clinic:string,now:string,hour=20){
  const h=await head(sql,clinic,true);
  if(!h)return false;
  const cur=await loadAll(sql,clinic,h);
  const next={...cur.db,notifications:[...cur.db.notifications]};
  if(!app.clCloseDay(next,now,hour))return false;
  await saveChanged(sql,clinic,cur,next,h.rev+1);
  return true;
}

export async function pruneIntake(sql:Sql){
  const {clinic}=portalConfig();
  await sql.query("DELETE FROM clinic_invites WHERE clinic_id=$1 AND expires_at<=now()",[clinic]);
  const h=await head(sql,clinic,true);
  if(!h)return;
  const cur=await loadAll(sql,clinic,h);
  const days=Number(process.env.CLIVA_INTAKE_DAYS||30);
  if(!Number.isSafeInteger(days)||days<1)throw new DomainError("Durée invalide.");
  const expired=new Set(cur.db.preRegistrations?.filter(x=>x.id.startsWith("PRE-")&&Date.parse(x.receivedAt)<Date.now()-days*86400000).map(x=>x.id));
  if(!expired.size)return;
  const next=structuredClone(cur.db);
  next.preRegistrations=next.preRegistrations?.filter(x=>!expired.has(x.id));
  next.notifications=next.notifications.filter(n=>!expired.has(n.id.slice(7))||!n.id.startsWith("intake:"));
  await saveChanged(sql,clinic,cur,next,h.rev+1);
}

export const synchroModule: ModuleDef = {
  id: "synchro",
  label: "Synchronisation des postes",
  critical: false,
  migrations: [
    {
      name: "001_tables",
      sql: `
CREATE TABLE clinic_head (
  clinic_id text PRIMARY KEY, name text NOT NULL, rev bigint NOT NULL, schema_version int NOT NULL, stamp text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE clinic_data (
  clinic_id text NOT NULL, key text NOT NULL, rev bigint NOT NULL, value jsonb, PRIMARY KEY (clinic_id, key)
);
CREATE INDEX clinic_data_rev ON clinic_data (clinic_id, rev);
CREATE TABLE clinic_ops (
  clinic_id text NOT NULL, op_key text NOT NULL, rev bigint NOT NULL, service text NOT NULL, user_id text NOT NULL,
  client_at text NOT NULL, received_at timestamptz NOT NULL DEFAULT now(), ok boolean NOT NULL, error text,
  message text, data jsonb, PRIMARY KEY (clinic_id, op_key)
);
CREATE INDEX clinic_ops_recent ON clinic_ops (clinic_id, received_at DESC);
CREATE TABLE clinic_accounts (
  clinic_id text NOT NULL, user_id text NOT NULL, email text NOT NULL, password_hash text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (clinic_id, user_id)
);
CREATE UNIQUE INDEX clinic_accounts_email ON clinic_accounts (lower(email));
${rls("clinic_head")}${rls("clinic_data")}${rls("clinic_ops")}${rls("clinic_accounts")}`,
    },
    {
      // Mot de passe oublié : codes à usage unique (donnés par le DG, ou codes de secours) et demandes en attente.
      name: "002_reinitialisation",
      sql: `
CREATE TABLE clinic_reset_codes (
  id text PRIMARY KEY, clinic_id text NOT NULL, user_id text NOT NULL, kind text NOT NULL, code_hash text NOT NULL,
  created_by text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz, used_at timestamptz
);
CREATE INDEX clinic_reset_codes_user ON clinic_reset_codes (clinic_id, user_id) WHERE used_at IS NULL;
CREATE TABLE clinic_reset_requests (
  id text PRIMARY KEY, clinic_id text NOT NULL, user_id text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), handled_at timestamptz
);
${rls("clinic_reset_codes")}${rls("clinic_reset_requests")}`,
    },
    {name:"003_intake",sql:`CREATE TABLE clinic_invites(clinic_id text NOT NULL,digest text NOT NULL,expires_at timestamptz NOT NULL,tries int NOT NULL DEFAULT 0,PRIMARY KEY(clinic_id,digest)); ${rls("clinic_invites")}`},
  ],
  routes(r) {
    // Envoi uniquement sur décision d’un membre de l’accueil connecté.
    r.post("/verification",async ({body},t)=>{
      const {clinic}=portalConfig();
      if(clinic!==t.ctx.clinicId||!intakeAllowed(t.ctx.role))throw new ForbiddenError("Accès refusé.");
      await checkStaff(t.sql,clinic,t.ctx.userId,t.ctx.role);
      const sid=process.env.TWILIO_ACCOUNT_SID,service=process.env.TWILIO_VERIFY_SID,secret=process.env.TWILIO_AUTH_TOKEN;
      if(!sid||!service||!secret||!/^VA[a-f0-9]{32}$/i.test(service))throw new DomainError("Vérification non configurée.");
      const {id,code,action}=body as {id:string;code?:string;action:string};
      if(!/^PRE-[a-f0-9]{24}$/.test(id)||!["send","check"].includes(action))throw new DomainError("Demande invalide.");
      const h=await head(t.sql,clinic);
      if(!h)throw new ForbiddenError("Accès refusé.");
      const current=await loadAll(t.sql,clinic,h);
      const item=current.db.preRegistrations?.find(x=>x.id===id&&x.status==="a_traiter");
      if(!item)throw new DomainError("Demande absente ou déjà traitée.");
      const raw=item.request.owner.phone, digits=raw.replace(/\D/g,"");
      const to="+"+(digits.length===10&&!raw.startsWith("+")?"225":"")+digits;
      if(!/^\+[1-9]\d{7,14}$/.test(to))throw new DomainError("Numéro international requis.");
      const send=action==="send";
      if(!send&&(!code||!/^\d{4,10}$/.test(code)))throw new DomainError("Code invalide.");
      const bucket="sms:"+createHmac("sha256",portalKey()).update(to+"|"+action+"|"+Math.floor(Date.now()/600000)).digest("hex");
      const rate=await t.sql.query<{tries:number}>("INSERT INTO clinic_invites(clinic_id,digest,expires_at,tries) VALUES($1,$2,now()+interval '20 minutes',1) ON CONFLICT(clinic_id,digest) DO UPDATE SET tries=clinic_invites.tries+1 RETURNING tries",[clinic,bucket]);
      if(rate[0].tries>(send?2:5))return respond(429,{error:"Trop de tentatives."});
      const url="https://verify.twilio.com/v2/Services/"+service+(send?"/Verifications":"/VerificationCheck");
      try{
        const params=new URLSearchParams({To:to});
        params.set(send?"Channel":"Code",send?"sms":code!);
        const result=await fetch(url,{method:"POST",headers:{Authorization:"Basic "+Buffer.from(sid+":"+secret).toString("base64")},body:params,signal:AbortSignal.timeout(8000),redirect:"error"});
        const status=(await result.json() as {status?:string}).status;
        if(!result.ok||status!==(send?"pending":"approved"))return respond(400,{error:"Vérification non confirmée."});
      }catch{return respond(502,{error:"Service de vérification indisponible."})}
      if(!send){
        const locked=(await head(t.sql,clinic,true))!;
        const cur=await loadAll(t.sql,clinic,locked),next=structuredClone(cur.db);
        const row=next.preRegistrations?.find(x=>x.id===id&&x.status==="a_traiter"&&x.request.owner.phone===raw);
        if(!row)throw new DomainError("Actualisez les demandes.");
        row.verifiedAt=t.ctx.now.toISOString();
        await saveChanged(t.sql,clinic,cur,next,locked.rev+1);
      }
      await t.audit(send?"Code SMS demandé":"Numéro confirmé",id);
      return {verified:!send};
    });
    r.get("/portail-config",async (_i,t)=>{
      const {clinic,origin,whatsapp}=portalConfig();
      if(clinic!==t.ctx.clinicId||!intakeAllowed(t.ctx.role))throw new ForbiddenError("Accès refusé.");
      await checkStaff(t.sql,clinic,t.ctx.userId,t.ctx.role);
      await t.audit("Accès au portail des pré-inscriptions","Accueil");
      return {link:origin+"/inscription",whatsapp,sms:!!(process.env.TWILIO_VERIFY_SID&&process.env.TWILIO_AUTH_TOKEN&&process.env.TWILIO_ACCOUNT_SID)};
    });
    r.post("/invitation",async (_i,t)=>{
      const {clinic,origin}=portalConfig();
      if(clinic!==t.ctx.clinicId||!intakeAllowed(t.ctx.role))throw new ForbiddenError("Accès refusé.");
      await checkStaff(t.sql,clinic,t.ctx.userId,t.ctx.role);
      const token=randomBytes(32).toString("hex");
      await t.sql.query("INSERT INTO clinic_invites(clinic_id,digest,expires_at) VALUES($1,$2,now()+interval '24 hours')",[clinic,createHash("sha256").update(token).digest("hex")]);
      await t.audit("Invitation individuelle","Pré-inscriptions");
      return {link:origin+"/inscription#inv="+token};
    });
    r.post("/portail",async ({body,headers},t)=>{
      const {clinic,origin,whatsapp}=portalConfig();
      if(headers.origin!==origin||!String(headers["content-type"]).startsWith("application/json"))throw new ForbiddenError("Origine refusée.");
      const data=body as {action?:string;inv?:string;nonce?:string;request?:Parameters<typeof app.cleanPreReg>[0];website?:string};
      if(data.action==="info"){
        const info=(await t.sql.query<{name:string}>("SELECT name FROM clinic_head WHERE clinic_id=$1",[clinic]))[0];
        if(!info)throw new DomainError("Clinique indisponible.");
        return {clinic:info.name,whatsapp,origin};
      }
      if(data.action!=="submit"||data.website||!data.request||data.request.consent!==true||!Array.isArray(data.request.animals)||data.request.animals.length>10||!data.request.animals.every(a=>a&&typeof a.species==="string")||typeof data.nonce!=="string"||!/^[a-f0-9-]{36}$/.test(data.nonce))throw new DomainError("Demande invalide.");
      const now=t.ctx.now.toISOString();
      const request=app.cleanPreReg({...data.request,id:"",createdAt:now},now);
      if(typeof request==="string")throw new DomainError(request);
      const phone=app.phoneKey(request.owner.phone);
      if(!/^\d{8,15}$/.test(phone))throw new DomainError("Téléphone invalide.");
      const locked=await head(t.sql,clinic,true);
      if(!locked)throw new DomainError("Clinique indisponible.");
      const cur=await loadAll(t.sql,clinic,locked);
      const id="PRE-"+createHmac("sha256",portalKey()).update(JSON.stringify([clinic,data.nonce,request.owner,request.animals,request.reason,request.urgent,request.atHome,request.preferredDate,data.inv||""])).digest("hex").slice(0,24);
      const receipt={id,origin,whatsapp};
      if(cur.db.preRegistrations?.some(x=>x.id===id))return receipt;
      const recent=(cur.db.preRegistrations||[]).filter(x=>Date.parse(x.receivedAt)>Date.now()-3600000);
      if(recent.length>=250||recent.filter(x=>app.phoneKey(x.request.owner.phone)===phone).length>=6)return respond(429,{error:"Réessayez plus tard ou appelez la clinique."});
      if(data.inv){
        if(typeof data.inv!=="string"||!/^[a-f0-9]{64}$/.test(data.inv))throw new DomainError("Invitation invalide.");
        const used=await t.sql.query("DELETE FROM clinic_invites WHERE clinic_id=$1 AND digest=$2 AND expires_at>now() RETURNING digest",[clinic,createHash("sha256").update(data.inv).digest("hex")]);
        if(!used.length)throw new DomainError("Invitation expirée ou déjà utilisée.");
      }
      request.id=id;
      const next=structuredClone(cur.db);
      const matches=next.clients.filter(c=>!c.isWalkIn&&c.status==="actif"&&app.phoneKey(c.phone)===phone);
      (next.preRegistrations??=[]).unshift({id,request,receivedAt:now,status:"a_traiter",knownClientId:matches.length===1?matches[0].id:undefined});
      next.notifications.unshift({id:"intake:"+id,date:now,title:request.urgent?"Urgence déclarée à vérifier":"Nouvelle pré-inscription",body:"Demande reçue · "+id,link:"/clients/inscriptions?ref="+id,level:request.urgent?"alerte":"info",read:false,push:true,toRoles:["dg","accueil","vet","assistant"]});
      await saveChanged(t.sql,clinic,cur,next,locked.rev+1);
      await t.sql.query("INSERT INTO audit_log(clinic_id,user_id,module,action,target) VALUES ($1,'public','synchro','Pré-inscription reçue',$2)",[clinic,id]);
      return receipt;
    },{public:true});

    /**
     * Installation : le DG envoie les données de sa clinique (celles de son navigateur) et choisit son mot de passe.
     * Protégé par la clé d'installation du serveur ; une clinique déjà installée ne peut pas être écrasée.
     */
    r.post(
      "/installer",
      async ({ body }, t) => {
        const b = (body ?? {}) as { setupKey?: string; clinicId?: string; clinicName?: string; db?: unknown; userId?: string; password?: string };
        const key = Buffer.from(String(b.setupKey ?? ""));
        const want = Buffer.from(conf.setupKey);
        if (!conf.setupKey || key.length !== want.length || !timingSafeEqual(key, want)) throw new ForbiddenError("Clé d'installation incorrecte.");
        const clinicId = asString(b.clinicId, "Identifiant de la clinique", 60).toLowerCase();
        if (!/^[a-z0-9][a-z0-9-]{1,59}$/.test(clinicId) || clinicId === "editeur") throw new DomainError("Identifiant de clinique : lettres minuscules, chiffres et tirets.");
        if (!isValidDb(b.db)) throw new DomainError("Les données envoyées ne sont pas des données Cliva reconnues.");
        const db = upgrade(structuredClone(b.db));
        const dg = db.users.find((u) => u.id === b.userId && u.active);
        if (!dg || dg.roleId !== "dg") throw new DomainError("Seul le DG peut installer la clinique sur le serveur.");
        const password = checkStrength(b.password);
        if (await head(t.sql, clinicId)) throw new DomainError("Cette clinique est déjà installée sur le serveur. Connectez-vous plutôt.", "DEJA_INSTALLEE");
        const taken = await t.sql.query("SELECT 1 FROM clinic_accounts WHERE lower(email) = lower($1)", [dg.email]);
        if (taken[0]) throw new DomainError("Cette adresse e-mail a déjà un compte sur ce serveur.");
        await t.sql.query("INSERT INTO clinic_head (clinic_id, name, rev, schema_version) VALUES ($1,$2,0,$3)", [clinicId, asString(b.clinicName ?? clinicId, "Nom"), db.schemaVersion]);
        await saveChanged(t.sql, clinicId, undefined, db, 1);
        await t.sql.query("INSERT INTO clinic_accounts (clinic_id, user_id, email, password_hash) VALUES ($1,$2,$3,$4)", [clinicId, dg.id, dg.email, await hashPassword(password)]);
        return { ok: true, clinicId, rev: 1, token: tokenFor(clinicId, dg), user: { id: dg.id, name: dg.name, roleId: dg.roleId } };
      },
      { public: true },
    );

    r.post(
      "/connexion",
      async ({ body }, t) => {
        const b = (body ?? {}) as { email?: string; password?: string };
        const email = asString(b.email, "Adresse e-mail").toLowerCase();
        throttle(email);
        const acc = (await t.sql.query<{ clinic_id: string; user_id: string; password_hash: string }>("SELECT clinic_id, user_id, password_hash FROM clinic_accounts WHERE lower(email) = $1", [email]))[0];
        const ok = acc ? await checkPassword(String(b.password ?? ""), acc.password_hash) : false;
        if (!acc || !ok) {
          noteFailure(email);
          return respond(401, { error: "Adresse e-mail ou mot de passe incorrect.", code: "NON_CONNECTE" });
        }
        failures.delete(email);
        const users = (await t.sql.query<{ value: User[] }>("SELECT value FROM clinic_data WHERE clinic_id = $1 AND key = 'users'", [acc.clinic_id]))[0]?.value ?? [];
        const u = users.find((x) => x.id === acc.user_id);
        if (!u || !u.active) return respond(401, { error: "Ce compte est désactivé.", code: "NON_CONNECTE" });
        return { ok: true, clinicId: acc.clinic_id, token: tokenFor(acc.clinic_id, u), user: { id: u.id, name: u.name, roleId: u.roleId, establishmentId: u.establishmentId } };
      },
      { public: true },
    );

    /** Données de la clinique : tout (depuis=0) ou seulement ce qui a changé depuis la version du poste. */
    r.get("/etat", async ({ query }, t) => {
      const h = await ensureCurrent(t.sql, t.ctx.clinicId);
      const since = Math.max(0, Number(query.depuis ?? 0) || 0);
      const users = (await t.sql.query<{ value: User[] }>("SELECT value FROM clinic_data WHERE clinic_id = $1 AND key = 'users'", [t.ctx.clinicId]))[0]?.value ?? [];
      if (!users.some((u) => u.id === t.ctx.userId && u.active && u.roleId===t.ctx.role)) throw new UnauthorizedError("Reconnectez-vous.");
      // Version du poste plus récente que le serveur (base remise à zéro) : on renvoie tout.
      const from = since > h.rev ? 0 : since;
      return { rev: h.rev, schemaVersion: h.schema_version, full: from === 0, data: from === h.rev ? {} : await changesSince(t.sql, t.ctx.clinicId, from, t.ctx.role) };
    });

    /**
     * Une opération : le serveur rejoue le service sur sa copie, avec les mêmes identifiants que le poste.
     * La même clé d'opération renvoyée deux fois (réseau coupé) ne s'exécute qu'une fois.
     */
    r.post("/operation", async ({ body }, t) => {
      const b = (body ?? {}) as { service?: string; input?: unknown; opKey?: string; at?: string; establishmentId?: string; ids?: unknown; depuis?: number };
      const opKey = asString(b.opKey, "Clé d'opération", 120);
      const name = asString(b.service, "Opération", 120);
      const since = Math.max(0, Number(b.depuis ?? 0) || 0);
      await ensureCurrent(t.sql, t.ctx.clinicId);
      const locked = (await head(t.sql, t.ctx.clinicId, true))!;
      await checkStaff(t.sql,t.ctx.clinicId,t.ctx.userId,t.ctx.role);
      if(name.startsWith("preRegistrationService.")&&!intakeAllowed(t.ctx.role))throw new ForbiddenError("Accès aux demandes refusé.");
      const prev = (await t.sql.query<{ ok: boolean; error: string | null; message: string | null; data: unknown; rev: number }>("SELECT ok, error, message, data, rev::int AS rev FROM clinic_ops WHERE clinic_id = $1 AND op_key = $2", [t.ctx.clinicId, opKey]))[0];
      const reply = async (x: { ok: boolean; error?: string | null; message?: string | null; data?: unknown }, rev: number, replay = false) => ({
        ok: x.ok,
        error: x.error ?? undefined,
        message: x.message ?? undefined,
        data: x.data ?? undefined,
        replay,
        rev,
        changes: await changesSince(t.sql, t.ctx.clinicId, since > rev ? 0 : since, t.ctx.role),
      });
      if (prev) return reply(prev, locked.rev, true);

      const svc = serviceByName(name);
      if (!svc) throw new DomainError(`Opération inconnue du serveur (« ${name} ») : mettez le serveur à jour.`, "OPERATION_INCONNUE");
      const cur = await loadAll(t.sql, t.ctx.clinicId, locked);
      const user = cur.db.users.find((u) => u.id === t.ctx.userId && u.active);
      if (!user) throw new UnauthorizedError("Ce compte est désactivé.");
      const establishmentId = cur.db.establishments.some((e) => e.id === b.establishmentId) ? b.establishmentId! : user.establishmentId;
      const at = typeof b.at === "string" && AT.test(b.at) ? b.at : localNow();
      const ctx: ActionCtx = { user, establishmentId, offline: false, now: at };
      const ids = Array.isArray(b.ids) ? b.ids.filter((x): x is string => typeof x === "string").slice(0, 5000) : [];

      let result: { ok: boolean; error?: string; message?: string; data?: unknown; db?: DemoDB };
      // Droits du compte connecté, avec les réglages de droits choisis par le DG de cette clinique.
      applyRoleSettings(cur.db.settings?.permissions, cur.db.settings?.roleLabels, cur.db.settings?.subRoles);
      const refusal = guardOperation(user.roleId, name, cur.db, user.id) ?? maintenanceRefusal(cur.db.settings, user.roleId, name);
      if (refusal) result = { ok: false, error: refusal };
      else {
        try {
          result = withIdTape("replay", ids, () => svc(cur.db, ctx, b.input)).out;
        } catch (e) {
          // Bug dans une règle : rien n'est écrit, l'opération est notée en échec avec la référence de la requête.
          console.error(`[synchro] ${name}`, e);
          result = { ok: false, error: `Erreur inattendue dans l'opération ; rien n'a été enregistré. Réf. ${t.ctx.requestId.slice(0, 8)}.` };
        }
      }
      let rev = locked.rev;
      if (result.ok && result.db) {
        let next = result.db;
        try {
          next = refreshDerived(next, at.slice(0, 10));
        } catch (e) {
          console.error("[synchro] recalculs", e);
        }
        const changed = await saveChanged(t.sql, t.ctx.clinicId, cur, next, locked.rev + 1);
        if (changed.length) rev = locked.rev + 1;
      }
      const data = result.data === undefined ? null : JSON.stringify(result.data);
      await t.sql.query("INSERT INTO clinic_ops (clinic_id, op_key, rev, service, user_id, client_at, ok, error, message, data) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)", [
        t.ctx.clinicId, opKey, rev, name, user.id, at, result.ok, result.ok ? null : (result.error ?? "Refusé."), result.message ?? null, data,
      ]);
      return reply({ ok: result.ok, error: result.ok ? null : result.error, message: result.message, data: result.data }, rev);
    });

    /** Comptes de connexion de l'équipe (DG) : qui a un mot de passe, depuis quand. */
    r.get("/comptes", async (_i, t) => {
      t.requireRole("dg");
      const rows = await t.sql.query<{ user_id: string; email: string; updated_at: string }>("SELECT user_id, email, updated_at FROM clinic_accounts WHERE clinic_id = $1", [t.ctx.clinicId]);
      return { comptes: rows.map((x) => ({ userId: x.user_id, email: x.email, depuis: x.updated_at })) };
    });

    /** Le DG donne (ou remplace) le mot de passe d'un membre de l'équipe ; l'adresse e-mail est celle de sa fiche. */
    r.post("/comptes", async ({ body }, t) => {
      t.requireRole("dg");
      const b = (body ?? {}) as { userId?: string; password?: string };
      const password = checkStrength(b.password);
      const h = await ensureCurrent(t.sql, t.ctx.clinicId);
      const cur = await loadAll(t.sql, t.ctx.clinicId, h);
      const u = cur.db.users.find((x) => x.id === b.userId);
      if (!u) throw new DomainError("Membre de l'équipe introuvable.");
      if (!u.email.includes("@")) throw new DomainError("Ajoutez d'abord une adresse e-mail à sa fiche.");
      const other = (await t.sql.query<{ user_id: string }>("SELECT user_id FROM clinic_accounts WHERE lower(email) = lower($1)", [u.email]))[0];
      if (other && other.user_id !== u.id) throw new DomainError("Cette adresse e-mail est déjà utilisée par un autre compte.");
      await t.sql.query(
        "INSERT INTO clinic_accounts (clinic_id, user_id, email, password_hash) VALUES ($1,$2,$3,$4) ON CONFLICT (clinic_id, user_id) DO UPDATE SET email = EXCLUDED.email, password_hash = EXCLUDED.password_hash, updated_at = now()",
        [t.ctx.clinicId, u.id, u.email, await hashPassword(password)],
      );
      await t.audit("mot_de_passe_defini", u.id);
      return { ok: true };
    });

    /** Chacun change son propre mot de passe. */
    r.post("/mot-de-passe", async ({ body }, t) => {
      const b = (body ?? {}) as { ancien?: string; nouveau?: string };
      const acc = (await t.sql.query<{ password_hash: string }>("SELECT password_hash FROM clinic_accounts WHERE clinic_id = $1 AND user_id = $2", [t.ctx.clinicId, t.ctx.userId]))[0];
      if (!acc || !(await checkPassword(String(b.ancien ?? ""), acc.password_hash))) throw new DomainError("Mot de passe actuel incorrect.");
      await t.sql.query("UPDATE clinic_accounts SET password_hash = $3, updated_at = now() WHERE clinic_id = $1 AND user_id = $2", [t.ctx.clinicId, t.ctx.userId, await hashPassword(checkStrength(b.nouveau))]);
      return { ok: true };
    });

    /**
     * Mot de passe oublié (public) : la demande arrive chez le DG. Même réponse que le compte existe ou non,
     * pour ne rien révéler des adresses inscrites.
     */
    r.post(
      "/mot-de-passe-oublie",
      async ({ body }, t) => {
        const email = asString((body as { email?: string } | null)?.email, "Adresse e-mail").toLowerCase();
        throttle(`oubli:${email}`);
        noteFailure(`oubli:${email}`); // au plus 5 demandes par quart d'heure et par adresse
        const acc = (await t.sql.query<{ clinic_id: string; user_id: string }>("SELECT clinic_id, user_id FROM clinic_accounts WHERE lower(email) = $1", [email]))[0];
        if (acc) {
          const recent = await t.sql.query("SELECT 1 FROM clinic_reset_requests WHERE clinic_id = $1 AND user_id = $2 AND handled_at IS NULL AND created_at > now() - interval '1 hour'", [acc.clinic_id, acc.user_id]);
          if (!recent[0]) await t.sql.query("INSERT INTO clinic_reset_requests (id, clinic_id, user_id) VALUES ($1,$2,$3)", [codeId(), acc.clinic_id, acc.user_id]);
        }
        return { ok: true, message: "Demande transmise. Le DG de votre clinique vous donnera un code de réinitialisation (valable 30 minutes). Si vous êtes le DG, utilisez un de vos codes de secours." };
      },
      { public: true },
    );

    /** Nouveau mot de passe avec un code (public) : code donné par le DG ou code de secours. */
    r.post(
      "/reinitialiser",
      async ({ body }, t) => {
        const b = (body ?? {}) as { email?: string; code?: string; nouveau?: string };
        const email = asString(b.email, "Adresse e-mail").toLowerCase();
        throttle(email);
        const password = checkStrength(b.nouveau);
        const code = normCode(b.code);
        const acc = (await t.sql.query<{ clinic_id: string; user_id: string }>("SELECT clinic_id, user_id FROM clinic_accounts WHERE lower(email) = $1", [email]))[0];
        const codes = acc && code.length === 10
          ? await t.sql.query<{ id: string; kind: string; code_hash: string }>("SELECT id, kind, code_hash FROM clinic_reset_codes WHERE clinic_id = $1 AND user_id = $2 AND used_at IS NULL AND (expires_at IS NULL OR expires_at > now())", [acc.clinic_id, acc.user_id])
          : [];
        let hit: { id: string; kind: string } | undefined;
        for (const c of codes) if (await checkPassword(code, c.code_hash)) hit = c;
        if (!acc || !hit) {
          noteFailure(email);
          throw new DomainError("Code incorrect, déjà utilisé ou expiré. Demandez un nouveau code au DG.", "CODE_INVALIDE");
        }
        failures.delete(email);
        // La requête entière tourne dans une transaction : tout est écrit, ou rien.
        await t.sql.query("UPDATE clinic_reset_codes SET used_at = now() WHERE id = $1", [hit.id]);
        await t.sql.query("UPDATE clinic_accounts SET password_hash = $3, updated_at = now() WHERE clinic_id = $1 AND user_id = $2", [acc.clinic_id, acc.user_id, await hashPassword(password)]);
        await t.sql.query("UPDATE clinic_reset_requests SET handled_at = now() WHERE clinic_id = $1 AND user_id = $2 AND handled_at IS NULL", [acc.clinic_id, acc.user_id]);
        await t.sql.query("INSERT INTO audit_log (clinic_id, user_id, module, action, target, detail) VALUES ($1,$2,'synchro','mot_de_passe_reinitialise',$2,$3)", [acc.clinic_id, acc.user_id, JSON.stringify({ par: hit.kind === "secours" ? "code de secours" : "code du DG" })]);
        const left = hit.kind === "secours" ? Number((await t.sql.query<{ n: number }>("SELECT count(*)::int AS n FROM clinic_reset_codes WHERE clinic_id = $1 AND user_id = $2 AND kind = 'secours' AND used_at IS NULL", [acc.clinic_id, acc.user_id]))[0]?.n ?? 0) : null;
        return { ok: true, message: "Mot de passe changé. Connectez-vous avec le nouveau.", codesSecoursRestants: left };
      },
      { public: true },
    );

    /** Demandes « mot de passe oublié » en attente (DG). */
    r.get("/comptes/demandes", async (_i, t) => {
      t.requireRole("dg");
      const rows = await t.sql.query<{ user_id: string; created_at: string }>("SELECT user_id, max(created_at) AS created_at FROM clinic_reset_requests WHERE clinic_id = $1 AND handled_at IS NULL GROUP BY user_id", [t.ctx.clinicId]);
      return { demandes: rows.map((x) => ({ userId: x.user_id, depuis: x.created_at })) };
    });

    /** Le DG crée un code de réinitialisation (30 minutes, une seule fois) pour un membre qui a oublié son mot de passe. */
    r.post("/comptes/code", async ({ body }, t) => {
      t.requireRole("dg");
      const userId = asString((body as { userId?: string } | null)?.userId, "Membre");
      const acc = (await t.sql.query("SELECT 1 FROM clinic_accounts WHERE clinic_id = $1 AND user_id = $2", [t.ctx.clinicId, userId]))[0];
      if (!acc) throw new DomainError("Ce membre n'a pas encore de mot de passe : donnez-lui-en un directement.");
      const r1 = await issueResetCode(t.sql, t.ctx.clinicId, userId, t.ctx.userId);
      await t.audit("code_reinitialisation_cree", userId);
      return { ok: true, ...r1 };
    });

    /** Codes de secours : chacun peut en générer pour son propre compte (8 codes, remplacent les anciens). */
    r.get("/secours", async (_i, t) => {
      const n = (await t.sql.query<{ n: number }>("SELECT count(*)::int AS n FROM clinic_reset_codes WHERE clinic_id = $1 AND user_id = $2 AND kind = 'secours' AND used_at IS NULL", [t.ctx.clinicId, t.ctx.userId]))[0]?.n ?? 0;
      return { restants: Number(n) };
    });
    r.post("/secours", async (_i, t) => {
      await t.sql.query("UPDATE clinic_reset_codes SET used_at = now() WHERE clinic_id = $1 AND user_id = $2 AND kind = 'secours' AND used_at IS NULL", [t.ctx.clinicId, t.ctx.userId]);
      const codes: string[] = [];
      for (let i = 0; i < 8; i++) codes.push((await issueResetCode(t.sql, t.ctx.clinicId, t.ctx.userId, t.ctx.userId, "secours")).code);
      await t.audit("codes_secours_generes", t.ctx.userId);
      return { ok: true, codes };
    });

    /** Journal des opérations (DG) : qui a fait quoi, d'où, accepté ou refusé. */
    r.get("/journal", async (_i, t) => {
      t.requireRole("dg");
      const rows = await t.sql.query("SELECT op_key, rev::int AS rev, service, user_id, client_at, received_at, ok, error FROM clinic_ops WHERE clinic_id = $1 ORDER BY received_at DESC LIMIT 200", [t.ctx.clinicId]);
      return { operations: rows };
    });
  },
};
