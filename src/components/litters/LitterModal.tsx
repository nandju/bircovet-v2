"use client";

import AppModal from "@/components/common/AppModal";
import { FormGrid, NumberField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useRouter } from "@/i18n/navigation";
import { createLitter, type PuppyInput } from "@/lib/services/litterService";
import type { Patient } from "@/lib/types";
import { compressImage } from "@/utils/image";
import { profileOf, youngNameOf } from "@/lib/young";
import { useState } from "react";
import DecimalInput from "@/components/form/input/DecimalInput";

/** Couleurs de collier proposées pour distinguer les petits tant qu'ils n'ont pas de nom. */
export const MARKS: { label: string; color: string }[] = [
  { label: "rouge", color: "#E5484D" }, { label: "bleu", color: "#3E63DD" }, { label: "vert", color: "#30A46C" }, { label: "jaune", color: "#F5D90A" },
  { label: "orange", color: "#F76B15" }, { label: "violet", color: "#8E4EC6" }, { label: "rose", color: "#E93D82" }, { label: "noir", color: "#1C2024" },
  { label: "blanc", color: "#FFFFFF" }, { label: "marron", color: "#8D5A3B" }, { label: "gris", color: "#8B8D98" }, { label: "turquoise", color: "#12A594" },
];
export const markColor = (mark?: string) => MARKS.find((m) => mark?.toLowerCase().includes(m.label))?.color;

const blank = (i: number, big = false): PuppyInput => ({ sex: "inconnu", mark: big ? `boucle ${i + 1}` : `collier ${MARKS[i % MARKS.length]!.label}`, color: "", weightG: undefined });

/** Déclarer une portée : un dossier provisoire par petit (« Chiot 2 (collier bleu) »), rattaché à la mère. */
export default function LitterModal({ mother, onClose }: { mother: Patient; onClose: () => void }) {
  const { run, today } = useDemo();
  const router = useRouter();
  const [date, setDate] = useState(today);
  const [stillborn, setStillborn] = useState(0);
  const [father, setFather] = useState("");
  const prof = profileOf(mother);
  const names = youngNameOf(mother);
  const big = prof.weightUnit === "kg";
  const lot = prof.mode === "lot";
  const [hatched, setHatched] = useState(10);
  const [pups, setPups] = useState<PuppyInput[]>(() => Array.from({ length: big ? 1 : 4 }, (_, i) => blank(i, big)));
  const young = names.one.toLowerCase();
  const set = (i: number, patch: Partial<PuppyInput>) => setPups(pups.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  const save = () => {
    const r = run(createLitter, { motherId: mother.id, birthDate: date, puppies: lot ? [] : pups, stillborn, father, hatched: lot ? hatched : undefined });
    if (r.ok && r.data) {
      onClose();
      router.push(`/patients/portees/${r.data}`);
    }
  };
  return (
    <AppModal isOpen onClose={onClose} size="xl" title={lot ? `Déclarer une couvée de ${mother.name}` : `Déclarer ${big ? "une naissance" : "une portée"} de ${mother.name}`} description={lot ? `Les ${names.many} sont suivis en lot : nombre d'éclos, morts, pesée d'échantillon, eau, aliment, chaleur` : `Un dossier par ${young} vivant, avec un nom provisoire et une marque pour le reconnaître`}
      footer={<><Button size="sm" variant="outline" onClick={onClose}>Annuler</Button><Button size="sm" variant="accent" onClick={save} disabled={lot ? !(hatched > 0) : !pups.length}>{lot ? `Créer la couvée (${hatched} ${names.many})` : `Enregistrer (${pups.length} ${young}${pups.length > 1 ? "s" : ""})`}</Button></>}>
      <div className="space-y-4" data-testid="litter-modal">
        <FormGrid>
          <TextField label={lot ? "Date d'éclosion" : "Date de mise bas"} type="date" value={date} onChange={setDate} max={today} />
          {lot && <NumberField label={`Nombre de ${names.many} éclos`} value={hatched} onChange={(x) => setHatched(x || 0)} min={1} />}
          <NumberField label={lot ? "Œufs non éclos" : "Morts-nés"} value={stillborn} onChange={(x) => setStillborn(x || 0)} min={0} max={lot ? 1000 : 20} />
          <TextField label="Père (facultatif)" value={father} onChange={setFather} placeholder="Nom, race ou « inconnu »" className="sm:col-span-2" />
        </FormGrid>
        {!lot && <><ul className="space-y-2">
          {pups.map((p, i) => (
            <li key={i} className="flex flex-wrap items-end gap-2 rounded-2xl border border-gray-200 p-2.5 dark:border-gray-700">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-gray-300 text-sm font-semibold" style={{ background: markColor(p.mark) ?? undefined, color: markColor(p.mark) && !/blanc|jaune/.test(p.mark) ? "#fff" : undefined }}>{i + 1}</span>
              <label className="text-[11px] text-gray-500">
                {big ? "Marque (boucle, licol, tache…)" : "Marque (collier, tache…)"}
                <input aria-label={`Marque du petit ${i + 1}`} value={p.mark} onChange={(e) => set(i, { mark: e.target.value })} list="litter-marks" className="mt-0.5 block h-9 w-40 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" />
              </label>
              <label className="text-[11px] text-gray-500">
                Sexe
                <select aria-label={`Sexe du petit ${i + 1}`} value={p.sex} onChange={(e) => set(i, { sex: e.target.value as PuppyInput["sex"] })} className="mt-0.5 block h-9 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700 dark:bg-gray-900">
                  <option value="inconnu">?</option><option value="male">Mâle</option><option value="femelle">Femelle</option>
                </select>
              </label>
              <label className="text-[11px] text-gray-500">
                Robe
                <input value={p.color ?? ""} onChange={(e) => set(i, { color: e.target.value })} placeholder="fauve, noir et blanc…" className="mt-0.5 block h-9 w-36 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" />
              </label>
              <label className="text-[11px] text-gray-500">
                Poids ({big ? "kg" : "g"})
                <DecimalInput aria-label={`Poids du petit ${i + 1}`} min={0} step={big ? 0.1 : 5} value={p.weightG == null ? "" : big ? p.weightG / 1000 : p.weightG} onChange={(e) => set(i, { weightG: e.target.value ? Number(e.target.value) * (big ? 1000 : 1) : undefined })} className="mt-0.5 block h-9 w-24 rounded-lg border border-gray-300 bg-transparent px-2 text-sm tabular-nums dark:border-gray-700" />
              </label>
              <label className="cursor-pointer text-[11px] text-brand-600">
                {p.photo ? <img src={p.photo} alt="" className="size-9 rounded-lg object-cover" /> : "Photo"}
                <input type="file" accept="image/*" capture="environment" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) set(i, { photo: await compressImage(f, 480, 0.7) }); }} />
              </label>
              <button type="button" aria-label="Retirer" onClick={() => setPups(pups.filter((_, j) => j !== i))} className="ms-auto text-gray-400 hover:text-error-500">×</button>
            </li>
          ))}
        </ul>
        <datalist id="litter-marks">{MARKS.map((m) => <option key={m.label} value={`collier ${m.label}`} />)}</datalist>
        <Button size="xs" variant="outline" onClick={() => setPups([...pups, blank(pups.length, big)])}>+ Un {young} de plus</Button></>}
      </div>
    </AppModal>
  );
}
