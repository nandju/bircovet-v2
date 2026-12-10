"use client";

import { rxDrugName } from "@/lib/services/prescriptionsService";
import DemoNotice from "@/components/common/DemoNotice";
import FilterBar from "@/components/common/FilterBar";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { Link } from "@/i18n/navigation";
import Panel from "@/components/common/Panel";
import { useDemo } from "@/context/DemoStoreContext";
import { patientName, productName } from "@/lib/calc";
import { normalize } from "@/lib/format";
import { optionsOf } from "@/lib/labels";
import type { Prescription } from "@/lib/types";
import { useMemo, useState } from "react";
import { DeliveryModal } from "./PrescriptionModals";
import OrdersView from "./OrdersView";
import PrescriptionsTable from "./PrescriptionsTable";
import { cn } from "@/utils";

export default function PrescriptionsPage() {
  const { db, can } = useDemo();
  const [q, setQ] = useState("");
  const [f, setF] = useState<Record<string, string>>({});
  const [deliver, setDeliver] = useState<Prescription | null>(null);
  const [tab, setTab] = useState<"ordonnances" | "lignes">("ordonnances");
  const rows = useMemo(() => {
    const t = normalize(q);
    return db.prescriptions.filter((p) => (!f.status || p.status === f.status) && (!t || normalize(`${p.code} ${patientName(db, p.patientId)} ${rxDrugName(db, p)}`).includes(t)));
  }, [db, q, f]);
  const toDeliver = db.prescriptions.filter((p) => p.status === "validee" || p.status === "partiellement_delivree").length;
  return (
    <div className="space-y-4">
      <PageBreadcrumb pageTitle="Prescriptions et délivrances" subtitle={`${toDeliver} prescription(s) à délivrer`} trail={[{ label: "Consultations", href: "/consultations" }]} actions={can("prescriptions", "create") && <Link href="/prescriptions/rapide" className="inline-flex items-center rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-600">Ordonnance rapide</Link>} />
      <DemoNotice>Règles simulées : une prescription ne diminue jamais le stock ; seule une délivrance ou administration confirmée crée un mouvement, une seule fois. Les lots périmés ou en quarantaine sont bloqués. Onglet « Ordonnances établies » : cliquez sur une ordonnance pour la relire (prescripteur, consignes, conseils), l&apos;imprimer ou l&apos;envoyer.</DemoNotice>
      <Panel>
        <div role="tablist" className="mb-3 flex gap-1 px-4">
          {([["ordonnances", "Ordonnances établies"], ["lignes", "Lignes à délivrer"]] as const).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} type="button" onClick={() => setTab(k)} className={cn("rounded-lg px-3 py-1.5 text-sm font-medium", tab === k ? "bg-brand-500 text-white" : "text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5")}>{l}</button>
          ))}
        </div>
        <FilterBar search={q} onSearch={setQ} searchPlaceholder={tab === "ordonnances" ? "Ordonnance, patient, produit, conseil…" : "Ordonnance, patient, produit…"} values={f} onChange={(k, v) => setF((s) => ({ ...s, [k]: v }))} filters={[{ key: "status", label: "Tous les statuts", options: optionsOf("prescription") }]} />
        {tab === "ordonnances" ? <OrdersView q={q} status={f.status} /> : <PrescriptionsTable rows={rows} onDeliver={setDeliver} showPatient />}
      </Panel>
      <DeliveryModal prescription={deliver} onClose={() => setDeliver(null)} />
    </div>
  );
}
