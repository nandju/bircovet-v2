"use client";

/** v105 : appels et demandes. Ce qui m'est adressé, ce que j'ai envoyé, tout (DG), et le fil de chaque demande. */
import AppModal from "@/components/common/AppModal";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { DocumentEditorModal } from "@/components/billing/BillingModals";
import Button from "@/components/ui/button/Button";
import Tabs from "@/components/ui/tabs/Tabs";
import { useDemo } from "@/context/DemoStoreContext";
import { useQueryParam } from "@/hooks/useQueryFlag";
import { Link, useRouter } from "@/i18n/navigation";
import { clientName, userName } from "@/lib/calc";
import { formatDate, formatDateTime } from "@/lib/format";
import { closeRequest, forwardRequest, linkRequest, markRequestSeen, reopenRequest, replyRequest, REQUEST_KIND_EMOJI, REQUEST_KIND_LABEL, requestsForMe, takeRequest } from "@/lib/services/requestsService";
import type { ClientRequest } from "@/lib/types";
import { useEffect, useState } from "react";
import RequestForm from "./RequestForm";

const STATUS: Record<ClientRequest["status"], { label: string; cls: string }> = {
  nouvelle: { label: "Nouvelle", cls: "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" },
  en_cours: { label: "En cours", cls: "bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300" },
  traitee: { label: "Traitée", cls: "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-300" },
};

export default function RequestsPage() {
  const { db, user, run } = useDemo();
  const qId = useQueryParam("id");
  const qNew = useQueryParam("nouveau");
  const qClient = useQueryParam("client") ?? undefined;
  const [tab, setTab] = useState("moi");
  const [form, setForm] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => { if (qId) setOpen(qId); }, [qId]);
  useEffect(() => { if (qNew) setForm(true); }, [qNew]);
  if (!user) return null;
  const isDg = user.roleId === "dg";
  const all = db.clientRequests ?? [];
  const mine = requestsForMe(all, user.id);
  const sent = all.filter((r) => r.createdById === user.id && r.status !== "traitee");
  const done = all.filter((r) => r.status === "traitee" && (isDg || r.createdById === user.id || r.toUserIds.includes(user.id)));
  const everyone = all.filter((r) => r.status !== "traitee");
  const list = tab === "moi" ? mine : tab === "envoyees" ? sent : tab === "toutes" ? everyone : done;
  const unseen = (r: ClientRequest) => !(r.seenBy ?? []).includes(user.id);

  return (
    <div className="space-y-4">
      <PageBreadcrumb pageTitle="Appels et demandes" subtitle="Un client appelle, un colis arrive, une commission pour le DG : notez-le et prévenez les bonnes personnes" actions={<Button size="sm" onClick={() => setForm(true)}>📞 Noter un appel ou une demande</Button>} />
      <Tabs tabs={[{ key: "moi", label: "Pour moi", count: mine.length }, { key: "envoyees", label: "Envoyées", count: sent.length }, ...(isDg ? [{ key: "toutes", label: "Toutes en cours", count: everyone.length }] : []), { key: "traitees", label: "Traitées", count: done.length }]} active={tab} onChange={setTab} />
      {list.length === 0 ? (
        <p className="rounded-2xl bg-gray-50 px-4 py-6 text-center text-sm text-gray-500 dark:bg-white/5">{tab === "moi" ? "Rien ne vous attend." : "Aucune demande ici."}</p>
      ) : (
        <ul className="space-y-2" data-testid="requests-list">
          {list.map((r) => (
            <li key={r.id}>
              <button type="button" onClick={() => setOpen(r.id)} className={`flex w-full items-start gap-3 rounded-2xl border bg-white p-3 text-start shadow-cliva hover:border-brand-300 dark:bg-white/3 ${r.urgent && r.status !== "traitee" ? "border-error-300 dark:border-error-500/40" : "border-gray-200 dark:border-gray-800"}`}>
                <span aria-hidden className="text-2xl">{REQUEST_KIND_EMOJI[r.kind]}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    {unseen(r) && <span className="size-2 rounded-full bg-error-500" aria-label="Non lue" />}
                    <span className="font-semibold text-gray-800 dark:text-white/90">{r.subject}</span>
                    {r.urgent && r.status !== "traitee" && <span className="rounded-full bg-error-500 px-2 py-0.5 text-[11px] font-semibold text-white">Urgent</span>}
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS[r.status].cls}`}>{STATUS[r.status].label}</span>
                  </span>
                  <span className="mt-0.5 block text-theme-xs text-gray-500">
                    {r.code} · {REQUEST_KIND_LABEL[r.kind]} · {r.clientId ? clientName(db, r.clientId) : r.caller?.name ?? r.caller?.phone ?? "—"} · de {userName(db, r.createdById)} le {formatDateTime(r.at)}
                    {r.takenById ? ` · pris par ${userName(db, r.takenById)}` : ""}{r.dueDate ? ` · avant le ${formatDate(r.dueDate)}` : ""}{r.replies.length ? ` · ${r.replies.length} message(s)` : ""}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <RequestForm isOpen={form} onClose={() => setForm(false)} presetClientId={qClient} onCreated={() => setTab("envoyees")} />
      {open && <RequestDetail id={open} onClose={() => setOpen(null)} onSeen={(id) => run(markRequestSeen, { id }, { silent: true, auto: true })} />}
    </div>
  );
}

function RequestDetail({ id, onClose, onSeen }: { id: string; onClose: () => void; onSeen: (id: string) => void }) {
  const { db, run, user } = useDemo();
  const router = useRouter();
  const r = (db.clientRequests ?? []).find((x) => x.id === id);
  const [text, setText] = useState("");
  const [outcome, setOutcome] = useState("");
  const [fwd, setFwd] = useState<string[]>([]);
  const [showFwd, setShowFwd] = useState(false);
  const [proforma, setProforma] = useState(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (r && user && !(r.seenBy ?? []).includes(user.id)) onSeen(r.id); }, [r?.id]);
  if (!r || !user) return null;
  const closed = r.status === "traitee";
  const phone = r.caller?.phone ?? (r.clientId ? db.clients.find((c) => c.id === r.clientId)?.phone : undefined);
  const inv = r.links?.invoiceId ? db.invoices.find((x) => x.id === r.links!.invoiceId) : undefined;
  const others = db.users.filter((u) => u.active && u.roleId !== "editeur" && !r.toUserIds.includes(u.id));
  const rdvHref = `/agenda?nouveau=1${r.clientId ? `&client=${r.clientId}` : ""}${r.patientId ? `&patient=${r.patientId}` : ""}&motif=${encodeURIComponent(r.subject)}`;
  return (
    <AppModal isOpen onClose={onClose} size="lg" title={`${REQUEST_KIND_EMOJI[r.kind]} ${r.subject}`} description={`${r.code} · ${REQUEST_KIND_LABEL[r.kind]} · ${STATUS[r.status].label}`}
      footer={<Button size="sm" variant="outline" onClick={onClose}>Fermer</Button>}>
      <div className="space-y-4" data-testid="request-detail">
        <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
          <div><dt className="text-theme-xs text-gray-500">Qui</dt><dd>{r.clientId ? <Link href={`/clients/${r.clientId}`} className="text-brand-600 hover:underline">{clientName(db, r.clientId)}</Link> : r.caller?.name ?? "—"}{phone ? <> · <a href={`tel:${phone.replace(/\s/g, "")}`} className="text-brand-600 hover:underline">{phone}</a></> : null}</dd></div>
          <div><dt className="text-theme-xs text-gray-500">Noté par</dt><dd>{userName(db, r.createdById)}, le {formatDateTime(r.at)}</dd></div>
          <div><dt className="text-theme-xs text-gray-500">Prévenus</dt><dd>{r.toUserIds.map((x) => userName(db, x)).join(", ")}</dd></div>
          {r.dueDate && <div><dt className="text-theme-xs text-gray-500">À faire avant le</dt><dd>{formatDate(r.dueDate)}</dd></div>}
          {r.patientId && <div><dt className="text-theme-xs text-gray-500">Animal</dt><dd><Link href={`/patients/${r.patientId}`} className="text-brand-600 hover:underline">{db.patients.find((p) => p.id === r.patientId)?.name}</Link></dd></div>}
          {r.orderCode && <div><dt className="text-theme-xs text-gray-500">Ordonnance</dt><dd>{r.orderCode}</dd></div>}
          {r.products && <div className="sm:col-span-2"><dt className="text-theme-xs text-gray-500">{r.kind === "proforma" ? "À mettre sur la pro forma" : "Produit(s)"}</dt><dd>{r.products}</dd></div>}
          {r.wanted && <div className="sm:col-span-2"><dt className="text-theme-xs text-gray-500">Rendez-vous souhaité</dt><dd>{[r.wanted.when, r.wanted.withUserId && `avec ${userName(db, r.wanted.withUserId)}`].filter(Boolean).join(" · ")}</dd></div>}
          {r.parcel && <div className="sm:col-span-2"><dt className="text-theme-xs text-gray-500">Colis</dt><dd>{[r.parcel.count && `${r.parcel.count} colis`, r.parcel.from && `de ${r.parcel.from}`, r.parcel.carrier && `par ${r.parcel.carrier}`, r.parcel.forUserId && `pour ${userName(db, r.parcel.forUserId)}`].filter(Boolean).join(" · ")}</dd></div>}
          {r.details && <div className="sm:col-span-2"><dt className="text-theme-xs text-gray-500">Détails</dt><dd className="whitespace-pre-line">{r.details}</dd></div>}
        </dl>

        {!closed && (
          <div className="flex flex-wrap gap-2">
            {r.status === "nouvelle" && <Button size="sm" onClick={() => run(takeRequest, { id: r.id })}>Je m&apos;en occupe</Button>}
            {r.kind === "proforma" && !inv && <Button size="sm" variant="outline" onClick={() => setProforma(true)}>Faire la pro forma</Button>}
            {(r.kind === "rendez_vous" || r.kind === "reclamation") && <Button size="sm" variant="outline" onClick={() => router.push(rdvHref)}>Prendre le rendez-vous</Button>}
            {r.kind === "produit_introuvable" && <Button size="sm" variant="outline" onClick={() => router.push("/stock")}>Voir le stock</Button>}
            <Button size="sm" variant="ghost" onClick={() => setShowFwd((x) => !x)}>Transmettre</Button>
          </div>
        )}
        {inv && <p className="text-theme-sm">Pro forma : <Link href={`/facturation/factures/${inv.id}`} className="font-medium text-brand-600 hover:underline">{inv.code}</Link></p>}
        {showFwd && (
          <div className="space-y-2 rounded-xl bg-gray-50 p-3 dark:bg-white/5">
            <div className="flex flex-wrap gap-2">{others.map((u) => <button key={u.id} type="button" aria-pressed={fwd.includes(u.id)} onClick={() => setFwd((f) => (f.includes(u.id) ? f.filter((x) => x !== u.id) : [...f, u.id]))} className={`rounded-full border px-3 py-1 text-theme-xs ${fwd.includes(u.id) ? "border-brand-500 bg-brand-500 text-white" : "border-gray-200 dark:border-gray-700"}`}>{u.name}</button>)}</div>
            <Button size="xs" disabled={!fwd.length} onClick={() => { if (run(forwardRequest, { id: r.id, toUserIds: fwd }).ok) { setFwd([]); setShowFwd(false); } }}>Transmettre</Button>
          </div>
        )}

        <div>
          <p className="mb-1 text-sm font-semibold text-gray-800 dark:text-white/90">Échanges</p>
          {r.replies.length ? (
            <ul className="space-y-2">
              {r.replies.map((m) => (
                <li key={m.id} className={`rounded-xl px-3 py-2 text-sm ${m.byId === user.id ? "ms-8 bg-brand-50 dark:bg-brand-500/10" : "me-8 bg-gray-50 dark:bg-white/5"}`}>
                  <p className="whitespace-pre-line">{m.text}</p>
                  <p className="mt-0.5 text-[11px] text-gray-500">{userName(db, m.byId)} · {formatDateTime(m.at)}</p>
                </li>
              ))}
            </ul>
          ) : <p className="text-theme-xs text-gray-500">Pas encore de réponse.</p>}
          {!closed && (
            <div className="mt-2 flex gap-2">
              <input aria-label="Répondre" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && text.trim() && run(replyRequest, { id: r.id, text }).ok) setText(""); }} placeholder="Répondre, poser une question…" className="h-10 min-w-0 flex-1 rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700" />
              <Button size="sm" variant="outline" disabled={!text.trim()} onClick={() => { if (run(replyRequest, { id: r.id, text }).ok) setText(""); }}>Envoyer</Button>
            </div>
          )}
        </div>

        {closed ? (
          <div className="rounded-xl bg-success-50 px-3 py-2 text-sm text-success-800 dark:bg-success-500/10 dark:text-success-300">
            Traitée par {userName(db, r.closedById)} le {formatDateTime(r.closedAt!)} : {r.outcome}
            <button type="button" className="ms-2 text-theme-xs underline" onClick={() => run(reopenRequest, { id: r.id })}>Rouvrir</button>
          </div>
        ) : (
          <div className="flex flex-wrap items-end gap-2 border-t border-gray-100 pt-3 dark:border-gray-800">
            <label className="min-w-0 flex-1 text-sm font-medium text-gray-700 dark:text-gray-400">Ce qui a été fait
              <input aria-label="Ce qui a été fait" value={outcome} onChange={(e) => setOutcome(e.target.value)} placeholder="Ex. produit commandé, client rappelé ; colis remis au DG" className="mt-1 h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm font-normal dark:border-gray-700" />
            </label>
            <Button size="sm" variant="accent" disabled={!outcome.trim()} onClick={() => run(closeRequest, { id: r.id, outcome })}>Marquer traitée</Button>
          </div>
        )}
      </div>
      <DocumentEditorModal isOpen={proforma} onClose={() => setProforma(false)} kind="proforma" preset={{ clientId: r.clientId, notes: [r.products, r.details].filter(Boolean).join("\n") }} onCreated={(invId) => run(linkRequest, { id: r.id, invoiceId: invId })} />
    </AppModal>
  );
}
