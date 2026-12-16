"use client";

import { cleanPreReg, decodeLinkInfo, HERD_LIKE, PREREG_SPECIES, preRegMessage, waNumber, type PreRegAnimal, type PreRegLinkInfo, type PreRegRequest } from "@/lib/preRegistration";
import { useEffect, useState } from "react";

const field = "h-11 w-full rounded-xl border border-gray-300 bg-white px-3 text-[15px] text-gray-800 focus:border-[#0E1822] focus:outline-hidden";
const label = "mb-1 block text-sm font-medium text-gray-700";
const blank = (): PreRegAnimal => ({ species: "Chien", count: 1 });

/**
 * Formulaire public d'inscription (lien ou QR code de la clinique) : coordonnées, animaux, motif.
 * Rien n'est enregistré sur ce téléphone : la demande part vers la clinique, qui la valide.
 */
export default function PreRegForm() {
  const [info, setInfo] = useState<PreRegLinkInfo | null | undefined>(undefined);
  const [owner, setOwner] = useState({ name: "", phone: "", whatsapp: "", city: "", email: "" });
  const [animals, setAnimals] = useState<PreRegAnimal[]>([blank()]);
  const [reason, setReason] = useState("");
  const [urgent, setUrgent] = useState(false);
  const [date, setDate] = useState("");
  const [atHome, setAtHome] = useState(false);
  const [consent, setConsent] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<PreRegRequest | null>(null);
  useEffect(() => setInfo(decodeLinkInfo(new URLSearchParams(location.search).get("c"))), []);
  if (info === undefined) return null;
  if (info === null)
    return (
      <Shell>
        <h1 className="text-xl font-semibold text-[#0E1822]">Lien incomplet</h1>
        <p className="mt-2 text-sm text-gray-600">Ce lien d&apos;inscription n&apos;est pas complet. Demandez à la clinique de vous le renvoyer, ou scannez son QR code.</p>
      </Shell>
    );
  const setA = (i: number, p: Partial<PreRegAnimal>) => setAnimals((xs) => xs.map((a, j) => (j === i ? { ...a, ...p } : a)));
  const submit = () => {
    const r = cleanPreReg({ owner, animals, reason, urgent, preferredDate: date || undefined, atHome, consent }, new Date().toISOString());
    if (typeof r === "string") return setErr(r);
    setErr("");
    setDone(r);
  };
  if (done) {
    const msg = preRegMessage(done, info);
    return (
      <Shell clinic={info.clinic}>
        <h1 className="text-xl font-semibold text-[#0E1822]">Dernière étape : envoyez votre demande</h1>
        <p className="mt-2 text-sm text-gray-600">Appuyez sur le bouton : WhatsApp s&apos;ouvre avec votre message déjà écrit pour {info.clinic}. Il suffit de l&apos;envoyer. La clinique vous recontacte pour confirmer.</p>
        <a href={`https://wa.me/${waNumber(info.whatsapp)}?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener noreferrer" className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#25D366] text-[15px] font-semibold text-white" data-testid="prereg-send">
          Envoyer à {info.clinic} par WhatsApp
        </a>
        {done.urgent && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">Urgence : appelez aussi directement la clinique au {info.whatsapp}.</p>}
        <button type="button" onClick={() => setDone(null)} className="mt-4 text-sm text-[#0E1822] underline">Modifier ma demande</button>
      </Shell>
    );
  }
  return (
    <Shell clinic={info.clinic}>
      <h1 className="text-xl font-semibold text-[#0E1822]">Inscription — {info.clinic}</h1>
      <p className="mt-1 text-sm text-gray-600">Quelques informations pour gagner du temps à votre arrivée. Animal de compagnie ou élevage, c&apos;est le même formulaire.</p>

      <h2 className="mt-6 text-sm font-semibold uppercase tracking-wide text-gray-500">Vous</h2>
      <div className="mt-2 space-y-3">
        <div><label className={label} htmlFor="pr-name">Nom et prénom</label><input id="pr-name" className={field} value={owner.name} onChange={(e) => setOwner({ ...owner, name: e.target.value })} autoComplete="name" /></div>
        <div className="grid grid-cols-2 gap-2">
          <div><label className={label} htmlFor="pr-phone">Téléphone</label><input id="pr-phone" className={field} inputMode="tel" value={owner.phone} onChange={(e) => setOwner({ ...owner, phone: e.target.value })} autoComplete="tel" /></div>
          <div><label className={label} htmlFor="pr-city">Commune / quartier</label><input id="pr-city" className={field} value={owner.city} onChange={(e) => setOwner({ ...owner, city: e.target.value })} /></div>
        </div>
        <div><label className={label} htmlFor="pr-mail">E-mail (facultatif)</label><input id="pr-mail" className={field} inputMode="email" value={owner.email} onChange={(e) => setOwner({ ...owner, email: e.target.value })} /></div>
      </div>

      <h2 className="mt-6 text-sm font-semibold uppercase tracking-wide text-gray-500">Votre ou vos animaux</h2>
      <div className="mt-2 space-y-3">
        {animals.map((a, i) => (
          <div key={i} className="space-y-2 rounded-2xl border border-gray-200 p-3" data-testid="prereg-animal">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={label} htmlFor={`pr-sp-${i}`}>Espèce</label>
                <select id={`pr-sp-${i}`} className={field} value={a.species} onChange={(e) => setA(i, { species: e.target.value, count: HERD_LIKE.has(e.target.value) ? a.count : 1 })}>
                  {PREREG_SPECIES.map((x) => <option key={x}>{x}</option>)}
                </select>
              </div>
              {HERD_LIKE.has(a.species) ? (
                <div><label className={label} htmlFor={`pr-n-${i}`}>Nombre d&apos;animaux</label><input id={`pr-n-${i}`} className={field} inputMode="numeric" value={a.count ?? 1} onChange={(e) => setA(i, { count: Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1) })} /></div>
              ) : (
                <div><label className={label} htmlFor={`pr-nm-${i}`}>Nom de l&apos;animal</label><input id={`pr-nm-${i}`} className={field} value={a.name ?? ""} onChange={(e) => setA(i, { name: e.target.value })} /></div>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div><label className={label} htmlFor={`pr-age-${i}`}>Âge</label><input id={`pr-age-${i}`} className={field} placeholder="ex. 2 ans" value={a.age ?? ""} onChange={(e) => setA(i, { age: e.target.value })} /></div>
              <div>
                <label className={label} htmlFor={`pr-sex-${i}`}>Sexe</label>
                <select id={`pr-sex-${i}`} className={field} value={a.sex ?? ""} onChange={(e) => setA(i, { sex: (e.target.value || undefined) as PreRegAnimal["sex"] })}>
                  <option value="">—</option><option value="male">Mâle</option><option value="femelle">Femelle</option>
                </select>
              </div>
              <div><label className={label} htmlFor={`pr-br-${i}`}>Race</label><input id={`pr-br-${i}`} className={field} value={a.breed ?? ""} onChange={(e) => setA(i, { breed: e.target.value })} /></div>
            </div>
            {animals.length > 1 && <button type="button" onClick={() => setAnimals((xs) => xs.filter((_, j) => j !== i))} className="text-sm text-red-600">Retirer</button>}
          </div>
        ))}
        {animals.length < 10 && <button type="button" onClick={() => setAnimals((xs) => [...xs, blank()])} className="text-sm font-medium text-[#0E1822] underline">+ Ajouter un animal</button>}
      </div>

      <h2 className="mt-6 text-sm font-semibold uppercase tracking-wide text-gray-500">Motif</h2>
      <div className="mt-2 space-y-3">
        <textarea aria-label="Motif" rows={3} className={`${field} h-auto py-2`} placeholder="Ce qui ne va pas, ou ce que vous souhaitez (vaccin, visite de l'élevage…)" value={reason} onChange={(e) => setReason(e.target.value)} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} /> C&apos;est urgent</label>
        <div className="grid grid-cols-2 items-end gap-2">
          <div><label className={label} htmlFor="pr-date">Date souhaitée</label><input id="pr-date" type="date" className={field} value={date} onChange={(e) => setDate(e.target.value)} /></div>
          <label className="flex h-11 items-center gap-2 text-sm"><input type="checkbox" checked={atHome} onChange={(e) => setAtHome(e.target.checked)} /> À domicile / à la ferme</label>
        </div>
      </div>

      <label className="mt-5 flex items-start gap-2 text-sm text-gray-700"><input type="checkbox" className="mt-1" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> J&apos;accepte que {info.clinic} enregistre ces informations pour me recontacter et suivre mes animaux.</label>
      {err && <p className="mt-3 text-sm text-red-600" role="alert">{err}</p>}
      <button type="button" onClick={submit} className="mt-5 h-12 w-full rounded-xl bg-[#DEDF69] text-[15px] font-semibold text-[#0E1822]">Continuer</button>
      <p className="mt-3 text-center text-[11px] text-gray-500">Rien n&apos;est enregistré sur ce téléphone : votre demande est envoyée à la clinique, qui la valide.</p>
    </Shell>
  );
}

function Shell({ children, clinic }: { children: React.ReactNode; clinic?: string }) {
  return (
    <div className="min-h-screen bg-[#F0EAE5] px-4 py-6 sm:py-10">
      <div className="mx-auto w-full max-w-lg rounded-3xl bg-white p-5 shadow-xl sm:p-7" data-testid="prereg-form">
        {children}
        <p className="mt-6 text-center text-[11px] text-gray-400">{clinic ? `${clinic} · ` : ""}avec Cliva</p>
      </div>
    </div>
  );
}
