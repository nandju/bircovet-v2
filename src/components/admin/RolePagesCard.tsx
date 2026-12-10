"use client";

import ComponentCard from "@/components/common/ComponentCard";
import { useDemo } from "@/context/DemoStoreContext";
import { NAV_GROUPS } from "@/layout/navigation";
import { can, hiddenPages, roleLabel } from "@/lib/permissions";
import { setRoleHiddenPages } from "@/lib/services/adminService";
import type { RoleId } from "@/lib/types";
import { useTranslations } from "next-intl";

/**
 * Sous-modules : le DG choisit, page par page, ce que voit un rôle dans le menu, en plus des droits par module.
 * Une page masquée disparaît du menu, des raccourcis, et s'ouvre en « accès refusé ».
 */
export default function RolePagesCard({ role }: { role: RoleId }) {
  const { run, user } = useDemo();
  const t = useTranslations("sidebar");
  const isDG = user?.roleId === "dg";
  if (role === "dg") return null;
  const hidden = new Set(hiddenPages(role));
  const groups = NAV_GROUPS.map((g) => ({
    key: g.key,
    items: g.items
      .filter((it) => can(role, it.module) || (it.orModule && can(role, it.orModule)) || it.subItems?.some((s) => s.module && can(role, s.module)))
      .map((it) => ({
        key: it.key,
        pages: (it.subItems?.length ? it.subItems.filter((s) => can(role, s.module ?? it.module) || (!s.module && !!it.orModule && can(role, it.orModule))).filter((s) => !s.figures || can(role, s.module ?? it.module, "figures")) : it.path && it.path !== "/" ? [{ key: it.key, path: it.path }] : []).map((s) => ({ key: s.key, path: s.path })),
      }))
      .filter((it) => it.pages.length),
  })).filter((g) => g.items.length);
  const toggle = (path: string) => run(setRoleHiddenPages, { role, paths: hidden.has(path) ? [...hidden].filter((p) => p !== path) : [...hidden, path] }, { silent: true });
  const setMany = (paths: string[], hide: boolean) => run(setRoleHiddenPages, { role, paths: hide ? [...new Set([...hidden, ...paths])] : [...hidden].filter((p) => !paths.includes(p)) }, { silent: true });
  return (
    <ComponentCard
      title={`Pages du menu (sous-modules) — ${roleLabel(role)}`}
      desc={`Décochez une page pour la masquer à ce rôle, même s'il a le droit sur le module.${hidden.size ? ` ${hidden.size} page(s) masquée(s).` : ""}`}
      collapsible="closed"
      foldKey={`roles-pages-${role}`}
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {groups.flatMap((g) =>
          g.items.map((it) => {
            const paths = it.pages.map((p) => p.path);
            const allOn = paths.every((p) => !hidden.has(p));
            return (
              <fieldset key={it.key} className="rounded-xl border border-gray-200 p-3 dark:border-gray-700">
                <legend className="flex items-center gap-2 px-1 text-sm font-semibold text-gray-800 dark:text-white/90">
                  {t(`items.${it.key}`)}
                  {isDG && it.pages.length > 1 && <button type="button" className="text-[11px] font-normal text-brand-600 hover:underline" onClick={() => setMany(paths, allOn)}>{allOn ? "tout masquer" : "tout montrer"}</button>}
                </legend>
                <div className="space-y-1">
                  {it.pages.map((p) => (
                    <label key={p.path} className="flex items-center gap-2 text-theme-sm text-gray-700 dark:text-gray-300">
                      <input type="checkbox" checked={!hidden.has(p.path)} disabled={!isDG} onChange={() => toggle(p.path)} />
                      <span className={hidden.has(p.path) ? "text-gray-400 line-through" : ""}>{t(`items.${p.key}`)}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            );
          }),
        )}
      </div>
      <p className="mt-3 text-theme-xs text-gray-500">Les droits par module (tableau ci-dessus) restent la règle : masquer une page ne donne aucun droit en plus. Un sous-rôle sans réglage propre reprend les pages masquées de son rôle parent.</p>
    </ComponentCard>
  );
}
