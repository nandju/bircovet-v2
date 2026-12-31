"use client";

import StayDues from "@/components/hospitalization/StayDues";
import StayPayModal from "@/components/hospitalization/StayPayModal";
import PaymentModal from "@/components/finances/PaymentModal";
import Panel from "@/components/common/Panel";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { NumberField, SelectField, TextField } from "@/components/form/Field";
import MobileOperatorPicker from "@/components/finances/MobileOperatorPicker";
import { OrderPrint } from "@/components/prescriptions/OrderSheet";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useOptions } from "@/hooks/useOptions";
import { useQueryParam } from "@/hooks/useQueryFlag";
import { Link, useRouter } from "@/i18n/navigation";
import { invoiceBalance, invoiceTotal, userName } from "@/lib/calc";
import { phoneKey } from "@/lib/clientActivity";
import { draftOrder, expressTodo, type ExpressItem } from "@/lib/express";
import { addDays, formatDate, formatXOF, uid } from "@/lib/format";
import { SPECIES } from "@/lib/labels";
import { baseRole } from "@/lib/permissions";
import { closeExpress, expressSale } from "@/lib/services/expressService";
import { patientProfile } from "@/lib/tariffs";
import type { Invoice, MobileOperator, PaymentMethod } from "@/lib/types";
import { cn } from "@/utils";
import { useState, type ReactNode } from "react";
import { lastWeight } from "./DoseQuick";
import { ExpressBasket, ExpressRxPanel, rxOf, type Outside, type Row } from "./ExpressBasket";
import FarmExpress from "./FarmExpress";
import LinkSaleModal from "./LinkSaleModal";

const PAY: { value: PaymentMethod; label: string }[] = [{ value: "especes", label: "Espèces" }, { value: "mobile_money", label: "Mobile Money" }, { value: "carte", label: "Carte" }];
const EMPTY = { patientId: "", owner: "", phone: "", pet: "", species: "Chien", ref: "", reason: "" };
const h3 = "text-base font-semibold text-gray-900 dark:text-white";
const pill = (on: boolean) => cn("min-h-11 rounded-full border px-4 text-sm font-medium", on ? "border-brand-500 bg-brand-500 text-white" : "border-gray-300 text-gray-800 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-white/5");
const quick = "min-h-11 rounded-xl border border-gray-300 px-3 text-start text-sm font-medium text-gray-800 hover:border-brand-500 dark:border-gray-700 dark:text-gray-200";

/** v136 : la fiche est sur papier ; on encaisse d'abord, on relie et on remplit ensuite. */
export default function ExpressPage() {
  const { can } = useDemo();
  const from = useQueryParam("ferme");
  const [farm, setFarm] = useState(false);
  const allowed = can("exploitations", "update");
  const onFarm = allowed && (farm || !!from);
  const router = useRouter();
  const modes = allowed ? (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Type de visite">
      <button type="button" aria-pressed={!onFarm} className={pill(!onFarm)} onClick={() => { setFarm(false); if (from) router.replace("/stock/express"); }}>Animal de compagnie</button>
      <button type="button" aria-pressed={onFarm} className={pill(onFarm)} onClick={() => setFarm(true)}>Ferme, animaux de rente</button>
    </div>
  ) : null;
  return onFarm ? <FarmExpress key={from ?? ""} modes={modes} farm={from ?? undefined} /> : <AnimalExpress modes={modes} />;
}

function AnimalExpress({ modes }: { modes: ReactNode }) {
  const { db, run, user, can, today, establishment } = useDemo();
  const opts = useOptions();
  const vet = ["dg", "vet"].includes(baseRole(user?.roleId) ?? "");
  const [known, setKnown] = useState(false);
  const [who, setWho] = useState(EMPTY);
  const [create, setCreate] = useState(true);
  const [vetId, setVetId] = useState(vet && user ? user.id : opts.vets.length === 1 ? opts.vets[0]!.value : "");
  const [rows, setRows] = useState<Row[]>([]);
  const [outside, setOutside] = useState<Outside[]>([]);
  const [note, setNote] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("especes");
  const [operator, setOperator] = useState<MobileOperator>();
  const [received, setReceived] = useState(NaN);
  const [opKey, setOpKey] = useState(() => uid("xp"));
  const [doneId, setDoneId] = useState("");
  const [print, setPrint] = useState<string>("");
  const [kg, setKg] = useState<number>();
  const [promisedOn, setPromised] = useState("");
  const [stayOn, setStayOn] = useState(false);
  const [cage, setCage] = useState("");
  const [dailyRate, setDailyRate] = useState(12000);
  const [stayId, setStayId] = useState("");
  const [payStayId, setPayStay] = useState("");
  const [payInv, setPayInv] = useState("");
  const [link, setLink] = useState<Invoice | null>(null);

  const patient = known ? db.patients.find((p) => p.id === who.patientId) : undefined;
  const profile = patient ? patientProfile(db, patient) : { species: who.species };
  const set = (p: Partial<typeof EMPTY>) => setWho({ ...who, ...p });
  const digits = who.phone.replace(/\D/g, "").length;
  const samePhone = !known && digits >= 8 ? db.clients.find((c) => !c.isWalkIn && phoneKey(c.phone) === phoneKey(who.phone)) : undefined;
  const samePets = samePhone ? db.patients.filter((p) => p.ownerId === samePhone.id && p.vitalStatus === "vivant" && !p.archived) : [];
  const [taxIds] = useState<string[]>(() => db.settings.tax?.defaultIds ?? []);
  const taxes = (db.settings.tax?.taxes ?? []).filter((t) => taxIds.includes(t.id));
  const total = invoiceTotal({ lines: rows.map((r) => ({ id: r.id, label: r.label, kind: r.kind === "acte" ? "service" as const : "produit" as const, qty: r.qty, unitPrice: r.price, discountPct: 0 })), taxes });
  const paid = Number.isFinite(received) ? received : total;
  /** Paiement partiel : la fiche du client devient obligatoire. */
  const short = paid < total;
  /** Nom, téléphone et animal connus : la fiche minimale peut être créée tout de suite. */
  const complete = !known && !!who.pet.trim() && digits >= 8 && (!!samePhone || !!who.owner.trim());
  const willLink = known ? !!who.patientId : complete && (create || short || stayOn);
  const client = patient ? db.clients.find((c) => c.id === patient.ownerId) : undefined;

  const weight = kg ?? lastWeight(db, patient?.id);
  const cages = (establishment?.cages ?? []).filter((c) => !db.hospitalizations.some((h) => h.status === "en_cours" && h.cage === c && h.establishmentId === establishment?.id));
  const inStay = patient && db.hospitalizations.find((h) => h.status === "en_cours" && h.patientId === patient.id);
  const canStay = vet && can("hospitalisation", "create") && !inStay && cages.length > 0;
  const change = method === "especes" ? Math.max(0, paid - total) : 0, rest = Math.max(0, total - paid);
  const account = db.accounts.find((a) => (method === "especes" ? a.type === "caisse" && a.establishmentId === establishment?.id : method === "mobile_money" ? a.type === "mobile_money" : a.type === "banque"));
  const noDose = rows.find((r) => r.kind === "produit" && r.onRx && !r.dose.trim());
  const rx = rxOf(rows, outside);
  const why = !can("encaissement", "create") ? "Votre profil ne peut pas encaisser."
    : !rows.length ? "Ajoutez un acte ou un produit."
    : rows.some((r) => !r.label.trim() || !(r.qty > 0) || !(r.price >= 0)) ? "Vérifiez les quantités et les prix."
    : known && !who.patientId ? "Choisissez l'animal, ou « Relier plus tard »."
    : stayOn && !willLink ? "Pour hospitaliser, écrivez le nom de l'animal, le propriétaire et son téléphone."
    : stayOn && !cage ? "Choisissez l'emplacement."
    : (willLink || rx.length) && !vetId ? "Choisissez le vétérinaire."
    : noDose ? `Écrivez la posologie de « ${noDose.label} », ou décochez « Sur l'ordonnance ».`
    : rx.some((r) => !r.dose.trim() || !(r.quantity > 0)) ? "Ordonnance : écrivez la posologie et la quantité de chaque médicament ajouté."
    : method === "mobile_money" && !operator ? "Choisissez l'opérateur Mobile Money."
    : !account ? "Aucun compte d'encaissement pour ce moyen de paiement."
    : rest > 0 && !willLink ? "Il reste une somme à payer : écrivez le nom de l'animal, le propriétaire et son téléphone. Sa fiche sera créée." : "";
  const reset = () => { setWho(EMPTY); setKnown(false); setRows([]); setOutside([]); setNote(""); setReceived(NaN); setOpKey(uid("xp")); setCreate(true); setKg(undefined); setPromised(""); setStayOn(false); setCage(""); };
  const sell = () => {
    const r = run(expressSale, {
      who: known ? { patientId: who.patientId, ref: who.ref, reason: who.reason } : { owner: who.owner || samePhone?.name, phone: who.phone, pet: who.pet, species: who.species, ref: who.ref, reason: who.reason, create: willLink },
      vetId: vetId || undefined,
      acts: rows.filter((x) => x.kind === "acte").map((x) => ({ label: x.label, qty: x.qty, unitPrice: x.price, tariffId: x.refId, floorUnit: x.floor })),
      products: rows.filter((x) => x.kind === "produit").map((x) => ({ productId: x.refId!, qty: x.qty, unitPrice: x.price, discountPct: 0 })),
      rx, rxNote: note, taxIds, opKey, dueDate: rest > 0 ? promisedOn || undefined : undefined, stay: stayOn ? { cage, dailyRate } : undefined,
      payment: { method, operator: method === "mobile_money" ? operator : undefined, accountId: account?.id ?? "", amount: Math.min(paid, total) },
    });
    if (r.ok && r.data) { setDoneId(r.data.invoiceId); setStayId(r.data.stayId ?? ""); reset(); if (rx.length) setPrint(r.data.invoiceId); window.scrollTo({ top: 0, behavior: "smooth" }); }
  };

  const owed = db.invoices.filter((i) => i.express && i.establishmentId === establishment?.id && i.kind === "facture" && i.status !== "annulee" && !i.removedAt && invoiceBalance(db, i) > 0);
  const todo = expressTodo(db, establishment?.id);
  const done = db.invoices.find((i) => i.id === doneId);
  const printing = db.invoices.find((i) => i.id === print);
  const sheet = (i: Invoice) => (i.express?.orderId ? db.prescriptions.filter((x) => x.orderId === i.express!.orderId).sort((a, b) => (a.lineNo ?? 0) - (b.lineNo ?? 0)) : draftOrder(i));
  const names = (i: Invoice) => { const p = db.patients.find((x) => x.id === i.express?.patientId); return p ? `${p.name} · ${db.clients.find((c) => c.id === p.ownerId)?.name ?? ""}` : [i.express?.pet, i.express?.owner, i.express?.phone].filter(Boolean).join(" · ") || "Sans nom"; };

  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb pageTitle="Vente express" subtitle="La consultation est sur papier : encaissez tout de suite, reliez à l'animal et remplissez la fiche plus tard" trail={[{ label: "Vente pharmacie", href: "/stock/vente" }]}
        actions={todo.length > 0 ? <a href="#a-completer" className="inline-flex min-h-10 items-center rounded-xl border border-gray-300 px-3 text-sm font-medium hover:bg-gray-50 dark:border-gray-700">À compléter ({todo.length})</a> : undefined} />

      {modes}
      {done && (
        <div data-testid="express-done" className="flex flex-wrap items-center gap-3 rounded-2xl border border-success-300 bg-success-50 p-4 dark:border-success-800 dark:bg-success-500/10">
          <p className="min-w-0 flex-1 basis-60 text-sm text-success-900 dark:text-success-200"><strong>Vente {done.code} enregistrée · {formatXOF(invoiceTotal(done))}</strong><span className="block">{names(done)}{invoiceBalance(db, done) > 0 ? ` · reste à payer ${formatXOF(invoiceBalance(db, done))}` : ""}</span></p>
          <div className="flex flex-wrap gap-2">
            {!!done.express?.rx?.length && <Button size="sm" onClick={() => setPrint(done.id)}>Imprimer l&apos;ordonnance</Button>}
            <Link href={`/facturation/factures/${done.id}`} className="inline-flex min-h-10 items-center rounded-xl border border-gray-300 bg-white px-3 text-sm font-medium text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200">Voir et imprimer la facture</Link>
            {stayId && <Button size="sm" onClick={() => setPayStay(stayId)}>Encaisser le séjour</Button>}
            {stayId && <Link href={`/hospitalisation/${stayId}`} className="inline-flex min-h-10 items-center rounded-xl border border-gray-300 bg-white px-3 text-sm font-medium text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200">Noter les soins du séjour</Link>}
            {!done.express?.patientId && <Button size="sm" variant="outline" onClick={() => setLink(done)}>Relier à l&apos;animal</Button>}
            <Button size="sm" variant="ghost" onClick={() => setDoneId("")}>Fermer</Button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_23rem] xl:gap-6">
        <div className="space-y-4">
          <Panel>
            <section aria-label="Pour qui" className="space-y-3 p-4 sm:p-5">
              <h3 className={h3}>1. Pour qui ?</h3>
              <div className="flex flex-wrap gap-2" role="group">
                <button type="button" aria-pressed={!known} className={pill(!known)} onClick={() => { setKnown(false); set({ patientId: "" }); }}>Relier plus tard</button>
                <button type="button" aria-pressed={known} className={pill(known)} onClick={() => setKnown(true)}>Animal déjà enregistré</button>
              </div>
              {known ? <SelectField label="Animal" required value={who.patientId} onChange={(x) => set({ patientId: x })} options={opts.patientsOf()} placeholder="Nom de l'animal ou du propriétaire" /> : (
                <>
                  <p className="text-theme-sm text-gray-600 dark:text-gray-400">Tout est facultatif. Notez ce que vous savez, pour retrouver la vente.</p>
                  <div className="grid grid-cols-2 gap-3">
                    <TextField label="Nom de l'animal" value={who.pet} onChange={(pet) => set({ pet })} />
                    <SelectField label="Espèce" value={who.species} onChange={(species) => set({ species })} options={SPECIES.map((s) => ({ value: s, label: s }))} />
                    <TextField label="Propriétaire" value={who.owner} onChange={(owner) => set({ owner })} />
                    <TextField label="Téléphone" type="tel" value={who.phone} onChange={(phone) => set({ phone })} />
                  </div>
                  {samePhone && (
                    <div className="space-y-2 rounded-xl bg-gray-50 p-3 text-sm dark:bg-white/5">
                      <p>Ce numéro est celui de <strong>{samePhone.name}</strong>.{samePets.length ? " C'est pour :" : ""}</p>
                      <div className="flex flex-wrap gap-2">{samePets.map((p) => <button key={p.id} type="button" className={quick} onClick={() => { setKnown(true); set({ patientId: p.id }); }}>{p.name} · {p.species}</button>)}</div>
                    </div>
                  )}
                  {complete && <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-5 accent-brand-500" checked={create || short || stayOn} disabled={short || stayOn} onChange={(x) => setCreate(x.target.checked)} />Créer la fiche de {who.pet.trim()} maintenant</label>}
                </>
              )}
              {inStay && <p className="rounded-xl bg-gray-50 p-3 text-sm dark:bg-white/5">{patient!.name} est hospitalisé. Mettez ses soins sur le <Link href={`/hospitalisation/${inStay.id}`} className="font-medium text-brand-600 underline">compte du séjour</Link>, pas ici.</p>}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <TextField label="N° de la fiche papier" value={who.ref} onChange={(ref) => set({ ref })} />
                <TextField label="Motif" value={who.reason} onChange={(reason) => set({ reason })} placeholder="Ex. : vaccin, diarrhée" />
                <SelectField label="Vétérinaire" value={vetId} onChange={setVetId} options={opts.vets} allowEmpty placeholder="Plus tard" />
              </div>
            </section>
          </Panel>

          <ExpressBasket rows={rows} setRows={setRows} vet={vet} profile={profile} patientId={patient?.id} species={patient?.species ?? who.species} weight={weight} onKg={setKg} />
          {vet && <ExpressRxPanel rows={rows} setRows={setRows} outside={outside} setOutside={setOutside} note={note} setNote={setNote} />}
        </div>

        <div className="xl:sticky xl:top-24">
          <Panel>
            <section aria-label="Paiement" className="space-y-3 p-4 sm:p-5">
              <div className="flex items-baseline justify-between gap-3"><h3 className={h3}>Total</h3><strong data-testid="express-total" className="text-2xl tabular-nums text-gray-900 dark:text-white">{formatXOF(total)}</strong></div>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Moyen de paiement">{PAY.map((m) => <button key={m.value} type="button" aria-pressed={method === m.value} className={pill(method === m.value)} onClick={() => setMethod(m.value)}>{m.label}</button>)}</div>
              {method === "mobile_money" && <MobileOperatorPicker value={operator} onChange={setOperator} />}
              <NumberField label="Montant reçu" suffix="FCFA" min={0} step={500} value={received} onChange={setReceived} hint={change ? `À rendre : ${formatXOF(change)}` : rest ? `Reste à payer : ${formatXOF(rest)}${client ? ` (${client.name})` : ""}` : "Vide : le compte est juste"} />
              {rest > 0 && <div className="flex items-end gap-2"><div className="min-w-0 flex-1"><TextField label="Paiera le reste le (facultatif)" type="date" value={promisedOn} onChange={setPromised} /></div><Button size="sm" variant="outline" onClick={() => setPromised(addDays(today, 1))}>Demain</Button></div>}
              {canStay && <label className="flex min-h-11 items-center gap-2 text-sm font-medium"><input type="checkbox" className="size-5 accent-brand-500" checked={stayOn} onChange={(x) => setStayOn(x.target.checked)} />L&apos;animal reste hospitalisé</label>}
              {stayOn && canStay && <div className="grid grid-cols-2 gap-3"><SelectField label="Emplacement" required value={cage} onChange={setCage} options={cages.map((c) => ({ value: c, label: c }))} /><NumberField label="Prix par jour" suffix="FCFA" min={0} step={500} value={dailyRate} onChange={setDailyRate} /></div>}
              {stayOn && canStay && <p className="text-theme-xs text-gray-600 dark:text-gray-400">Ici, encaissez la consultation. Les soins et les journées se paient ensuite sur le compte du séjour.</p>}
              <Button className="w-full" onClick={sell} disabled={!!why}>Encaisser {total ? formatXOF(total - rest) : ""}</Button>
              {why && <p className="text-theme-sm text-gray-600 dark:text-gray-400">{why}</p>}
            </section>
          </Panel>
        </div>
      </div>

      <StayDues />
      {owed.length > 0 && (
        <Panel>
          <section aria-label="Reste à payer" data-testid="express-owed" className="p-4 sm:p-5">
            <h3 className={h3}>Reste à payer ({owed.length})</h3>
            <ul className="divide-y divide-gray-100 dark:divide-gray-800">
              {owed.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0 flex-1 basis-56"><p className="font-medium text-gray-900 dark:text-white">{names(i)}</p><p className="text-theme-xs text-gray-600 dark:text-gray-400">{i.code} · {formatXOF(invoiceTotal(i))}{i.dueDate > today ? ` · promis le ${formatDate(i.dueDate)}` : ""}</p></div>
                  <strong className="tabular-nums">{formatXOF(invoiceBalance(db, i))}</strong>
                  <Button size="sm" onClick={() => setPayInv(i.id)}>Encaisser le reste</Button>
                </li>
              ))}
            </ul>
          </section>
        </Panel>
      )}

      <div id="a-completer" className="scroll-mt-24">
        <Panel>
          <section aria-label="À compléter" className="space-y-3 p-4 sm:p-5" data-testid="express-todo">
            <h3 className={h3}>À compléter ({todo.length})</h3>
            {!todo.length && <p className="text-sm text-gray-600 dark:text-gray-400">Rien en attente. Les ventes à relier et les fiches à remplir apparaîtront ici.</p>}
            <ul className="divide-y divide-gray-100 dark:divide-gray-800">
              {todo.map((x) => <TodoRow key={x.inv.id} x={x} name={names(x.inv)} onLink={() => setLink(x.inv)} onClose={() => run(closeExpress, { invoiceId: x.inv.id, closed: true })} seller={userName(db, x.inv.authorId)} canOpen={can("consultations", "create")} />)}
            </ul>
          </section>
        </Panel>
      </div>
      {payStayId && <StayPayModal stayId={payStayId} onClose={() => setPayStay("")} />}
      <PaymentModal isOpen={!!payInv} onClose={() => setPayInv("")} invoiceId={payInv || undefined} title="Encaisser le reste" />
      {link && <LinkSaleModal inv={link} onClose={() => setLink(null)} />}
      <OrderPrint lines={printing ? sheet(printing) : null} stranger={printing?.express} onClose={() => setPrint("")} />
    </div>
  );
}

function TodoRow({ x, name, seller, canOpen, onLink, onClose }: { x: ExpressItem; name: string; seller: string; canOpen: boolean; onLink: () => void; onClose: () => void }) {
  const e = x.inv.express!;
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0 flex-1 basis-64 text-sm">
        <p className="font-medium text-gray-900 dark:text-white">{name}{e.ref ? <span className="font-normal text-gray-600 dark:text-gray-400"> · fiche n° {e.ref}</span> : null}</p>
        <p className="text-theme-xs text-gray-600 dark:text-gray-400">{x.inv.code} · {formatDate(x.inv.date)} · {formatXOF(x.total)} · {seller}</p>
        <p className="line-clamp-1 text-theme-xs text-gray-600 dark:text-gray-400">{x.inv.lines.map((l) => l.label).join(", ")}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {x.step === "remplir" ? <Link href={`/consultations/${x.file!.id}`} className="inline-flex min-h-10 items-center rounded-xl bg-brand-500 px-4 text-sm font-medium text-white">Remplir la fiche</Link>
          : x.step === "ouvrir" && !canOpen ? <span className="text-theme-sm text-gray-600 dark:text-gray-400">Un vétérinaire doit ouvrir la fiche</span>
          : <Button size="sm" onClick={onLink}>{x.step === "ouvrir" ? "Ouvrir la consultation" : "Relier à l'animal"}</Button>}
        {x.step === "relier" && <Button size="sm" variant="ghost" onClick={onClose}>Pas de dossier à faire</Button>}
      </div>
    </li>
  );
}
