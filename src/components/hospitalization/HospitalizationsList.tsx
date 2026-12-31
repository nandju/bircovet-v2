"use client";

import { ClientLink, PatientLink } from "@/components/common/RecordLinks";
import AppModal from "@/components/common/AppModal";
import { apiMode } from "@/lib/api";
import Can from "@/components/common/Can";
import ComponentCard from "@/components/common/ComponentCard";
import FilterBar from "@/components/common/FilterBar";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Panel from "@/components/common/Panel";
import StatusBadge from "@/components/common/StatusBadge";
import { CheckField, FormGrid, NumberField, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import DataTable from "@/components/tables/DataTable";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useModal } from "@/hooks/useModal";
import { useOptions } from "@/hooks/useOptions";
import { useQueryParam } from "@/hooks/useQueryFlag";
import { useRouter } from "@/i18n/navigation";
import { PlusIcon } from "@/icons";
import { patientName, productName, userName } from "@/lib/calc";
import { unbilledActs } from "@/lib/counterDue";
import { formatDate, formatDateTime, formatXOF } from "@/lib/format";
import { optionsOf } from "@/lib/labels";
import { admitPatient, type AdmitInput } from "@/lib/services/hospitalizationsService";
import { stayAccount, stayDays } from "@/lib/stay";
import StayDues from "./StayDues";
import { cn } from "@/utils";
import { useEffect, useMemo, useState } from "react";
import { baseRole } from "@/lib/permissions";

export default function HospitalizationsList() {
  const { db, run, establishment, today, user } = useDemo();
  const opts = useOptions();
  const router = useRouter();
  const admit = useModal();
  const nouveau = useQueryParam("nouveau");
  const fromCons = useQueryParam("consultation");
  const [f, setF] = useState<Record<string, string>>({ status: "en_cours" });
  const [client, setClient] = useState("");
  const [off, setOff] = useState<string[]>([]);
  const [v, setV] = useState<AdmitInput>({ patientId: "", reason: "", cage: "", vetId: "", consentSigned: false, consentBy: "", dailyRate: 12000 });
  const openAdmit = admit.openModal;
  useEffect(() => {
    if (nouveau || fromCons) openAdmit();
  }, [nouveau, fromCons, openAdmit]);
  useEffect(() => {
    if (admit.isOpen) {
      const c = fromCons ? db.consultations.find((x) => x.id === fromCons) : undefined;
      setClient(c?.clientId ?? "");
      setV({ patientId: c?.patientId ?? "", reason: c ? [c.diagnosis || c.reason, c.watchNote].filter(Boolean).join(" — ") : "", cage: "", vetId: c?.vetId ?? (user && ["dg", "vet"].includes(baseRole(user.roleId)) ? user.id : ""), consentSigned: false, consentBy: "", dailyRate: 12000, consultationId: c?.id });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [admit.isOpen, user, fromCons]);
  const patientCons = v.patientId ? db.consultations.filter((c) => c.patientId === v.patientId).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10) : [];

  // Ce qui peut passer de la consultation au séjour : actes pas encore facturés, médicaments pas encore remis.
  const origin = db.consultations.find((c) => c.id === v.consultationId);
  const movable = {
    acts: origin && unbilledActs(origin) > 0 ? origin.acts : [],
    rx: origin ? db.prescriptions.filter((x) => x.consultationId === origin.id && x.productId && !x.external && !x.billedInvoiceId && !x.hospitalizationId && !["annulee", "delivree"].includes(x.status)) : [],
  };
  // L'acte « Consultation » reste payé à part ; les premiers soins et l'ordonnance passent au séjour.
  const offKey = `${origin?.id}|${movable.acts.length}|${movable.rx.length}`;
  useEffect(() => { setOff(movable.acts.filter((x) => /^consult/i.test(x.label.trim())).map((x) => x.id)); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [offKey, admit.isOpen]);

  const occupied = new Set(db.hospitalizations.filter((h) => h.status === "en_cours" && h.establishmentId === establishment?.id).map((h) => h.cage));
  const rows = useMemo(() => db.hospitalizations.filter((h) => !f.status || h.status === f.status), [db, f]);
  const quotes = db.quotes.filter((q) => q.clientId === client && (q.status === "accepte" || q.status === "envoye"));

  return (
    <div className="space-y-4">
      <PageBreadcrumb
        pageTitle="Hospitalisation"
        subtitle={`${db.hospitalizations.filter((h) => h.status === "en_cours").length} séjour(s) en cours`}
        actions={
          <Can module="hospitalisation" action="create">
            <Button size="sm" startIcon={<PlusIcon />} onClick={admit.openModal}>
              Admission
            </Button>
          </Can>
        }
      />
      <ComponentCard title={`Emplacements — ${establishment?.name}`} desc="Occupation en temps réel">
        {establishment?.cages.length ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {establishment.cages.map((cage) => {
              const h = db.hospitalizations.find((x) => x.status === "en_cours" && x.cage === cage && x.establishmentId === establishment.id);
              return (
                <button key={cage} onClick={() => h && router.push(`/hospitalisation/${h.id}`)} className={cn("rounded-xl border p-3 text-start", h ? "border-warning-300 bg-warning-25 dark:border-warning-700 dark:bg-warning-500/10" : "border-dashed border-gray-200 dark:border-gray-700")}>
                  <p className="text-theme-xs text-gray-500">{cage}</p>
                  <p className="truncate text-sm font-medium text-gray-800 dark:text-white/90">{h ? patientName(db, h.patientId) : "Libre"}</p>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-gray-500">Aucun emplacement d&apos;hospitalisation dans cet établissement.</p>
        )}
      </ComponentCard>
      <StayDues />
      <Panel>
        <FilterBar values={f} onChange={(k, val) => setF((s) => ({ ...s, [k]: val }))} filters={[{ key: "status", label: "Tous les séjours", options: optionsOf("hospitalization") }]} />
        <DataTable
          rows={rows}
          rowKey={(h) => h.id}
          onRowClick={(h) => router.push(`/hospitalisation/${h.id}`)}
          columns={[
            { key: "c", header: "Séjour", primary: true, render: (h) => <span className="flex flex-col"><span className="font-medium">{h.code} — {<PatientLink id={h.patientId} />}</span><span className="text-theme-xs text-gray-500">{h.reason}</span></span> },
            { key: "cl", header: "Client payeur", render: (h) => <ClientLink id={h.clientId} /> },
            { key: "a", header: "Admission", sortValue: (h) => h.admittedAt, render: (h) => formatDateTime(h.admittedAt) },
            { key: "d", header: "Jours", align: "center", render: (h) => stayDays(h, today) },
            { key: "e", header: "Emplacement", render: (h) => h.cage },
            { key: "v", header: "Responsable", render: (h) => userName(db, h.vetId), hideOnMobile: true },
            {
              key: "b",
              header: "À payer",
              align: "end",
              render: (h) => { const a = stayAccount(db, h, today); return <span className="tabular-nums">{formatXOF(a.due)}{a.advance ? <span className="block text-theme-xs text-gray-500">avance {formatXOF(a.advance)}</span> : null}</span>; },
            },
            { key: "s", header: "Statut", render: (h) => <StatusBadge kind="hospitalization" value={h.status} /> },
          ]}
          emptyTitle="Aucun séjour"
        />
      </Panel>
      <AppModal
        isOpen={admit.isOpen}
        onClose={admit.closeModal}
        size="lg"
        title="Admission en hospitalisation"
        footer={
          <>
            <Button size="sm" variant="outline" onClick={admit.closeModal}>
              Annuler
            </Button>
            <Button
              size="sm"
              disabled={!v.patientId || !v.cage || !v.vetId || !v.reason.trim()}
              onClick={() => {
                const r = run(admitPatient, { ...v, take: { actIds: movable.acts.filter((x) => !off.includes(x.id)).map((x) => x.id), rxIds: movable.rx.filter((x) => !off.includes(x.id)).map((x) => x.id) } });
                if (r.ok && r.data) {
                  admit.closeModal();
                  router.push(`/hospitalisation/${r.data}`);
                }
              }}
            >
              Admettre
            </Button>
          </>
        }
      >
        <FormGrid>
          <SelectField label="Client payeur" required value={client} onChange={(x) => { setClient(x); setV({ ...v, patientId: "", quoteId: undefined }); }} options={opts.clients} />
          <SelectField label="Patient" required value={v.patientId} onChange={(x) => setV({ ...v, patientId: x, consultationId: db.consultations.filter((c) => c.patientId === x && c.date.slice(0, 10) === today).sort((a, b) => b.date.localeCompare(a.date))[0]?.id })} options={opts.patientsOf(client)} disabled={!client} />
          <SelectField label="Emplacement" required value={v.cage} onChange={(x) => setV({ ...v, cage: x })} options={(establishment?.cages ?? []).map((c) => ({ value: c, label: occupied.has(c) ? `${c} (occupé)` : c, disabled: occupied.has(c) }))} />
          <SelectField label="Vétérinaire responsable" required value={v.vetId} onChange={(x) => setV({ ...v, vetId: x })} options={opts.vets} />
          <SelectField label="Consultation d'origine" value={v.consultationId ?? ""} onChange={(x) => setV({ ...v, consultationId: x || undefined })} options={patientCons.map((c) => ({ value: c.id, label: `${formatDate(c.date)} · ${c.code} · ${c.reason}` }))} allowEmpty placeholder={v.patientId ? "Aucune" : "Choisissez d'abord l'animal"} disabled={!v.patientId} className="sm:col-span-2" hint="Accès direct à la fiche de consultation depuis le séjour." />
          {(movable.acts.length > 0 || movable.rx.length > 0) && (
            <fieldset data-testid="stay-take" className="space-y-1 rounded-xl border border-gray-200 p-3 sm:col-span-2 dark:border-gray-800">
              <legend className="px-1 text-sm font-medium text-gray-800 dark:text-gray-200">À passer au compte du séjour</legend>
              <p className="text-theme-xs text-gray-600 dark:text-gray-400">Décochez ce que le client paie avec la consultation.</p>
              {movable.acts.map((x) => <CheckField key={x.id} label={`${x.label} · ${formatXOF(x.qty * x.unitPrice)}`} checked={!off.includes(x.id)} onChange={(on) => setOff(on ? off.filter((y) => y !== x.id) : [...off, x.id])} />)}
              {movable.rx.map((x) => <CheckField key={x.id} label={`Ordonnance : ${productName(db, x.productId)}`} checked={!off.includes(x.id)} onChange={(on) => setOff(on ? off.filter((y) => y !== x.id) : [...off, x.id])} />)}
            </fieldset>
          )}
          <TextAreaField label="Motif d'admission" required value={v.reason} onChange={(x) => setV({ ...v, reason: x })} rows={2} className="sm:col-span-2" />
          <SelectField label="Devis associé" value={v.quoteId ?? ""} onChange={(x) => setV({ ...v, quoteId: x || undefined })} options={quotes.map((q) => ({ value: q.id, label: `${q.code} (${q.status})` }))} allowEmpty placeholder="Aucun" />
          <NumberField label="Forfait journalier" suffix="FCFA" value={v.dailyRate} onChange={(x) => setV({ ...v, dailyRate: x })} min={0} step={500} />
          <div className="sm:col-span-2">
            <CheckField label={apiMode ? "Consentement éclairé signé" : "Consentement éclairé signé (simulation)"} checked={v.consentSigned} onChange={(x) => setV({ ...v, consentSigned: x })} />
          </div>
          {v.consentSigned && <TextField label="Signataire" value={v.consentBy} onChange={(x) => setV({ ...v, consentBy: x })} />}
        </FormGrid>
      </AppModal>
    </div>
  );
}
