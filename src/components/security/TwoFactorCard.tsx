"use client";

import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import { apiMode, apiTwoFactorDisable, apiTwoFactorEnable, apiTwoFactorSetup, apiTwoFactorStatus, type TwoFactorStatus } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useEffect, useState } from "react";

/** Double authentification (facultative) — carte « Mon profil » : QR code, confirmation par un premier code, désactivation. */
export default function TwoFactorCard() {
  const [st, setSt] = useState<TwoFactorStatus | null>(null);
  const [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null);
  const [code, setCode] = useState("");
  const [pwd, setPwd] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const reload = () => apiTwoFactorStatus().then(setSt).catch(() => setSt(null));
  useEffect(() => {
    if (apiMode) void reload();
  }, []);
  if (!apiMode || !st) return null;

  const act = async (fn: () => Promise<unknown>, okText: string) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      setMsg({ ok: true, text: okText });
      setSetup(null);
      setCode("");
      setPwd("");
      await reload();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Opération impossible." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <ComponentCard
      title="Double authentification"
      desc="Un code à 6 chiffres demandé après le mot de passe (Google Authenticator, Microsoft Authenticator…). Facultative, sauf règle du DG ci-dessous."
    >
      {!st.configured && <p className="text-sm text-gray-500">Non configurée sur le serveur (clé de chiffrement absente).</p>}
      {st.configured && st.policy.from && !st.enabled && (
        <p className={`mb-3 rounded-lg px-3 py-2 text-theme-sm ${st.policy.mustEnable ? "bg-warning-50 text-warning-800 dark:bg-warning-500/10 dark:text-warning-300" : "bg-blue-light-50 text-blue-light-700 dark:bg-blue-light-500/10 dark:text-blue-light-300"}`}>
          {st.policy.mustEnable
            ? `La double authentification est désormais obligatoire pour votre rôle — activez-la ci-dessous.`
            : `À partir du ${formatDate(st.policy.from)}, elle sera obligatoire pour votre rôle : vous pouvez l'activer dès maintenant.`}
        </p>
      )}
      {st.configured && st.enabled && (
        <div className="space-y-3">
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Activée{st.enabledAt ? ` depuis le ${formatDate(st.enabledAt.slice(0, 10))}` : ""}. Codes de secours restants : {st.backupCodes} (acceptés à la connexion à la place du code).
          </p>
          <div className="grid max-w-sm gap-2">
            <div>
              <Label htmlFor="tfa-off-pwd">Mot de passe</Label>
              <Input id="tfa-off-pwd" type="password" autoComplete="current-password" value={pwd} onChange={(e) => setPwd(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="tfa-off-code">Code actuel (ou code de secours)</Label>
              <Input id="tfa-off-code" type="text" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} />
            </div>
            <Button size="sm" variant="outline" disabled={busy || !pwd || !code.trim()} onClick={() => void act(() => apiTwoFactorDisable(pwd, code.trim()), "Double authentification désactivée.")}>
              Désactiver
            </Button>
          </div>
        </div>
      )}
      {st.configured && !st.enabled && !setup && (
        <Button size="sm" onClick={() => void act(async () => setSetup(await apiTwoFactorSetup()), "")}>Activer la double authentification</Button>
      )}
      {st.configured && !st.enabled && setup && (
        <div className="space-y-3">
          <p className="text-sm text-gray-600 dark:text-gray-300">1. Scannez ce QR code avec votre application d&apos;authentification.</p>
          {/* eslint-disable-next-line @next/next/no-img-element -- QR code généré par le serveur (data URL). */}
          <img src={setup.qr} alt="QR code de la double authentification" className="h-44 w-44 rounded-lg border border-gray-200 dark:border-gray-700" />
          <p className="text-sm text-gray-600 dark:text-gray-300">Ou saisissez la clé : <code className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-theme-xs dark:bg-white/10">{setup.secret}</code></p>
          <p className="text-sm text-gray-600 dark:text-gray-300">2. Saisissez le code à 6 chiffres affiché par l&apos;application pour confirmer.</p>
          <div className="flex max-w-xs items-end gap-2">
            <div className="flex-1">
              <Label htmlFor="tfa-on-code">Code de confirmation</Label>
              <Input id="tfa-on-code" type="text" autoComplete="one-time-code" placeholder="000000" value={code} onChange={(e) => setCode(e.target.value)} />
            </div>
            <Button size="sm" disabled={busy || code.trim().length !== 6} onClick={() => void act(() => apiTwoFactorEnable(code.trim()), "Double authentification activée.")}>
              Confirmer
            </Button>
          </div>
        </div>
      )}
      {msg && <p className={`mt-3 text-sm ${msg.ok ? "text-success-600" : "text-error-600"}`}>{msg.text}</p>}
    </ComponentCard>
  );
}
