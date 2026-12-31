"use client";
import { invoiceSpecies, invoiceWaits } from "@/lib/waiting";
import {RemovalGate} from "@/components/approvals/RemovalTools";
import { RepackOnInvoice } from "../stock/RepackPage";
import { InvoiceRecords } from "@/components/common/WorkTools";

import RecordNotFound from "@/components/common/RecordNotFound";
import { invoiceDocTitle } from "@/lib/invoiceTitle";
import { markInvoiceReviewed } from "@/lib/services/invoicesService";
import ComponentCard from "@/components/common/ComponentCard";
import { apiMode } from "@/lib/api";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import DemoNotice from "@/components/common/DemoNotice";
import InfoGrid from "@/components/common/InfoGrid";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import StatusBadge from "@/components/common/StatusBadge";
import PaymentModal from "@/components/finances/PaymentModal";
import Button from "@/components/ui/button/Button";
import AccessDenied from "@/components/common/AccessDenied";
import { ownInvoice } from "@/components/common/Figures";
import { useDemo } from "@/context/DemoStoreContext";
import { useModal } from "@/hooks/useModal";
import { Link, useRouter } from "@/i18n/navigation";
import { PrinterIcon } from "@/icons";
import { clientName, docTotal, invoiceBalance, invoiceCredited, invoicePaid, isActiveInvoice, maxDiscount, userName, invoiceTotal } from "@/lib/calc";
import { formatDate, formatDateTime, formatXOF } from "@/lib/format";
import { labelOf } from "@/lib/labels";
import { classifyInvoiceLegacy, unclassifyInvoiceLegacy } from "@/lib/services/legacyService";
import { cancelInvoice, convertProforma, mergeInvoices, PART_LABEL, setFneNumber, setFneStatus, splitInvoice, submitInvoice, validateInvoice } from "@/lib/services/invoicesService";
import { DocIdentityHint } from "@/components/print/DocLogo";
import { printPage } from "@/utils/export";
import { useEffect, useState } from "react";
import DocSubject from "./DocSubject";
import BillingDocument from "./BillingDocument";
import InvoiceTaxCard from "./InvoiceTaxCard";
import { CreditNoteModal, DocumentEditorModal } from "./BillingModals";
import { baseRole } from "@/lib/permissions";

function FneNumberField({ id, value }: { id: string; value: string }) {
  const { run } = useDemo();
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return (
    <div className="mt-3">
      <label htmlFor="fne-number" className="mb-1 block text-theme-xs text-gray-500">Numéro FNE (plateforme DGI)</label>
      <div className="flex gap-2">
        <input id="fne-number" value={v} onChange={(e) => setV(e.target.value)} placeholder="Ex. : FNE-2026-000123" className="h-9 min-w-0 flex-1 rounded-lg border border-gray-300 bg-transparent px-2 text-sm uppercase dark:border-gray-700 dark:bg-gray-900" />
        <Button size="xs" onClick={() => run(setFneNumber, { id, number: v })} disabled={v.trim().toUpperCase() === value}>Enregistrer</Button>
      </div>
    </div>
  );
}

export default function InvoiceDetail({ id }: { id: string }) {
  const { db, run, can, user } = useDemo();
  const router = useRouter();
  const edit = useModal();
  const pay = useModal();
  const cancel = useModal();
  const old = useModal();
  const [oldDate, setOldDate] = useState("");
  const [restock, setRestock] = useState(false);
  const [credit, setCredit] = useState(false);
  const inv = db.invoices.find((i) => i.id === id);
  if (!inv) return <RecordNotFound what="Document" href="/facturation" list="facturation" />;
  if (!can("facturation", "figures") && !ownInvoice(inv, user?.id)) return <AccessDenied what="Ce document" figures />;
  const isAvoir = inv.kind === "avoir";
  const isProforma = inv.kind === "proforma";
  const converted = isProforma ? db.invoices.find((i) => i.id === inv.convertedToInvoiceId) : undefined;
  const draft = inv.status === "brouillon" || inv.status === "a_valider";
  /** Vente validée : unités sorties du stock par Cliva, et montant encaissé dans Cliva sur cette facture. */
  const soldMoves = db.movements.filter((m) => m.ref?.kind === "facture" && m.ref.id === inv.id && m.qty < 0).reduce((t, m) => t - m.qty, 0);
  const paidHere = db.payments.reduce((t, p) => t + p.allocations.filter((a) => a.invoiceId === inv.id).reduce((u, a) => u + a.amount, 0), 0);
  const payments = db.payments.filter((p) => p.allocations.some((a) => a.invoiceId === inv.id));
  const credits = db.invoices.filter((i) => i.originalInvoiceId === inv.id);
  const original = db.invoices.find((i) => i.id === inv.originalInvoiceId);
  const total = invoiceTotal(inv);
  const discountOver = maxDiscount(inv.lines) > db.settings.discountDelegationPct;
  const canBill = can("facturation", "create");
  const draftArchiveOnly = user?.roleId === "accueil" || baseRole(user?.roleId) === "assistant";
  const canValidate = user?.roleId === "dg" || baseRole(user?.roleId) === "accueil";

  const SRC_HREF: Record<string, string> = { consultation: "/consultations/", hospitalisation: "/hospitalisation/", mission: "/missions/" };
  const SRC_LABEL: Record<string, string> = { consultation: "Consultation", hospitalisation: "Hospitalisation", mission: "Mission", formation: "Formation", vente: "Vente" };
  const pair = inv.pairId ? db.invoices.find((x) => x.id === inv.pairId && x.status !== "annulee") : undefined;
  const origins = [
    ...new Map(inv.lines.filter((l) => l.source && SRC_HREF[l.source.kind]).map((l) => [`${l.source!.kind}:${l.source!.id}`, { href: `${SRC_HREF[l.source!.kind]}${l.source!.id}`, label: `${SRC_LABEL[l.source!.kind]} ${l.source!.label}` }])).values(),
    ...(inv.quoteId ? [{ href: `/facturation/devis/${inv.quoteId}`, label: `Devis ${db.quotes.find((q) => q.id === inv.quoteId)?.code ?? ""}` }] : []),
    ...(inv.originalInvoiceId ? [{ href: `/facturation/factures/${inv.originalInvoiceId}`, label: `${isAvoir ? "Facture d'origine" : "Pro forma"} ${db.invoices.find((x) => x.id === inv.originalInvoiceId)?.code ?? ""}` }] : []),
  ];

  return (
    <div className="space-y-4 md:space-y-6">
      <InvoiceRecords inv={inv}/>
      <RepackOnInvoice invoiceId={inv.id}/>
      <PageBreadcrumb
        pageTitle={`${invoiceDocTitle(inv)} ${inv.code}`}
        subtitle={`${inv.clientId?clientName(db, inv.clientId):inv.payerName} · ${isProforma ? "Document non engageant" : labelOf("invoice", inv.status)}`}
        trail={[{ label: isAvoir ? "Avoirs" : isProforma ? "Devis / pro forma" : "Factures", href: isAvoir ? "/facturation/avoirs" : isProforma ? "/facturation/devis" : "/facturation" }]}
        records={{ clientId: inv.clientId, patientId: db.consultations.find((c) => c.invoiceId === inv.id)?.patientId ?? db.hospitalizations.find((h) => h.invoiceId === inv.id || inv.lines.some((l) => l.source?.kind === "hospitalisation" && l.source.id === h.id))?.patientId }}
        actions={
          <>
            <Button size="sm" variant="outline" startIcon={<PrinterIcon />} onClick={printPage}>
              {isProforma ? "Télécharger en PDF" : "Imprimer / PDF"}
            </Button>
            {isProforma && !converted && canValidate && (
              <Button size="sm" onClick={() => { const r = run(convertProforma, { id: inv.id }); if (r.ok && r.data) router.push(`/facturation/factures/${r.data}`); }}>
                Convertir en facture
              </Button>
            )}
            {!isProforma && draft && canBill && !inv.dispatchRefs?.length && !inv.herdUsage?.length && (
              <Button size="sm" variant="outline" onClick={edit.openModal}>
                Modifier le brouillon
              </Button>
            )}
            {!isProforma && !isAvoir && draft && canBill && !inv.linkedRecords?.length && !inv.herdRoundId && !inv.pairId && inv.lines.some((l) => l.kind === "produit") && inv.lines.some((l) => l.kind !== "produit") && (
              <Button size="sm" variant="outline" onClick={() => run(splitInvoice, { id: inv.id })}>
                Séparer : actes / pharmacie
              </Button>
            )}
            {pair && draft && canBill && (pair.status === "brouillon" || pair.status === "a_valider") && (
              <Button size="sm" variant="outline" onClick={() => { const r = run(mergeInvoices, { id: inv.id }); if (r.ok && r.data && r.data !== inv.id) router.push(`/facturation/factures/${r.data}`); }}>
                Regrouper en un seul document
              </Button>
            )}
            {inv.status === "brouillon" && canBill && (
              <Button size="sm" variant="secondary" onClick={() => run(submitInvoice, { id: inv.id })}>
                Soumettre
              </Button>
            )}
            {draft && (canValidate || (canBill && can("facturation", "validate") && baseRole(user?.roleId) === "assistant" && inv.authorId === user?.id)) && (
              <Button size="sm" onClick={() => run(validateInvoice, { id: inv.id })}>
                {inv.herdRoundId && (inv.herdUsage?.length || inv.lines.some(l=>l.productId)) ? "Valider et déduire du stock" : "Valider"}
              </Button>
            )}
            {canBill && !isProforma && !isAvoir && inv.kind === "facture" && (draft || (!draftArchiveOnly && isActiveInvoice(inv) && !inv.fneNumber && inv.fneStatus !== "fne" && !inv.creditNoteIds.length)) && (
              <Button size="sm" variant="outline" onClick={() => { setOldDate(""); setRestock(soldMoves > 0); old.openModal(); }}>
                {draft ? "Facturée avant Cliva (ancien dossier)" : "Vente faite avant Cliva (cahier)"}
              </Button>
            )}
            {inv.status === "ancien" && canBill && !(draftArchiveOnly && inv.legacy?.prevStatus) && (
              <Button size="sm" variant="ghost" onClick={() => run(unclassifyInvoiceLegacy, { id: inv.id })}>
                Annuler le classement
              </Button>
            )}
            {draft && canBill && inv.kind!=="facture" && <Button size="sm" variant="ghost" onClick={cancel.openModal}>Annuler le brouillon</Button>}
            {draft && inv.kind==="facture" && (
              <RemovalGate kind="facture" id={inv.id}>{canBill&&<Button size="sm" variant="ghost" className="text-error-600" onClick={cancel.openModal}>
                Annuler le brouillon
              </Button>}</RemovalGate>
            )}
            {!isAvoir && !isProforma && isActiveInvoice(inv) && invoiceBalance(db, inv) > 0 && can("encaissement", "create") && (
              <Button size="sm" onClick={pay.openModal}>
                Enregistrer un paiement
              </Button>
            )}
            {!isAvoir && !isProforma && isActiveInvoice(inv) && canValidate && (
              <Button size="sm" variant="outline" onClick={() => setCredit(true)}>
                Corriger par avoir
              </Button>
            )}
          </>
        }
      />
      <DocSubject kind="facture" doc={inv} canEdit={canBill} />
      {pair && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-brand-100 bg-brand-25 px-4 py-2.5 text-sm dark:border-brand-500/20 dark:bg-brand-500/5" data-testid="invoice-pair">
          <span>
            Vente en deux documents : celui-ci porte <strong>{PART_LABEL[inv.part ?? "actes"].toLowerCase()}</strong>.
          </span>
          <Link href={`/facturation/factures/${pair.id}`} className="font-medium text-brand-600 hover:underline dark:text-brand-400">
            Voir {invoiceDocTitle(pair).toLowerCase()} {pair.code} ({PART_LABEL[pair.part ?? "produits"].toLowerCase()}, {formatXOF(docTotal(pair.lines))})
          </Link>
          <span className="text-gray-500">· Total des deux : {formatXOF(docTotal(inv.lines) + docTotal(pair.lines))}</span>
        </div>
      )}
      {origins.length > 0 && (
        <div className="-mt-2 flex flex-wrap items-center gap-2 text-theme-sm print:hidden">
          <span className="text-gray-500">Issue de :</span>
          {origins.map((o) => (
            <Link key={o.href} href={o.href} className="rounded-full bg-brand-50 px-3 py-1 font-medium text-brand-700 hover:bg-brand-100 dark:bg-brand-500/15 dark:text-brand-300">
              ← {o.label}
            </Link>
          ))}
        </div>
      )}
      {inv.review && (
        <div className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-theme-sm ${inv.review.doneAt ? "border-gray-200 text-gray-600 dark:border-gray-800 dark:text-gray-400" : "border-warning-300 bg-warning-25 text-warning-800 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-300"}`}>
          <span><strong>{inv.review.doneAt ? `Vérifiée par ${userName(db, inv.review.doneById ?? "")} le ${formatDate(inv.review.doneAt)}` : "Vente à vérifier par le DG"}</strong> : {inv.review.reasons.join(" ; ")} (vendue par {userName(db, inv.review.byId)}).{!inv.review.doneAt && " S'il faut corriger, faites un avoir."}</span>
          {!inv.review.doneAt && user?.roleId === "dg" && <Button size="sm" variant="outline" onClick={() => run(markInvoiceReviewed, { id: inv.id })}>Marquer vérifiée</Button>}
        </div>
      )}
      {!!inv.herdUsage?.length && <div className="cr-panel"><strong>Flacons du bilan</strong>
        {inv.herdUsage.map(u=><p key={u.productId}>{u.name} · {u.qty} {u.unit} · {u.draws? "Reste après prélèvement "+u.left+" "+u.unit+" · Perte "+u.wasted+" "+u.unit : u.remainder==="keep"?"Reste à conserver":"Reste à écarter"}</p>)}
        {draft&&<p>Pour corriger les doses, annulez ce brouillon et reprenez la facturation depuis le bilan.</p>}
      </div>}
      {inv.status === "ancien" && (
        <p className="rounded-2xl border border-blue-light-200 bg-blue-light-50 px-4 py-2.5 text-theme-sm text-blue-light-800 dark:border-blue-light-500/30 dark:bg-blue-light-500/10 dark:text-blue-light-300" data-testid="invoice-legacy">
          <strong>Ancien dossier — facturée et encaissée avant Cliva</strong>, le {formatDate(inv.date)}. Hors comptabilité : ni chiffre d&apos;affaires, ni caisse, ni impayé. Ses actes et produits comptent dans l&apos;historique et le panier moyen du client.{inv.legacy?.note ? ` Note : ${inv.legacy.note}` : ""}
        </p>
      )}
      {discountOver && draft && <DemoNotice tone="warning">Remise hors délégation ({maxDiscount(inv.lines)} % &gt; {db.settings.discountDelegationPct} %) : seule une validation par le profil DG est possible.</DemoNotice>}
      {!draft && !isAvoir && !isProforma && inv.status !== "ancien" && <DemoNotice>{invoiceDocTitle(inv)} validé{inv.fneNumber ? "e" : ""} : plus de modification. Toute correction passe par un avoir lié, avec motif.{!inv.fneNumber ? " Il devient une facture dès que le numéro FNE est saisi." : ""}</DemoNotice>}
      {isProforma && <DemoNotice>Pro forma : document commercial non engageant, hors solde et hors recettes. La conversion crée une facture brouillon distincte.</DemoNotice>}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3 xl:gap-6">
        <div className="xl:col-span-2">
          <DocIdentityHint className="mb-3" />
          <BillingDocument
            title={invoiceDocTitle(inv)}
            code={inv.code}
            subject={inv.title}
            date={inv.date}
            secondDate={isAvoir ? undefined : { label: "Échéance", value: inv.dueDate }}
            clientName={inv.clientId?clientName(db, inv.clientId):inv.payerName}
            taxId={db.clients.find((c) => c.id === inv.clientId)?.payerTaxId}
            lines={inv.dispatchRefs?.length ? inv.lines.map(l=>({...l,label:l.label+" · lot de "+l.qty+" unité(s) à "+formatXOF(l.unitPrice),qty:1,unitPrice:l.qty*l.unitPrice})) : inv.lines}
            taxes={inv.taxes}
            waits={{ rows: invoiceWaits(db, inv), species: invoiceSpecies(db, inv) }}
            meta={[...(inv.fneNumber ? [{ label: "N° FNE", value: inv.fneNumber }] : []), ...(inv.part ? [{ label: "Objet", value: `${PART_LABEL[inv.part]}${pair ? ` (voir aussi ${pair.code})` : ""}` }] : [])]}
            notes={[inv.notes, isAvoir && original ? `Avoir lié à la facture ${original.code}. Motif : ${inv.correctionReason}` : ""].filter(Boolean).join(" — ")}
            footerRows={
              isAvoir || isProforma
                ? []
                : [
                    { label: "Payé", value: formatXOF(invoicePaid(db, inv.id)) },
                    ...(invoiceCredited(db, inv.id) ? [{ label: "Avoirs", value: `− ${formatXOF(invoiceCredited(db, inv.id))}` }] : []),
                    { label: "Solde", value: formatXOF(invoiceBalance(db, inv)), strong: true },
                  ]
            }
          />
        </div>
        <div className="space-y-4 print:hidden">
          {draft && !isProforma && canBill && <InvoiceTaxCard inv={inv} />}
          <ComponentCard title="Suivi">
            <InfoGrid
              items={[
                { label: "Statut", value: <StatusBadge kind="invoice" value={inv.status} /> },
                { label: "Total", value: formatXOF(total) },
                { label: "Auteur", value: userName(db, inv.authorId) },
                { label: "Validation", value: inv.validatedById ? `${userName(db, inv.validatedById)} — ${formatDateTime(inv.validatedAt)}` : "—" },
                { label: "Intégration fiscale", value: inv.fiscalStatus === "a_transmettre_backend" ? "À transmettre (après intégration backend)" : (apiMode ? "Non concerné" : "Non concerné (démo)"), wide: true },
                ...(inv.kind === "facture" ? [{ label: "Distinction FNE", value: <StatusBadge kind="fne" value={inv.fneStatus ?? "non_renseigne"} /> }, { label: "N° FNE", value: inv.fneNumber ?? "—" }] : []),
                ...(converted ? [{ label: "Convertie en", value: converted.code }] : []),
              ]}
            />
            {original && (
              <p className="text-sm">
                {original.kind === "proforma" ? "Issu du pro forma : " : "Facture d'origine : "}
                <Link className="font-medium text-brand-600 hover:underline" href={`/facturation/factures/${original.id}`}>
                  {original.code}
                </Link>
              </p>
            )}
            {inv.kind === "facture" && inv.status !== "ancien" && canBill && (
              <div className="mt-3">
                <label htmlFor="fne-select" className="mb-1 block text-theme-xs text-gray-500">Marquage FNE{apiMode ? " (informatif)" : " (informatif — conformité non simulée)"}</label>
                <select id="fne-select" value={inv.fneStatus ?? "non_renseigne"} onChange={(e) => run(setFneStatus, { id: inv.id, fne: e.target.value as NonNullable<typeof inv.fneStatus> })} className="h-9 w-full rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700 dark:bg-gray-900">
                  <option value="non_renseigne">Non renseigné</option>
                  <option value="fne">FNE (informatif)</option>
                  <option value="hors_fne">Hors FNE</option>
                </select>
                <FneNumberField id={inv.id} value={inv.fneNumber ?? ""} />
              </div>
            )}
          </ComponentCard>
          {!isAvoir && (
            <ComponentCard title="Paiements associés">
              {payments.length === 0 ? (
                <p className="text-sm text-gray-500">Aucun paiement.</p>
              ) : (
                payments.map((p) => (
                  <div key={p.id} className="flex justify-between text-sm">
                    <span>
                      {formatDate(p.date)} · <StatusBadge kind="paymentMethod" value={p.method} />
                    </span>
                    <strong>{formatXOF(p.allocations.filter((a) => a.invoiceId === inv.id).reduce((s, a) => s + a.amount, 0))}</strong>
                  </div>
                ))
              )}
            </ComponentCard>
          )}
          {credits.length > 0 && (
            <ComponentCard title="Avoirs liés">
              {credits.map((c) => (
                <Link key={c.id} href={`/facturation/factures/${c.id}`} className="flex justify-between text-sm text-brand-600 hover:underline">
                  <span>{c.code} — {c.correctionReason}</span>
                  <span>− {formatXOF(docTotal(c.lines))}</span>
                </Link>
              ))}
            </ComponentCard>
          )}
        </div>
      </div>
      <DocumentEditorModal isOpen={edit.isOpen} onClose={edit.closeModal} kind="facture" invoice={inv} />
      {!isAvoir && <PaymentModal isOpen={pay.isOpen} onClose={pay.closeModal} invoiceId={inv.id} />}
      <CreditNoteModal invoice={credit ? inv : null} onClose={() => setCredit(false)} onCreated={(cid) => router.push(`/facturation/factures/${cid}`)} />
      <ConfirmDialog
        isOpen={old.isOpen}
        onClose={old.closeModal}
        title="Facturée avant Cliva"
        confirmLabel="Classer dans l'ancien dossier"
        message={draft
          ? "L'argent de cette facture a déjà été encaissé avant Cliva (compris dans le solde d'ouverture). Elle passe dans l'ancien dossier : elle garde ses actes et produits pour l'historique et le panier moyen, mais ne compte ni dans le chiffre d'affaires, ni dans la caisse, ni dans les impayés. Aucun mouvement de stock."
          : `Cette vente est déjà notée dans le cahier, avant Cliva. Elle passe dans l'ancien dossier : elle garde ses lignes pour l'historique et le panier moyen, et sort du chiffre d'affaires.${paidHere ? ` Les ${formatXOF(paidHere)} encaissés dans Cliva sortent des caisses (l'argent est déjà compté dans le cahier).` : ""} Vous pourrez annuler ce classement.`}
        onConfirm={(note) => run(classifyInvoiceLegacy, { id: inv.id, date: oldDate, note, restock: !draft && restock }).ok}
      >
        <label className="mt-3 block text-sm font-medium text-gray-700 dark:text-gray-300">
          Date réelle de la facture (pour les analyses de l&apos;année)
          <input type="date" value={oldDate} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setOldDate(e.target.value)} aria-label="Date réelle de la facture" className="mt-1 h-11 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700" />
        </label>
        {!draft && soldMoves > 0 && (
          <label className="mt-3 flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300">
            <input type="checkbox" className="mt-1" checked={restock} onChange={(e) => setRestock(e.target.checked)} />
            <span>Remettre en stock les {soldMoves} unité(s) sorties par Cliva<span className="block text-theme-xs text-gray-500">À cocher si le stock compté au démarrage tenait déjà compte de cette vente (sinon elle serait déduite deux fois).</span></span>
          </label>
        )}
      </ConfirmDialog>
      <ConfirmDialog isOpen={cancel.isOpen} onClose={cancel.closeModal} title="Annuler le brouillon" tone="danger" message="Le brouillon sera annulé et les visites associées redeviendront facturables." reasonLabel="Motif" onConfirm={(reason) => run(cancelInvoice, { id: inv.id, reason }).ok} />
    </div>
  );
}
