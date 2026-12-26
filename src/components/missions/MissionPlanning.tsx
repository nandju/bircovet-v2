"use client";

import { CopyButton, waLink } from "@/components/crm/followup/FollowUpModals";
import DocFooter from "@/components/print/DocFooter";
import PriceNotePicker from "@/components/billing/PriceNotePicker";
import { PrintFrame, PrintHeader } from "@/components/print/PrintSheet";
import DecimalInput from "@/components/form/input/DecimalInput";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link, useRouter } from "@/i18n/navigation";
import { clientName, lotRef, productName, productStock, userName } from "@/lib/calc";
import { formatDate, formatDateTime, formatXOF, uid } from "@/lib/format";
import { invoiceDocTitle } from "@/lib/invoiceTitle";
import { labelOf } from "@/lib/labels";
import { speciesOf } from "@/lib/farmProfile";
import { RURAL_LABEL, ruralTypeOf } from "@/lib/rural";
import { estimateTotal, invoiceField, saveMissionEstimate, volumeUnitPrice, type FieldProductLine } from "@/lib/services/missionsService";
import { tariffPrice } from "@/lib/tariffs";
import type { ActTariff, DemoDB, Mission, MissionEstimateLine } from "@/lib/types";
import { cn } from "@/utils";
import { useMemo, useState } from "react";

const cell = "h-9 w-full rounded-lg border border-gray-300 bg-transparent px-2.5 text-sm text-gray-800 focus:border-brand-300 focus:outline-hidden dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
const KIND_LABEL: Record<MissionEstimateLine["kind"], string> = { transport: "Transport", consultation: "Consultation", acte: "Acte", produit: "Produit" };

const activeTariffs = (db: DemoDB) => (db.tariffs ?? []).filter((t) => t.status === "actif");
const findTariff = (db: DemoDB, cat: string, re?: RegExp) => activeTariffs(db).find((t) => t.category === cat && (!re || re.test(t.name)));

/** Estimation de départ : transport et consultation du cheptel, d'après les tarifs de la clinique (sinon montants d'exemple). */
export function defaultEstimate(db: DemoDB, m: Mission): MissionEstimateLine[] {
  const rt = ruralTypeOf(m);
  const tr = findTariff(db, "deplacement");
  const cons = findTariff(db, "rente", /visite|consult|cheptel|troupeau|élevage/i) ?? findTariff(db, "consultation", /visite|domicile|élevage/i);
  return [
    { id: uid("el"), kind: "transport", label: tr?.name ?? "Transport aller-retour", qty: 1, unitPrice: tr ? tariffPrice(tr).price : rt === "urgence" ? 15000 : 10000, tariffId: tr?.id },
    { id: uid("el"), kind: "consultation", label: cons?.name ?? (rt === "urgence" ? "Prise en charge d'urgence" : "Consultation du cheptel (visite)"), qty: 1, unitPrice: cons ? tariffPrice(cons).price : rt === "urgence" ? 35000 : 50000, tariffId: cons?.id },
  ];
}

/** Liste des actes du tarif, ceux des animaux de rente d'abord. */
function TariffPicker({ onPick, label = "+ Acte du tarif" }: { onPick: (t: ActTariff) => void; label?: string }) {
  const { db } = useDemo();
  const list = useMemo(() => [...activeTariffs(db)].sort((a, b) => Number(b.category === "rente") - Number(a.category === "rente") || a.name.localeCompare(b.name, "fr")), [db]);
  if (!list.length) return null;
  return (
    <select
      aria-label="Ajouter un acte du tarif"
      value=""
      onChange={(e) => {
        const t = list.find((x) => x.id === e.target.value);
        if (t) onPick(t);
      }}
      className={cn(cell, "w-auto max-w-64 text-brand-700 dark:text-brand-300")}
    >
      <option value="">{label}</option>
      {list.map((t) => (
        <option key={t.id} value={t.id}>
          {t.name} — {tariffPrice(t).price.toLocaleString("fr-FR")} F{t.unit && t.unit !== "acte" ? ` / ${t.unit}` : ""}
        </option>
      ))}
    </select>
  );
}

type SvcLine = { id: string; kind?: MissionEstimateLine["kind"]; label: string; qty: number; unitPrice: number; tariffId?: string };

function ServiceLines({ lines, setLines, editable }: { lines: SvcLine[]; setLines: (f: (l: SvcLine[]) => SvcLine[]) => void; editable: boolean }) {
  const set = (id: string, patch: Partial<SvcLine>) => setLines((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  return (
    <div className="space-y-2">
      <div className="hidden grid-cols-[6.5rem_1fr_5rem_8rem_7rem_1.5rem] gap-2 text-theme-xs font-medium text-gray-500 sm:grid">
        <span>Nature</span>
        <span>Libellé</span>
        <span className="text-end">Qté</span>
        <span className="text-end">Prix unitaire</span>
        <span className="text-end">Montant</span>
        <span />
      </div>
      {lines.map((l) => (
        <div key={l.id} className="grid grid-cols-[1fr_5rem_1.5rem] items-center gap-2 sm:grid-cols-[6.5rem_1fr_5rem_8rem_7rem_1.5rem]" data-testid="estimate-line">
          <span className="hidden text-theme-xs text-gray-500 sm:block">{KIND_LABEL[l.kind ?? "acte"]}</span>
          <input aria-label="Libellé" value={l.label} disabled={!editable} onChange={(e) => set(l.id, { label: e.target.value })} className={cell} />
          <DecimalInput aria-label="Quantité" min={0} value={l.qty} disabled={!editable} onChange={(e) => set(l.id, { qty: Number(e.target.value) || 0 })} className={cn(cell, "text-end")} />
          <DecimalInput aria-label="Prix unitaire" min={0} step={500} value={l.unitPrice} disabled={!editable} onChange={(e) => set(l.id, { unitPrice: Number(e.target.value) || 0 })} className={cn(cell, "col-start-2 text-end sm:col-start-auto")} />
          <span className="text-end text-sm font-medium tabular-nums">{(l.qty * l.unitPrice).toLocaleString("fr-FR")} F</span>
          {editable ? (
            <button type="button" aria-label="Retirer la ligne" onClick={() => setLines((ls) => ls.filter((x) => x.id !== l.id))} className="text-lg text-gray-400 hover:text-error-600">×</button>
          ) : (
            <span />
          )}
        </div>
      ))}
      {editable && (
        <div className="flex flex-wrap items-center gap-2">
          <TariffPicker onPick={(t) => setLines((ls) => [...ls, { id: uid("el"), kind: t.category === "deplacement" ? "transport" : "acte", label: t.name, qty: 1, unitPrice: tariffPrice(t).price, tariffId: t.id }])} />
          <button type="button" onClick={() => setLines((ls) => [...ls, { id: uid("el"), kind: "acte", label: "", qty: 1, unitPrice: 0 }])} className="text-theme-sm font-medium text-brand-600 hover:underline dark:text-brand-400">
            + Ligne libre
          </button>
        </div>
      )}
    </div>
  );
}

/** Estimation chiffrée à communiquer au client avant la mission. */
export function EstimateCard({ m }: { m: Mission }) {
  const { db, run, can } = useDemo();
  const [lines, setLines] = useState<SvcLine[]>(() => m.estimate?.lines ?? defaultEstimate(db, m));
  const [note, setNote] = useState(m.estimate?.note ?? "Estimation : le montant final dépend des actes réellement réalisés sur place et des produits utilisés.");
  const [print, setPrint] = useState(false);
  const editable = can("missions", "update") && m.status !== "annulee" && m.status !== "terminee";
  const total = lines.reduce((t, l) => t + l.qty * l.unitPrice, 0);
  const client = m.clientIds[0] ? clientName(db, m.clientIds[0]) : "";
  const phone = db.clients.find((c) => c.id === m.clientIds[0])?.phone || db.farms.find((f) => f.id === m.farmIds[0])?.managerPhone || "";
  const save = (markSent?: boolean) => run(saveMissionEstimate, { id: m.id, lines: lines.map((l) => ({ ...l, kind: l.kind ?? "acte" })), note, markSent });
  const text = `${RURAL_LABEL[ruralTypeOf(m)]} prévue le ${formatDate(m.date)}${m.departAt ? ` (départ ${formatDateTime(m.departAt)})` : ""}\nEstimation des frais :\n${lines.map((l) => `- ${l.label}${l.qty !== 1 ? ` × ${l.qty}` : ""} : ${(l.qty * l.unitPrice).toLocaleString("fr-FR")} F`).join("\n")}\nTotal estimé : ${total.toLocaleString("fr-FR")} F\n${note}`;
  return (
    <div className="space-y-3" data-testid="mission-estimate">
      <ServiceLines lines={lines} setLines={setLines} editable={editable} />
      <div>
        <textarea aria-label="Note de l'estimation" value={note} disabled={!editable} onChange={(e) => setNote(e.target.value)} rows={note.length > 200 ? 7 : 2} className={cn(cell, "h-auto py-2")} />
        {editable && <PriceNotePicker value={note} onChange={setNote} />}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="me-auto text-sm">
          Total estimé : <strong className="text-base tabular-nums" data-testid="estimate-total">{formatXOF(total)}</strong>
          {m.estimate?.sentAt && <span className="ms-2 text-theme-xs text-success-600">Remise au client le {formatDate(m.estimate.sentAt.slice(0, 10))}</span>}
        </span>
        <Button size="sm" variant="outline" onClick={() => setPrint(true)}>Imprimer l&apos;estimation</Button>
        <CopyButton text={text} label="Copier" />
        {phone && (
          <a href={waLink("+225", phone, text)} target="_blank" rel="noopener noreferrer" onClick={() => editable && save(true)} className="inline-flex h-8 items-center rounded-lg border border-success-300 px-3 text-theme-xs font-medium text-success-700 hover:bg-success-50">
            Envoyer (WhatsApp)
          </a>
        )}
        {editable && <Button size="sm" variant="outline" onClick={() => save(true)}>Marquer remise</Button>}
        {editable && <Button size="sm" onClick={() => save()}>Enregistrer</Button>}
      </div>
      <PrintFrame footer={false} open={print} onClose={() => setPrint(false)} title={`Estimation ${m.code}`}>
        <PrintHeader forClient title="Estimation des frais d'intervention" sub={<p>{m.code} · {RURAL_LABEL[ruralTypeOf(m)]} prévue le {formatDate(m.date)}</p>} />
        <p className="mt-3 text-[11px]">Pour : <strong>{client || "—"}</strong>{m.farmIds.length ? ` · ${m.farmIds.map((f) => db.farms.find((x) => x.id === f)?.name).join(", ")}` : ""}</p>
        {m.departAt && <p className="text-[11px]">Arrivée prévue : {formatDateTime(m.departAt)} (départ du cabinet)</p>}
        <table className="mt-3 w-full text-[11px]">
          <thead>
            <tr className="border-b border-gray-400 text-start"><th className="py-1 text-start">Prestation</th><th className="py-1 text-end">Qté</th><th className="py-1 text-end">Prix unitaire</th><th className="py-1 text-end">Montant</th></tr>
          </thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.id} className="border-b border-gray-100"><td className="py-1">{l.label}</td><td className="py-1 text-end">{l.qty}</td><td className="py-1 text-end">{l.unitPrice.toLocaleString("fr-FR")} F</td><td className="py-1 text-end">{(l.qty * l.unitPrice).toLocaleString("fr-FR")} F</td></tr>
            ))}
            <tr><td colSpan={3} className="py-1.5 text-end font-bold">Total estimé</td><td className="py-1.5 text-end font-bold">{total.toLocaleString("fr-FR")} F</td></tr>
          </tbody>
        </table>
        <p className="mt-2 whitespace-pre-line text-[10px] text-gray-700">{note}</p>
        <p className="mt-1 text-[10px] text-gray-600">Ce document n&apos;est ni une facture ni un bon de livraison. Les produits utilisés et les actes supplémentaires décidés sur place s&apos;ajoutent au document de vente.</p>
        <DocFooter payment className="mt-4" />
      </PrintFrame>
    </div>
  );
}

/** Trois documents à remettre en main propre : fiche de mission (équipe), consignes à l'éleveur, matériel et stock emportés. */
export function MissionPrints({ m }: { m: Mission }) {
  const { db } = useDemo();
  const [open, setOpen] = useState<"" | "fiche" | "consignes" | "stock">("");
  const farms = db.farms.filter((f) => m.farmIds.includes(f.id));
  const client = m.clientIds[0] ? clientName(db, m.clientIds[0]) : farms[0] ? clientName(db, farms[0].clientId) : "";
  const team = [m.leaderId, ...m.teamIds.filter((x) => x !== m.leaderId)].map((u) => userName(db, u));
  const close = () => setOpen("");
  const Row = ({ k, v }: { k: string; v?: React.ReactNode }) => (v ? <tr><td className="w-40 py-0.5 align-top text-gray-600">{k}</td><td className="py-0.5">{v}</td></tr> : null);
  const Lines = ({ t }: { t?: string }) => <p className="whitespace-pre-line">{t?.trim() || "—"}</p>;
  const stockTable = (
    <table className="w-full text-[11px]">
      <thead>
        <tr className="border-b border-gray-400"><th className="py-1 text-start">Produit</th><th className="py-1 text-start">Lot</th><th className="py-1 text-end">Sorti</th><th className="py-1 text-end">Volume</th><th className="py-1 text-end">Utilisé</th><th className="py-1 text-end">Rapporté</th></tr>
      </thead>
      <tbody>
        {m.stock.map((s) => (
          <tr key={s.id} className="border-b border-gray-200">
            <td className="py-1.5">{productName(db, s.productId)}{s.containerId ? " (flacon entamé)" : ""}</td>
            <td className="py-1.5">{lotRef(db, s.lotId)}</td>
            <td className="py-1.5 text-end">{s.transferred}</td>
            <td className="py-1.5 text-end">{s.vol ? `${s.vol.out} ${s.vol.unit}` : ""}</td>
            <td className="py-1.5 text-end">…………</td>
            <td className="py-1.5 text-end">…………</td>
          </tr>
        ))}
        {!m.stock.length && <tr><td colSpan={6} className="py-2 text-gray-500">Aucun produit transféré pour l&apos;instant.</td></tr>}
      </tbody>
    </table>
  );
  const equipment = (
    <table className="w-full text-[11px]">
      <thead><tr className="border-b border-gray-400"><th className="py-1 text-start">Matériel</th><th className="w-16 py-1">Départ</th><th className="w-16 py-1">Retour</th></tr></thead>
      <tbody>
        {(m.equipment ?? []).map((e) => <tr key={e} className="border-b border-gray-200"><td className="py-1.5">{e}</td><td className="text-center">☐</td><td className="text-center">☐</td></tr>)}
        {!(m.equipment ?? []).length && <tr><td colSpan={3} className="py-2 text-gray-500">Aucun matériel noté (Modifier la mission › Matériel à emporter).</td></tr>}
      </tbody>
    </table>
  );
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="outline" onClick={() => setOpen("fiche")}>Fiche de mission (équipe)</Button>
      <Button size="sm" variant="outline" onClick={() => setOpen("consignes")}>Consignes à l&apos;éleveur</Button>
      <Button size="sm" variant="outline" onClick={() => setOpen("stock")}>Matériel et stock emportés</Button>

      <PrintFrame open={open === "fiche"} onClose={close} title={`Fiche de mission ${m.code}`}>
        <PrintHeader title="Fiche de mission" sub={<p>{m.code} · {RURAL_LABEL[ruralTypeOf(m)]} · {labelOf("serviceType", m.serviceType)}</p>} />
        <table className="mt-3 w-full text-[11px]">
          <tbody>
            <Row k="Objet" v={m.objective} />
            <Row k="Dates" v={`${formatDate(m.date)}${m.endDate !== m.date ? ` → ${formatDate(m.endDate)}` : ""}`} />
            <Row k="Départ prévu" v={m.departAt ? formatDateTime(m.departAt) : "à préciser"} />
            <Row k="Retour prévu" v={m.returnAt ? formatDateTime(m.returnAt) : undefined} />
            <Row k="Rendez-vous" v={m.meetingPoint} />
            <Row k="Responsable" v={userName(db, m.leaderId)} />
            <Row k="Équipe" v={team.join(", ")} />
            <Row k="Éleveur" v={client} />
            <Row k="Exploitation(s)" v={farms.map((f) => `${f.name}${f.location ? ` (${f.location})` : ""}${f.managerPhone ? ` · ${f.managerPhone}` : ""}`).join(" ; ") || m.location} />
          </tbody>
        </table>
        <h2 className="mt-3 border-b border-gray-300 text-[12px] font-bold">Interventions prévues</h2>
        <ul className="list-disc ps-4 text-[11px]">{m.plannedInterventions.map((p) => <li key={p}>{p}</li>)}</ul>
        <h2 className="mt-3 border-b border-gray-300 text-[12px] font-bold">Consignes à l&apos;équipe</h2>
        <div className="text-[11px]"><Lines t={m.teamDirectives} /></div>
        <h2 className="mt-3 border-b border-gray-300 text-[12px] font-bold">Matériel à emporter</h2>
        {equipment}
        <h2 className="mt-3 border-b border-gray-300 text-[12px] font-bold">Produits emportés</h2>
        {stockTable}
        {m.estimate && <p className="mt-3 text-[11px]">Estimation communiquée au client : <strong>{estimateTotal(m.estimate).toLocaleString("fr-FR")} F</strong></p>}
        <div className="mt-8 grid grid-cols-2 gap-8 text-[11px]">
          <div className="border-t border-gray-400 pt-1">Départ — signature du responsable</div>
          <div className="border-t border-gray-400 pt-1">Retour — signature et heure</div>
        </div>
      </PrintFrame>

      <PrintFrame footer={false} open={open === "consignes"} onClose={close} title={`Consignes ${m.code}`}>
        <PrintHeader forClient title="Consignes avant notre passage" sub={<p>{m.code} · {RURAL_LABEL[ruralTypeOf(m)]}</p>} />
        <p className="mt-3 text-[12px]">À l&apos;attention de <strong>{client || "l'éleveur"}</strong>{farms.length ? ` — ${farms.map((f) => f.name).join(", ")}` : ""}</p>
        <p className="text-[12px]">Passage prévu le <strong>{formatDate(m.date)}</strong>{m.departAt ? <> (départ du cabinet à {m.departAt.slice(11, 16)})</> : null}. Équipe : {team.join(", ")}.</p>
        <h2 className="mt-3 border-b border-gray-300 text-[12px] font-bold">Merci de préparer</h2>
        <div className="text-[12px]"><Lines t={m.farmerDirectives} /></div>
        <h2 className="mt-3 border-b border-gray-300 text-[12px] font-bold">Ce que nous ferons</h2>
        <ul className="list-disc ps-4 text-[12px]">{m.plannedInterventions.map((p) => <li key={p}>{p}</li>)}</ul>
        {m.estimate && (
          <>
            <h2 className="mt-3 border-b border-gray-300 text-[12px] font-bold">Estimation des frais</h2>
            <ul className="text-[12px]">{m.estimate.lines.map((l) => <li key={l.id}>{l.label}{l.qty !== 1 ? ` × ${l.qty}` : ""} : {(l.qty * l.unitPrice).toLocaleString("fr-FR")} F</li>)}</ul>
            <p className="text-[12px] font-bold">Total estimé : {estimateTotal(m.estimate).toLocaleString("fr-FR")} F</p>
            {m.estimate.note && <p className="text-[10px] text-gray-600">{m.estimate.note}</p>}
          </>
        )}
        <DocFooter payment className="mt-4" />
      </PrintFrame>

      <PrintFrame open={open === "stock"} onClose={close} title={`Matériel et stock ${m.code}`}>
        <PrintHeader title="Matériel et stock emportés" sub={<p>{m.code} · {formatDate(m.date)} · responsable {userName(db, m.leaderId)}</p>} />
        <h2 className="mt-3 border-b border-gray-300 text-[12px] font-bold">Produits (à compléter au retour)</h2>
        {stockTable}
        <p className="mt-1 text-[10px] text-gray-600">Liquides : notez le volume utilisé et ce qu&apos;il reste dans le flacon (ex. flacon de 100 mL emporté avec 50 mL, 20 mL utilisés : il reste 30 mL).</p>
        <h2 className="mt-3 border-b border-gray-300 text-[12px] font-bold">Matériel</h2>
        {equipment}
        <div className="mt-8 grid grid-cols-2 gap-8 text-[11px]">
          <div className="border-t border-gray-400 pt-1">Remis par (pharmacie)</div>
          <div className="border-t border-gray-400 pt-1">Reçu par (équipe)</div>
        </div>
      </PrintFrame>
    </div>
  );
}

type ProdLine = FieldProductLine & { id: string; label: string; unit: string; max?: number };

/**
 * Facturation d'une intervention de terrain (mission, visite, exploitation) :
 * prestations (reprises de l'estimation + actes faits sur place) et produits utilisés,
 * pris dans le stock emporté ou directement dans la pharmacie.
 */
export function FieldBilling({ mission, farmId, clientIds }: { mission?: Mission; farmId?: string; clientIds: string[] }) {
  const { db, run, can, establishment, today } = useDemo();
  const router = useRouter();
  const m = mission;
  const [clientId, setClientId] = useState(clientIds[0] ?? "");
  const [services, setServices] = useState<SvcLine[]>(() => (m ? (m.estimate?.lines ?? defaultEstimate(db, m)).filter((l) => l.kind !== "produit").map((l) => ({ ...l, id: uid("el") })) : []));
  const fromMission: ProdLine[] = (m?.stock ?? [])
    .filter((s) => !s.reconciled)
    .map((s) => {
      const name = productName(db, s.productId);
      if (s.vol) {
        const free = Math.max(0, Math.round((s.vol.out - s.vol.used - s.vol.lost - s.vol.back - s.vol.billed) * 100) / 100);
        return { id: s.id, from: "mission", lineId: s.id, productId: s.productId, qty: 0, unitPrice: volumeUnitPrice(db, s.productId, s.vol.capacity), label: `${name} (lot ${lotRef(db, s.lotId)})`, unit: s.vol.unit, max: free };
      }
      const free = s.transferred - s.consumed - s.lost - s.returned - (s.billed ?? 0);
      const p = db.products.find((x) => x.id === s.productId);
      return { id: s.id, from: "mission", lineId: s.id, productId: s.productId, qty: Math.max(0, Math.min(free, s.delivered - (s.billed ?? 0))), unitPrice: p?.salePrice ?? 0, label: `${name} (lot ${lotRef(db, s.lotId)})`, unit: (p?.saleUnit || "unité").toLowerCase(), max: free };
    });
  const [prods, setProds] = useState<ProdLine[]>(fromMission);
  const [pharmaPick, setPharmaPick] = useState("");
  const [split, setSplit] = useState(!!db.settings.splitSales);
  const sellable = useMemo(
    () => db.products.filter((p) => p.status === "actif" && (p.salePrice ?? 0) > 0 && productStock(db, p.id, establishment?.id, today) > 0).sort((a, b) => a.name.localeCompare(b.name, "fr")),
    [db, establishment, today],
  );
  const setP = (id: string, patch: Partial<ProdLine>) => setProds((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  const svcTotal = services.reduce((t, l) => t + l.qty * l.unitPrice, 0);
  const prodTotal = prods.reduce((t, l) => t + (l.qty > 0 ? l.qty * l.unitPrice : 0), 0);
  const over = prods.some((l) => l.max !== undefined && l.qty > l.max + 1e-6);
  const existing = db.invoices.filter((i) => i.status !== "annulee" && (m ? i.lines.some((l) => l.source?.kind === "mission" && l.source.id === m.id) : farmId ? i.notes.includes(`Exploitation ${db.farms.find((f) => f.id === farmId)?.name}`) : false));
  const create = () => {
    const r = run(invoiceField, {
      clientId,
      missionId: m?.id,
      farmId,
      services: services.map(({ label, qty, unitPrice }) => ({ label, qty, unitPrice })),
      products: prods.filter((l) => l.qty > 0).map(({ from, lineId, productId, qty, unitPrice }) => ({ from, lineId, productId, qty, unitPrice })),
      opKey: uid("fb"),
      split,
    });
    if (r.ok && r.data) router.push(`/facturation/factures/${r.data}`);
  };
  return (
    <div className="space-y-5" data-testid="field-billing">
      {existing.length > 0 && (
        <div className="rounded-lg bg-gray-50 px-3 py-2 text-sm dark:bg-white/5">
          Déjà établi :{" "}
          {existing.map((i) => (
            <Link key={i.id} href={`/facturation/factures/${i.id}`} className="me-3 font-medium text-brand-600 hover:underline">
              {invoiceDocTitle(i)} {i.code} · {clientName(db, i.clientId)} · {labelOf("invoice", i.status)}
            </Link>
          ))}
        </div>
      )}
      <label className="block max-w-sm text-sm">
        <span className="mb-1 block font-medium text-gray-700 dark:text-gray-400">Client</span>
        <select value={clientId} onChange={(e) => setClientId(e.target.value)} className={cell}>
          {!clientIds.length && <option value="">Aucun client lié</option>}
          {clientIds.map((c) => <option key={c} value={c}>{clientName(db, c)}</option>)}
        </select>
      </label>

      <section className="space-y-2">
        <h4 className="text-sm font-semibold text-gray-800 dark:text-white/90">Prestations {m?.estimate ? <span className="font-normal text-gray-500">(reprises de l&apos;estimation : ajustez, ajoutez les actes faits sur place)</span> : null}</h4>
        <ServiceLines lines={services} setLines={setServices} editable />
      </section>

      <section className="space-y-2">
        <h4 className="text-sm font-semibold text-gray-800 dark:text-white/90">Produits utilisés</h4>
        {prods.length > 0 && (
          <div className="space-y-2">
            {prods.map((l) => (
              <div key={l.id} className="grid grid-cols-[1fr_6rem_7rem_1.5rem] items-center gap-2 sm:grid-cols-[1fr_8rem_7rem_8rem_7rem_1.5rem]" data-testid="field-product">
                <span className="col-span-4 text-sm sm:col-span-1">
                  {l.label}
                  <span className={cn("ms-1.5 rounded-full px-1.5 py-0.5 text-[11px]", l.from === "mission" ? "bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300" : "bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-400")}>
                    {l.from === "mission" ? "stock emporté" : "pharmacie"}
                  </span>
                  {l.max !== undefined && <span className={cn("ms-1.5 text-theme-xs", l.qty > l.max + 1e-6 ? "font-medium text-error-600" : "text-gray-500")}>dispo {l.max} {l.unit}</span>}
                </span>
                <DecimalInput aria-label={`Quantité ${l.label}`} min={0} value={l.qty || ""} placeholder="0" onChange={(e) => setP(l.id, { qty: Number(e.target.value) || 0 })} className={cn(cell, "text-end", l.max !== undefined && l.qty > l.max + 1e-6 && "border-error-400")} />
                <span className="text-theme-xs text-gray-500">{l.unit}</span>
                <DecimalInput aria-label={`Prix ${l.label}`} min={0} value={l.unitPrice} onChange={(e) => setP(l.id, { unitPrice: Number(e.target.value) || 0 })} className={cn(cell, "text-end")} />
                <span className="hidden text-end text-sm font-medium tabular-nums sm:block">{(l.qty * l.unitPrice).toLocaleString("fr-FR")} F</span>
                {l.from === "pharmacie" ? <button type="button" aria-label="Retirer" onClick={() => setProds((ls) => ls.filter((x) => x.id !== l.id))} className="text-lg text-gray-400 hover:text-error-600">×</button> : <span />}
              </div>
            ))}
          </div>
        )}
        {m && !fromMission.length && <p className="text-theme-xs text-gray-500">Aucun produit dans le stock emporté (ou déjà rapproché).</p>}
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Ajouter un produit de la pharmacie"
            value={pharmaPick}
            onChange={(e) => {
              const p = sellable.find((x) => x.id === e.target.value);
              setPharmaPick("");
              if (p) setProds((ls) => [...ls, { id: uid("fp"), from: "pharmacie", productId: p.id, qty: 1, unitPrice: p.salePrice, label: p.name, unit: (p.saleUnit || "unité").toLowerCase(), max: productStock(db, p.id, establishment?.id, today) }]);
            }}
            className={cn(cell, "w-auto max-w-72")}
          >
            <option value="">+ Produit pris directement à la pharmacie</option>
            {sellable.map((p) => <option key={p.id} value={p.id}>{p.name} — {p.salePrice.toLocaleString("fr-FR")} F (stock {productStock(db, p.id, establishment?.id, today)})</option>)}
          </select>
          <span className="text-theme-xs text-gray-500">Liquides suivis au volume : la quantité est en {"mL"}, le reste revient en flacon entamé au rapprochement.</span>
        </div>
      </section>

      <SplitChoice value={split} onChange={setSplit} />
      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-gray-100 pt-3 dark:border-gray-800">
        <span className="me-auto text-sm text-gray-600 dark:text-gray-400">
          Prestations {formatXOF(svcTotal)} + produits {formatXOF(prodTotal)} = <strong className="text-base text-gray-800 dark:text-white/90" data-testid="field-total">{formatXOF(svcTotal + prodTotal)}</strong>
        </span>
        <Button disabled={!clientId || over || !can("facturation", "create") || (svcTotal + prodTotal <= 0 && !services.length)} onClick={create}>
          {split && prodTotal > 0 && svcTotal > 0 ? "Créer les deux bons de livraison" : "Créer le bon de livraison"}
        </Button>
      </div>
      <p className="text-theme-xs text-gray-500">Le document s&apos;appelle « bon de livraison » tant que le numéro FNE n&apos;est pas saisi, puis « facture ». Il reste modifiable en brouillon.</p>
    </div>
  );
}

/** Fiches utiles pour cette mission : préparation de visite, soins, hygiène, pour les espèces de l'exploitation. */
export function MissionSheets({ m }: { m: Mission }) {
  const { db } = useDemo();
  const species = new Set(db.farms.filter((f) => m.farmIds.includes(f.id)).flatMap((f) => f.lots.map((l) => speciesOf(l.species))));
  const list = (db.protocols ?? []).filter((p) => p.status !== "archive" && ["avant_visite", "soins", "hygiene", "prise_en_charge"].includes(p.category) && (!p.species.length ? p.category !== "prise_en_charge" : p.species.some((x) => species.has(x))));
  return (
    <div className="text-sm" data-testid="mission-sheets">
      <p className="mb-1.5 text-theme-xs font-medium text-gray-500">Fiches utiles {species.size ? `(${[...species].join(", ")})` : ""} — à ouvrir et imprimer</p>
      {list.length ? (
        <div className="flex flex-wrap gap-1.5">
          {list.map((p) => (
            <Link key={p.id} href={`/protocoles/${p.id}`} className="rounded-full border border-gray-200 px-2.5 py-1 text-theme-xs text-gray-700 hover:border-brand-300 hover:bg-brand-25 dark:border-gray-700 dark:text-gray-300">
              {p.title}{p.status === "brouillon" ? " (brouillon)" : ""}
            </Link>
          ))}
        </div>
      ) : (
        <p className="text-theme-xs text-gray-500">Aucune fiche pour ces espèces. <Link href="/protocoles" className="text-brand-600 hover:underline">Importer les fiches modèles</Link> (préparation de visite par espèce, soins, hygiène).</p>
      )}
    </div>
  );
}

/** Un seul document, ou deux : consultation et actes d'un côté, pharmacie et produits de l'autre. */
export function SplitChoice({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div role="radiogroup" aria-label="Nombre de documents" className="flex flex-wrap items-center gap-2 text-sm" data-testid="split-choice">
      <span className="text-gray-600 dark:text-gray-400">Documents :</span>
      {[
        { v: false, label: "Un seul (tout ensemble)" },
        { v: true, label: "Deux : actes / pharmacie et produits" },
      ].map((o) => (
        <button key={String(o.v)} type="button" role="radio" aria-checked={value === o.v} onClick={() => onChange(o.v)} className={cn("rounded-full border px-3 py-1", value === o.v ? "border-brand-500 bg-brand-50 font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" : "border-gray-200 text-gray-600 dark:border-gray-700 dark:text-gray-400")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
