"use client";

import { waitNote } from "@/lib/waiting";
import {FastCare,FastFarm} from "./FastVisit";
import type {QuickProcedures} from "@/lib/fastVisit";
import {QuickActs} from "../consultations/PaperDesk";
import { greetName } from "@/lib/humanText";
import { waText } from "@/lib/humanText";
import { signed } from "@/lib/messageSignature";

/**
 * Ordonnance rapide : un appel, un appel vidéo, le client n'a pas encore de fiche.
 * Le vétérinaire prescrit « en attendant », imprime ou envoie l'ordonnance (PDF depuis l'impression, ou WhatsApp),
 * puis complète plus tard le client, l'animal et la consultation (une tâche le lui rappelle).
 */
import QuickChips from "@/components/common/QuickChips";
import ComponentCard from "@/components/common/ComponentCard";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { FormGrid, NumberField, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useToast } from "@/context/ToastContext";
import { useOptions } from "@/hooks/useOptions";
import { Link } from "@/i18n/navigation";
import { waNumber } from "@/lib/followup";
import { sourceOptions } from "@/lib/acquisition";
import { optionsOf, SPECIES } from "@/lib/labels";
import { baseRole } from "@/lib/permissions";
import { quickPrescription, type QuickRxInput } from "@/lib/services/quickRxService";
import type { Patient, Prescription } from "@/lib/types";
import { cn } from "@/utils";
import { useState } from "react";
import { rxDrugName } from "@/lib/services/prescriptionsService";
import RxDraftEditor, { EMPTY_RX_LINE, rxFilled, rxProblem, type RxDraft } from "../consultations/RxDraftEditor";
import { OrderPrint } from "./OrderSheet";

type Who = { mode: "nouveau" | "existant"; patientId: string; owner: string; phone: string; city: string; pet: string; species: string; sex: Patient["sex"]; age: number; weight: number; acq: string };
const NEW: Who = { mode: "nouveau", patientId: "", owner: "", phone: "", city: "", pet: "", species: "Chien", sex: "inconnu", age: 0, weight: NaN, acq: "" };

export default function QuickRxPage() {
  const { db, run, user,can } = useDemo();
  const [rural,setRural]=useState(false);
  const [procedures,setProcedures]=useState<QuickProcedures>({care:[],vaccines:[]});
  const hasCare=!!(procedures.care.length||procedures.vaccines.length);
  const opts = useOptions();
  const toast = useToast();
  const [paperActs,setPaperActs]=useState<import("@/lib/types").BillableAct[]>([]);
  const [who, setWho] = useState<Who>(NEW);
  const [channel, setChannel] = useState<QuickRxInput["channel"]>("sur place");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [vetId, setVetId] = useState(user && ["dg", "vet"].includes(baseRole(user.roleId)) ? user.id : "");
  const [rx, setRx] = useState<RxDraft>({ lines: [{ ...EMPTY_RX_LINE }], note: "" });
  const [done, setDone] = useState<{ orderId: string; consultationId: string; patientId: string; clientId: string } | null>(null);
  const [print, setPrint] = useState<Prescription[] | null>(null);

  const whoOk = who.mode === "existant" ? !!who.patientId : !!who.owner.trim() && who.phone.replace(/\D/g, "").length >= 8 && !!who.pet.trim();
  const ready = whoOk && !!reason.trim() && !!vetId && (rxFilled(rx).length > 0||(channel==="sur place"&&(paperActs.length>0||hasCare)));

  const create = () => {
    const problem = rxProblem(rx);
    if (problem) return toast.show("error", problem);
    const r = run(quickPrescription, {
      ...(who.mode === "existant"
        ? { patientId: who.patientId }
        : { client: { name: who.owner, phone: who.phone, city: who.city, acquisition: who.acq || undefined }, patient: { name: who.pet, species: who.species, sex: who.sex, ageYears: who.age || undefined, weightKg: Number.isFinite(who.weight) ? who.weight : undefined } }),
      reason,
      notes,
      channel, procedures:channel==="sur place"?procedures:undefined, paperActs:channel==="sur place"?paperActs:undefined,
      vetId,
      lines: rxFilled(rx),
      note: rx.note,
    });
    if (!r.ok || !r.data || !r.db) return;
    setDone(r.data);
    if(r.data.orderId)setPrint(r.db.prescriptions.filter((p) => p.orderId === r.data!.orderId).sort((a, b) => (a.lineNo ?? 0) - (b.lineNo ?? 0)));
  };

  const client = done ? db.clients.find((c) => c.id === done.clientId) : undefined;
  const patient = done ? db.patients.find((p) => p.id === done.patientId) : undefined;
  const lines = done ? db.prescriptions.filter((p) => p.orderId === done.orderId).sort((a, b) => (a.lineNo ?? 0) - (b.lineNo ?? 0)) : [];
  const waMsg = done && patient
    &&lines.length ? `Bonjour ${greetName(client)}, voici l'ordonnance pour ${patient.name} (${lines[0]?.orderCode ?? ""}) :\n${lines.map((l) => `• ${rxDrugName(db, l)}${l.external ? " (en pharmacie)" : ""} — ${l.dose}${l.frequency ? `, ${l.frequency}` : ""}${l.duration ? `, ${l.duration}` : ""}${l.instructions ? ` (${l.instructions})` : ""}${waitNote(db, l.productId, patient.species)}`).join("\n")}${lines[0]?.orderNote ? `\n${lines[0].orderNote}` : ""}\nRappelez-nous si l'état s'aggrave. — ${db.settings.clinicName}`
    : "";
  const wa = client?.phone && lines.length ? `https://wa.me/${waNumber(client.phoneCode, client.phone)}?text=${waText(signed(db, waMsg))}` : "";
  const reset = () => {
    setProcedures({care:[],vaccines:[]});setDone(null);setPaperActs([]);
    setWho(NEW);
    setReason("");
    setNotes("");
    setRx({ lines: [{ ...EMPTY_RX_LINE }], note: "" });
  };

  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb
        pageTitle="Ordonnance rapide"
        subtitle="Sur place ou à distance · préparer le passage au comptoir et compléter la visite ensuite"
        trail={[{ label: "Prescriptions", href: "/prescriptions" }]}
        actions={!done&&can("exploitations","update")&&<Button variant="outline" size="sm" onClick={()=>setRural(!rural)}>{rural?"Animal individuel":"Animaux de rente"}</Button>}
      />

      {rural&&can("exploitations","update")?<FastFarm/>:done ? (
        <ComponentCard title={lines.length?`Ordonnance ${lines[0]?.orderCode ?? ""} prête`:"Actes transmis au comptoir"} desc="En brouillon : à valider par le vétérinaire. Les soins réalisés sont déduits du stock. Les produits prescrits restent à délivrer.">
          <div className="flex flex-wrap gap-2">
            <Link className="text-brand-600" href={"/stock/vente?client="+done.clientId}>Ouvrir le comptoir</Link>
            {lines.length>0&&<Button size="sm" onClick={() => setPrint(lines)}>Imprimer ou enregistrer en PDF</Button>}
            {wa && <a href={wa} target="_blank" rel="noreferrer" className="inline-flex items-center rounded-lg bg-[#25D366] px-4 py-2 text-sm font-medium text-white hover:opacity-90">Envoyer par WhatsApp</a>}
            <Button size="sm" variant="outline" onClick={reset}>Nouvelle ordonnance rapide</Button>
          </div>
          <div className="rounded-2xl border border-warning-200 bg-warning-25 p-4 text-sm dark:border-warning-800 dark:bg-warning-500/10">
            <p className="font-semibold text-warning-800 dark:text-warning-300">À compléter ensuite (une tâche vous le rappelle demain)</p>
            <ul className="mt-2 space-y-1.5">
              {client?.incomplete && <li><Link href={`/clients/${client.id}/modifier`} className="font-medium text-brand-600 hover:underline">Fiche du client {client.name}</Link> : adresse, contacts…</li>}
              {patient?.incomplete && <li><Link href={`/patients/${patient.id}`} className="font-medium text-brand-600 hover:underline">Fiche de {patient.name}</Link> : race, date de naissance, puce…</li>}
              <li><Link href={`/consultations/${done.consultationId}`} className="font-medium text-brand-600 hover:underline">La consultation à compléter</Link> : ce qui a été vu, diagnostic, puis validation.</li>
            </ul>
          </div>
        </ComponentCard>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 xl:gap-6">
          <div className="space-y-4 xl:space-y-6">
            <ComponentCard title="1. Pour qui ?">
              <div role="tablist" className="flex gap-1 rounded-full bg-gray-100 p-1 dark:bg-white/5">
                {(["nouveau", "existant"] as const).map((m) => (
                  <button key={m} type="button" role="tab" aria-selected={who.mode === m} onClick={() => setWho({ ...who, mode: m })} className={cn("flex-1 rounded-full px-3 py-1.5 text-theme-sm font-medium", who.mode === m ? "bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white" : "text-gray-500")}>
                    {m === "nouveau" ? "Pas encore de fiche" : "Animal déjà enregistré"}
                  </button>
                ))}
              </div>
              {who.mode === "existant" ? (
                <SelectField label="Animal" required value={who.patientId} onChange={(x) => setWho({ ...who, patientId: x })} options={opts.patientsOf()} placeholder="Nom de l'animal ou du propriétaire" />
              ) : (
                <>
                  <FormGrid>
                    <TextField label="Propriétaire" required value={who.owner} onChange={(x) => setWho({ ...who, owner: x })} placeholder="Nom et prénom" />
                    <TextField label="Téléphone" required value={who.phone} onChange={(x) => setWho({ ...who, phone: x })} placeholder="07 00 00 00 00" />
                    <TextField label="Commune ou ville" value={who.city} onChange={(x) => setWho({ ...who, city: x })} />
                    <TextField label="Nom de l'animal" required value={who.pet} onChange={(x) => setWho({ ...who, pet: x })} />
                    <SelectField label="Espèce" value={who.species} onChange={(x) => setWho({ ...who, species: x })} options={SPECIES.map((s) => ({ value: s, label: s }))} />
                    <SelectField label="Sexe" value={who.sex} onChange={(x) => setWho({ ...who, sex: x as Patient["sex"] })} options={optionsOf("sex")} />
                    <NumberField label="Âge approximatif" suffix="ans" value={who.age} onChange={(x) => setWho({ ...who, age: x })} min={0} step={0.5} />
                    <NumberField label="Poids estimé" suffix="kg" value={who.weight} onChange={(x) => setWho({ ...who, weight: x })} min={0} step={0.1} />
                    <SelectField label="Comment nous a-t-il connus ?" value={who.acq} onChange={(x) => setWho({ ...who, acq: x })} options={sourceOptions()} allowEmpty placeholder="Non demandé" className="sm:col-span-2" />
                  </FormGrid>
                  <p className="text-theme-xs text-gray-500">Le client et l&apos;animal sont créés avec ce minimum et marqués « à compléter ».</p>
                </>
              )}
            </ComponentCard>
            <ComponentCard title="2. Ce qui est rapporté">
              <div className="flex flex-wrap gap-1.5">
                {([["telephone", "Appel téléphonique"], ["video", "Appel vidéo"], ["sur place", "Sur place · papier"]] as const).map(([k, l]) => (
                  <button key={k} type="button" aria-pressed={channel === k} onClick={() => {if(k!=="sur place"&&(hasCare||paperActs.length))return toast.show("error","Retirez les actes sur place avant de passer à distance.");setChannel(k)}} className={cn("rounded-full border px-3 py-1.5 text-theme-xs font-medium", channel === k ? "border-brand-500 bg-brand-500 text-white" : "border-gray-200 text-gray-600 dark:border-gray-700 dark:text-gray-400")}>
                    {l}
                  </button>
                ))}
              </div>
              {channel==="sur place"&&<QuickActs acts={paperActs} change={setPaperActs} patientId={who.patientId}/>}
              <div><TextField label="Motif" required value={reason} onChange={setReason} placeholder="Ex. Diarrhée depuis hier, mange moins" /><QuickChips kind="motif" value={reason} onChange={setReason} /></div>
              <TextAreaField label="Ce que vous avez vu ou entendu (facultatif)" value={notes} onChange={setNotes} rows={3} placeholder="Ex. Vu en vidéo : chiot abattu, ventre souple, pas de sang dans les selles." />
              <QuickChips kind="constat" value={notes} onChange={setNotes} />
            </ComponentCard>
          </div>
          <ComponentCard title="3. Ordonnance">
            <SelectField label="Vétérinaire prescripteur" required value={vetId} onChange={setVetId} options={opts.vets} />
            {channel==="sur place"&&<FastCare value={procedures} change={setProcedures} species={who.mode==="existant"?db.patients.find(x=>x.id===who.patientId)?.species:who.species}/>}
            <RxDraftEditor value={rx} onChange={setRx} patientId={who.mode === "existant" ? who.patientId : undefined} />
            <div className="flex flex-wrap items-center justify-end gap-3 border-t pt-4">
            {!ready&&<span className="text-xs">Vérifiez le patient, le motif, le vétérinaire et ajoutez un acte ou un médicament.</span>}
            <Button onClick={create} disabled={!ready}>{rxFilled(rx).length?"Créer et imprimer":"Transmettre au comptoir"}</Button></div>
          </ComponentCard>
        </div>
      )}
      <OrderPrint lines={print} onClose={() => setPrint(null)} toolbar={wa ? <a href={wa} target="_blank" rel="noreferrer" className="rounded-lg bg-[#25D366] px-3 py-1.5 text-sm font-medium text-white">Envoyer le texte par WhatsApp</a> : undefined} />
    </div>
  );
}
