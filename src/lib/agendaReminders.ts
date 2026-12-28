import { lastVaccines } from "./preventionStatus";
import { greetName } from "./humanText";
import { isAntiparasitic } from "./healthBook";
import { birthdayMessage, nextBirthday, ageText, birthdaySettings } from "./birthdays";
import { addDays, formatDate } from "./format";
import { clinicSignature } from "./messageSignature";
import type { DemoDB, ID } from "./types";

/**
 * Rappels affichés dans l'agenda (journée entière) : anniversaires des animaux, actions de prophylaxie
 * à faire et rappels de vaccins. Ce ne sont pas des rendez-vous : ils servent à rappeler le client.
 */

export type ReminderKind = "tache" | "troupeau" | "anniversaire" | "prophylaxie" | "vaccin";

export interface AgendaReminder {
  id: string;
  kind: ReminderKind;
  date: string;
  title: string;
  detail: string;
  clientId?: ID;
  /** Page à ouvrir (fiche, programme). */
  path: string;
  /** Message proposé au client. */
  message: string;
  late?: boolean;
  /** v125 : vaccin ou action de programme concerné, pour le noter fait ou le corriger depuis le rappel. */
  target?: { patientId?: ID; vaccinationId?: ID; planId?: ID; stepId?: ID };
}

export const REMINDER_KINDS: Record<ReminderKind, { label: string; chip: string; dot: string }> = {
  tache: { label: "Tâche", chip: "bg-warning-50 text-warning-800 dark:bg-warning-500/15 dark:text-warning-300", dot: "bg-warning-500" },
  troupeau: { label: "Suivi du troupeau", chip: "bg-success-50 text-success-700 dark:bg-success-500/10 dark:text-success-300", dot: "bg-success-500" },
  anniversaire: { label: "Anniversaire", chip: "bg-pink-50 text-pink-700 dark:bg-pink-500/10 dark:text-pink-300", dot: "bg-pink-500" },
  prophylaxie: { label: "Prophylaxie", chip: "bg-success-50 text-success-700 dark:bg-success-500/10 dark:text-success-300", dot: "bg-success-500" },
  vaccin: { label: "Rappel de vaccin", chip: "bg-blue-light-50 text-blue-light-700 dark:bg-blue-light-500/10 dark:text-blue-light-300", dot: "bg-blue-light-500" },
};

function herdReminders(db:DemoDB,from:string,to:string,today:string):AgendaReminder[] {
  const items:AgendaReminder[]=[];
  for(const c of db.careCases??[]){
    if(!c.roundId || c.status==="deces")continue;
    const farm=db.farms.find(f=>f.id===c.farmId);
    if(!farm)continue;
    const dates=new Map<string,string[]>();
    const add=(date:string,label:string)=>dates.set(date,[...(dates.get(date)??[]),label]);
    if(c.status==="en_cours" && c.nextCheck)add(c.nextCheck,"Contrôle");
    for(const p of c.deferred??[]){
      const act=p.kind==="vaccination"?"Vaccination":"Déparasitage";
      if(p.status==="plan")add(p.date,act+" programmé"+(p.kind==="vaccination"?"e":""));
      if(p.status==="review" && c.status!=="cloture")add(c.status==="gueri"?(c.closedAt?.slice(0,10)||today):c.status==="en_cours"&&c.nextCheck||p.date,(c.status==="gueri"?"Après guérison · ":"")+act+" à réévaluer");
    }
    for(const [due,labels] of dates){
      const date=due<today?today:due;
      if(date<from||date>to)continue;
      const title=farm.name+" · "+c.fieldMark+" · "+c.count+" "+c.species;
      const detail=labels.join(" · ")+" · "+due.split("-").reverse().join("/")+" · "+c.code;
      items.push({id:"herd:"+c.id+":"+due,kind:"troupeau",date,title,detail,late:due<today,clientId:farm.clientId,
        path:"/exploitations/"+farm.id+"?suivi="+encodeURIComponent(c.id),message:"Bonjour, merci de nous contacter pour le suivi de "+title+". "+detail+"."});
    }
  }
  return items;
}

const fr = (d: string) => formatDate(d);

/** Rappels compris entre deux dates (incluses). */
export function agendaReminders(db: DemoDB, from: string, to: string, today: string): AgendaReminder[] {
  const out: AgendaReminder[] = herdReminders(db,from,to,today);
  const sign = clinicSignature(db);
  const clientName = (id?: ID) => greetName(db.clients.find((c) => c.id === id));

  // Anniversaires : tous les animaux vivants dont la date de naissance est exacte.
  const until = addDays(today, birthdaySettings(db).validDays);
  for (const p of db.patients) {
    if (p.archived || p.vitalStatus !== "vivant" || !p.birthDate || (p.birthPrecision && p.birthPrecision !== "jour")) continue;
    // Anniversaire de l'année de « from » et de « to » (une période peut couvrir deux années).
    for (const ref of new Set([from.slice(0, 4), to.slice(0, 4)])) {
      const n = nextBirthday(p.birthDate, `${ref}-01-01`, 0);
      if (!n) continue;
      const date = n.year === Number(ref) ? n.date : null;
      if (!date || date < from || date > to) continue;
      const age = Number(ref) - Number(p.birthDate.slice(0, 4));
      out.push({
        id: `anniv:${p.id}:${ref}`,
        kind: "anniversaire",
        date,
        title: `${p.name} : ${ageText(age)}`,
        detail: `Anniversaire de ${p.name} (${p.species.toLowerCase()}), propriétaire ${clientName(p.ownerId)}.${p.birthdayWish ? "" : " Le propriétaire n'a pas coché l'accord pour les vœux : appelez avant d'envoyer un message."}`,
        clientId: p.ownerId,
        path: `/patients/${p.id}`,
        message: birthdayMessage(db, { patient: p, date, inDays: 0, age, year: Number(ref), done: { voeux: false, offre: false, publication: false, appel: false } }, until),
      });
    }
  }

  // Prophylaxie : actions à faire des programmes en cours.
  for (const plan of db.prophylaxisPlans ?? []) {
    if (plan.status !== "en_cours") continue;
    const farm = plan.farmId ? db.farms.find((f) => f.id === plan.farmId) : undefined;
    const pat = plan.patientId ? db.patients.find((p) => p.id === plan.patientId) : undefined;
    const clientId = farm?.clientId ?? pat?.ownerId;
    const lot = plan.lotId ? farm?.lots.find((l) => l.id === plan.lotId) : undefined;
    const target = pat ? pat.name : `${farm?.name ?? "élevage"}${lot ? `, bande ${lot.name}` : ""}`;
    for (const s of plan.steps) {
      if (s.status !== "a_faire") continue;
      const date = s.dueDate.slice(0, 10);
      const late = date < today;
      // Une action en retard reste visible aujourd'hui pour ne pas l'oublier.
      const shown = late ? today : date;
      if (shown < from || shown > to) continue;
      out.push({
        id: `prophy:${plan.id}:${s.id}`,
        kind: "prophylaxie",
        date: shown,
        late,
        title: `${s.label} · ${target}`,
        detail: `${plan.name} (${plan.code}) : ${s.label}${s.product ? `, ${s.product}` : ""}, prévu le ${fr(date)}${late ? " (en retard)" : ""}.${plan.protocol && s.note ? ` ${s.note}` : ""} Client : ${clientName(clientId)}.`,
        clientId,
        path: `/prophylaxie?programme=${plan.id}`,
        target: { planId: plan.id, stepId: s.id },
        message: `Bonjour ${clientName(clientId)}, nous vous rappelons l'étape « ${s.label} »${s.product ? ` (${s.product})` : ""} ${plan.protocol ? "du protocole" : "du programme"} ${plan.name} pour ${target}, prévue le ${fr(date)}. Appelez-nous pour convenir du passage ou du rendez-vous.\n${sign}`,
      });
    }
  }

  // Rappels de vaccins des animaux de compagnie (dernier vaccin de chaque nom).
  for (const p of db.patients) {
    if (p.archived || p.vitalStatus !== "vivant") continue;
    for (const v of lastVaccines(p)) {
      if (!v.nextDue) continue;
      const due = v.nextDue.slice(0, 10);
      const late = due < today && due >= addDays(today, -30);
      const shown = late ? today : due;
      if (shown < from || shown > to || (due < today && !late)) continue;
      out.push({
        id: `vaccin:${p.id}:${v.id}`,
        target: { patientId: p.id, vaccinationId: v.id },
        kind: "vaccin",
        date: shown,
        late,
        title: `${p.name} : ${v.name}`,
        detail: `Rappel ${v.name} de ${p.name}, prévu le ${fr(due)}${late ? " (en retard)" : ""}. Propriétaire : ${clientName(p.ownerId)}.`,
        clientId: p.ownerId,
        path: `/patients/${p.id}`,
        message: `Bonjour ${clientName(p.ownerId)}, ${v.careId || isAntiparasitic(v.name) ? "le prochain soin préventif" : "le rappel du vaccin"} ${v.name} de ${p.name} est prévu le ${fr(due)}. Répondez à ce message ou appelez-nous pour prendre rendez-vous.\n${sign}`,
      });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.kind.localeCompare(b.kind));
}

/** Rappels privés de la personne connectée, hors des exports collectifs. */
export function personalReminders(db:DemoDB,from:string,to:string,today:string,viewer:string|undefined,patients:boolean,farms:boolean){
  const out:AgendaReminder[]=(patients||farms)?agendaReminders(db,from,to,today).filter(r=>r.kind==="troupeau"?farms:r.kind==="anniversaire"?patients:true):[];
  if(!viewer)return out;
  for(const task of db.tasks??[]){
    if(!task.assignedById)continue;
    const review=task.status==="termine"&&task.review?.status==="a_verifier"&&task.assignedById===viewer;
    if(!review&&(task.assigneeId!==viewer||task.status==="termine"))continue;
    const due=task.dueDate.slice(0,10);
    const date=review||due<today?today:due;
    if(date<from||date>to)continue;
    const who=db.users.find(u=>u.id===(review?task.assigneeId:task.assignedById))?.name??"Équipe";
    const action=review?"À valider":task.review?.status==="a_reprendre"?"À reprendre":"À faire";
    out.push({id:"task:"+task.id,kind:"tache",date,late:!review&&due<today,
      title:action+" · "+task.title,detail:[(review?"Terminée par ":"Confiée par ")+who,"Échéance du "+due.split("-").reverse().join("/"),review?task.result:task.review?.note].filter(Boolean).join(" · "),
      path:"/equipe/taches?tache="+encodeURIComponent(task.id),message:""});
  }
  return out.sort((a,b)=>a.date.localeCompare(b.date));
}

export const remindersOn = (list: AgendaReminder[], day: string) => list.filter((r) => r.date === day);
