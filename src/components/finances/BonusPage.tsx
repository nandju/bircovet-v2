"use client";

import ComponentCard from "@/components/common/ComponentCard";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { NumberField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { bonusFigures, DEFAULT_BONUS_RULES } from "@/lib/bonuses";
import { userName } from "@/lib/calc";
import { formatXOF } from "@/lib/format";
import { reopenBonusProposal, saveBonusProposal, saveBonusRules } from "@/lib/services/bonusService";
import type { BonusRules } from "@/lib/types";
import { useEffect, useMemo, useState } from "react";
import DecimalInput from "@/components/form/input/DecimalInput";

/** Primes d'équipe : chiffre fait par chacun (week-end, sorties), proposition calculée, ajustée puis validée par le DG. */
export default function BonusPage() {
  const { db, run, today, user } = useDemo();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [rules, setRules] = useState<BonusRules>(db.bonusRules ?? DEFAULT_BONUS_RULES);
  const saved = (db.bonusProposals ?? []).find((p) => p.month === month);
  const figs = useMemo(() => bonusFigures(db, month, rules), [db, month, rules]);
  const [adj, setAdj] = useState<Record<string, { final: number; note: string }>>({});
  useEffect(() => {
    setAdj(Object.fromEntries((saved?.lines ?? []).map((l) => [l.userId, { final: l.final, note: l.note ?? "" }])));
  }, [saved?.id, saved?.status, month]);
  const isDg = user?.roleId === "dg";
  const locked = saved?.status === "validee";
  const finalOf = (uid: string, proposed: number) => adj[uid]?.final ?? proposed;
  const total = figs.reduce((s, f) => s + finalOf(f.userId, f.proposed), 0);
  const lines = () => figs.map((f) => ({ userId: f.userId, final: finalOf(f.userId, f.proposed), note: adj[f.userId]?.note }));

  return (
    <div className="space-y-4">
      <PageBreadcrumb pageTitle="Primes d'équipe" subtitle="Propositions de primes selon le chiffre fait le week-end et en sortie : vous ajustez, puis vous validez" trail={[{ label: "Finances", href: "/finances" }]} />
      <ComponentCard title="Règles de calcul" desc="Taux d'exemple, à ajuster selon votre politique : la prime proposée est un pourcentage du chiffre attribué à chaque personne." collapsible="open" foldKey="primes-regles">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <NumberField label="Week-end (samedi, dimanche)" suffix="%" value={rules.weekendPct} onChange={(x) => setRules({ ...rules, weekendPct: x || 0 })} min={0} max={50} step={0.5} disabled={!isDg} />
          <NumberField label="Sorties (domicile, urgence, élevage)" suffix="%" value={rules.outingPct} onChange={(x) => setRules({ ...rules, outingPct: x || 0 })} min={0} max={50} step={0.5} disabled={!isDg} />
          <NumberField label="Tout le chiffre au-delà du seuil" suffix="%" value={rules.overallPct} onChange={(x) => setRules({ ...rules, overallPct: x || 0 })} min={0} max={50} step={0.5} disabled={!isDg} />
          <NumberField label="Seuil mensuel" suffix="FCFA" value={rules.threshold} onChange={(x) => setRules({ ...rules, threshold: x || 0 })} min={0} step={10000} disabled={!isDg} />
        </div>
        {isDg && <div className="mt-3"><Button size="sm" variant="outline" onClick={() => run(saveBonusRules, rules)}>Enregistrer ces taux</Button></div>}
        <p className="mt-2 text-theme-xs text-gray-500">Le chiffre est attribué à la personne qui a reçu l&apos;animal (consultation), au vétérinaire de la prise en charge d&apos;élevage, sinon au vendeur. Un chiffre fait un samedi en sortie compte dans les deux parts.</p>
      </ComponentCard>
      <ComponentCard
        title={`Proposition de ${new Date(`${month}-15`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}`}
        desc={locked ? "Validée : les montants ne bougent plus (rouvrir pour corriger)." : "Montants proposés par Cliva : modifiez la colonne « Prime retenue » si besoin."}
        actions={<input type="month" aria-label="Mois" value={month} max={today.slice(0, 7)} onChange={(e) => setMonth(e.target.value)} className="h-9 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" />}
      >
        {figs.length === 0 ? (
          <p className="text-sm text-gray-500">Aucun chiffre facturé ce mois-ci.</p>
        ) : (
          <div className="overflow-x-auto" data-testid="bonus-table">
            <table className="w-full text-theme-sm">
              <thead>
                <tr className="border-b border-gray-200 text-left text-theme-xs text-gray-500 dark:border-gray-800">
                  <th className="py-2 pe-3">Personne</th><th className="pe-3 text-end">Chiffre</th><th className="pe-3 text-end">dont week-end</th><th className="pe-3 text-end">dont sorties</th><th className="pe-3 text-end">Proposé</th><th className="pe-3 text-end">Prime retenue</th><th>Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {figs.map((f) => (
                  <tr key={f.userId}>
                    <td className="py-2 pe-3 font-medium">{userName(db, f.userId)} <span className="text-theme-xs text-gray-500">({f.count} facture{f.count > 1 ? "s" : ""})</span></td>
                    <td className="pe-3 text-end tabular-nums">{formatXOF(f.revenue)}</td>
                    <td className="pe-3 text-end tabular-nums">{formatXOF(f.weekend)}</td>
                    <td className="pe-3 text-end tabular-nums">{formatXOF(f.outings)}</td>
                    <td className="pe-3 text-end tabular-nums text-gray-500">{formatXOF(f.proposed)}</td>
                    <td className="pe-3 text-end">
                      <DecimalInput aria-label={`Prime de ${userName(db, f.userId)}`} min={0} step={500} disabled={!isDg || locked} value={finalOf(f.userId, f.proposed)} onChange={(e) => setAdj({ ...adj, [f.userId]: { final: Number(e.target.value), note: adj[f.userId]?.note ?? "" } })} className="h-9 w-28 rounded-lg border border-gray-300 bg-transparent px-2 text-end tabular-nums dark:border-gray-700" />
                    </td>
                    <td><input aria-label="Note" disabled={!isDg || locked} value={adj[f.userId]?.note ?? ""} onChange={(e) => setAdj({ ...adj, [f.userId]: { final: finalOf(f.userId, f.proposed), note: e.target.value } })} placeholder="Ex. très présent le week-end" className="h-9 w-48 rounded-lg border border-gray-300 bg-transparent px-2 dark:border-gray-700" /></td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr className="border-t border-gray-300 font-semibold dark:border-gray-700"><td className="py-2" colSpan={5}>Total des primes</td><td className="pe-3 text-end tabular-nums">{formatXOF(total)}</td><td /></tr></tfoot>
            </table>
          </div>
        )}
        {isDg && figs.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {locked ? (
              <Button size="sm" variant="outline" onClick={() => run(reopenBonusProposal, { month })}>Rouvrir pour corriger</Button>
            ) : (
              <>
                <Button size="sm" variant="outline" onClick={() => run(saveBonusProposal, { month, lines: lines() })}>Enregistrer le brouillon</Button>
                <Button size="sm" variant="accent" onClick={() => run(saveBonusProposal, { month, lines: lines(), validate: true })}>Valider les primes</Button>
              </>
            )}
            <span className="self-center text-theme-xs text-gray-500">La validation ne paie rien : enregistrez le versement en dépense (catégorie Salaires et primes) le jour du paiement.</span>
          </div>
        )}
      </ComponentCard>
    </div>
  );
}
