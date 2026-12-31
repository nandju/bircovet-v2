"use client";

import RecordNotFound from "@/components/common/RecordNotFound";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import StatusBadge from "@/components/common/StatusBadge";
import Button from "@/components/ui/button/Button";
import AccessDenied from "@/components/common/AccessDenied";
import { useDemo } from "@/context/DemoStoreContext";
import { useModal } from "@/hooks/useModal";
import { Link, useRouter } from "@/i18n/navigation";
import { PrinterIcon } from "@/icons";
import { clientName, patientName, userName } from "@/lib/calc";
import { convertQuote, setQuoteStatus } from "@/lib/services/invoicesService";
import { DocIdentityHint } from "@/components/print/DocLogo";
import { printPage } from "@/utils/export";
import StartProtocolModal from "@/components/prophylaxis/StartProtocolModal";
import DocSubject from "./DocSubject";
import BillingDocument from "./BillingDocument";
import { ProspectConvertModal } from "./ProspectConvertModal";
import { useState } from "react";
import { DocumentEditorModal } from "./BillingModals";

export default function QuoteDetail({ id }: { id: string }) {
  const { db, run, can, user } = useDemo();
  const router = useRouter();
  const edit = useModal();
  const [conv, setConv] = useState(false);
  const [toFile, setToFile] = useState(false);
  const q = db.quotes.find((x) => x.id === id);
  if (!q) return <RecordNotFound what="Devis" href="/facturation/devis" list="devis" />;
  if (!can("facturation", "figures") && q.authorId !== user?.id) return <AccessDenied what="Ce devis" figures />;
  const canBill = can("facturation", "create");
  const plan = db.prophylaxisPlans?.find((x) => x.protocol?.quoteId === q.id && x.status !== "arrete");
  const who = q.clientId ? clientName(db, q.clientId) : `${q.prospect?.name ?? "—"} (sans fiche)`;
  return (
    <div className="space-y-4">
      <PageBreadcrumb
        pageTitle={`Devis / pro forma ${q.code}`}
        subtitle={who}
        trail={[{ label: "Devis / pro forma", href: "/facturation/devis" }]}
        records={{ clientId: q.clientId || undefined, patientId: q.patientId }}
        actions={
          <>
            <StatusBadge kind="quote" value={q.status} size="md" />
            <Button size="sm" variant="outline" startIcon={<PrinterIcon />} onClick={printPage}>
              Aperçu imprimable
            </Button>
            {canBill && q.status === "brouillon" && (
              <>
                <Button size="sm" variant="outline" onClick={edit.openModal}>
                  Modifier
                </Button>
                <Button size="sm" variant="secondary" onClick={() => run(setQuoteStatus, { id: q.id, status: "envoye" })}>
                  Marquer envoyé (simulé)
                </Button>
              </>
            )}
            {canBill && (q.status === "envoye" || q.status === "brouillon") && (
              <>
                <Button size="sm" variant="soft" onClick={() => run(setQuoteStatus, { id: q.id, status: "accepte" })}>
                  Accepté
                </Button>
                <Button size="sm" variant="ghost" onClick={() => run(setQuoteStatus, { id: q.id, status: "refuse" })}>
                  Refusé
                </Button>
              </>
            )}
            {q.protocol && (plan ? (
              <Link href={`/prophylaxie?programme=${plan.id}`} className="text-sm font-medium text-brand-600">Au dossier de l&apos;animal : suivi {plan.code}</Link>
            ) : q.status !== "refuse" && (can("patients", "update") || can("consultations", "create")) ? (
              <Button size="sm" variant="accent" onClick={() => setToFile(true)}>Mettre au dossier de l&apos;animal</Button>
            ) : null)}
            {canBill && q.status === "accepte" && (
              <Button size="sm" onClick={() => { if (!q.clientId) { setConv(true); return; } const r = run(convertQuote, { id: q.id }); if (r.ok && r.data) router.push(`/facturation/factures/${r.data}`); }}>
                Convertir en facture
              </Button>
            )}
            {q.invoiceId && (
              <Link href={`/facturation/factures/${q.invoiceId}`} className="text-sm font-medium text-brand-600">
                Voir la facture
              </Link>
            )}
          </>
        }
      />
      <DocSubject kind="devis" doc={q} canEdit={canBill} />
      <DocIdentityHint className="mb-3" />
      <BillingDocument
        title="Devis / Facture pro forma"
        code={q.code}
        subject={q.title}
        date={q.date}
        secondDate={{ label: "Valable jusqu'au", value: q.validUntil }}
        clientName={q.clientId ? clientName(db, q.clientId) : `${q.prospect?.name ?? ""}${q.prospect?.phone ? ` · ${q.prospect.phone}` : ""}`}
        taxId={db.clients.find((c) => c.id === q.clientId)?.payerTaxId}
        lines={q.lines}
        protocol={q.protocol}
        notes={q.notes}
        meta={[...(q.patientId ? [{ label: "Patient", value: patientName(db, q.patientId) }] : q.prospect?.animal ? [{ label: "Animal", value: `${q.prospect.animal}${q.prospect.species ? ` (${q.prospect.species})` : ""}` }] : []), { label: "Établi par", value: userName(db, q.authorId) }]}
      />
      <DocumentEditorModal isOpen={edit.isOpen} onClose={edit.closeModal} kind="devis" quote={q} />
      {toFile && <StartProtocolModal quote={q} onClose={() => setToFile(false)} />}
      {conv && <ProspectConvertModal quote={q} onClose={() => setConv(false)} onDone={(invId) => router.push(`/facturation/factures/${invId}`)} />}
    </div>
  );
}
