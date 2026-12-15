"use client";

/**
 * Campagnes de vaccination, de déparasitage… : créer la campagne (actes et prix), saisir chaque animal en quelques
 * secondes sur le terrain, puis suivre ce que la campagne a apporté (animaux, nouveaux clients, facturé, encaissé).
 */
import ComponentCard from "@/components/common/ComponentCard";
import { FiguresHiddenNote, useFigures } from "@/components/common/Figures";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import StatCard from "@/components/common/StatCard";
import { CheckField, FormGrid, NumberField, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { Modal } from "@/components/ui/modal";
import { useDemo } from "@/context/DemoStoreContext";
import { useOptions } from "@/hooks/useOptions";
import { Link } from "@/i18n/navigation";
import { CalenderIcon, PawIcon, UserIcon, WalletIcon } from "@/icons";
import { formatDate, formatDateTime, formatXOF, uid } from "@/lib/format";
import { optionsOf, SPECIES } from "@/lib/labels";
import { CAMPAIGN_HEARD } from "@/lib/acquisition";
import QuickChips from "@/components/common/QuickChips";
import { campaignEconomics } from "@/lib/campaignEconomics";
import QuickExpenseModal from "@/components/finances/QuickExpenseModal";
import { campaignEntry, campaignStats, closeCampaign, saveCampaign, type CampaignInput } from "@/lib/services/campaignsService";
import type { Campaign, CampaignAct, Patient, PaymentMethod } from "@/lib/types";
import { cn } from "@/utils";
import { useMemo, useState } from "react";

const KINDS: { value: Campaign["kind"]; label: string }[] = [
  { value: "vaccination", label: "Vaccination" },
  { value: "deparasitage", label: "Déparasitage" },
  { value: "sterilisation", label: "Stérilisation" },
  { value: "identification", label: "Identification" },
  { value: "mixte", label: "Mixte" },
  { value: "action", label: "Action particulière (promotion, journée porte ouverte…)" },
];

/** Actes de départ proposés à la création (prix d'exemple, à remplacer par vos tarifs). */
const STARTER: Record<Campaign["kind"], Omit<CampaignAct, "id">[]> = {
  vaccination: [{ label: "Vaccin antirabique", price: 0, vaccine: true, nextDueDays: 365 }, { label: "Déparasitage interne", price: 0, nextDueDays: 90 }],
  deparasitage: [{ label: "Déparasitage interne", price: 0, nextDueDays: 90 }, { label: "Antiparasitaire externe", price: 0, nextDueDays: 30 }],
  sterilisation: [{ label: "Stérilisation femelle", price: 0 }, { label: "Castration mâle", price: 0 }],
  identification: [{ label: "Puce électronique", price: 0 }],
  mixte: [{ label: "Consultation rapide", price: 0 }],
  action: [{ label: "Consultation offerte ou à tarif réduit", price: 0 }],
};

type EntryForm = { mode: "nouveau" | "existant"; patientId: string; clientId: string; owner: string; phone: string; city: string; pet: string; species: string; sex: Patient["sex"]; age: number; weight: number; acts: Record<string, number | null>; paid: number; method: PaymentMethod; note: string; heard: string; extras: { label: string; qty: number; unitPrice: number }[]; prods: { productId: string; qty: number; unitPrice: number }[]; quick: { reason: string; findings: string; discussion: string } };

export default function CampaignsPage() {
  const { db, run, user, today } = useDemo();
  const opts = useOptions();
  const fig = useFigures("facturation");
  const list = db.campaigns ?? [];
  const [selId, setSelId] = useState<string | null>(list.find((c) => c.status === "en_cours")?.id ?? list[0]?.id ?? null);
  const sel = list.find((c) => c.id === selId) ?? null;
  const [edit, setEdit] = useState<CampaignInput | null>(null);
  const newCampaign = () => setEdit({ name: "", kind: "vaccination", place: "", startDate: today, vetId: user && opts.vets.some((v) => v.value === user.id) ? user.id : (opts.vets[0]?.value ?? ""), acts: STARTER.vaccination.map((a) => ({ ...a, id: uid("cact") })), note: "" });

  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb pageTitle="Campagnes" subtitle="Vaccination, déparasitage, stérilisation : saisie rapide sur le terrain et bilan" actions={<Button size="sm" onClick={newCampaign}>Nouvelle campagne</Button>} />
      {list.length === 0 ? (
        <ComponentCard title="Aucune campagne">
          <p className="text-sm text-gray-600 dark:text-gray-400">Créez une campagne avec ses actes et leurs prix ; chaque animal se saisit ensuite en quelques secondes, même si le client n&apos;a pas de fiche.</p>
          <Button size="sm" onClick={newCampaign}>Créer la première campagne</Button>
        </ComponentCard>
      ) : (
        <>
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
            {list.map((c) => {
              const s = campaignStats(db, c.id);
              return (
                <button key={c.id} type="button" onClick={() => setSelId(c.id)} className={cn("min-w-56 shrink-0 rounded-2xl border p-3 text-start", c.id === selId ? "border-brand-500 bg-brand-25 dark:bg-brand-500/10" : "border-gray-200 bg-white hover:border-brand-300 dark:border-gray-800 dark:bg-white/3")}>
                  <span className="block text-sm font-semibold text-gray-900 dark:text-white">{c.name}</span>
                  <span className="block text-theme-xs text-gray-500">{c.code} · {formatDate(c.startDate)}{c.place ? ` · ${c.place}` : ""}</span>
                  <span className="mt-1 block text-theme-xs text-gray-600 dark:text-gray-400">{s.animals} animal(aux) · {s.clients} client(s){c.status === "terminee" ? " · clôturée" : ""}</span>
                </button>
              );
            })}
          </div>
          {sel && <CampaignView c={sel} fig={fig} onEdit={() => setEdit({ id: sel.id, name: sel.name, kind: sel.kind, place: sel.place, startDate: sel.startDate, endDate: sel.endDate, vetId: sel.vetId, acts: sel.acts, note: sel.note })} />}
        </>
      )}
      <CampaignModal value={edit} onChange={setEdit} onSaved={(id) => { setSelId(id); setEdit(null); }} vets={opts.vets} run={run} />
    </div>
  );
}

function CampaignModal({ value: v, onChange, onSaved, vets, run }: { value: CampaignInput | null; onChange: (v: CampaignInput | null) => void; onSaved: (id: string) => void; vets: { value: string; label: string }[]; run: ReturnType<typeof useDemo>["run"] }) {
  if (!v) return null;
  const setAct = (i: number, patch: Partial<CampaignAct>) => onChange({ ...v, acts: v.acts.map((a, j) => (j === i ? { ...a, ...patch } : a)) });
  return (
    <Modal isOpen onClose={() => onChange(null)} className="max-w-2xl p-6">
      <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">{v.id ? "Modifier la campagne" : "Nouvelle campagne"}</h3>
      <div className="mt-4 max-h-[70vh] space-y-4 overflow-y-auto pe-1">
        <FormGrid>
          <TextField label="Nom" required value={v.name} onChange={(name) => onChange({ ...v, name })} placeholder="Ex. Vaccination antirabique du quartier" />
          <SelectField label="Type" value={v.kind} onChange={(k) => onChange({ ...v, kind: k as Campaign["kind"], acts: v.id || v.acts.some((a) => a.price > 0) ? v.acts : STARTER[k as Campaign["kind"]].map((a) => ({ ...a, id: uid("cact") })) })} options={KINDS} />
          <TextField label="Lieu" value={v.place} onChange={(place) => onChange({ ...v, place })} placeholder="Ex. Place du marché" />
          <SelectField label="Vétérinaire responsable" required value={v.vetId} onChange={(vetId) => onChange({ ...v, vetId })} options={vets} />
          <TextField label="Début" type="date" value={v.startDate} onChange={(startDate) => onChange({ ...v, startDate })} />
          <TextField label="Fin (facultatif)" type="date" value={v.endDate ?? ""} onChange={(endDate) => onChange({ ...v, endDate: endDate || undefined })} />
        </FormGrid>
        <div>
          <p className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">Actes et prix de la campagne</p>
          <div className="space-y-2">
            {v.acts.map((a, i) => (
              <div key={a.id} className="grid grid-cols-2 items-end gap-2 rounded-xl border border-gray-200 p-2.5 sm:grid-cols-[1fr_7rem_6rem_auto_auto] dark:border-gray-800">
                <TextField label="Acte" value={a.label} onChange={(label) => setAct(i, { label })} className="col-span-2 sm:col-span-1" />
                <NumberField label="Prix" suffix="F" value={a.price} onChange={(price) => setAct(i, { price })} min={0} step={500} />
                <NumberField label="Rappel" suffix="j" value={a.nextDueDays ?? NaN} onChange={(n) => setAct(i, { nextDueDays: Number.isFinite(n) && n > 0 ? n : undefined })} min={0} />
                <CheckField label="Vaccin" checked={!!a.vaccine} onChange={(x) => setAct(i, { vaccine: x })} />
                <button type="button" onClick={() => onChange({ ...v, acts: v.acts.filter((_, j) => j !== i) })} className="mb-2 text-theme-xs text-error-600">Retirer</button>
              </div>
            ))}
          </div>
          <Button size="xs" variant="soft" className="mt-2" onClick={() => onChange({ ...v, acts: [...v.acts, { id: uid("cact"), label: "", price: 0 }] })}>Ajouter un acte</Button>
          <p className="mt-1 text-[11px] text-gray-500">Mettez vos propres prix. « Rappel » inscrit la date du prochain rappel au carnet de l&apos;animal.</p>
        </div>
        <TextAreaField label="Note (facultatif)" value={v.note ?? ""} onChange={(note) => onChange({ ...v, note })} rows={2} />
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <Button size="sm" variant="outline" onClick={() => onChange(null)}>Annuler</Button>
        <Button size="sm" onClick={() => { const r = run(saveCampaign, v); if (r.ok && r.data) onSaved(r.data); }}>Enregistrer</Button>
      </div>
    </Modal>
  );
}

function CampaignView({ c, fig, onEdit }: { c: Campaign; fig: boolean; onEdit: () => void }) {
  const { db, run } = useDemo();
  const opts = useOptions();
  const s = campaignStats(db, c.id);
  const blank = (): EntryForm => ({ mode: "nouveau", patientId: "", clientId: "", owner: "", phone: "", city: c.place, pet: "", species: "Chien", sex: "inconnu", age: 0, weight: NaN, acts: Object.fromEntries(c.acts.map((a, i) => [a.id, i === 0 ? a.price : null])), paid: c.acts[0]?.price ?? 0, method: "especes", note: "", heard: "", extras: [], prods: [], quick: { reason: "", findings: "", discussion: "" } });
  const [f, setF] = useState<EntryForm>(blank);
  const actsTotal = Object.values(f.acts).reduce<number>((t, p) => t + (p ?? 0), 0);
  const extrasTotal = f.extras.reduce((t, a) => t + (a.qty || 0) * (a.unitPrice || 0), 0);
  const prodsTotal = f.prods.reduce((t, x) => t + (x.qty || 0) * (x.unitPrice || 0), 0);
  const total = actsTotal + extrasTotal + prodsTotal;
  const [last, setLast] = useState<{ consultationId: string; name: string } | null>(null);
  const [quickOpen, setQuickOpen] = useState(false);
  const withTotal = (g: EntryForm): EntryForm => {
    const t = Object.values(g.acts).reduce<number>((x, p) => x + (p ?? 0), 0) + g.extras.reduce((x, a) => x + (a.qty || 0) * (a.unitPrice || 0), 0) + g.prods.reduce((x, a) => x + (a.qty || 0) * (a.unitPrice || 0), 0);
    return { ...g, paid: t };
  };
  const sellable = useMemo(() => db.products.filter((p) => p.status === "actif" && (p.salePrice ?? 0) > 0).sort((a, b) => a.name.localeCompare(b.name)), [db.products]);
  const chosen = Object.entries(f.acts).filter(([, p]) => p !== null);
  const whoOk = f.mode === "existant" ? !!f.patientId : !!f.owner.trim() && f.phone.replace(/\D/g, "").length >= 8 && !!f.pet.trim();
  const accounts = useMemo(() => db.accounts.filter((a) => a.type === (f.method === "especes" ? "caisse" : f.method === "mobile_money" ? "mobile_money" : "banque")), [db.accounts, f.method]);
  const toggleAct = (a: CampaignAct) => {
    const acts = { ...f.acts, [a.id]: f.acts[a.id] === null || f.acts[a.id] === undefined ? a.price : null };
    setF(withTotal({ ...f, acts }));
  };
  const save = () => {
    const r = run(campaignEntry, {
      campaignId: c.id,
      ...(f.mode === "existant"
        ? { patientId: f.patientId }
        : { register: { clientId: f.clientId || undefined, client: f.clientId ? undefined : { name: f.owner, phone: f.phone, city: f.city }, patient: { name: f.pet, species: f.species, sex: f.sex, ageYears: f.age || undefined } } }),
      acts: chosen.map(([actId, price]) => ({ actId, price: price ?? 0 })),
      paid: f.paid,
      method: f.method,
      accountId: accounts[0]?.id,
      note: f.note,
      weightKg: Number.isFinite(f.weight) ? f.weight : undefined,
      heardVia: f.heard || undefined,
      extraActs: f.extras.filter((a) => a.label.trim()),
      products: f.prods.filter((x) => x.productId && x.qty > 0),
      quick: f.quick.reason || f.quick.findings || f.quick.discussion ? f.quick : undefined,
    });
    if (r.ok && r.data) {
      setLast({ consultationId: r.data.consultationId, name: r.db?.patients.find((p) => p.id === r.data!.patientId)?.name ?? "l'animal" });
      setF(blank());
      setQuickOpen(false);
    }
  };
  const recent = s.consultations.slice(0, 30);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{c.name}</h2>
          <p className="text-theme-sm text-gray-500">{c.code} · {KINDS.find((k) => k.value === c.kind)?.label} · {formatDate(c.startDate)}{c.endDate ? ` → ${formatDate(c.endDate)}` : ""}{c.place ? ` · ${c.place}` : ""} · responsable {db.users.find((u) => u.id === c.vetId)?.name}</p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={onEdit}>Modifier</Button>
          <Button size="sm" variant="outline" onClick={() => run(closeCampaign, { id: c.id, reopen: c.status === "terminee" })}>{c.status === "terminee" ? "Rouvrir" : "Clôturer"}</Button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Animaux" value={String(s.animals)} icon={<PawIcon />} hint={`${s.entries} saisie(s)`} />
        <StatCard label="Clients" value={String(s.clients)} icon={<UserIcon />} hint={`dont ${s.newClients} nouveau(x)`} tone="tertiary" />
        {fig && <StatCard label="Facturé" value={formatXOF(s.billed)} icon={<CalenderIcon />} tone="warning" />}
        {fig && <StatCard label="Encaissé" value={formatXOF(s.cashed)} icon={<WalletIcon />} tone="secondary" hint={s.billed > s.cashed ? `reste ${formatXOF(s.billed - s.cashed)}` : undefined} />}
      </div>
      {!fig && <FiguresHiddenNote what="Les montants de la campagne" />}
      {fig && <CampaignEconomicsCard c={c} />}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5 xl:gap-6">
        {c.status === "en_cours" && (
          <ComponentCard title="Saisie rapide" desc="Un animal à la fois ; la fiche se complète plus tard" className="xl:col-span-3">
            <div role="tablist" className="flex gap-1 rounded-full bg-gray-100 p-1 dark:bg-white/5">
              {(["nouveau", "existant"] as const).map((m) => (
                <button key={m} type="button" role="tab" aria-selected={f.mode === m} onClick={() => setF({ ...f, mode: m })} className={cn("flex-1 rounded-full px-3 py-1.5 text-theme-sm font-medium", f.mode === m ? "bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white" : "text-gray-500")}>
                  {m === "nouveau" ? "Nouvel animal" : "Animal déjà enregistré"}
                </button>
              ))}
            </div>
            {f.mode === "existant" ? (
              <SelectField label="Animal" required value={f.patientId} onChange={(patientId) => setF({ ...f, patientId })} options={opts.patientsOf()} placeholder="Nom de l'animal ou du propriétaire" />
            ) : (
              <FormGrid>
                <SelectField label="Propriétaire déjà client ?" value={f.clientId} onChange={(clientId) => setF({ ...f, clientId })} options={opts.clients} allowEmpty placeholder="Non, nouveau client" className="sm:col-span-2" />
                {!f.clientId && (
                  <>
                    <TextField label="Propriétaire" required value={f.owner} onChange={(owner) => setF({ ...f, owner })} />
                    <TextField label="Téléphone" required value={f.phone} onChange={(phone) => setF({ ...f, phone })} placeholder="07 00 00 00 00" />
                  </>
                )}
                <TextField label="Nom de l'animal" required value={f.pet} onChange={(pet) => setF({ ...f, pet })} />
                <SelectField label="Espèce" value={f.species} onChange={(species) => setF({ ...f, species })} options={SPECIES.map((x) => ({ value: x, label: x }))} />
                <SelectField label="Sexe" value={f.sex} onChange={(x) => setF({ ...f, sex: x as Patient["sex"] })} options={optionsOf("sex")} />
                <NumberField label="Âge approximatif" suffix="ans" value={f.age} onChange={(age) => setF({ ...f, age })} min={0} step={0.5} />
              </FormGrid>
            )}
            <div>
              <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-300">Comment avez-vous connu la campagne ?</p>
              <div className="flex flex-wrap gap-1.5">
                {CAMPAIGN_HEARD.map((h) => (
                  <button key={h} type="button" aria-pressed={f.heard === h} onClick={() => setF({ ...f, heard: f.heard === h ? "" : h })} className={cn("rounded-full border px-2.5 py-1 text-theme-xs font-medium", f.heard === h ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" : "border-gray-200 text-gray-600 dark:border-gray-700 dark:text-gray-400")}>
                    {h}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-300">Actes faits</p>
              <div className="flex flex-wrap gap-1.5">
                {c.acts.map((a) => {
                  const on = f.acts[a.id] !== null && f.acts[a.id] !== undefined;
                  return (
                    <button key={a.id} type="button" aria-pressed={on} onClick={() => toggleAct(a)} className={cn("rounded-full border px-3 py-1.5 text-theme-sm font-medium", on ? "border-brand-500 bg-brand-500 text-white" : "border-gray-200 text-gray-600 dark:border-gray-700 dark:text-gray-400")}>
                      {a.label}{fig ? ` · ${formatXOF(a.price)}` : ""}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="space-y-2 rounded-xl border border-gray-200 p-3 dark:border-gray-800">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Soins ou actes en plus</p>
              {f.extras.map((a, i) => (
                <div key={i} className="grid grid-cols-[1fr_4.5rem_8.5rem_auto] items-end gap-2">
                  <TextField label="Soin ou acte" value={a.label} onChange={(label) => setF(withTotal({ ...f, extras: f.extras.map((x, j) => (j === i ? { ...x, label } : x)) }))} placeholder="Ex. soin de plaie" />
                  <NumberField label="Qté" value={a.qty} onChange={(qty) => setF(withTotal({ ...f, extras: f.extras.map((x, j) => (j === i ? { ...x, qty } : x)) }))} min={1} />
                  <NumberField label="Prix" suffix="F" value={a.unitPrice} onChange={(unitPrice) => setF(withTotal({ ...f, extras: f.extras.map((x, j) => (j === i ? { ...x, unitPrice } : x)) }))} min={0} step={500} />
                  <button type="button" aria-label="Retirer ce soin" onClick={() => setF(withTotal({ ...f, extras: f.extras.filter((_, j) => j !== i) }))} className="mb-2.5 text-theme-xs text-error-600">Retirer</button>
                </div>
              ))}
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Produits vendus sur place</p>
              {f.prods.map((x, i) => (
                <div key={i} className="grid grid-cols-[1fr_4.5rem_8.5rem_auto] items-end gap-2">
                  <SelectField label="Produit" value={x.productId} onChange={(productId) => setF(withTotal({ ...f, prods: f.prods.map((y, j) => (j === i ? { ...y, productId, unitPrice: sellable.find((p) => p.id === productId)?.salePrice ?? y.unitPrice } : y)) }))} options={sellable.map((p) => ({ value: p.id, label: p.name }))} placeholder="Choisir" />
                  <NumberField label="Qté" value={x.qty} onChange={(qty) => setF(withTotal({ ...f, prods: f.prods.map((y, j) => (j === i ? { ...y, qty } : y)) }))} min={1} />
                  <NumberField label="Prix" suffix="F" value={x.unitPrice} onChange={(unitPrice) => setF(withTotal({ ...f, prods: f.prods.map((y, j) => (j === i ? { ...y, unitPrice } : y)) }))} min={0} step={100} />
                  <button type="button" aria-label="Retirer ce produit" onClick={() => setF(withTotal({ ...f, prods: f.prods.filter((_, j) => j !== i) }))} className="mb-2.5 text-theme-xs text-error-600">Retirer</button>
                </div>
              ))}
              <div className="flex flex-wrap gap-2">
                <Button size="xs" variant="outline" onClick={() => setF({ ...f, extras: [...f.extras, { label: "", qty: 1, unitPrice: 0 }] })}>+ Soin ou acte</Button>
                <Button size="xs" variant="outline" onClick={() => setF({ ...f, prods: [...f.prods, { productId: "", qty: 1, unitPrice: 0 }] })}>+ Produit vendu</Button>
              </div>
              {(extrasTotal > 0 || prodsTotal > 0) && <p className="text-theme-xs text-gray-500">Actes de campagne {formatXOF(actsTotal)} · soins en plus {formatXOF(extrasTotal)} · produits {formatXOF(prodsTotal)} (facture de vente à part, le stock sort)</p>}
            </div>
            <div className="rounded-xl border border-gray-200 dark:border-gray-800">
              <button type="button" aria-expanded={quickOpen} onClick={() => setQuickOpen(!quickOpen)} className="flex w-full items-center justify-between px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                Consultation rapide (facultatif)
                <span className="text-theme-xs text-gray-500">{quickOpen ? "Masquer" : f.quick.reason || f.quick.findings ? "Remplie" : "Ouvrir"}</span>
              </button>
              {quickOpen && (
                <div className="space-y-2 px-3 pb-3">
                  <div><TextField label="Motif" value={f.quick.reason} onChange={(reason) => setF({ ...f, quick: { ...f.quick, reason } })} /><QuickChips kind="motif" value={f.quick.reason} onChange={(reason) => setF({ ...f, quick: { ...f.quick, reason } })} /></div>
                  <div><TextField label="Ce qui est observé" value={f.quick.findings} onChange={(findings) => setF({ ...f, quick: { ...f.quick, findings } })} /><QuickChips kind="constat" value={f.quick.findings} onChange={(findings) => setF({ ...f, quick: { ...f.quick, findings } })} /></div>
                  <div><TextField label="Échange avec le propriétaire" value={f.quick.discussion} onChange={(discussion) => setF({ ...f, quick: { ...f.quick, discussion } })} /><QuickChips kind="discussion" value={f.quick.discussion} onChange={(discussion) => setF({ ...f, quick: { ...f.quick, discussion } })} /></div>
                  <p className="text-theme-xs text-gray-500">Pour aller plus loin (examen complet, ordonnance), ouvrez la consultation après l&apos;enregistrement.</p>
                </div>
              )}
            </div>
            <FormGrid cols={3}>
              <NumberField label="Payé maintenant" suffix="F" value={f.paid} onChange={(paid) => setF({ ...f, paid: Number.isFinite(paid) ? paid : 0 })} min={0} step={500} hint={total ? `Total : ${formatXOF(total)}` : undefined} />
              <SelectField label="Moyen" value={f.method} onChange={(m) => setF({ ...f, method: m as PaymentMethod })} options={[{ value: "especes", label: "Espèces" }, { value: "mobile_money", label: "Mobile Money" }]} />
              <NumberField label="Poids (facultatif)" suffix="kg" value={f.weight} onChange={(weight) => setF({ ...f, weight })} min={0} step={0.1} />
            </FormGrid>
            <TextField label="Note (facultatif)" value={f.note} onChange={(note) => setF({ ...f, note })} placeholder="Ex. bon état général, puces visibles" />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-theme-xs text-gray-500">Consultation de campagne, carnet de vaccination, facture et encaissement créés d&apos;un coup.</p>
              <Button size="sm" disabled={!whoOk || (chosen.length === 0 && !f.extras.some((a) => a.label.trim()) && !f.prods.some((x) => x.productId))} onClick={save}>Enregistrer l&apos;animal</Button>
            </div>
            {last && (
              <p className="flex flex-wrap items-center gap-2 rounded-lg bg-success-50 px-3 py-2 text-theme-xs text-success-800 dark:bg-success-500/10 dark:text-success-300">
                {last.name} enregistré.
                <Link href={`/consultations/${last.consultationId}`} className="font-medium underline">Ouvrir la consultation pour la compléter</Link>
              </p>
            )}
          </ComponentCard>
        )}
        <ComponentCard title={`Animaux saisis (${s.entries})`} className={c.status === "en_cours" ? "xl:col-span-2" : "xl:col-span-5"} desc={s.incomplete ? `${s.incomplete} fiche(s) à compléter` : undefined}>
          {s.acts.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {s.acts.map((a) => <span key={a.label} className="rounded-full bg-gray-100 px-2.5 py-1 text-theme-xs text-gray-700 dark:bg-white/10 dark:text-gray-300">{a.label} × {a.n}{fig ? ` · ${formatXOF(a.amount)}` : ""}</span>)}
            </div>
          )}
          {recent.length === 0 ? (
            <p className="text-sm text-gray-500">Aucun animal saisi pour l&apos;instant.</p>
          ) : (
            <ul className="divide-y divide-gray-100 dark:divide-gray-800">
              {recent.map((x) => {
                const p = db.patients.find((y) => y.id === x.patientId);
                const cl = db.clients.find((y) => y.id === x.clientId);
                return (
                  <li key={x.id} className="py-2">
                    <Link href={`/consultations/${x.id}`} className="text-sm font-medium text-gray-900 hover:underline dark:text-white">{p?.name ?? "?"} · {cl?.name ?? "?"}</Link>
                    <span className="block text-theme-xs text-gray-500">{formatDateTime(x.date)} · {x.acts.map((a) => a.label).join(", ")}</span>
                    {(p?.incomplete || cl?.incomplete) && (
                      <span className="mt-0.5 flex flex-wrap gap-2 text-theme-xs">
                        {cl?.incomplete && <Link href={`/clients/${cl.id}/modifier`} className="text-warning-700 hover:underline dark:text-warning-300">Compléter le client</Link>}
                        {p?.incomplete && <Link href={`/patients/${p.id}`} className="text-warning-700 hover:underline dark:text-warning-300">Compléter l&apos;animal</Link>}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </ComponentCard>
      </div>
    </div>
  );
}

/** Bilan économique : recettes, dépenses rattachées, coût des produits, marge, puis effet dans le temps (clients revenus). */
function CampaignEconomicsCard({ c }: { c: Campaign }) {
  const { db, today } = useDemo();
  const [spend, setSpend] = useState(false);
  const e = useMemo(() => campaignEconomics(db, c.id, today), [db, c.id, today]);
  const max = Math.max(1, ...e.windows.map((w) => w.revenue));
  return (
    <ComponentCard
      title="Bilan économique"
      desc="Ce que la campagne a rapporté et coûté, puis ce que ses clients ont dépensé ensuite au cabinet (hors campagne)"
      actions={<Button size="xs" variant="outline" onClick={() => setSpend(true)}>+ Dépenses de la campagne</Button>}
    >
      <div className="grid gap-5 lg:grid-cols-2" data-testid="campaign-economics">
        <dl className="space-y-1.5 text-sm">
          <div className="flex justify-between"><dt className="text-gray-600 dark:text-gray-400">Recettes de la campagne (facturé)</dt><dd className="font-medium tabular-nums">{formatXOF(e.billed)}</dd></div>
          <div className="flex justify-between"><dt className="text-gray-600 dark:text-gray-400">− Dépenses rattachées ({e.expenses.length})</dt><dd className="tabular-nums">{formatXOF(e.spent)}</dd></div>
          <div className="flex justify-between"><dt className="text-gray-600 dark:text-gray-400">− Coût d&apos;achat des produits vendus</dt><dd className="tabular-nums">{formatXOF(e.productCost)}</dd></div>
          <div className="flex justify-between border-t border-gray-200 pt-1.5 dark:border-gray-700"><dt className="font-semibold">Marge de la campagne</dt><dd className={cn("font-semibold tabular-nums", e.margin < 0 ? "text-error-600" : "text-success-600")}>{formatXOF(e.margin)}</dd></div>
          <div className="flex justify-between text-theme-xs text-gray-500"><dt>Recette par animal · coût par animal</dt><dd className="tabular-nums">{formatXOF(e.perAnimal)} · {formatXOF(e.costPerAnimal)}</dd></div>
          {e.expenses.length > 0 && (
            <ul className="mt-2 space-y-0.5 text-theme-xs text-gray-500">
              {e.expenses.slice(0, 6).map((x) => <li key={x.id} className="flex justify-between"><span>{x.label}</span><span className="tabular-nums">{formatXOF(x.amount)}</span></li>)}
            </ul>
          )}
        </dl>
        <div>
          <p className="text-sm font-medium text-gray-800 dark:text-white/90">Effet dans le temps</p>
          <p className="mb-2 text-theme-xs text-gray-500">{e.clients} client{e.clients > 1 ? "s" : ""} touché{e.clients > 1 ? "s" : ""}, dont {e.newClients} nouveau{e.newClients > 1 ? "x" : ""} ({e.newClientsBack} revenu{e.newClientsBack > 1 ? "s" : ""} depuis). Achats comptés après le {formatDate(e.since)}.</p>
          <ul className="space-y-2">
            {e.windows.map((w) => (
              <li key={w.days}>
                <div className="flex justify-between text-theme-xs">
                  <span>{w.days} jours après{!w.complete ? " (en cours)" : ""}</span>
                  <span className="tabular-nums"><strong>{formatXOF(w.revenue)}</strong> · {w.buyers} client{w.buyers > 1 ? "s" : ""} revenu{w.buyers > 1 ? "s" : ""}</span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-gray-100 dark:bg-white/5"><div className="h-2 rounded-full bg-brand-500" style={{ width: `${(w.revenue / max) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm">Marge + recettes induites sur 180 jours : <strong className={cn("tabular-nums", e.total180 < 0 ? "text-error-600" : "text-success-600")}>{formatXOF(e.total180)}</strong></p>
        </div>
      </div>
      <QuickExpenseModal isOpen={spend} onClose={() => setSpend(false)} campaignId={c.id} />
    </ComponentCard>
  );
}
