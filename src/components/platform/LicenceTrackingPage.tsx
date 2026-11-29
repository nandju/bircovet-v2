"use client";

import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { Link } from "@/i18n/navigation";
import { formatDate, formatXOF } from "@/lib/format";
import {
  licencePaid,
  maintenanceState,
  MAINT_LABEL,
  PAY_METHOD_LABEL,
  pendingLinks,
  type MaintenanceState,
} from "@/lib/platform";
import {
  createLicenceLink,
  remindDueClinics,
} from "@/lib/services/platformService";
import { cn } from "@/utils";
import { exportCsv } from "@/utils/export";
import { useMemo, useState } from "react";
import { Kpi } from "./Kpi";

type Filter = "tous" | MaintenanceState | "licence";
const FILTERS: { k: Filter; label: string }[] = [
  { k: "tous", label: "Tous" },
  { k: "en_retard", label: "En retard" },
  { k: "a_renouveler", label: "À renouveler" },
  { k: "a_jour", label: "À jour" },
  { k: "licence", label: "Licence non soldée" },
];
const ORDER: Record<MaintenanceState, number> = {
  en_retard: 0,
  a_renouveler: 1,
  sans: 2,
  a_jour: 3,
};
const inp =
  "h-9 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

/** Suivi des licences : échéancier de maintenance, soldes de licence, encaissements, relances. */
export default function LicenceTrackingPage() {
  const { db, run, today } = useDemo();
  const p = db.platform;
  const [filter, setFilter] = useState<Filter>("tous");
  const [q, setQ] = useState("");
  const [month, setMonth] = useState(today.slice(0, 7));
  const online = !!p?.offer.online?.enabled;

  const rows = useMemo(() => {
    if (!p) return [];
    return p.clinics
      .filter((c) => c.status !== "prospect")
      .map((c) => {
        const paid = licencePaid(c);
        return {
          c,
          paid,
          left: Math.max(0, c.licencePrice - paid),
          m: maintenanceState(c, today, p.offer.graceDays),
          link: pendingLinks(c).find((l) => l.kind === "maintenance"),
        };
      })
      .sort(
        (a, b) =>
          ORDER[a.m.state] - ORDER[b.m.state] ||
          (a.c.paidUntil ?? "").localeCompare(b.c.paidUntil ?? ""),
      );
  }, [p, today]);

  const pays = useMemo(
    () =>
      (p?.clinics ?? [])
        .flatMap((c) => c.payments.map((x) => ({ ...x, clinic: c.name })))
        .filter((x) => !month || x.date.startsWith(month))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [p, month],
  );

  if (!p)
    return <p className="text-sm text-gray-500">Plateforme non initialisée.</p>;
  const t = q.trim().toLowerCase();
  const shown = rows.filter(
    (r) =>
      (filter === "tous" ||
        (filter === "licence" ? r.left > 0 : r.m.state === filter)) &&
      (!t ||
        `${r.c.name} ${r.c.city} ${r.c.contactName}`.toLowerCase().includes(t)),
  );
  const late = rows.filter((r) => r.m.state === "en_retard");
  const soon = rows.filter((r) => r.m.state === "a_renouveler");
  const sold = rows.reduce((s, r) => s + r.c.licencePrice, 0);
  const paidAll = rows.reduce((s, r) => s + r.paid, 0);
  const total = pays.reduce((s, x) => s + x.amount, 0);
  const fees = pays.reduce((s, x) => s + (x.fee ?? 0), 0);
  const count = (f: Filter) =>
    f === "tous"
      ? rows.length
      : f === "licence"
        ? rows.filter((r) => r.left > 0).length
        : rows.filter((r) => r.m.state === f).length;

  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb
        pageTitle="Suivi des licences"
        subtitle="Échéances de maintenance, soldes de licence et encaissements de tous vos cabinets"
        trail={[{ label: "Console éditeur", href: "/editeur" }]}
        actions={
          online ? (
            <Button
              size="sm"
              onClick={() => run(remindDueClinics, { days: 15 })}
            >
              Relancer les échéances (15 j)
            </Button>
          ) : (
            <Link
              href="/editeur/offre"
              className="text-theme-sm font-medium text-brand-600 hover:underline dark:text-brand-400"
            >
              Activer le paiement en ligne
            </Link>
          )
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          accent
          label="Licences vendues"
          value={formatXOF(sold)}
          sub={`encaissé ${formatXOF(paidAll)} · reste ${formatXOF(sold - paidAll)}`}
        />
        <Kpi
          label="En retard"
          value={`${late.length} cabinet(s)`}
          sub={`${formatXOF(late.reduce((s, r) => s + r.c.maintenanceAmount, 0))} de maintenance échue`}
        />
        <Kpi
          label="À renouveler"
          value={`${soon.length} cabinet(s)`}
          sub={`${formatXOF(soon.reduce((s, r) => s + r.c.maintenanceAmount, 0))} attendus sous 30 j`}
        />
        <Kpi
          label="Liens en attente"
          value={`${rows.filter((r) => r.link).length}`}
          sub={
            online
              ? `${formatXOF(rows.reduce((s, r) => s + (r.link?.amount ?? 0), 0))} à recevoir en ligne`
              : "paiement en ligne désactivé"
          }
        />
      </div>

      <section className="rounded-3xl border border-gray-200/70 bg-white p-4 shadow-cliva sm:p-5 dark:border-gray-800 dark:bg-white/3">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">
            Échéancier
          </h3>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Rechercher un cabinet"
            className={cn(inp, "w-full sm:w-60")}
            aria-label="Rechercher un cabinet"
          />
        </div>
        <div
          className="mb-3 flex flex-wrap gap-1.5"
          role="tablist"
          aria-label="Filtrer"
        >
          {FILTERS.map((f) => (
            <button
              key={f.k}
              role="tab"
              aria-selected={filter === f.k}
              onClick={() => setFilter(f.k)}
              className={cn(
                "rounded-full px-3 py-1 text-theme-xs font-medium",
                filter === f.k
                  ? "bg-brand-500 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-white/10 dark:text-gray-300",
              )}
            >
              {f.label}{" "}
              <span className="tabular-nums opacity-80">{count(f.k)}</span>
            </button>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-start text-theme-xs text-gray-500 dark:border-gray-800">
                <th className="py-2 pe-3 text-start font-medium">Cabinet</th>
                <th className="py-2 pe-3 text-start font-medium">Licence</th>
                <th className="py-2 pe-3 text-start font-medium">
                  Maintenance
                </th>
                <th className="py-2 pe-3 text-start font-medium">
                  Couverte jusqu&apos;au
                </th>
                <th className="py-2 text-end font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {shown.map(({ c, paid, left, m, link }) => (
                <tr key={c.id} className="align-top">
                  <td className="py-2.5 pe-3">
                    <Link
                      href={`/editeur/cliniques?c=${c.id}`}
                      className="font-medium text-gray-800 hover:text-brand-600 dark:text-white/90"
                    >
                      {c.name}
                    </Link>
                    <span className="block text-theme-xs text-gray-500">
                      {c.city}, {c.country}
                      {c.status === "suspendu" ? " · support suspendu" : ""}
                    </span>
                  </td>
                  <td className="py-2.5 pe-3">
                    <span className="tabular-nums">
                      {formatXOF(paid)} / {formatXOF(c.licencePrice)}
                    </span>
                    <span className="mt-1 block h-1.5 w-28 rounded-full bg-gray-200 dark:bg-white/10">
                      <span
                        className={cn(
                          "block h-full rounded-full",
                          left > 0 ? "bg-warning-500" : "bg-success-500",
                        )}
                        style={{
                          width: `${c.licencePrice ? Math.min(100, (paid / c.licencePrice) * 100) : 100}%`,
                        }}
                      />
                    </span>
                    {left > 0 && (
                      <span className="text-theme-xs text-warning-600">
                        reste {formatXOF(left)}
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 pe-3 tabular-nums">
                    {c.maintenanceAmount
                      ? `${formatXOF(c.maintenanceAmount)} / ${c.maintenancePeriod === "annuel" ? "an" : "mois"}`
                      : "—"}
                  </td>
                  <td className="py-2.5 pe-3">
                    <span
                      className={cn(
                        "inline-block rounded-full px-2 py-0.5 text-[11px] font-medium",
                        MAINT_LABEL[m.state].tone,
                      )}
                    >
                      {MAINT_LABEL[m.state].label}
                    </span>
                    {c.paidUntil && (
                      <span className="block text-theme-xs text-gray-500">
                        {formatDate(c.paidUntil)}
                        {m.days !== null &&
                          ` · ${m.days >= 0 ? `dans ${m.days} j` : `depuis ${-m.days} j`}`}
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 text-end">
                    {link ? (
                      <span className="text-theme-xs text-gray-500">
                        Lien envoyé le {formatDate(link.createdAt)}
                        <span className="block font-medium text-gray-700 tabular-nums dark:text-gray-300">
                          {formatXOF(link.amount)}
                        </span>
                      </span>
                    ) : online &&
                      c.maintenanceAmount > 0 &&
                      m.state !== "a_jour" ? (
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() =>
                          run(createLicenceLink, {
                            clinicId: c.id,
                            kind: "maintenance",
                            periods: 1,
                          })
                        }
                      >
                        Envoyer un lien
                      </Button>
                    ) : (
                      <Link
                        href={`/editeur/cliniques?c=${c.id}`}
                        className="text-theme-xs font-medium text-brand-600 hover:underline dark:text-brand-400"
                      >
                        Fiche
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
              {!shown.length && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-gray-500">
                    Aucun cabinet dans ce filtre.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-3xl border border-gray-200/70 bg-white p-4 shadow-cliva sm:p-5 dark:border-gray-800 dark:bg-white/3">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">
            Encaissements
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className={inp}
              aria-label="Mois"
            />
            <Button size="xs" variant="ghost" onClick={() => setMonth("")}>
              Tout
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!pays.length}
              onClick={() =>
                exportCsv(
                  `cliva-encaissements-licences${month ? `-${month}` : ""}`,
                  [
                    "Date",
                    "Cabinet",
                    "Type",
                    "Mode",
                    "Montant",
                    "Frais intégrateur",
                    "Net",
                    "Référence / note",
                  ],
                  pays.map((x) => [
                    formatDate(x.date),
                    x.clinic,
                    x.kind === "licence" ? "Licence" : "Maintenance",
                    x.method ? PAY_METHOD_LABEL[x.method] : "",
                    x.amount,
                    x.fee ?? 0,
                    x.amount - (x.fee ?? 0),
                    x.reference ?? x.note ?? "",
                  ]),
                )
              }
            >
              Export CSV (comptable)
            </Button>
          </div>
        </div>
        <div className="mb-3 grid grid-cols-3 gap-2 text-sm">
          {[
            ["Encaissé", total],
            ["Frais intégrateur", fees],
            ["Net", total - fees],
          ].map(([l, v]) => (
            <div
              key={l as string}
              className="rounded-2xl bg-gray-50 px-3 py-2 dark:bg-white/5"
            >
              <p className="text-theme-xs text-gray-500">{l}</p>
              <p className="font-semibold text-gray-900 tabular-nums dark:text-white">
                {formatXOF(v as number)}
              </p>
            </div>
          ))}
        </div>
        <ul className="divide-y divide-gray-100 text-sm dark:divide-gray-800">
          {pays.map((x) => (
            <li
              key={x.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2"
            >
              <span className="min-w-0">
                <span className="font-medium text-gray-800 dark:text-white/90">
                  {x.clinic}
                </span>
                <span className="block text-theme-xs text-gray-500">
                  {formatDate(x.date)} ·{" "}
                  {x.kind === "licence"
                    ? "Licence"
                    : `Maintenance${x.coversUntil ? ` → ${formatDate(x.coversUntil)}` : ""}`}
                  {x.method ? ` · ${PAY_METHOD_LABEL[x.method]}` : ""}
                </span>
              </span>
              <span className="text-end tabular-nums">
                {formatXOF(x.amount)}
                {!!x.fee && (
                  <span className="block text-[11px] text-gray-500">
                    frais {formatXOF(x.fee)}
                  </span>
                )}
              </span>
            </li>
          ))}
          {!pays.length && (
            <li className="py-6 text-center text-gray-500">
              Aucun encaissement sur la période.
            </li>
          )}
        </ul>
        <p className="mt-3 text-[11px] text-gray-500">
          Chaque encaissement de licence ou de maintenance est une vente de
          votre société : il doit être facturé et déclaré normalement. Faites
          valider le circuit (facture, FNE, TVA) par votre comptable.
        </p>
      </section>
    </div>
  );
}
