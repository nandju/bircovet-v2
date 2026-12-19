"use client";

import ComponentCard from "@/components/common/ComponentCard";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import DemoNotice from "@/components/common/DemoNotice";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { SelectField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { Modal } from "@/components/ui/modal";
import Tabs from "@/components/ui/tabs/Tabs";
import { useDemo } from "@/context/DemoStoreContext";
import { adminProfile, dutyLabels, hasDuty, ACTION_LABELS, ACTION_LETTER, defaultLetters, FIGURE_MODULES, isSubRole, letters, MODULE_LABELS, ROLE_LABELS, roleDescription, roleLabel, sortLetters, subRole, SUBROLE_PARENTS, subRoles, type ModuleId, type PermAction } from "@/lib/permissions";
import { createSubRole, deleteSubRole, resetRolePermissions, setRoleLabel, setRolePermission, setUserRole } from "@/lib/services/adminService";
import type { InternalDuty, CoreRoleId, RoleId } from "@/lib/types";
import { cn } from "@/utils";
import { useEffect, useState } from "react";
import RolePagesCard from "./RolePagesCard";

const ACTIONS = Object.keys(ACTION_LABELS) as PermAction[];
const MODULES = (Object.keys(MODULE_LABELS) as ModuleId[]).filter((m) => m !== "plateforme");
const CORE_ROLES = (Object.keys(ROLE_LABELS) as CoreRoleId[]).filter((r) => r !== "editeur");

/**
 * Le DG règle les droits de chaque rôle (clic sur une case), renomme les rôles et y affecte les membres.
 * Colonne « Chiffres » : voir les chiffres du cabinet dans le module (ventes, coûts, marges, soldes). Sans elle, la personne
 * travaille dans le module sans les voir. Un sous-rôle part d'un rôle de base et en ajuste les droits pour une partie de l'équipe.
 */
function DelegationPanel({role}:{role:RoleId}){
  const {db,run,user}=useDemo();
  if(user?.roleId!=="dg"||!adminProfile(db.settings,role))return null;
  const people=db.users.filter(u=>u.active&&u.roleId===role);
  return <section className="cr-panel mb-4">
    <h3 className="font-semibold">Délégations individuelles</h3>
    <p className="mt-1 text-sm text-gray-500">Cochez les responsabilités confiées à chaque personne. Décochez pour les retirer. Ces choix restent distincts des droits du profil et ne donnent accès ni aux salaires ni à la gestion des autorisations.</p>
    {!people.length&&<p className="mt-3 text-sm">Affectez un membre actif à ce profil pour lui déléguer des responsabilités.</p>}
    {people.map(u=><fieldset key={u.id} className="mt-4">
      <legend className="mb-2 text-sm font-semibold">{u.name} · {u.email}</legend>
      <div className="grid gap-2 md:grid-cols-2">
        {(Object.keys(dutyLabels) as InternalDuty[]).map(duty=><label className="flex items-start gap-2 text-sm" key={duty}>
          <input className="mt-1" type="checkbox" checked={hasDuty(db,u,duty)} onChange={e=>run(setRolePermission,{role,module:"admin",letters:"",delegation:{userId:u.id,duty,enabled:e.target.checked}})}/>
          {dutyLabels[duty]}
        </label>)}
      </div>
    </fieldset>)}
    <p className="mt-3 text-sm text-gray-500">Les décisions sur ses propres absences et celles du DG restent à la direction. La suppression de postes reste réservée au DG.</p>
  </section>;
}

export default function RolesPage() {
  const { db, run, user } = useDemo();
  const isDG = user?.roleId === "dg";
  const [role, setRole] = useState<RoleId>("assistant");
  const [lab, setLab] = useState({ label: "", description: "" });
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState({ parent: "assistant" as CoreRoleId, label: "", description: "" });
  const [removing, setRemoving] = useState(false);
  const subs = subRoles();
  const sub = subRole(role);
  // Sous-rôle supprimé entre-temps : retour au rôle parent.
  const current: RoleId = isSubRole(role) && !sub ? "assistant" : role;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- formulaire du rôle sélectionné
    setLab({ label: roleLabel(current), description: roleDescription(current) });
  }, [current, db.settings.roleLabels, db.settings.subRoles]);

  const toggle = (m: ModuleId, a: PermAction) => {
    const cur = letters(current, m);
    const l = ACTION_LETTER[a];
    let next = cur.includes(l) ? cur.replace(l, "") : cur + l;
    if ((a === "read" && cur.includes("r")) || (m === "encaissement" && cur.includes("c"))) next = ""; // retirer la lecture retire tout
    run(setRolePermission, { role: current, module: m, letters: sortLetters(next) }, { silent: true });
  };
  const changed = MODULES.filter((m) => letters(current, m) !== defaultLetters(current, m)).length;
  const members = db.users.filter((u) => u.active && u.roleId === current);
  const tabs = [
    ...CORE_ROLES.map((r) => ({ key: r, label: roleLabel(r), count: db.users.filter((u) => u.roleId === r && u.active).length })),
    ...subs.map((s) => ({ key: s.id, label: `↳ ${s.label}`, count: db.users.filter((u) => u.roleId === s.id && u.active).length })),
  ];
  const create = () => {
    const r = run(createSubRole, draft);
    if (r.ok && r.data) {
      setRole(r.data.id);
      setCreating(false);
      setDraft({ parent: draft.parent, label: "", description: "" });
    }
  };
  const allRoles: RoleId[] = [...CORE_ROLES, ...subs.map((s) => s.id)];

  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb
        pageTitle="Rôles et autorisations"
        subtitle={isDG ? "Cliquez sur une case pour accorder ou retirer un droit" : "Consultation des droits par rôle"}
        trail={[{ label: "Administration", href: "/administration/utilisateurs" }]}
        actions={isDG && <Button size="sm" onClick={() => { setDraft((d) => ({ ...d, parent: sub?.parent ?? (SUBROLE_PARENTS.includes(current as CoreRoleId) ? (current as CoreRoleId) : "assistant") })); setCreating(true); }}>Créer un sous-rôle</Button>}
      />
      <DemoNotice tone="warning">Droits appliqués dans l&apos;application (menus, boutons, pages, montants). En production, ils seront aussi contrôlés par le serveur, qui n&apos;enverra pas les chiffres à un rôle qui n&apos;y a pas droit.</DemoNotice>
      <Tabs tabs={tabs} active={current} onChange={(k) => setRole(k as RoleId)} />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_20rem]">
        <ComponentCard
          title={`Droits — ${roleLabel(current)}`}
          desc={sub ? `Sous-rôle de ${roleLabel(sub.parent)} : il en garde les règles (ce qu'il peut valider), seuls les droits ci-dessous changent.${changed ? ` ${changed} module(s) diffèrent du rôle parent (surlignés).` : ""}` : changed ? `${changed} module(s) modifié(s) par rapport aux droits par défaut (surlignés).` : "Droits par défaut."}
          actions={isDG && changed > 0 && <Button size="sm" variant="outline" onClick={() => run(resetRolePermissions, { role: current })}>{sub ? "Reprendre les droits du parent" : "Rétablir les droits par défaut"}</Button>}
        >
          {isDG&&<DelegationPanel role={current}/> }
          {isDG && current !== "dg" && <Button size="sm" variant="outline" onClick={() => {
            if (window.confirm(`Autoriser le profil ${roleLabel(current)} à encaisser et masquer les chiffres de tous les modules ainsi que les salaires pour ce profil ?`))
              run(setRolePermission, {role: current, module: "encaissement", letters: "rc", hideFigures: true});
          }}>Encaisser sans chiffres</Button>}
          <div className="custom-scrollbar overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-theme-xs text-gray-500 dark:border-gray-800">
                  <th className="py-2 pe-3 text-start">Module</th>
                  {ACTIONS.map((a) => (
                    <th key={a} className={cn("px-2 py-2 text-center", a === "figures" && "text-tertiary-700 dark:text-tertiary-300")} title={a === "figures" ? "Voir les chiffres du cabinet dans ce module" : undefined}>
                      {ACTION_LABELS[a]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {MODULES.map((m) => {
                  const mod = letters(current, m) !== defaultLetters(current, m);
                  const locked = current === "dg";
                  return (
                    <tr key={m} className={mod ? "bg-warning-25 dark:bg-warning-500/5" : ""}>
                      <td className="py-1.5 pe-3 text-gray-800 dark:text-white/90">{MODULE_LABELS[m]}{m === "encaissement" && <small className="block text-gray-500">Création seule pour encaisser. Laissez Chiffres décoché dans Caisse et finances pour masquer le journal.</small>}</td>
                      {ACTIONS.map((a) => {
                        // « Chiffres » n'a de sens que dans les modules chiffrés.
                        if ((m === "encaissement" && a !== "create") || (a === "figures" && !FIGURE_MODULES[m])) return <td key={a} className="px-1 py-1 text-center text-gray-300 dark:text-gray-700" aria-hidden>·</td>;
                        const on = letters(current, m).includes(ACTION_LETTER[a]);
                        return (
                          <td key={a} className="px-1 py-1 text-center">
                            <button
                              type="button"
                              disabled={!isDG || locked}
                              onClick={() => toggle(m, a)}
                              aria-pressed={on}
                              aria-label={`${ACTION_LABELS[a]} — ${MODULE_LABELS[m]}`}
                              title={a === "figures" ? FIGURE_MODULES[m] : undefined}
                              className={cn(
                                "cliva-press mx-auto flex size-7 items-center justify-center rounded-full text-theme-xs font-semibold transition",
                                on ? (a === "figures" ? "bg-linear-to-br from-tertiary-500 to-tertiary-600 text-white shadow-theme-xs" : "bg-linear-to-br from-brand-500 to-brand-600 text-white shadow-theme-xs") : "border border-gray-200 text-gray-300 hover:border-brand-300 dark:border-gray-700 dark:text-gray-600",
                                (!isDG || locked) && "cursor-not-allowed opacity-70",
                              )}
                            >
                              {on ? "✓" : "–"}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="space-y-1 text-theme-xs text-gray-500">
            <p>Retirer la lecture retire tous les droits du module ; accorder une action donne aussi la lecture.</p>
            <p>
              <strong className="text-gray-700 dark:text-gray-300">Chiffres</strong> : voir les chiffres du cabinet dans le module. Sans cette case, la personne entre le stock, fait un devis ou encaisse, mais ne voit ni les ventes des autres, ni les totaux, ni les coûts d&apos;achat, marges et soldes. Survolez une case pour le détail.
            </p>
          </div>
        </ComponentCard>
        <div className="space-y-4">
          <ComponentCard title={sub ? "Nom et mission du sous-rôle" : "Nom et mission du rôle"}>
            <TextField label="Nom affiché" value={lab.label} onChange={(x) => setLab({ ...lab, label: x })} disabled={!isDG} />
            <TextField label="Description" value={lab.description} onChange={(x) => setLab({ ...lab, description: x })} disabled={!isDG} />
            {isDG && (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => run(setRoleLabel, { role: current, ...lab })}>Enregistrer</Button>
                {sub && <Button size="sm" variant="outline" onClick={() => setRemoving(true)}>Supprimer le sous-rôle</Button>}
              </div>
            )}
          </ComponentCard>
          <ComponentCard title={`Membres (${members.length})`} desc="Changez le rôle d'une personne avec la liste à droite de son nom.">
            <ul className="space-y-2">
              {db.users.filter((u) => u.active).map((u) => (
                <li key={u.id} className={cn("flex items-center justify-between gap-2 rounded-xl px-2 py-1.5", u.roleId === current ? "bg-brand-25 dark:bg-brand-500/10" : "")}>
                  <span className="min-w-0">
                    <span className="block truncate text-sm text-gray-800 dark:text-white/90">{u.name}</span>
                    <span className="block truncate text-[11px] text-gray-500">{roleLabel(u.roleId)}</span>
                  </span>
                  {isDG && (
                    <select aria-label={`Rôle de ${u.name}`} value={u.roleId} onChange={(e) => run(setUserRole, { userId: u.id, roleId: e.target.value as RoleId })} className="h-8 max-w-40 rounded-full border border-gray-200 bg-white px-2 text-theme-xs dark:border-gray-700 dark:bg-gray-900">
                      {allRoles.map((r) => <option key={r} value={r}>{isSubRole(r) ? `↳ ${roleLabel(r)}` : roleLabel(r)}</option>)}
                    </select>
                  )}
                </li>
              ))}
            </ul>
          </ComponentCard>
        </div>
      </div>
      <RolePagesCard role={current} />

      <Modal isOpen={creating} onClose={() => setCreating(false)} className="max-w-lg p-6">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">Créer un sous-rôle</h3>
        <p className="mt-1 text-sm text-gray-500">Partez d&apos;un rôle existant : le sous-rôle en reprend les droits, puis vous retirez ou ajoutez des cases. Exemple : « Assistant pharmacie » à partir d&apos;Assistant technique, qui entre le stock et fait des devis sans voir les chiffres.</p>
        <div className="mt-4 space-y-3">
          <SelectField label="À partir du rôle" value={draft.parent} onChange={(x) => setDraft({ ...draft, parent: x as CoreRoleId })} options={SUBROLE_PARENTS.map((r) => ({ value: r, label: roleLabel(r) }))} />
          <TextField label="Nom du sous-rôle" required value={draft.label} onChange={(x) => setDraft({ ...draft, label: x })} placeholder="Ex. Assistant pharmacie" />
          <TextField label="Mission (facultatif)" value={draft.description} onChange={(x) => setDraft({ ...draft, description: x })} placeholder="Ex. Entrées en stock, ventes et devis, sans les chiffres" />
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button size="sm" variant="outline" onClick={() => setCreating(false)}>Annuler</Button>
          <Button size="sm" disabled={!draft.label.trim()} onClick={create}>Créer</Button>
        </div>
      </Modal>
      <ConfirmDialog
        isOpen={removing}
        onClose={() => setRemoving(false)}
        tone="danger"
        title="Supprimer le sous-rôle"
        confirmLabel="Supprimer"
        message={members.length ? `${members.length} personne(s) ont encore ce sous-rôle : attribuez-leur un autre rôle d'abord.` : `Le sous-rôle « ${sub?.label ?? ""} » sera supprimé. Ses réglages de droits sont perdus.`}
        onConfirm={() => {
          const r = run(deleteSubRole, { id: current });
          if (r.ok) setRole(sub?.parent ?? "assistant");
          return r.ok;
        }}
      />
    </div>
  );
}
