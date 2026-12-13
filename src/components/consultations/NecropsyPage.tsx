"use client";

import AppModal from "@/components/common/AppModal";
import ComponentCard from "@/components/common/ComponentCard";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { FormGrid, NumberField, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import { PrintFrame, PrintHeader } from "@/components/print/PrintSheet";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useOptions } from "@/hooks/useOptions";
import { useQueryParam } from "@/hooks/useQueryFlag";
import { Link } from "@/i18n/navigation";
import { clientName, userName } from "@/lib/calc";
import { formatDate } from "@/lib/format";
import { SPECIES } from "@/lib/labels";
import { BIRDS } from "@/lib/systemExam";
import { CONSERVATION, necropsyOrgans, necropsyPhotos, necropsySummary, REQUESTED_BY } from "@/lib/necropsy";
import { downloadPhotosZip } from "@/utils/photoDownload";
import { MAX_LESION_PHOTOS, MAX_NECROPSY_PHOTOS, saveNecropsy, validateNecropsy, type NecropsyInput } from "@/lib/services/necropsyService";
import PhotoStrip from "@/components/common/PhotoStrip";
import type { Necropsy } from "@/lib/types";
import { useEffect, useState } from "react";
import SystemExamEditor from "./SystemExamEditor";
import { RecordLinksBar } from "@/components/common/RecordLinks";

/** Autopsies, toutes espèces : animal suivi, cadavre apporté ou sujets d'un lot d'élevage. */
export default function NecropsyPage() {
  const { db, can } = useDemo();
  const qPatient = useQueryParam("patient");
  const qFarm = useQueryParam("farm");
  const [open, setOpen] = useState<Necropsy | "new" | null>(null);
  const [print, setPrint] = useState<Necropsy | null>(null);
  useEffect(() => {
    if (qPatient || qFarm) setOpen("new");
  }, [qPatient, qFarm]);
  const list = db.necropsies ?? [];
  const subject = (n: Necropsy) => (n.patientId ? db.patients.find((p) => p.id === n.patientId)?.name : n.farmId ? `${db.farms.find((f) => f.id === n.farmId)?.name ?? "Élevage"}${n.lotLabel ? ` · ${n.lotLabel}` : ""}` : n.subjectLabel) ?? "—";
  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb pageTitle="Autopsies" subtitle="Toutes espèces : animal de compagnie, équidé, ruminant, porc, volailles, autruche…" trail={[{ label: "Consultations", href: "/consultations" }]} actions={can("consultations", "create") && <Button size="sm" onClick={() => setOpen("new")}>Nouvelle autopsie</Button>} />
      <ComponentCard title={`${list.length} fiche(s)`}>
        {list.length === 0 ? (
          <p className="text-sm text-gray-500">Aucune autopsie enregistrée. Une autopsie peut être demandée par le propriétaire, l&apos;éleveur ou le vétérinaire pour comprendre la cause de la mort.</p>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {list.map((n) => (
              <div key={n.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <p className="text-sm font-medium text-gray-800 dark:text-white/90">{n.code} · {subject(n)} · {n.species}{n.subjects > 1 ? ` · ${n.subjects} sujets` : ""}</p>
                  <p className="text-theme-xs text-gray-500">{formatDate(n.date)} · {n.conclusion || n.hypotheses || "Conclusion à venir"}{necropsyPhotos(n).length ? ` · ${necropsyPhotos(n).length} photo(s)` : ""} · {n.status === "valide" ? "validée" : "brouillon"}</p>
                </div>
                <div className="flex gap-2">
                  {necropsyPhotos(n).length > 0 && <Button size="xs" variant="ghost" onClick={() => downloadPhotosZip(necropsyPhotos(n), `${n.code} ${subject(n)}`)}>Photos (.zip)</Button>}
                  <Button size="xs" variant="outline" onClick={() => setPrint(n)}>Imprimer</Button>
                  <Button size="xs" variant="outline" onClick={() => setOpen(n)}>Ouvrir</Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </ComponentCard>
      {open && <NecropsyEditor n={open === "new" ? null : open} presetPatient={qPatient ?? undefined} presetFarm={qFarm ?? undefined} onClose={() => setOpen(null)} />}
      <PrintFrame open={!!print} onClose={() => setPrint(null)} title={`Autopsie ${print?.code ?? ""}`}>
        {print && (
          <article className="mx-auto w-[190mm] bg-white p-[10mm] text-[11px] leading-snug text-gray-900">
            <PrintHeader forClient title={`Compte rendu d'autopsie n° ${print.code}`} />
            <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-0.5">
              <p><strong>Sujet :</strong> {subject(print)} · {print.species}{print.subjects > 1 ? ` · ${print.subjects} sujets` : ""}</p>
              <p><strong>Propriétaire :</strong> {print.clientId ? clientName(db, print.clientId) : "—"}</p>
              <p><strong>Demandée par :</strong> {REQUESTED_BY[print.requestedBy]}</p>
              <p><strong>Mort le :</strong> {print.deathDate ? formatDate(print.deathDate) : "—"}{print.conservation ? ` · ${CONSERVATION[print.conservation]}` : ""}</p>
            </div>
            {[["Commémoratifs", print.history], ["Constats", necropsySummary(print.findings, print.species)], ["Prélèvements", print.samples], ["Hypothèses", print.hypotheses], ["Conclusion", print.conclusion], ["Mesures conseillées", print.advice]].filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="mt-3"><p className="border-b border-gray-400 font-bold uppercase">{k}</p><p className="mt-1 whitespace-pre-line">{v}</p></div>
            ))}
            {necropsyPhotos(print).length > 0 && (
              <div className="mt-3 break-inside-avoid">
                <p className="border-b border-gray-400 font-bold uppercase">Photos</p>
                <div className="mt-1 grid grid-cols-3 gap-2">
                  {necropsyPhotos(print).map((ph) => (
                    <figure key={ph.id} className="break-inside-avoid">
                      {/* eslint-disable-next-line @next/next/no-img-element -- photo locale */}
                      <img src={ph.dataUrl} alt={ph.caption || "Photo"} className="h-[42mm] w-full rounded object-cover" />
                      {ph.caption && <figcaption className="text-[9.5px] leading-tight">{ph.caption}</figcaption>}
                    </figure>
                  ))}
                </div>
              </div>
            )}
            <p className="mt-6 text-end">{userName(db, print.vetId)}, vétérinaire — signature et cachet</p>
          </article>
        )}
      </PrintFrame>
    </div>
  );
}

function NecropsyEditor({ n, presetPatient, presetFarm, onClose }: { n: Necropsy | null; presetPatient?: string; presetFarm?: string; onClose: () => void }) {
  const { db, run, user, today, can } = useDemo();
  const opts = useOptions();
  const pt = db.patients.find((p) => p.id === (n?.patientId ?? presetPatient));
  const [v, setV] = useState<NecropsyInput>(() =>
    n
      ? { ...n }
      : { date: today, species: pt?.species ?? (presetFarm ? "Volaille" : "Chien"), patientId: pt?.id, clientId: pt?.ownerId ?? db.farms.find((f) => f.id === presetFarm)?.clientId, farmId: presetFarm, lotLabel: "", subjects: 1, subjectLabel: "", requestedBy: "veterinaire", deathDate: pt?.deathDate ?? today, conservation: "frais", history: "", findings: [], samples: "", hypotheses: "", conclusion: "", advice: "", vetId: user?.id ?? "" },
  );
  const set = <K extends keyof NecropsyInput>(k: K, x: NecropsyInput[K]) => setV((s) => ({ ...s, [k]: x }));
  const [id, setId] = useState(n?.id);
  const save = () => {
    const r = run(saveNecropsy, { ...v, id });
    if (r.ok) setId(r.data as string);
    return r.ok;
  };
  const organs = necropsyOrgans(v.species);
  return (
    <AppModal isOpen onClose={onClose} size="xl" title={n ? `Autopsie ${n.code}` : "Nouvelle autopsie"} description="Grille d'organes adaptée à l'espèce : à valider par le vétérinaire responsable."
      footer={<><Button size="sm" variant="outline" onClick={onClose}>Fermer</Button>{id && can("consultations", "validate") && <Button size="sm" variant="secondary" onClick={() => save() && run(validateNecropsy, { id }).ok && onClose()}>Valider</Button>}<Button size="sm" onClick={() => save() && onClose()}>Enregistrer</Button></>}>
      <div className="space-y-4">
        <RecordLinksBar clientId={v.clientId} patientId={v.patientId} farmId={v.farmId} />
        <FormGrid cols={3}>
          <TextField label="Date" type="date" value={v.date.slice(0, 10)} onChange={(x) => set("date", x)} />
          <SelectField label="Espèce" value={v.species} onChange={(x) => { set("species", x); set("findings", []); }} options={[...SPECIES, ...BIRDS].map((x) => ({ value: x, label: x }))} />
          <SelectField label="Demandée par" value={v.requestedBy} onChange={(x) => set("requestedBy", x as NecropsyInput["requestedBy"])} options={Object.entries(REQUESTED_BY).map(([value, label]) => ({ value, label }))} />
          <SelectField label="Animal suivi (facultatif)" value={v.patientId ?? ""} onChange={(x) => { const p = db.patients.find((y) => y.id === x); setV((s) => ({ ...s, patientId: x || undefined, clientId: p?.ownerId ?? s.clientId, species: p?.species ?? s.species })); }} options={db.patients.filter((p) => !v.clientId || p.ownerId === v.clientId).map((p) => ({ value: p.id, label: `${p.name} — ${p.species}${p.vitalStatus === "decede" ? " (décédé)" : ""}` }))} allowEmpty placeholder="—" />
          <SelectField label="Exploitation (lot)" value={v.farmId ?? ""} onChange={(x) => setV((s) => ({ ...s, farmId: x || undefined, clientId: db.farms.find((f) => f.id === x)?.clientId ?? s.clientId }))} options={db.farms.map((f) => ({ value: f.id, label: f.name }))} allowEmpty placeholder="—" />
          <TextField label="Lot ou bande" value={v.lotLabel ?? ""} onChange={(x) => set("lotLabel", x)} placeholder="Ex. bande 12, dindonneaux 3 semaines" />
          {!v.patientId && <TextField label="Sujet sans fiche" value={v.subjectLabel ?? ""} onChange={(x) => set("subjectLabel", x)} placeholder="Ex. autruche mâle adulte, chat errant" />}
          <SelectField label="Propriétaire" value={v.clientId ?? ""} onChange={(x) => set("clientId", x || undefined)} options={opts.clients} allowEmpty placeholder="—" />
          <NumberField label="Sujets autopsiés" value={v.subjects} onChange={(x) => set("subjects", x)} min={1} />
          <TextField label="Date de la mort" type="date" value={v.deathDate ?? ""} onChange={(x) => set("deathDate", x)} />
          <SelectField label="État du cadavre" value={v.conservation ?? "frais"} onChange={(x) => set("conservation", x as NecropsyInput["conservation"])} options={Object.entries(CONSERVATION).map(([value, label]) => ({ value, label }))} />
        </FormGrid>
        <TextAreaField label="Commémoratifs" rows={3} value={v.history} onChange={(x) => set("history", x)} placeholder="Symptômes, durée, traitements reçus, alimentation, vaccins, mortalité dans le lot…" />
        <div>
          <p className="mb-1 text-sm font-semibold text-gray-800 dark:text-white/90">Constats organe par organe ({organs.length})</p>
          <SystemExamEditor species={v.species} value={v.findings} onChange={(x) => set("findings", x)} systems={organs} normalLabel="Sans lésion" photos={{ max: MAX_LESION_PHOTOS, base: `${n?.code ?? "Autopsie"} ${v.species}` }} />
          <p className="mt-1 text-theme-xs text-gray-500">Cliquez « Anomalie » sur un organe pour cocher les lésions et ajouter leurs photos.</p>
        </div>
        <PhotoStrip label="Autres photos (vue d'ensemble, cadavre, lot)" downloadName={`${n?.code ?? "Autopsie"} ${v.species}`} hint="Les photos de chaque lésion se mettent sous l'organe, plus haut. Toutes figurent sur le compte rendu." max={MAX_NECROPSY_PHOTOS - v.findings.reduce((s, f) => s + (f.photos?.length ?? 0), 0)} photos={v.photos ?? []} onChange={(x) => set("photos", x)} />
        <TextAreaField label="Prélèvements envoyés au laboratoire" rows={2} value={v.samples} onChange={(x) => set("samples", x)} placeholder="Organe, conservation, laboratoire, analyse demandée" />
        <FormGrid cols={2}>
          <TextAreaField label="Hypothèses" rows={2} value={v.hypotheses} onChange={(x) => set("hypotheses", x)} />
          <TextAreaField label="Conclusion" rows={2} value={v.conclusion} onChange={(x) => set("conclusion", x)} />
        </FormGrid>
        <TextAreaField label="Mesures conseillées" rows={2} value={v.advice} onChange={(x) => set("advice", x)} placeholder="Pour le lot, l'élevage ou les autres animaux de la maison" />
        {v.patientId && <p className="text-theme-xs text-gray-500">Pensez à déclarer le décès sur la fiche de l&apos;animal s&apos;il n&apos;est pas déjà noté. <Link href={`/patients/${v.patientId}`} className="text-brand-600">Ouvrir la fiche</Link></p>}
      </div>
    </AppModal>
  );
}
