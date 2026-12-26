"use client";

import { LanguageSwitch } from "@/components/help/DisplaySettings";

import ClivaWordmark from "@/components/common/ClivaWordmark";
import { checkTrialAccess, cleanTrialRequest, TRIAL_STORAGE, trialPublicKey, trialRequestMessage, type TrialAccess, type TrialRequest } from "@/lib/demoAccess";

/** La démo publique n'est ouverte qu'avec un accès d'essai (activé à la construction de la démo publique). */
const demoGateEnabled = () => process.env.NEXT_PUBLIC_DEMO_GATE === "1";
import { useEffect, useState, type ReactNode } from "react";

const todayIso = () => new Date().toISOString().slice(0, 10);
const fmt = (d: string) => d.split("-").reverse().join("/");
const field = "h-11 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm text-gray-800 focus:border-[#0E1822] focus:outline-hidden";

function readStored(): string {
  try {
    return localStorage.getItem(TRIAL_STORAGE) ?? "";
  } catch {
    return "";
  }
}
function store(code: string) {
  try {
    if (code) localStorage.setItem(TRIAL_STORAGE, code);
    else localStorage.removeItem(TRIAL_STORAGE);
  } catch {
    /* navigateur sans stockage : l'accès vaut pour cette page */
  }
}

/**
 * Démo publique sur invitation : sans code d'accès valide, on ne voit que l'écran de demande d'essai.
 * Le code est signé par l'éditeur (console) et porte sa date de fin : à l'échéance, la démo se referme.
 */
export default function DemoAccessGate({ children }: { children: ReactNode }) {
  const enabled = demoGateEnabled();
  const [state, setState] = useState<{ status: "checking" | "open" | "closed"; access?: TrialAccess; daysLeft?: number; reason?: string }>({ status: enabled ? "checking" : "open" });
  const verify = async (code: string, save: boolean) => {
    if (!code.trim()) return setState({ status: "closed" });
    const r = await checkTrialAccess(code, todayIso(), trialPublicKey(process.env.NEXT_PUBLIC_LICENCE_PUBLIC_KEY));
    if (r.ok) {
      if (save) store(code.trim());
      setState({ status: "open", access: r.access, daysLeft: r.daysLeft });
      return true;
    }
    setState({ status: "closed", access: r.access, reason: r.reason });
    return false;
  };
  useEffect(() => {
    if (!enabled) return;
    const fromUrl = new URLSearchParams(location.search).get("acces") ?? (/[#&]acces=([^&]+)/.exec(location.hash)?.[1] ? decodeURIComponent(/[#&]acces=([^&]+)/.exec(location.hash)![1]!) : "");
    void verify(fromUrl || readStored(), !!fromUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);
  // Le formulaire public d'inscription (lien ou QR code d'une clinique) reste ouvert sans code d'accès.
  const publicPage = typeof location !== "undefined" && (/\/inscription\/?$/.test(location.pathname) || /^\/inscription/.test(sessionStorage.getItem("cliva.spa.path") ?? ""));
  if (!enabled || publicPage) return <>{children}</>;
  if (state.status === "checking") return <div className="flex min-h-screen items-center justify-center bg-[#F0EAE5] text-sm text-gray-600">Vérification de l&apos;accès…</div>;
  if (state.status === "open")
    return (
      <>
        {children}
        {state.access && (
          <div className="mx-auto mb-4 w-fit rounded-full lg:fixed lg:bottom-3 lg:start-3 lg:z-[9999] lg:mb-0 bg-[#0E1822] px-3 py-1.5 text-[11px] font-medium text-[#DEDF69] shadow-lg print:hidden" data-testid="trial-chip" title={`Accès d'essai de ${state.access.name} (${state.access.org})`}>
            Essai : {state.daysLeft === 0 ? "dernier jour" : `${state.daysLeft} jour${(state.daysLeft ?? 0) > 1 ? "s" : ""} restant${(state.daysLeft ?? 0) > 1 ? "s" : ""}`} · jusqu&apos;au {fmt(state.access.until)}
          </div>
        )}
      </>
    );
  return <GateScreen access={state.access} reason={state.reason} onCode={(c) => verify(c, true)} />;
}

function GateScreen({ access, reason, onCode }: { access?: TrialAccess; reason?: string; onCode: (c: string) => Promise<boolean | void> }) {
  const [tab, setTab] = useState<"demande" | "code">(access ? "demande" : "demande");
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [f, setF] = useState<Partial<TrialRequest>>({ orgType: "clinique", name: access?.name, org: access?.org });
  const [sent, setSent] = useState<TrialRequest | null>(null);
  const [posted, setPosted] = useState<"" | "ok" | "ko">("");
  const wa = process.env.NEXT_PUBLIC_EDITOR_WHATSAPP?.replace(/\D/g, "") ?? "";
  const mail = process.env.NEXT_PUBLIC_EDITOR_EMAIL ?? "";
  const api = process.env.NEXT_PUBLIC_CLIVA_API ?? "";
  const submit = async () => {
    const r = cleanTrialRequest({ ...f, message: access ? `Prolongation demandée (essai terminé le ${fmt(access.until)}). ${f.message ?? ""}` : f.message }, new Date().toISOString());
    if (typeof r === "string") return setErr(r);
    setErr("");
    setSent(r);
    if (api) {
      try {
        const res = await fetch(`${api.replace(/\/$/, "")}/api/plateforme/essai`, { method: "POST", headers: { "content-type": "application/json", "idempotency-key": r.id }, body: JSON.stringify(r) });
        setPosted(res.ok ? "ok" : "ko");
      } catch {
        setPosted("ko");
      }
    }
  };
  const msg = sent ? trialRequestMessage(sent) : "";
  return (
    <div className="flex min-h-screen items-start justify-center bg-[#F0EAE5] px-4 py-10 sm:items-center" data-testid="demo-gate">
      <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-xl sm:p-8">
        <ClivaWordmark className="h-9 w-auto text-[#0E1822]" />
        <div className="mt-3 flex justify-end"><LanguageSwitch compact /></div>
        <h1 className="mt-5 text-xl font-semibold text-[#0E1822]">{access && reason === "expire" ? "Votre essai est terminé" : "Démonstration sur invitation"}</h1>
        <p className="mt-1 text-sm text-gray-600">
          {access && reason === "expire"
            ? `L'accès de ${access.org} a pris fin le ${fmt(access.until)}. Demandez une prolongation ou un abonnement.`
            : "Cliva, le logiciel de la clinique ou du cabinet vétérinaire. Demandez un accès d'essai : nous le validons et vous envoyons votre code, valable pour une durée fixée."}
        </p>
        <div role="tablist" className="mt-5 flex gap-1 rounded-full bg-gray-100 p-1">
          {(["demande", "code"] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`flex-1 rounded-full px-3 py-2 text-sm font-medium ${tab === t ? "bg-[#0E1822] text-white" : "text-gray-600"}`}>
              {t === "demande" ? (access ? "Demander une prolongation" : "Demander un essai") : "J'ai un code d'accès"}
            </button>
          ))}
        </div>
        {tab === "code" ? (
          <div className="mt-4 space-y-3">
            <textarea aria-label="Code d'accès" value={code} onChange={(e) => setCode(e.target.value)} rows={4} placeholder="Collez ici le code reçu (CLIVA-ACCES…)" className={`${field} h-auto py-2 font-mono text-xs`} />
            {err && <p className="text-sm text-red-600">{err}</p>}
            <button
              type="button"
              onClick={async () => {
                const ok = await onCode(code);
                if (!ok) setErr("Code non valable ou expiré. Vérifiez qu'il est complet, ou demandez un nouvel accès.");
              }}
              className="h-11 w-full rounded-xl bg-[#DEDF69] text-sm font-semibold text-[#0E1822]"
            >
              Ouvrir la démonstration
            </button>
          </div>
        ) : sent ? (
          <div className="mt-4 space-y-3 text-sm" data-testid="trial-sent">
            <p className="text-gray-700">
              Merci, {sent.name}. {posted === "ok" ? "Votre demande est envoyée : vous recevrez votre code après validation." : "Envoyez votre demande à l'équipe Cliva (WhatsApp ou e-mail) : vous recevrez votre code après validation."}
            </p>
            <div className="flex flex-wrap gap-2">
              <a href={`https://wa.me/${wa}?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center rounded-xl bg-[#25D366] px-4 font-medium text-white">
                Envoyer par WhatsApp
              </a>
              {mail && <a href={`mailto:${mail}?subject=${encodeURIComponent("Demande d'essai Cliva")}&body=${encodeURIComponent(msg)}`} className="inline-flex h-10 items-center rounded-xl border border-gray-300 px-4 font-medium">E-mail</a>}
              <button type="button" onClick={() => void navigator.clipboard?.writeText(msg)} className="inline-flex h-10 items-center rounded-xl border border-gray-300 px-4 font-medium">Copier</button>
            </div>
            <button type="button" onClick={() => setTab("code")} className="text-[#0E1822] underline">J&apos;ai reçu mon code</button>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <input aria-label="Votre nom" placeholder="Votre nom (Dr …)" value={f.name ?? ""} onChange={(e) => setF({ ...f, name: e.target.value })} className={field} />
            <div className="grid grid-cols-[8rem_1fr] gap-2">
              <select aria-label="Type de structure" value={f.orgType} onChange={(e) => setF({ ...f, orgType: e.target.value as TrialRequest["orgType"] })} className={field}>
                <option value="clinique">Clinique</option>
                <option value="cabinet">Cabinet</option>
                <option value="autre">Autre</option>
              </select>
              <input aria-label="Nom de la clinique ou du cabinet" placeholder="Nom de la clinique ou du cabinet" value={f.org ?? ""} onChange={(e) => setF({ ...f, org: e.target.value })} className={field} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input aria-label="Ville" placeholder="Ville" value={f.city ?? ""} onChange={(e) => setF({ ...f, city: e.target.value })} className={field} />
              <input aria-label="Téléphone" placeholder="Téléphone (WhatsApp)" inputMode="tel" value={f.phone ?? ""} onChange={(e) => setF({ ...f, phone: e.target.value })} className={field} />
            </div>
            <input aria-label="E-mail" placeholder="E-mail (facultatif)" inputMode="email" value={f.email ?? ""} onChange={(e) => setF({ ...f, email: e.target.value })} className={field} />
            <textarea aria-label="Message" placeholder="Ce que vous voulez voir (facultatif)" rows={2} value={f.message ?? ""} onChange={(e) => setF({ ...f, message: e.target.value })} className={`${field} h-auto py-2`} />
            {err && <p className="text-sm text-red-600">{err}</p>}
            <button type="button" onClick={() => void submit()} className="h-11 w-full rounded-xl bg-[#DEDF69] text-sm font-semibold text-[#0E1822]">
              {access ? "Demander une prolongation" : "Demander mon accès d'essai"}
            </button>
            <p className="text-[11px] text-gray-500">Vos coordonnées servent seulement à traiter votre demande d&apos;essai.</p>
          </div>
        )}
      </div>
    </div>
  );
}
