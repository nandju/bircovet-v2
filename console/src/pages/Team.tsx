import { useState } from "react";
import { useConsole } from "../ctx";
import { ACTION_LABEL, can, RIGHTS_TABLE, ROLE_LABEL, saveMember, type Action } from "../store";
import type { Member, MemberRole } from "../types";
import { Badge, Btn, Card, Field, inputCls, Modal, Table, fdate } from "../ui";

export default function Team() {
  const { db, me, act } = useConsole();
  const [edit, setEdit] = useState<Member | null>(null);
  const roles = Object.keys(ROLE_LABEL) as MemberRole[];
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Équipe et accès</h1>
          <p className="text-sm text-gray-500">Qui peut entrer dans la console, et pour faire quoi. Aucun de ces comptes n&apos;a accès aux dossiers des cliniques.</p>
        </div>
        {can(me, "equipe") && <Btn onClick={() => setEdit({ id: "", name: "", email: "", role: "assistant_paiements", active: true, createdAt: "" })}>Donner un accès</Btn>}
      </div>
      <Card>
        <Table
          rows={db.members}
          cols={[
            { h: "Nom", r: (m) => <span><span className="block font-medium">{m.name}</span><span className="text-xs text-gray-500">{m.email}</span></span> },
            { h: "Rôle", r: (m) => ROLE_LABEL[m.role] },
            { h: "État", r: (m) => <Badge tone={m.active ? "green" : "gray"}>{m.active ? "Actif" : "Désactivé"}</Badge> },
            { h: "Depuis", r: (m) => fdate(m.createdAt) },
            { h: "", r: (m) => can(me, "equipe") && <Btn small kind="outline" onClick={() => setEdit(m)}>Modifier</Btn> },
          ]}
        />
      </Card>
      <Card title="Ce que chaque rôle peut faire">
        <Table
          rows={Object.keys(ACTION_LABEL) as Action[]}
          cols={[{ h: "Action", r: (a) => ACTION_LABEL[a] }, ...roles.map((r) => ({ h: ROLE_LABEL[r], r: (a: Action) => (RIGHTS_TABLE[r].includes(a) ? "✓" : "—") }))]}
        />
      </Card>
      {edit && (
        <Modal title={edit.id ? `Accès de ${edit.name}` : "Donner un accès"} onClose={() => setEdit(null)} footer={<><Btn kind="outline" onClick={() => setEdit(null)}>Annuler</Btn><Btn onClick={() => void act(() => saveMember(db, me, edit)).then((ok) => ok && setEdit(null))}>Enregistrer</Btn></>}>
          <Field label="Nom"><input className={inputCls} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
          <Field label="E-mail" hint="En production : l'invitation part à cette adresse, la double authentification est obligatoire."><input className={inputCls} value={edit.email} onChange={(e) => setEdit({ ...edit, email: e.target.value })} /></Field>
          <Field label="Rôle"><select className={inputCls} value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value as MemberRole })}>{roles.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} /> Accès actif</label>
        </Modal>
      )}
    </>
  );
}
