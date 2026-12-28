import { useState } from "react";
import { FEATURES, type FeatureKey } from "../../../src/lib/licence";
import { useConsole } from "../ctx";
import { clinicUsers, featuresOf, issueKey, lifeOnly, today } from "../store";
import type { Clinic } from "../types";
import { Btn, Field, inputCls, Modal } from "../ui";

/** Délivrer une clé : formule et fonctions de la clinique, limites, échéance = fin de l'abonnement payé. */
export default function IssueKeyModal({ clinic, onClose }: { clinic?: Clinic; onClose: () => void }) {
  const { db, me, act, toast } = useConsole();
  const [clinicId, setClinicId] = useState(clinic?.id ?? db.clinics.find((c) => c.status === "actif")?.id ?? "");
  const c = db.clinics.find((x) => x.id === clinicId);
  const plan = db.plans.find((p) => p.id === c?.planId);
  const [features, setFeatures] = useState<FeatureKey[]>(() => (c ? featuresOf(db, c) : []));
  const [maxUsers, setMaxUsers] = useState(c ? clinicUsers(db, c) : plan?.maxUsers ?? 0);
  const [maxSites, setMaxSites] = useState(c?.maxSites ?? plan?.maxSites ?? 0);
  const [expiresAt, setExpiresAt] = useState(c?.paidUntil ?? today());
  const [key, setKey] = useState("");
  const pick = (id: string) => {
    const x = db.clinics.find((y) => y.id === id);
    const p = db.plans.find((y) => y.id === x?.planId);
    setClinicId(id);
    if (x) {
      setFeatures(featuresOf(db, x));
      setMaxUsers(clinicUsers(db, x));
      setMaxSites(x.maxSites ?? p?.maxSites ?? 0);
      setExpiresAt(x.paidUntil ?? today());
    }
  };
  const issue = () =>
    void act(async () => {
      const [next, msg, k] = await issueKey(db, me, { clinicId, features, maxUsers, maxSites, expiresAt, plan: plan?.name ?? "Sur mesure" });
      setKey(k);
      return [next, msg];
    });
  return (
    <Modal wide title="Délivrer une clé de licence" onClose={onClose} footer={key ? <Btn onClick={onClose}>Terminé</Btn> : <><Btn kind="outline" onClick={onClose}>Annuler</Btn><Btn onClick={issue} disabled={!c}>Signer et délivrer</Btn></>}>
      {key ? (
        <>
          <p className="text-sm text-gray-700">Envoyez cette clé à <strong>{c?.name}</strong>. Le DG la colle dans Cliva : Administration › Licence et abonnement.</p>
          <textarea readOnly value={key} rows={5} aria-label="Clé de licence" className="w-full rounded-lg border border-gray-200 bg-gray-50 p-2 font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
          <Btn kind="outline" onClick={() => void navigator.clipboard?.writeText(key).then(() => toast("Clé copiée."), () => toast("Copie impossible : sélectionnez la clé.", "err"))}>Copier la clé</Btn>
        </>
      ) : (
        <>
          <Field label="Clinique"><select className={inputCls} value={clinicId} onChange={(e) => pick(e.target.value)}>{db.clinics.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {c && lifeOnly(c) ? <Field label="Valable"><p className="h-10 content-center text-sm font-medium">À vie</p></Field> : <Field label="Valable jusqu'au" hint="Par défaut : fin de l'abonnement payé"><input type="date" className={inputCls} value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} /></Field>}
            <Field label="Utilisateurs (0 = illimité)"><input type="number" min={0} className={inputCls} value={maxUsers} onChange={(e) => setMaxUsers(Number(e.target.value))} /></Field>
            <Field label="Sites (0 = illimité)"><input type="number" min={0} className={inputCls} value={maxSites} onChange={(e) => setMaxSites(Number(e.target.value))} /></Field>
          </div>
          <p className="text-sm font-medium text-gray-700">Fonctions incluses ({plan?.name ?? "—"})</p>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <label key={f.key} className="flex items-center gap-2 rounded-lg border border-gray-100 px-2.5 py-1.5 text-sm">
                <input type="checkbox" disabled={!!c?.lifetime?.includes(f.key)} checked={features.includes(f.key)} onChange={(e) => setFeatures(e.target.checked ? [...features, f.key] : features.filter((x) => x !== f.key))} />
                {f.label}{c?.lifetime?.includes(f.key) ? " (à vie)" : ""}
              </label>
            ))}
          </div>
          <p className="text-xs text-gray-500">Le cœur de Cliva (patients, consultations, ordonnances, facturation, stock, caisse) est toujours inclus. Après l&apos;échéance et {db.graceDays} jours de tolérance, la clinique revient au cœur{c?.lifetime?.length ? " et à ses fonctions achetées à vie" : ""} : ses données restent consultables.</p>
        </>
      )}
    </Modal>
  );
}
