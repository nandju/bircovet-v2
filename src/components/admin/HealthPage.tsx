"use client";

import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Panel from "@/components/common/Panel";
import { TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { apiGetSystemHealth, type SystemHealth } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { idbGet, idbKeys } from "@/lib/idb";
import { APP_VERSION, clearIncidents, subscribeIncidents, type Incident } from "@/lib/incidents";
import { checkIntegrity } from "@/lib/integrity";
import { MODULE_LABELS, type ModuleId } from "@/lib/permissions";
import { ALWAYS_ON, disabledModule, setMaintenance, setModuleDisabled } from "@/lib/services/healthService";
import type { Service } from "@/lib/services/core";
import { downloadText } from "@/utils/export";
import { cn } from "@/utils";
import { useEffect, useMemo, useState } from "react";

const KIND: Record<Incident["kind"], string> = { ecran: "Écran", action: "Action", demarrage: "Démarrage", global: "Global", calcul: "Recalcul" };
const card = "rounded-3xl border border-gray-200/70 bg-white p-4 shadow-cliva sm:p-5 dark:border-gray-800 dark:bg-white/3";

/** Action de test qui plante (bug simulé) : prouve que les données ne sont pas modifiées. */
const crashingAction: Service<Record<string, never>> = function actionDeTest() {
  throw new TypeError("Bug simulé dans une action (test)");
};

/** Durée lisible : « 2 j 5 h », « 4 h 12 min », « 8 min ». */
function fmtUptime(sec: number): string {
  const j = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (j) return `${j} j ${h} h`;
  if (h) return `${h} h ${m} min`;
  return `${m} min`;
}

/** Santé de l'application : incidents, modules coupés, contrôle des données, copies de secours. */
export default function HealthPage() {
  const { db, run, user, apiMode } = useDemo();
  const isDg = user?.roleId === "dg";
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [rescues, setRescues] = useState<string[]>([]);
  const [reason, setReason] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState<ReturnType<typeof checkIntegrity> | null>(null);
  useEffect(() => subscribeIncidents(setIncidents), []);
  useEffect(() => {
    void idbKeys("cliva.rescue.").then(setRescues);
  }, []);
  const [since] = useState(() => new Date(Date.now() - 24 * 3600 * 1000).toISOString());
  const last24 = useMemo(() => incidents.filter((i) => i.at > since), [incidents, since]);
  const byScope = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of last24) m.set(i.scope, (m.get(i.scope) ?? 0) + 1);
    return m;
  }, [last24]);
  const modules = (Object.keys(MODULE_LABELS) as ModuleId[]).filter((m) => !ALWAYS_ON.includes(m));
  const [sys, setSys] = useState<SystemHealth | null>(null);
  const [sysError, setSysError] = useState<string | null>(null);
  useEffect(() => {
    if (!apiMode || !isDg) return;
    apiGetSystemHealth().then(setSys).catch((e) => setSysError(e instanceof Error ? e.message : "Relevé indisponible"));
  }, [apiMode, isDg]);
  const exportAll = () =>
    downloadText(
      `cliva-incidents-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify({ version: APP_VERSION, exportedAt: new Date().toISOString(), userAgent: navigator.userAgent, schemaVersion: db.schemaVersion, disabledModules: db.settings.disabledModules ?? [], integrity: checkIntegrity(db), incidents }, null, 2),
      "application/json",
    );

  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb pageTitle="Santé de l'application" subtitle="Incidents, modules coupés et contrôle des données : un problème dans un module n'arrête pas les autres" trail={[{ label: "Administration", href: "/administration/parametres" }]} actions={<Button size="sm" variant="outline" onClick={exportAll}>Exporter pour le développeur</Button>} />
      {isDg && <MaintenanceCard />}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Incidents sur 24 h", String(last24.length), last24.length ? "text-warning-700 dark:text-warning-400" : "text-success-700 dark:text-success-400"],
          ["Incidents notés", String(incidents.length), ""],
          ["Modules coupés", String(db.settings.disabledModules?.length ?? 0), db.settings.disabledModules?.length ? "text-error-600" : ""],
          ["Version", `${APP_VERSION} · données v${db.schemaVersion}`, ""],
        ].map(([l, v, c]) => (
          <div key={l} className={card}>
            <p className="text-theme-xs text-gray-500">{l}</p>
            <p className={cn("mt-1 text-xl font-semibold tabular-nums text-gray-900 dark:text-white", c)}>{v}</p>
          </div>
        ))}
      </div>

      {apiMode && isDg && (
        <Panel title="Système">
          <div className="px-4">
            {sysError && <p className="text-theme-sm text-error-600 dark:text-error-400">{sysError}</p>}
            {!sys && !sysError && <p className="py-2 text-theme-sm text-gray-500">Relevé en cours…</p>}
            {sys && (
              <ul className="divide-y divide-gray-100 dark:divide-gray-800">
                {[
                  { ok: true as const, label: "API", detail: `En ligne — v${sys.api.version} · schéma v${sys.api.schemaVersion} · en marche depuis ${fmtUptime(sys.api.uptimeSec)}` },
                  { ok: sys.database.status === "ok", label: "Base de données", detail: sys.database.status === "ok" ? `Répond en ${sys.database.latencyMs} ms` : "Injoignable — vérifiez Neon" },
                  ...(sys.operationsToday !== null ? [{ ok: true as const, label: "Opérations du jour", detail: String(sys.operationsToday) }] : []),
                  { ok: !!sys.backups.lastAutomatic, label: "Dernière sauvegarde automatique", detail: sys.backups.lastAutomatic ? `${formatDateTime(sys.backups.lastAutomatic.createdAt)} · ${sys.backups.lastAutomatic.device ?? sys.backups.lastAutomatic.userName}` : "Jamais — choisissez un dossier dans Sauvegardes" },
                  { ok: !!sys.backups.lastServerCopy, label: "Dernière copie serveur", detail: sys.backups.lastServerCopy ? `${formatDateTime(sys.backups.lastServerCopy.createdAt)} · version ${sys.backups.lastServerCopy.version}${sys.backups.lastServerCopy.reason ? ` (${sys.backups.lastServerCopy.reason})` : ""}` : "Aucune" },
                ].map((r) => (
                  <li key={r.label} className="flex items-center gap-x-3 py-2">
                    <span className={cn("size-2.5 shrink-0 rounded-full", r.ok ? "bg-success-500" : "bg-error-500")} aria-hidden />
                    <span className="min-w-40 text-sm text-gray-800 dark:text-white/90">{r.label}</span>
                    <span className="min-w-0 flex-1 truncate text-theme-xs text-gray-500">{r.detail}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Panel>
      )}

      <Panel title="Modules">
        <div className="px-4">
          <p className="mb-3 text-theme-sm text-gray-600 dark:text-gray-400">Si un module plante en boucle, coupez-le : il disparaît du menu de l&apos;équipe le temps de la correction, les autres continuent. Vous gardez l&apos;accès pour vérifier.</p>
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {modules.map((m) => {
              const off = disabledModule(db, m);
              const n = byScope.get(MODULE_LABELS[m]) ?? 0;
              return (
                <li key={m} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2">
                  <span className={cn("size-2.5 shrink-0 rounded-full", off ? "bg-error-500" : n ? "bg-warning-500" : "bg-success-500")} aria-hidden />
                  <span className="min-w-40 flex-1 text-sm text-gray-800 dark:text-white/90">
                    {MODULE_LABELS[m]}
                    <span className="block text-theme-xs text-gray-500">{off ? `Coupé le ${formatDateTime(off.at)} : ${off.reason}` : n ? `${n} incident(s) sur 24 h` : "Fonctionne"}</span>
                  </span>
                  {isDg && !off && <TextField label="" value={reason[m] ?? ""} onChange={(x) => setReason({ ...reason, [m]: x })} placeholder="Motif (facultatif)" className="w-48" />}
                  {isDg && (off ? <Button size="xs" onClick={() => run(setModuleDisabled, { module: m, disabled: false })}>Rétablir</Button> : <Button size="xs" variant="outline" onClick={() => run(setModuleDisabled, { module: m, disabled: true, reason: reason[m] })}>Couper</Button>)}
                </li>
              );
            })}
          </ul>
        </div>
      </Panel>

      {isDg && (
        <Panel title="Tester la cloison">
          <div className="space-y-2 px-4">
            <p className="text-theme-sm text-gray-600 dark:text-gray-400">Pour voir comment Cliva réagit à un bug, sans risque pour vos données.</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => { sessionStorage.setItem("cliva.crashtest", "stock"); sessionStorage.setItem("cliva.spa.path", "/stock"); location.reload(); }}>Simuler une panne de la pharmacie</Button>
              <Button size="sm" variant="outline" onClick={() => run(crashingAction, {})}>Simuler une action qui échoue</Button>
            </div>
            <p className="text-[11px] text-gray-500">La pharmacie affichera un message à la place de son écran ; le menu et les autres modules restent utilisables. « Réessayer » la rouvre normalement.</p>
          </div>
        </Panel>
      )}

      <Panel title="Contrôle des données">
        <div className="space-y-3 px-4">
          <p className="text-theme-sm text-gray-600 dark:text-gray-400">Recherche les incohérences qu&apos;un bug aurait pu laisser (stock négatif, élément disparu…). Ne modifie rien.</p>
          <Button size="sm" variant="outline" onClick={() => setChecked(checkIntegrity(db))}>Lancer le contrôle</Button>
          {checked && (checked.length === 0 ? (
            <p className="text-theme-sm font-medium text-success-700 dark:text-success-400">Aucune incohérence trouvée.</p>
          ) : (
            <ul className="space-y-1.5">
              {checked.map((c) => (
                <li key={c.label} className={cn("rounded-xl px-3 py-2 text-theme-sm", c.level === "erreur" ? "bg-error-50 text-error-800 dark:bg-error-500/10 dark:text-error-300" : "bg-warning-50 text-warning-800 dark:bg-warning-500/10 dark:text-warning-300")}>
                  <strong>{c.label}</strong> : {c.count}
                  <span className="block text-theme-xs opacity-80">{c.examples.join(" · ")}</span>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </Panel>

      <Panel title={`Journal des incidents (${incidents.length})`}>
        <div className="px-4">
          {incidents.length === 0 ? (
            <p className="py-4 text-center text-sm text-gray-500">Aucun incident noté.</p>
          ) : (
            <>
              <ul className="divide-y divide-gray-100 dark:divide-gray-800">
                {incidents.slice(0, 60).map((i) => (
                  <li key={i.id} className="py-2">
                    <details>
                      <summary className="flex cursor-pointer flex-wrap items-baseline gap-x-3 text-sm">
                        <span className="w-36 shrink-0 text-theme-xs tabular-nums text-gray-500">{formatDateTime(i.at)}</span>
                        <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] text-gray-600 dark:bg-white/10 dark:text-gray-300">{KIND[i.kind]}</span>
                        <span className="font-medium text-gray-800 dark:text-white/90">{i.scope}</span>
                        <span className="min-w-0 flex-1 truncate text-gray-600 dark:text-gray-400">{i.message}</span>
                        <span className="text-[11px] text-gray-400">réf. {i.id.slice(-6)}</span>
                      </summary>
                      <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap rounded-lg bg-gray-50 p-2 text-[11px] text-gray-600 dark:bg-white/5 dark:text-gray-400">{[`Page : ${i.route ?? "?"}`, `Où : ${i.where ?? "?"}`, `Profil : ${i.role ?? "?"}`, `Version : ${i.version}`, "", i.stack ?? i.message].join("\n")}</pre>
                    </details>
                  </li>
                ))}
              </ul>
              {isDg && <Button className="my-3" size="xs" variant="ghost" onClick={() => void clearIncidents()}>Vider le journal</Button>}
            </>
          )}
        </div>
      </Panel>

      {rescues.length > 0 && (
        <Panel title="Copies de secours">
          <ul className="divide-y divide-gray-100 px-4 dark:divide-gray-800">
            {rescues.map((k) => (
              <li key={k} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span>Données mises de côté le {formatDateTime(new Date(Number(k.split(".").pop())).toISOString())}</span>
                <Button size="xs" variant="outline" onClick={() => void idbGet<string>(k).then((raw) => raw && downloadText(`cliva-copie-de-secours-${k.split(".").pop()}.json`, raw, "application/json"))}>Télécharger</Button>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}

/** Mode maintenance : couper les enregistrements (ou l'accès) de toute l'équipe le temps d'une mise à jour ou d'une correction. */
function MaintenanceCard() {
  const { db, run } = useDemo();
  const m = db.settings.maintenance;
  const [mode, setMode] = useState<"lecture" | "fermee">(m?.mode ?? "lecture");
  const [message, setMessage] = useState(m?.active ? m.message : "Mise à jour de Cliva en cours");
  const [until, setUntil] = useState(m?.active ? (m.until ?? "") : "");
  return (
    <section data-testid="maintenance-card" className={cn(card, "space-y-3", m?.active && "border-warning-300 bg-warning-25 dark:border-warning-500/40")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold text-gray-900 dark:text-white">Mode maintenance {m?.active ? <span className="ms-1 rounded-full bg-warning-100 px-2 py-0.5 text-theme-xs font-medium text-warning-800">activé</span> : null}</p>
          <p className="text-theme-xs text-gray-500">Pour une mise à jour ou un bug grave : l&apos;équipe est prévenue, plus rien ne s&apos;enregistre sauf par vous. Un seul module en cause ? Coupez plutôt ce module plus bas.</p>
        </div>
        {m?.active ? (
          <Button size="sm" onClick={() => run(setMaintenance, { active: false })}>Terminer la maintenance</Button>
        ) : (
          <Button size="sm" variant="outline" onClick={() => run(setMaintenance, { active: true, mode, message, until })}>Mettre Cliva en maintenance</Button>
        )}
      </div>
      {!m?.active && (
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-theme-xs text-gray-600 dark:text-gray-400">
            Pour l&apos;équipe
            <select value={mode} onChange={(e) => setMode(e.target.value as "lecture" | "fermee")} className="mt-1 h-10 w-full rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700 dark:bg-gray-900">
              <option value="lecture">Consultation seule (rien ne s&apos;enregistre)</option>
              <option value="fermee">Accès fermé (seul le DG entre)</option>
            </select>
          </label>
          <TextField label="Message affiché" value={message} onChange={setMessage} />
          <TextField label="Retour prévu (facultatif)" value={until} onChange={setUntil} placeholder="Ex. 14 h 30" />
        </div>
      )}
    </section>
  );
}
