"use client";

import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Panel from "@/components/common/Panel";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { DownloadIcon } from "@/icons";
import { formatDate, formatXOF, normalize } from "@/lib/format";
import { directoryCsv, trainingDirectory } from "@/lib/trainings";
import { downloadText } from "@/utils/export";
import { useMemo, useState } from "react";

/** Annuaire des participants, toutes formations confondues : une fiche par personne (même numéro ou même e-mail). */
export default function TrainingContactsPage() {
  const { db } = useDemo();
  const all = useMemo(() => trainingDirectory(db), [db]);
  const [q, setQ] = useState("");
  const [sid, setSid] = useState("");
  const [filter, setFilter] = useState("");
  const rows = useMemo(() => {
    const t = normalize(q);
    return all.filter(
      (e) =>
        (!t || normalize(`${e.name} ${e.phone} ${e.email} ${e.organization} ${e.profession} ${e.city}`).includes(t)) &&
        (!sid || e.sessions.some((x) => x.sessionId === sid)) &&
        (!filter || (filter === "consent" ? e.consent : filter === "rest" ? e.rest > 0 : filter === "multi" ? e.sessions.length > 1 : true)),
    );
  }, [all, q, sid, filter]);
  return (
    <div className="space-y-4">
      <PageBreadcrumb
        pageTitle="Annuaire des participants"
        subtitle={`${all.length} personne(s) ayant suivi ou demandé une formation`}
        trail={[{ label: "Formations", href: "/formations" }]}
        actions={<Button size="sm" variant="outline" startIcon={<DownloadIcon />} disabled={!rows.length} onClick={() => downloadText("cliva-participants-formations.csv", "﻿" + directoryCsv(rows), "text/csv")}>Exporter pour Google Contacts</Button>}
      />
      <Panel>
        <div className="mb-3 flex flex-wrap gap-2 px-4">
          <input aria-label="Rechercher" className="h-10 w-64 rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700" placeholder="Nom, numéro, structure, ville…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select aria-label="Formation" className="h-10 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" value={sid} onChange={(e) => setSid(e.target.value)}>
            <option value="">Toutes les formations</option>
            {[...db.sessions].sort((a, b) => b.startDate.localeCompare(a.startDate)).map((s) => <option key={s.id} value={s.id}>{s.title} · {formatDate(s.startDate)}</option>)}
          </select>
          <select aria-label="Filtre" className="h-10 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">Tout le monde</option>
            <option value="consent">Acceptent les messages</option>
            <option value="rest">Ont un reste à payer</option>
            <option value="multi">Fidèles (plusieurs formations)</option>
          </select>
          <span className="ms-auto self-center text-theme-xs text-gray-500">{rows.length} contact(s)</span>
        </div>
        <div className="custom-scrollbar overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-y border-gray-100 text-theme-xs text-gray-500 dark:border-gray-800">
                <th className="px-4 py-2 text-start font-medium">Personne</th>
                <th className="px-2 py-2 text-start font-medium">Contact</th>
                <th className="px-2 py-2 text-start font-medium">Formations</th>
                <th className="px-2 py-2 text-end font-medium">Payé</th>
                <th className="px-2 py-2 text-end font-medium">Reste</th>
                <th className="px-4 py-2 text-start font-medium">Dernier échange</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {rows.map((e) => (
                <tr key={e.key}>
                  <td className="px-4 py-2.5">
                    <span className="block font-medium text-gray-900 dark:text-white">{e.name}</span>
                    <span className="block text-theme-xs text-gray-500">{[e.profession, e.organization, e.city].filter(Boolean).join(" · ") || "—"}</span>
                  </td>
                  <td className="px-2 py-2.5 text-theme-sm">
                    <span className="block">{e.phone || "—"}</span>
                    {e.email && <span className="block text-theme-xs text-gray-500">{e.email}</span>}
                    {e.consent && <span className="text-[11px] text-success-700 dark:text-success-300">accepte les messages</span>}
                  </td>
                  <td className="px-2 py-2.5 text-theme-xs">
                    {e.sessions.map((x) => (
                      <Link key={x.participantId} href={`/formations/${x.sessionId}`} className="block text-brand-600 hover:underline dark:text-brand-400">
                        {x.title} · {formatDate(x.date)}{x.status === "desiste" ? " (désisté)" : ""}
                      </Link>
                    ))}
                  </td>
                  <td className="px-2 py-2.5 text-end tabular-nums">{formatXOF(e.paid)}</td>
                  <td className="px-2 py-2.5 text-end tabular-nums">{e.rest ? <strong className="text-warning-700 dark:text-warning-300">{formatXOF(e.rest)}</strong> : "—"}</td>
                  <td className="px-4 py-2.5 text-theme-xs text-gray-500">{e.lastContact ? formatDate(e.lastContact.slice(0, 10)) : "—"}</td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={6} className="px-4 py-6 text-sm text-gray-500">Aucun contact.</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="px-4 pt-3 text-theme-xs text-gray-500">L&apos;export CSV s&apos;importe dans Google Contacts (Importer › fichier CSV) avec le libellé « Formations Cliva » : pratique pour une liste de diffusion WhatsApp. N&apos;écrivez qu&apos;aux personnes qui ont accepté de recevoir vos messages.</p>
      </Panel>
    </div>
  );
}
