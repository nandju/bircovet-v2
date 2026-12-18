"use client";

/**
 * v106 : gérer les rayons de la pharmacie. Ajouter un rayon (dans un groupe existant ou nouveau), renommer,
 * masquer un rayon qui ne sert pas. Un rayon ajouté qui contient des articles ne se supprime pas : on le masque.
 */
import AppModal from "@/components/common/AppModal";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { SHELVES, shelvesFor, type Shelf } from "@/lib/pharma/shelves";
import { saveShelfSettings } from "@/lib/services/adminService";
import { uid } from "@/lib/format";
import { useState } from "react";

type Row = Shelf & { custom?: boolean; hidden?: boolean };
const inp = "h-9 min-w-0 rounded-lg border border-gray-300 bg-transparent px-2.5 text-sm text-gray-800 dark:border-gray-700 dark:text-white/90";

export default function ShelvesModal({ onClose }: { onClose: () => void }) {
  const { db, run } = useDemo();
  const [rows, setRows] = useState<Row[]>(() => shelvesFor(db.settings.shelves, { includeHidden: true }));
  const [nw, setNw] = useState({ group: "", label: "" });
  const groups = [...new Set(rows.map((r) => r.group))];
  const count = (k: string) => db.products.filter((p) => p.status === "actif" && (p.shelf === k || (p.shelves ?? []).includes(k))).length;
  const set = (k: string, patch: Partial<Row>) => setRows(rows.map((r) => (r.key === k ? { ...r, ...patch } : r)));
  const add = () => {
    if (!nw.group.trim() || !nw.label.trim()) return;
    setRows([...rows, { key: `cus-${uid("r").slice(-6)}`, group: nw.group.trim(), label: nw.label.trim(), custom: true }]);
    setNw({ group: nw.group, label: "" });
  };
  const save = () => {
    const renamed: Record<string, { group: string; label: string }> = {};
    for (const r of rows.filter((x) => !x.custom)) {
      const o = SHELVES.find((s) => s.key === r.key)!;
      if (r.group !== o.group || r.label !== o.label) renamed[r.key] = { group: r.group, label: r.label };
    }
    if (run(saveShelfSettings, { custom: rows.filter((r) => r.custom).map(({ key, group, label }) => ({ key, group, label })), renamed, hidden: rows.filter((r) => r.hidden).map((r) => r.key) }).ok) onClose();
  };
  return (
    <AppModal isOpen onClose={onClose} size="lg" title="Rayons de la pharmacie" description="Ajoutez vos rayons, renommez-les, masquez ceux qui ne servent pas"
      footer={<><Button size="sm" variant="outline" onClick={onClose}>Annuler</Button><Button size="sm" onClick={save}>Enregistrer</Button></>}>
      <div className="space-y-5" data-testid="shelves-modal">
        <div className="rounded-2xl bg-brand-50/60 p-3 dark:bg-brand-500/10">
          <p className="mb-2 text-sm font-semibold text-gray-800 dark:text-white/90">Ajouter un rayon</p>
          <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <input className={inp} list="shelf-groups" value={nw.group} onChange={(e) => setNw({ ...nw, group: e.target.value })} placeholder="Groupe : existant ou nouveau (ex. Hygiène et soins)" aria-label="Groupe du rayon" />
            <datalist id="shelf-groups">{groups.map((g) => <option key={g} value={g} />)}</datalist>
            <input className={inp} value={nw.label} onChange={(e) => setNw({ ...nw, label: e.target.value })} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="Rayon (ex. Chien, Toutes espèces, Équins)" aria-label="Nom du rayon" />
            <Button size="sm" onClick={add} disabled={!nw.group.trim() || !nw.label.trim()}>Ajouter</Button>
          </div>
        </div>
        {groups.map((g) => (
          <div key={g}>
            <p className="mb-1.5 text-sm font-semibold text-gray-800 dark:text-white/90">{g}</p>
            <ul className="space-y-1.5">
              {rows.filter((r) => r.group === g).map((r) => {
                const n = count(r.key);
                return (
                  <li key={r.key} className={`grid grid-cols-[1fr_1fr_auto] items-center gap-2 sm:grid-cols-[1fr_1fr_5.5rem_auto_auto] ${r.hidden ? "opacity-60" : ""}`}>
                    <input className={inp} value={r.group} onChange={(e) => set(r.key, { group: e.target.value })} aria-label={`Groupe de ${r.label}`} />
                    <input className={inp} value={r.label} onChange={(e) => set(r.key, { label: e.target.value })} aria-label={`Nom du rayon ${r.label}`} />
                    <span className="text-end text-theme-xs tabular-nums text-gray-500 max-sm:hidden">{n} article{n > 1 ? "s" : ""}</span>
                    <button type="button" onClick={() => set(r.key, { hidden: !r.hidden })} className="rounded-lg border border-gray-200 px-2 py-1 text-theme-xs dark:border-gray-700">{r.hidden ? "Afficher" : "Masquer"}</button>
                    {r.custom ? <button type="button" disabled={n > 0} title={n ? "Contient des articles : masquez-le, ou déplacez les articles" : "Supprimer ce rayon"} onClick={() => setRows(rows.filter((x) => x.key !== r.key))} className="px-1 text-theme-xs text-error-600 disabled:text-gray-300">Supprimer</button> : <span className="w-[4.5rem] text-[11px] text-gray-400 max-sm:hidden">d&apos;origine</span>}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
        <p className="text-[11px] text-gray-500">Un rayon masqué disparaît de la vue générale et du choix des rayons ; ses articles restent classés et vont dans « Non classés » tant qu&apos;il est masqué. Changer le groupe d&apos;un rayon le déplace dans ce groupe.</p>
      </div>
    </AppModal>
  );
}
