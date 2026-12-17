"use client";

/** v104 : notes de l'exploitation. Une note rapide, datée, signée, liée si besoin à un lot ou un animal. */
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { userName } from "@/lib/calc";
import { formatDate } from "@/lib/format";
import { addFarmNote, removeFarmNote } from "@/lib/services/farmsService";
import type { Farm } from "@/lib/types";
import { useState } from "react";

export default function FarmNotesCard({ farm: f, lotId, animalId, compact, title = "Notes" }: { farm: Farm; lotId?: string; animalId?: string; compact?: boolean; title?: string }) {
  const { db, run, user } = useDemo();
  const [text, setText] = useState("");
  const [link, setLink] = useState(lotId ? `lot:${lotId}` : animalId ? `animal:${animalId}` : "");
  const list = (f.journal ?? []).filter((n) => (animalId ? n.animalId === animalId : lotId ? n.lotId === lotId : true));
  const shown = compact ? list.slice(0, 5) : list;
  const labelOf = (n: { lotId?: string; animalId?: string }) => {
    if (n.animalId) { const a = (f.animals ?? []).find((x) => x.id === n.animalId); return a ? `n° ${a.tag}` : ""; }
    if (n.lotId) return f.lots.find((x) => x.id === n.lotId)?.name ?? "";
    return "";
  };
  const add = () => {
    const [k, id] = link.split(":");
    if (run(addFarmNote, { farmId: f.id, text, lotId: k === "lot" ? id : undefined, animalId: k === "animal" ? id : undefined }).ok) setText("");
  };
  const body = (
    <div className="space-y-3" data-testid="farm-notes">
      <div className="space-y-2">
        <textarea aria-label="Nouvelle note" value={text} onChange={(e) => setText(e.target.value)} rows={2} placeholder="Ex. les chevreaux toussent depuis 3 jours ; l'éleveur rappelle lundi ; abreuvoir du bâtiment 2 à changer" className="w-full rounded-lg border border-gray-300 bg-transparent p-2.5 text-sm dark:border-gray-700" />
        <div className="flex flex-wrap items-center gap-2">
          {!lotId && !animalId && (
            <select aria-label="Note sur" value={link} onChange={(e) => setLink(e.target.value)} className="h-9 rounded-lg border border-gray-300 bg-transparent px-2 text-theme-xs dark:border-gray-700">
              <option value="">Toute l&apos;exploitation</option>
              {f.lots.filter((l) => l.status === "actif").map((l) => <option key={l.id} value={`lot:${l.id}`}>Lot : {l.name}</option>)}
              {(f.animals ?? []).filter((a) => a.status === "present").slice(0, 200).map((a) => <option key={a.id} value={`animal:${a.id}`}>Animal n° {a.tag}{a.name ? ` (${a.name})` : ""}</option>)}
            </select>
          )}
          <Button size="sm" variant="soft" onClick={add} disabled={!text.trim()}>Ajouter la note</Button>
        </div>
      </div>
      {f.notes && !lotId && !animalId && <p className="whitespace-pre-line rounded-xl bg-gray-50 px-3 py-2 text-theme-sm text-gray-700 dark:bg-white/5 dark:text-gray-300"><span className="text-theme-xs text-gray-500">Notes de l&apos;enregistrement · </span>{f.notes}</p>}
      {shown.length > 0 ? (
        <ul className="divide-y divide-gray-100 dark:divide-gray-800">
          {shown.map((n) => (
            <li key={n.id} className="py-2">
              <p className="whitespace-pre-line text-sm text-gray-800 dark:text-white/90">{n.text}</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-gray-500">
                {formatDate(n.date)} · {userName(db, n.byId)}{labelOf(n) ? ` · ${labelOf(n)}` : ""}
                {(user?.roleId === "dg" || user?.id === n.byId) && <button type="button" className="text-error-600 hover:underline" onClick={() => run(removeFarmNote, { farmId: f.id, id: n.id })}>Retirer</button>}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        !f.notes && <p className="text-theme-xs text-gray-500">Aucune note pour l&apos;instant.</p>
      )}
      {compact && list.length > shown.length && <p className="text-theme-xs text-gray-500">{list.length - shown.length} note(s) plus ancienne(s) dans l&apos;onglet Cheptel.</p>}
    </div>
  );
  return compact ? body : <ComponentCard title={title} collapsible="open" foldKey={`farm-notes-${lotId ?? animalId ?? "all"}`}>{body}</ComponentCard>;
}
