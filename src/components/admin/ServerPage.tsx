"use client";

import AppModal from "@/components/common/AppModal";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { FormGrid, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { formatDateTime } from "@/lib/format";
import { roleLabel } from "@/lib/permissions";
import { cn } from "@/utils";
import { useCallback, useEffect, useState } from "react";

const card = "rounded-3xl border border-gray-200/70 bg-white p-4 shadow-cliva sm:p-5 dark:border-gray-800 dark:bg-white/3";
const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "clinique";

type Account = { userId: string; email: string; depuis: string };
type Op = { op_key: string; service: string; user_id: string; client_at: string; received_at: string; ok: boolean; error: string | null };

/** Serveur de la clinique : installation, état de la synchronisation, mots de passe de l'équipe. */
export default function ServerPage() {
  const { server, user, db } = useDemo();
  const isDg = user?.roleId === "dg";
  return (
    <div className="space-y-4">
      <PageBreadcrumb pageTitle="Serveur et postes" subtitle="Partager les mêmes données entre tous les ordinateurs et téléphones de la clinique" trail={[{ label: "Administration", href: "/administration/parametres" }]} />
      {server ? <Connected /> : isDg ? <Install clinicName={db.establishments[0]?.name ?? "Clinique"} /> : <p className={card}>Seul le DG peut relier la clinique à un serveur.</p>}
    </div>
  );
}

function Install({ clinicName }: { clinicName: string }) {
  const { serverInstall, connectServer, db } = useDemo();
  const [url, setUrl] = useState(process.env.NEXT_PUBLIC_CLIVA_API ?? "");
  const [clinicId, setClinicId] = useState(slug(clinicName));
  const [name, setName] = useState(clinicName);
  const [setupKey, setSetupKey] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const okUrl = /^https?:\/\/\S+$/.test(url.trim());
  const ready = okUrl && clinicId && setupKey && pw.length >= 8 && pw === pw2;
  const size = Math.round(JSON.stringify(db).length / 1024);
  const go = async () => {
    setBusy(true);
    setError("");
    const r = await serverInstall({ url: url.trim(), setupKey, clinicId, clinicName: name, password: pw });
    setBusy(false);
    if (!r.ok) setError(r.error ?? "Échec.");
  };
  return (
    <>
      <section className={card}>
        <h2 className="text-base font-semibold text-gray-900 dark:text-white">Aujourd&apos;hui : les données sont dans ce navigateur seulement</h2>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
          Chaque ordinateur a sa propre copie : ce qui est saisi à l&apos;accueil n&apos;apparaît pas sur le poste du vétérinaire. Avec le serveur de la clinique, tous les postes partagent les mêmes données, chacun avec son mot de passe, et les droits sont vérifiés par le serveur.
        </p>
        <ol className="mt-3 list-decimal space-y-1 ps-5 text-sm text-gray-700 dark:text-gray-300">
          <li>Le serveur est installé (VPS à votre nom) ; on vous donne son adresse et la clé d&apos;installation.</li>
          <li>Ici, vous envoyez les données de ce navigateur ({size} Ko) : elles deviennent les données de référence de la clinique.</li>
          <li>Dans la liste de l&apos;équipe, vous donnez un mot de passe à chaque personne.</li>
          <li>Sur chaque poste : « Relier ce poste » sur l&apos;écran de connexion, avec l&apos;adresse du serveur.</li>
        </ol>
      </section>
      <section className={card}>
        <h2 className="text-base font-semibold text-gray-900 dark:text-white">Envoyer mes données au serveur</h2>
        <p className="mt-1 text-theme-sm text-gray-500">Faites d&apos;abord une sauvegarde (Administration → Paramètres). Vos données restent aussi dans ce navigateur.</p>
        {error && <p role="alert" className="mt-3 rounded-lg bg-error-50 px-3 py-2 text-sm text-error-700 dark:bg-error-500/10 dark:text-error-300">{error}</p>}
        <div className="mt-3">
          <FormGrid>
            <TextField label="Adresse du serveur" value={url} onChange={setUrl} placeholder="https://api.votre-clinique.ci" required error={url && !okUrl ? "Adresse commençant par https://" : undefined} />
            <TextField label="Clé d'installation" value={setupKey} onChange={setSetupKey} type="password" required hint="Donnée par la personne qui a installé le serveur (CLIVA_SETUP_KEY)" />
            <TextField label="Nom de la clinique" value={name} onChange={setName} />
            <TextField label="Identifiant de la clinique" value={clinicId} onChange={(x) => setClinicId(slug(x))} hint="Lettres minuscules, chiffres et tirets" />
            <TextField label="Votre mot de passe (8 caractères ou plus)" value={pw} onChange={setPw} type="password" required />
            <TextField label="Confirmer le mot de passe" value={pw2} onChange={setPw2} type="password" required error={pw2 && pw !== pw2 ? "Les deux mots de passe sont différents" : undefined} />
          </FormGrid>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button size="sm" disabled={!ready || busy} loading={busy} onClick={go}>{busy ? "Envoi en cours…" : "Envoyer et passer au serveur"}</Button>
          <Button size="sm" variant="outline" disabled={!okUrl || busy} onClick={() => connectServer(url.trim())}>La clinique est déjà sur ce serveur : me connecter</Button>
        </div>
      </section>
    </>
  );
}

function Connected() {
  const { server, user, db, serverApi, syncNow, leaveServer } = useDemo();
  const isDg = user?.roleId === "dg";
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [ops, setOps] = useState<Op[]>([]);
  const [target, setTarget] = useState<{ id: string; name: string } | null>(null);
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [mine, setMine] = useState({ open: false, old: "", next: "" });
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [requests, setRequests] = useState<{ userId: string; depuis: string }[]>([]);
  const [resetCode, setResetCode] = useState<{ name: string; code: string; expiresAt: string } | null>(null);
  const [backup, setBackup] = useState<{ left: number | null; codes: string[] | null; confirm: boolean }>({ left: null, codes: null, confirm: false });
  const load = useCallback(() => {
    void serverApi<{ restants: number }>("/secours").then((r) => setBackup((b) => ({ ...b, left: r.restants }))).catch(() => undefined);
    if (!isDg) return;
    void serverApi<{ demandes: { userId: string; depuis: string }[] }>("/comptes/demandes").then((r) => setRequests(r.demandes)).catch(() => setRequests([]));
    void serverApi<{ comptes: Account[] }>("/comptes").then((r) => setAccounts(r.comptes)).catch(() => setAccounts(null));
    void serverApi<{ operations: Op[] }>("/journal").then((r) => setOps(r.operations)).catch(() => setOps([]));
  }, [isDg, serverApi]);
  useEffect(load, [load]);
  if (!server) return null;
  const nameOf = (id: string) => db.users.find((u) => u.id === id)?.name ?? id;
  const setPassword = async () => {
    if (!target) return;
    try {
      await serverApi("/comptes", { method: "POST", body: { userId: target.id, password: pw } });
      setMsg({ ok: true, text: `Mot de passe défini pour ${target.name}. Transmettez-le-lui de vive voix ; il pourra le changer.` });
      setTarget(null);
      setPw("");
      load();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) });
    }
  };
  /** Code de réinitialisation (30 minutes, une seule fois) : la personne choisit elle-même son nouveau mot de passe. */
  const makeResetCode = async (id: string, name: string) => {
    try {
      const r = await serverApi<{ code: string; expiresAt: string }>("/comptes/code", { method: "POST", body: { userId: id } });
      setResetCode({ name, code: r.code, expiresAt: r.expiresAt });
      load();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) });
    }
  };
  const makeBackupCodes = async () => {
    try {
      const r = await serverApi<{ codes: string[] }>("/secours", { method: "POST", body: {} });
      setBackup({ left: r.codes.length, codes: r.codes, confirm: false });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) });
    }
  };
  const changeMine = async () => {
    try {
      await serverApi("/mot-de-passe", { method: "POST", body: { ancien: mine.old, nouveau: mine.next } });
      setMsg({ ok: true, text: "Votre mot de passe a été changé." });
      setMine({ open: false, old: "", next: "" });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) });
    }
  };
  const team = db.users.filter((u) => u.active && u.roleId !== "editeur");
  return (
    <>
      <section className={card}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-gray-900 dark:text-white">Ce poste est relié au serveur de la clinique</h2>
            <p className="mt-1 text-sm break-all text-gray-600 dark:text-gray-400">{server.url} · clinique « {server.clinicId} »</p>
          </div>
          <span className={cn("rounded-full px-3 py-1 text-theme-xs font-semibold", !server.online ? "bg-warning-50 text-warning-700 dark:bg-warning-500/10 dark:text-warning-300" : server.pending ? "bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300" : "bg-success-50 text-success-700 dark:bg-success-500/10 dark:text-success-300")}>
            {!server.online ? "Hors ligne" : server.pending ? `${server.pending} en cours d'envoi` : "À jour"}
          </span>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div><dt className="text-theme-xs text-gray-500">Version des données</dt><dd className="font-medium tabular-nums">{server.rev}</dd></div>
          <div><dt className="text-theme-xs text-gray-500">En attente sur ce poste</dt><dd className="font-medium tabular-nums">{server.pending}</dd></div>
          <div><dt className="text-theme-xs text-gray-500">Dernier échange</dt><dd className="font-medium">{server.lastSync ? formatDateTime(server.lastSync.slice(0, 16)) : "—"}</dd></div>
          <div><dt className="text-theme-xs text-gray-500">Connecté</dt><dd className="font-medium">{user?.name}</dd></div>
        </dl>
        {server.error && !server.online && <p className="mt-2 text-theme-xs text-warning-700 dark:text-warning-300">{server.error} Le travail continue sur ce poste ; tout partira au retour du réseau.</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => void syncNow()}>Synchroniser maintenant</Button>
          <Button size="sm" variant="outline" onClick={() => setMine({ ...mine, open: true })}>Changer mon mot de passe</Button>
          <Button size="sm" variant="ghost" onClick={() => setConfirmLeave(true)}>Ne plus utiliser le serveur sur ce poste</Button>
        </div>
      </section>

      {msg && <p role="status" className={cn("rounded-xl px-4 py-2.5 text-sm", msg.ok ? "bg-success-50 text-success-700 dark:bg-success-500/10 dark:text-success-300" : "bg-error-50 text-error-700 dark:bg-error-500/10 dark:text-error-300")}>{msg.text}</p>}

      {isDg && requests.length > 0 && (
        <section className={cn(card, "border-warning-300 dark:border-warning-700")}>
          <h2 className="text-base font-semibold text-gray-900 dark:text-white">Mot de passe oublié : {requests.length} demande(s)</h2>
          <p className="mt-1 text-theme-sm text-gray-500">Créez un code et donnez-le à la personne de vive voix ou par message. Elle le saisit sur l&apos;écran de connexion et choisit elle-même son nouveau mot de passe. Vérifiez d&apos;abord que c&apos;est bien elle qui demande.</p>
          <ul className="mt-3 divide-y divide-gray-100 dark:divide-gray-800">
            {requests.map((r) => (
              <li key={r.userId} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className="text-sm text-gray-800 dark:text-white/90">{nameOf(r.userId)} <span className="text-theme-xs text-gray-500">· demandé le {formatDateTime(r.depuis.slice(0, 16))}</span></span>
                <Button size="xs" onClick={() => void makeResetCode(r.userId, nameOf(r.userId))}>Créer un code</Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={card}>
        <h2 className="text-base font-semibold text-gray-900 dark:text-white">Mes codes de secours</h2>
        <p className="mt-1 text-theme-sm text-gray-500">
          {isDg ? "Si vous oubliez votre mot de passe, personne au-dessus de vous ne peut vous en donner un : gardez ces codes imprimés en lieu sûr (coffre, classeur personnel). " : "En cas d'oubli, le DG peut vous donner un code ; ces codes de secours vous évitent d'attendre. "}
          Chaque code sert une seule fois, sur l&apos;écran de connexion → « Mot de passe oublié ? ».
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="text-sm text-gray-700 dark:text-gray-300">{backup.left === null ? "…" : backup.left ? `${backup.left} code(s) encore valable(s)` : "Aucun code de secours"}</span>
          <Button size="sm" variant={backup.left ? "outline" : "primary"} onClick={() => (backup.left ? setBackup({ ...backup, confirm: true }) : void makeBackupCodes())}>{backup.left ? "Générer de nouveaux codes" : "Générer mes codes de secours"}</Button>
        </div>
      </section>

      {isDg && (
        <section className={card}>
          <h2 className="text-base font-semibold text-gray-900 dark:text-white">Mots de passe de l&apos;équipe</h2>
          <p className="mt-1 text-theme-sm text-gray-500">Chaque personne se connecte avec l&apos;adresse e-mail de sa fiche (Administration → Utilisateurs) et le mot de passe que vous lui donnez ici. Un compte désactivé ne peut plus se connecter.</p>
          <ul className="mt-3 divide-y divide-gray-100 dark:divide-gray-800">
            {team.map((u) => {
              const acc = accounts?.find((a) => a.userId === u.id);
              return (
                <li key={u.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span>
                    <span className="block text-sm font-medium text-gray-800 dark:text-white/90">{u.name}</span>
                    <span className="block text-theme-xs text-gray-500">{roleLabel(u.roleId)} · {u.email}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className={cn("text-theme-xs", acc ? "text-success-700 dark:text-success-400" : "text-gray-500")}>{accounts === null ? "…" : acc ? `Mot de passe depuis le ${formatDateTime(acc.depuis.slice(0, 16))}` : "Pas encore de mot de passe"}</span>
                    {acc && u.id !== user?.id && <Button size="xs" variant="outline" onClick={() => void makeResetCode(u.id, u.name)}>Code oubli</Button>}
                    <Button size="xs" variant="outline" onClick={() => setTarget({ id: u.id, name: u.name })}>{acc ? "Remplacer" : "Définir"}</Button>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {isDg && ops.length > 0 && (
        <section className={card}>
          <h2 className="text-base font-semibold text-gray-900 dark:text-white">Dernières opérations reçues par le serveur</h2>
          <ul className="mt-2 max-h-80 divide-y divide-gray-100 overflow-y-auto text-theme-sm dark:divide-gray-800">
            {ops.slice(0, 60).map((o) => (
              <li key={o.op_key} className="flex flex-wrap justify-between gap-2 py-1.5">
                <span>{nameOf(o.user_id)} · <span className="text-gray-500">{o.service.split(".")[1]}</span></span>
                <span className={o.ok ? "text-gray-500" : "text-error-600 dark:text-error-400"}>{o.ok ? formatDateTime(o.client_at.slice(0, 16)) : `Refusée : ${o.error ?? ""}`}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <AppModal isOpen={!!target} onClose={() => setTarget(null)} title={`Mot de passe — ${target?.name ?? ""}`} footer={<><Button size="sm" variant="outline" onClick={() => setTarget(null)}>Annuler</Button><Button size="sm" disabled={pw.length < 8} onClick={setPassword}>Enregistrer</Button></>}>
        <TextField label="Nouveau mot de passe (8 caractères ou plus)" type="password" value={pw} onChange={setPw} />
      </AppModal>
      <AppModal isOpen={!!resetCode} onClose={() => setResetCode(null)} title={`Code pour ${resetCode?.name ?? ""}`} footer={<Button size="sm" onClick={() => setResetCode(null)}>Fermer</Button>}>
        <p className="text-sm text-gray-600 dark:text-gray-300">Donnez ce code à {resetCode?.name} : sur l&apos;écran de connexion, « Mot de passe oublié ? » → « J&apos;ai un code ». Il sert une seule fois et expire à {resetCode ? new Date(resetCode.expiresAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : ""} (30 minutes). Il ne sera plus affiché.</p>
        <p className="mt-3 rounded-xl bg-gray-100 py-3 text-center font-mono text-2xl font-semibold tracking-widest text-gray-900 select-all dark:bg-white/10 dark:text-white">{resetCode?.code}</p>
      </AppModal>
      <AppModal isOpen={backup.confirm} onClose={() => setBackup({ ...backup, confirm: false })} title="Générer de nouveaux codes de secours ?" footer={<><Button size="sm" variant="outline" onClick={() => setBackup({ ...backup, confirm: false })}>Annuler</Button><Button size="sm" onClick={() => void makeBackupCodes()}>Générer</Button></>}>
        <p className="text-sm text-gray-600 dark:text-gray-300">Les {backup.left} code(s) encore valables ne marcheront plus. Jetez la feuille imprimée précédente.</p>
      </AppModal>
      <AppModal isOpen={!!backup.codes} onClose={() => setBackup({ ...backup, codes: null })} title="Vos codes de secours" footer={<><Button size="sm" variant="outline" onClick={() => window.print()}>Imprimer</Button><Button size="sm" onClick={() => setBackup({ ...backup, codes: null })}>J&apos;ai noté mes codes</Button></>}>
        <p className="text-sm text-gray-600 dark:text-gray-300">Imprimez-les ou recopiez-les maintenant : ils ne seront plus affichés. Chacun sert une seule fois. Ne les envoyez à personne, ne les prenez pas en photo dans un téléphone partagé.</p>
        <ol className="mt-3 grid grid-cols-2 gap-2 font-mono text-base font-semibold text-gray-900 dark:text-white">
          {backup.codes?.map((c, i) => <li key={c} className="rounded-lg bg-gray-100 px-3 py-2 text-center dark:bg-white/10"><span className="me-2 text-theme-xs font-normal text-gray-400">{i + 1}.</span>{c}</li>)}
        </ol>
        <p className="mt-3 text-theme-xs text-gray-500">{user?.name} · {user?.email} · généré le {new Date().toLocaleDateString("fr-FR")}</p>
      </AppModal>
      <AppModal isOpen={mine.open} onClose={() => setMine({ open: false, old: "", next: "" })} title="Changer mon mot de passe" footer={<><Button size="sm" variant="outline" onClick={() => setMine({ open: false, old: "", next: "" })}>Annuler</Button><Button size="sm" disabled={mine.next.length < 8 || !mine.old} onClick={changeMine}>Enregistrer</Button></>}>
        <FormGrid cols={1}>
          <TextField label="Mot de passe actuel" type="password" value={mine.old} onChange={(x) => setMine({ ...mine, old: x })} />
          <TextField label="Nouveau mot de passe (8 caractères ou plus)" type="password" value={mine.next} onChange={(x) => setMine({ ...mine, next: x })} />
        </FormGrid>
      </AppModal>
      <AppModal isOpen={confirmLeave} onClose={() => setConfirmLeave(false)} title="Ne plus utiliser le serveur sur ce poste ?" footer={<><Button size="sm" variant="outline" onClick={() => setConfirmLeave(false)}>Annuler</Button><Button size="sm" onClick={() => void leaveServer()}>Confirmer</Button></>}>
        <p className="text-sm text-gray-600 dark:text-gray-300">
          Ce poste reviendra aux données de ce navigateur. Les données du serveur ne sont pas touchées : les autres postes continuent.
          {server.pending > 0 && <strong className="mt-2 block text-warning-700 dark:text-warning-300">Attention : {server.pending} opération(s) de ce poste ne sont pas encore arrivées au serveur et seront perdues.</strong>}
        </p>
      </AppModal>
    </>
  );
}
