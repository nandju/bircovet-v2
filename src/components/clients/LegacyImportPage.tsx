"use client";

import ComponentCard from "@/components/common/ComponentCard";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { FormGrid, NumberField, SelectField, TextField } from "@/components/form/Field";
import BreedField from "@/components/patients/BreedField";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useOptions } from "@/hooks/useOptions";
import { useQueryParam } from "@/hooks/useQueryFlag";
import { useRouter } from "@/i18n/navigation";
import { uid } from "@/lib/format";
import { optionsOf, SPECIES } from "@/lib/labels";
import Tabs from "@/components/ui/tabs/Tabs";
import VisitDatesPanel from "./VisitDatesPanel";
import { importLegacyRecord, legacyByYear, visitsToDate, type LegacyAnimal, type LegacyVisit } from "@/lib/services/legacyService";
import { useEffect, useState } from "react";

const blankAnimal = (): LegacyAnimal => ({ ref: uid("a"), name: "", species: "Chien", breed: "", sex: "inconnu", birthDate: "" });

/**
 * Reprise d'un dossier papier, en une fois : le client (nouveau ou existant), le lien du dossier scanné dans le Drive,
 * ses animaux et les visites passées. Les visites reprises sont hors comptabilité.
 */
export default function LegacyImportPage() {
  const { db } = useDemo();
  const [tab, setTab] = useState(useQueryParam("onglet") === "dates" ? "dates" : "reprise");
  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb pageTitle="Reprise des dossiers" subtitle="Anciens clients sur papier, et vraies dates des visites faites avant Cliva" trail={[{ label: "Clients", href: "/clients" }]} />
      <Tabs tabs={[{ key: "reprise", label: "Reprendre un dossier" }, { key: "dates", label: "Corriger les dates", count: visitsToDate(db).length }]} active={tab} onChange={setTab} />
      {tab === "dates" ? <VisitDatesPanel /> : <ImportForm />}
    </div>
  );
}

function ImportForm() {
  const { db, run, today } = useDemo();
  const opts = useOptions();
  const router = useRouter();
  const preset = useQueryParam("client") ?? "";
  const [clientId, setClientId] = useState(preset);
  const [client, setClient] = useState({ name: "", phone: "", address: "", city: "" });
  const [archiveUrl, setArchiveUrl] = useState("");
  const [archiveNote, setArchiveNote] = useState("");
  const [animals, setAnimals] = useState<LegacyAnimal[]>([blankAnimal()]);
  const [visits, setVisits] = useState<LegacyVisit[]>([]);
  useEffect(() => {
    setClientId(preset);
  }, [preset]);
  useEffect(() => {
    // Client existant : ses animaux sont proposés pour y rattacher des visites.
    if (!clientId) return;
    const own = db.patients.filter((p) => p.ownerId === clientId).map((p) => ({ id: p.id, ref: p.id, name: p.name, species: p.species }));
    setAnimals(own.length ? own : [blankAnimal()]);
    setArchiveUrl(db.clients.find((c) => c.id === clientId)?.archive?.url ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seulement au changement de client
  }, [clientId]);
  const setA = (i: number, patch: Partial<LegacyAnimal>) => setAnimals(animals.map((a, j) => (j === i ? { ...a, ...patch } : a)));
  const setV = (i: number, patch: Partial<LegacyVisit>) => setVisits(visits.map((v, j) => (j === i ? { ...v, ...patch } : v)));
  const named = animals.filter((a) => a.id || a.name.trim());
  const save = (again: boolean) => {
    const r = run(importLegacyRecord, { clientId: clientId || undefined, client: clientId ? undefined : client, archiveUrl, archiveNote, before: today, animals: named, visits });
    if (!r.ok) return;
    if (again) {
      setClientId("");
      setClient({ name: "", phone: "", address: "", city: "" });
      setArchiveUrl("");
      setArchiveNote("");
      setAnimals([blankAnimal()]);
      setVisits([]);
      window.scrollTo({ top: 0 });
    } else router.push(`/clients/${r.data}`);
  };
  return (
    <div className="space-y-4 md:space-y-6">
      <p className="rounded-2xl border border-blue-light-200 bg-blue-light-50 px-4 py-3 text-theme-sm text-blue-light-800 dark:border-blue-light-500/30 dark:bg-blue-light-500/10 dark:text-blue-light-300">
        Les visites reprises sont <strong>hors comptabilité</strong> : ni facture, ni encaissement, ni stock. Le montant, facultatif, n&apos;est qu&apos;une estimation de ce que le client a dépensé. Conseil : un dossier Drive par client, nommé avec son code Cliva et son nom, partagé seulement avec le compte de la clinique.
      </p>
      <ComponentCard title="1. Client">
        <SelectField label="Client déjà enregistré" value={clientId} onChange={setClientId} options={opts.clients} allowEmpty placeholder="Nouveau client" />
        {!clientId && (
          <FormGrid cols={2}>
            <TextField label="Nom" required value={client.name} onChange={(x) => setClient({ ...client, name: x })} />
            <TextField label="Téléphone" type="tel" required value={client.phone} onChange={(x) => setClient({ ...client, phone: x })} />
            <TextField label="Adresse ou quartier" value={client.address} onChange={(x) => setClient({ ...client, address: x })} />
            <TextField label="Commune" value={client.city} onChange={(x) => setClient({ ...client, city: x })} />
          </FormGrid>
        )}
        <FormGrid cols={2}>
          <TextField label="Lien du dossier scanné (Drive)" value={archiveUrl} onChange={setArchiveUrl} placeholder="https://drive.google.com/…" />
          <TextField label="Note sur le dossier" value={archiveNote} onChange={setArchiveNote} placeholder="Ex. fiches de 2019 à 2026, 12 pages" />
        </FormGrid>
      </ComponentCard>
      <ComponentCard title="2. Animaux">
        {animals.map((a, i) => (
          <div key={a.ref} className="rounded-xl border border-gray-100 p-3 dark:border-gray-800">
            {a.id ? (
              <p className="text-sm text-gray-700 dark:text-gray-300">{a.name} · {a.species} (déjà enregistré)</p>
            ) : (
              <FormGrid cols={3}>
                <TextField label="Nom" value={a.name} onChange={(x) => setA(i, { name: x })} />
                <SelectField label="Espèce" value={a.species} onChange={(x) => setA(i, { species: x })} options={SPECIES.map((x) => ({ value: x, label: x }))} />
                <SelectField label="Sexe" value={a.sex ?? "inconnu"} onChange={(x) => setA(i, { sex: x as LegacyAnimal["sex"] })} options={optionsOf("sex")} />
                <BreedField species={a.species} value={a.breed ?? ""} onChange={(x) => setA(i, { breed: x })} />
                <TextField label="Date de naissance" type="date" value={a.birthDate ?? ""} onChange={(x) => setA(i, { birthDate: x })} />
              </FormGrid>
            )}
          </div>
        ))}
        <Button size="xs" variant="outline" onClick={() => setAnimals([...animals, blankAnimal()])}>+ Animal</Button>
      </ComponentCard>
      <ComponentCard title="3. Visites passées (dossier papier)" desc="Une ligne par visite : date, animal, motif, diagnostic, traitement en résumé">
        {visits.map((v, i) => (
          <div key={i} className="grid grid-cols-1 items-end gap-2 rounded-xl border border-gray-100 p-3 sm:grid-cols-[9rem_10rem_1fr_1fr] dark:border-gray-800">
            <TextField label="Date" type="date" value={v.date} onChange={(x) => setV(i, { date: x })} />
            <SelectField label="Animal" value={v.animalRef} onChange={(x) => setV(i, { animalRef: x })} options={named.map((a) => ({ value: a.ref, label: a.name || "—" }))} />
            <TextField label="Motif" value={v.reason} onChange={(x) => setV(i, { reason: x })} />
            <TextField label="Diagnostic" value={v.diagnosis ?? ""} onChange={(x) => setV(i, { diagnosis: x })} />
            <div className="sm:col-span-3"><TextField label="Traitement et soins (résumé)" value={v.treatment ?? ""} onChange={(x) => setV(i, { treatment: x })} /></div>
            <div className="flex items-end gap-2">
              <NumberField label="Montant estimé" suffix="F" value={v.amount ?? 0} onChange={(x) => setV(i, { amount: x || undefined })} min={0} />
              <Button size="xs" variant="ghost" onClick={() => setVisits(visits.filter((_, j) => j !== i))}>×</Button>
            </div>
          </div>
        ))}
        <Button size="xs" variant="outline" disabled={!named.length} onClick={() => setVisits([...visits, { animalRef: named[0]!.ref, date: "", reason: "", diagnosis: "", treatment: "" }])}>+ Visite</Button>
      </ComponentCard>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={() => save(true)}>Enregistrer et reprendre un autre dossier</Button>
        <Button onClick={() => save(false)}>Enregistrer et ouvrir la fiche</Button>
      </div>
      <LegacySummary />
    </div>
  );
}

/** Ce qui a été facturé avant Cliva, par année : factures, total, panier moyen, actes et produits les plus facturés. */
function LegacySummary() {
  const { db } = useDemo();
  const years = legacyByYear(db);
  if (!years.length) return null;
  const f = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} F`;
  return (
    <ComponentCard title="Facturé avant Cliva, par année" desc="Factures classées dans l'ancien dossier, visites reprises et consultations « déjà facturées avant Cliva ». Hors comptabilité : rien de cela n'est dans le chiffre d'affaires.">
      <div className="grid gap-3 md:grid-cols-2" data-testid="legacy-by-year">
        {years.map((y) => (
          <div key={y.year} className="rounded-xl border border-gray-200 p-3 dark:border-gray-800">
            <p className="flex items-baseline justify-between"><span className="text-lg font-semibold text-gray-800 dark:text-white/90">{y.year}</span><span className="text-theme-xs text-gray-500">{y.count} facture(s) ou visite(s)</span></p>
            <p className="mt-1 text-sm">Total <strong>{f(y.total)}</strong> · panier moyen <strong>{f(y.average)}</strong></p>
            {y.top.length > 0 && (
              <ul className="mt-2 space-y-0.5 text-theme-xs text-gray-600 dark:text-gray-400">
                {y.top.map((a) => <li key={a.label} className="flex justify-between gap-2"><span>{a.label} × {a.qty}</span><span className="tabular-nums">{f(a.amount)}</span></li>)}
              </ul>
            )}
          </div>
        ))}
      </div>
    </ComponentCard>
  );
}
