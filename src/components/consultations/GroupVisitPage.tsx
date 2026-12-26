"use client";

import { ClientStars } from "@/components/clients/ClientStars";
import ComponentCard from "@/components/common/ComponentCard";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import SpeciesIcon from "@/components/common/SpeciesIcon";
import { CheckField, FormGrid, NumberField, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import { ConditionField } from "@/components/common/ConditionField";
import QuickRegisterModal from "@/components/patients/QuickRegisterModal";
import { PatientThumb } from "@/components/patients/PatientAvatar";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useFormDraft } from "@/hooks/useFormDraft";
import { useOptions } from "@/hooks/useOptions";
import { useQueryParam } from "@/hooks/useQueryFlag";
import { Link, useRouter } from "@/i18n/navigation";
import { clientName, lotUsable } from "@/lib/calc";
import { clinicProducts, clinicStock, fmtQty, injectionPrice } from "@/lib/clinicUse";
import { addDays, formatDate, formatXOF, isoLocal, uid } from "@/lib/format";
import { careOf, createGroupVisit, groupVisitProblem, type GroupAnimal, type GroupCare, type GroupVisitInput, type GroupVisitMode, type GroupVisitResult } from "@/lib/services/groupVisitService";
import { quickRegister } from "@/lib/services/quickRegisterService";
import { groupConsultations } from "@/lib/services/groupVisitService";
import { CLINICAL_VALIDATORS, roleIn } from "@/lib/permissions";
import { preventionStatus } from "@/lib/preventionStatus";
import { optionsOf, SPECIES } from "@/lib/labels";
import type { Patient } from "@/lib/types";
import { cn } from "@/utils";
import { useMemo, useState } from "react";
import GroupVisitDone from "./GroupVisitDone";
import RxDraftEditor, { emptyRx, rxClinicTotal, rxFilled } from "./RxDraftEditor";
import VaccinesEditor, { vaccineProducts } from "./VaccinesEditor";

/** Choix communs à une espèce : le vaccin, son rappel, et les soins (vermifuge, antiparasitaire…). */
interface CarePlan { productId: string; route: string; nextDue: string }
interface SpeciesPlan { productId: string; nextDue: string; care: CarePlan[] }
/** Visite déjà faite pendant la même tournée. */
interface TourStop { clientId: string; groupId: string; invoiceId?: string }
type Row = GroupAnimal & { /** Vaccins choisis à part pour cet animal. */ own?: boolean; /** Soins communs retirés, et soins ajoutés, pour cet animal seulement. */ skip?: string[]; extra?: string[] };
type ActMode = "each" | "once" | "none";
interface Form extends Omit<GroupVisitInput, "animals"> { animals: Row[]; plans: Record<string, SpeciesPlan>; actMode: ActMode; actPrice: number; tour: TourStop[] }

const ROUTES = ["Orale", "SC", "IM", "IV", "Locale"].map((x) => ({ value: x, label: x }));
const noPlan: SpeciesPlan = { productId: "", nextDue: "", care: [] };
const CARE_DUE: [string, number][] = [["1 mois", 30], ["3 mois", 91], ["6 mois", 182]];

export default function GroupVisitPage() {
  const { db, run, user, can, today, establishment } = useDemo();
  const opts = useOptions();
  const clientParam = useQueryParam("client");
  const rdvParam = useQueryParam("rdv");
  const visitParam = useQueryParam("visite");
  const appt = rdvParam ? db.appointments.find((a) => a.id === rdvParam) : undefined;
  const router = useRouter();
  const canBill = can("facturation", "create");
  const blank = (clientId = ""): Form => ({
    mode: appt && !/vaccin|vermifug|parasit|rappel|prévent/i.test(appt.reason) ? "consultation" : "vaccination", appointmentId: appt?.id, tour: [], clientId, date: isoLocal().slice(0, 10), vetId: appt && opts.vets.some((o) => o.value === appt.practitionerId) ? appt.practitionerId : opts.vets.some((o) => o.value === user?.id) ? user!.id : (opts.vets[0]?.value ?? ""),
    reason: appt?.reason ?? "", anamnesis: "", carePlan: "", followUpDate: "", animals: [], plans: {}, actMode: "none", actPrice: 0, invoice: canBill,
  });
  const [v, setV] = useState<Form>(() => blank(appt?.clientId || clientParam || ""));
  const [newPet, setNewPet] = useState(false);
  const [newClient, setNewClient] = useState(false);
  const [done, setDone] = useState<GroupVisitResult | null>(null);
  const draft = useFormDraft<Form>(`visite-groupee.${rdvParam ?? clientParam ?? "nouvelle"}`, v, setV, { isEmpty: (x) => !x.animals.length && !x.tour.length, enabled: !done && !visitParam });

  const client = db.clients.find((c) => c.id === v.clientId);
  const pets = useMemo(() => db.patients.filter((p) => p.ownerId === v.clientId && !p.archived && p.vitalStatus === "vivant"), [db.patients, v.clientId]);
  const petOf = (id: string) => db.patients.find((p) => p.id === id);
  const vaccination = v.mode === "vaccination";
  const species = [...new Set(v.animals.map((a) => petOf(a.patientId)?.species ?? ""))].filter(Boolean);
  const est = establishment?.id ?? "";
  const priceOf = (id: string) => Math.round(db.products.find((p) => p.id === id)?.salePrice ?? 0);

  /** Reporte les choix communs sur chaque animal, sans toucher aux choix particuliers. */
  const spread = (f: Form): Form => ({
    ...f,
    animals: f.animals.map((a) => {
      const p = petOf(a.patientId);
      const plan = f.plans[p?.species ?? ""] ?? noPlan;
      const cur = a.vaccines[0];
      const vaccines = a.own ? a.vaccines : plan.productId ? [{ id: cur?.id ?? uid("vg"), productId: plan.productId, qty: 1, price: cur?.productId === plan.productId ? cur.price : priceOf(plan.productId), nextDue: plan.nextDue || undefined }] : [];
      const kept = (id: string) => a.care.find((x) => x.productId === id);
      const care: GroupCare[] = [
        ...plan.care.filter((c) => c.productId && !a.skip?.includes(c.productId)).map((c) => ({ id: kept(c.productId)?.id ?? uid("adm"), productId: c.productId, qty: kept(c.productId)?.qty ?? NaN, price: kept(c.productId)?.price ?? 0, route: c.route, nextDue: c.nextDue || undefined })),
        ...a.care.filter((x) => a.extra?.includes(x.productId) && !plan.care.some((c) => c.productId === x.productId)),
      ];
      return { ...a, vaccines, care };
    }),
  });
  const withPrices = (f: Form): Form => ({ ...f, animals: f.animals.map((a, i) => ({ ...a, actPrice: f.actMode === "each" || (f.actMode === "once" && i === 0) ? f.actPrice : 0 })) });
  const set = (patch: Partial<Form>) => setV((s) => ({ ...s, ...patch }));
  const setRow = (id: string, patch: Partial<Row>) => setV((s) => ({ ...s, animals: s.animals.map((a) => (a.patientId === id ? { ...a, ...patch } : a)) }));
  const setPlan = (sp: string, patch: Partial<SpeciesPlan>) => setV((s) => spread({ ...s, plans: { ...s.plans, [sp]: { ...(s.plans[sp] ?? noPlan), ...patch } } }));
  const setCare = (sp: string, i: number, patch: Partial<CarePlan>) => { const plan = v.plans[sp] ?? noPlan; setPlan(sp, { care: plan.care.map((c, k) => (k === i ? { ...c, ...patch } : c)) }); };
  const editCare = (id: string, careId: string, patch: Partial<GroupCare>) => setV((s) => ({ ...s, animals: s.animals.map((a) => (a.patientId === id ? { ...a, care: a.care.map((c) => (c.id === careId ? { ...c, ...patch } : c)) } : a)) }));
  const row = (p: Patient): Row => ({ patientId: p.id, state: "", note: "", vaccines: [], care: [], actPrice: 0 });
  const toggle = (p: Patient) => setV((s) => withPrices(spread({ ...s, animals: s.animals.some((a) => a.patientId === p.id) ? s.animals.filter((a) => a.patientId !== p.id) : [...s.animals, row(p)] })));
  const all = () => setV((s) => withPrices(spread({ ...s, animals: s.animals.length === pets.length ? [] : pets.map((p) => s.animals.find((a) => a.patientId === p.id) ?? row(p)) })));

  // Animal créé sur place : coché dès qu'il est dans la base.
  const [pending, setPending] = useState("");
  const fresh = pending ? pets.find((p) => p.id === pending) : undefined;
  if (fresh) {
    setPending("");
    if (!v.animals.some((a) => a.patientId === fresh.id)) toggle(fresh);
  }

  // Doses demandées contre doses disponibles, avant d'enregistrer.
  const short = useMemo(() => {
    const out: string[] = [];
    const vac = new Map<string, number>(), care = new Map<string, number>();
    for (const a of v.animals) {
      if (a.state === "apte") for (const x of a.vaccines) vac.set(x.productId, (vac.get(x.productId) ?? 0) + (x.qty || 0));
      for (const x of careOf(v.mode, a)) if (x.qty > 0) care.set(x.productId, (care.get(x.productId) ?? 0) + x.qty);
    }
    for (const [id, need] of vac) {
      const p = db.products.find((x) => x.id === id);
      const have = db.lots.filter((l) => l.productId === id && l.establishmentId === est && lotUsable(l, today)).reduce((s, l) => s + l.qtyAvailable, 0);
      if (need > have) out.push(`${p?.brandName ?? p?.name} : ${need} dose(s) demandée(s), ${have} en stock.`);
    }
    for (const [id, need] of care) {
      const p = db.products.find((x) => x.id === id);
      if (!p) continue;
      const have = clinicStock(db, p, est, today).available;
      if (need > have) out.push(`${p.brandName ?? p.name} : ${fmtQty(need)} ${p.clinicUse?.unit ?? ""} demandé(s), ${fmtQty(have)} disponible(s).`);
    }
    return out;
  }, [v.animals, v.mode, db, est, today]);

  const total = v.animals.reduce((t, a) => t + (a.actPrice || 0) + (a.state === "apte" ? a.vaccines.reduce((s, x) => s + (x.price || 0), 0) : 0) + careOf(v.mode, a).reduce((s, x) => s + (x.price || 0), 0) + rxClinicTotal(db, rxFilled(a.rx)), 0);
  const vet = roleIn(user?.roleId, CLINICAL_VALIDATORS);
  /** Mêmes médicaments pour les autres, sans la dose ni la quantité : elles dépendent de chaque animal. */
  const copyRx = (from: Row) => setV((s) => ({ ...s, animals: s.animals.map((a) => {
    if (a.patientId === from.patientId) return a;
    const mine = rxFilled(a.rx);
    const add = rxFilled(from.rx).filter((l) => !mine.some((m) => m.productId === l.productId && (m.molecule ?? "") === (l.molecule ?? ""))).map((l) => ({ ...l, dose: "", quantity: 0 }));
    return { ...a, rx: { lines: [...mine, ...add], note: a.rx?.note || from.rx?.note || "" } };
  }) }));
  const problem = groupVisitProblem(db, v);
  const save = () => {
    const input: GroupVisitInput = {
      mode: v.mode, clientId: v.clientId, date: v.date, vetId: v.vetId, reason: v.reason, anamnesis: v.anamnesis, carePlan: v.carePlan, followUpDate: v.followUpDate || undefined, invoice: v.invoice && canBill, appointmentId: v.appointmentId,
      animals: v.animals.map((a) => ({ patientId: a.patientId, state: a.state, weightKg: a.weightKg, temperature: a.temperature, note: a.note, vaccines: a.vaccines, care: a.care, actPrice: a.actPrice, condition: a.condition, bcs: a.bcs, diagnosis: a.diagnosis, rx: a.rx })),
    };
    const r = run(createGroupVisit, input);
    if (!r.ok || !r.data) return;
    draft.clear();
    setV((s) => ({ ...s, tour: [...s.tour, { clientId: s.clientId, groupId: r.data!.groupId, invoiceId: r.data!.invoiceId }] }));
    setDone(r.data);
    window.scrollTo({ top: 0 });
  };

  const crumb = <PageBreadcrumb pageTitle="Visite groupée" subtitle="Plusieurs animaux d'un même client, une seule saisie. Chacun garde sa fiche et son carnet." trail={[{ label: "Consultations", href: "/consultations" }]} />;

  /** Client suivant : on garde le vaccin, les soins, le vétérinaire et le prix ; on change de propriétaire. */
  const nextClient = () => {
    setV((s) => ({ ...s, clientId: "", animals: [], anamnesis: "", appointmentId: undefined }));
    setDone(null);
    window.scrollTo({ top: 0 });
  };
  const shownGroup = visitParam || done?.groupId;
  if (shownGroup)
    return (
      <div className="space-y-4">
        {crumb}
        <GroupVisitDone key={shownGroup} groupId={shownGroup} actions={done && !visitParam && <Button size="sm" variant="outline" onClick={nextClient}>Client suivant</Button>} />
        {done && !visitParam && <TourCard tour={v.tour} />}
        {visitParam ? <Button size="sm" variant="ghost" onClick={() => router.push("/consultations/groupe")}>Retour à la visite groupée</Button> : <Button size="sm" variant="ghost" onClick={() => { setDone(null); setV({ ...blank(), clientId: "", appointmentId: undefined }); }}>Terminer la tournée</Button>}
      </div>
    );

  return (
    <div className="space-y-4">
      {crumb}
      {draft.restoredAt && <p className="flex flex-wrap items-center gap-2 rounded-2xl border border-accent-300 bg-accent-50 p-3 text-theme-sm text-brand-800">Saisie reprise là où vous l&apos;aviez laissée.<button type="button" className="font-medium underline" onClick={() => { draft.clear(); setV(blank(appt?.clientId || clientParam || "")); }}>Repartir de zéro</button></p>}

      {v.tour.length > 0 && <TourCard tour={v.tour} />}
      <ComponentCard title="Client et animaux présents">
        <div role="radiogroup" aria-label="Type de visite" className="inline-flex rounded-xl bg-gray-100 p-1 text-sm dark:bg-white/5">
          {([["vaccination", "Prévention (vaccins, vermifuge…)"], ["consultation", "Consultation"]] as [GroupVisitMode, string][]).map(([k, label]) => (
            <button key={k} type="button" role="radio" aria-checked={v.mode === k} onClick={() => set({ mode: k, invoice: canBill && k === "vaccination" })} className={cn("min-h-10 rounded-lg px-4", v.mode === k ? "bg-white font-medium shadow-sm dark:bg-gray-800" : "text-gray-600 dark:text-gray-400")}>{label}</button>
          ))}
        </div>
        <FormGrid cols={3}>
          <SelectField label="Client" required value={v.clientId} onChange={(x) => set({ clientId: x, animals: [], appointmentId: x === appt?.clientId ? appt?.id : undefined })} options={opts.clients} />
          <SelectField label="Vétérinaire" required value={v.vetId} onChange={(x) => set({ vetId: x })} options={opts.vets} />
          <TextField label="Date" type="date" value={v.date} onChange={(x) => set({ date: x })} />
        </FormGrid>
        <div className="flex flex-wrap items-center gap-4"><ClientStars client={client} name />{can("clients", "create") && can("patients", "create") && !client && <button type="button" className="text-sm font-medium text-brand-600 underline" onClick={() => setNewClient(true)}>+ Nouveau client avec son animal</button>}</div>
        {client && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="text-gray-600 dark:text-gray-400">{pets.length ? `${v.animals.length} coché(s) sur ${pets.length}` : "Ce client n'a pas encore d'animal enregistré."}</span>
              <span className="flex flex-wrap gap-4">
                {pets.length > 1 && <button type="button" className="font-medium text-brand-600 underline" onClick={all}>{v.animals.length === pets.length ? "Tout décocher" : "Cocher tous"}</button>}
                {can("patients", "create") && <button type="button" className="font-medium text-brand-600 underline" onClick={() => setNewPet(true)}>+ Ajouter un animal</button>}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4" data-testid="group-pets">
              {pets.map((p) => {
                const on = v.animals.some((a) => a.patientId === p.id);
                const late = preventionStatus(p, today).late.length;
                return (
                  <button key={p.id} type="button" aria-pressed={on} onClick={() => toggle(p)} className={cn("cliva-press flex min-h-14 items-center gap-2 rounded-xl border p-2 text-start text-sm", on ? "border-brand-500 bg-brand-50 dark:bg-brand-500/15" : "border-gray-200 dark:border-gray-700")}>
                    <PatientThumb patient={p} size="sm" />
                    <span className="min-w-0 flex-1"><span className="block truncate font-medium text-gray-800 dark:text-white/90">{p.name}</span><span className="block truncate text-theme-xs text-gray-500">{p.species}</span>{late > 0 && <span className="block text-theme-xs font-medium text-error-600">{late} rappel(s) en retard</span>}</span>
                    {on && <span aria-hidden className="font-semibold text-brand-600">✓</span>}
                  </button>
                );
              })}
            </div>
            {newPet && <NewPet clientId={client.id} onClose={() => setNewPet(false)} onDone={(id) => { setNewPet(false); setPending(id); }} />}
          </div>
        )}
      </ComponentCard>
      <QuickRegisterModal isOpen={newClient} onClose={() => setNewClient(false)} submitLabel="Enregistrer" onDone={(x) => { setNewClient(false); set({ clientId: x.clientId, animals: [] }); setPending(x.patientId); }} />

      {v.animals.length > 0 && (
        <>
          <ComponentCard title="Commun à tous" desc="Saisi une fois, repris pour chaque animal.">
            {!vaccination && (
              <>
                <TextField label="Motif" required value={v.reason} onChange={(x) => set({ reason: x })} />
                <TextAreaField label="Anamnèse et mode de vie" value={v.anamnesis} onChange={(x) => set({ anamnesis: x })} rows={3} />
              </>
            )}
            {species.map((sp) => {
              const plan = v.plans[sp] ?? noPlan;
              const care = clinicProducts(db).filter((p) => p.category !== "vaccin");
              return (
                <fieldset key={sp} className="space-y-3 rounded-2xl border border-gray-200 p-3 dark:border-gray-700">
                  <legend className="px-1 text-sm font-semibold text-gray-800 dark:text-white/90"><SpeciesIcon species={sp} /> {sp} · {v.animals.filter((a) => petOf(a.patientId)?.species === sp).length}</legend>
                  <FormGrid>
                    <SelectField label={vaccination ? "Vaccin" : "Vaccin (facultatif)"} value={plan.productId} onChange={(x) => setPlan(sp, { productId: x })} options={vaccineProducts(db.products, sp).map((p) => ({ value: p.id, label: `${p.brandName ?? p.name} · ${formatXOF(p.salePrice)}` }))} />
                    <TextField label="Prochain rappel" type="date" value={plan.nextDue} onChange={(x) => setPlan(sp, { nextDue: x })} />
                  </FormGrid>
                  <div className="flex flex-wrap items-center gap-1.5 text-theme-xs">
                    <span className="text-gray-500">Rappel dans :</span>
                    {([["3 semaines", 21], ["4 semaines", 28], ["6 mois", 182], ["1 an", 365]] as [string, number][]).map(([label, n]) => (
                      <button key={label} type="button" onClick={() => setPlan(sp, { nextDue: addDays(v.date, n) })} className={cn("min-h-8 rounded-full border px-3", plan.nextDue === addDays(v.date, n) ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200" : "border-gray-300 dark:border-gray-700")}>{label}</button>
                    ))}
                  </div>
                  {plan.care.map((c, k) => (
                    <div key={k} className="space-y-2 rounded-xl bg-gray-50 p-3 dark:bg-white/5">
                      <FormGrid cols={3}>
                        <SelectField label={`Soin ${k + 1}`} value={c.productId} onChange={(x) => setCare(sp, k, { productId: x, route: "" })} options={care.filter((p) => p.id === c.productId || !plan.care.some((y) => y.productId === p.id)).map((p) => ({ value: p.id, label: p.brandName ?? p.name }))} />
                        <SelectField label="Voie" required value={c.route} onChange={(x) => setCare(sp, k, { route: x })} options={ROUTES} />
                        <TextField label="Prochain soin (facultatif)" type="date" value={c.nextDue} onChange={(x) => setCare(sp, k, { nextDue: x })} />
                      </FormGrid>
                      <div className="flex flex-wrap items-center gap-1.5 text-theme-xs">
                        <span className="text-gray-500">Dans :</span>
                        {CARE_DUE.map(([label, n]) => <button key={label} type="button" onClick={() => setCare(sp, k, { nextDue: addDays(v.date, n) })} className={cn("min-h-8 rounded-full border px-3", c.nextDue === addDays(v.date, n) ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200" : "border-gray-300 dark:border-gray-700")}>{label}</button>)}
                        <button type="button" className="ms-auto min-h-8 text-error-600 underline" onClick={() => setPlan(sp, { care: plan.care.filter((_, y) => y !== k) })}>Retirer ce soin</button>
                      </div>
                    </div>
                  ))}
                  {care.length > plan.care.length ? <button type="button" className="min-h-9 text-sm font-medium text-brand-600 underline" onClick={() => setPlan(sp, { care: [...plan.care, { productId: "", route: "", nextDue: "" }] })}>+ Ajouter un soin (vermifuge, antiparasitaire, injection)</button> : !care.length && <p className="text-theme-xs text-gray-500">Pour donner un vermifuge ou une injection ici, activez « usage en clinique » sur la fiche du produit, dans la pharmacie.</p>}
                </fieldset>
              );
            })}
            <FormGrid>
              <SelectField label={vaccination ? "Prix de l'examen" : "Prix de la consultation"} value={v.actMode} onChange={(x) => setV((s) => withPrices({ ...s, actMode: (x || "none") as ActMode }))} options={[{ value: "each", label: "Facturé pour chaque animal" }, { value: "once", label: "Facturé une seule fois pour le groupe" }, { value: "none", label: "Non facturé" }]} />
              {v.actMode !== "none" && <NumberField label="Prix" value={v.actPrice} onChange={(x) => setV((s) => withPrices({ ...s, actPrice: x || 0 }))} min={0} step={500} suffix="FCFA" hint="Reste modifiable pour chaque animal" />}
            </FormGrid>
            <FormGrid>
              <TextField label="Conseils (facultatif)" value={v.carePlan} onChange={(x) => set({ carePlan: x })} />
              <TextField label="Contrôle le (facultatif)" type="date" value={v.followUpDate ?? ""} onChange={(x) => set({ followUpDate: x })} />
            </FormGrid>
          </ComponentCard>

          <ComponentCard title="Chaque animal" desc={vaccination ? "Seul un animal noté apte est vacciné ou traité." : "Rien n'est noté normal sans votre choix. Les fiches restent ouvertes pour être complétées."}>
            <ul className="space-y-3">
              {v.animals.map((a) => {
                const p = petOf(a.patientId);
                if (!p) return null;
                const last = [...p.vitals].sort((x, y) => y.date.localeCompare(x.date))[0];
                const prev = preventionStatus(p, today);
                const given = careOf(v.mode, a);
                const extraOptions = clinicProducts(db).filter((x) => x.category !== "vaccin" && !a.care.some((c) => c.productId === x.id));
                return (
                  <li key={a.patientId} data-testid={`group-row-${p.name}`} className={cn("space-y-3 rounded-2xl border p-3", a.state === "apte" ? "border-success-300 dark:border-success-500/40" : a.state === "report" ? "border-warning-300 dark:border-warning-500/40" : "border-gray-200 dark:border-gray-700")}>
                    <div className="flex flex-wrap items-center gap-3">
                      <PatientThumb patient={p} size="sm" />
                      <span className="min-w-32 flex-1 text-sm"><strong>{p.name}</strong> · {p.species}{p.breed ? ` ${p.breed}` : ""}<span className="block text-theme-xs text-gray-500">{last ? `Dernier poids : ${fmtQty(last.weightKg)} kg le ${formatDate(last.date)}` : "Jamais pesé"}</span><span className="block text-theme-xs text-gray-500">{prev.last ? `Dernier au carnet : ${prev.last.name}, ${formatDate(prev.last.date)}` : "Aucun vaccin au carnet"}{prev.next ? ` · prochain : ${prev.next.name}, ${formatDate(prev.next.day)}` : ""}</span>{prev.late.length > 0 && <span className="block text-theme-xs font-medium text-error-600">En retard : {prev.late.map((x) => `${x.name} (${formatDate(x.day)})`).join(", ")}</span>}{!!p.allergies?.length && <span className="block text-theme-xs font-medium text-error-600">Allergie : {p.allergies.join(", ")}</span>}</span>
                      <div role="radiogroup" aria-label={`État de ${p.name}`} className="flex gap-1.5">
                        {([["apte", vaccination ? "Apte" : "Normal", "border-success-500 bg-success-50 text-success-800 dark:bg-success-500/15 dark:text-success-300"], ["report", vaccination ? "Pas aujourd'hui" : "Anomalie", "border-warning-500 bg-warning-50 text-warning-800 dark:bg-warning-500/15 dark:text-warning-300"]] as const).map(([k, label, tone]) => (
                          <button key={k} type="button" role="radio" aria-checked={a.state === k} onClick={() => setRow(p.id, { state: a.state === k ? "" : k })} className={cn("min-h-10 rounded-full border px-4 text-sm font-medium", a.state === k ? tone : "border-gray-300 text-gray-700 dark:border-gray-700 dark:text-gray-300")}>{label}</button>
                        ))}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                      <NumberField label="Poids" value={a.weightKg ?? NaN} onChange={(x) => setRow(p.id, { weightKg: Number.isFinite(x) ? x : undefined })} min={0} step={0.1} suffix="kg" />
                      <NumberField label="Température" value={a.temperature ?? NaN} onChange={(x) => setRow(p.id, { temperature: Number.isFinite(x) ? x : undefined })} min={0} step={0.1} suffix="°C" />
                      <NumberField label={vaccination ? "Prix de l'examen" : "Prix consultation"} value={a.actPrice} onChange={(x) => setRow(p.id, { actPrice: x || 0 })} min={0} step={500} suffix="FCFA" />
                      {a.state !== "report" && <TextField label="Remarque (facultatif)" value={a.note} onChange={(x) => setRow(p.id, { note: x })} />}
                    </div>
                    {given.map((c) => {
                      const cp = db.products.find((x) => x.id === c.productId);
                      const extra = !!a.extra?.includes(c.productId);
                      return cp?.clinicUse && (
                        <div key={c.id} className="space-y-2 rounded-xl bg-gray-50 p-3 dark:bg-white/5">
                          <p className="text-sm font-medium text-gray-800 dark:text-white/90">{cp.brandName ?? cp.name}{!extra && ` · voie ${c.route || "à choisir"}`}</p>
                          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                            <NumberField label="Quantité donnée" required value={c.qty} onChange={(x) => editCare(p.id, c.id, { qty: x, price: injectionPrice(cp.clinicUse!, p.species, x) })} min={0} step={0.1} suffix={cp.clinicUse.unit} />
                            <NumberField label="Prix du soin" value={c.price} onChange={(x) => editCare(p.id, c.id, { price: x || 0 })} min={0} step={100} suffix="FCFA" />
                            {extra && <SelectField label="Voie" required value={c.route} onChange={(x) => editCare(p.id, c.id, { route: x })} options={ROUTES} />}
                            {extra && <TextField label="Prochain soin" type="date" value={c.nextDue ?? ""} onChange={(x) => editCare(p.id, c.id, { nextDue: x || undefined })} />}
                          </div>
                          <button type="button" className="text-theme-xs text-gray-600 underline dark:text-gray-400" onClick={() => setRow(p.id, { care: a.care.filter((x) => x.id !== c.id), skip: [...(a.skip ?? []), c.productId], extra: a.extra?.filter((x) => x !== c.productId) })}>Pas ce soin pour {p.name}</button>
                        </div>
                      );
                    })}
                    {a.state === "report" ? (
                      <TextField label={vaccination ? "Pourquoi ? (obligatoire)" : "Anomalie constatée"} required value={a.note} onChange={(x) => setRow(p.id, { note: x })} hint={vaccination ? "Ex. fièvre, diarrhée. Aucun vaccin ni soin ne sera enregistré." : undefined} />
                    ) : (
                        <details open={!!a.own || undefined}>
                          <summary className="cursor-pointer text-sm text-gray-700 dark:text-gray-300">{a.vaccines.length ? a.vaccines.map((x) => { const q = db.products.find((y) => y.id === x.productId); return `${q?.brandName ?? q?.name} · ${formatXOF(x.price || 0)}${x.nextDue ? ` · rappel ${formatDate(x.nextDue)}` : ""}`; }).join(" + ") : "Aucun vaccin"} · <span className="font-medium text-brand-600">changer pour {p.name}</span></summary>
                          <div className="mt-2 space-y-2">
                            <VaccinesEditor items={a.vaccines} onChange={(x) => setRow(p.id, { vaccines: x, own: true })} species={p.species} date={v.date} />
                            {a.own && <button type="button" className="text-theme-xs underline" onClick={() => setV((s) => spread({ ...s, animals: s.animals.map((x) => (x.patientId === p.id ? { ...x, own: false, vaccines: [] } : x)) }))}>Reprendre le choix commun</button>}
                          </div>
                        </details>
                    )}
                    {!vaccination && <TextField label={vet ? "Diagnostic (facultatif maintenant)" : "Diagnostic proposé (facultatif)"} value={a.diagnosis ?? ""} onChange={(x) => setRow(p.id, { diagnosis: x })} />}
                    <ConditionField species={p.species} kg={a.weightKg} previous={last?.weightKg} value={a.condition} legacy={a.bcs} change={(condition, bcs) => setRow(p.id, { condition, bcs })} />
                    {vet && (
                      <details>
                        <summary className="cursor-pointer text-sm text-gray-700 dark:text-gray-300">Ordonnance · <span className="font-medium text-brand-600">{rxFilled(a.rx).length ? `${rxFilled(a.rx).length} médicament(s)` : "ajouter"}</span></summary>
                        <div className="mt-2 space-y-3">
                          <RxDraftEditor value={a.rx ?? emptyRx()} onChange={(rx) => setRow(p.id, { rx })} patientId={p.id} contextText={[a.diagnosis, a.note].filter(Boolean).join(" ")} />
                          {rxFilled(a.rx).length > 0 && v.animals.length > 1 && <button type="button" className="text-sm font-medium text-brand-600 underline" onClick={() => copyRx(a)}>Copier ces médicaments pour les autres animaux (dose et quantité à saisir)</button>}
                        </div>
                      </details>
                    )}
                    {(!vaccination || a.state !== "report") && extraOptions.length > 0 && <div className="max-w-sm"><SelectField label={`Ajouter un soin pour ${p.name} seulement`} value="" onChange={(x) => x && setRow(p.id, { care: [...a.care, { id: uid("adm"), productId: x, qty: NaN, route: "", price: 0 }], extra: [...(a.extra ?? []), x], skip: a.skip?.filter((y) => y !== x) })} options={extraOptions.map((x) => ({ value: x.id, label: x.brandName ?? x.name }))} /></div>}
                  </li>
                );
              })}
            </ul>
          </ComponentCard>

          <div className="rounded-3xl border border-gray-200/70 bg-white p-4 shadow-cliva sm:p-5 dark:border-gray-800 dark:bg-gray-900">
            {short.length > 0 && <div role="alert" className="mb-3 rounded-xl bg-error-50 p-3 text-sm text-error-700 dark:bg-error-500/10 dark:text-error-300"><strong>Stock insuffisant.</strong>{short.map((x) => <span key={x} className="block">{x}</span>)}</div>}
            <div className="flex flex-wrap items-center gap-4">
              <p className="min-w-40 flex-1 text-sm text-gray-700 dark:text-gray-300"><strong className="block text-lg tabular-nums text-gray-900 dark:text-white">{formatXOF(total)}</strong>{v.animals.length} animal(aux){v.animals.some((a) => a.vaccines.length) && ` · ${v.animals.filter((a) => a.state === "apte" && a.vaccines.length).length} à vacciner`}</p>
              {canBill && <CheckField label="Préparer une seule facture" checked={v.invoice} onChange={(x) => set({ invoice: x })} />}
              <Button onClick={save} disabled={!!problem || short.length > 0}>Enregistrer la visite</Button>
            </div>
            {problem && <p className="mt-2 text-sm text-warning-700 dark:text-warning-400" data-testid="group-problem">{problem}</p>}
          </div>
        </>
      )}
    </div>
  );
}

/** Nouvel animal, sans quitter la visite : le reste de la fiche se complète plus tard. */
function NewPet({ clientId, onClose, onDone }: { clientId: string; onClose: () => void; onDone: (id: string) => void }) {
  const { run } = useDemo();
  const [x, setX] = useState({ name: "", species: "Chien", sex: "inconnu" as Patient["sex"], age: NaN });
  return (
    <fieldset className="space-y-3 rounded-2xl border border-brand-200 bg-brand-25 p-3 dark:border-brand-500/30 dark:bg-brand-500/5" data-testid="new-pet">
      <legend className="px-1 text-sm font-semibold">Nouvel animal</legend>
      <FormGrid>
        <TextField label="Nom" required value={x.name} onChange={(name) => setX({ ...x, name })} />
        <SelectField label="Espèce" required value={x.species} onChange={(species) => setX({ ...x, species })} options={SPECIES.map((s) => ({ value: s, label: s }))} />
        <SelectField label="Sexe" value={x.sex} onChange={(sex) => setX({ ...x, sex: sex as Patient["sex"] })} options={optionsOf("sex")} />
        <NumberField label="Âge estimé" value={x.age} onChange={(age) => setX({ ...x, age })} min={0} max={40} step={0.5} suffix="an(s)" />
      </FormGrid>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={!x.name.trim() || !x.species} onClick={() => { const r = run(quickRegister, { clientId, patient: { name: x.name, species: x.species, sex: x.sex, ageYears: Number.isFinite(x.age) ? x.age : undefined } }); if (r.ok && r.data) onDone(r.data.patientId); }}>Ajouter et cocher</Button>
        <Button size="sm" variant="outline" onClick={onClose}>Annuler</Button>
      </div>
    </fieldset>
  );
}

/** Tournée : plusieurs propriétaires à la suite (quartier, refuge, journée de vaccination). */
function TourCard({ tour }: { tour: TourStop[] }) {
  const { db } = useDemo();
  const stops = tour.map((t) => ({ ...t, list: groupConsultations(db, t.groupId) }));
  const doses = new Map<string, number>();
  for (const s of stops) for (const c of s.list) for (const x of c.vaccines ?? []) doses.set(x.productId, (doses.get(x.productId) ?? 0) + x.qty);
  return (
    <ComponentCard title={`Tournée · ${stops.length} client(s), ${stops.reduce((n, s) => n + s.list.length, 0)} animal(aux)`} desc="Le vaccin, les soins, le vétérinaire et le prix sont gardés d'un client à l'autre.">
      <ul className="divide-y divide-gray-100 text-sm dark:divide-gray-800" data-testid="tour">
        {stops.map((s) => <li key={s.groupId} className="flex flex-wrap items-center gap-3 py-2"><span className="min-w-0 flex-1"><strong>{clientName(db, s.clientId)}</strong> · {s.list.map((c) => db.patients.find((p) => p.id === c.patientId)?.name).join(", ")}</span><Link className="text-brand-600 underline" href={`/consultations/groupe?visite=${s.groupId}`}>Voir</Link></li>)}
      </ul>
      {doses.size > 0 && <p className="text-theme-sm text-gray-600 dark:text-gray-400">Doses utilisées : {[...doses].map(([id, n]) => { const p = db.products.find((x) => x.id === id); return `${p?.brandName ?? p?.name} × ${n}`; }).join(", ")}</p>}
    </ComponentCard>
  );
}
