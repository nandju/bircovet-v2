"use client";

import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { userName } from "@/lib/calc";
import { formatDate } from "@/lib/format";
import { fmtLab, interpretLab, labSpecies, paramOf, readLab, refText } from "@/lib/labRefs";
import { baseRole } from "@/lib/permissions";
import { deleteLabResult } from "@/lib/services/labResultService";
import type { LabResult, Patient } from "@/lib/types";
import { cn } from "@/utils";
import { useState } from "react";
import LabResultModal from "./LabResultModal";

/** Onglet « Analyses » du dossier : résultats d'hématologie et de biochimie, comparés aux normes de l'espèce. */
export default function PatientLabResults({ patient }: { patient: Patient }) {
  const { db, run, can, user } = useDemo();
  const [edit, setEdit] = useState<{ result?: LabResult } | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const species = labSpecies(patient.species);
  const list = (db.labResults ?? []).filter((r) => r.patientId === patient.id).sort((a, b) => b.date.localeCompare(a.date));
  const mayWrite = can("consultations", "create") && !!user && ["dg", "vet", "assistant", "associe", "gerant"].includes(baseRole(user.roleId));
  const mayDelete = !!user && ["dg", "vet"].includes(baseRole(user.roleId));
  return (
    <ComponentCard title="Analyses de sang" desc="Hématologie et biochimie : valeurs du bulletin comparées aux normes de l'espèce, pistes d'interprétation, photo du bulletin papier"
      actions={<div className="flex flex-wrap gap-2">{mayWrite && <Button size="xs" variant="accent" onClick={() => setEdit({})}>Saisir des analyses</Button>}<Link href="/normes-biologiques" className="inline-flex h-8 items-center rounded-lg border border-gray-300 px-3 text-theme-xs font-medium dark:border-gray-700">Normes par espèce</Link></div>}>
      <div data-testid="patient-labs">
        {list.length ? (
          <ul className="divide-y divide-gray-100 rounded-2xl border border-gray-200 dark:divide-gray-800 dark:border-gray-800">
            {list.map((r) => {
              const readings = readLab(species, r.values, r.labRefs);
              const out = readings.filter((x) => x.flag === "haut" || x.flag === "bas");
              const notes = interpretLab(species, readings);
              const open = openId === r.id;
              return (
                <li key={r.id} className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    {r.photos[0] && (
                      // eslint-disable-next-line @next/next/no-img-element -- vignette locale
                      <img src={r.photos[0].dataUrl} alt="" className="size-12 rounded-lg object-cover" />
                    )}
                    <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setOpenId(open ? null : r.id)} aria-expanded={open}>
                      <span className="block font-medium text-gray-900 dark:text-white">{r.code} · {formatDate(r.date.slice(0, 10))}{r.lab ? ` · ${r.lab}` : ""}</span>
                      <span className="block text-theme-xs text-gray-500">
                        {readings.length} valeur(s){r.photos.length ? ` · ${r.photos.length} photo(s)` : ""} · {userName(db, r.authorId)}
                        {r.consultationId ? <> · <Link href={`/consultations/${r.consultationId}`} className="text-brand-600 hover:underline">consultation</Link></> : null}
                      </span>
                      {!!out.length && <span className="mt-1 flex flex-wrap gap-1">{out.map((x) => <span key={x.key} className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", x.flag === "haut" ? "bg-error-50 text-error-700" : "bg-blue-light-50 text-blue-light-700")}>{paramOf(x.key)?.short} {x.flag === "haut" ? "↑" : "↓"}</span>)}</span>}
                    </button>
                    <span className="flex flex-wrap gap-1.5">
                      <Button size="xs" variant="outline" onClick={() => setOpenId(open ? null : r.id)}>{open ? "Replier" : "Voir"}</Button>
                      {mayWrite && <Button size="xs" variant="ghost" onClick={() => setEdit({ result: r })}>Modifier</Button>}
                      {mayDelete && <Button size="xs" variant="ghost" className="text-error-600" onClick={() => run(deleteLabResult, { id: r.id })}>Supprimer</Button>}
                    </span>
                  </div>
                  {open && (
                    <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
                      <table className="w-full text-theme-sm">
                        <thead><tr className="text-left text-theme-xs text-gray-500"><th className="py-1 pe-2">Paramètre</th><th className="pe-2">Valeur</th><th className="pe-2">Norme</th><th /></tr></thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                          {readings.map((x) => {
                            const p = paramOf(x.key)!;
                            const e = r.values[x.key];
                            return (
                              <tr key={x.key}>
                                <td className="py-1.5 pe-2">{p.label}</td>
                                <td className="pe-2 tabular-nums">{fmtLab(e.value, 3)} {e.unit ?? p.unit}{e.unit && e.unit !== p.unit ? <span className="block text-theme-xs text-gray-500">= {fmtLab(x.value, (p.decimals ?? 0) + 1)} {p.unit}</span> : null}</td>
                                <td className="pe-2 text-theme-xs text-gray-500 tabular-nums">{x.ref ? `${refText(x.key, x.ref)} ${p.unit}` : "—"}{r.labRefs?.[x.key] ? " (labo)" : ""}</td>
                                <td className="text-end"><span className={cn("rounded-full px-2 py-0.5 text-theme-xs", x.flag === "haut" ? "bg-error-50 text-error-700" : x.flag === "bas" ? "bg-blue-light-50 text-blue-light-700" : x.flag === "normal" ? "bg-success-50 text-success-700" : "bg-gray-100 text-gray-500")}>{x.flag === "haut" ? "Haut" : x.flag === "bas" ? "Bas" : x.flag === "normal" ? "Normal" : "—"}</span></td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      <div className="space-y-3">
                        {!!notes.length && <div className="rounded-xl bg-warning-50/70 p-3 text-theme-sm dark:bg-warning-500/10"><p className="font-semibold">Pistes d&apos;interprétation (à valider)</p><ul className="mt-1 list-disc space-y-1 ps-5">{notes.map((n) => <li key={n}>{n}</li>)}</ul></div>}
                        {r.comment && <p className="rounded-xl border border-gray-200 p-3 text-theme-sm dark:border-gray-800"><strong>Commentaire :</strong> {r.comment}</p>}
                        {!!r.photos.length && (
                          <div className="grid grid-cols-3 gap-2">
                            {r.photos.map((ph, i) => (
                              <a key={ph.id} href={ph.dataUrl} target="_blank" rel="noreferrer">
                                {/* eslint-disable-next-line @next/next/no-img-element -- image locale */}
                                <img src={ph.dataUrl} alt={`Bulletin ${i + 1}`} className="aspect-[3/4] w-full rounded-lg border border-gray-200 object-cover dark:border-gray-800" />
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : <p className="text-theme-sm text-gray-500">Aucune analyse. Saisissez les valeurs d&apos;un bulletin (ou prenez-le simplement en photo) : Cliva les compare aux normes de {species ? "l'espèce" : "votre laboratoire"} et propose des pistes d&apos;interprétation.</p>}
      </div>
      <LabResultModal patient={patient} open={!!edit} result={edit?.result} onClose={() => setEdit(null)} />
    </ComponentCard>
  );
}
