import { useState } from "react";
import { TRIAL_DAYS } from "../../../src/lib/demoAccess";
import { useConsole } from "../ctx";
import { approveTrial, can, importTrialRequests, refuseTrial, today } from "../store";
import type { Trial } from "../types";
import { Badge, Btn, Card, Field, inputCls, Modal, Table, fdate } from "../ui";

const DEMO_URL = "https://claude.ai/artifact/NCTvpzfra1yWUmkvqNC45j";

/** Demandes d'essai de la démo : le prospect demande, l'éditeur valide pour une durée, un code daté est délivré. */
export default function Trials() {
  const { db, me, act, toast } = useConsole();
  const [paste, setPaste] = useState(false);
  const [text, setText] = useState("");
  const [pick, setPick] = useState<Trial | null>(null);
  const [days, setDays] = useState(14);
  const [key, setKey] = useState("");
  const [refuse, setRefuse] = useState<Trial | null>(null);
  const [note, setNote] = useState("");
  const t = today();
  const trials = db.trials ?? [];
  const last = (x: Trial) => x.accesses[0];
  const msgFor = (x: Trial, k: string, until: string) =>
    `Bonjour ${x.request.name}, votre accès d'essai à Cliva est prêt, valable jusqu'au ${until.split("-").reverse().join("/")}.\n\n1. Ouvrez la démo : ${DEMO_URL}\n2. Onglet « J'ai un code d'accès », collez ce code :\n\n${k}\n\nBonne découverte !`;
  const waTo = (phone: string, m: string) => `https://wa.me/${phone.replace(/\D/g, "").replace(/^0/, "2250")}?text=${encodeURIComponent(m)}`;
  const counts = { att: trials.filter((x) => x.status === "en_attente").length, ok: trials.filter((x) => x.status === "valide" && last(x) && last(x)!.until >= t).length };
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Demandes d&apos;essai</h1>
          <p className="text-sm text-gray-500">La démo publique ne s&apos;ouvre qu&apos;avec un code. Collez la demande reçue (WhatsApp ou e-mail), validez pour une durée : le code s&apos;arrête seul à la date de fin.</p>
        </div>
        {can(me, "essais") && <Btn onClick={() => setPaste(true)}>Coller une demande</Btn>}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Card><p className="text-xs text-gray-500">En attente</p><p className="text-2xl font-semibold text-ink">{counts.att}</p></Card>
        <Card><p className="text-xs text-gray-500">Essais en cours</p><p className="text-2xl font-semibold text-ink">{counts.ok}</p></Card>
        <Card><p className="text-xs text-gray-500">Total des demandes</p><p className="text-2xl font-semibold text-ink">{trials.length}</p></Card>
      </div>
      <Card>
        <Table
          rows={trials}
          empty="Aucune demande pour l'instant. Les prospects remplissent le formulaire de la démo et vous envoient leur demande."
          cols={[
            { h: "Demandeur", r: (x) => <span><span className="block font-medium">{x.request.name}</span><span className="text-xs text-gray-500">{x.request.phone}{x.request.email ? ` · ${x.request.email}` : ""}</span></span> },
            { h: "Structure", r: (x) => <span>{x.request.org}<span className="block text-xs text-gray-500">{x.request.orgType}{x.request.city ? ` · ${x.request.city}` : ""}</span>{x.request.message && <span className="block max-w-64 text-xs text-gray-500">« {x.request.message} »</span>}</span> },
            { h: "Reçue", r: (x) => fdate(x.receivedAt) },
            {
              h: "État",
              r: (x) => {
                const a = last(x);
                if (x.status === "refuse") return <Badge tone="gray">Refusée</Badge>;
                if (x.status === "en_attente") return <Badge tone="amber">À valider</Badge>;
                return a && a.until >= t ? <span><Badge tone="green">Essai en cours</Badge><span className="block text-xs text-gray-500">jusqu&apos;au {fdate(a.until)}</span></span> : <span><Badge tone="red">Terminé</Badge><span className="block text-xs text-gray-500">le {a ? fdate(a.until) : "—"}</span></span>;
              },
            },
            {
              h: "",
              r: (x) =>
                can(me, "essais") ? (
                  <span className="flex flex-wrap gap-1">
                    {x.status !== "refuse" && <Btn small onClick={() => { setPick(x); setKey(""); setDays(14); }}>{x.status === "valide" ? "Prolonger" : "Valider"}</Btn>}
                    {x.status === "en_attente" && <Btn small kind="outline" onClick={() => { setRefuse(x); setNote(""); }}>Refuser</Btn>}
                    {last(x) && <Btn small kind="outline" onClick={() => void navigator.clipboard?.writeText(last(x)!.key).then(() => toast("Code copié."))}>Copier le code</Btn>}
                  </span>
                ) : null,
            },
          ]}
        />
      </Card>
      {paste && (
        <Modal title="Coller une demande d'essai" onClose={() => setPaste(false)} footer={<><Btn kind="outline" onClick={() => setPaste(false)}>Annuler</Btn><Btn onClick={() => void act(() => importTrialRequests(db, me, text)).then((ok) => ok && (setPaste(false), setText("")))}>Ajouter</Btn></>}>
          <p className="text-sm text-gray-600">Collez le message reçu : Cliva y trouve le code <span className="font-mono">CLIVA-ESSAI…</span> (plusieurs messages possibles).</p>
          <textarea aria-label="Message reçu" value={text} onChange={(e) => setText(e.target.value)} rows={8} className={`${inputCls} h-44 font-mono text-xs`} />
        </Modal>
      )}
      {pick && (
        <Modal
          wide
          title={`${pick.status === "valide" ? "Prolonger" : "Valider"} l'essai — ${pick.request.org}`}
          onClose={() => setPick(null)}
          footer={key ? <Btn onClick={() => setPick(null)}>Terminé</Btn> : <><Btn kind="outline" onClick={() => setPick(null)}>Annuler</Btn><Btn onClick={() => void act(async () => { const [next, msg, k] = await approveTrial(db, me, pick.request.id, days); setKey(k); return [next, msg]; })}>Délivrer le code ({days} jours)</Btn></>}
        >
          {key ? (
            <>
              <p className="text-sm text-gray-700">Envoyez ce message à <strong>{pick.request.name}</strong> :</p>
              <textarea readOnly aria-label="Message avec le code" rows={8} value={msgFor(pick, key, (db.trials ?? []).find((x) => x.request.id === pick.request.id)?.accesses[0]?.until ?? t)} className={`${inputCls} h-44 font-mono text-xs`} onFocus={(e) => e.currentTarget.select()} />
              <div className="flex flex-wrap gap-2">
                <a className="inline-flex h-9 items-center rounded-lg bg-[#25D366] px-3 text-sm font-medium text-white" target="_blank" rel="noopener noreferrer" href={waTo(pick.request.phone, msgFor(pick, key, (db.trials ?? []).find((x) => x.request.id === pick.request.id)?.accesses[0]?.until ?? t))}>Envoyer par WhatsApp</a>
                <Btn kind="outline" onClick={() => void navigator.clipboard?.writeText(key).then(() => toast("Code copié."))}>Copier le code seul</Btn>
              </div>
            </>
          ) : (
            <>
              <Field label="Durée de l'essai">
                <div className="flex flex-wrap gap-2">
                  {TRIAL_DAYS.map((d) => (
                    <button key={d} type="button" onClick={() => setDays(d)} className={`rounded-full border px-3 py-1.5 text-sm ${days === d ? "border-ink bg-ink text-white" : "border-gray-200"}`}>{d} jours</button>
                  ))}
                  <input type="number" min={1} max={365} aria-label="Autre durée" className={`${inputCls} w-24`} value={days} onChange={(e) => setDays(Number(e.target.value))} />
                </div>
              </Field>
              <p className="text-xs text-gray-500">Le code ouvre la démo jusqu&apos;à la date de fin, puis elle se referme d&apos;elle-même. Pour prolonger, délivrez un nouveau code.</p>
            </>
          )}
        </Modal>
      )}
      {refuse && (
        <Modal title={`Refuser la demande — ${refuse.request.org}`} onClose={() => setRefuse(null)} footer={<><Btn kind="outline" onClick={() => setRefuse(null)}>Annuler</Btn><Btn kind="danger" onClick={() => void act(() => refuseTrial(db, me, refuse.request.id, note)).then((ok) => ok && setRefuse(null))}>Refuser</Btn></>}>
          <Field label="Motif (facultatif, pour vous)"><input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        </Modal>
      )}
    </>
  );
}
