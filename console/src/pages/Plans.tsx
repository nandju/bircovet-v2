import { useState } from "react";
import { FEATURES } from "../../../src/lib/licence";
import { useConsole } from "../ctx";
import { can, discountOn, lifeOnly, planCompare, savePlan, today } from "../store";
import type { Plan } from "../types";
import { Badge, Btn, Card, Field, fcfa, fdate, inputCls, Modal, Table } from "../ui";

export default function Plans() {
  const { db, me, act, go } = useConsole();
  const t = today();
  const [edit, setEdit] = useState<Plan | null>(null);
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Formules</h1>
          <p className="text-sm text-gray-500">Ce que chaque abonnement active dans Cliva. Montants de la grille tarifaire, à ajuster ici. Au-delà des utilisateurs inclus, chaque utilisateur supplémentaire est facturé au prix indiqué, par mois.</p>
        </div>
        {can(me, "formules") && <Btn onClick={() => setEdit({ id: "", name: "", licencePrice: 0, subscription: 0, period: "mensuel", features: [], maxUsers: 3, maxSites: 1, extraUserPrice: 10000 })}>Nouvelle formule</Btn>}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {db.plans.map((p) => (
          <Card key={p.id} title={p.name} actions={can(me, "formules") && <Btn small kind="outline" onClick={() => setEdit(p)}>Modifier</Btn>}>
            <p className="text-2xl font-semibold">{fcfa(p.subscription)}<span className="text-sm font-normal text-gray-500"> / {p.period === "annuel" ? "an" : "mois"}</span></p>
            <p className="text-sm text-gray-500">{p.maxUsers || "∞"} utilisateur(s) inclus · {p.maxSites || "∞"} site(s) · installation et formation : {fcfa(p.licencePrice)}</p>
            <p className="text-sm text-gray-500">{p.maxUsers ? `Utilisateur supplémentaire : ${fcfa(p.extraUserPrice ?? 10000)} / mois` : "Utilisateurs illimités"}</p>
            <p className="mt-1 text-xs text-gray-500">{db.clinics.filter((c) => c.planId === p.id && c.status === "actif").length} clinique(s) abonnée(s)</p>
            <div className="mt-3 flex flex-wrap gap-1">{FEATURES.map((f) => <Badge key={f.key} tone={p.features.includes(f.key) ? "green" : "gray"}>{p.features.includes(f.key) ? "✓ " : ""}{f.label}</Badge>)}</div>
          </Card>
        ))}
      </div>
      <div className="space-y-4" data-testid="plan-compare">
        <div><h2 className="text-lg font-semibold text-ink">Qui paie quoi, formule par formule</h2><p className="text-sm text-gray-500">Les cliniques qui ont le même abonnement, avec la remise de chacune. Prix ramenés au mois.</p></div>
        {db.plans.map((p) => {
          const rows = db.clinics.filter((c) => c.planId === p.id && (c.status === "actif" || c.status === "suspendu") && !lifeOnly(c)).map((c) => ({ c, x: planCompare(db, c, t) })).sort((a, b) => b.x.pct - a.x.pct);
          const lost = rows.reduce((s, r) => s + Math.max(0, r.x.off), 0);
          return (
            <Card key={p.id} title={p.name} actions={<span className="text-sm text-gray-600">{lost > 0 ? `Remises : ${fcfa(lost)} par mois` : "Aucune remise en cours"}</span>}>
              <Table rows={rows} empty="Aucune clinique abonnée à cette formule." onRow={(r) => go(`/cliniques/${r.c.id}`)} cols={[
                { h: "Clinique", r: ({ c }) => <span><span className="block font-medium">{c.name}</span>{!!c.extraUsers && <span className="block text-xs text-gray-500">avec {c.extraUsers} utilisateur(s) en plus</span>}{discountOn(c, t)?.reason && <span className="block text-xs text-gray-500">{c.discount!.reason}</span>}</span> },
                { h: "Prix normal", right: true, r: ({ x }) => fcfa(x.normal) },
                { h: "Remise", right: true, r: ({ c, x }) => <span>{x.off > 0 ? `− ${String(x.pct).replace(".", ",")} %` : x.off < 0 ? `+ ${fcfa(-x.off)}` : "aucune"}{discountOn(c, t) && <span className="block text-xs text-gray-500">{c.discount!.until ? `jusqu'au ${fdate(c.discount!.until)}` : "sans date de fin"}</span>}{x.agreed && <span className="block text-xs text-gray-500">prix convenu à part</span>}{x.given > 0 && <span className="block text-xs text-gray-500">{fcfa(x.given)} déjà accordés</span>}</span> },
                { h: "Paie", right: true, r: ({ x }) => <strong>{fcfa(x.pays)}</strong> },
              ]} />
            </Card>
          );
        })}
      </div>
      <p className="text-xs text-gray-500">Toujours inclus, quelle que soit la formule : patients, consultations, ordonnances, facturation, stock et caisse.</p>
      {edit && (
        <Modal wide title={edit.id ? `Formule ${edit.name}` : "Nouvelle formule"} onClose={() => setEdit(null)} footer={<><Btn kind="outline" onClick={() => setEdit(null)}>Annuler</Btn><Btn onClick={() => void act(() => savePlan(db, me, edit)).then((ok) => ok && setEdit(null))}>Enregistrer</Btn></>}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Nom"><input className={inputCls} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="Installation et formation (F, une fois)"><input type="number" min={0} className={inputCls} value={edit.licencePrice} onChange={(e) => setEdit({ ...edit, licencePrice: Number(e.target.value) })} /></Field>
            <Field label="Abonnement (F)"><input type="number" min={0} className={inputCls} value={edit.subscription} onChange={(e) => setEdit({ ...edit, subscription: Number(e.target.value) })} /></Field>
            <Field label="Période"><select className={inputCls} value={edit.period} onChange={(e) => setEdit({ ...edit, period: e.target.value as Plan["period"] })}><option value="mensuel">Mensuel</option><option value="annuel">Annuel</option></select></Field>
            <Field label="Utilisateurs (0 = illimité)"><input type="number" min={0} className={inputCls} value={edit.maxUsers} onChange={(e) => setEdit({ ...edit, maxUsers: Number(e.target.value) })} /></Field>
            <Field label="Sites (0 = illimité)"><input type="number" min={0} className={inputCls} value={edit.maxSites} onChange={(e) => setEdit({ ...edit, maxSites: Number(e.target.value) })} /></Field>
            <Field label="Utilisateur supplémentaire (F / mois)"><input type="number" min={0} className={inputCls} value={edit.extraUserPrice ?? 10000} disabled={!edit.maxUsers} onChange={(e) => setEdit({ ...edit, extraUserPrice: Number(e.target.value) })} /></Field>
          </div>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <label key={f.key} className="flex items-start gap-2 rounded-lg border border-gray-100 px-2.5 py-1.5 text-sm">
                <input type="checkbox" className="mt-1" checked={edit.features.includes(f.key)} onChange={(e) => setEdit({ ...edit, features: e.target.checked ? [...edit.features, f.key] : edit.features.filter((x) => x !== f.key) })} />
                <span><span className="font-medium">{f.label}</span><span className="block text-xs text-gray-500">{f.description}</span></span>
              </label>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}
