"use client";

/**
 * Mot de passe oublié (poste relié au serveur de la clinique).
 * 1. Sans code : la demande part chez le DG, qui crée un code à usage unique (30 minutes) et le donne à la personne.
 * 2. Avec un code (du DG, ou code de secours) : la personne choisit elle-même son nouveau mot de passe.
 * Aucun e-mail ni SMS n'est envoyé : aucun service extérieur ne voit les comptes de la clinique.
 */
import { serverFetch, ServerError } from "@/lib/serverClient";
import { cn } from "@/utils";
import { useState } from "react";

const field = "h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 text-sm text-gray-800 focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 focus:outline-hidden dark:border-gray-700 dark:text-white/90";
const label = "mt-3 block text-sm font-medium text-gray-700 dark:text-gray-300";

export default function ForgotPassword({ serverUrl, initialEmail = "", onBack }: { serverUrl?: string; initialEmail?: string; onBack: () => void }) {
  const [tab, setTab] = useState<"demande" | "code">("demande");
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const okEmail = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim());

  if (!serverUrl)
    return (
      <div className="space-y-3 text-sm text-gray-600 dark:text-gray-300">
        <h2 className="text-base font-semibold text-gray-900 dark:text-white">Mot de passe oublié</h2>
        <p>Ce poste n&apos;est pas relié à un serveur : il fonctionne avec les profils de démonstration, dont le mot de passe est affiché sous la liste des profils.</p>
        <p>Quand la clinique travaille avec son serveur, chaque personne a son propre mot de passe. En cas d&apos;oubli, le DG lui donne un code à usage unique ; le DG, lui, garde des codes de secours imprimés.</p>
        <button type="button" onClick={onBack} className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-400">← Retour à la connexion</button>
      </div>
    );

  const send = async () => {
    setBusy(true);
    setMsg(null);
    try {
      if (tab === "demande") {
        const r = await serverFetch<{ message: string }>({ url: serverUrl }, "/mot-de-passe-oublie", { method: "POST", body: { email: email.trim() } });
        setMsg({ ok: true, text: r.message });
      } else {
        const r = await serverFetch<{ message: string; codesSecoursRestants: number | null }>({ url: serverUrl }, "/reinitialiser", { method: "POST", body: { email: email.trim(), code, nouveau: pw } });
        setMsg({ ok: true, text: `${r.message}${r.codesSecoursRestants !== null ? ` Il vous reste ${r.codesSecoursRestants} code(s) de secours${r.codesSecoursRestants <= 2 ? " : générez-en de nouveaux dans Administration → Serveur et postes." : "."}` : ""}` });
        setCode("");
        setPw("");
        setPw2("");
      }
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ServerError || e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(false);
    }
  };
  const ready = okEmail && (tab === "demande" || (code.replace(/[^A-Za-z0-9]/g, "").length === 10 && pw.length >= 8 && pw === pw2));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (ready && !busy) void send();
      }}
      noValidate
    >
      <h2 className="text-base font-semibold text-gray-900 dark:text-white">Mot de passe oublié</h2>
      <div role="tablist" className="mt-3 flex gap-1 rounded-full bg-gray-100 p-1 dark:bg-white/5">
        {(["demande", "code"] as const).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => { setTab(k); setMsg(null); }} className={cn("flex-1 rounded-full px-3 py-1.5 text-theme-sm font-medium", tab === k ? "bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white" : "text-gray-500")}>
            {k === "demande" ? "Je n'ai pas de code" : "J'ai un code"}
          </button>
        ))}
      </div>
      <p className="mt-3 text-theme-sm text-gray-500 dark:text-gray-400">
        {tab === "demande"
          ? "Votre demande arrive chez le DG de la clinique. Il vous donnera un code (valable 30 minutes) de vive voix ou par message. Personne ne connaîtra votre nouveau mot de passe."
          : "Saisissez le code donné par le DG, ou l'un de vos codes de secours, puis choisissez votre nouveau mot de passe."}
      </p>
      {msg && <p role={msg.ok ? "status" : "alert"} className={cn("mt-3 rounded-lg px-3 py-2 text-sm", msg.ok ? "bg-success-50 text-success-700 dark:bg-success-500/10 dark:text-success-300" : "bg-error-50 text-error-700 dark:bg-error-500/10 dark:text-error-300")}>{msg.text}</p>}
      <label className={label} htmlFor="fp-email">Adresse e-mail</label>
      <input id="fp-email" type="email" autoComplete="username" className={`mt-1 ${field}`} value={email} onChange={(e) => setEmail(e.target.value)} />
      {tab === "code" && (
        <>
          <label className={label} htmlFor="fp-code">Code (10 caractères)</label>
          <input id="fp-code" autoComplete="one-time-code" placeholder="ABCDE-FGH23" className={`mt-1 ${field} font-mono tracking-widest uppercase`} value={code} onChange={(e) => setCode(e.target.value)} />
          <label className={label} htmlFor="fp-new">Nouveau mot de passe (8 caractères ou plus)</label>
          <input id="fp-new" type="password" autoComplete="new-password" className={`mt-1 ${field}`} value={pw} onChange={(e) => setPw(e.target.value)} />
          <label className={label} htmlFor="fp-new2">Confirmer le mot de passe</label>
          <input id="fp-new2" type="password" autoComplete="new-password" className={`mt-1 ${field}`} value={pw2} onChange={(e) => setPw2(e.target.value)} />
          {pw2 && pw !== pw2 && <p className="mt-1 text-theme-xs text-error-600">Les deux mots de passe sont différents.</p>}
        </>
      )}
      <button type="submit" disabled={!ready || busy} className="mt-4 h-11 w-full rounded-lg bg-brand-500 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-60">
        {busy ? "Envoi…" : tab === "demande" ? "Prévenir le DG" : "Changer mon mot de passe"}
      </button>
      <button type="button" onClick={onBack} className="mt-3 w-full text-center text-theme-sm font-medium text-brand-600 hover:underline dark:text-brand-400">← Retour à la connexion</button>
    </form>
  );
}
