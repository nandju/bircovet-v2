import { useState } from "react";
import { useConsole } from "../ctx";
import { can, COVER_LABEL, cover, discountOn, licenceLeft, lifeOnly, planCompare, today } from "../store";
import { neverExpires } from "../../../src/lib/licence";
import type { Clinic } from "../types";
import { Badge, Btn, Card, Table, fcfa, fdate } from "../ui";
import ClinicModal from "./ClinicModal";

export const STATUS_LABEL: Record<Clinic["status"], string> = { prospect: "Prospect", actif: "Actif", suspendu: "Suspendu", resilie: "Résilié", interne: "Interne" };
export const coverTone = (s: string) => (s === "en_retard" ? "red" : s === "a_renouveler" ? "amber" : s === "a_jour" || s === "a_vie" ? "green" : "gray") as "red" | "amber" | "green" | "gray";

export default function Clinics() {
  const { db, me, go } = useConsole();
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<Clinic | null | "new">(null);
  const t = today();
  const rows = db.clinics.filter((c) => !q.trim() || `${c.name} ${c.city} ${c.code}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Cliniques</h1>
          <p className="text-sm text-gray-500">{db.clinics.length} cliniques · formule, abonnement, licence</p>
        </div>
        {can(me, "cliniques") && <Btn onClick={() => setEdit("new")}>Nouvelle clinique</Btn>}
      </div>
      <Card>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher une clinique, une ville…" aria-label="Chercher" className="mb-3 h-10 w-full max-w-sm rounded-lg border border-gray-300 px-3 text-sm" />
        <Table
          rows={rows}
          onRow={(c) => go(`/cliniques/${c.id}`)}
          cols={[
            { h: "Clinique", r: (c) => <span><span className="block font-medium">{c.name}</span><span className="text-xs text-gray-500">{c.code} · {c.city}</span></span> },
            { h: "Formule", r: (c) => db.plans.find((p) => p.id === c.planId)?.name ?? "—" },
            { h: "Statut", r: (c) => <Badge tone={c.status === "actif" ? "green" : c.status === "interne" ? "blue" : "gray"}>{STATUS_LABEL[c.status]}</Badge> },
            { h: "Abonnement", r: (c) => { const s = cover(c, t, db.graceDays); return c.status === "interne" ? "—" : <span><Badge tone={coverTone(s.state)}>{COVER_LABEL[s.state]}</Badge><span className="block text-xs text-gray-500">{s.state === "a_vie" ? "" : fdate(c.paidUntil)}</span></span>; } },
            { h: "Remise", r: (c) => { if (c.status === "interne" || lifeOnly(c)) return "—"; const x = planCompare(db, c, t); return x.off > 0 ? <span><span className="font-medium">− {String(x.pct).replace(".", ",")} %</span><span className="block text-xs text-gray-500">{fcfa(x.pays)} / mois{c.discount?.until && discountOn(c, t) ? `, jusqu'au ${fdate(c.discount.until)}` : ""}</span></span> : <span className="text-xs text-gray-400">aucune</span>; } },
            { h: "Licence due", right: true, r: (c) => fcfa(licenceLeft(db, c)) },
            { h: "Clé active", r: (c) => { const k = db.keys.find((x) => x.clinicId === c.id && !x.revokedAt); return k ? <span className="text-xs">{neverExpires(k.payload) ? "à vie" : `jusqu'au ${fdate(k.payload.expiresAt)}`}</span> : <span className="text-xs text-gray-400">aucune</span>; } },
          ]}
        />
      </Card>
      {edit && <ClinicModal clinic={edit === "new" ? null : edit} onClose={() => setEdit(null)} />}
    </>
  );
}
