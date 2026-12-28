"use client";

/**
 * Magasin de données de DÉMONSTRATION (localStorage, versionné).
 * - aucune donnée réelle, aucun mot de passe réel ;
 * - accès à localStorage uniquement côté client (après montage) ;
 * - données absentes / corrompues / d'une ancienne version → jeu initial restauré.
 * Point d'intégration backend : remplacer `run` par des appels API.
 */
import { countAction } from "@/lib/pageUse";
import {clCloseDay} from "@/lib/dailyOps";
import { maintenanceRefusal } from "@/lib/services/guard";
import {reviewBeforeRun} from "@/lib/removal";
import { serviceName } from "@/lib/services/registry";
import { useToast } from "@/context/ToastContext";
import { LogoMark } from "@/icons";
import { isoLocal } from "@/lib/format";
import { applyRoleSettings, can as canRole, type ModuleId, type PermAction } from "@/lib/permissions";
import { applyCategoryList, applyLabelOverrides } from "@/lib/labels";
import { SCHEMA_VERSION, createSeed } from "@/lib/seed";
import { isValidDb, upgrade } from "@/lib/upgrade";
import { refreshDerived, type Service } from "@/lib/services/core";
import type { ActionCtx, DemoDB, Establishment, ServiceResult, SessionState, User } from "@/lib/types";
import { idbGet, idbSet, requestPersistence } from "@/lib/idb";
import { installGlobalHandlers, reportIncident } from "@/lib/incidents";
import { downloadText } from "@/utils/export";
import { activeFeatures, applyFeatures, licenceState } from "@/lib/licence";
import { applyOpening } from "@/lib/opening";
import { markNotificationsRead as markReadSvc } from "@/lib/services/notificationsService";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import ServerGate from "./ServerGate";
import { useServerSync, type ServerStatus } from "./useServerSync";

/** Comptes de connexion : équipe de la clinique + compte éditeur de la plateforme. */
function accountsOf(db: DemoDB) {
  return db.platform ? [...db.users, db.platform.editor] : db.users;
}

export const DB_KEY = "cliva.demo.db";
export const SESSION_KEY = "cliva.demo.session";
const EMPTY_SESSION: SessionState = { userId: null, establishmentId: null, offline: false };

export const nowIso = () => {
  const d = new Date();
  return `${isoLocal(d)}:${String(d.getSeconds()).padStart(2, "0")}`;
};

interface DemoStore {
  db: DemoDB;
  session: SessionState;
  user: User | null;
  establishment: Establishment | null;
  today: string;
  run: <I, T = undefined>(svc: Service<I, T>, input: I, opts?: { silent?: boolean }) => ServiceResult<T>;
  can: (m: ModuleId, a?: PermAction) => boolean;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;
  switchUser: (userId: string) => void;
  setEstablishment: (id: string) => void;
  setOffline: (offline: boolean) => void;
  resetDemo: () => void;
  markNotificationsRead: () => void;
  /** Mode serveur (données partagées entre les postes) ; null = données de ce navigateur seul. */
  server: ServerStatus | null;
  serverInstall: (p: { url: string; setupKey: string; clinicId: string; clinicName: string; password: string }) => Promise<{ ok: boolean; error?: string }>;
  serverApi: <T>(path: string, init?: { method?: "GET" | "POST"; body?: unknown }) => Promise<T>;
  /** Passer à un serveur (adresse) : l'écran de connexion du serveur s'affiche. */
  connectServer: (url: string) => void;
  leaveServer: () => Promise<void>;
  syncNow: () => Promise<void>;
  /** CLIVA AI : par le serveur de la clinique (connexion vérifiée) s'il y en a un, sinon par les routes de démonstration. */
  assistantFetch: (path: "/chat" | "/transcription", body: unknown) => Promise<Response>;
}

const DemoStoreContext = createContext<DemoStore | undefined>(undefined);

export const useDemo = () => {
  const c = useContext(DemoStoreContext);
  if (!c) throw new Error("useDemo must be used within DemoStoreProvider");
  return c;
};

/** Copie enregistrée dans IndexedDB : le texte de la base et l'heure d'écriture. */
interface StoredDb {
  at: number;
  json: string;
}
const AT_KEY = `${DB_KEY}.at`;
/** Au-delà, la base ne tient plus dans localStorage : elle ne vit plus que dans IndexedDB. */
const LOCAL_MAX = 3_000_000;

/** Lit la copie la plus récente : IndexedDB (grande capacité) ou localStorage (ancien emplacement). */
async function readStoredRaw(): Promise<string | null> {
  let local: string | null = null;
  let localAt = 0;
  try {
    local = localStorage.getItem(DB_KEY);
    localAt = Number(localStorage.getItem(AT_KEY)) || 0;
  } catch {
    /* localStorage indisponible */
  }
  const stored = await idbGet<StoredDb>(DB_KEY);
  if (stored?.json && (!local || stored.at >= localAt)) return stored.json;
  return local;
}

/**
 * Ouvre les données enregistrées. Si elles existent mais ne peuvent pas être ouvertes (version plus récente,
 * bug de mise à niveau, fichier abîmé), on NE les remplace PAS : elles sont mises de côté et l'écran de secours s'affiche.
 */
function loadDb(raw: string | null): { db: DemoDB; restored: boolean } | { rescue: string } {
  if (!raw) return { db: createSeed(new Date()), restored: false };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (e) {
    reportIncident({ kind: "demarrage", scope: "Démarrage", message: "Données enregistrées illisibles (JSON)", error: e });
    return { rescue: "Les données enregistrées sont illisibles (fichier abîmé)." };
  }
  const v = (parsed as { schemaVersion?: number } | null)?.schemaVersion;
  if (typeof v === "number" && v > SCHEMA_VERSION) return { rescue: `Ces données ont été enregistrées par une version plus récente de Cliva (format ${v}) que celle-ci (format ${SCHEMA_VERSION}). Rechargez la dernière version.` };
  if (!isValidDb(parsed)) {
    reportIncident({ kind: "demarrage", scope: "Démarrage", message: `Format de données non reconnu (version ${String(v)})` });
    return { rescue: "Le format des données enregistrées n'est pas reconnu par cette version." };
  }
  try {
    return { db: upgrade(parsed), restored: false };
  } catch (e) {
    reportIncident({ kind: "demarrage", scope: "Démarrage", message: "Échec de la mise à niveau des données", error: e, where: `format ${String(v)} → ${SCHEMA_VERSION}` });
    return { rescue: "La mise à niveau de vos données vers cette version a échoué." };
  }
}

/** Recalculs automatiques (alertes, statuts) : en cas de bug, on garde les données telles quelles. */
function safeRefresh(db: DemoDB, todayIso: string): DemoDB {
  try {
    return refreshDerived(db, todayIso);
  } catch (e) {
    reportIncident({ kind: "calcul", scope: "Recalculs automatiques", message: "Échec des recalculs automatiques", error: e });
    return db;
  }
}

function loadSession(): SessionState {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) ?? "null") as SessionState | null;
    return s && typeof s === "object" ? { ...EMPTY_SESSION, ...s } : EMPTY_SESSION;
  } catch {
    return EMPTY_SESSION;
  }
}

export function DemoStoreProvider({ children }: { children: React.ReactNode }) {
  const toast = useToast();
  const [db, setDb] = useState<DemoDB | null>(null);
  const [rescue, setRescue] = useState<{ reason: string; raw: string; key: string } | null>(null);
  const [session, setSession] = useState<SessionState>(EMPTY_SESSION);
  const dbRef = useRef<DemoDB | null>(null);

  const channel = useRef<BroadcastChannel | null>(null);
  const publish = useCallback((next: DemoDB) => {
    dbRef.current = next;
    setDb(next);
  }, []);
  const sync = useServerSync({ toast, refresh: safeRefresh, publish, now: nowIso });
  const serverMode = !!sync.conf;
  const [gate, setGate] = useState(false);
  const persist = useCallback(
    (next: DemoDB) => {
      dbRef.current = next;
      setDb(next);
      const json = JSON.stringify(next);
      const at = Date.now();
      let localOk = false;
      try {
        if (json.length < LOCAL_MAX) {
          localStorage.setItem(DB_KEY, json);
          localStorage.setItem(AT_KEY, String(at));
          localOk = true;
        } else {
          // Trop grand pour localStorage : on retire l'ancienne copie pour ne jamais la relire par erreur.
          localStorage.removeItem(DB_KEY);
          localStorage.removeItem(AT_KEY);
        }
      } catch {
        /* plein ou indisponible : IndexedDB prend le relais */
      }
      void idbSet(DB_KEY, { at, json } satisfies StoredDb).then((ok) => {
        if (ok) channel.current?.postMessage({ type: "db", at });
        else if (!localOk) toast.show("error", "Impossible d'enregistrer dans ce navigateur (stockage plein ou bloqué). Téléchargez une sauvegarde sans attendre.");
      });
    },
    [toast],
  );

  const saveSession = useCallback((s: SessionState) => {
    setSession(s);
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(s));
    } catch {
      /* ignoré : session non persistée */
    }
  }, []);

  // Ouverture sans réseau : sur le site de la clinique (HTTPS), une copie de l'application est gardée sur l'appareil.
  useEffect(() => {
    try {
      const top = window.top === window;
      const ok = location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1";
      if (top && ok && "serviceWorker" in navigator && !/claude\.ai|claudeusercontent/.test(location.hostname)) void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    } catch {
      /* sans effet : l'application fonctionne, seulement pas hors ligne au démarrage */
    }
  }, []);

  useEffect(() => {
    let alive = true;
    installGlobalHandlers();
    if (serverMode) {
      // Mode serveur : les données viennent du serveur (et de la copie gardée sur l'appareil), jamais de la démo.
      void sync.init().then((has) => {
        if (!alive) return;
        setSession(sync.conf?.token ? { ...loadSession(), userId: sync.conf.userId ?? null } : EMPTY_SESSION);
        if (!has) setGate(true);
        void requestPersistence();
      });
      return () => {
        alive = false;
      };
    }
    void readStoredRaw().then(async (raw) => {
      if (!alive) return;
      const out = loadDb(raw);
      if ("rescue" in out) {
        // Copie de secours à part : rien n'est écrasé.
        const key = `cliva.rescue.${Date.now()}`;
        await idbSet(key, raw);
        setRescue({ reason: out.rescue, raw: raw ?? "", key });
        return;
      }
      const { db: loaded, restored } = out;
      const fresh = safeRefresh(loaded, nowIso().slice(0, 10));
      persist(fresh);
      setSession(loadSession());
      if (restored) toast.show("warning", "Données locales absentes, obsolètes ou corrompues : le jeu de démonstration initial a été restauré.");
      void requestPersistence();
    });
    // Autres onglets : la base peut dépasser localStorage, on se prévient par BroadcastChannel.
    try {
      channel.current = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("cliva-db") : null;
    } catch {
      channel.current = null;
    }
    if (channel.current)
      channel.current.onmessage = () => {
        void idbGet<StoredDb>(DB_KEY).then((stored) => {
          if (!stored?.json) return;
          try {
            const parsed: unknown = JSON.parse(stored.json);
            if (isValidDb(parsed)) {
              const up = upgrade(parsed);
              dbRef.current = up;
              setDb(up);
            }
          } catch {
            /* ignoré */
          }
        });
      };
    const onStorage = (e: StorageEvent) => {
      if (e.key === DB_KEY && e.newValue) {
        try {
          const parsed: unknown = JSON.parse(e.newValue);
          if (isValidDb(parsed)) {
            const up = upgrade(parsed);
            dbRef.current = up;
            setDb(up);
          }
        } catch {
          /* ignoré */
        }
      }
      if (e.key === SESSION_KEY) setSession(loadSession());
    };
    window.addEventListener("storage", onStorage);
    return () => {
      alive = false;
      window.removeEventListener("storage", onStorage);
      channel.current?.close();
      channel.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const localReady=!!db;
  useEffect(()=>{
    if(serverMode||!localReady)return;
    const tick=()=>{
      const current=dbRef.current;
      if(!current)return;
      const next={...current,notifications:[...current.notifications]};
      if(clCloseDay(next,new Date().toISOString()))persist(next);
    };
    tick();
    const timer=setInterval(tick,60000);
    return ()=>clearInterval(timer);
  },[serverMode,localReady,persist]);
  const serverUserId = sync.conf?.token ? sync.conf.userId : undefined;
  const user = useMemo(() => {
    if (!db) return null;
    if (serverMode) return serverUserId ? (db.users.find((u) => u.id === serverUserId && u.active) ?? null) : null;
    return session.userId ? (accountsOf(db).find((u) => u.id === session.userId && u.active) ?? null) : null;
  }, [db, session.userId, serverMode, serverUserId]);
  const establishment = useMemo(
    () => (db ? (db.establishments.find((e) => e.id === (session.establishmentId ?? user?.establishmentId)) ?? db.establishments[0]) : null),
    [db, session.establishmentId, user],
  );

  const run = useCallback(
    <I, T = undefined>(svc: Service<I, T>, input: I, opts?: { silent?: boolean }): ServiceResult<T> => {
      const current = dbRef.current;
      if (!current || !user || !establishment) {
        const r = { ok: false as const, error: "Session expirée : reconnectez-vous." };
        toast.show("error", r.error);
        return r;
      }
      const now = nowIso();
      // Avec le serveur : « hors ligne » = réseau réellement coupé ; les opérations sensibles sont alors refusées sur le poste.
      const offline = serverMode ? (typeof navigator !== "undefined" && navigator.onLine === false) || sync.info?.online === false : session.offline;
      const ctx: ActionCtx = { user, establishmentId: establishment.id, offline, now };
      let r: ServiceResult<T>;
      const maint = maintenanceRefusal(current.settings, user.roleId, serviceName(svc));
      if (maint) {
        if (!opts?.silent) toast.show("error", maint);
        return { ok: false, error: maint };
      }
      try {
        const refusal=reviewBeforeRun(current,ctx,serviceName(svc),input);
        if(refusal){if(refusal!=="Demande de validation requise.")toast.show("error",refusal);return {ok:false,error:refusal}}
        r = serverMode ? sync.submit(svc, current, ctx, input) : svc(current, ctx, input);
      } catch (e) {
        // Bug dans une action : rien n'est enregistré (le service travaille sur une copie), l'application continue.
        const inc = reportIncident({ kind: "action", scope: scopeOfPath(), message: e instanceof Error ? e.message : String(e), error: e, where: svc.name || "service", role: user.roleId });
        const err = `Une erreur inattendue a empêché cette action. Vos données n'ont pas été modifiées. Incident noté (réf. ${inc.id.slice(-6)}).`;
        if (!opts?.silent) { countAction(false); toast.show("error", err); }
        return { ok: false, error: err };
      }
      if (!opts?.silent) countAction(r.ok);
      if (r.ok) {
        if (serverMode) publish(safeRefresh(r.db, now.slice(0, 10)));
        else persist(safeRefresh(r.db, now.slice(0, 10)));
        if (!opts?.silent && r.message) toast.show("success", r.message);
      } else if (!opts?.silent) toast.show("error", r.error);
      return r;
    },
    [user, establishment, session.offline, persist, toast, serverMode, sync, publish],
  );

  const login = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      if (sync.conf) {
        const r = await sync.login(sync.conf.url, email, password);
        if (!r.ok) return r;
        saveSession({ userId: r.userId, establishmentId: r.establishmentId ?? null, offline: false });
        setGate(false);
        return { ok: true };
      }
      const u = dbRef.current ? accountsOf(dbRef.current).find((x) => x.email.toLowerCase() === email.trim().toLowerCase()) : undefined;
      if (!u || u.demoPassword !== password) return { ok: false, error: "Identifiant ou mot de passe incorrect." };
      if (!u.active) return { ok: false, error: "Ce compte est désactivé." };
      saveSession({ userId: u.id, establishmentId: u.establishmentId, offline: false });
      return { ok: true };
    },
    [saveSession, sync],
  );
  const notOnServer = useCallback(() => toast.show("info", "Indisponible quand les données sont sur le serveur de la clinique."), [toast]);

  // Réglages du DG (droits, libellés) appliqués avant tout rendu.
  applyRoleSettings(db?.settings.permissions, db?.settings.roleLabels, db?.settings.subRoles, db?.settings.hiddenPages, user?.roleId);
  applyFeatures(db?.settings.licence ? activeFeatures(db.settings.licence.payload, new Date().toISOString().slice(0, 10), db.settings.revokedLicenceIds) : null);
  const lic = db?.settings.licence?.payload;
  applyOpening(db?.settings.opening?.policy, !!lic, !!lic && (licenceState(lic, new Date().toISOString().slice(0, 10)).state === "echue" || !!db?.settings.revokedLicenceIds?.includes(lic.id)));
  applyLabelOverrides({ category: db?.settings.categoryLabels ?? {} });
  applyCategoryList(db?.settings.productCategories);
  const value = useMemo<DemoStore | null>(() => {
    if (!db) return null;
    return {
      db,
      session,
      user,
      establishment,
      today: nowIso().slice(0, 10),
      run,
      can: (m, a = "read") => canRole(user?.roleId, m, a),
      login,
      logout: () => {
        if (serverMode) sync.logout();
        saveSession(EMPTY_SESSION);
      },
      switchUser: (userId) => {
        if (serverMode) return notOnServer();
        const u = accountsOf(db).find((x) => x.id === userId && x.active);
        if (u) {
          saveSession({ ...session, userId: u.id, establishmentId: u.establishmentId });
          toast.show("info", `Profil de démonstration actif : ${u.name}.`);
        }
      },
      setEstablishment: (id) => saveSession({ ...session, establishmentId: id }),
      setOffline: (offline) => {
        if (serverMode) return notOnServer();
        saveSession({ ...session, offline });
        toast.show(offline ? "warning" : "info", offline ? "Mode hors ligne — Simulation activé." : "Connexion simulée rétablie. Pensez à synchroniser les opérations en attente.");
      },
      resetDemo: () => {
        if (serverMode) return notOnServer();
        const fresh = safeRefresh(createSeed(new Date()), nowIso().slice(0, 10));
        persist(fresh);
        toast.show("success", "Environnement de démonstration réinitialisé : données initiales restaurées.");
      },
      markNotificationsRead: () => void run(markReadSvc, undefined, { silent: true }),
      server: sync.info,
      serverInstall: async (p) => {
        if (!user || !dbRef.current) return { ok: false, error: "Connectez-vous d'abord." };
        const r = await sync.install({ ...p, db: dbRef.current, userId: user.id });
        if (r.ok) saveSession({ userId: user.id, establishmentId: session.establishmentId, offline: false });
        return r;
      },
      serverApi: sync.api,
      connectServer: (url) => {
        sync.target(url);
        location.reload();
      },
      leaveServer: async () => {
        await sync.leave();
        saveSession(EMPTY_SESSION);
        location.reload();
      },
      syncNow: sync.syncNow,
      assistantFetch: (path, body) => {
        const c = sync.conf;
        const init: RequestInit = { method: "POST", headers: { "content-type": "application/json", ...(c?.token ? { authorization: `Bearer ${c.token}` } : {}) }, body: JSON.stringify(body) };
        if (c?.url) return fetch(`${c.url}/api/assistant${path}`, init);
        return fetch(path === "/chat" ? "/api/assistant/chat" : "/api/assistant/transcribe", init);
      },
    };
  }, [db, session, user, establishment, run, login, saveSession, persist, toast, serverMode, sync, notOnServer]);

  if (rescue) return <RescueScreen reason={rescue.reason} raw={rescue.raw} onReplace={() => { setRescue(null); persist(safeRefresh(createSeed(new Date()), nowIso().slice(0, 10))); setSession(loadSession()); }} />;
  if (serverMode && gate && !db) return <ServerGate url={sync.conf?.url ?? ""} onLogin={login} onLeave={async () => { await sync.leave(); location.reload(); }} />;
  if (!value) return <SplashScreen />;
  return <DemoStoreContext.Provider value={value}>{children}</DemoStoreContext.Provider>;
}

/** Module de la page affichée (pour le journal des incidents). */
function scopeOfPath(): string {
  try {
    const p = sessionStorage.getItem("cliva.spa.path") ?? location.pathname;
    return p.split("/").filter(Boolean).slice(0, 2).join("/") || "accueil";
  } catch {
    return "inconnu";
  }
}

/** Écran de secours : les données n'ont pas pu être ouvertes ; elles sont conservées et téléchargeables. */
function RescueScreen({ reason, raw, onReplace }: { reason: string; raw: string; onReplace: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const download = () => downloadText(`cliva-copie-de-secours-${new Date().toISOString().slice(0, 10)}.json`, raw, "application/json");
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4 dark:bg-gray-900">
      <div role="alert" className="w-full max-w-lg rounded-3xl border border-warning-200 bg-white p-6 shadow-cliva dark:border-warning-500/30 dark:bg-white/3">
        <LogoMark className="size-10" />
        <h1 className="mt-3 text-lg font-semibold text-gray-900 dark:text-white">Vos données sont à l&apos;abri</h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">{reason}</p>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">Rien n&apos;a été effacé : une copie de secours est gardée dans ce navigateur. Téléchargez-la et transmettez-la au développeur.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={download} className="h-10 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white hover:bg-brand-600">Télécharger la copie de secours</button>
          <button type="button" onClick={() => location.reload()} className="h-10 rounded-lg border border-gray-300 px-4 text-sm font-medium text-gray-700 dark:border-gray-700 dark:text-gray-300">Réessayer</button>
        </div>
        <div className="mt-5 border-t border-gray-100 pt-3 dark:border-gray-800">
          {!confirm ? (
            <button type="button" onClick={() => setConfirm(true)} className="text-theme-xs text-gray-500 underline">Repartir de la démonstration…</button>
          ) : (
            <div className="text-theme-sm text-gray-700 dark:text-gray-300">
              <p>Les données actuelles seront remplacées par la démonstration. La copie de secours reste disponible (Administration → Santé de l&apos;application). Continuer ?</p>
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={onReplace} className="h-9 rounded-lg bg-error-500 px-3 text-sm font-medium text-white">Oui, repartir de la démonstration</button>
                <button type="button" onClick={() => setConfirm(false)} className="h-9 rounded-lg border border-gray-300 px-3 text-sm dark:border-gray-700">Annuler</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function SplashScreen({ label = "Ouverture de Cliva…" }: { label?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-gray-50 dark:bg-gray-900">
      <LogoMark className="size-14 animate-pulse" />
      <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
    </div>
  );
}
