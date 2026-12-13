"use client";

import { waText } from "@/lib/humanText";
import ComponentCard from "@/components/common/ComponentCard";
import { TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { formatDate } from "@/lib/format";
import { importParticipants, setSessionLinks } from "@/lib/services/trainingsService";
import { ROSTER_FIELDS, guessField, parseTable, rosterRows, type RosterField } from "@/lib/trainings";
import type { TrainingSession } from "@/lib/types";
import { useState } from "react";

const linkBtn = "inline-flex h-9 items-center rounded-lg border border-gray-300 px-3 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5";

/**
 * Inscriptions en ligne : le formulaire (Google Forms ou autre) recueille les inscriptions ;
 * ses réponses sont importées ici en copiant le tableau ou en déposant le fichier CSV. Rien n'est envoyé à Google.
 */
export default function TrainingRegistration({ s }: { s: TrainingSession }) {
  const { db, run, can } = useDemo();
  const editable = can("formations", "update") || can("formations", "create");
  const [form, setForm] = useState(s.formUrl ?? "");
  const [sheet, setSheet] = useState(s.sheetUrl ?? "");
  const [text, setText] = useState("");
  const [mapping, setMapping] = useState<RosterField[]>([]);
  const [status, setStatus] = useState<"preinscrit" | "confirme">("preinscrit");
  const [report, setReport] = useState<{ added: number; duplicates: number; invalid: string[]; overCapacity: number } | null>(null);
  const table = parseTable(text);
  const header = table[0] ?? [];
  const map = header.map((h, i) => mapping[i] ?? guessField(h));
  const rows = table.length > 1 ? rosterRows(table, map) : [];
  const usable = rows.filter((r) => r.name || r.phone || r.email);
  const invite = `Inscription à « ${s.title} » (${formatDate(s.startDate)}, ${s.location}) : ${s.formUrl ?? "[lien du formulaire]"}\n${db.settings.clinicName || ""}`.trim();

  const load = (t: string) => {
    setText(t);
    setMapping([]);
    setReport(null);
  };
  const doImport = () => {
    const r = run(importParticipants, { sessionId: s.id, rows: usable, status });
    if (r.ok && r.data) {
      setReport(r.data);
      setText("");
    }
  };

  return (
    <div className="space-y-4">
      <ComponentCard title="Formulaire d'inscription" desc="Collez ici le lien de votre Google Forms (ou autre formulaire) et celui de sa feuille de réponses, pour les ouvrir et les partager en un clic.">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <TextField label="Lien du formulaire (à diffuser)" value={form} onChange={setForm} placeholder="https://forms.gle/…" disabled={!editable} />
          <TextField label="Lien de la feuille de réponses (Google Sheets)" value={sheet} onChange={setSheet} placeholder="https://docs.google.com/spreadsheets/…" disabled={!editable} />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {editable && (form !== (s.formUrl ?? "") || sheet !== (s.sheetUrl ?? "")) && <Button size="sm" onClick={() => run(setSessionLinks, { sessionId: s.id, formUrl: form, sheetUrl: sheet })}>Enregistrer les liens</Button>}
          {s.formUrl && <a className={linkBtn} href={s.formUrl} target="_blank" rel="noreferrer">Ouvrir le formulaire</a>}
          {s.sheetUrl && <a className={linkBtn} href={s.sheetUrl} target="_blank" rel="noreferrer">Ouvrir les réponses</a>}
          {s.formUrl && <a className={linkBtn} href={`https://wa.me/?text=${waText(invite)}`} target="_blank" rel="noreferrer">Partager le lien par WhatsApp</a>}
          {s.formUrl && <Button size="sm" variant="ghost" onClick={() => void navigator.clipboard?.writeText(invite)}>Copier l&apos;invitation</Button>}
        </div>
        <p className="mt-3 text-theme-xs text-gray-500">
          Questions conseillées dans le formulaire : nom, prénoms, numéro WhatsApp, e-mail, structure, profession, ville, et « J&apos;accepte de recevoir les messages de la clinique (oui/non) ». Cliva ne se connecte pas à votre compte Google : vous gardez la main sur le formulaire et ses réponses.
        </p>
      </ComponentCard>

      {editable && (
        <ComponentCard title="Importer les réponses" desc="Dans la feuille de réponses : tout sélectionner (Ctrl+A), copier (Ctrl+C), puis coller ci-dessous. Ou bien Fichier › Télécharger › CSV, et déposez le fichier. Vous pouvez réimporter à chaque nouvelle vague : les personnes déjà inscrites sont ignorées.">
          <div className="flex flex-wrap items-center gap-2">
            <label className={linkBtn + " cursor-pointer"}>
              Choisir un fichier CSV
              <input type="file" accept=".csv,.tsv,.txt,text/csv" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) load(await f.text()); e.target.value = ""; }} />
            </label>
            <span className="text-theme-xs text-gray-500">ou collez le tableau :</span>
          </div>
          <textarea aria-label="Tableau des réponses" className="mt-2 h-32 w-full rounded-lg border border-gray-300 bg-transparent p-2 font-mono text-xs dark:border-gray-700" placeholder={"Horodateur\tNom\tPrénoms\tNuméro WhatsApp\tE-mail\t…"} value={text} onChange={(e) => load(e.target.value)} />
          {header.length > 0 && (
            <>
              <p className="mt-3 mb-1 text-theme-sm font-medium">Vérifiez à quoi correspond chaque colonne</p>
              <div className="custom-scrollbar overflow-x-auto">
                <table className="min-w-full text-theme-xs">
                  <thead>
                    <tr>
                      {header.map((h, i) => (
                        <th key={i} className="min-w-36 p-1 text-start align-top font-medium">
                          <span className="mb-1 block truncate text-gray-500" title={h}>{h || `Colonne ${i + 1}`}</span>
                          <select aria-label={`Colonne ${h}`} className="h-8 w-full rounded-md border border-gray-300 bg-transparent px-1 text-xs dark:border-gray-700" value={map[i]} onChange={(e) => { const m = [...map]; m[i] = e.target.value as RosterField; setMapping(m); }}>
                            {ROSTER_FIELDS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
                          </select>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {table.slice(1, 6).map((r, k) => (
                      <tr key={k} className="border-t border-gray-100 dark:border-gray-800">
                        {header.map((_, i) => <td key={i} className={"max-w-48 truncate p-1 " + (map[i] === "ignore" ? "text-gray-400" : "")}>{r[i]}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-theme-sm text-gray-600 dark:text-gray-400">
                {usable.length} ligne(s) à importer{table.length > 6 ? ` (aperçu des 5 premières)` : ""}. Exemple : <strong>{usable[0]?.name || "—"}</strong> · {usable[0]?.phone || "—"} {usable[0]?.email ? `· ${usable[0].email}` : ""}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <select aria-label="Statut des personnes importées" className="h-10 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" value={status} onChange={(e) => setStatus(e.target.value as "preinscrit" | "confirme")}>
                  <option value="preinscrit">Importer comme pré-inscrits (confirmés au paiement)</option>
                  <option value="confirme">Importer comme confirmés</option>
                </select>
                <Button size="sm" disabled={!usable.length || !map.some((m) => m === "name" || m === "lastName" || m === "firstName")} onClick={doImport}>Importer {usable.length} ligne(s)</Button>
              </div>
            </>
          )}
          {report && (
            <div className="mt-3 rounded-xl bg-gray-50 p-3 text-theme-sm dark:bg-white/3">
              <p><strong>{report.added}</strong> ajouté(s) · {report.duplicates} déjà inscrit(s) · {report.overCapacity ? <span className="text-error-600">{report.overCapacity} refusé(s) : capacité atteinte (augmentez la capacité puis réimportez)</span> : "capacité respectée"}</p>
              {report.invalid.length > 0 && (
                <details className="mt-1">
                  <summary className="cursor-pointer text-warning-700 dark:text-warning-300">{report.invalid.length} ligne(s) à compléter</summary>
                  <ul className="mt-1 list-disc ps-5">{report.invalid.slice(0, 20).map((x, i) => <li key={i}>{x}</li>)}</ul>
                </details>
              )}
            </div>
          )}
        </ComponentCard>
      )}
    </div>
  );
}
