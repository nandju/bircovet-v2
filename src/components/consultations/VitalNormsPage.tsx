"use client";

/**
 * Normes des constantes par espèce : la référence utilisée pour signaler hypothermie, hyperthermie,
 * bradycardie, tachycardie, bradypnée et tachypnée pendant la saisie. Le DG et les vétérinaires peuvent
 * ajuster une espèce (ou en ajouter une) ; « Rétablir » revient aux valeurs de départ.
 */
import ComponentCard from "@/components/common/ComponentCard";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { FormGrid, NumberField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { Modal } from "@/components/ui/modal";
import { useDemo } from "@/context/DemoStoreContext";
import { RESPONSIBLE_VET_ROLES, roleIn } from "@/lib/permissions";
import { saveVitalNorm } from "@/lib/services/normsService";
import { VITAL_NORMS, vitalNorm, type VitalNorm } from "@/lib/vitals";
import { useState } from "react";
import { NEWBORN_REFS, rangeText } from "@/lib/newbornRefs";
import { YOUNG_PROFILES } from "@/lib/young";
import { BREED_NORMS, normText } from "@/lib/breedNorms";

export default function VitalNormsPage() {
  const [breedSp, setBreedSp] = useState("Chien");
  const { db, run, user } = useDemo();
  const [edit, setEdit] = useState<{ species: string; norm: VitalNorm; isNew?: boolean } | null>(null);
  const canEdit = !!user && roleIn(user.roleId, RESPONSIBLE_VET_ROLES);
  const overrides = db.settings.vitalNorms ?? {};
  const species = [...new Set([...Object.keys(VITAL_NORMS), ...Object.keys(overrides)])];
  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb
        pageTitle="Normes des constantes"
        subtitle="Repères de l'adulte au repos, utilisés pour signaler les écarts pendant la saisie"
        trail={[{ label: "Prévention et conseils", href: "/prophylaxie" }]}
        actions={canEdit && <Button size="sm" variant="outline" onClick={() => setEdit({ species: "", norm: { tMin: 0, tMax: 0, hrMin: 0, hrMax: 0, rrMin: 0, rrMax: 0 }, isNew: true })}>Ajouter une espèce</Button>}
      />
      <ComponentCard title="Par espèce" desc="Chez le jeune (moins de 6 mois), les fréquences cardiaque et respiratoire acceptées sont plus hautes. Le stress, la chaleur et l'effort font monter les valeurs : un écart se lit avec l'examen.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-theme-xs text-gray-500 dark:border-gray-800">
                <th className="py-2 text-start font-medium">Espèce</th>
                <th className="py-2 text-end font-medium">Température (°C)</th>
                <th className="py-2 text-end font-medium">Fréq. cardiaque (/min)</th>
                <th className="py-2 text-end font-medium">Fréq. respiratoire (/min)</th>
                <th className="py-2" />
              </tr>
            </thead>
            <tbody>
              {species.map((sp) => {
                const n = vitalNorm(sp, { overrides });
                if (!n) return null;
                const custom = !!overrides[sp];
                return (
                  <tr key={sp} className="border-b border-gray-50 dark:border-gray-800/60">
                    <td className="py-2 font-medium text-gray-800 dark:text-white/90">{sp}{custom && <span className="ms-2 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">ajustée</span>}</td>
                    <td className="py-2 text-end tabular-nums">{n.tMin} – {n.tMax}</td>
                    <td className="py-2 text-end tabular-nums">{n.hrMin} – {n.hrMax}</td>
                    <td className="py-2 text-end tabular-nums">{n.rrMin} – {n.rrMax}</td>
                    <td className="py-2 text-end">
                      {canEdit && <Button size="xs" variant="ghost" onClick={() => setEdit({ species: sp, norm: { tMin: n.tMin, tMax: n.tMax, hrMin: n.hrMin, hrMax: n.hrMax, rrMin: n.rrMin, rrMax: n.rrMax } })}>Modifier</Button>}
                      {canEdit && custom && <Button size="xs" variant="ghost" onClick={() => run(saveVitalNorm, { species: sp, norm: null })}>{VITAL_NORMS[sp] ? "Rétablir" : "Retirer"}</Button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-theme-xs text-gray-500">Valeurs de départ : repères usuels des manuels de médecine vétérinaire, à adapter à vos animaux et à votre climat. Les signalements aident à repérer, ils ne posent pas le diagnostic.</p>
      </ComponentCard>
      <ComponentCard title="Ce qui est signalé">
        <ul className="grid grid-cols-1 gap-1 text-theme-sm text-gray-700 sm:grid-cols-2 dark:text-gray-300">
          <li><strong>Hypothermie</strong> : sous le minimum (marquée à plus de 1 °C en dessous)</li>
          <li><strong>Hyperthermie</strong> : au-dessus du maximum (marquée à plus de 1,5 °C : fièvre forte ou coup de chaleur)</li>
          <li><strong>Bradycardie / tachycardie</strong> : fréquence cardiaque hors norme</li>
          <li><strong>Bradypnée / tachypnée</strong> : fréquence respiratoire hors norme</li>
          <li><strong>TRC allongé</strong> (plus de 2 s), muqueuses pâles, cyanosées ou ictériques</li>
          <li><strong>Déshydratation</strong> 5 % et plus, douleur 5/10 et plus, glycémie basse ou haute</li>
        </ul>
      </ComponentCard>

      <ComponentCard title="Constantes des nouveau-nés" desc="Repères selon l'âge, tirés des références citées ; indicatifs, à valider. Dans l'examen d'une portée, la clinique peut les remplacer par ses propres bornes." collapsible="open" foldKey="norms-newborn">
        <div className="overflow-x-auto" data-testid="newborn-norms">
          <table className="w-full text-theme-sm">
            <thead><tr className="border-b border-gray-200 text-left text-theme-xs text-gray-500 dark:border-gray-800"><th className="py-2 pe-3">Petit</th><th className="pe-3">Température (°C)</th><th className="pe-3">Fréquence cardiaque</th><th className="pe-3">Fréquence respiratoire</th><th>Sources</th></tr></thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {(Object.keys(NEWBORN_REFS) as (keyof typeof NEWBORN_REFS)[]).map((k) => {
                const r = NEWBORN_REFS[k]!;
                const cell = (p: string) => (r.params[p] ?? []).map((x, i, a) => `${rangeText(x)} (${i === 0 ? "0" : a[i - 1]!.upToDays + 1}–${x.upToDays} j)`).join(" · ") || "—";
                return <tr key={k}><td className="py-2 pe-3 font-medium">{YOUNG_PROFILES[k].young}</td><td className="pe-3">{cell("temperature")}</td><td className="pe-3">{cell("heartRate")}</td><td className="pe-3">{cell("respRate")}</td><td className="text-theme-xs text-gray-500">{r.sources.join(" ; ")}</td></tr>;
              })}
            </tbody>
          </table>
        </div>
      </ComponentCard>

      <ComponentCard title="Mensurations de l'adulte par race" desc="Poids et hauteur au garrot, mâles et femelles confondus : ordres de grandeur des standards de race, indicatifs, à valider. En consultation, le poids d'un adulte est situé par rapport à sa race." collapsible="closed" foldKey="norms-breeds">
        <div className="mb-2 flex flex-wrap gap-1.5">{Object.keys(BREED_NORMS).map((sp) => <button key={sp} type="button" onClick={() => setBreedSp(sp)} className={breedSp === sp ? "rounded-full border border-brand-500 bg-brand-50 px-3 py-1 text-xs text-brand-700" : "rounded-full border border-gray-300 px-3 py-1 text-xs text-gray-600"}>{sp}</button>)}</div>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-1 text-theme-sm sm:grid-cols-2 xl:grid-cols-3" data-testid="breed-norms">
          {Object.entries(BREED_NORMS[breedSp] ?? {}).sort((a, b) => a[0].localeCompare(b[0], "fr")).map(([b, n]) => <div key={b} className="flex items-baseline justify-between gap-2 border-b border-gray-100 py-1 dark:border-gray-800"><dt className="text-gray-700 dark:text-gray-300">{b}</dt><dd className="text-end tabular-nums text-gray-600">{normText(n)}</dd></div>)}
        </dl>
      </ComponentCard>

      {edit && (
        <Modal isOpen onClose={() => setEdit(null)} className="max-w-lg p-6">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">{edit.isNew ? "Ajouter une espèce" : `Normes : ${edit.species}`}</h3>
          <div className="mt-4 space-y-3">
            {edit.isNew && <TextField label="Espèce" required value={edit.species} onChange={(species) => setEdit({ ...edit, species })} placeholder="Ex. Cobaye, Furet, Pintade" hint="Même nom que l'espèce sur la fiche de l'animal." />}
            <FormGrid>
              <NumberField label="Température min" suffix="°C" step={0.1} value={edit.norm.tMin || NaN} onChange={(x) => setEdit({ ...edit, norm: { ...edit.norm, tMin: x } })} />
              <NumberField label="Température max" suffix="°C" step={0.1} value={edit.norm.tMax || NaN} onChange={(x) => setEdit({ ...edit, norm: { ...edit.norm, tMax: x } })} />
              <NumberField label="FC min" suffix="/min" value={edit.norm.hrMin || NaN} onChange={(x) => setEdit({ ...edit, norm: { ...edit.norm, hrMin: x } })} />
              <NumberField label="FC max" suffix="/min" value={edit.norm.hrMax || NaN} onChange={(x) => setEdit({ ...edit, norm: { ...edit.norm, hrMax: x } })} />
              <NumberField label="FR min" suffix="/min" value={edit.norm.rrMin || NaN} onChange={(x) => setEdit({ ...edit, norm: { ...edit.norm, rrMin: x } })} />
              <NumberField label="FR max" suffix="/min" value={edit.norm.rrMax || NaN} onChange={(x) => setEdit({ ...edit, norm: { ...edit.norm, rrMax: x } })} />
            </FormGrid>
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => setEdit(null)}>Annuler</Button>
            <Button size="sm" onClick={() => { if (run(saveVitalNorm, { species: edit.species, norm: edit.norm }).ok) setEdit(null); }}>Enregistrer</Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
