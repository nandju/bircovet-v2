import { useEffect, useState } from "react";
import { RATING_LABEL, type Rating } from "../../../src/lib/opening";
import { useConsole } from "../ctx";
import { entryLabel } from "../labels";
import { can, importFeedback, pullFeedback, ruleOf, setFeedbackStatus } from "../store";
import type { FeedbackRow } from "../types";
import { Badge, Btn, Card, cx, fdate, inputCls, Modal } from "../ui";
import { wa } from "./Openings";

const TONE: Record<Rating, "green" | "amber" | "red"> = { bien: "green", ameliorer: "amber", bloque: "red" };
const STATUS: Record<FeedbackRow["status"], string> = { nouveau: "Nouveau", en_cours: "En cours", traite: "Traité" };

/** Avis des cliniques sur les fonctions à l'essai, regroupés par fonction. */
export default function Feedback() {
  const { db, me, act, go } = useConsole();
  const [paste, setPaste] = useState(false);
  const [text, setText] = useState("");
  const [all, setAll] = useState(false);
  const write = can(me, "ouverture");
  useEffect(() => { void pullFeedback(db).then((d) => d && act(() => [d, "Avis reçus."])).catch(() => undefined); /* eslint-disable-next-line */ }, []);
  const list = (db.feedback ?? []).filter((f) => all || f.status !== "traite");
  const pilots = Object.keys(db.rules ?? {}).filter((id) => ruleOf(db, id).state === "pilote");
  const ids = [...new Set([...pilots, ...list.map((f) => f.entryId)])];
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-semibold text-ink">Avis des pilotes</h1><p className="text-sm text-gray-500">Ce que les cliniques disent des fonctions à l&apos;essai.</p></div>
        <div className="flex flex-wrap items-center gap-3"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />Voir aussi les avis traités</label>{write && <Btn onClick={() => setPaste(true)}>Coller un avis</Btn>}</div>
      </div>
      {!ids.length && <Card><p className="text-sm text-gray-600">Aucune fonction à l&apos;essai et aucun avis. Mettez une page « À l&apos;essai » pour quelques cliniques : elles verront un bouton « Donner mon avis ».</p><div className="mt-3"><Btn onClick={() => go("/ouverture")}>Choisir une page à tester</Btn></div></Card>}
      {ids.map((id) => {
        const rows = list.filter((f) => f.entryId === id), every = (db.feedback ?? []).filter((f) => f.entryId === id), r = ruleOf(db, id);
        return (
          <Card key={id} title={entryLabel(id)} actions={<span className="flex flex-wrap gap-1.5">{(Object.keys(RATING_LABEL) as Rating[]).map((k) => <Badge key={k} tone={TONE[k]}>{RATING_LABEL[k]} : {every.filter((f) => f.rating === k).length}</Badge>)}</span>}>
            <p className="mb-2 text-xs text-gray-500">{r.state === "pilote" ? `À l'essai chez : ${r.clinics?.map((x) => db.clinics.find((c) => c.id === x)?.name ?? x).join(", ")}` : "N'est plus à l'essai"}</p>
            {rows.length ? <ul className="divide-y divide-gray-100">{rows.map((f) => {
              const c = db.clinics.find((x) => x.id === f.clinicId);
              return (
                <li key={f.id} className="space-y-1.5 py-3 text-sm" data-testid="feedback-row">
                  <div className="flex flex-wrap items-center gap-2"><Badge tone={TONE[f.rating]}>{RATING_LABEL[f.rating]}</Badge><strong>{c?.name ?? f.clinicName}</strong><span className="text-xs text-gray-500">{f.role} · {fdate(f.at)} · {f.appVersion}</span></div>
                  {f.text && <p className="whitespace-pre-line text-gray-800">{f.text}</p>}
                  <div className="flex flex-wrap items-center gap-2">
                    <select aria-label="Suivi de l'avis" disabled={!write} value={f.status} onChange={(e) => void act(() => setFeedbackStatus(db, me, f.id, e.target.value as FeedbackRow["status"]))} className={inputCls} style={{ width: "auto" }}>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                    {c && <a className="text-sm text-brand-700 underline" target="_blank" rel="noopener noreferrer" href={wa(c, `Bonjour, merci pour votre avis sur « ${f.label} » dans Cliva. `)}>Répondre par WhatsApp</a>}
                  </div>
                </li>
              );
            })}</ul> : <p className="text-sm text-gray-500">Pas d&apos;avis en attente.</p>}
          </Card>
        );
      })}
      {paste && <Modal title="Coller un avis" onClose={() => setPaste(false)} footer={<><Btn kind="outline" onClick={() => setPaste(false)}>Annuler</Btn><Btn onClick={() => void act(() => importFeedback(db, me, text)).then((ok) => { if (ok) { setPaste(false); setText(""); } })}>Ajouter</Btn></>}><p className="text-sm text-gray-600">Sans serveur, la clinique vous envoie un code qui commence par CLIVA-AVIS. Collez le message entier.</p><textarea aria-label="Message reçu" rows={7} value={text} onChange={(e) => setText(e.target.value)} className={cx(inputCls, "h-40 py-2 font-mono text-xs")} /></Modal>}
    </>
  );
}
