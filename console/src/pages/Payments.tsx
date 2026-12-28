import { useState } from "react";
import { useConsole } from "../ctx";
import { discountsIn } from "../analytics";
import { can, monthOf, today } from "../store";
import { Btn, Card, Kpi, Table, fcfa, fdate } from "../ui";
import PaymentModal, { AmountCell, KIND_LABEL, METHOD_LABEL } from "./PaymentModal";
import { saveFile } from "../ui";

export default function Payments() {
  const { db, me, go } = useConsole();
  const [month, setMonth] = useState(monthOf(today()));
  const [open, setOpen] = useState(false);
  const rows = db.payments.filter((p) => !month || p.date.slice(0, 7) === month).sort((a, b) => b.date.localeCompare(a.date));
  const sum = (k?: string) => rows.filter((p) => !k || p.kind === k).reduce((s, p) => s + p.amount, 0);
  const csv = () => {
    const lines = [["Date", "Clinique", "Objet", "Montant reçu", "Remise", "Motif de la remise", "Mode", "Référence"], ...rows.map((p) => [p.date, db.clinics.find((c) => c.id === p.clinicId)?.name ?? "", KIND_LABEL[p.kind], String(p.amount), String(p.discount ?? 0), p.discountReason ?? "", METHOD_LABEL[p.method], p.reference])];
    const blob = new Blob(["﻿" + lines.map((l) => l.map((x) => (/[";\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x)).join(";")).join("\r\n")], { type: "text/csv" });
    void saveFile(blob, `paiements-${month || "tous"}.csv`);
  };
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Paiements</h1>
          <p className="text-sm text-gray-500">Abonnements, achats à vie, maintenance et installations encaissés par l&apos;éditeur. Un paiement d&apos;abonnement prolonge la couverture de la clinique.</p>
        </div>
        <div className="flex gap-2">
          <Btn kind="outline" onClick={csv}>Exporter (CSV)</Btn>
          {can(me, "paiements") && <Btn onClick={() => setOpen(true)}>Enregistrer un paiement</Btn>}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Kpi label="Total" value={fcfa(sum())} sub={month ? `en ${month.split("-").reverse().join("/")}` : "toutes périodes"} />
        <Kpi label="Abonnements" value={fcfa(sum("abonnement"))} />
        <Kpi label="Achats à vie et installations" value={fcfa(sum("vie") + sum("licence"))} />
        <Kpi label="Maintenance et interventions" value={fcfa(sum("maintenance") + sum("intervention"))} />
        <Kpi label="Remises accordées" value={fcfa(discountsIn(db, month || undefined))} sub="non comptées dans le total" />
      </div>
      <Card actions={<label className="flex items-center gap-2 text-sm">Mois <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="h-9 rounded-lg border border-gray-300 px-2" /><button type="button" className="text-xs text-gray-500 underline" onClick={() => setMonth("")}>tous</button></label>}>
        <Table
          rows={rows}
          onRow={(p) => go(`/cliniques/${p.clinicId}`)}
          empty="Aucun paiement sur la période."
          cols={[
            { h: "Date", r: (p) => fdate(p.date) },
            { h: "Clinique", r: (p) => db.clinics.find((c) => c.id === p.clinicId)?.name ?? "—" },
            { h: "Objet", r: (p) => `${KIND_LABEL[p.kind]}${p.periods ? ` × ${p.periods}` : ""}` },
            { h: "Mode", r: (p) => METHOD_LABEL[p.method] },
            { h: "Référence", r: (p) => <span className="font-mono text-xs">{p.reference}</span> },
            { h: "Montant", right: true, r: (p) => <AmountCell p={p} /> },
          ]}
        />
      </Card>
      {open && <PaymentModal onClose={() => setOpen(false)} />}
    </>
  );
}
