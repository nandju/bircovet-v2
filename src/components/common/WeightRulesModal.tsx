"use client";

import AppModal from "@/components/common/AppModal";
import { FormGrid, NumberField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { checkGroups, pctText, stateLabel, weightChecks } from "@/lib/breedWeight";
import { userName } from "@/lib/calc";
import { formatDate } from "@/lib/format";
import { baseRole } from "@/lib/permissions";
import { saveWeightStates } from "@/lib/services/careService";
import { useMemo, useState } from "react";

const val = (x: number) => (Number.isFinite(x) ? x : undefined);

/** v133 : pourcentages d'état corporel choisis par la clinique, et ce que disent ses propres pesées. */
export default function WeightRulesModal({ onClose }: { onClose: () => void }) {
  const { db, run, user } = useDemo();
  const w = db.settings.weightStates;
  const [v, setV] = useState<{ veryThin?: number; thin?: number; fat?: number }>({ veryThin: w?.veryThin, thin: w?.thin, fat: w?.fat });
  const edit = ["dg", "vet"].includes(baseRole(user?.roleId) ?? "");
  const checks = useMemo(() => weightChecks(db), [db]);
  const tables = [
    { title: "Par race", rows: checkGroups(checks, (c) => c.breed) },
    { title: "Par état corporel", rows: checkGroups(checks, (c) => stateLabel(c.state) || "Non précisé") },
  ];
  return (
    <AppModal isOpen onClose={onClose} size="lg" title="Poids estimé : corrections et vérification" description="Pour les bovins, moutons et chèvres mesurés au ruban."
      footer={<><Button size="sm" variant="outline" onClick={onClose}>{edit ? "Annuler" : "Fermer"}</Button>{edit && <Button size="sm" onClick={() => { if (run(saveWeightStates, v).ok) onClose(); }}>Enregistrer</Button>}</>}>
      <div className="space-y-6" data-testid="weight-rules">
        <section className="space-y-3">
          <h4 className="text-sm font-semibold text-gray-900 dark:text-white">Correction selon l&apos;état corporel</h4>
          <FormGrid cols={3}>
            <NumberField label="Très maigre : retirer" suffix="%" value={v.veryThin ?? NaN} min={0} max={30} step={0.5} disabled={!edit} onChange={(x) => setV({ ...v, veryThin: val(x) })} />
            <NumberField label="Maigre : retirer" suffix="%" value={v.thin ?? NaN} min={0} max={30} step={0.5} disabled={!edit} onChange={(x) => setV({ ...v, thin: val(x) })} />
            <NumberField label="Gras : ajouter" suffix="%" value={v.fat ?? NaN} min={0} max={30} step={0.5} disabled={!edit} onChange={(x) => setV({ ...v, fat: val(x) })} />
          </FormGrid>
          <p className="text-theme-sm text-gray-600 dark:text-gray-400">Choix du vétérinaire, pas une valeur scientifique. Case vide : pas de correction. Un animal maigre a déjà un tour de poitrine plus petit : restez prudent.{w ? ` Réglé par ${userName(db, w.byId)} le ${formatDate(w.at)}.` : ""}</p>
        </section>
        <section className="space-y-3">
          <h4 className="text-sm font-semibold text-gray-900 dark:text-white">Vos pesées face à la formule</h4>
          <p className="text-theme-sm text-gray-600 dark:text-gray-400">Quand vous pesez un animal, notez aussi son tour de poitrine, sa race et son état. Un écart de − 10 % veut dire que vos animaux pèsent 10 % de moins que l&apos;estimation. Sur peu d&apos;animaux, la moyenne peut tromper.</p>
          {!checks.length && <p className="rounded-xl bg-gray-50 p-3 text-sm text-gray-600 dark:bg-white/5 dark:text-gray-400">Aucun animal pesé et mesuré le même jour pour l&apos;instant.</p>}
          {checks.length > 0 && tables.map((t) => (
            <table key={t.title} className="w-full text-sm">
              <thead><tr className="border-b border-gray-200 text-theme-xs text-gray-500 dark:border-gray-800"><th className="py-2 pe-3 text-start font-medium">{t.title}</th><th className="py-2 pe-3 text-end font-medium">Animaux</th><th className="py-2 pe-3 text-end font-medium">Écart moyen</th><th className="py-2 text-end font-medium">Erreur habituelle</th></tr></thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">{t.rows.map((r) => <tr key={r.label}><td className="py-2 pe-3">{r.label}</td><td className="py-2 pe-3 text-end tabular-nums">{r.n}</td><td className="whitespace-nowrap py-2 pe-3 text-end tabular-nums">{pctText(r.gap)}</td><td className="whitespace-nowrap py-2 text-end tabular-nums">± {(Math.round(r.spread * 10) / 10).toLocaleString("fr-FR")} %</td></tr>)}</tbody>
            </table>
          ))}
        </section>
      </div>
    </AppModal>
  );
}
