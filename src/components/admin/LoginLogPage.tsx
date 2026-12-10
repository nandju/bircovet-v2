"use client";

import AccessDenied from "@/components/common/AccessDenied";
import ComponentCard from "@/components/common/ComponentCard";
import DemoNotice from "@/components/common/DemoNotice";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Badge from "@/components/ui/badge/Badge";
import { SelectField, TextField } from "@/components/form/Field";
import DataTable from "@/components/tables/DataTable";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { apiLoginEvents, apiMode, type LoginEventRow } from "@/lib/api";
import { useCallback, useEffect, useState } from "react";

const KIND_LABELS: Record<string, string> = {
  login: "Connexion",
  logout: "Déconnexion",
  forgot: "Mot de passe oublié",
  reset_code: "Code à usage unique",
  "2fa_activee": "Double auth. activée",
  "2fa_desactivee": "Double auth. désactivée",
  "2fa_reinitialisee": "Double auth. réinitialisée",
};
const RESULT_LABELS: Record<string, string> = { reussi: "Réussie", echec: "Échec", bloque: "Bloquée" };

/** Journal des connexions (table login_events, 12 mois) — réservé au DG. */
export default function LoginLogPage() {
  const { user } = useDemo();
  const [filters, setFilters] = useState({ from: "", to: "", email: "", kind: "", result: "" });
  const [page, setPage] = useState(0);
  const [data, setData] = useState<{ total: number; pageSize: number; events: LoginEventRow[] } | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (f: typeof filters, p: number) => {
    setLoading(true);
    try {
      setData(await apiLoginEvents({ ...f, page: p }));
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (apiMode && user?.roleId === "dg") void load(filters, page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, user?.roleId]);

  if (!apiMode) {
    return (
      <div className="space-y-4">
        <PageBreadcrumb pageTitle="Journal des connexions" trail={[{ label: "Administration", href: "/administration/utilisateurs" }]} />
        <DemoNotice>Ce poste n&apos;est pas relié à un serveur : le journal des connexions est tenu par le serveur de la clinique (tentatives, blocages, codes utilisés — conservation 12 mois).</DemoNotice>
      </div>
    );
  }
  if (user?.roleId !== "dg") return <AccessDenied what="Journal des connexions" />;

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const apply = () => {
    setPage(0);
    void load(filters, 0);
  };

  return (
    <div className="space-y-4">
      <PageBreadcrumb pageTitle="Journal des connexions" trail={[{ label: "Administration", href: "/administration/utilisateurs" }]} />
      <ComponentCard title="Filtres" desc="Tentatives et événements de sécurité, conservation 12 mois.">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <TextField label="Du" type="date" value={filters.from} onChange={(from) => setFilters({ ...filters, from })} />
          <TextField label="Au" type="date" value={filters.to} onChange={(to) => setFilters({ ...filters, to })} />
          <TextField label="Compte (e-mail)" value={filters.email} onChange={(email) => setFilters({ ...filters, email })} />
          <SelectField label="Événement" value={filters.kind} onChange={(kind) => setFilters({ ...filters, kind })} options={[{ value: "", label: "Tous" }, ...Object.entries(KIND_LABELS).map(([value, label]) => ({ value, label }))]} />
          <SelectField label="Résultat" value={filters.result} onChange={(result) => setFilters({ ...filters, result })} options={[{ value: "", label: "Tous" }, ...Object.entries(RESULT_LABELS).map(([value, label]) => ({ value, label }))]} />
        </div>
        <Button size="sm" className="mt-3" onClick={apply} loading={loading}>Filtrer</Button>
      </ComponentCard>
      <ComponentCard title={`Événements${data ? ` (${data.total})` : ""}`}>
        <DataTable
          rows={data?.events ?? []}
          rowKey={(e) => e.id}
          columns={[
            { key: "d", header: "Date", sortValue: (e) => e.at, render: (e) => new Date(e.at).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) },
            { key: "c", header: "Compte", render: (e) => e.email },
            { key: "k", header: "Événement", render: (e) => KIND_LABELS[e.kind] ?? e.kind },
            { key: "r", header: "Résultat", render: (e) => <Badge size="sm" color={e.result === "reussi" ? "success" : e.result === "bloque" ? "warning" : "error"}>{RESULT_LABELS[e.result] ?? e.result}</Badge> },
            { key: "i", header: "Adresse IP", hideOnMobile: true, render: (e) => <span className="font-mono text-theme-xs">{e.ip ?? "—"}</span> },
            { key: "a", header: "Appareil", hideOnMobile: true, render: (e) => e.device ?? "—" },
            { key: "t", header: "Détail", hideOnMobile: true, render: (e) => <span className="text-theme-xs text-gray-500">{e.detail ?? "—"}</span> },
          ]}
        />
        {pages > 1 && (
          <div className="mt-3 flex items-center gap-3 text-theme-sm">
            <Button size="xs" variant="outline" disabled={page <= 0} onClick={() => setPage(page - 1)}>Précédent</Button>
            <span>Page {page + 1} / {pages}</span>
            <Button size="xs" variant="outline" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Suivant</Button>
          </div>
        )}
      </ComponentCard>
    </div>
  );
}
