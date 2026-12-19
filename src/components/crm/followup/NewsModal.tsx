"use client";

import { waText } from "@/lib/humanText";
import AppModal from "@/components/common/AppModal";
import { SelectField, TextAreaField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useOptions } from "@/hooks/useOptions";
import { formatXOF, normalize } from "@/lib/format";
import { waNumber } from "@/lib/followup";
import { defaultWhy, newsMessage, type ProductPush } from "@/lib/followupAction";
import { recordContact } from "@/lib/services/followUpService";
import { cn } from "@/utils";
import { useEffect, useMemo, useState } from "react";

const chip = (on: boolean) => cn("rounded-full border px-2.5 py-1 text-theme-xs font-medium transition", on ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" : "border-gray-200 text-gray-600 hover:border-gray-300 dark:border-gray-700 dark:text-gray-400");

/**
 * Prise de nouvelles simple : un seul message pour tous les animaux et exploitations du client,
 * avec, si on le souhaite, des produits de la pharmacie conseillés à un animal, à plusieurs ou à tous.
 */
export default function NewsModal({ isOpen, onClose, clientId: preset }: { isOpen: boolean; onClose: () => void; clientId?: string }) {
  const { db, run, user } = useDemo();
  const opts = useOptions();
  const [clientId, setClientId] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [pushes, setPushes] = useState<ProductPush[]>([]);
  const [q, setQ] = useState("");
  const [prices, setPrices] = useState(true);
  const [text, setText] = useState("");
  const [edited, setEdited] = useState(false);

  const targets = useMemo(() => {
    const pets = db.patients.filter((p) => p.ownerId === clientId && !p.archived && p.vitalStatus === "vivant").map((p) => ({ key: `pat:${p.id}`, name: p.name }));
    const farms = db.farms.filter((f) => f.clientId === clientId && f.status === "actif").map((f) => ({ key: `farm:${f.id}`, name: f.name }));
    return [...pets, ...farms];
  }, [db, clientId]);

  useEffect(() => {
    if (!isOpen) return;
    setClientId(preset ?? "");
    setPushes([]);
    setQ("");
    setEdited(false);
  }, [isOpen, preset]);
  // Par défaut : tous les animaux et exploitations du client.
  useEffect(() => setPicked(targets.map((t) => t.key)), [targets]);

  const names = targets.filter((t) => picked.includes(t.key)).map((t) => t.name);
  const auto = clientId ? newsMessage(db, clientId, names, pushes, user?.name, prices) : "";
  useEffect(() => {
    if (!edited) setText(auto);
  }, [auto, edited]);

  const found = q.trim().length >= 2 ? db.products.filter((p) => p.status === "actif" && p.salePrice > 0 && normalize(`${p.name} ${p.brandName ?? ""} ${p.activeIngredient ?? ""} ${p.category ?? ""} ${p.indications??""}`).includes(normalize(q))).slice(0, 8) : [];
  const client = db.clients.find((c) => c.id === clientId);
  const n = client?.phone ? waNumber(client.phoneCode, client.phone) : "";
  const save = () => {
    const prods = pushes.map((p) => db.products.find((x) => x.id === p.productId)?.name).filter(Boolean);
    if (run(recordContact, { clientId, channel: "whatsapp", summary: `Prise de nouvelles : ${names.join(", ") || "tous ses animaux"}${prods.length ? ` · produits conseillés : ${prods.join(", ")}` : ""}` }).ok) onClose();
  };

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title="Prendre des nouvelles"
      description="Un seul message pour tous ses animaux et exploitations, avec des produits conseillés si besoin."
      footer={
        <>
          <Button size="sm" variant="outline" onClick={onClose}>Fermer</Button>
          <Button size="sm" onClick={save} disabled={!clientId || !text.trim()}>Noter l&apos;envoi</Button>
        </>
      }
    >
      <div className="space-y-4">
        {!preset && <SelectField label="Client" required value={clientId} onChange={id=>{setClientId(id);setPushes([]);setEdited(false);setText("");setQ("")}} options={opts.clients} />}
        {clientId && (
          <>
            <div>
              <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-300">Animaux et exploitations</p>
              {targets.length ? (
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" className={chip(picked.length === targets.length)} onClick={() => setPicked(picked.length === targets.length ? [] : targets.map((t) => t.key))}>Tous</button>
                  {targets.map((t) => (
                    <button key={t.key} type="button" aria-pressed={picked.includes(t.key)} className={chip(picked.includes(t.key))} onClick={() => setPicked((p) => (p.includes(t.key) ? p.filter((x) => x !== t.key) : [...p, t.key]))}>
                      {t.key.startsWith("farm:") ? "🏡 " : ""}{t.name}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-theme-sm text-gray-500">Aucun animal ni exploitation enregistré.</p>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Conseiller des produits de la pharmacie (facultatif)</p>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un produit : antiparasitaire, aliment, vermifuge…" aria-label="Chercher un produit" className="h-9 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700 dark:text-white/90" />
              {found.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {found.map((p) => (
                    <button key={p.id} type="button" disabled={pushes.some((x) => x.productId === p.id)} onClick={() => { setPushes((ps) => [...ps, { productId: p.id, targets: [], why: defaultWhy(db, p.id) }]); setQ(""); }} className="rounded-lg border border-gray-200 px-2.5 py-1 text-theme-xs text-gray-700 hover:border-brand-300 disabled:opacity-40 dark:border-gray-700 dark:text-gray-300">
                      + {p.brandName ?? p.name} · {formatXOF(p.salePrice)}
                    </button>
                  ))}
                </div>
              )}
              {pushes.map((p, i) => {
                const prod = db.products.find((x) => x.id === p.productId);
                const set = (patch: Partial<ProductPush>) => setPushes((ps) => ps.map((x, j) => (j === i ? { ...x, ...patch } : x)));
                return (
                  <div key={p.productId} className="space-y-1.5 rounded-xl border border-gray-200 p-2.5 dark:border-gray-700">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-gray-800 dark:text-white/90">{prod?.brandName ?? prod?.name}</p>
                      <button type="button" onClick={() => setPushes((ps) => ps.filter((_, j) => j !== i))} className="text-theme-xs text-error-600 hover:underline">Retirer</button>
                    </div>
                    {names.length > 1 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-theme-xs text-gray-500">Pour :</span>
                        <button type="button" className={chip(!p.targets.length)} onClick={() => set({ targets: [] })}>Tous</button>
                        {names.map((nm) => (
                          <button key={nm} type="button" className={chip(p.targets.includes(nm))} onClick={() => set({ targets: p.targets.includes(nm) ? p.targets.filter((x) => x !== nm) : [...p.targets, nm] })}>{nm}</button>
                        ))}
                      </div>
                    )}
                    <input value={p.why} onChange={(e) => set({ why: e.target.value })} placeholder="Pourquoi ce produit lui sera utile" aria-label={`Intérêt de ${prod?.name}`} className="h-9 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700 dark:text-white/90" />
                  </div>
                );
              })}
              {pushes.length > 0 && (
                <label className="flex items-center gap-1.5 text-theme-xs text-gray-600 dark:text-gray-400">
                  <input type="checkbox" checked={prices} onChange={(e) => setPrices(e.target.checked)} /> Indiquer les prix
                </label>
              )}
            </div>

            <div>
              <TextAreaField label="Message (modifiable)" value={text} onChange={(x) => { setText(x); setEdited(true); }} rows={7} />
              {edited && <button type="button" onClick={() => setEdited(false)} className="mt-1 text-theme-xs text-brand-600 hover:underline">Revenir au message proposé</button>}
            </div>
            {n && (
              <a href={`https://wa.me/${n}?text=${waText(text)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center rounded-lg bg-success-600 px-3 py-2 text-sm font-medium text-white hover:bg-success-700">
                Ouvrir WhatsApp avec ce message
              </a>
            )}
          </>
        )}
      </div>
    </AppModal>
  );
}
