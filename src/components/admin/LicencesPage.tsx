"use client";

import ComponentCard from "@/components/common/ComponentCard";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useToast } from "@/context/ToastContext";
import { formatDate } from "@/lib/format";
import { editorPublicKey } from "@/lib/editorKey";
import { activeFeatures, FEATURES, licenceState, neverExpires, verifyLicenceKey, verifyPayload } from "@/lib/licence";
import { cleanPolicy, type OpeningPolicy } from "@/lib/opening";
import { installOpening } from "@/lib/services/openingService";
import { installLicence, markUsageSent, removeLicence, setShareHealthStats, setSharePageUse } from "@/lib/services/licenceService";
import { healthStats, sendUsage, usageCounters } from "@/lib/usage";
import { loadServerConf } from "@/lib/serverClient";
import { NAV_DATA } from "@/lib/navData";
import { useTranslations } from "next-intl";
import { cn } from "@/utils";
import { useMemo, useState } from "react";

const STATE_LABEL = { valide: "Valide", a_renouveler: "À renouveler", tolerance: "Échue, en tolérance", echue: "Échue" } as const;

/** Licence et abonnement : clé fournie par l'éditeur, fonctions incluses, compteurs d'usage partagés. */
export default function LicencesPage() {
  const { db, run, user, today } = useDemo();
  const toast = useToast();
  const tNav = useTranslations("sidebar.items");
  const pageName = (path: string) => { if (path === "/") return "Accueil"; for (const g of NAV_DATA) for (const it of g.items) { if (it.path === path) return tNav(it.key); const s = it.subItems?.find((x) => x.path === path); if (s) return tNav(s.key); } return path; };
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const lastMonth = (() => {
    const [y, m] = today.split("-").map(Number);
    return m === 1 ? `${y! - 1}-12` : `${y}-${String(m! - 1).padStart(2, "0")}`;
  })();
  const [month, setMonth] = useState(lastMonth);
  const isDG = user?.roleId === "dg";
  const lic = db.settings.licence?.payload;
  const st = lic ? licenceState(lic, today) : null;
  const on = activeFeatures(lic, today, db.settings.revokedLicenceIds);
  const hasServer = !!loadServerConf()?.token;
  const users = db.users.filter((u) => u.active && u.roleId !== "editeur").length;
  const usage = useMemo(() => usageCounters(db, month), [db, month]);
  const report = useMemo(() => `CLIVA-USAGE.${btoa(unescape(encodeURIComponent(JSON.stringify({ clinicId: lic?.clinicId ?? "sans-licence", clinicName: lic?.clinicName ?? db.settings.clinicName, licenceId: lic?.id, ...usage }))))}`, [usage, lic, db.settings.clinicName]);

  const install = async () => {
    setBusy(true);
    const pub = editorPublicKey();
    // Une même case reçoit les deux codes de l'éditeur : la clé de licence et le réglage d'ouverture.
    const policy = cleanPolicy(await verifyPayload<OpeningPolicy>(key, pub));
    const p = policy ? null : await verifyLicenceKey(key, pub);
    setBusy(false);
    if (policy) { if (run(installOpening, { policy }).ok) setKey(""); return; }
    if (!p) return toast.show("error", "Clé refusée : elle n'a pas été signée par l'éditeur de Cliva, ou elle a été modifiée.");
    if (run(installLicence, { key, verified: p }).ok) setKey("");
  };

  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb pageTitle="Licence et abonnement" subtitle="Clé fournie par l'éditeur de Cliva, fonctions incluses, compteurs partagés" trail={[{ label: "Administration", href: "/administration/parametres" }]} />
      <ComponentCard title="Votre licence">
        {!lic ? (
          <p className="text-sm text-gray-600 dark:text-gray-400">Aucune licence installée : toutes les fonctions sont visibles (usage propre de l&apos;éditeur ou démonstration). Collez ci-dessous la clé reçue de l&apos;éditeur.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <Info k="Clinique" v={lic.clinicName} />
            <Info k="Formule" v={lic.plan} />
            <Info k="Échéance" v={neverExpires(lic) ? "À vie" : `${formatDate(lic.expiresAt)} · ${STATE_LABEL[st!.state]}${st!.state === "a_renouveler" ? ` (${st!.days} j)` : ""}`} tone={st!.state === "valide" ? undefined : st!.state === "a_renouveler" ? "warning" : "error"} />
            <Info k="Utilisateurs actifs" v={`${users}${lic.maxUsers ? ` / ${lic.maxUsers}` : " (illimité)"}`} tone={lic.maxUsers && users > lic.maxUsers ? "error" : undefined} />
            <Info k="Sites" v={`${db.establishments.length}${lic.maxSites ? ` / ${lic.maxSites}` : " (illimité)"}`} />
            <Info k="Clé n°" v={lic.id} />
            <Info k="Délivrée le" v={formatDate(lic.issuedAt)} />
            {!neverExpires(lic) && <Info k="Tolérance après échéance" v={`${lic.graceDays} jours`} />}
            {(lic.maintenanceUntil || !!lic.lifetime?.length) && <Info k="Maintenance" v={!lic.maintenanceUntil ? "Aucun contrat" : lic.maintenanceUntil >= today ? `Jusqu'au ${formatDate(lic.maintenanceUntil)}` : `Terminée le ${formatDate(lic.maintenanceUntil)}`} tone={lic.maintenanceUntil && lic.maintenanceUntil < today ? "warning" : undefined} />}
          </div>
        )}
        {lic && st?.state === "echue" && <p className="rounded-xl bg-error-50 px-3 py-2 text-theme-sm text-error-800 dark:bg-error-500/10 dark:text-error-300">Les fonctions de votre abonnement sont suspendues{lic.lifetime?.length ? " ; celles achetées à vie restent ouvertes" : ""}. Vos dossiers restent consultables et exportables ; rien n&apos;est effacé.</p>}
        {isDG && (
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300" htmlFor="lic-key">{lic ? "Code de l'éditeur (nouvelle clé, ou réglage des pages ouvertes)" : "Code de l'éditeur (clé de licence ou réglage)"}</label>
            <textarea id="lic-key" value={key} onChange={(e) => setKey(e.target.value)} rows={3} placeholder="Collez le code reçu de l'éditeur" className="w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2 font-mono text-xs dark:border-gray-700 dark:text-white/90" />
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => void install()} disabled={!key.trim() || busy}>{busy ? "Vérification…" : "Vérifier et installer"}</Button>
              {lic && <Button size="sm" variant="ghost" onClick={() => run(removeLicence, undefined)}>Retirer la licence</Button>}
            </div>
          </div>
        )}
      </ComponentCard>

      {db.settings.opening && (
        <ComponentCard title="Réglage de l'éditeur">
          <p className="text-sm text-gray-600 dark:text-gray-400" data-testid="opening-state">Reçu le {formatDate(db.settings.opening.installedAt)} : {db.settings.opening.policy.closed.length} élément(s) fermé(s), {db.settings.opening.policy.pilots.length} à l&apos;essai, {db.settings.opening.policy.pages.length} page(s) ajoutée(s). Rien n&apos;est effacé quand une page est fermée.</p>
        </ComponentCard>
      )}

      <ComponentCard title="Fonctions de votre formule" desc="Le cœur (patients, consultations, ordonnances, facturation, stock, caisse) est toujours inclus.">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.key} className={cn("rounded-xl border p-3", on.has(f.key) ? "border-success-200 bg-success-25 dark:border-success-500/30 dark:bg-success-500/5" : "border-gray-200 opacity-70 dark:border-gray-800")}>
              <p className="text-sm font-medium text-gray-800 dark:text-white/90">{on.has(f.key) ? "✓" : "—"} {f.label}{lic?.lifetime?.includes(f.key) ? " (à vie)" : ""}</p>
              <p className="text-theme-xs text-gray-500">{f.description}</p>
            </div>
          ))}
        </div>
      </ComponentCard>

      <ComponentCard title="Ce que Cliva partage avec l'éditeur" desc="Des nombres seulement, par mois : jamais un nom de client ou d'animal, un montant ou le contenu d'un dossier.">
        <label className="flex items-center gap-2 text-sm">Mois <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="h-9 rounded-lg border border-gray-300 bg-transparent px-2 dark:border-gray-700" /></label>
        <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3 lg:grid-cols-5">
          <Info k="Animaux suivis" v={usage.animalsTotal} />
          <Info k="Animaux vus ce mois" v={usage.animalsSeen} />
          <Info k="Nouveaux animaux" v={usage.newAnimals} />
          <Info k="Consultations" v={usage.consultations} />
          <Info k="Vaccinations" v={usage.vaccinations} />
          <Info k="Hospitalisations" v={usage.hospitalisations} />
          <Info k="Ordonnances" v={usage.prescriptions} />
          <Info k="Autopsies" v={usage.necropsies} />
          <Info k="Utilisateurs actifs" v={usage.activeUsers} />
          <Info k="Sites" v={usage.sites} />
          <Info k="Missions" v={usage.missions ?? 0} />
          <Info k="Animaux vaccinés en élevage" v={usage.farmVaccinated ?? 0} />
          <Info k="Ventes au comptoir" v={usage.pharmacySales ?? 0} />
          <Info k="Diagnostics posés" v={usage.diagnosed ?? 0} />
          <Info k="Suspicions" v={usage.suspected ?? 0} />
        </div>
        <div className="rounded-xl border border-gray-200 p-3 dark:border-gray-800" data-testid="share-health">
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={!!db.settings.shareHealthStats} disabled={user?.roleId !== "dg"} onChange={(e) => run(setShareHealthStats, { on: e.target.checked })} />
            <span>Envoyer aussi la liste des maladies comptées (diagnostics posés et suspicions), sans aucun nom de client ou d&apos;animal. Elle aide l&apos;éditeur à suivre les maladies fréquentes d&apos;une région à l&apos;autre.</span>
          </label>
          {(() => { const h = healthStats(db, month); const rows = Object.entries(h.pathologies).slice(0, 8); return rows.length ? <p className="mt-2 text-theme-xs text-gray-500">Ce mois-ci : {rows.map(([k, v]) => `${k} (${v.d} posé${v.d > 1 ? "s" : ""}, ${v.s} suspicion${v.s > 1 ? "s" : ""})`).join(" · ")}{db.settings.shareHealthStats ? "" : " · non envoyé"}</p> : null; })()}
        </div>
        <div className="rounded-xl border border-gray-200 p-3 dark:border-gray-800" data-testid="share-pages">
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={db.settings.sharePageUse !== false} disabled={user?.roleId !== "dg"} onChange={(e) => run(setSharePageUse, { on: e.target.checked })} />
            <span>Compter les pages de Cliva les plus utilisées : nombre d&apos;ouvertures, de personnes, d&apos;enregistrements et de refus. L&apos;éditeur sait ainsi quoi améliorer. Il ne voit jamais qui a ouvert quoi, ni ce que vous avez écrit.</span>
          </label>
          {(() => { const top = Object.entries(usage.pages ?? {}).sort((a, b) => b[1].n - a[1].n).slice(0, 8); return top.length ? <p className="mt-2 text-theme-xs text-gray-500">Ce mois-ci : {top.map(([k, v]) => `${pageName(k)} (${v.n})`).join(" · ")}</p> : null; })()}
        </div>
        <p className="text-theme-xs text-gray-500">Animaux vus par espèce : {Object.entries(usage.species).map(([k, v]) => `${k} ${v}`).join(" · ") || "—"} · version {usage.appVersion}</p>
        <p className="text-theme-xs text-gray-500">Avec le serveur, ces compteurs partent automatiquement une fois par jour. Sans serveur (démonstration), copiez le rapport et collez-le dans la console de l&apos;éditeur.{db.settings.usageSentAt ? ` Dernier envoi : ${formatDate(db.settings.usageSentAt)}.` : ""}</p>
        <div className="flex flex-wrap gap-2">
          {hasServer && <Button size="sm" onClick={() => void sendUsage(db, [month]).then((ok) => { toast.show(ok ? "success" : "error", ok ? "Compteurs envoyés à l'éditeur." : "Envoi impossible pour l'instant : nouvel essai automatique demain."); if (ok) run(markUsageSent, undefined, { silent: true }); })}>Envoyer à l&apos;éditeur</Button>}
          <Button size="sm" variant="outline" onClick={() => void navigator.clipboard?.writeText(report).then(() => { toast.show("success", "Rapport d'usage copié."); run(markUsageSent, undefined, { silent: true }); }, () => toast.show("error", "Copie impossible : sélectionnez le texte ci-dessous."))}>Copier le rapport d&apos;usage</Button>
          <textarea readOnly value={report} rows={2} aria-label="Rapport d'usage" className="w-full rounded-lg border border-gray-200 bg-gray-50 px-2 py-1 font-mono text-[10px] text-gray-500 dark:border-gray-800 dark:bg-white/3" />
        </div>
      </ComponentCard>
    </div>
  );
}

function Info({ k, v, tone }: { k: string; v: string | number; tone?: "warning" | "error" }) {
  return (
    <div className="rounded-xl border border-gray-100 p-2.5 dark:border-gray-800">
      <p className="text-theme-xs text-gray-500">{k}</p>
      <p className={cn("font-semibold text-gray-800 dark:text-white/90", tone === "warning" && "text-warning-700", tone === "error" && "text-error-700")}>{v}</p>
    </div>
  );
}
