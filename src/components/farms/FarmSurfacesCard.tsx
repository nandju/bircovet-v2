"use client";

/**
 * v103 : superficies de l'exploitation. Terrain total, bâtiments et enclos (longueur × largeur = surface),
 * capacité, lots logés, et densité (têtes par m², m² par tête) pour avoir des chiffres concrets à la visite.
 */
import ComponentCard from "@/components/common/ComponentCard";
import { NumberField, SelectField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { deleteBuilding, farmSurfaces, saveBuilding, saveFarmLand, setLotBuilding } from "@/lib/services/farmsService";
import type { Farm, FarmBuilding } from "@/lib/types";
import { useState } from "react";

const KINDS = ["Bâtiment d'élevage", "Enclos", "Parc / pâturage", "Poulailler", "Porcherie", "Bergerie", "Étable", "Écurie", "Clapier", "Bassin", "Magasin / stock", "Autre"];
const fmt = (n: number, d = 1) => n.toLocaleString("fr-FR", { maximumFractionDigits: d });
type Draft = Omit<FarmBuilding, "id"> & { id?: string };
const empty = (): Draft => ({ name: "", kind: "Bâtiment d'élevage", capacity: 0 });

export default function FarmSurfacesCard({ farm: f, editable }: { farm: Farm; editable: boolean }) {
  const { run } = useDemo();
  const s = farmSurfaces(f);
  const [land, setLand] = useState<number>(f.landArea ?? NaN);
  const [unit, setUnit] = useState<"m2" | "ha">(f.landArea && f.landArea >= 10000 ? "ha" : "m2");
  const [draft, setDraft] = useState<Draft | null>(null);
  const landShown = Number.isFinite(land) ? (unit === "ha" ? land / 10000 : land) : NaN;
  const area = draft ? draft.area || (draft.length && draft.width ? draft.length * draft.width : 0) : 0;
  const save = () => {
    if (!draft) return;
    const b = { ...draft, area: draft.area || undefined };
    if (run(saveBuilding, { farmId: f.id, b: b as FarmBuilding }).ok) setDraft(null);
  };
  const activeLots = f.lots.filter((l) => l.status === "actif");
  return (
    <ComponentCard collapsible="open" foldKey="farmdetail-surfaces" title="Superficies, bâtiments et enclos" desc="Terrain, surfaces au sol et densité des animaux" className="lg:col-span-2">
      <div data-testid="farm-surfaces" className="space-y-4">
        <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-[12rem_8rem_auto_1fr]">
          <NumberField label="Terrain total" suffix={unit === "ha" ? "ha" : "m²"} value={landShown} onChange={(x) => setLand(Number.isFinite(x) ? (unit === "ha" ? x * 10000 : x) : NaN)} min={0} step={unit === "ha" ? 0.1 : 10} disabled={!editable} />
          <SelectField label="Unité" value={unit} onChange={(x) => setUnit(x as "m2" | "ha")} options={[{ value: "m2", label: "m²" }, { value: "ha", label: "hectares" }]} />
          {editable && <Button size="sm" variant="outline" onClick={() => run(saveFarmLand, { farmId: f.id, landArea: Number.isFinite(land) && land > 0 ? Math.round(land) : undefined })}>Enregistrer</Button>}
          <p className="text-theme-xs text-gray-500">
            {s.land ? <>Terrain : <strong>{fmt(s.land, 0)} m²</strong> ({fmt(s.land / 10000, 2)} ha)</> : "Terrain non renseigné"}
            {s.built ? <> · bâti et enclos : <strong>{fmt(s.built, 0)} m²</strong>{s.share !== undefined ? ` (${fmt(s.share)} % du terrain)` : ""}</> : ""}
          </p>
        </div>

        {s.rows.length > 0 && (
          <div className="custom-scrollbar overflow-x-auto">
            <table className="w-full min-w-[640px] text-theme-sm">
              <thead className="text-theme-xs text-gray-500">
                <tr className="border-b border-gray-100 text-start dark:border-gray-800">
                  <th className="py-2 text-start font-medium">Bâtiment / enclos</th>
                  <th className="py-2 text-end font-medium">Dimensions</th>
                  <th className="py-2 text-end font-medium">Surface</th>
                  <th className="py-2 text-end font-medium">Capacité</th>
                  <th className="py-2 text-end font-medium">Animaux logés</th>
                  <th className="py-2 text-end font-medium">Densité</th>
                  <th />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {s.rows.map((r) => (
                  <tr key={r.b.id}>
                    <td className="py-1.5"><span className="font-medium">{r.b.name}</span> <span className="text-theme-xs text-gray-500">{r.b.kind}</span></td>
                    <td className="py-1.5 text-end tabular-nums">{r.b.length && r.b.width ? `${fmt(r.b.length)} × ${fmt(r.b.width)} m${r.b.height ? ` · h ${fmt(r.b.height)} m` : ""}` : "—"}</td>
                    <td className="py-1.5 text-end tabular-nums">{r.area ? `${fmt(r.area)} m²` : "—"}</td>
                    <td className="py-1.5 text-end tabular-nums">{r.b.capacity ? fmt(r.b.capacity, 0) : "—"}</td>
                    <td className={`py-1.5 text-end tabular-nums ${r.b.capacity && r.heads > r.b.capacity ? "font-semibold text-error-600" : ""}`}>{r.heads ? fmt(r.heads, 0) : "—"}</td>
                    <td className="py-1.5 text-end tabular-nums">{r.density !== undefined ? `${fmt(r.density, 2)} /m² · ${fmt(r.perHead!, 2)} m²/tête` : "—"}</td>
                    <td className="py-1.5 text-end">
                      {editable && <button type="button" className="text-theme-xs text-brand-600 hover:underline" onClick={() => setDraft({ ...r.b })}>Modifier</button>}
                      {editable && <button type="button" className="ms-3 text-theme-xs text-error-600 hover:underline" onClick={() => run(deleteBuilding, { farmId: f.id, id: r.b.id })}>Retirer</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-1 text-[11px] text-gray-500">Densité = animaux des lots logés ÷ surface au sol. Comparez-la aux normes de l&apos;espèce et du stade (à valider selon votre référentiel). En rouge : plus d&apos;animaux que la capacité notée.</p>
          </div>
        )}

        {editable && activeLots.length > 0 && f.buildings.length > 0 && (
          <div className="space-y-1">
            <p className="text-theme-xs font-medium text-gray-600 dark:text-gray-400">Où est logé chaque lot ?</p>
            <div className="flex flex-wrap gap-3">
              {activeLots.map((l) => (
                <label key={l.id} className="text-theme-xs text-gray-600 dark:text-gray-400">
                  {l.name}
                  <select aria-label={`Bâtiment de ${l.name}`} value={l.buildingId ?? ""} onChange={(e) => run(setLotBuilding, { farmId: f.id, lotId: l.id, buildingId: e.target.value || undefined })} className="ms-2 h-8 rounded-lg border border-gray-300 bg-transparent px-2 text-theme-xs dark:border-gray-700">
                    <option value="">—</option>
                    {f.buildings.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </label>
              ))}
            </div>
          </div>
        )}

        {draft ? (
          <div className="grid grid-cols-2 items-end gap-2 rounded-xl bg-gray-50 p-3 sm:grid-cols-4 dark:bg-white/3">
            <TextField label="Nom" value={draft.name} onChange={(x) => setDraft({ ...draft, name: x })} placeholder="Ex. Bâtiment 3, Enclos des génisses" />
            <SelectField label="Type" value={draft.kind} onChange={(x) => setDraft({ ...draft, kind: x })} options={KINDS.map((k) => ({ value: k, label: k }))} />
            <NumberField label="Longueur" suffix="m" value={draft.length ?? NaN} onChange={(x) => setDraft({ ...draft, length: Number.isFinite(x) ? x : undefined })} min={0} step={0.5} />
            <NumberField label="Largeur" suffix="m" value={draft.width ?? NaN} onChange={(x) => setDraft({ ...draft, width: Number.isFinite(x) ? x : undefined })} min={0} step={0.5} />
            <NumberField label="Hauteur (facultatif)" suffix="m" value={draft.height ?? NaN} onChange={(x) => setDraft({ ...draft, height: Number.isFinite(x) ? x : undefined })} min={0} step={0.1} />
            <NumberField label="Surface (si forme irrégulière)" suffix="m²" value={draft.area ?? NaN} onChange={(x) => setDraft({ ...draft, area: Number.isFinite(x) ? x : undefined })} min={0} hint={!draft.area && area ? `Calculée : ${fmt(area)} m²` : undefined} />
            <NumberField label="Capacité" suffix="têtes" value={draft.capacity} onChange={(x) => setDraft({ ...draft, capacity: x || 0 })} min={0} />
            <div className="flex gap-2">
              <Button size="sm" onClick={save} disabled={!draft.name.trim()}>{draft.id ? "Mettre à jour" : "Ajouter"}</Button>
              <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>Annuler</Button>
            </div>
          </div>
        ) : (
          editable && <Button size="xs" variant="outline" onClick={() => setDraft(empty())}>+ Bâtiment ou enclos</Button>
        )}
      </div>
    </ComponentCard>
  );
}
