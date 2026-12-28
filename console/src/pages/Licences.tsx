import { useState } from "react";
import { FEATURES, licenceState, neverExpires } from "../../../src/lib/licence";
import { useConsole } from "../ctx";
import { can, revokeKey, today } from "../store";
import type { IssuedKey } from "../types";
import { Badge, Btn, Card, Field, inputCls, Modal, Table, fdate } from "../ui";
import IssueKeyModal from "./IssueKeyModal";

const STATE = { valide: ["Valide", "green"], a_renouveler: ["À renouveler", "amber"], tolerance: ["En tolérance", "red"], echue: ["Échue", "red"] } as const;

export default function Licences() {
  const { db, me, act, toast } = useConsole();
  const [issue, setIssue] = useState(false);
  const [revoke, setRevoke] = useState<IssuedKey | null>(null);
  const [reason, setReason] = useState("");
  const t = today();
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Clés de licence</h1>
          <p className="text-sm text-gray-500">Clés signées : Cliva les vérifie même sans Internet, personne ne peut les fabriquer ni les modifier.</p>
        </div>
        {can(me, "licences") && <Btn onClick={() => setIssue(true)}>Délivrer une clé</Btn>}
      </div>
      <Card>
        <Table
          rows={db.keys}
          empty="Aucune clé délivrée pour l'instant."
          cols={[
            { h: "Clé", r: (k) => <span><span className="block font-mono text-xs">{k.id}</span><span className="text-xs text-gray-500">délivrée le {fdate(k.issuedAt)}</span></span> },
            { h: "Clinique", r: (k) => db.clinics.find((c) => c.id === k.clinicId)?.name ?? k.payload.clinicName },
            { h: "Formule", r: (k) => <span>{k.payload.plan}<span className="block text-xs text-gray-500">{k.payload.features.length}/{FEATURES.length} fonctions · {k.payload.maxUsers || "∞"} util. · {k.payload.maxSites || "∞"} site(s)</span></span> },
            { h: "Jusqu'au", r: (k) => { if (k.revokedAt) return <Badge tone="gray">Révoquée</Badge>; if (neverExpires(k.payload)) return <Badge tone="green">À vie</Badge>; const s = licenceState(k.payload, t); return <span>{fdate(k.payload.expiresAt)} <Badge tone={STATE[s.state][1]}>{STATE[s.state][0]}</Badge></span>; } },
            { h: "", r: (k) => <span className="flex gap-1"><Btn small kind="outline" onClick={() => void navigator.clipboard?.writeText(k.key).then(() => toast("Clé copiée."))}>Copier</Btn>{!k.revokedAt && can(me, "revoquer") && <Btn small kind="danger" onClick={() => { setRevoke(k); setReason(""); }}>Révoquer</Btn>}</span> },
          ]}
        />
      </Card>
      {issue && <IssueKeyModal onClose={() => setIssue(false)} />}
      {revoke && (
        <Modal title={`Révoquer ${revoke.id}`} onClose={() => setRevoke(null)} footer={<><Btn kind="outline" onClick={() => setRevoke(null)}>Annuler</Btn><Btn kind="danger" onClick={() => void act(() => revokeKey(db, me, revoke.id, reason)).then((ok) => ok && setRevoke(null))}>Révoquer</Btn></>}>
          <p className="text-sm text-gray-600">Avec le serveur, la clinique apprend la révocation à sa prochaine synchronisation et revient au cœur de Cliva. Ses données restent consultables.</p>
          <Field label="Motif"><input className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex. clé envoyée par erreur, résiliation" /></Field>
        </Modal>
      )}
    </>
  );
}
