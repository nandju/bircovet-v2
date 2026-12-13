"use client";

import { waText } from "@/lib/humanText";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { userName } from "@/lib/calc";
import { formatDate, formatDateTime, formatXOF, uid } from "@/lib/format";
import { waNumber } from "@/lib/followup";
import { logTrainingCampaign, saveSessionResources } from "@/lib/services/trainingsService";
import { MESSAGE_VARS, activeParticipants, fillTemplate, firstNames, participantBalance } from "@/lib/trainings";
import type { Participant, TrainingContact, TrainingResource, TrainingSession } from "@/lib/types";
import { cn } from "@/utils";
import { useMemo, useState } from "react";

const WHEN: Record<TrainingResource["when"], string> = { avant: "Avant la formation", pendant: "Pendant", apres: "Après la formation" };

/** Ressources à partager : supports, enregistrements, dossier Drive, attestations… */
export function TrainingResources({ s }: { s: TrainingSession }) {
  const { run, can } = useDemo();
  const editable = can("formations", "update") || can("formations", "create");
  const [list, setList] = useState<TrainingResource[]>(s.resources ?? []);
  const dirty = JSON.stringify(list) !== JSON.stringify(s.resources ?? []);
  const set = (i: number, patch: Partial<TrainingResource>) => setList(list.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  return (
    <ComponentCard title="Ressources à partager" desc="Liens vers vos supports (Google Drive, YouTube, PDF en ligne…). Ils s'insèrent dans les messages groupés avec {ressources}. Vérifiez que le partage du lien est ouvert aux participants.">
      <div className="space-y-2">
        {list.map((r, i) => (
          <div key={r.id || i} className="grid grid-cols-1 gap-2 rounded-xl border border-gray-100 p-2 sm:grid-cols-12 dark:border-gray-800">
            <input aria-label="Titre" className="h-10 rounded-lg border border-gray-300 bg-transparent px-3 text-sm sm:col-span-4 dark:border-gray-700" placeholder="Ex. : Support de cours (PDF)" value={r.title} disabled={!editable} onChange={(e) => set(i, { title: e.target.value })} />
            <input aria-label="Lien" className="h-10 rounded-lg border border-gray-300 bg-transparent px-3 text-sm sm:col-span-5 dark:border-gray-700" placeholder="https://drive.google.com/…" value={r.url} disabled={!editable} onChange={(e) => set(i, { url: e.target.value })} />
            <select aria-label="Quand" className="h-10 rounded-lg border border-gray-300 bg-transparent px-2 text-sm sm:col-span-2 dark:border-gray-700" value={r.when} disabled={!editable} onChange={(e) => set(i, { when: e.target.value as TrainingResource["when"] })}>
              {(Object.keys(WHEN) as TrainingResource["when"][]).map((k) => <option key={k} value={k}>{WHEN[k]}</option>)}
            </select>
            <span className="flex items-center justify-end gap-1 sm:col-span-1">
              {/^https:\/\//.test(r.url) && <a href={r.url} target="_blank" rel="noreferrer" className="px-1 text-theme-xs text-brand-600 hover:underline">Ouvrir</a>}
              {editable && <button type="button" aria-label="Retirer" className="px-2 text-gray-400 hover:text-error-600" onClick={() => setList(list.filter((_, k) => k !== i))}>✕</button>}
            </span>
          </div>
        ))}
        {!list.length && <p className="text-sm text-gray-500">Aucune ressource.</p>}
        {editable && (
          <div className="flex gap-2">
            <Button size="xs" variant="outline" onClick={() => setList([...list, { id: uid("res"), title: "", url: "", when: "apres" }])}>Ajouter une ressource</Button>
            {dirty && <Button size="xs" onClick={() => run(saveSessionResources, { sessionId: s.id, resources: list })}>Enregistrer</Button>}
          </div>
        )}
      </div>
    </ComponentCard>
  );
}

type Audience = "tous" | "confirmes" | "preinscrits" | "soldes" | "non_soldes" | "presents" | "absents";
const AUDIENCES: Record<Audience, string> = {
  tous: "Tous les inscrits",
  confirmes: "Confirmés",
  preinscrits: "Pré-inscrits (pas encore payé)",
  soldes: "Ceux qui ont soldé",
  non_soldes: "Ceux qui n'ont pas soldé (relance)",
  presents: "Présents (au moins un jour)",
  absents: "Absents",
};
const TEMPLATES: { label: string; audience: Audience; text: string }[] = [
  { label: "Remerciements et ressources", audience: "presents", text: "Bonjour {prenom},\n\nMerci d'avoir participé à « {formation} ». Comme promis, voici les ressources :\n{ressources}\n\nN'hésitez pas à nous écrire pour toute question.\n{clinique}" },
  { label: "Rappel de paiement", audience: "non_soldes", text: "Bonjour {prenom},\n\nPour finaliser votre inscription à « {formation} » ({date}, {lieu}), il reste {reste} à régler sur {montant}. Vous pouvez payer par Mobile Money ou à la clinique, en précisant le nom de la formation.\n\nMerci !\n{clinique}" },
  { label: "Rappel de la date", audience: "confirmes", text: "Bonjour {prenom},\n\nRappel : « {formation} » a lieu le {date} ({lieu}). À très bientôt !\n{ressources}\n{clinique}" },
  { label: "Confirmer une pré-inscription", audience: "preinscrits", text: "Bonjour {prenom},\n\nNous avons bien reçu votre inscription à « {formation} » ({date}). Pour la confirmer, merci de régler {montant} par Mobile Money ou à la clinique, en précisant le nom de la formation.\n{clinique}" },
];

/**
 * Message groupé personnalisé : chaque destinataire reçoit son message (prénom, reste à payer, ressources).
 * Envoi un par un via WhatsApp ou e-mail depuis le téléphone ou l'ordinateur ; Cliva trace l'envoi.
 */
export function TrainingMessages({ s }: { s: TrainingSession }) {
  const { db, run, can } = useDemo();
  const editable = can("formations", "update") || can("formations", "create");
  const [aud, setAud] = useState<Audience>("tous");
  const [onlyConsent, setOnlyConsent] = useState(false);
  const [channel, setChannel] = useState<TrainingContact["channel"]>("whatsapp");
  const [res, setRes] = useState<string[]>((s.resources ?? []).filter((r) => r.when === "apres").map((r) => r.id));
  const [tpl, setTpl] = useState(TEMPLATES[0]!.text);
  const [opened, setOpened] = useState<string[]>([]);
  const dates = s.endDate !== s.startDate ? `du ${formatDate(s.startDate)} au ${formatDate(s.endDate)}` : formatDate(s.startDate);
  const resText = (s.resources ?? []).filter((r) => res.includes(r.id)).map((r) => `• ${r.title} : ${r.url}`).join("\n");
  const recipients = useMemo(() => {
    return activeParticipants(s).filter((p) => {
      if (onlyConsent && p.consent !== true) return false;
      const b = participantBalance(db, s, p);
      const present = Object.values(p.attendance).some(Boolean);
      switch (aud) {
        case "confirmes": return p.status !== "preinscrit";
        case "preinscrits": return p.status === "preinscrit";
        case "soldes": return b.rest === 0;
        case "non_soldes": return b.rest > 0;
        case "presents": return present;
        case "absents": return !present;
        default: return true;
      }
    });
  }, [db, s, aud, onlyConsent]);
  const msgOf = (p: Participant) => {
    const b = participantBalance(db, s, p);
    return fillTemplate(tpl, { nom: p.name, prenom: firstNames(p.name), formation: s.title, date: dates, lieu: s.location, montant: formatXOF(b.due), paye: formatXOF(b.paid), reste: formatXOF(b.rest), ressources: resText, formulaire: s.formUrl ?? "", clinique: db.settings.clinicName || "" }).replace(/\n{3,}/g, "\n\n").trim();
  };
  const linkOf = (p: Participant) => {
    const m = msgOf(p);
    if (channel === "email") return p.email ? `mailto:${p.email}?subject=${encodeURIComponent(s.title)}&body=${encodeURIComponent(m)}` : "";
    if (channel === "sms") return p.phone ? `sms:${p.phone.replace(/\s/g, "")}?body=${encodeURIComponent(m)}` : "";
    const n = p.phone ? waNumber("+225", p.phone) : "";
    return n ? `https://wa.me/${n}?text=${waText(m)}` : "";
  };
  const reachable = recipients.filter((p) => linkOf(p));
  const copyAll = () => void navigator.clipboard?.writeText(recipients.map((p) => `— ${p.name} (${p.phone || p.email || "sans contact"})\n${msgOf(p)}`).join("\n\n"));
  const log = (ids: string[]) => run(logTrainingCampaign, { sessionId: s.id, audience: AUDIENCES[aud], template: tpl, recipients: ids, channel }).ok && setOpened([]);
  return (
    <div className="space-y-4">
      <ComponentCard title="Message groupé personnalisé" desc="Choisissez les destinataires et le message : chacun reçoit son prénom, son reste à payer et les liens. Les messages partent depuis votre WhatsApp ou votre messagerie, un par un : Cliva ne les envoie pas à votre place.">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <select aria-label="Destinataires" className="h-10 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" value={aud} onChange={(e) => setAud(e.target.value as Audience)}>
                {(Object.keys(AUDIENCES) as Audience[]).map((k) => <option key={k} value={k}>{AUDIENCES[k]}</option>)}
              </select>
              <select aria-label="Canal" className="h-10 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700" value={channel} onChange={(e) => setChannel(e.target.value as TrainingContact["channel"])}>
                <option value="whatsapp">WhatsApp</option>
                <option value="email">E-mail</option>
                <option value="sms">SMS</option>
              </select>
              <label className="flex items-center gap-1.5 text-theme-sm"><input type="checkbox" checked={onlyConsent} onChange={(e) => setOnlyConsent(e.target.checked)} /> Seulement ceux qui acceptent les messages</label>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <span className="text-theme-xs text-gray-500">Modèles :</span>
              {TEMPLATES.map((t) => <button key={t.label} type="button" className="rounded-full border border-gray-200 px-2 py-0.5 text-theme-xs hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-white/5" onClick={() => { setTpl(t.text); setAud(t.audience); }}>{t.label}</button>)}
            </div>
            <textarea aria-label="Message" className="h-56 w-full rounded-lg border border-gray-300 bg-transparent p-3 text-sm dark:border-gray-700" value={tpl} onChange={(e) => setTpl(e.target.value)} />
            <p className="flex flex-wrap gap-1 text-theme-xs text-gray-500">
              {MESSAGE_VARS.map((v) => <button key={v.key} type="button" title={v.label} className="rounded bg-gray-100 px-1.5 py-0.5 font-mono hover:bg-gray-200 dark:bg-white/10" onClick={() => setTpl(tpl + v.key)}>{v.key}</button>)}
            </p>
            {(s.resources ?? []).length > 0 && (
              <div>
                <p className="mb-1 text-theme-sm font-medium">Ressources insérées avec {"{ressources}"}</p>
                {(s.resources ?? []).map((r) => (
                  <label key={r.id} className="flex items-center gap-2 text-theme-sm"><input type="checkbox" checked={res.includes(r.id)} onChange={(e) => setRes(e.target.checked ? [...res, r.id] : res.filter((x) => x !== r.id))} /> {r.title} <span className="text-theme-xs text-gray-500">({WHEN[r.when].toLowerCase()})</span></label>
                ))}
              </div>
            )}
          </div>
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-theme-sm"><strong>{recipients.length}</strong> destinataire(s){reachable.length < recipients.length ? ` · ${recipients.length - reachable.length} sans ${channel === "email" ? "e-mail" : "numéro"}` : ""}</p>
              <span className="flex gap-2">
                <Button size="xs" variant="outline" onClick={copyAll} disabled={!recipients.length}>Copier tous les messages</Button>
                {editable && <Button size="xs" disabled={!recipients.length} onClick={() => log((opened.length ? recipients.filter((p) => opened.includes(p.id)) : recipients).map((p) => p.id))}>Noter l&apos;envoi{opened.length ? ` (${opened.length})` : ""}</Button>}
              </span>
            </div>
            <ul className="custom-scrollbar max-h-[30rem] space-y-2 overflow-y-auto pe-1">
              {recipients.map((p) => {
                const link = linkOf(p);
                return (
                  <li key={p.id} className="rounded-xl border border-gray-100 p-3 dark:border-gray-800">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="text-theme-sm font-medium">{p.name} <span className="font-normal text-gray-500">{channel === "email" ? p.email : p.phone}</span></span>
                      {link ? (
                        <a href={link} target="_blank" rel="noreferrer" onClick={() => setOpened((o) => (o.includes(p.id) ? o : [...o, p.id]))} className={cn("rounded-lg px-2.5 py-1 text-theme-xs font-medium", opened.includes(p.id) ? "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-300" : "bg-brand-500 text-white hover:bg-brand-600")}>
                          {opened.includes(p.id) ? "Ouvert ✓" : channel === "email" ? "Ouvrir l'e-mail" : channel === "sms" ? "Ouvrir le SMS" : "Ouvrir WhatsApp"}
                        </a>
                      ) : (
                        <span className="text-theme-xs text-warning-700">pas de {channel === "email" ? "e-mail" : "numéro"}</span>
                      )}
                    </div>
                    <p className="line-clamp-4 whitespace-pre-line text-theme-xs text-gray-600 dark:text-gray-400">{msgOf(p)}</p>
                  </li>
                );
              })}
              {!recipients.length && <li className="text-sm text-gray-500">Personne dans ce groupe.</li>}
            </ul>
          </div>
        </div>
      </ComponentCard>
      {(s.campaigns ?? []).length > 0 && (
        <ComponentCard title="Messages déjà envoyés">
          <ul className="divide-y divide-gray-100 text-sm dark:divide-gray-800">
            {(s.campaigns ?? []).map((c) => (
              <li key={c.id} className="py-2">
                <strong>{c.audience}</strong> · {c.recipients.length} destinataire(s) · {formatDateTime(c.date)} · {userName(db, c.byId)}
                <span className="line-clamp-2 block text-theme-xs whitespace-pre-line text-gray-500">{c.template}</span>
              </li>
            ))}
          </ul>
        </ComponentCard>
      )}
    </div>
  );
}
