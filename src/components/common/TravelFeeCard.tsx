"use client";

/**
 * v103 : frais de transport d'une intervention (consultation, exploitation, intervention en élevage, mission).
 * Hors comptabilité : ils ne passent ni par la caisse ni par la facture. On note qui a fait le déplacement
 * (assistant, vétérinaire ou DG) et qui l'a payé, pour voir ce que chaque client dépense en transport.
 */
import { NumberField, SelectField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useMoney } from "@/components/common/Figures";
import { useDemo } from "@/context/DemoStoreContext";
import { useOptions } from "@/hooks/useOptions";
import { userName } from "@/lib/calc";
import { formatDate } from "@/lib/format";
import { addTravelFee, deleteTravelFee, markTravelFeeCollected, travelFeesFor } from "@/lib/services/travelFeesService";
import { useState } from "react";

type Ref = { consultationId?: string; farmId?: string; interventionId?: string; missionId?: string; appointmentId?: string };

export default function TravelFeeCard({ refs, clientId, clientOptions, patientId, date, address, interventions, title = "Transport" }: { refs: Ref; clientId?: string; clientOptions?: { value: string; label: string }[]; patientId?: string; date: string; address?: string; interventions?: { value: string; label: string }[]; title?: string }) {
  const { db, run, user } = useDemo();
  const opts = useOptions();
  const money = useMoney("clients");
  const [open, setOpen] = useState(false);
  const blank = { userId: user?.id ?? "", clientId: clientId ?? "", amount: 0, date: date.slice(0, 10), paidBy: "client" as "client" | "interne", interventionId: "", note: "" };
  const [f, setF] = useState(blank);
  const list = travelFeesFor(db.travelFees, refs);
  const total = list.reduce((s, x) => s + x.amount, 0);
  const save = () => {
    const r = run(addTravelFee, { userId: f.userId, clientId: f.clientId, patientId, amount: f.amount, date: f.date, address, note: f.note, paidBy: f.paidBy, collected: true, consultationId: refs.consultationId, farmId: refs.farmId, missionId: refs.missionId, interventionId: f.interventionId || refs.interventionId });
    if (r.ok) { setOpen(false); setF(blank); }
  };
  return (
    <section data-testid="travel-fee-card" className="rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-gray-800 dark:text-white/90">{title}{list.length ? ` · ${money(total)}` : ""}</p>
          <p className="text-theme-xs text-gray-500">Hors comptabilité : ni caisse ni facture. Pour savoir qui s&apos;est déplacé et ce que le client dépense en transport.</p>
        </div>
        <Button size="xs" variant="outline" onClick={() => setOpen((x) => !x)}>Noter un transport</Button>
      </div>
      {open && (
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <SelectField label="Qui s'est déplacé" value={f.userId} onChange={(x) => setF({ ...f, userId: x })} options={opts.staff} />
          {!clientId && <SelectField label="Client" value={f.clientId} onChange={(x) => setF({ ...f, clientId: x })} options={clientOptions ?? opts.clients} />}
          {interventions && interventions.length > 0 && <SelectField label="Intervention" value={f.interventionId} onChange={(x) => setF({ ...f, interventionId: x })} options={interventions} allowEmpty placeholder="Toute l'exploitation" />}
          <NumberField label="Montant" suffix="FCFA" value={f.amount} onChange={(x) => setF({ ...f, amount: x })} min={0} step={500} />
          <SelectField label="Payé par" value={f.paidBy} onChange={(x) => setF({ ...f, paidBy: x as "client" | "interne" })} options={[{ value: "client", label: "Le client (remis à l'intervenant)" }, { value: "interne", label: "La clinique ou le DG" }]} />
          <TextField label="Date" type="date" value={f.date} onChange={(x) => setF({ ...f, date: x })} />
          <TextField label="Précision" value={f.note} onChange={(x) => setF({ ...f, note: x })} placeholder="Ex. moto-taxi aller-retour" />
          <div className="flex items-end"><Button size="sm" disabled={!f.userId || !f.clientId || !(f.amount > 0)} onClick={save}>Enregistrer</Button></div>
        </div>
      )}
      {list.length > 0 && (
        <ul className="mt-3 divide-y divide-gray-100 text-sm dark:divide-gray-800">
          {list.map((x) => (
            <li key={x.id} className="flex flex-wrap items-center gap-2 py-1.5">
              <span className="tabular-nums font-medium">{money(x.amount)}</span>
              <span className="text-gray-600 dark:text-gray-400">{userName(db, x.userId)} · {formatDate(x.date)} · {x.paidBy === "interne" ? "payé par la clinique" : "payé par le client"}{x.note ? ` · ${x.note}` : ""}</span>
              {x.status !== "percu" && (user?.roleId === "dg" || user?.id === x.userId) && <Button size="xs" variant="outline" onClick={() => run(markTravelFeeCollected, { id: x.id, collected: true })}>Perçu</Button>}
              {user?.roleId === "dg" && <button type="button" className="ms-auto text-theme-xs text-error-600 hover:underline" onClick={() => run(deleteTravelFee, { id: x.id })}>Supprimer</button>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
