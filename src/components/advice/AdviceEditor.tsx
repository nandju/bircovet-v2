"use client";

import AppModal from "@/components/common/AppModal";
import { FormGrid, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import { FoodPickerModal } from "@/components/nutrition/FoodDetail";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { PlusIcon } from "@/icons";
import { ADVICE_CATEGORIES, adviceFor, suggestAdvice } from "@/lib/advice";
import { normalize, uid } from "@/lib/format";
import { baseRole } from "@/lib/permissions";
import { saveAdvice } from "@/lib/services/adviceService";
import type { AdviceCategory, AdviceNote, AdviceTemplate } from "@/lib/types";
import { cn } from "@/utils";
import { adviceTextOf } from "@/lib/adviceFormat";
import AdviceBlocks from "./AdviceBlocks";
import { useMemo, useState } from "react";

const field = "w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2 text-sm text-gray-800 focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 focus:outline-hidden dark:border-gray-700 dark:text-white/90";

/** Texte d'une liste de conseils (impression, WhatsApp). */
export const adviceText = (list: AdviceNote[] | undefined) => adviceTextOf(list);

/** Le vétérinaire ou le DG peut enrichir la bibliothèque. */
export function useAdviceWriter() {
  const { user } = useDemo();
  return !!user && (user.roleId === "dg" || baseRole(user.roleId) === "vet");
}

/**
 * Conseils rattachés : on les choisit dans la bibliothèque (copie), on accepte ceux proposés d'après
 * les signes notés, on ajoute un aliment, puis on les modifie librement.
 * Un conseil écrit ou adapté ici peut être enregistré dans la bibliothèque pour être réutilisé.
 */
export default function AdviceEditor({ value, onChange, species, readOnly = false, context, patientId }: { value: AdviceNote[]; onChange: (v: AdviceNote[]) => void; species?: string; readOnly?: boolean; context?: string; patientId?: string }) {
  const { db } = useDemo();
  const writer = useAdviceWriter();
  const [open, setOpen] = useState(false);
  const [food, setFood] = useState(false);
  const [toSave, setToSave] = useState<AdviceNote | null>(null);
  const lib = useMemo(() => db.adviceTemplates ?? [], [db.adviceTemplates]);
  const sugg = useMemo(() => (context ? suggestAdvice(lib, context, species).filter((s) => !value.some((v) => v.templateId === s.advice.id)) : []), [lib, context, species, value]);
  const set = (i: number, patch: Partial<AdviceNote>) => onChange(value.map((a, k) => (k === i ? { ...a, ...patch } : a)));
  const addTemplates = (list: AdviceTemplate[]) => onChange([...value, ...list.map((a) => ({ id: uid("adn"), templateId: a.id, title: a.title, body: a.body }))]);
  const changed = (a: AdviceNote) => {
    if (!a.body.trim()) return false;
    const t = a.templateId ? lib.find((x) => x.id === a.templateId) : undefined;
    return !t || t.body.trim() !== a.body.trim() || t.title.trim() !== a.title.trim();
  };
  const canFood = !!patientId && /^(chien|chat)/i.test(species ?? "");
  if (readOnly)
    return value.length ? (
      <AdviceBlocks list={value} />
    ) : (
      <p className="text-sm text-gray-500">Aucun conseil.</p>
    );
  return (
    <div className="space-y-3">
      {sugg.length > 0 && <AdviceSuggestions items={sugg} onAdd={(a) => addTemplates([a])} />}
      {value.map((a, i) => (
        <div key={a.id} className="rounded-xl border border-gray-200 p-3 dark:border-gray-700">
          <div className="flex items-center gap-2">
            <input aria-label="Titre du conseil" className={cn(field, "font-medium")} value={a.title} placeholder="Titre (facultatif)" onChange={(e) => set(i, { title: e.target.value })} />
            <button type="button" aria-label="Retirer ce conseil" className="h-9 shrink-0 rounded-lg px-2 text-gray-400 hover:bg-error-50 hover:text-error-600" onClick={() => onChange(value.filter((_, k) => k !== i))}>✕</button>
          </div>
          <textarea aria-label="Texte du conseil" className={cn(field, "mt-2 min-h-28")} value={a.body} onChange={(e) => set(i, { body: e.target.value })} />
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-gray-500">Modifiable ici sans changer la bibliothèque.</p>
            {writer && changed(a) && (
              <button type="button" className="text-[11px] font-medium text-brand-600 hover:underline dark:text-brand-400" onClick={() => setToSave(a)}>
                Enregistrer dans la bibliothèque
              </button>
            )}
          </div>
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <Button size="xs" variant="outline" startIcon={<PlusIcon />} onClick={() => setOpen(true)}>Choisir dans la bibliothèque</Button>
        {canFood && <Button size="xs" variant="outline" onClick={() => setFood(true)}>Ajouter un aliment</Button>}
        <Button size="xs" variant="ghost" onClick={() => onChange([...value, { id: uid("adn"), title: "", body: "" }])}>Conseil libre</Button>
      </div>
      <AdvicePickerModal isOpen={open} onClose={() => setOpen(false)} species={species} onAdd={addTemplates} />
      {canFood && <FoodPickerModal isOpen={food} onClose={() => setFood(false)} patientId={patientId} onPick={(f) => onChange([...value.filter((x) => x.title !== f.advice.title), { id: uid("adn"), title: f.advice.title, body: f.advice.body }])} actionLabel="Ajouter aux conseils" />}
      <SaveAdviceModal note={toSave} species={species} context={context} onClose={() => setToSave(null)} />
    </div>
  );
}

/** Conseils proposés d'après les signes, examens ou problèmes notés. */
export function AdviceSuggestions({ items, onAdd }: { items: { advice: AdviceTemplate; matched: string[] }[]; onAdd: (a: AdviceTemplate) => void }) {
  return (
    <div className="rounded-xl border border-dashed border-brand-300 bg-brand-25 p-3 dark:border-brand-700 dark:bg-brand-500/5">
      <p className="mb-2 text-theme-xs font-medium text-brand-700 dark:text-brand-300">Conseils proposés d&apos;après ce qui a été noté</p>
      <ul className="flex flex-wrap gap-1.5">
        {items.map(({ advice, matched }) => (
          <li key={advice.id}>
            <button type="button" onClick={() => onAdd(advice)} title={`${advice.body.slice(0, 300)}${advice.body.length > 300 ? "…" : ""}`} className="rounded-full border border-brand-300 bg-white px-2.5 py-1 text-theme-xs text-gray-800 hover:border-brand-500 dark:border-brand-700 dark:bg-gray-900 dark:text-white/90">
              + {advice.title}
              <span className="ms-1 text-gray-400">({matched.slice(0, 2).join(", ")})</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Choisir un ou plusieurs conseils dans la bibliothèque. */
export function AdvicePickerModal({ isOpen, onClose, species, onAdd }: { isOpen: boolean; onClose: () => void; species?: string; onAdd: (list: AdviceTemplate[]) => void }) {
  const { db } = useDemo();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<AdviceCategory | "">("");
  const [sp, setSp] = useState(species ?? "");
  const [spFor, setSpFor] = useState(species);
  if (spFor !== species) {
    setSpFor(species);
    setSp(species ?? "");
  }
  const allSpecies = useMemo(() => [...new Set((db.adviceTemplates ?? []).flatMap((a) => a.species ?? []))].sort((a, b) => a.localeCompare(b, "fr")), [db.adviceTemplates]);
  const [picked, setPicked] = useState<string[]>([]);
  const lib = useMemo(() => {
    const t = normalize(q);
    return adviceFor(db.adviceTemplates ?? [], sp || undefined).filter((a) => (!cat || a.category === cat) && (!t || normalize(`${a.title} ${a.body} ${(a.keywords ?? []).join(" ")}`).includes(t)));
  }, [db.adviceTemplates, q, cat, sp]);
  const add = () => {
    const all = db.adviceTemplates ?? [];
    onAdd(picked.map((id) => all.find((a) => a.id === id)!).filter(Boolean));
    setPicked([]);
    onClose();
  };
  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title="Choisir des conseils"
      description="Cochez un ou plusieurs conseils : une copie est ajoutée, que vous pouvez ensuite adapter au cas."
      footer={
        <>
          <Link href="/conseils" className="me-auto text-theme-sm text-brand-600 hover:underline dark:text-brand-400">Gérer la bibliothèque</Link>
          <Button size="sm" variant="outline" onClick={onClose}>Annuler</Button>
          <Button size="sm" disabled={!picked.length} onClick={add}>Ajouter {picked.length ? `(${picked.length})` : ""}</Button>
        </>
      }
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input aria-label="Rechercher un conseil" className={cn(field, "h-10 max-w-xs py-0")} placeholder="Rechercher (titre, texte, signe)…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Catégorie" className={cn(field, "h-10 w-auto py-0")} value={cat} onChange={(e) => setCat(e.target.value as AdviceCategory | "")}>
          <option value="">Toutes les catégories</option>
          {(Object.keys(ADVICE_CATEGORIES) as AdviceCategory[]).map((k) => <option key={k} value={k}>{ADVICE_CATEGORIES[k]}</option>)}
        </select>
        <select aria-label="Espèce" className={cn(field, "h-10 w-auto py-0")} value={sp} onChange={(e) => setSp(e.target.value)}>
          <option value="">Toutes les espèces</option>
          {[...new Set([...(species ? [species] : []), ...allSpecies])].map((x) => <option key={x} value={x}>{x}</option>)}
        </select>
        <span className="text-theme-xs text-gray-500">{lib.length} conseil{lib.length > 1 ? "s" : ""}</span>
      </div>
      {lib.length ? (
        <ul className="max-h-[55vh] space-y-2 overflow-y-auto">
          {lib.map((a) => {
            const on = picked.includes(a.id);
            return (
              <li key={a.id}>
                <label className={cn("flex cursor-pointer gap-3 rounded-xl border p-3", on ? "border-brand-500 bg-brand-25 dark:bg-brand-500/10" : "border-gray-200 dark:border-gray-700")}>
                  <input type="checkbox" className="mt-1" checked={on} onChange={() => setPicked(on ? picked.filter((x) => x !== a.id) : [...picked, a.id])} />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-gray-800 dark:text-white/90">{a.title}</span>
                    <span className="block text-theme-xs text-gray-500">{ADVICE_CATEGORIES[a.category]}{a.species?.length ? ` · ${a.species.join(", ")}` : ""}{a.example ? " · exemple à relire" : ""}</span>
                    <span className="mt-1 line-clamp-3 block whitespace-pre-line text-theme-sm text-gray-600 dark:text-gray-400">{a.body}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-gray-500">Aucun conseil ne correspond. Ajoutez-en dans la bibliothèque (Consultations → Conseils aux propriétaires).</p>
      )}
    </AppModal>
  );
}

/** Mots du texte noté, proposés comme mots-clés (on garde les plus longs). */
const guessKeywords = (context?: string) =>
  [...new Set(normalize(context ?? "").split(/[^a-z0-9-]+/).filter((w) => w.length >= 6))].slice(0, 5);

/** Enregistrer un conseil écrit ou adapté pendant la consultation dans la bibliothèque de la clinique. */
export function SaveAdviceModal({ note, species, context, onClose }: { note: AdviceNote | null; species?: string; context?: string; onClose: () => void }) {
  const { run } = useDemo();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState<AdviceCategory>("consultation");
  const [sp, setSp] = useState("");
  const [kw, setKw] = useState("");
  const [key, setKey] = useState<string | null>(null);
  if (note && key !== note.id) {
    setKey(note.id);
    setTitle(note.title);
    setBody(note.body);
    setCategory(/^(bovin|ovin|caprin|porcin|volaille|lapin|equide|poisson)/i.test(normalize(species ?? "")) ? "elevage" : "consultation");
    setSp(species ?? "");
    setKw(guessKeywords(context).join(", "));
  }
  if (!note) return null;
  const save = () => {
    const r = run(saveAdvice, { title, body, category, species: sp.split(",").map((x) => x.trim()).filter(Boolean), keywords: kw.split(",").map((x) => x.trim()).filter(Boolean) });
    if (r.ok) {
      setKey(null);
      onClose();
    }
  };
  return (
    <AppModal
      isOpen
      onClose={() => { setKey(null); onClose(); }}
      size="lg"
      title="Enregistrer dans la bibliothèque"
      description="Ce conseil sera proposé aux prochaines consultations et visites. Les mots-clés le font proposer automatiquement quand ils sont notés (signes, examens, diagnostic)."
      footer={
        <>
          <Button size="sm" variant="outline" onClick={() => { setKey(null); onClose(); }}>Annuler</Button>
          <Button size="sm" disabled={!title.trim() || !body.trim()} onClick={save}>Enregistrer</Button>
        </>
      }
    >
      <FormGrid>
        <TextField label="Titre" required value={title} onChange={setTitle} placeholder="Ex. : Diarrhée du veau" />
        <SelectField label="Catégorie" value={category} onChange={(x) => setCategory(x as AdviceCategory)} options={(Object.keys(ADVICE_CATEGORIES) as AdviceCategory[]).map((k) => ({ value: k, label: ADVICE_CATEGORIES[k] }))} />
        <TextField label="Espèces concernées" value={sp} onChange={setSp} placeholder="Bovin, Caprin (vide = toutes)" hint="Séparez par des virgules" />
        <TextField label="Mots-clés (signes, examens, problèmes)" value={kw} onChange={setKw} placeholder="diarrhée, déshydratation, veau" hint="Séparez par des virgules ; un début de mot suffit" />
        <TextAreaField label="Texte du conseil" required value={body} onChange={setBody} rows={10} className="sm:col-span-2" />
      </FormGrid>
    </AppModal>
  );
}
