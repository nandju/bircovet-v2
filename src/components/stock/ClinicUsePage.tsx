"use client";
import { ProductFilter, productMatches } from "@/components/common/WorkTools";

import AppModal from "@/components/common/AppModal";
import EmptyState from "@/components/common/EmptyState";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Panel from "@/components/common/Panel";
import Thumb from "@/components/common/Thumb";
import { TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { PillIcon } from "@/icons";
import { clinicProducts, clinicStock, fmtQty, injectionPrice, type ClinicStock } from "@/lib/clinicUse";
import { formatDate, formatDateTime, formatXOF } from "@/lib/format";
import { closeContainer, moveToClinic, returnToPharmacy } from "@/lib/services/clinicUseService";
import { productStock } from "@/lib/calc";
import { vialAverages, vialForecast, vialResults } from "@/lib/vialMargin";
import type { OpenContainer } from "@/lib/types";
import { cn } from "@/utils";
import { useMemo, useState } from "react";
import DecimalInput from "@/components/form/input/DecimalInput";

const STATUS = {
  rupture: ["Rupture", "bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-300"],
  critique: ["À commander vite", "bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-300"],
  bas: ["À commander", "bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300"],
  ok: ["Suffisant", "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-300"],
} as const;

const days = (d: number) => (!Number.isFinite(d) ? "—" : d > 365 ? "plus d'un an" : `${Math.max(0, Math.floor(d))} j`);

/** Usage en clinique : ce qu'il reste dans les flacons entamés et en réserve, la consommation et la date de rupture prévue. */
export default function ClinicUsePage() {
  const { db, run, establishment, today } = useDemo();
  const [lookup,search]=useState("");
  const [closing, setClosing] = useState<OpenContainer | null>(null);
  const [reason, setReason] = useState("");
  const [moving, setMoving] = useState<{ id: string; units: number } | null>(null);
  const [margins, setMargins] = useState<string | null>(null);
  const rows: ClinicStock[] = useMemo(
    () => (establishment ? clinicProducts(db).map((p) => clinicStock(db, p, establishment.id, today)) : []).sort((a, b) => ["rupture", "critique", "bas", "ok"].indexOf(a.status) - ["rupture", "critique", "bas", "ok"].indexOf(b.status) || a.daysLeft - b.daysLeft),
    [db, establishment, today],
  );
  const recent = useMemo(() => {
    const out: { date: string; code: string; cid: string; patient: string; species: string; product: string; qty: string; price: number }[] = [];
    for (const c of db.consultations)
      if (c.establishmentId === establishment?.id)
        for (const a of c.administered ?? []) {
          if (!a.draws?.length) continue;
          const p = db.products.find((x) => x.id === a.productId);
          const pt = db.patients.find((x) => x.id === c.patientId);
          out.push({ date: c.date, code: c.code, cid: c.id, patient: pt?.name ?? "?", species: pt?.species ?? "", product: p?.brandName ?? p?.name ?? "?", qty: `${fmtQty(a.qty)} ${p?.clinicUse?.unit ?? ""} ${a.route}`, price: a.price });
        }
    return out.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 25);
  }, [db, establishment]);

  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb pageTitle="Usage en clinique" subtitle={`Injectables utilisés au cabinet à ${establishment?.name ?? ""} : ce qu'il reste, ce qui part, quand commander`} trail={[{ label: "Pharmacie et stock", href: "/stock" }]} />
      <ProductFilter value={lookup} change={search}/>
      {rows.length>0&&!rows.some(r=>productMatches(r.p,lookup))&&<p>Aucun résultat</p>}
      {rows.length === 0 ? (
        <EmptyState title="Aucun produit suivi en clinique" description="Dans la fiche d'un injectable (vitamines, antibiotique…), « Modifier → Usage en clinique » : contenance du flacon et tarif de l'injection par espèce." />
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {rows.filter(r=>productMatches(r.p,lookup)).map((r) => {
            const total = r.inOpen + r.fullUnits * r.cu.perStockUnit;
            const unit = r.cu.unit;
            return (
              <details key={r.p.id} className="rounded-3xl border border-gray-200/70 bg-white p-4 shadow-cliva sm:p-5 dark:border-gray-800 dark:bg-white/3">
                <summary className="cursor-pointer font-medium">{r.p.name} · {fmtQty(r.available)} {unit} · {r.status}</summary>
                <div className="flex items-start gap-3">
                  <Thumb src={r.p.photo} alt={r.p.name} size="md" fallback={<PillIcon className="size-5" />} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/stock/articles/${r.p.id}`} className="font-semibold text-gray-900 hover:text-brand-600 dark:text-white">{r.p.brandName ?? r.p.name}</Link>
                    <p className="text-theme-xs text-gray-500">{r.p.stockUnit} de {fmtQty(r.cu.perStockUnit)} {unit} · {r.cu.pricing === "unite" ? `${formatXOF(r.cu.defaultPrice)} / ${unit}` : `${formatXOF(r.cu.defaultPrice)} l'injection`}{r.cu.speciesPrices.length ? ` · ${r.cu.speciesPrices.map((s) => `${s.species} ${formatXOF(injectionPrice(r.cu, s.species, 1))}`).join(", ")}` : ""}</p>
                  </div>
                  <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-theme-xs font-medium", STATUS[r.status][1])}>{STATUS[r.status][0]}</span>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-theme-sm sm:grid-cols-4">
                  <div><dt className="text-theme-xs text-gray-500">Disponible</dt><dd className="text-lg font-semibold tabular-nums">{fmtQty(total)} {unit}</dd></div>
                  <div><dt className="text-theme-xs text-gray-500">{r.p.stockUnit}s pleins</dt><dd className="text-lg font-semibold tabular-nums">{r.fullUnits}</dd></div>
                  <div><dt className="text-theme-xs text-gray-500">Utilisé sur 30 j</dt><dd className="text-lg font-semibold tabular-nums">{fmtQty(r.usedLast30)} {unit}</dd></div>
                  <div><dt className="text-theme-xs text-gray-500">Rupture prévue dans</dt><dd className={cn("text-lg font-semibold tabular-nums", r.status !== "ok" && "text-error-600")}>{days(r.daysLeft)}</dd></div>
                </dl>
                {(() => {
                  const sealed = r.open.filter((c) => c.sealed);
                  const pharma = establishment ? productStock(db, r.p.id, establishment.id, today) : 0;
                  const f = vialForecast(r.p, r.perDay);
                  return (
                    <div className="mt-3 space-y-2 rounded-2xl bg-gray-50 p-3 text-theme-sm dark:bg-white/5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-gray-600 dark:text-gray-400">Pharmacie : <strong className="tabular-nums">{pharma}</strong> {r.p.stockUnit.toLowerCase()}(s) · Réserve clinique : <strong className="tabular-nums">{sealed.length}</strong> plein(s)</span>
                        {moving?.id === r.p.id ? (
                          <span className="ms-auto flex items-center gap-1.5">
                            <DecimalInput min={1} max={Math.max(1, pharma)} value={moving.units} onChange={(e) => setMoving({ id: r.p.id, units: Number(e.target.value) })} aria-label={`Nombre de ${r.p.stockUnit.toLowerCase()}s à mettre en clinique`} className="h-8 w-16 rounded-lg border border-gray-300 bg-white px-2 text-sm dark:border-gray-700 dark:bg-gray-900" />
                            <Button size="xs" onClick={() => run(moveToClinic, { productId: r.p.id, units: moving.units, opKey: `mv-clinic-${r.p.id}-${Date.now()}` }).ok && setMoving(null)}>Mettre en clinique</Button>
                            <Button size="xs" variant="ghost" onClick={() => setMoving(null)}>Annuler</Button>
                          </span>
                        ) : (
                          <Button size="xs" variant="outline" className="ms-auto" disabled={pharma < 1} onClick={() => setMoving({ id: r.p.id, units: 1 })}>Prendre à la pharmacie</Button>
                        )}
                      </div>
                      {sealed.length > 0 && (
                        <p className="text-theme-xs text-gray-500">
                          En réserve : {sealed.map((c) => `lot ${c.lotRef}`).join(", ")} ·{" "}
                          <button type="button" className="text-brand-600 underline" onClick={() => run(returnToPharmacy, { id: sealed[sealed.length - 1]!.id, opKey: `ret-${sealed[sealed.length - 1]!.id}` })}>en rendre un à la pharmacie</button>
                        </p>
                      )}
                      <p className="text-theme-xs text-gray-600 dark:text-gray-400">
                        Un {r.p.stockUnit.toLowerCase()} : {f.injections} injection(s) de {fmtQty(f.dose)} {f.unit} · recette prévue {formatXOF(f.revenue)} · achat {formatXOF(f.cost)} · <strong className={f.margin < 0 ? "text-error-600" : "text-success-700 dark:text-success-400"}>marge {formatXOF(f.margin)}</strong>{Number.isFinite(f.days) ? ` · dure environ ${days(f.days)}` : ""}
                        {" · "}<button type="button" className="text-brand-600 underline" onClick={() => setMargins(margins === r.p.id ? null : r.p.id)}>{margins === r.p.id ? "masquer le détail" : "marge réelle par flacon"}</button>
                      </p>
                      {margins === r.p.id && <VialTable productId={r.p.id} />}
                    </div>
                  );
                })()}
                {r.open.filter((c) => !c.sealed).map((c) => (
                  <div key={c.id} className="mt-3">
                    <div className="flex items-baseline justify-between gap-2 text-theme-xs text-gray-600 dark:text-gray-400">
                      <span>{r.p.stockUnit} entamé le {formatDate(c.openedAt)} · lot {c.lotRef}{c.useBy ? ` · à finir avant le ${formatDate(c.useBy)}` : ""}</span>
                      <button type="button" className="shrink-0 text-brand-600 underline" onClick={() => { setClosing(c); setReason(""); }}>Fermer</button>
                    </div>
                    <div className="mt-1 h-3 overflow-hidden rounded-full bg-gray-100 dark:bg-white/10" role="meter" aria-valuemin={0} aria-valuemax={c.capacity} aria-valuenow={c.remaining} aria-label={`Reste dans le ${r.p.stockUnit.toLowerCase()} entamé`}>
                      <div className={cn("h-full rounded-full", c.remaining / c.capacity < 0.2 ? "bg-error-500" : "bg-brand-500")} style={{ width: `${(c.remaining / c.capacity) * 100}%` }} />
                    </div>
                    <p className="mt-0.5 text-[11px] text-gray-500">Reste {fmtQty(c.remaining)} {unit} sur {fmtQty(c.capacity)}</p>
                  </div>
                ))}
                {r.open.filter((c) => !c.sealed).length === 0 && <p className="mt-3 text-theme-xs text-gray-500">Aucun {r.p.stockUnit.toLowerCase()} entamé : le prochain sera ouvert à la première injection.</p>}
                <p className="mt-2 text-[11px] text-gray-500">{r.injections30} injection(s) en consultation sur 30 jours · {r.perDay > 0 ? `${fmtQty(r.perDay)} ${unit} par jour en moyenne` : "pas encore de consommation"} · alerte à {r.cu.alertDays ?? 14} jours</p>
              </details>
            );
          })}
        </div>
      )}

      {recent.length > 0 && (
        <Panel title="Dernières injections en consultation">
          <div className="custom-scrollbar overflow-x-auto px-4">
            <table className="w-full min-w-[620px] text-theme-sm">
              <thead className="text-theme-xs text-gray-500">
                <tr className="border-b border-gray-100 dark:border-gray-800">
                  <th className="py-2 text-start font-medium">Date</th>
                  <th className="py-2 text-start font-medium">Patient</th>
                  <th className="py-2 text-start font-medium">Produit</th>
                  <th className="py-2 text-start font-medium">Quantité</th>
                  <th className="py-2 text-end font-medium">Facturé</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {recent.map((x, i) => (
                  <tr key={i}>
                    <td className="py-1.5 text-gray-500"><Link href={`/consultations/${x.cid}`} className="hover:text-brand-600">{formatDateTime(x.date)}</Link></td>
                    <td className="py-1.5">{x.patient} <span className="text-theme-xs text-gray-500">{x.species}</span></td>
                    <td className="py-1.5">{x.product}</td>
                    <td className="py-1.5">{x.qty}</td>
                    <td className="py-1.5 text-end tabular-nums">{formatXOF(x.price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {closing && (
        <AppModal isOpen onClose={() => setClosing(null)} title="Fermer le flacon entamé" description={`Reste ${fmtQty(closing.remaining)} : il sera compté comme perte.`} footer={<><Button variant="outline" onClick={() => setClosing(null)}>Annuler</Button><Button onClick={() => run(closeContainer, { id: closing.id, reason }).ok && setClosing(null)}>Fermer le flacon</Button></>}>
          <TextField label="Motif" value={reason} onChange={setReason} placeholder="Ex. contaminé, périmé après ouverture, renversé" />
        </AppModal>
      )}
    </div>
  );
}

/** Marge réelle de chaque flacon : coût d'achat, injections facturées, durée, perte. */
function VialTable({ productId }: { productId: string }) {
  const { db, today, establishment } = useDemo();
  const p = db.products.find((x) => x.id === productId);
  if (!p) return null;
  const list = vialResults(db, p, today, establishment?.id);
  const avg = vialAverages(list);
  if (!list.length) return <p className="text-theme-xs text-gray-500">Aucun flacon entamé pour l&apos;instant.</p>;
  return (
    <div className="space-y-1.5">
      {avg && <p className="text-theme-xs text-gray-600 dark:text-gray-400">Sur {avg.n} flacon(s) terminé(s) : recette moyenne {formatXOF(avg.revenue)}, marge moyenne <strong>{formatXOF(avg.margin)}</strong>, durée moyenne {avg.days} j, perte {avg.wastedPct} %.</p>}
      <div className="custom-scrollbar overflow-x-auto">
        <table className="w-full min-w-[520px] text-theme-xs">
          <thead className="text-gray-500"><tr>{["Lot", "Ouvert le", "Durée", "Injections", "Recette", "Achat", "Marge", "Perte"].map((h) => <th key={h} className="py-1 text-start font-medium">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
            {list.map((v) => (
              <tr key={v.container.id}>
                <td className="py-1">{v.container.lotRef}{v.container.closedAt ? "" : " (en cours)"}</td>
                <td className="py-1">{formatDate(v.container.firstUseAt ?? v.container.openedAt)}</td>
                <td className="py-1 tabular-nums">{v.days} j</td>
                <td className="py-1 tabular-nums">{v.injections.toLocaleString("fr-FR")}</td>
                <td className="py-1 tabular-nums">{formatXOF(v.revenue)}</td>
                <td className="py-1 tabular-nums">{formatXOF(v.cost)}</td>
                <td className={cn("py-1 tabular-nums font-medium", v.margin < 0 ? "text-error-600" : "text-success-700 dark:text-success-400")}>{formatXOF(v.margin)}</td>
                <td className="py-1 tabular-nums">{v.wasted ? `${fmtQty(v.wasted)} ${p.clinicUse?.unit ?? ""}` : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
