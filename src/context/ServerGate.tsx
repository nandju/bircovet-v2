"use client";

/**
 * Premier écran d'un poste relié au serveur de la clinique, quand ce poste n'a encore aucune donnée :
 * on se connecte, puis les données de la clinique sont chargées depuis le serveur.
 */
import ForgotPassword from "@/components/auth/ForgotPassword";
import { LogoMark } from "@/icons";
import { useState } from "react";

export default function ServerGate({ url, onLogin, onLeave }: { url: string; onLogin: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>; onLeave: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return setError("Saisissez votre adresse e-mail et votre mot de passe.");
    setBusy(true);
    setError("");
    const r = await onLogin(email, password);
    setBusy(false);
    if (!r.ok) setError(r.error ?? "Connexion impossible.");
  };
  const field = "h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 text-sm text-gray-800 focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 focus:outline-hidden dark:border-gray-700 dark:text-white/90";
  if (forgot)
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4 dark:bg-gray-900">
        <div className="w-full max-w-md rounded-3xl border border-gray-200 bg-white p-6 shadow-cliva dark:border-gray-800 dark:bg-white/3">
          <LogoMark className="mb-3 size-10" />
          <ForgotPassword serverUrl={url} initialEmail={email} onBack={() => setForgot(false)} />
        </div>
      </div>
    );
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4 dark:bg-gray-900">
      <form onSubmit={submit} className="w-full max-w-md rounded-3xl border border-gray-200 bg-white p-6 shadow-cliva dark:border-gray-800 dark:bg-white/3" noValidate>
        <LogoMark className="size-10" />
        <h1 className="mt-3 text-lg font-semibold text-gray-900 dark:text-white">Connexion au serveur de la clinique</h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
          Serveur : <span className="font-medium break-all">{url}</span>. Les données de la clinique seront chargées sur ce poste après la connexion.
        </p>
        {error && <p role="alert" className="mt-3 rounded-lg border border-error-200 bg-error-25 px-3 py-2 text-sm text-error-700 dark:border-error-800 dark:bg-error-500/10 dark:text-error-300">{error}</p>}
        <label className="mt-4 block text-sm font-medium text-gray-700 dark:text-gray-300" htmlFor="srv-email">Adresse e-mail</label>
        <input id="srv-email" type="email" autoComplete="username" className={`mt-1 ${field}`} value={email} onChange={(e) => setEmail(e.target.value)} />
        <label className="mt-3 block text-sm font-medium text-gray-700 dark:text-gray-300" htmlFor="srv-pass">Mot de passe</label>
        <input id="srv-pass" type="password" autoComplete="current-password" className={`mt-1 ${field}`} value={password} onChange={(e) => setPassword(e.target.value)} />
        <p className="mt-2 flex flex-wrap justify-between gap-2 text-theme-xs text-gray-500 dark:text-gray-400">
          <span>Votre mot de passe vous est donné par le DG de la clinique.</span>
          <button type="button" onClick={() => setForgot(true)} className="font-medium text-brand-600 hover:underline dark:text-brand-400">Mot de passe oublié ?</button>
        </p>
        <button type="submit" disabled={busy} className="mt-4 h-11 w-full rounded-lg bg-brand-500 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-60">{busy ? "Connexion et chargement des données…" : "Se connecter"}</button>
        <button type="button" onClick={onLeave} className="mt-3 w-full text-center text-theme-xs text-gray-500 underline-offset-2 hover:underline dark:text-gray-400">Ne pas utiliser de serveur sur ce poste</button>
      </form>
    </div>
  );
}
