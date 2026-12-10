"use client";

import AvatarInitials from "@/components/common/AvatarInitials";
import { apiBackupCodesLeft, apiCreateBackupCodes, apiMode } from "@/lib/api";
import { useEffect, useState } from "react";
import ComponentCard from "@/components/common/ComponentCard";
import DemoNotice from "@/components/common/DemoNotice";
import EntityHistory from "@/components/common/EntityHistory";
import InfoGrid from "@/components/common/InfoGrid";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import NotificationSettings from "@/components/pwa/NotificationSettings";
import TwoFactorCard from "@/components/security/TwoFactorCard";
import StatusBadge from "@/components/common/StatusBadge";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { establishmentName } from "@/lib/calc";
import { formatDate } from "@/lib/format";
import { MODULE_LABELS, can, type ModuleId, roleLabel } from "@/lib/permissions";

export default function ProfilePage() {
  const { db, user, session } = useDemo();
  // Codes de secours personnels (mode connecté) : générés à la demande, affichés une seule fois.
  const [left, setLeft] = useState<number | null>(null);
  const [fresh, setFresh] = useState<string[] | null>(null);
  useEffect(() => {
    if (apiMode) apiBackupCodesLeft().then((r) => setLeft(r.remaining)).catch(() => {});
  }, []);
  if (!user) return null;
  const modules = (Object.keys(MODULE_LABELS) as ModuleId[]).filter((m) => can(user.roleId, m, "read"));
  const myTasks = db.tasks.filter((t) => t.assigneeId === user.id && t.status !== "termine").slice(0, 6);
  const myActivity = db.audit.filter((a) => a.userId === user.id).slice(0, 15);
  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb pageTitle="Mon profil" />
      {apiMode ? (
        <DemoNotice>
          Mot de passe : changez-le dans le menu du profil. Codes de secours personnels : générez-les ci-dessous ; en cas d&apos;oubli, « Mot de passe oublié ? » sur l&apos;écran de connexion (code du DG ou code de secours).
        </DemoNotice>
      ) : (
        <DemoNotice>Ce poste n&apos;est pas relié à un serveur : les profils de démonstration n&apos;ont pas de vrai mot de passe. Avec le serveur de la clinique, chacun a le sien et peut le changer ou le récupérer.</DemoNotice>
      )}
      {apiMode && (
        <ComponentCard title="Codes de secours" desc="Si vous oubliez votre mot de passe, un code de secours (usage unique) vous permet d'en choisir un nouveau sans attendre le DG.">
          <p className="text-theme-sm text-gray-600 dark:text-gray-300">{left === null ? "…" : left > 0 ? `Il vous reste ${left} code(s) de secours.` : "Aucun code de secours actif."}</p>
          {fresh && (
            <div className="mt-3 rounded-xl bg-gray-50 p-3 dark:bg-white/5">
              <p className="mb-2 text-theme-xs text-gray-500">Notez-les maintenant (papier, coffre) : ils ne seront plus affichés. Chaque code ne sert qu&apos;une fois.</p>
              <ul className="grid grid-cols-2 gap-1 font-mono text-sm tracking-widest">{fresh.map((c) => <li key={c}>{c}</li>)}</ul>
            </div>
          )}
          <button type="button" className="mt-3 text-theme-sm font-medium text-brand-600 hover:underline dark:text-brand-400" onClick={async () => { const r = await apiCreateBackupCodes(); setFresh(r.codes); setLeft(r.codes.length); }}>
            {left ? "Générer de nouveaux codes (remplace les anciens)" : "Générer mes codes de secours"}
          </button>
        </ComponentCard>
      )}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-6">
        <ComponentCard className="lg:col-span-1" title="Identité">
          <div className="flex items-center gap-4">
            <AvatarInitials name={user.name} size="lg" />
            <div>
              <p className="text-lg font-semibold text-gray-800 dark:text-white/90">{user.name}</p>
              <p className="text-sm text-gray-500">{user.title}</p>
            </div>
          </div>
          <InfoGrid
            items={[
              { label: "E-mail", value: user.email },
              { label: "Téléphone", value: user.phone },
              { label: "Rôle", value: roleLabel(user.roleId) },
              { label: "Établissement", value: establishmentName(db, user.establishmentId) },
              { label: "Compte créé", value: formatDate(user.createdAt) },
              { label: "Mode hors ligne", value: session.offline ? "Simulé actif" : "Non" },
              { label: "Statut", value: <StatusBadge kind="user" value={String(user.active)} /> },
            ]}
          />
        </ComponentCard>
        <ComponentCard title="Modules accessibles" className="lg:col-span-2">
          <div className="flex flex-wrap gap-1.5">
            {modules.map((m) => (
              <span key={m} className="rounded-full bg-brand-50 px-2.5 py-1 text-theme-xs font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">{MODULE_LABELS[m]}</span>
            ))}
          </div>
          {user.roleId === "confrere" && (
            <p className="mt-3 text-sm text-gray-600 dark:text-gray-400">{apiMode ? "Accès temporaire à " : "Accès temporaire simulé à "} {user.sharedPatientIds?.length ?? 0} dossier(s) partagé(s).</p>
          )}
          {!apiMode && <Link href="/administration/preferences" className="mt-4 inline-block text-sm font-medium text-brand-600 hover:underline">Changer de profil de démonstration</Link>}
        </ComponentCard>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
        <ComponentCard title={`Mes tâches en cours (${db.tasks.filter((t) => t.assigneeId === user.id && t.status !== "termine").length})`} actions={<Link href="/relation-client" className="text-sm font-medium text-brand-600">Tout voir</Link>}>
          {myTasks.length === 0 ? <p className="text-sm text-gray-500">Aucune tâche.</p> : (
            <ul className="space-y-2 text-sm">
              {myTasks.map((t) => (
                <li key={t.id} className="flex justify-between gap-2">
                  <span className="truncate">{t.title}</span>
                  <span className="shrink-0 text-theme-xs text-gray-500">{formatDate(t.dueDate)}</span>
                </li>
              ))}
            </ul>
          )}
        </ComponentCard>
        <ComponentCard title="Mon activité récente (journal)">
          <EntityHistory items={myActivity.map((a) => ({ date: a.date, label: `${a.module} — ${a.action}`, detail: a.target }))} />
        </ComponentCard>
      </div>
      <TwoFactorCard />
      <NotificationSettings />
    </div>
  );
}
