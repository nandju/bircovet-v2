"use client";

import AppModal from "@/components/common/AppModal";
import ComponentCard from "@/components/common/ComponentCard";
import { FormGrid, NumberField, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useOptions } from "@/hooks/useOptions";
import { PlusIcon } from "@/icons";
import { clientName, userName } from "@/lib/calc";
import { formatDate, formatDateTime, formatXOF, normalize } from "@/lib/format";
import { labelOf } from "@/lib/labels";
import { logTrainingContact, registerParticipant, removeParticipant, signalCapacityAttempt, updateParticipant, type ParticipantFields } from "@/lib/services/trainingsService";
import { PAY_STATE, activeParticipants, participantBalance, participantPayments, type PayState } from "@/lib/trainings";
import type { Participant, TrainingContact, TrainingSession } from "@/lib/types";
import { cn } from "@/utils";
import { useMemo, useState } from "react";
import TrainingPaymentModal from "./TrainingPaymentModal";

export const REG_STATUS: Record<NonNullable<Participant["status"]>, { label: string; chip: string }> = {
  preinscrit: { label: "Pré-inscrit", chip: "bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-300" },
  confirme: { label: "Confirmé", chip: "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" },
  desiste: { label: "Désisté", chip: "bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-300" },
};
const CHANNELS: { value: TrainingContact["channel"]; label: string }[] = [
  { value: "appel", label: "Appel" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "sms", label: "SMS" },
  { value: "email", label: "E-mail" },
  { value: "visite", label: "Passage" },
];
const EMPTY: ParticipantFields = { name: "", phone: "", email: "", organization: "", profession: "", city: "", payerClientId: "" };
const chip = "rounded-full px-2 py-0.5 text-[11px] font-medium";

export default function TrainingParticipants({ s }: { s: TrainingSession }) {
  const { db, run, can } = useDemo();
  const opts = useOptions();
  const editable = can("formations", "update") || can("formations", "create");
  const canPay = can("facturation", "create") || can("finances", "create");
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState<ParticipantFields>(EMPTY);
  const [q, setQ] = useState("");
  const [pay, setPay] = useState<PayState | "">("");
  const [st, setSt] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [payFor, setPayFor] = useState<string | null>(null);
  const full = activeParticipants(s).length >= s.capacity;
  const closed = s.status === "terminee" || s.status === "annulee";
  const rows = useMemo(() => {
    const t = normalize(q);
    return s.participants
      .map((p) => ({ p, ...participantBalance(db, s, p) }))
      .filter((r) => (!t || normalize(`${r.p.name} ${r.p.phone} ${r.p.email ?? ""} ${r.p.organization ?? ""} ${r.p.profession ?? ""}`).includes(t)) && (!pay || r.state === pay) && (!st ? r.p.status !== "desiste" : (r.p.status ?? "confirme") === st))
      .sort((a, b) => (a.p.status === "desiste" ? 1 : 0) - (b.p.status === "desiste" ? 1 : 0) || a.p.name.localeCompare(b.p.name));
  }, [db, s, q, pay, st]);

  const register = () => {
    const input = { ...f, sessionId: s.id, payerClientId: f.payerClientId || undefined };
    if (full) {
      run(signalCapacityAttempt, { sessionId: s.id, name: f.name }, { silent: true });
      run(registerParticipant, input);
      return;
    }
    if (run(registerParticipant, input).ok) setF({ ...EMPTY, payerClientId: f.payerClientId });
  };
  const current = open ? s.participants.find((p) => p.id === open) : undefined;

  return (
    <ComponentCard
      title="Participants"
      desc="Inscrits à la main ou importés du formulaire. Le payeur peut être le participant lui-même ou un client (employeur, ferme, projet)."
      actions={editable && !closed && <Button size="sm" variant={adding ? "outline" : "primary"} startIcon={adding ? undefined : <PlusIcon />} onClick={() => setAdding(!adding)}>{adding ? "Fermer" : "Ajouter un participant"}</Button>}
    >
      {adding && (
        <div className="mb-4 rounded-2xl border border-gray-200 p-3 dark:border-gray-800">
          <FormGrid>
            <TextField label="Nom et prénoms" required value={f.name} onChange={(name) => setF({ ...f, name })} />
            <TextField label="Téléphone / WhatsApp" value={f.phone} onChange={(phone) => setF({ ...f, phone })} />
            <TextField label="E-mail" value={f.email ?? ""} onChange={(email) => setF({ ...f, email })} />
            <TextField label="Structure (clinique, ferme, école…)" value={f.organization ?? ""} onChange={(organization) => setF({ ...f, organization })} />
            <TextField label="Profession / fonction" value={f.profession ?? ""} onChange={(profession) => setF({ ...f, profession })} />
            <SelectField label="Qui paie ?" value={f.payerClientId ?? ""} onChange={(payerClientId) => setF({ ...f, payerClientId })} options={[{ value: "", label: "Le participant lui-même" }, ...opts.clients]} />
            <NumberField label="Montant dû (si différent du tarif)" suffix="FCFA" value={f.amountDue ?? NaN} onChange={(v) => setF({ ...f, amountDue: Number.isFinite(v) ? v : undefined })} min={0} step={1000} />
          </FormGrid>
          <div className="mt-3 flex justify-end">
            <Button size="sm" variant={full ? "danger" : "primary"} disabled={!f.name.trim()} onClick={register}>{full ? "Capacité atteinte" : "Inscrire"}</Button>
          </div>
        </div>
      )}
      <div className="mb-3 flex flex-wrap gap-2">
        <input aria-label="Rechercher un participant" className="h-10 w-60 rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700" placeholder="Nom, téléphone, structure…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Paiement" className="h-10 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" value={pay} onChange={(e) => setPay(e.target.value as PayState | "")}>
          <option value="">Tous les paiements</option>
          {(Object.keys(PAY_STATE) as PayState[]).map((k) => <option key={k} value={k}>{PAY_STATE[k].label}</option>)}
        </select>
        <select aria-label="Inscription" className="h-10 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" value={st} onChange={(e) => setSt(e.target.value)}>
          <option value="">Inscrits (sans les désistés)</option>
          <option value="preinscrit">Pré-inscrits</option>
          <option value="confirme">Confirmés</option>
          <option value="desiste">Désistés</option>
        </select>
        <span className="ms-auto self-center text-theme-xs text-gray-500">{rows.length} personne(s)</span>
      </div>
      <div className="custom-scrollbar relative overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 text-theme-xs text-gray-500 dark:border-gray-800">
              <th className="py-2 pe-3 text-start font-medium">Participant</th>
              <th className="py-2 pe-3 text-start font-medium">Contact</th>
              <th className="py-2 pe-3 text-start font-medium">Inscription</th>
              <th className="py-2 pe-3 text-end font-medium">Dû</th>
              <th className="py-2 pe-3 text-end font-medium">Payé</th>
              <th className="py-2 pe-3 text-end font-medium">Reste</th>
              <th className="py-2 text-end font-medium"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
            {rows.map(({ p, due, paid, rest, state }) => (
              <tr key={p.id} className={cn(p.status === "desiste" && "opacity-60")}>
                <td className="py-2.5 pe-3">
                  <button type="button" className="text-start font-medium text-gray-900 hover:text-brand-600 dark:text-white" onClick={() => setOpen(p.id)}>{p.name}</button>
                  <span className="block text-theme-xs text-gray-500">{[p.profession, p.organization].filter(Boolean).join(" · ") || "—"}{p.payerClientId && clientName(db, p.payerClientId) !== p.name ? ` · payé par ${clientName(db, p.payerClientId)}` : ""}</span>
                </td>
                <td className="py-2.5 pe-3 text-theme-sm">
                  <span className="block">{p.phone || "—"}</span>
                  {p.email && <span className="block text-theme-xs text-gray-500">{p.email}</span>}
                </td>
                <td className="py-2.5 pe-3">
                  <span className={cn(chip, REG_STATUS[p.status ?? "confirme"].chip)}>{REG_STATUS[p.status ?? "confirme"].label}</span>
                  {p.source === "formulaire" && <span className="ms-1 text-[11px] text-gray-500">formulaire</span>}
                </td>
                <td className="py-2.5 pe-3 text-end tabular-nums">{formatXOF(due)}</td>
                <td className="py-2.5 pe-3 text-end tabular-nums">{formatXOF(paid)}</td>
                <td className="py-2.5 pe-3 text-end">
                  <span className="block tabular-nums font-medium">{formatXOF(rest)}</span>
                  <span className={cn(chip, PAY_STATE[state].chip)}>{PAY_STATE[state].label}</span>
                </td>
                <td className="py-2.5 text-end whitespace-nowrap">
                  {canPay && p.status !== "desiste" && rest > 0 && <Button size="xs" onClick={() => setPayFor(p.id)}>Encaisser</Button>}
                  <Button size="xs" variant="ghost" onClick={() => setOpen(p.id)}>Fiche</Button>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr><td colSpan={7} className="py-4 text-sm text-gray-500">{s.participants.length ? "Personne ne correspond." : "Aucun inscrit. Ajoutez des participants ou importez les réponses du formulaire (onglet « Inscriptions en ligne »)."}</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {current && <ParticipantSheet s={s} p={current} onClose={() => setOpen(null)} onPay={() => setPayFor(current.id)} editable={editable} canPay={canPay} />}
      <TrainingPaymentModal isOpen={!!payFor} onClose={() => setPayFor(null)} sessionId={s.id} participantId={payFor ?? undefined} />
    </ComponentCard>
  );
}

/** Fiche d'un participant : coordonnées, statut, paiements et suivi des échanges. */
function ParticipantSheet({ s, p, onClose, onPay, editable, canPay }: { s: TrainingSession; p: Participant; onClose: () => void; onPay: () => void; editable: boolean; canPay: boolean }) {
  const { db, run } = useDemo();
  const opts = useOptions();
  const [f, setF] = useState<ParticipantFields>({ name: p.name, phone: p.phone, email: p.email ?? "", organization: p.organization ?? "", profession: p.profession ?? "", city: p.city ?? "", payerClientId: p.payerClientId, amountDue: p.amountDue, status: p.status ?? "confirme", consent: p.consent, note: p.note ?? "" });
  const [c, setC] = useState<{ channel: TrainingContact["channel"]; note: string }>({ channel: "appel", note: "" });
  const b = participantBalance(db, s, p);
  const pays = participantPayments(db, p);
  const save = () => {
    if (run(updateParticipant, { sessionId: s.id, participantId: p.id, patch: { ...f, payerClientId: f.payerClientId ?? "" } }).ok) onClose();
  };
  return (
    <AppModal
      isOpen
      onClose={onClose}
      size="lg"
      title={p.name}
      description={`${s.title} · inscrit le ${formatDate(p.registeredAt.slice(0, 10))}${p.source === "formulaire" ? " via le formulaire" : ""}`}
      footer={
        <>
          {editable && !p.invoiceId && !pays.length && <Button size="sm" variant="ghost" onClick={() => run(removeParticipant, { sessionId: s.id, participantId: p.id }).ok && onClose()}>Supprimer</Button>}
          {canPay && b.rest > 0 && p.status !== "desiste" && <Button size="sm" variant="outline" onClick={() => { onClose(); onPay(); }}>Encaisser</Button>}
          <Button size="sm" variant="outline" onClick={onClose}>Fermer</Button>
          {editable && <Button size="sm" onClick={save}>Enregistrer</Button>}
        </>
      }
    >
      <div className="mb-4 grid grid-cols-3 gap-2 text-center">
        {[["Dû", b.due], ["Payé", b.paid], ["Reste", b.rest]].map(([l, v]) => (
          <div key={l as string} className="rounded-xl bg-gray-50 p-2 dark:bg-white/3">
            <p className="text-theme-xs text-gray-500">{l}</p>
            <p className="font-semibold tabular-nums">{formatXOF(v as number)}</p>
          </div>
        ))}
      </div>
      <FormGrid>
        <TextField label="Nom et prénoms" value={f.name} onChange={(name) => setF({ ...f, name })} disabled={!editable} />
        <SelectField label="Inscription" value={f.status ?? "confirme"} onChange={(x) => setF({ ...f, status: x as Participant["status"] })} options={(Object.keys(REG_STATUS) as NonNullable<Participant["status"]>[]).map((k) => ({ value: k, label: REG_STATUS[k].label }))} disabled={!editable} />
        <TextField label="Téléphone / WhatsApp" value={f.phone} onChange={(phone) => setF({ ...f, phone })} disabled={!editable} />
        <TextField label="E-mail" value={f.email ?? ""} onChange={(email) => setF({ ...f, email })} disabled={!editable} />
        <TextField label="Structure" value={f.organization ?? ""} onChange={(organization) => setF({ ...f, organization })} disabled={!editable} />
        <TextField label="Profession / fonction" value={f.profession ?? ""} onChange={(profession) => setF({ ...f, profession })} disabled={!editable} />
        <TextField label="Ville / commune" value={f.city ?? ""} onChange={(city) => setF({ ...f, city })} disabled={!editable} />
        <SelectField label="Qui paie ?" value={f.payerClientId ?? ""} onChange={(payerClientId) => setF({ ...f, payerClientId })} options={[{ value: "", label: "Le participant lui-même" }, ...opts.clients]} disabled={!editable || !!p.invoiceId} />
        <NumberField label="Montant dû" suffix="FCFA" value={f.amountDue ?? s.price} onChange={(v) => setF({ ...f, amountDue: Number.isFinite(v) ? v : undefined })} min={0} step={1000} disabled={!editable} />
        <SelectField label="Accepte les messages de la clinique" value={f.consent === undefined ? "" : f.consent ? "oui" : "non"} onChange={(x) => setF({ ...f, consent: x === "" ? undefined : x === "oui" })} options={[{ value: "", label: "Non précisé" }, { value: "oui", label: "Oui" }, { value: "non", label: "Non" }]} disabled={!editable} />
        <TextAreaField label="Note" value={f.note ?? ""} onChange={(note) => setF({ ...f, note })} rows={2} className="sm:col-span-2" disabled={!editable} />
      </FormGrid>

      <h4 className="mt-5 mb-2 font-medium text-gray-900 dark:text-white">Paiements</h4>
      {pays.length ? (
        <ul className="space-y-1 text-theme-sm">
          {pays.map((x) => <li key={x.id} className="flex justify-between gap-2"><span>{formatDate(x.date)} · {labelOf("paymentMethod", x.method)}{x.reference ? ` · ${x.reference}` : ""} · {x.code}</span><strong className="tabular-nums">{formatXOF(x.amount)}</strong></li>)}
        </ul>
      ) : (
        <p className="text-theme-sm text-gray-500">Aucun paiement enregistré pour cette personne{p.invoiceId ? " (hors règlements faits directement sur la facture du payeur)" : ""}.</p>
      )}

      <h4 className="mt-5 mb-2 font-medium text-gray-900 dark:text-white">Suivi des échanges</h4>
      <ul className="mb-2 space-y-1 text-theme-sm">
        {[...(p.contacts ?? [])].reverse().map((x) => (
          <li key={x.id}><span className="text-gray-500">{formatDateTime(x.date)} · {CHANNELS.find((k) => k.value === x.channel)?.label} · {userName(db, x.byId)} :</span> {x.note}</li>
        ))}
        {!(p.contacts ?? []).length && <li className="text-gray-500">Aucun échange noté.</li>}
      </ul>
      {editable && (
        <div className="flex flex-wrap items-end gap-2">
          <select aria-label="Canal" className="h-10 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" value={c.channel} onChange={(e) => setC({ ...c, channel: e.target.value as TrainingContact["channel"] })}>
            {CHANNELS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
          </select>
          <input aria-label="Objet de l'échange" className="h-10 min-w-56 flex-1 rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700" placeholder="Ex. : appelé, paiera le reste vendredi" value={c.note} onChange={(e) => setC({ ...c, note: e.target.value })} />
          <Button size="sm" variant="outline" disabled={!c.note.trim()} onClick={() => run(logTrainingContact, { sessionId: s.id, participantId: p.id, ...c }).ok && setC({ ...c, note: "" })}>Noter</Button>
        </div>
      )}
    </AppModal>
  );
}
