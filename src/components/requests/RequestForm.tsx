"use client";

/**
 * v105 : noter un appel ou une demande en quelques secondes et prévenir les bonnes personnes.
 * Le type choisi fait apparaître les champs utiles (ordonnance, produits, rendez-vous souhaité, colis).
 */
import AppModal from "@/components/common/AppModal";
import { SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useOptions } from "@/hooks/useOptions";
import { baseRole, ROLE_LABELS } from "@/lib/permissions";
import { createRequest, REQUEST_KIND_EMOJI, REQUEST_KIND_LABEL } from "@/lib/services/requestsService";
import type { RequestKind } from "@/lib/types";
import { useEffect, useMemo, useState } from "react";

const KINDS = Object.keys(REQUEST_KIND_LABEL) as RequestKind[];
const SUBJECT: Partial<Record<RequestKind, string>> = {
  produit_introuvable: "N'a pas trouvé un produit de l'ordonnance",
  proforma: "Demande une pro forma",
  rendez_vous: "Veut un rendez-vous",
  colis: "Colis reçu",
};

export default function RequestForm({ isOpen, onClose, presetClientId, onCreated }: { isOpen: boolean; onClose: () => void; presetClientId?: string; onCreated?: (id: string) => void }) {
  const { db, run, user } = useDemo();
  const opts = useOptions();
  const blank = { kind: "" as RequestKind | "", clientId: presetClientId ?? "", name: "", phone: "", patientId: "", orderCode: "", products: "", subject: "", details: "", when: "", withUserId: "", from: "", carrier: "", count: "", forUserId: "", urgent: false, dueDate: "" };
  const [v, setV] = useState(blank);
  const [to, setTo] = useState<string[]>([]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (isOpen) { setV({ ...blank, clientId: presetClientId ?? "" }); setTo([]); } }, [isOpen, presetClientId]);
  const staff = useMemo(() => db.users.filter((u) => u.active && u.id !== user?.id && u.roleId !== "editeur"), [db.users, user?.id]);
  const dg = staff.filter((u) => u.roleId === "dg").map((u) => u.id);
  const vets = staff.filter((u) => baseRole(u.roleId) === "vet").map((u) => u.id);
  const pharma = staff.filter((u) => ["assistant", "accueil", "gerant"].includes(baseRole(u.roleId))).map((u) => u.id);
  const orders = useMemo(() => {
    if (!v.clientId) return [];
    const seen = new Map<string, string>();
    for (const p of db.prescriptions.filter((x) => x.clientId === v.clientId).sort((a, b) => b.date.localeCompare(a.date))) {
      const code = p.orderCode ?? p.code;
      if (!seen.has(code)) seen.set(code, `${code} · ${p.date.slice(0, 10).split("-").reverse().join("/")}`);
      if (seen.size >= 15) break;
    }
    return [...seen].map(([value, label]) => ({ value, label }));
  }, [db.prescriptions, v.clientId]);
  const patients = v.clientId ? db.patients.filter((p) => p.ownerId === v.clientId && !p.archived).map((p) => ({ value: p.id, label: `${p.name} (${p.species})` })) : [];
  const toggle = (id: string) => setTo((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));
  const addMany = (ids: string[]) => setTo((t) => [...new Set([...t, ...ids])]);
  const pickKind = (k: RequestKind) => {
    setV({ ...v, kind: k, subject: v.subject || SUBJECT[k] || "" });
    if (!to.length) addMany(k === "produit_introuvable" || k === "proforma" ? [...pharma, ...dg] : k === "rendez_vous" ? dg : k === "colis" && v.forUserId ? [v.forUserId] : dg);
  };
  const send = () => {
    if (!v.kind) return;
    const r = run(createRequest, {
      kind: v.kind, clientId: v.clientId || undefined, caller: { name: v.name, phone: v.phone }, patientId: v.patientId || undefined,
      orderCode: v.orderCode || undefined, products: v.products.trim() || undefined, subject: v.subject, details: v.details,
      wanted: v.kind === "rendez_vous" && (v.when || v.withUserId) ? { when: v.when || undefined, withUserId: v.withUserId || undefined } : undefined,
      parcel: v.kind === "colis" ? { from: v.from.trim() || undefined, carrier: v.carrier.trim() || undefined, count: v.count ? Number(v.count) : undefined, forUserId: v.forUserId || undefined } : undefined,
      urgent: v.urgent, dueDate: v.dueDate || undefined, toUserIds: to,
    });
    if (r.ok && r.data) { onClose(); onCreated?.(r.data as string); }
  };
  const chip = (active: boolean) => `rounded-full border px-3 py-1.5 text-theme-xs font-medium ${active ? "border-brand-500 bg-brand-500 text-white" : "border-gray-200 text-gray-700 hover:border-brand-300 dark:border-gray-700 dark:text-gray-300"}`;
  return (
    <AppModal isOpen={isOpen} onClose={onClose} size="lg" title="Noter un appel ou une demande" description="Notez-le, choisissez qui prévenir : ils reçoivent une notification."
      footer={<><Button size="sm" variant="outline" onClick={onClose}>Annuler</Button><Button size="sm" onClick={send} disabled={!v.kind || !v.subject.trim() || !to.length}>Envoyer{to.length ? ` à ${to.length}` : ""}</Button></>}>
      <div className="space-y-4" data-testid="request-form">
        <div>
          <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-400">C&apos;est pour…</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Type de demande">
            {KINDS.map((k) => <button key={k} type="button" aria-pressed={v.kind === k} onClick={() => pickKind(k)} className={chip(v.kind === k)}><span aria-hidden>{REQUEST_KIND_EMOJI[k]}</span> {REQUEST_KIND_LABEL[k]}</button>)}
          </div>
        </div>
        {v.kind && (
          <>
            {v.kind !== "colis" && (
              <div className="grid gap-3 sm:grid-cols-3">
                <SelectField label="Client" value={v.clientId} onChange={(x) => setV({ ...v, clientId: x, patientId: "", orderCode: "" })} options={opts.clients} allowEmpty placeholder="Client connu…" />
                <TextField label="Ou nom de la personne" value={v.name} onChange={(x) => setV({ ...v, name: x })} disabled={!!v.clientId} placeholder="Ex. M. Kouassi" />
                <TextField label="Téléphone" value={v.phone} onChange={(x) => setV({ ...v, phone: x })} placeholder="07 …" />
              </div>
            )}
            {patients.length > 0 && v.kind !== "colis" && <SelectField label="Animal (facultatif)" value={v.patientId} onChange={(x) => setV({ ...v, patientId: x })} options={patients} allowEmpty placeholder="—" />}
            {v.kind === "produit_introuvable" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <SelectField label="Ordonnance" value={v.orderCode} onChange={(x) => setV({ ...v, orderCode: x })} options={orders} allowEmpty placeholder={v.clientId ? (orders.length ? "Choisir l'ordonnance" : "Aucune ordonnance") : "Choisissez d'abord le client"} />
                <TextField label="Produit(s) non trouvé(s)" value={v.products} onChange={(x) => setV({ ...v, products: x })} placeholder="Ex. Amoxicilline 500 mg" />
              </div>
            )}
            {v.kind === "proforma" && <TextAreaField label="Ce qu'il faut mettre sur la pro forma" value={v.products} onChange={(x) => setV({ ...v, products: x })} rows={2} placeholder="Ex. 2 vaccins rage, 1 déparasitant, pour l'entreprise X" />}
            {v.kind === "rendez_vous" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField label="Quand ?" value={v.when} onChange={(x) => setV({ ...v, when: x })} placeholder="Ex. jeudi matin, avant 10 h" />
                <SelectField label="Avec qui ?" value={v.withUserId} onChange={(x) => setV({ ...v, withUserId: x })} options={db.users.filter((u) => u.active && u.roleId !== "editeur").map((u) => ({ value: u.id, label: u.name }))} allowEmpty placeholder="—" />
              </div>
            )}
            {v.kind === "colis" && (
              <div className="grid gap-3 sm:grid-cols-4">
                <TextField label="Expéditeur" value={v.from} onChange={(x) => setV({ ...v, from: x })} placeholder="Ex. fournisseur, laboratoire" />
                <TextField label="Transporteur" value={v.carrier} onChange={(x) => setV({ ...v, carrier: x })} placeholder="Ex. car, coursier" />
                <TextField label="Nombre de colis" value={v.count} onChange={(x) => setV({ ...v, count: x.replace(/\D/g, "") })} />
                <SelectField label="Pour qui ?" value={v.forUserId} onChange={(x) => { setV({ ...v, forUserId: x }); if (x) addMany([x]); }} options={db.users.filter((u) => u.active && u.roleId !== "editeur").map((u) => ({ value: u.id, label: u.name }))} allowEmpty placeholder="—" />
              </div>
            )}
            <TextField label="Objet" required value={v.subject} onChange={(x) => setV({ ...v, subject: x })} placeholder="En quelques mots" />
            <TextAreaField label="Détails (facultatif)" value={v.details} onChange={(x) => setV({ ...v, details: x })} rows={2} placeholder="Ce qu'a dit la personne, ce qu'il faut faire" />
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="À faire avant le (facultatif)" type="date" value={v.dueDate} onChange={(x) => setV({ ...v, dueDate: x })} />
              <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium text-gray-700 dark:text-gray-300"><input type="checkbox" checked={v.urgent} onChange={(e) => setV({ ...v, urgent: e.target.checked })} className="size-4 accent-error-500" /> Urgent</label>
            </div>
            <div>
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                <p className="text-sm font-medium text-gray-700 dark:text-gray-400">Prévenir</p>
                {dg.length > 0 && <button type="button" className="text-theme-xs text-brand-600 hover:underline" onClick={() => addMany(dg)}>+ Direction</button>}
                {vets.length > 0 && <button type="button" className="text-theme-xs text-brand-600 hover:underline" onClick={() => addMany(vets)}>+ Vétérinaires</button>}
                {pharma.length > 0 && <button type="button" className="text-theme-xs text-brand-600 hover:underline" onClick={() => addMany(pharma)}>+ Accueil et pharmacie</button>}
                {to.length > 0 && <button type="button" className="text-theme-xs text-gray-500 hover:underline" onClick={() => setTo([])}>Effacer</button>}
              </div>
              <div className="flex flex-wrap gap-2" data-testid="request-recipients">
                {staff.map((u) => <button key={u.id} type="button" aria-pressed={to.includes(u.id)} onClick={() => toggle(u.id)} className={chip(to.includes(u.id))}>{u.name} <span className="opacity-70">· {ROLE_LABELS[baseRole(u.roleId)] ?? u.roleId}</span></button>)}
              </div>
            </div>
          </>
        )}
      </div>
    </AppModal>
  );
}
