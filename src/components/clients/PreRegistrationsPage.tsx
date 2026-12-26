"use client";

import ComponentCard from "@/components/common/ComponentCard";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import {phoneKey} from "@/lib/clientActivity";
import { TextAreaField } from "@/components/form/Field";
import DocLogo from "@/components/print/DocLogo";
import { PrintFrame } from "@/components/print/PrintSheet";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useQueryParam } from "@/hooks/useQueryFlag";
import { Link } from "@/i18n/navigation";
import { clientName } from "@/lib/calc";
import { formatDate, formatDateTime } from "@/lib/format";
import { apiFetch, apiMode } from "@/lib/api";
import { HERD_LIKE,speciesLine } from "@/lib/preRegistration";
import { acceptPreRegAsClient, acceptPreRegAsProspect, importPreRegistrations, rejectPreReg } from "@/lib/services/preRegistrationService";
import type { PreRegistration } from "@/lib/types";
import { cn } from "@/utils";
import QRCode from "qrcode";
import { useEffect, useMemo, useState } from "react";

const STATUS: Record<PreRegistration["status"], { label: string; cls: string }> = {
  a_traiter: { label: "À traiter", cls: "bg-warning-50 text-warning-700 dark:bg-warning-500/10 dark:text-warning-400" },
  client: { label: "Client enregistré", cls: "bg-success-50 text-success-700 dark:bg-success-500/10 dark:text-success-400" },
  prospect: { label: "En prospect", cls: "bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300" },
  refuse: { label: "Écartée", cls: "bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-400" },
};

/** Pré-inscriptions : le lien et le QR code à donner aux propriétaires, et les demandes reçues à valider. */
export default function PreRegistrationsPage() {
  const { db, run, establishment, can } = useDemo();
  const clinic = establishment?.name ?? db.settings.clinicName;
  const [reg,configure]=useState<{whatsapp:string;link:string;sms?:boolean}>();
  const [inviteLink,inviteOnce]=useState("");
  const [notice,report]=useState("");
  /** Portail d'inscription : notre API (JWT), jamais le serveur du Docteur. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- réponses de formes différentes selon l'action
  async function portal(action:string,body?:object):Promise<any>{
    if(!apiMode)throw Error("Connexion au serveur requise.");
    try{
      if(action==="portail-config")return await apiFetch<{whatsapp:string;link:string;sms?:boolean}>("/intake/config");
      if(action==="invitation")return await apiFetch<{link:string}>("/intake/invitation",{method:"POST"});
    }catch{throw Error("Portail indisponible ou accès non autorisé.")}
    void body;
    throw Error("Action indisponible.");
  }
  useEffect(()=>{portal("portail-config").then(configure,e=>report(e.message))},[]);
  const [paste, setPaste] = useState("");
  const [filter, setFilter] = useState<"a_traiter" | "tous">("a_traiter");
  const [qr, setQr] = useState("");
  const [poster, setPoster] = useState(false);
  const ref=useQueryParam("ref");
  const canEdit = can("clients", "create") || can("clients", "update");
  const link=reg?.link||"";
  const [search,find]=useState("");
  useEffect(()=>{if(ref&&/^PRE-[a-f0-9]{24}$/.test(ref)){sessionStorage.removeItem("cliva.intake.return");find(ref);setFilter("tous")}},[ref]);
  useEffect(() => {
    if (!link) return setQr("");
    let live = true;
    void QRCode.toDataURL(link, { margin: 1, width: 600, errorCorrectionLevel: "M", color: { dark: "#0E1822", light: "#FFFFFF" } }).then((u:string) => live && setQr(u), () => live && setQr(""));
    return () => {
      live = false;
    };
  }, [link]);
  const list = useMemo(() => (db.preRegistrations ?? []).filter(x=>(filter==="tous"||x.status==="a_traiter")&&x.id.toLowerCase().includes(search.trim().toLowerCase())), [db.preRegistrations,filter,search]);
  const todo = (db.preRegistrations ?? []).filter((x) => x.status === "a_traiter").length;
  const invite = `Bonjour, pour gagner du temps à votre arrivée chez ${clinic}, enregistrez-vous (vos coordonnées, votre animal et le motif) ici : ${link}`;

  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb pageTitle="Pré-inscriptions" subtitle="Le propriétaire s'enregistre lui-même par un lien ou un QR code ; vous validez en client ou en prospect" />
      <div className="grid gap-4 xl:grid-cols-5 xl:gap-6">
        <ComponentCard title="Lien et QR code d'inscription" desc="À envoyer par WhatsApp, ou à afficher à l'accueil et sur les véhicules : le propriétaire scanne et remplit le formulaire." className="xl:col-span-3">
          {notice&&<p role="status">{notice}</p>}
          {link&&canEdit&&<div className="cr-form"><p>WhatsApp de la clinique · +{reg?.whatsapp}</p>
            <Button size="sm" variant="outline" onClick={()=>portal("invitation").then(r=>inviteOnce(r.link),e=>report(e.message))}>Créer un lien individuel de 24 h</Button>
            {inviteLink&&<><input aria-label="Lien individuel" readOnly value={inviteLink} onFocus={e=>e.target.select()}/><a target="_blank" rel="noreferrer" href={"https://wa.me/?text="+encodeURIComponent("Votre lien personnel, valable une fois pendant 24 h · "+inviteLink)}>Partager sur WhatsApp</a></>}
          </div>}
          {link ? (
            <div className="mt-4 grid gap-4 sm:grid-cols-[11rem_1fr]" data-testid="prereg-link">
              {/* eslint-disable-next-line @next/next/no-img-element -- QR code généré dans le navigateur */}
              {qr ? <img src={qr} alt="QR code d'inscription" className="size-44 rounded-xl border border-gray-200 bg-white p-1" data-testid="prereg-qr" /> : <div className="size-44 rounded-xl bg-gray-100" />}
              <div className="min-w-0 space-y-2 text-sm">
                <p className="break-all rounded-lg bg-gray-50 px-3 py-2 font-mono text-theme-xs text-gray-700 dark:bg-white/5 dark:text-gray-300">{link}</p>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => void navigator.clipboard?.writeText(link)}>Copier le lien</Button>
                  <a href={`https://wa.me/?text=${encodeURIComponent(invite)}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center rounded-lg bg-[#25D366] px-3 text-sm font-medium text-white">Envoyer à un client (WhatsApp)</a>
                  <Button size="sm" variant="outline" onClick={() => setPoster(true)} disabled={!qr}>Imprimer l&apos;affiche</Button>
                  {qr && <a href={qr} download="cliva-qr-inscription.png" className="inline-flex h-9 items-center rounded-lg border border-gray-300 px-3 text-sm font-medium dark:border-gray-700">Télécharger le QR code</a>}
                  <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center px-1 text-sm text-brand-600 hover:underline">Voir le formulaire</a>
                </div>
                <p className="text-theme-xs text-gray-500">Lien permanent. Seule la référence revient par WhatsApp. Le dossier est transmis au serveur.</p>
              </div>
            </div>
          ) : (
            <p className="mt-3 text-sm text-gray-500">Le QR code sera disponible après configuration du portail sur le serveur de la clinique.</p>
          )}
        </ComponentCard>
        <ComponentCard title="Retrouver une demande" className="xl:col-span-2">
          <input className="cr-panel w-full" placeholder="Référence PRE-…" value={search} onChange={e=>{find(e.target.value);setFilter("tous")}}/>
          <button className="cr-chip" onClick={()=>find("")}>Toutes les références</button>
          <p>Vérifiez l’identité et le numéro avant validation. Le propriétaire peut présenter sa référence ou être rappelé.</p>
          <details><summary>Ancien format · reprise manuelle</summary>
          <TextAreaField label="Message reçu" value={paste} onChange={setPaste} rows={5} />
          <div className="mt-2 flex justify-end">
            <Button size="sm" disabled={!paste.trim() || !canEdit} onClick={() => run(importPreRegistrations, { text: paste }).ok && setPaste("")}>Ajouter</Button>
          </div>
          </details>
        </ComponentCard>
      </div>

      <ComponentCard
        title={`Demandes reçues${todo ? ` — ${todo} à traiter` : ""}`}
        actions={
          <div className="flex gap-1 rounded-full bg-gray-100 p-1 text-theme-xs dark:bg-white/5">
            {(["a_traiter", "tous"] as const).map((f) => (
              <button key={f} type="button" onClick={() => setFilter(f)} className={cn("rounded-full px-3 py-1", filter === f ? "bg-white font-medium shadow-sm dark:bg-gray-800" : "text-gray-600")}>{f === "a_traiter" ? "À traiter" : "Toutes"}</button>
            ))}
          </div>
        }
      >
        {!list.length ? (
          <p className="py-6 text-center text-sm text-gray-500">{filter === "a_traiter" ? "Aucune demande à traiter." : "Aucune demande reçue pour l'instant."}</p>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-800" data-testid="prereg-list">
            {list.map((x) => (
              <PreRegItem key={x.id} x={x} canEdit={canEdit} verify={reg?.sms?body=>portal("verification",body):undefined} />
            ))}
          </ul>
        )}
      </ComponentCard>

      <PrintFrame open={poster} onClose={() => setPoster(false)} title="Affiche d'inscription">
        <div className="flex min-h-[240mm] flex-col items-center justify-center text-center">
          <DocLogo className="mb-4 h-24 w-auto max-w-[80mm] object-contain" />
          <p className="text-[28px] font-bold text-[#0E1822]">{clinic}</p>
          <p className="mt-2 text-[20px] text-gray-700">Gagnez du temps : inscrivez-vous avant votre passage</p>
          {/* eslint-disable-next-line @next/next/no-img-element -- QR code généré dans le navigateur */}
          {qr && <img src={qr} alt="QR code d'inscription" className="mt-8 h-[110mm] w-[110mm]" />}
          <p className="mt-8 text-[16px] text-gray-700">1. Scannez avec l&apos;appareil photo du téléphone · 2. Remplissez · 3. Transmettez votre demande</p>
          <p className="mt-2 text-[14px] text-gray-500">Animaux de compagnie et élevages · {reg?.whatsapp}</p>
        </div>
      </PrintFrame>
    </div>
  );
}

function PreRegItem({ x, canEdit,verify }: { x: PreRegistration; canEdit: boolean;verify?:(data:object)=>Promise<{verified:boolean}> }) {
  const [message,status]=useState(""),[sms,pin]=useState(""),[busy,wait]=useState(false);
  async function check(action:string){
    if(!verify||busy)return;
    if(action==="send"&&!window.confirm("Envoyer un code par SMS au numéro déclaré avec l’accord du propriétaire ?"))return;
    wait(true);
    try{
      const result=await verify({action,id:x.id,code:action==="check"?sms:undefined});
      status(result.verified?"Numéro confirmé":"SMS demandé. Saisir le code présenté à l’accueil.");
    }catch{status("Vérification non confirmée. Vérifiez le code ou réessayez plus tard.")}
    finally{pin("");wait(false)}
  }
  const { db, run } = useDemo();
  const r = x.request;
  const [matches,match]=useState<Record<string,string>>({});
  const pets=r.animals.filter(a=>!HERD_LIKE.has(a.species));
  const [choice,choose]=useState(""),[farmChoice,farmPick]=useState("");
  const options=db.clients.filter(c=>!c.isWalkIn&&c.status==="actif"&&phoneKey(c.phone)===phoneKey(r.owner.phone));
  const known=options.find(c=>c.id===(choice||x.knownClientId))||(options.length===1?options[0]:undefined);
  const farms=db.farms.filter(f=>f.clientId===known?.id);
  const herd=r.animals.some(a=>HERD_LIKE.has(a.species));
  return (
    <li className="py-3" data-testid="prereg-item">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-gray-800 dark:text-white/90">
            {r.owner.name} · {x.id}
            <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", STATUS[x.status].cls)}>{STATUS[x.status].label}</span>
            {r.urgent && <span className="rounded-full bg-error-50 px-2 py-0.5 text-[11px] font-semibold text-error-700 dark:bg-error-500/10 dark:text-error-400">Urgent</span>}
          </p>
          <p className="text-theme-xs text-gray-500">{r.owner.phone}{r.owner.city ? ` · ${r.owner.city}` : ""}{r.owner.email ? ` · ${r.owner.email}` : ""} · reçue le {formatDateTime(x.receivedAt)}</p>
          <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">{r.animals.map(speciesLine).join(" ; ")}</p>
          <p className="text-sm text-gray-600 dark:text-gray-400">Motif : {r.reason}{r.preferredDate ? ` · souhaite le ${formatDate(r.preferredDate)}` : ""}{r.atHome ? " · à domicile / à la ferme" : ""}</p>
          {x.verifiedAt?<p>Numéro vérifié par SMS · {formatDateTime(x.verifiedAt)}</p>:x.status==="a_traiter"&&x.id.startsWith("PRE-")&&canEdit&&verify&&<details><summary>Vérification facultative du téléphone</summary><div className="cr-line"><button type="button" disabled={busy} className="cr-chip" onClick={()=>check("send")}>Envoyer un code SMS</button><input aria-label="Code présenté" autoComplete="off" value={sms} maxLength={10} inputMode="numeric" placeholder="Code présenté" onChange={e=>pin(e.target.value)}/><button className="cr-chip" disabled={busy||!sms} onClick={()=>check("check")}>Vérifier</button></div><p role="status">{message}</p></details>}
          {options.length>1&&x.status==="a_traiter"&&<select className="cr-chip" value={known?.id||""} onChange={e=>{choose(e.target.value);match({});farmPick("")}}><option value="">Confirmer le propriétaire</option>{options.map(c=><option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}</select>}
          {herd&&!!farms.length&&x.status==="a_traiter"&&<select className="cr-chip" value={farmChoice} onChange={e=>farmPick(e.target.value)}><option value="">Choisir l’exploitation</option><option value="new">Nouvelle exploitation</option>{farms.map(f=><option key={f.id} value={f.id}>{f.name} · conserver les effectifs</option>)}</select>}
          {known && x.status === "a_traiter" && <p className="mt-1 text-theme-xs text-warning-700 dark:text-warning-400">Ce numéro est déjà celui de {known.name} : confirmez son identité et sélectionnez les animaux.</p>}
          {known&&x.status==="a_traiter"&&canEdit&&pets.map((a,j)=><label className="block" key={j}>{a.name||a.species} · <select className="cr-chip" value={matches[j]||""} onChange={e=>match({...matches,[j]:e.target.value})}><option value="">Choisir le dossier</option><option value="new">Nouvel animal</option>{db.patients.filter(p=>p.ownerId===known.id&&p.species===a.species&&!p.archived).map(p=><option key={p.id} value={p.id}>{p.name} · {p.code}</option>)}</select></label>)}
          {x.status === "client" && x.clientId && <NextSteps x={x} />}
          {x.status === "prospect" && <p className="mt-1 text-theme-xs"><Link href="/relation-client/suivi?onglet=prospects" className="font-medium text-brand-600 hover:underline">Voir dans les prospects</Link></p>}
        </div>
        {x.status === "a_traiter" && canEdit && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={!!options.length&&!known||herd&&!!farms.length&&!farmChoice||!!known&&pets.some((_,j)=>!matches[j])} onClick={() => {if(window.confirm("Identité, numéro et animaux vérifiés ? Confirmer le dossier de "+(known?.name||r.owner.name)+"."))run(acceptPreRegAsClient,{id:x.id,matches,verified:true,farmChoice,clientChoice:known?.id})}}>{known ? `Ajouter au dossier de ${known.name}` : "Créer le dossier"}</Button>
            <Button size="sm" variant="outline" onClick={() => run(acceptPreRegAsProspect, { id: x.id })}>En prospect</Button>
            <Button size="sm" variant="ghost" className="text-gray-500" onClick={() => run(rejectPreReg, { id: x.id })}>Écarter</Button>
          </div>
        )}
      </div>
    </li>
  );
}

/** Après validation : le dossier existe, on enchaîne la prise en charge sans rien ressaisir (motif repris). */
function NextSteps({ x }: { x: PreRegistration }) {
  const { db } = useDemo();
  const r = x.request;
  const motif = encodeURIComponent(x.id);
  const date = r.preferredDate ? `&date=${r.preferredDate}` : "";
  const pets = (x.patientIds ?? []).map((id) => db.patients.find((p) => p.id === id)).filter(Boolean) as { id: string; name: string }[];
  const farm = x.farmId ? db.farms.find((f) => f.id === x.farmId) : undefined;
  const btn = "inline-flex h-8 items-center rounded-lg px-3 text-theme-xs font-medium";
  return (
    <div className="mt-2 space-y-2 rounded-xl bg-success-25 p-2.5 dark:bg-success-500/5" data-testid="prereg-next">
      <p className="text-theme-xs text-gray-600 dark:text-gray-400">
        Dossier créé : <Link href={`/clients/${x.clientId}`} className="font-medium text-brand-600 hover:underline">{clientName(db, x.clientId!)}</Link>
        {farm && <> · <Link href={`/exploitations/${farm.id}`} className="font-medium text-brand-600 hover:underline">{farm.name}</Link></>}. Le motif est repris ; le reste se complète pendant la prise en charge.
      </p>
      <div className="flex flex-wrap gap-2">
        {pets.map((p) => (
          <span key={p.id} className="flex flex-wrap gap-2">
            <Link href={`/consultations/nouvelle?patient=${p.id}&inscription=${motif}`} className={cn(btn, "bg-brand-500 text-white hover:bg-brand-600")}>Consulter {p.name} maintenant</Link>
            <Link href={`/agenda?nouveau=1&client=${x.clientId}&patient=${p.id}&inscription=${motif}${date}`} className={cn(btn, "border border-gray-300 dark:border-gray-700")}>Rendez-vous pour {p.name}</Link>
          </span>
        ))}
        {farm && (
          <>
            {r.urgent && <Link href={`/missions?nouveau=urgence&ferme=${farm.id}&inscription=${motif}`} className={cn(btn, "bg-error-600 text-white hover:bg-error-700")}>Ouvrir l&apos;urgence</Link>}
            <Link href={`/missions?nouveau=visite&ferme=${farm.id}&inscription=${motif}${date}`} className={cn(btn, r.urgent ? "border border-gray-300 dark:border-gray-700" : "bg-brand-500 text-white hover:bg-brand-600")}>Planifier la visite de ferme</Link>
          </>
        )}
      </div>
    </div>
  );
}
