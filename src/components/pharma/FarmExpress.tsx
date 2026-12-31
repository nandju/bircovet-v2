"use client";

import { packContent as contentOf } from "@/lib/pharma/waterDose";
import { targets, waitText } from "@/lib/waiting";
import AppModal from "@/components/common/AppModal";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Panel from "@/components/common/Panel";
import MobileOperatorPicker from "@/components/finances/MobileOperatorPicker";
import PaymentModal from "@/components/finances/PaymentModal";
import { NumberField, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import { OrderPrint } from "@/components/prescriptions/OrderSheet";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useOptions } from "@/hooks/useOptions";
import { Link } from "@/i18n/navigation";
import { clientName, invoiceBalance, invoiceTotal, productStock } from "@/lib/calc";
import { phoneKey } from "@/lib/clientActivity";
import { injectionPrice } from "@/lib/clinicUse";
import { FARM_SPECIES, farmVisitsTodo, farmVisitText, unitContent, workName, WORK_LABEL, type FarmWorkKind } from "@/lib/farmExpress";
import { speciesOf } from "@/lib/farmProfile";
import { waNumber } from "@/lib/followup";
import { addDays, formatDate, formatXOF, uid } from "@/lib/format";
import { herdGroups } from "@/lib/herd";
import { waText } from "@/lib/humanText";
import { signed } from "@/lib/messageSignature";
import { baseRole } from "@/lib/permissions";
import { currentHeadcount } from "@/lib/services/farmsService";
import { completeFarmVisit, farmExpress } from "@/lib/services/farmExpressService";
import { groupTotals } from "@/lib/services/vaccinationService";
import type { DemoDB, Farm, FarmVisit, MobileOperator, PaymentMethod, Product } from "@/lib/types";
import { cn } from "@/utils";
import { useState, type ReactNode } from "react";
import DoseQuick from "./DoseQuick";
import { ExpressBasket, ExpressRxPanel, rxOf, type Outside, type Row } from "./ExpressBasket";

type Group = { id: string; label: string; count: number; dose: number };
type Work = { id: string; kind: FarmWorkKind; productId: string; label: string; own: boolean; unit: string; perUnit: number; groups: Group[]; units: number; price: number; route: string; /** Dans l'eau de boisson : quantité totale de produit, durée, phrase du compte rendu. */ water?: { total: number; days: number; text: string } };
const PAY: { value: PaymentMethod; label: string }[] = [{ value: "especes", label: "Espèces" }, { value: "mobile_money", label: "Mobile Money" }, { value: "carte", label: "Carte" }];
const h3 = "text-base font-semibold text-gray-900 dark:text-white";
const pill = (on: boolean) => cn("min-h-11 rounded-full border px-4 text-sm font-medium", on ? "border-brand-500 bg-brand-500 text-white" : "border-gray-300 text-gray-800 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-white/5");
const fr = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
const linkBtn = "inline-flex min-h-10 items-center rounded-xl border border-gray-300 bg-white px-3 text-sm font-medium text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200";

/** Dernier prix par animal pratiqué pour ce soin, s'il a déjà été facturé. */
const lastPrice = (db: DemoDB, kind: FarmWorkKind, name: string) => { for (const i of db.invoices) if (i.kind === "facture" && i.status !== "annulee") for (const l of i.lines) if (l.label.startsWith(workName(kind, name))) return l.unitPrice; return NaN; };
const lastTransport = (db: DemoDB, clientId?: string) => { if (!clientId) return NaN; for (const i of db.invoices) if (i.clientId === clientId) for (const l of i.lines) if (/^transport/i.test(l.label)) return l.unitPrice; return NaN; };

/** v139 : à la ferme, on note vite ce qui est fait et laissé ; facture, stock et ordonnance suivent. Le compte rendu se finit après. */
export default function FarmExpress({ modes, farm: startFarm }: { modes: ReactNode; farm?: string }) {
  const { db, run, user, can, today, establishment } = useDemo();
  const opts = useOptions();
  const vet = ["dg", "vet"].includes(baseRole(user?.roleId) ?? "");
  const farms = db.farms.filter((f) => f.status === "actif");
  const first = farms.find((f) => f.id === startFarm);
  const [known, setKnown] = useState(farms.length > 0);
  const [farmId, setFarmId] = useState(first?.id ?? "");
  const [who, setWho] = useState({ name: "", phone: "", place: "" });
  const start = first ? herdGroups(first)[0] : undefined;
  const [species, setSpecies] = useState(start?.species ?? "");
  const [count, setCount] = useState(start?.total || NaN);
  const [lotId, setLotId] = useState("");
  const [reason, setReason] = useState("");
  const [ref, setRef] = useState("");
  const [vetId, setVetId] = useState(vet && user ? user.id : opts.vets.length === 1 ? opts.vets[0]!.value : "");
  const [works, setWorks] = useState<Work[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [outside, setOutside] = useState<Outside[]>([]);
  const [note, setNote] = useState("");
  const [kg, setKg] = useState<number>();
  const [transport, setTransport] = useState(NaN);
  const [method, setMethod] = useState<PaymentMethod>("especes");
  const [operator, setOperator] = useState<MobileOperator>();
  const [received, setReceived] = useState(NaN);
  const [promisedOn, setPromised] = useState("");
  const [opKey, setOpKey] = useState(() => uid("fx"));
  const [done, setDone] = useState<{ farmId: string; visitId: string; invoiceId: string; orderId?: string } | null>(null);
  const [print, setPrint] = useState("");
  const [payInv, setPayInv] = useState("");
  const [edit, setEdit] = useState<{ farm: Farm; visit: FarmVisit } | null>(null);

  const farm = known ? farms.find((f) => f.id === farmId) : undefined;
  const groups = farm ? herdGroups(farm) : [];
  const phoneOk = who.phone.replace(/\D/g, "").length >= 8;
  const sameClient = !known && phoneOk ? db.clients.find((c) => !c.isWalkIn && phoneKey(c.phone) === phoneKey(who.phone)) : undefined;
  const sameFarms = sameClient ? farms.filter((f) => f.clientId === sameClient.id) : [];
  const stock = (id: string) => (establishment ? productStock(db, id, establishment.id, today) : 0);
  const chooseFarm = (id: string) => { const g = herdGroups(farms.find((f) => f.id === id)!)[0]; setKnown(true); setFarmId(id); setLotId(""); setSpecies(g?.species ?? ""); setCount(g?.total || NaN); };
  const heads = (n: number) => { const old = count; setCount(n); setWorks((l) => l.map((w) => (w.groups.length === 1 && (w.groups[0]!.count === old || !Number.isFinite(w.groups[0]!.count)) ? { ...w, groups: [{ ...w.groups[0]!, count: n }] } : w))); };

  const products = (kind: FarmWorkKind): Product[] => {
    // D'abord les produits prévus pour l'espèce, puis sans indication, enfin ceux d'une autre espèce (signalés).
    const rank = (p: Product) => { const t = targets(p, species); return t ? 0 : t === undefined ? 1 : 2; };
    return db.products.filter((p) => p.status === "actif" && !p.deleted && (kind === "vaccination" ? p.category === "vaccin" : kind === "deparasitage" ? p.category === "antiparasitaire" : !p.nutrition && !["vaccin", "aliment", "consommable", "materiel"].includes(p.category))).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, "fr"));
  };
  const patch = (id: string, x: Partial<Work>) => setWorks((l) => l.map((w) => (w.id === id ? { ...w, ...x } : w)));
  const setG = (w: Work, id: string, x: Partial<Group>) => patch(w.id, { groups: w.groups.map((g) => (g.id === id ? { ...g, ...x } : g)), units: NaN });
  const addWork = (kind: FarmWorkKind) => setWorks((l) => [...l, { id: uid("fw"), kind, productId: "", label: "", own: false, unit: "ml", perUnit: NaN, groups: [{ id: uid("g"), label: "", count, dose: NaN }], units: NaN, price: NaN, route: "" }]);
  const pickProduct = (w: Work, id: string) => {
    const p = db.products.find((x) => x.id === id);
    if (!p) return;
    const c = unitContent(p), saved = db.settings.groupDoses?.[id], name = p.brandName ?? p.name, last = lastPrice(db, w.kind, name);
    const groups = w.groups.length === 1 ? [{ ...w.groups[0]!, dose: c.unit === "dose" ? 1 : saved?.length === 1 ? saved[0]!.dose : NaN }] : w.groups.map((g) => ({ ...g, dose: c.unit === "dose" ? 1 : saved?.find((s) => s.label.toLowerCase() === g.label.toLowerCase())?.dose ?? NaN }));
    patch(w.id, { water: undefined, productId: id, unit: c.unit, perUnit: c.qty, units: NaN, groups, price: Number.isFinite(last) ? last : p.clinicUse?.speciesPrices.length ? injectionPrice(p.clinicUse, species, 1) : NaN });
  };
  /** Dans l'eau : la quantité par animal se déduit du total versé. */
  const gs = (w: Work) => { const n = w.groups.reduce((s, g) => s + (g.count || 0), 0); return w.water && n > 0 ? w.groups.map((g) => ({ ...g, dose: w.water!.total / n })) : w.groups; };
  const calc = (w: Work) => { const t = groupTotals(gs(w).map((g) => ({ ...g, count: g.count || 0, dose: g.dose || 0 })), Number.isFinite(w.perUnit) ? w.perUnit : undefined); return { ...t, open: w.own ? 0 : Number.isFinite(w.units) ? w.units : t.units ?? NaN }; };

  const [taxIds] = useState<string[]>(() => db.settings.tax?.defaultIds ?? []);
  const taxes = (db.settings.tax?.taxes ?? []).filter((t) => taxIds.includes(t.id));
  const line = (id: string, label: string, qty: number, unitPrice: number) => ({ id, label, kind: "service" as const, qty, unitPrice, discountPct: 0 });
  const total = invoiceTotal({ lines: [...works.map((w) => line(w.id, "", calc(w).heads, w.price || 0)), ...rows.map((r) => line(r.id, "", r.qty, r.price || 0)), line("t", "", 1, transport || 0)], taxes });
  const paid = Number.isFinite(received) ? received : total, rest = Math.max(0, total - paid), change = method === "especes" ? Math.max(0, paid - total) : 0;
  const account = db.accounts.find((a) => (method === "especes" ? a.type === "caisse" && a.establishmentId === establishment?.id : method === "mobile_money" ? a.type === "mobile_money" : a.type === "banque"));
  const noDose = rows.find((r) => r.kind === "produit" && r.onRx && !r.dose.trim());
  const rx = vet ? rxOf(rows, outside) : [];
  const badWork = works.map((w): string => {
    const t = calc(w), what = WORK_LABEL[w.kind];
    return !(w.own ? w.label.trim() : w.productId) ? `${what} : choisissez le produit.` : w.groups.some((g) => !(g.count > 0)) ? `${what} : écrivez le nombre d'animaux.` : gs(w).some((g) => !(g.dose > 0)) ? `${what} : écrivez la dose par animal.` : !w.own && !Number.isFinite(t.open) ? `${what} : écrivez le nombre de flacons ouverts.` : !w.own && t.open > stock(w.productId) ? `${what} : stock insuffisant.` : !w.own && t.open > 0 && w.perUnit > 0 && t.open * w.perUnit < t.qty - 1e-9 ? `${what} : pas assez de flacons pour cette dose.` : !(w.price >= 0) ? `${what} : écrivez le prix par animal (0 si offert).` : "";
  }).find(Boolean);
  const why = !can("encaissement", "create") ? "Votre profil ne peut pas encaisser."
    : known && !farm ? "Choisissez la ferme, ou « Nouvelle ferme »."
    : !known && !phoneOk ? "Écrivez le téléphone de l'éleveur."
    : !known && !sameClient && !who.name.trim() ? "Écrivez le nom de l'éleveur."
    : !species ? "Choisissez l'espèce." : !(count > 0) ? "Écrivez le nombre d'animaux."
    : !vetId ? "Choisissez le vétérinaire."
    : !works.length && !rows.length ? "Ajoutez un soin, un acte ou un produit."
    : badWork ? badWork
    : rows.some((r) => !r.label.trim() || !(r.qty > 0) || !(r.price >= 0)) ? "Vérifiez les quantités et les prix."
    : noDose ? `Écrivez la posologie de « ${noDose.label} », ou décochez « Sur l'ordonnance ».`
    : rx.some((r) => !r.dose.trim() || !(r.quantity > 0)) ? "Ordonnance : écrivez la posologie et la quantité de chaque médicament ajouté."
    : total <= 0 ? "Rien à facturer : écrivez au moins un prix."
    : method === "mobile_money" && paid > 0 && !operator ? "Choisissez l'opérateur Mobile Money." : !account ? "Aucun compte d'encaissement pour ce moyen de paiement." : "";
  const save = () => {
    const r = run(farmExpress, {
      farmId: farm?.id, owner: farm ? undefined : who, species, count, lotId: lotId || undefined, vetId, reason, ref,
      works: works.map((w) => ({ kind: w.kind, productId: w.own ? undefined : w.productId, label: w.label, water: w.water && { days: w.water.days, text: w.water.text }, groups: gs(w).map((g) => ({ label: g.label, count: g.count, dose: g.dose })), unit: w.unit, perUnit: Number.isFinite(w.perUnit) ? w.perUnit : undefined, units: calc(w).open || 0, pricePerHead: w.price, route: w.route || undefined })),
      acts: rows.filter((x) => x.kind === "acte").map((x) => ({ label: x.label, qty: x.qty, unitPrice: x.price, tariffId: x.refId, floorUnit: x.floor })),
      products: rows.filter((x) => x.kind === "produit").map((x) => ({ productId: x.refId!, qty: x.qty, unitPrice: x.price, discountPct: 0 })),
      transport: transport || 0, rx, rxNote: note, taxIds, dueDate: rest > 0 ? promisedOn || undefined : undefined, opKey,
      payment: { method, operator: method === "mobile_money" ? operator : undefined, accountId: account?.id ?? "", amount: Math.min(paid, total) },
    });
    if (!r.ok || !r.data) return;
    setDone(r.data); if (r.data.orderId) setPrint(r.data.orderId);
    setWorks([]); setRows([]); setOutside([]); setNote(""); setTransport(NaN); setReceived(NaN); setPromised(""); setReason(""); setRef(""); setKg(undefined); setWho({ name: "", phone: "", place: "" }); setFarmId(""); setLotId(""); setSpecies(""); setCount(NaN); setKnown(true); setOpKey(uid("fx"));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const todo = farmVisitsTodo(db);
  const dFarm = db.farms.find((f) => f.id === done?.farmId), dVisit = dFarm?.visits.find((v) => v.id === done?.visitId), dInv = db.invoices.find((i) => i.id === done?.invoiceId), dClient = db.clients.find((c) => c.id === dFarm?.clientId);
  const wa = dFarm && dVisit && dClient?.phone ? `https://wa.me/${waNumber(dClient.phoneCode, dClient.phone)}?text=${waText(signed(db, farmVisitText(db, dFarm, dVisit)))}` : "";
  const prev = lastTransport(db, farm?.clientId ?? sameClient?.id);

  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb pageTitle="Visite express de ferme" subtitle="Notez ce qui est fait et laissé, encaissez, imprimez l'ordonnance. Le compte rendu se termine plus tard" trail={[{ label: "Vente pharmacie", href: "/stock/vente" }]}
        actions={todo.length > 0 ? <a href="#visites-a-completer" className="inline-flex min-h-10 items-center rounded-xl border border-gray-300 px-3 text-sm font-medium hover:bg-gray-50 dark:border-gray-700">Visites à compléter ({todo.length})</a> : undefined} />
      {modes}

      {dFarm && dVisit && dInv && (
        <div data-testid="farm-done" className="flex flex-wrap items-center gap-3 rounded-2xl border border-success-300 bg-success-50 p-4 dark:border-success-800 dark:bg-success-500/10">
          <p className="min-w-0 flex-1 basis-60 text-sm text-success-900 dark:text-success-200"><strong>Visite enregistrée · {formatXOF(invoiceTotal(dInv))}</strong><span className="block">{dFarm.name} · {dInv.code}{invoiceBalance(db, dInv) > 0 ? ` · reste à payer ${formatXOF(invoiceBalance(db, dInv))}` : ""}</span></p>
          <div className="flex flex-wrap gap-2">
            {done?.orderId && <Button size="sm" onClick={() => setPrint(done.orderId!)}>Imprimer l&apos;ordonnance</Button>}
            <Link href={`/facturation/factures/${dInv.id}`} className={linkBtn}>Voir et imprimer la facture</Link>
            {wa && <a href={wa} target="_blank" rel="noreferrer" className={linkBtn}>Envoyer le résumé (WhatsApp)</a>}
            <Button size="sm" variant="outline" onClick={() => setEdit({ farm: dFarm, visit: dVisit })}>Compléter la visite</Button>
            <Button size="sm" variant="ghost" onClick={() => setDone(null)}>Fermer</Button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_23rem] xl:gap-6">
        <div className="space-y-4">
          <Panel>
            <section aria-label="La ferme" className="space-y-3 p-4 sm:p-5">
              <h3 className={h3}>1. La ferme</h3>
              <div className="flex flex-wrap gap-2" role="group">
                <button type="button" aria-pressed={known} className={pill(known)} onClick={() => setKnown(true)}>Ferme enregistrée</button>
                <button type="button" aria-pressed={!known} className={pill(!known)} onClick={() => { setKnown(false); setLotId(""); }}>Nouvelle ferme</button>
              </div>
              {known ? <SelectField label="Ferme" required value={farmId} onChange={chooseFarm} options={farms.map((f) => ({ value: f.id, label: `${f.name} · ${clientName(db, f.clientId)}` }))} placeholder="Nom de la ferme ou de l'éleveur" /> : (
                <>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <TextField label="Éleveur" required value={who.name} onChange={(name) => setWho({ ...who, name })} />
                    <TextField label="Téléphone" required type="tel" value={who.phone} onChange={(phone) => setWho({ ...who, phone })} />
                    <TextField label="Village ou lieu" value={who.place} onChange={(place) => setWho({ ...who, place })} />
                  </div>
                  {sameClient && <div className="space-y-2 rounded-xl bg-gray-50 p-3 text-sm dark:bg-white/5"><p>Ce numéro est celui de <strong>{sameClient.name}</strong>.{sameFarms.length ? " C'est cette ferme ?" : " La ferme sera à son nom."}</p><div className="flex flex-wrap gap-2">{sameFarms.map((f) => <button key={f.id} type="button" className={pill(false)} onClick={() => chooseFarm(f.id)}>{f.name}</button>)}</div></div>}
                </>
              )}
              {groups.length > 1 && <div className="flex flex-wrap gap-2" role="group" aria-label="Espèces de la ferme">{groups.map((g) => <button key={g.species} type="button" aria-pressed={species === g.species} className={pill(species === g.species)} onClick={() => { setSpecies(g.species); setLotId(""); heads(g.total || NaN); }}>{g.species} · {g.total}</button>)}</div>}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <SelectField label="Espèce" required value={species} onChange={(x) => { setSpecies(x); setLotId(""); }} options={[...new Set([...FARM_SPECIES, ...groups.map((g) => g.species)])].map((x) => ({ value: x, label: x }))} />
                <NumberField label="Nombre d'animaux" required min={1} value={count} onChange={heads} />
                {farm && farm.lots.some((l) => l.status === "actif" && speciesOf(l.species) === species) && <SelectField label="Bande ou lot" value={lotId} onChange={(x) => { setLotId(x); if (x) heads(currentHeadcount(farm, x) || NaN); }} options={farm.lots.filter((l) => l.status === "actif" && speciesOf(l.species) === species).map((l) => ({ value: l.id, label: l.name }))} allowEmpty placeholder="Tout le cheptel" />}
                <TextField label="Motif" value={reason} onChange={setReason} placeholder="Ex. : campagne PPR" />
                <TextField label="N° de la fiche papier" value={ref} onChange={setRef} />
                <SelectField label="Vétérinaire" required value={vetId} onChange={setVetId} options={opts.vets} />
              </div>
            </section>
          </Panel>

          <Panel>
            <section aria-label="Soins du troupeau" className="space-y-3 p-4 sm:p-5">
              <h3 className={h3}>2. Soins faits au troupeau</h3>
              {works.map((w) => {
                const p = db.products.find((x) => x.id === w.productId), t = calc(w), box = (p?.stockUnit ?? "flacon").toLowerCase(), wait = waitText(p, species, w.water && w.water.days > 1 ? addDays(today, w.water.days - 1) : today);
                return (
                  <div key={w.id} data-testid="farm-work" className="space-y-3 rounded-xl border border-gray-200 p-3 dark:border-gray-800">
                    <div className="flex items-center justify-between gap-2"><p className="font-medium text-gray-900 dark:text-white">{WORK_LABEL[w.kind]}</p><button type="button" className="min-h-9 px-2 text-theme-sm text-gray-600 hover:text-error-700 dark:text-gray-400" onClick={() => setWorks(works.filter((x) => x.id !== w.id))}>Retirer</button></div>
                    {w.own ? <TextField label="Produit de l'éleveur" required value={w.label} onChange={(label) => patch(w.id, { label })} /> : <SelectField label="Produit" required value={w.productId} onChange={(id) => pickProduct(w, id)} options={products(w.kind).map((x) => ({ value: x.id, label: `${x.brandName ?? x.name} · ${stock(x.id) > 0 ? `${stock(x.id)} en stock` : "rupture"}${targets(x, species) === false ? ` · prévu pour : ${x.targetSpecies}` : ""}` }))} />}
                    <label className="flex min-h-10 w-fit items-center gap-2 text-sm"><input type="checkbox" className="size-5 accent-brand-500" checked={w.own} onChange={(x) => patch(w.id, { own: x.target.checked, water: undefined, productId: "", units: NaN, perUnit: NaN })} />Produit fourni par l&apos;éleveur</label>
                    {p && w.unit !== "dose" && w.groups.length === 1 && <DoseQuick productId={p.id} species={species} kg={kg} onKg={setKg} heads={count} onApply={(d) => {
                      if (d.water) return patch(w.id, { water: { total: d.water.total, days: d.water.days, text: `dans l'eau de boisson : ${d.text}${d.duration ? `, pendant ${d.duration}` : ""}` }, unit: d.unit.toLowerCase() === w.unit.toLowerCase() ? w.unit : d.unit, perUnit: d.unit.toLowerCase() === w.unit.toLowerCase() ? w.perUnit : d.water.packs ? contentOf(p, d.unit) : NaN, units: NaN, route: "Eau de boisson" });
                      if (d.qty > 0 && d.unit.toLowerCase() === w.unit.toLowerCase()) setG(w, w.groups[0]!.id, { dose: d.qty }); }} />}
                    {w.water && <p data-testid="work-water" className="text-sm text-gray-900 dark:text-white"><strong>Noté :</strong> {w.water.text}. <button type="button" className="min-h-9 font-medium text-brand-600 dark:text-brand-300" onClick={() => patch(w.id, { water: undefined, route: "", units: NaN })}>Plutôt une dose par animal</button></p>}
                    {w.groups.map((g, i) => (
                      <div key={g.id} className="flex flex-wrap items-end gap-3">
                        {w.groups.length > 1 && <div className="min-w-0 flex-1 basis-32"><TextField label="Groupe" value={g.label} onChange={(label) => setG(w, g.id, { label })} placeholder={i ? "Jeunes" : "Adultes"} /></div>}
                        <div className="w-28"><NumberField label="Animaux" min={1} value={g.count} onChange={(x) => setG(w, g.id, { count: x })} /></div>
                        {!w.water && <div className="w-36"><NumberField label="Dose par animal" suffix={w.unit} min={0} step={0.1} value={g.dose} onChange={(x) => setG(w, g.id, { dose: x })} /></div>}
                        {w.groups.length > 1 && <button type="button" className="min-h-11 px-2 text-theme-sm text-gray-600 dark:text-gray-400" onClick={() => patch(w.id, { groups: w.groups.filter((x) => x.id !== g.id), units: NaN })}>Retirer</button>}
                      </div>
                    ))}
                    <div className="flex flex-wrap items-end gap-3">
                      {!w.own && p && <div className="w-36"><NumberField label={`Ouverts (${box})`} min={0} value={t.open} onChange={(units) => patch(w.id, { units })} /></div>}
                      <div className="w-40"><NumberField label="Prix par animal" suffix="FCFA" min={0} step={50} value={w.price} onChange={(price) => patch(w.id, { price })} /></div>
                      <strong className="ms-auto self-center tabular-nums">{formatXOF(t.heads * (w.price || 0))}</strong>
                    </div>
                    <p className="text-theme-xs text-gray-600 dark:text-gray-400">{t.qty > 0 ? `${fr(t.heads)} animaux, ${fr(t.qty)} ${w.unit === "dose" && t.qty > 1 ? "doses" : w.unit} au total` : "Écrivez la dose par animal, d'après la notice"}{!w.own && p && w.perUnit > 1 ? ` · 1 ${box} = ${fr(w.perUnit)} ${w.unit}` : ""}{!w.own && p && w.perUnit > 1 ? `. Écrivez 0 si vous finissez le reste d'une unité déjà ouverte.` : ""}</p>
                    {p && targets(p, species) === false && <p className="text-theme-xs font-medium text-warning-800 dark:text-warning-300">Ce produit est prévu pour : {p.targetSpecies}. Vérifiez avant de continuer.</p>}
                    {wait && <p className="text-theme-xs font-medium text-warning-800 dark:text-warning-300">Délai d&apos;attente : {wait}{wait === "voir la notice" && p ? <> · <Link href={`/stock/articles/${p.id}`} className="underline">l&apos;écrire sur la fiche</Link></> : null}</p>}
                    <button type="button" className="min-h-9 text-theme-sm font-medium text-brand-600 dark:text-brand-300" onClick={() => patch(w.id, { groups: [...(w.groups.length === 1 && !w.groups[0]!.label ? [{ ...w.groups[0]!, label: "Adultes" }] : w.groups), { id: uid("g"), label: w.groups.length === 1 ? "Jeunes" : "", count: NaN, dose: w.unit === "dose" ? 1 : NaN }] })}>Ajouter un groupe avec une autre dose</button>
                  </div>
                );
              })}
              <div className="flex flex-wrap gap-2">{(["vaccination", "deparasitage", "traitement"] as const).map((k) => <Button key={k} size="sm" variant="outline" onClick={() => addWork(k)}>+ {WORK_LABEL[k]}</Button>)}</div>
            </section>
          </Panel>

          <ExpressBasket rural heads={count} title="3. Autres actes et produits laissés" rows={rows} setRows={setRows} vet={vet} profile={{ species }} species={species} weight={kg} onKg={setKg} />
          {vet && <ExpressRxPanel title="4. Ordonnance" rows={rows} setRows={setRows} outside={outside} setOutside={setOutside} note={note} setNote={setNote} />}
        </div>

        <div className="xl:sticky xl:top-24">
          <Panel>
            <section aria-label="Paiement" className="space-y-3 p-4 sm:p-5">
              <NumberField label="Transport" suffix="FCFA" min={0} step={500} value={transport} onChange={setTransport} hint={Number.isFinite(prev) && !Number.isFinite(transport) ? `La dernière fois : ${formatXOF(prev)}` : "Ajouté sur la facture. Vide : pas de transport"} />
              {Number.isFinite(prev) && !Number.isFinite(transport) && <Button size="sm" variant="outline" onClick={() => setTransport(prev)}>Reprendre {formatXOF(prev)}</Button>}
              <div className="flex items-baseline justify-between gap-3"><h3 className={h3}>Total</h3><strong data-testid="farm-total" className="text-2xl tabular-nums text-gray-900 dark:text-white">{formatXOF(total)}</strong></div>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Moyen de paiement">{PAY.map((m) => <button key={m.value} type="button" aria-pressed={method === m.value} className={pill(method === m.value)} onClick={() => setMethod(m.value)}>{m.label}</button>)}</div>
              {method === "mobile_money" && <MobileOperatorPicker value={operator} onChange={setOperator} />}
              <NumberField label="Montant reçu" suffix="FCFA" min={0} step={500} value={received} onChange={setReceived} hint={change ? `À rendre : ${formatXOF(change)}` : rest ? `Reste à payer : ${formatXOF(rest)}` : "Vide : tout est payé. 0 : il paiera plus tard"} />
              {rest > 0 && <div className="flex items-end gap-2"><div className="min-w-0 flex-1"><TextField label="Paiera le reste le (facultatif)" type="date" value={promisedOn} onChange={setPromised} /></div><Button size="sm" variant="outline" onClick={() => setPromised(addDays(today, 7))}>Dans 7 jours</Button></div>}
              <Button className="w-full" onClick={save} disabled={!!why}>{paid > 0 || !total ? `Encaisser ${total ? formatXOF(total - rest) : ""}` : "Facturer sans encaisser"}</Button>
              {why && <p className="text-theme-sm text-gray-600 dark:text-gray-400">{why}</p>}
            </section>
          </Panel>
        </div>
      </div>

      <div id="visites-a-completer" className="scroll-mt-24">
        <Panel>
          <section aria-label="Visites à compléter" data-testid="farm-todo" className="space-y-2 p-4 sm:p-5">
            <h3 className={h3}>Visites à compléter ({todo.length})</h3>
            {!todo.length && <p className="text-sm text-gray-600 dark:text-gray-400">Rien en attente. Les comptes rendus à finir apparaîtront ici.</p>}
            <ul className="divide-y divide-gray-100 dark:divide-gray-800">
              {todo.map((x) => { const inv = db.invoices.find((i) => i.id === x.visit.express!.invoiceId), left = inv ? invoiceBalance(db, inv) : 0; return (
                <li key={x.visit.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0 flex-1 basis-64"><p className="font-medium text-gray-900 dark:text-white"><Link href={`/exploitations/${x.farm.id}`} className="hover:underline">{x.farm.name}</Link> <span className="font-normal text-gray-600 dark:text-gray-400">· {x.visit.purpose}{x.visit.express!.ref ? ` · fiche n° ${x.visit.express!.ref}` : ""}</span></p><p className="text-theme-xs text-gray-600 dark:text-gray-400">{formatDate(x.visit.date)}{inv ? ` · ${inv.code} · ${formatXOF(invoiceTotal(inv))}${left > 0 ? ` · reste ${formatXOF(left)}` : ""}` : ""}</p></div>
                  <div className="flex flex-wrap gap-2">{left > 0 && <Button size="sm" variant="outline" onClick={() => setPayInv(inv!.id)}>Encaisser le reste</Button>}<Button size="sm" onClick={() => setEdit(x)}>Compléter la visite</Button></div>
                </li>); })}
            </ul>
          </section>
        </Panel>
      </div>
      {edit && <VisitModal key={edit.visit.id} {...edit} onClose={() => setEdit(null)} />}
      <PaymentModal isOpen={!!payInv} onClose={() => setPayInv("")} invoiceId={payInv || undefined} title="Encaisser le reste" />
      <OrderPrint lines={print ? db.prescriptions.filter((x) => x.orderId === print).sort((a, b) => (a.lineNo ?? 0) - (b.lineNo ?? 0)) : null} onClose={() => setPrint("")} />
    </div>
  );
}

/** Compte rendu de la visite : quatre rubriques, à finir en une ou plusieurs fois. */
function VisitModal({ farm, visit, onClose }: { farm: Farm; visit: FarmVisit; onClose: () => void }) {
  const { run } = useDemo();
  const block = (t: string) => visit.report.split("\n\n").find((b) => b.split("\n")[0] === t)?.split("\n").slice(1).join("\n") ?? "";
  const [v, setV] = useState({ anamnesis: block("Anamnèse"), findings: block("Constats"), diagnosis: block("Diagnostic"), advice: block("Conseils") });
  const kept = visit.report.split("\n\n").filter((b) => !["Anamnèse", "Constats", "Diagnostic", "Conseils"].includes(b.split("\n")[0]!)).join("\n\n");
  const save = (finished: boolean) => run(completeFarmVisit, { farmId: farm.id, visitId: visit.id, ...v, finished }).ok && onClose();
  return (
    <AppModal isOpen onClose={onClose} size="lg" title={`Compléter la visite : ${farm.name}`} description={`${formatDate(visit.date)} · ${visit.purpose}`}
      footer={<><Button size="sm" variant="outline" onClick={() => save(false)}>Garder, finir plus tard</Button><Button size="sm" onClick={() => save(true)}>Terminer</Button></>}>
      <div className="space-y-4" data-testid="visit-complete">
        <TextAreaField label="Anamnèse" rows={3} value={v.anamnesis} onChange={(anamnesis) => setV({ ...v, anamnesis })} placeholder="Ce que l'éleveur a raconté" />
        <TextAreaField label="Constats" rows={3} value={v.findings} onChange={(findings) => setV({ ...v, findings })} placeholder="Ce que vous avez vu" />
        <TextAreaField label="Diagnostic" rows={2} value={v.diagnosis} onChange={(diagnosis) => setV({ ...v, diagnosis })} />
        <TextAreaField label="Conseils" rows={2} value={v.advice} onChange={(advice) => setV({ ...v, advice })} />
        <div className="rounded-xl bg-gray-50 p-3 text-sm whitespace-pre-line text-gray-800 dark:bg-white/5 dark:text-gray-200"><p className="mb-1 font-medium">Déjà noté, rien à refaire</p>{kept}</div>
      </div>
    </AppModal>
  );
}
