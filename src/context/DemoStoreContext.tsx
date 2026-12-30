"use client";

/**
 * Magasin de données de DÉMONSTRATION (localStorage, versionné).
 * - aucune donnée réelle, aucun mot de passe réel ;
 * - accès à localStorage uniquement côté client (après montage) ;
 * - données absentes / corrompues / d'une ancienne version → jeu initial restauré.
 * MODE CONNECTÉ (API) : si NEXT_PUBLIC_API_URL est définie, ce magasin
 * bascule sur l'API NestJS — exécution locale optimiste inchangée, puis envoi
 * de chaque opération à POST /api/ops (file ordonnée, idempotente par opKey)
 * et rechargement de l'état validé par le serveur. Sans cette variable,
 * le mode démo localStorage reste strictement identique.
 */
import {clCloseDay} from "@/lib/dailyOps";
import { maintenanceRefusal } from "@/lib/services/guard";
import {reviewBeforeRun} from "@/lib/removal";
import { serviceModuleName, serviceName } from "@/lib/services/registry";
import { useToast } from "@/context/ToastContext";
import { LogoMark } from "@/icons";
import ChangePasswordScreen from "@/components/auth/ChangePasswordScreen";
import {
  API_URL, apiMode, apiLogin, apiLogout, apiMe, apiGetState, apiGetVersion, apiPostOp, apiRefresh,
  ApiHttpError, adoptAccessToken, clearAccessToken, endServerSession, getAccessToken, isUnavailableError, type PendingOp,
} from "@/lib/api";
import { clampIdleMin, idleFor, markActivity, pauseActivity, startActivityTracking } from "@/lib/activity";
import { broadcastLogout, clearSessionMark, decideOnOpen, listenSiblings, markSessionOpen, startHeartbeat } from "@/lib/sessionGuard";
import IdleWarning from "@/components/auth/IdleWarning";
import { loadPendingOps, savePendingOps } from "@/lib/offlineQueue";
import { structuralShare } from "@/lib/structuralShare";
import { markProvisional } from "@/lib/offlineProvisional";
import { withOfflineMarks } from "@/lib/offlineBase";
import {
  clearOfflineData, clearStaleOfflineData, forgetLastAccount, readLastAccount, readOfflineCopy,
  saveLastAccount, saveOfflineCopy, setupPin, verifyPin, forgetPinKey, hasPinVerifier, restoreUnlock,
  loadConflicts, saveConflicts, OFFLINE_MAX_AGE_MS, type ConflictItem,
} from "@/lib/offlineState";
import { detachPushDevice } from "@/lib/pwa";
import { OPERATIONS } from "@/lib/services/registry";
import { markNotificationsRead as markNotificationsReadSvc } from "@/lib/services/notificationsService";
import { LOCAL_ONLY_API_OPS } from "@/lib/localOnlyOps";
import { isoLocal } from "@/lib/format";
import { isPublicPath } from "@/lib/publicPaths";
import { applyRoleSettings, can as canRole, type ModuleId, type PermAction } from "@/lib/permissions";
import { applyCategoryList, applyLabelOverrides } from "@/lib/labels";
import { migrateDbWithRoles } from "@/lib/migrations";
import { SCHEMA_VERSION, createSeed } from "@/lib/seed";
import { executeService, refreshDerived, type Service } from "@/lib/services/core";
import type { ActionCtx, DemoDB, Establishment, ServiceResult, SessionState, User } from "@/lib/types";
import { idbGet, idbSet, requestPersistence } from "@/lib/idb";
import { installGlobalHandlers, reportIncident } from "@/lib/incidents";
import { downloadText } from "@/utils/export";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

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

/** Nom d'opération du registre ↔ fonction de service (pour l'envoi à l'API). */
const OP_NAMES = new Map<unknown, string>(Object.entries(OPERATIONS).map(([name, def]) => [def.fn, name]));

/** Résultat d'une connexion ; twoFactor = mot de passe correct, code de la double authentification attendu. */
export interface LoginOutcome {
  ok: boolean;
  error?: string;
  twoFactor?: boolean;
  /** Règle du DG : activation de la double authentification demandée à la connexion (jamais bloquant). */
  mustEnableTwoFactor?: boolean;
}

interface DemoStore {
  db: DemoDB;
  session: SessionState;
  user: User | null;
  establishment: Establishment | null;
  today: string;
  /** true = mode connecté (API NestJS) ; false = démo localStorage. */
  apiMode: boolean;
  run: <I, T = undefined>(svc: Service<I, T>, input: I, opts?: { silent?: boolean; auto?: boolean }) => ServiceResult<T>;
  can: (m: ModuleId, a?: PermAction) => boolean;
  login: (email: string, password: string, code?: string) => LoginOutcome | Promise<LoginOutcome>;
  logout: () => void;
  switchUser: (userId: string) => void;
  setEstablishment: (id: string) => void;
  setOffline: (offline: boolean) => void;
  resetDemo: () => void;
  markNotificationsRead: () => void;
  /** Mode connecté : recharge l'état depuis le serveur (après un appel REST hors /ops). */
  refresh: () => Promise<void>;
  /** Message sur l'écran de connexion (démarrage sans réseau et sans copie locale). */
  bootNotice: string | null;
  /** true = l'application travaille sur la copie locale, serveur injoignable. */
  offline: boolean;
  /** Opérations refusées par le serveur en attente de décision (renvoyer / abandonner). */
  conflicts: ConflictItem[];
  resolveConflict: (item: ConflictItem, keepMine: boolean) => Promise<void>;
}

const DemoStoreContext = createContext<DemoStore | undefined>(undefined);

export const useDemo = () => {
  const c = useContext(DemoStoreContext);
  if (!c) throw new Error("useDemo must be used within DemoStoreProvider");
  return c;
};

function isValidDb(x: unknown): x is DemoDB {
  if (!x || typeof x !== "object") return false;
  const d = x as Partial<DemoDB>;
  return (typeof d.schemaVersion === "number" && d.schemaVersion >= 5 && d.schemaVersion <= SCHEMA_VERSION) && Array.isArray(d.clients) && Array.isArray(d.users) && Array.isArray(d.invoices) && !!d.settings && !!d.counters;
}

/** Met à niveau une base enregistrée par une version précédente sans perdre les données saisies. */
function upgrade(d: DemoDB): DemoDB {
  // Chaîne partagée avec le serveur (migrations.ts) ; en mode démo navigateur,
  // le contenu de démonstration des migrations du client est appliqué (demo=true).
  return migrateDbWithRoles(d, new Date(), true);
}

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

/** UUID v4 — crypto.randomUUID si disponible, sinon vrai v4 via crypto.getRandomValues. */
const newOpKey = (): string => {
  const c = typeof crypto !== "undefined" ? crypto : undefined;
  if (c?.randomUUID) return c.randomUUID();
  const b = new Uint8Array(16);
  if (c?.getRandomValues) c.getRandomValues(b);
  else for (let i = 0; i < 16; i += 1) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40; // version 4
  b[8] = (b[8] & 0x3f) | 0x80; // variante RFC 4122
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};

export function DemoStoreProvider({ children }: { children: React.ReactNode }) {
  const toast = useToast();
  const [db, setDb] = useState<DemoDB | null>(null);
  const [rescue, setRescue] = useState<{ reason: string; raw: string; key: string } | null>(null);
  const [session, setSession] = useState<SessionState>(EMPTY_SESSION);
  const [mustChange, setMustChange] = useState(false);
  const dbRef = useRef<DemoDB | null>(null);
  // Mode connecté : dernière version serveur connue + file d'envoi ordonnée.
  const serverVersionRef = useRef(0);
  const queueRef = useRef<PendingOp[]>([]);
  // File persistée en IndexedDB, UNE file PAR COMPTE (clé = accountId du
  // jeton) : le rejeu ne concerne jamais les opérations d'un autre compte.
  const queueKeyRef = useRef<string | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  // Garde-fou anti-rafale : horodatages des opérations marquées « auto »
  // (appels non déclenchés par un clic ou une saisie — intervalles, effets).
  const autoOpsRef = useRef<number[]>([]);
  const autoWarnRef = useRef(0);
  const sendingRef = useRef(false);
  const offlineToastRef = useRef(false);
  // Connexion serveur perdue (coupure réseau ou 503 Neon) : bandeau discret +
  // attentes PROGRESSIVES — les renvois d'opérations comme la sonde de
  // version espacent leurs tentatives (×2, 60 s max) au lieu de marteler
  // toutes les 10 s. Tout repart seul dès que le serveur répond.
  const [serverLost, setServerLost] = useState(false);
  const retryDelayRef = useRef(5_000);
  const pollDelayRef = useRef(10_000);
  // Hors ligne complet : message affiché sur l'écran de connexion quand ni
  // le réseau ni une copie locale ne permettent d'ouvrir l'application.
  const [bootNotice, setBootNotice] = useState<string | null>(null);
  // Tant que le démarrage n'est pas tranché (session en ligne OU porte PIN OU
  // écran de connexion), les pages enfants ne doivent JAMAIS être montées :
  // sans session, la garde « !user → /signin » d'AdminLayout déclencherait une
  // navigation qui, hors ligne, échoue et provoque un rechargement en boucle.
  const [booting, setBooting] = useState(apiMode);
  // Porte PIN : ouverture d'une copie locale (création du code à la première
  // utilisation hors ligne, déverrouillage ensuite).
  const [pinGate, setPinGate] = useState<{
    mode: "setup" | "unlock";
    accountId: string;
    userId: string;
    establishmentId: string | null;
    /** Copie en clair déjà disponible (setup) ou null tant que le PIN n'est pas saisi (unlock). */
    copy: { version: number; data: DemoDB } | null;
    error?: string;
  } | null>(null);
  // Conflits de synchronisation en attente de décision (sous-étape 4).
  const [conflicts, setConflicts] = useState<ConflictItem[]>([]);
  // Bandeau : « Synchronisation… » pendant l'envoi de la file, « À jour »
  // quelques secondes juste après la confirmation du serveur.
  const [sending, setSending] = useState(false);
  const [syncFlash, setSyncFlash] = useState(false);
  // Des ops exécutées hors ligne ont été envoyées : la copie (numéros
  // « PROV- ») DOIT être remplacée par l'état du serveur, même si la
  // version correspond à mes seuls envois.
  const offlineSentRef = useRef(false);
  // Dernière synchronisation réussie avec le serveur (au-delà de 7 jours
  // sans synchronisation : déconnexion forcée, copie locale effacée).
  const lastSyncRef = useRef(0);
  // Demande de déconnexion avec des actions en attente d'envoi.
  const [logoutAsk, setLogoutAsk] = useState(false);
  // Écran des conflits masqué (« plus tard ») — le badge le rouvre.
  const [conflictsDismissed, setConflictsDismissed] = useState(false);

  const markServerLost = () => setServerLost(true);
  const markServerOk = () => {
    retryDelayRef.current = 5_000;
    pollDelayRef.current = 10_000;
    setServerLost(false);
  };

  const channel = useRef<BroadcastChannel | null>(null);
  const persist = useCallback(
    (next: DemoDB) => {
      dbRef.current = next;
      setDb(next);
      if (apiMode) return; // mode connecté : l'état de référence vit sur le serveur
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
    if (apiMode) return; // mode connecté : la session réelle est le cookie httpOnly
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(s));
    } catch {
      /* ignoré : session non persistée */
    }
  }, []);

  /** Mode connecté : applique un état validé par le serveur. */
  const applyServerState = useCallback((data: DemoDB, version: number) => {
    serverVersionRef.current = version;
    const fresh = refreshDerived(data, nowIso().slice(0, 10));
    // Partage structurel : les fiches et listes inchangées gardent leur
    // identité d'objet — un rechargement déclenché par un autre poste ne
    // réinitialise jamais un formulaire ouvert (useEffect non relancés).
    const shared = structuralShare(dbRef.current ?? fresh, fresh);
    dbRef.current = shared;
    setDb(shared);
  }, []);

  /**
   * Session expirée (401 définitif, refresh mort) : reconnexion demandée
   * SANS perdre la file — les opérations restent en mémoire et dans
   * IndexedDB, replayQueue les reprendra après la connexion.
   */
  const expireSession = useCallback((notice = "Session expirée — reconnectez-vous : vos actions en attente seront envoyées.") => {
    forgetPinKey();
    clearSessionMark();
    // La file mémoire est vidée : elle reste persistée sous SON compte en
    // IndexedDB et sera rechargée à la reconnexion de ce compte (jamais
    // envoyée sous un compte différent).
    queueRef.current = [];
    queueKeyRef.current = null;
    setPendingCount(0);
    setConflicts([]);
    dbRef.current = createSeed(new Date());
    setDb(dbRef.current);
    setSession(EMPTY_SESSION);
    setServerLost(false);
    setBootNotice(notice);
  }, []);

  /** Mode connecté : recharge l'état complet depuis le serveur. */
  const reloadState = useCallback(async () => {
    try {
      const st = await apiGetState();
      markServerOk();
      lastSyncRef.current = Date.now();
      applyServerState(st.data, st.version);
      // Copie locale à jour pour une éventuelle ouverture hors ligne.
      if (queueKeyRef.current) void saveOfflineCopy(queueKeyRef.current, st.version, st.data);
      // L'état du serveur a remplacé la copie : le travail hors ligne est fini.
      setSession((s) => (s.offline ? { ...s, offline: false } : s));
    } catch {
      markServerLost(); /* réessayé par l'interrogation périodique */
    }
  }, [applyServerState]);

  /** Met à jour le compteur du bandeau + la copie IndexedDB après tout ajout/retrait. */
  const touchQueue = useCallback(() => {
    setPendingCount(queueRef.current.length);
    if (queueKeyRef.current) void savePendingOps(queueKeyRef.current, [...queueRef.current]);
  }, []);

  /** Mode connecté : envoie la file UNE opération à la fois, dans l'ordre. */
  const pumpQueue = useCallback(async () => {
    if (sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    setSyncFlash(false);
    try {
      // Version connue avant mes envois + nombre d'envois réussis : à la fin,
      // on ne recharge que si la version a avancé AU-DELÀ de mes propres ops
      // (un autre poste a écrit) — sinon l'état local optimiste est déjà juste.
      const versionBefore = serverVersionRef.current;
      let okCount = 0;
      let conflicted = false;
      while (queueRef.current.length > 0) {
        const op = queueRef.current[0];
        try {
          const res = await apiPostOp(op);
          markServerOk();
          queueRef.current.shift();
          touchQueue();
          offlineToastRef.current = false;
          if (res.ok) okCount += 1;
          else if (res.conflict) {
            // Donnée modifiée sur un autre poste : la décision revient à
            // l'utilisateur (file de conflits persistée — voir l'écran).
            const item: ConflictItem = { op, error: res.error ?? "Donnée modifiée sur un autre poste.", serverEntity: res.conflict.entity, fields: res.conflict.fields, at: Date.now() };
            conflicted = true;
            setConflicts((c) => {
              const next = [...c, item];
              if (queueKeyRef.current) void saveConflicts(queueKeyRef.current, next);
              return next;
            });
            toast.show("warning", "Action refusée : la fiche a changé sur un autre poste — comparez et tranchez.");
          } else {
            // Refus métier : l'état local optimiste est faux → on resynchronise.
            toast.show("error", res.error ?? "Opération refusée par le serveur.");
            await reloadState();
          }
        } catch (e) {
          if (isUnavailableError(e)) {
            // Serveur injoignable (coupure réseau ou 503 Neon) : on garde
            // l'opération (même opKey) et on réessaie avec une attente qui
            // s'allonge — pas de martèlement toutes les 10 s.
            markServerLost();
            if (!offlineToastRef.current) {
              offlineToastRef.current = true;
              toast.show("warning", "Envoi en attente : serveur injoignable, nouvelle tentative automatique.");
            }
            setTimeout(() => void pumpQueue(), retryDelayRef.current);
            retryDelayRef.current = Math.min(retryDelayRef.current * 2, 60_000);
            return;
          }
          if (e instanceof ApiHttpError && e.status === 401) {
            // Session morte (le renouvellement a déjà échoué en interne) :
            // l'opération RESTE en tête de file — rien n'est perdu.
            expireSession();
            return;
          }
          // Erreur HTTP (400/403…) : opération rejetée définitivement.
          queueRef.current.shift();
          touchQueue();
          toast.show("error", e instanceof Error ? e.message : "Opération rejetée par le serveur.");
          await reloadState();
        }
      }
      if (okCount > 0 || conflicted) {
        if (conflicted) {
          // L'état local contient des optimisations refusées : resynchro.
          offlineSentRef.current = false;
          await reloadState();
        } else if (offlineSentRef.current) {
          // Des opérations hors ligne viennent d'être acceptées : l'état
          // complet du serveur remplace la copie (numéros définitifs).
          offlineSentRef.current = false;
          await reloadState();
        } else try {
          const { version } = await apiGetVersion();
          if (version === versionBefore + okCount) {
            // La nouvelle version correspond exactement à mes envois.
            serverVersionRef.current = version;
            // « À jour » : quelques secondes de confirmation visible.
            setSyncFlash(true);
            setTimeout(() => setSyncFlash(false), 4_000);
          } else {
            await reloadState();
          }
        } catch {
          /* serveur injoignable : l'interrogation périodique reprendra le relais */
        }
      }
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }, [reloadState, toast, touchQueue, expireSession]);

  /**
   * Mode connecté : restaure la file persistée de CE compte (IndexedDB) puis
   * la rejoue dans l'ordre — mêmes opKey, le serveur ignore celles déjà
   * reçues. L'état est ensuite rechargé UNE fois (la version a avancé de mes
   * envois) : pas de boucle, pas de remontage de l'interface.
   */
  const replayQueue = useCallback(
    async (accountId: string) => {
      queueKeyRef.current = accountId;
      const ops = await loadPendingOps(accountId);
      if (ops.length === 0) return;
      // Après une session expirée, la file mémoire contient déjà ces ops.
      queueRef.current.push(...ops.filter((o) => !queueRef.current.some((q) => q.opKey === o.opKey)));
      touchQueue();
      await pumpQueue();
      if (queueRef.current.length === 0) await reloadState();
    },
    [touchQueue, pumpQueue, reloadState],
  );

  /** L'API répond-elle ? (route publique, sans session — distingue « serveur injoignable » de « session morte »). */
  const serverReachable = useCallback(async (): Promise<boolean> => {
    try {
      await fetch(`${API_URL}/health/live`, { credentials: "omit" });
      return true;
    } catch {
      return false;
    }
  }, []);

  /** Ouvre l'application sur la copie locale du compte (après le passage du PIN). */
  const enterOffline = useCallback(
    (accountId: string, userId: string, establishmentId: string | null, copy: { version: number; data: DemoDB; at?: number }) => {
      applyServerState(copy.data, copy.version);
      lastSyncRef.current = copy.at ?? Date.now(); // dernière synchro connue
      queueKeyRef.current = accountId;
      markSessionOpen(); // PIN passé : un rechargement (F5) de cet onglet reste ouvert
      setSession({ userId, establishmentId, offline: true });
      markServerLost();
      setBootNotice(null);
      // File persistée restaurée (pas d'envoi : le serveur est injoignable) ;
      // conflits éventuels remis sous les yeux de l'utilisateur.
      void loadPendingOps(accountId).then((ops) => {
        queueRef.current.push(...ops);
        touchQueue();
      });
      void loadConflicts(accountId).then(setConflicts);
      return true;
    },
    [applyServerState, touchQueue],
  );

  /**
   * Démarrage hors ligne : copie locale du dernier compte connecté sur cet
   * appareil (connexion il y a moins de 7 jours). Renvoie true quand
   * l'application peut s'ouvrir (directement ou via la porte PIN).
   */
  const openOfflineCopy = useCallback(
    async (): Promise<boolean> => {
      const meta = await readLastAccount();
      if (!meta) return false; // jamais connecté ici, ou il y a plus de 7 jours
      await clearStaleOfflineData(meta.accountId);
      // Déjà déverrouillé dans cet onglet (rechargement) : pas de nouveau PIN.
      const unlocked = await restoreUnlock(meta.accountId);
      const found = await readOfflineCopy(meta.accountId);
      if (found.status === "none") return false;
      if (unlocked && found.status === "plain") {
        enterOffline(meta.accountId, meta.userId, meta.establishmentId, found.copy);
        setBooting(false);
        return true;
      }
      const common = { accountId: meta.accountId, userId: meta.userId, establishmentId: meta.establishmentId };
      // Placeholder pour que le Provider rende la porte PIN (jamais persisté).
      if (!dbRef.current) {
        dbRef.current = createSeed(new Date());
        setDb(dbRef.current);
      }
      if (found.status === "locked") {
        // Copie chiffrée : le PIN sera demandé (porte ci-dessous).
        setPinGate({ mode: "unlock", ...common, copy: null });
      } else if (await hasPinVerifier(meta.accountId)) {
        // Un PIN existe déjà : même copie non chiffrée → déverrouillage classique.
        setPinGate({ mode: "unlock", ...common, copy: found.copy });
      } else {
        // Première utilisation hors ligne : la personne CHOISIT son code PIN,
        // la copie sera chiffrée pour la prochaine fois.
        setPinGate({ mode: "setup", ...common, copy: { version: found.copy.version, data: found.copy.data } });
      }
      // Fin de démarrage dans le même lot que la porte PIN : aucun rendu
      // intermédiaire ne monte les pages enfants (garde /signin).
      setBooting(false);
      return true;
    },
    [enterOffline],
  );

  /** Mode connecté : session issue du compte API + état serveur. */
  const bootstrapApi = useCallback(async () => {
    // Fermeture puis réouverture de l'application : la session n'est jamais reprise (identifiants redemandés).
    // Un rechargement (F5) ou un autre onglet connecté la garde.
    const open = await decideOnOpen();
    let ok: boolean;
    if (open.keep) {
      if (open.token) adoptAccessToken(open.token);
      ok = open.token ? true : await apiRefresh();
    } else {
      await endServerSession(); // serveur injoignable : fermeture « à terminer », le cookie ne servira plus
      forgetPinKey(); // le code PIN est redemandé (même si le navigateur a restauré la clé de l'onglet)
      ok = false;
    }
    if (!ok) {
      // apiRefresh échoue dans deux cas : serveur injoignable OU session morte.
      // Hors ligne complet seulement si le serveur ne répond VRAIMENT pas.
      const reachable = await serverReachable();
      if (!reachable && (await openOfflineCopy())) return;
      // Écran de connexion (placeholder local, jamais persisté). La file
      // IndexedDB n'est PAS touchée : aucun envoi n'est perdu.
      dbRef.current = createSeed(new Date());
      setDb(dbRef.current);
      setSession(EMPTY_SESSION);
      if (!reachable) setBootNotice("Connexion nécessaire pour la première ouverture de l'application sur cet appareil.");
      setBooting(false);
      return;
    }
    try {
      const me = await apiMe();
      const st = await apiGetState();
      applyServerState(st.data, st.version);
      lastSyncRef.current = Date.now();
      const u = st.data.users.find((x) => x.id === me.userId);
      setMustChange(me.mustChangePassword);
      setSession({ userId: me.userId, establishmentId: u?.establishmentId ?? null, offline: false });
      markSessionOpen();
      setBooting(false);
      // Copie locale + dernier compte : l'appareil pourra rouvrir hors ligne.
      void saveOfflineCopy(me.id, st.version, st.data);
      void saveLastAccount({ accountId: me.id, userId: me.userId, establishmentId: u?.establishmentId ?? null, at: Date.now() });
      void loadConflicts(me.id).then(setConflicts); // conflits restés sans réponse
      await replayQueue(me.id); // rejoue les envois interrompus de ce compte
    } catch {
      // Réseau ou serveur injoignable : ouverture sur la copie locale si possible.
      if (!(await openOfflineCopy())) {
        dbRef.current = createSeed(new Date());
        setDb(dbRef.current);
        setSession(EMPTY_SESSION);
        setBootNotice("Connexion nécessaire pour la première ouverture de l'application sur cet appareil.");
        setBooting(false);
      }
    }
  }, [applyServerState, replayQueue, openOfflineCopy, serverReachable]);

  useEffect(() => {
    installGlobalHandlers();
    if (apiMode) {
      // Page publique (/inscription) : aucune donnée du cabinet chargée —
      // pas d'appel à l'API, pas de porte PIN, pas de session. Le formulaire
      // n'affiche que le nom du cabinet et son WhatsApp, lus dans le lien.
      if (isPublicPath(location.pathname)) {
        dbRef.current = createSeed(new Date());
        setDb(dbRef.current);
        setBooting(false);
        return;
      }
      void bootstrapApi();
      return; // pas de localStorage ni d'écoute inter-onglets en mode connecté
    }
    let alive = true;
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

  /** Déconnexion forcée : aucune synchronisation réussie depuis 7 jours. */
  const forceOfflineLogout = useCallback(() => {
    const accountId = queueKeyRef.current;
    if (accountId) {
      void clearOfflineData(accountId); // copie + PIN + conflits
      void forgetLastAccount(accountId); // la file d'envoi reste sur l'appareil : jamais perdue
    }
    forgetPinKey();
    clearSessionMark();
    queueRef.current = [];
    queueKeyRef.current = null;
    setPendingCount(0);
    dbRef.current = createSeed(new Date());
    setDb(dbRef.current);
    setSession(EMPTY_SESSION);
    setServerLost(false);
    setBootNotice("Plus de 7 jours sans synchronisation : la copie locale a été effacée. Reconnectez-vous.");
  }, []);

  // Mode connecté : périodiquement et au retour sur l'onglet, comparer la
  // version serveur ; recharger l'état si elle a changé et que la file est
  // vide. En cas de coupure, l'attente entre les sondes s'allonge (×2, 60 s
  // max) — le serveur n'est pas martelé, tout repart à 10 s dès qu'il répond.
  useEffect(() => {
    if (!apiMode || !session.userId) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const check = async () => {
      // Déconnexion forcée : plus de 7 jours sans synchronisation réussie.
      if (lastSyncRef.current && Date.now() - lastSyncRef.current > OFFLINE_MAX_AGE_MS) {
        forceOfflineLogout();
        return;
      }
      // File non vide (travail hors ligne) : l'envoyer — la connexion est
      // renouvelée automatiquement par apiFetch (refresh du jeton).
      if (queueRef.current.length > 0) {
        void pumpQueue();
        return;
      }
      if (sendingRef.current) return;
      try {
        const { version } = await apiGetVersion();
        markServerOk();
        lastSyncRef.current = Date.now();
        if (version !== serverVersionRef.current && queueRef.current.length === 0) {
          serverVersionRef.current = version;
          await reloadState();
        }
      } catch (e) {
        if (e instanceof ApiHttpError && e.status === 401) {
          expireSession(); // session morte : reconnexion, file conservée
          return;
        }
        markServerLost();
        pollDelayRef.current = Math.min(pollDelayRef.current * 2, 60_000);
      }
    };
    const schedule = () => {
      if (cancelled) return;
      timer = setTimeout(() => {
        void check().then(schedule);
      }, pollDelayRef.current);
    };
    schedule();
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [session.userId, reloadState, pumpQueue, expireSession, forceOfflineLogout]);

  // Mode connecté : avertir avant de fermer l'onglet si des envois attendent.
  useEffect(() => {
    if (!apiMode) return;
    const warn = (e: BeforeUnloadEvent) => {
      if (queueRef.current.length > 0) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  // Fiches du soir : en mode local seulement — en mode connecté, le serveur
  // produit la fiche (opération système « systeme.fiches-du-soir ») ; le
  // navigateur ne lance JAMAIS cette écriture (pas d'opération automatique).
  useEffect(() => {
    if (apiMode || !db) return;
    const tick = () => {
      const current = dbRef.current;
      if (!current) return;
      const next = { ...current, notifications: [...current.notifications] };
      if (clCloseDay(next, new Date().toISOString())) persist(next);
    };
    tick();
    const timer = setInterval(tick, 60000);
    return () => clearInterval(timer);
  }, [apiMode, !!db, persist]);

  const user = useMemo(() => (db && session.userId ? (accountsOf(db).find((u) => u.id === session.userId && u.active) ?? null) : null), [db, session.userId]);
  const establishment = useMemo(
    () => (db ? (db.establishments.find((e) => e.id === (session.establishmentId ?? user?.establishmentId)) ?? db.establishments[0]) : null),
    [db, session.establishmentId, user],
  );

  const run = useCallback(
    <I, T = undefined>(svc: Service<I, T>, input: I, opts?: { silent?: boolean; auto?: boolean }): ServiceResult<T> => {
      const current = dbRef.current;
      if (!current || !user || !establishment) {
        const r = { ok: false as const, error: "Session expirée : reconnectez-vous." };
        toast.show("error", r.error);
        return r;
      }
      const now = nowIso();
      if (apiMode && !OP_NAMES.get(svc)) {
        // Mode connecté : une opération absente du registre ne peut PAS être
        // enregistrée côté serveur — on refuse tout de suite plutôt que de
        // laisser croire qu'elle a réussi puis la perdre au rechargement.
        // (Seuls les outils de démonstration et la console éditeur sont
        // concernés : toute opération d'écran est déclarée — test:rules.)
        const r = { ok: false as const, error: "Fonction de démonstration indisponible en mode connecté." };
        toast.show("error", r.error);
        if (process.env.NODE_ENV === "development") {
          console.warn("[Cliva API] Opération absente du registre OPERATIONS : ajoutez-la dans src/lib/services/registry.ts pour l'activer.", svc.name || svc);
        }
        return r;
      }
      // opKey : clé unique de l'opération (idempotence + ids déterministes, cf. executeService).
      const opKey = newOpKey();
      // Hors ligne = ouverture sur la copie locale OU serveur perdu en cours
      // de route : requireOnline refuse les opérations réservées au serveur.
      const offlineNow = session.offline || serverLost;
      const ctx: ActionCtx = { user, establishmentId: establishment.id, offline: offlineNow, now, opKey };
      let r: ServiceResult<T>;
      const maint = maintenanceRefusal(current.settings, user.roleId, serviceName(svc) ?? undefined);
      if (maint) {
        if (!opts?.silent) toast.show("error", maint);
        return { ok: false, error: maint };
      }
      try {
        // Suppressions : le mode choisi par le DG s'applique aussi ici —
        // « Interdit » refuse, « Accord du DG » ouvre la fenêtre de demande
        // (événement « cliva-removal ») sans exécuter. Le même contrôle est
        // refait côté serveur dans /api/ops (removalRefusal).
        const refusal = reviewBeforeRun(current, ctx, serviceModuleName(svc) ?? undefined, input);
        if (refusal) {
          if (refusal !== "Demande de validation requise.") toast.show("error", refusal);
          return { ok: false, error: refusal };
        }
        r = executeService(svc, current, ctx, input);
      } catch (e) {
        // Bug dans une action : rien n'est enregistré (le service travaille sur une copie), l'application continue.
        const inc = reportIncident({ kind: "action", scope: scopeOfPath(), message: e instanceof Error ? e.message : String(e), error: e, where: svc.name || "service", role: user.roleId });
        const err = `Une erreur inattendue a empêché cette action. Vos données n'ont pas été modifiées. Incident noté (réf. ${inc.id.slice(-6)}).`;
        if (!opts?.silent) { toast.show("error", err); }
        return { ok: false, error: err };
      }
      if (r.ok) {
        const fresh = safeRefresh(r.db, now.slice(0, 10));
        // Créations hors ligne : les numéros tirés de la copie locale sont
        // marqués « PROV- » (le serveur attribuera les définitifs au rejeu).
        const next = apiMode && offlineNow ? markProvisional(current, fresh) : fresh;
        persist(next);
        // Hors ligne : la copie locale suit le travail fait (un rechargement de
        // la page la rouvre telle quelle) ; l'état serveur la remplacera après envoi.
        if (apiMode && offlineNow && queueKeyRef.current) void saveOfflineCopy(queueKeyRef.current, serverVersionRef.current, next);
        if (!opts?.silent && r.message) toast.show("success", r.message);
        if (apiMode) {
          // Mode connecté : envoi de l'opération au serveur (file ordonnée).
          // OP_NAMES.get(svc) est garanti non nul (vérifié avant l'exécution).
          // Les ops de LOCAL_ONLY_API_OPS (compteurs, scan d'alertes, « lu »)
          // restent locales : elles ne doivent pas faire avancer la version
          // partagée ni provoquer de rechargement chez les autres postes.
          const name = OP_NAMES.get(svc) as string;
          if (!LOCAL_ONLY_API_OPS.has(name)) {
            let allow = true;
            if (opts?.auto) {
              // Ops marquées « auto » (intervalle, effet de montage — jamais un
              // clic ou une saisie) : si plus de 10 partent en moins d'une
              // minute, c'est forcément une boucle — on suspend l'envoi et on
              // avertit (la donnée reste appliquée localement).
              const t = Date.now();
              autoOpsRef.current = autoOpsRef.current.filter((x) => t - x < 60_000);
              if (autoOpsRef.current.length >= 10) {
                allow = false;
                if (t - autoWarnRef.current > 60_000) {
                  autoWarnRef.current = t;
                  console.warn(`[Cliva API] Plus de 10 opérations automatiques en moins d'une minute (dernière : ${name}) — envoi suspendu pour cette rafale. Vérifiez les appels run(..., { auto: true }).`);
                }
              } else autoOpsRef.current.push(t);
            }
            if (allow) {
              // Hors ligne : l'op porte __offline + __base (instantanés des
              // fiches vues) — le serveur détecte les données changées
              // entre-temps et renvoie un conflit à trancher.
              const opInput = offlineNow ? withOfflineMarks(current, input) : input;
              queueRef.current.push({ opKey, name, input: opInput, clientNow: new Date().toISOString() });
              if (offlineNow) offlineSentRef.current = true; // copie à remplacer après envoi
              touchQueue(); // bandeau + sauvegarde IndexedDB du compte
              void pumpQueue();
            }
          }
        }
      } else if (!opts?.silent) toast.show("error", r.error);
      return r;
    },
    [user, establishment, session.offline, serverLost, persist, toast, pumpQueue, touchQueue],
  );

  /** Porte PIN : création (première utilisation hors ligne) ou déverrouillage. */
  const submitPin = useCallback(
    async (pin: string) => {
      if (!pinGate) return;
      if (pinGate.mode === "setup") {
        if (pin.length < 4) {
          setPinGate({ ...pinGate, error: "Choisissez au moins 4 chiffres." });
          return;
        }
        if (!(await setupPin(pinGate.accountId, pin))) {
          setPinGate({ ...pinGate, error: "Impossible d'enregistrer le code dans ce navigateur." });
          return;
        }
        // Copie re-chiffrée tout de suite avec la clé dérivée du nouveau PIN.
        if (pinGate.copy) {
          await saveOfflineCopy(pinGate.accountId, pinGate.copy.version, pinGate.copy.data);
          enterOffline(pinGate.accountId, pinGate.userId, pinGate.establishmentId, pinGate.copy);
        }
        setPinGate(null);
        return;
      }
      if (!(await verifyPin(pinGate.accountId, pin))) {
        setPinGate({ ...pinGate, error: "Code PIN incorrect." });
        return;
      }
      const found = await readOfflineCopy(pinGate.accountId);
      if (found.status !== "plain") {
        setPinGate({ ...pinGate, error: "Impossible d'ouvrir la copie locale." });
        return;
      }
      enterOffline(pinGate.accountId, pinGate.userId, pinGate.establishmentId, { version: found.copy.version, data: found.copy.data, at: found.copy.at });
      setPinGate(null);
    },
    [pinGate, enterOffline],
  );

  /** Porte PIN abandonnée : retour à l'écran de connexion (la copie reste en place). */
  const cancelPinGate = useCallback(() => {
    setPinGate(null);
    dbRef.current = createSeed(new Date());
    setDb(dbRef.current);
    setSession(EMPTY_SESSION);
    setBootNotice("Connexion nécessaire pour la première ouverture de l'application sur cet appareil.");
  }, []);

  /** Décision sur une opération refusée par le serveur (sous-étape 4). */
  const resolveConflict = useCallback(
    async (item: ConflictItem, keepMine: boolean) => {
      const next = conflicts.filter((c) => c.op.opKey !== item.op.opKey);
      setConflicts(next);
      if (queueKeyRef.current) void saveConflicts(queueKeyRef.current, next);
      if (keepMine) {
        // Renvoyer : NOUVELLE opKey — l'ancienne est enregistrée « refusée »
        // côté serveur, la répéter ne ferait que rejouer le refus. __base est
        // retiré : la personne choisit d'appliquer sa version malgré tout.
        const input = { ...((item.op.input ?? {}) as Record<string, unknown>) };
        delete input.__base;
        offlineSentRef.current = true; // l'état du serveur remplacera l'affichage après envoi
        queueRef.current.push({ opKey: newOpKey(), name: item.op.name, input, clientNow: new Date().toISOString() });
        touchQueue();
        void pumpQueue();
      }
    },
    [conflicts, touchQueue, pumpQueue],
  );

  const login = useCallback(
    (email: string, password: string, code?: string): LoginOutcome | Promise<LoginOutcome> => {
      if (apiMode) {
        // Mode connecté : authentification réelle puis chargement de l'état serveur.
        return (async () => {
          const r = await apiLogin(email.trim(), password, code);
          if (!r.ok) {
            // Réseau coupé : la copie locale du dernier compte peut ouvrir
            // l'application via le code PIN.
            if (r.network && (await openOfflineCopy())) return { ok: true };
            return { ok: false, error: r.error, twoFactor: r.twoFactor };
          }
          try {
            const me = await apiMe();
            const st = await apiGetState();
            applyServerState(st.data, st.version);
            lastSyncRef.current = Date.now();
            const u = st.data.users.find((x) => x.id === me.userId);
            setMustChange(r.mustChangePassword);
            setSession({ userId: me.userId, establishmentId: u?.establishmentId ?? null, offline: false });
            markSessionOpen();
            markActivity();
            void saveOfflineCopy(me.id, st.version, st.data);
            void saveLastAccount({ accountId: me.id, userId: me.userId, establishmentId: u?.establishmentId ?? null, at: Date.now() });
            void loadConflicts(me.id).then(setConflicts);
            setBootNotice(null);
            await replayQueue(me.id); // rejoue les envois interrompus de ce compte
            return { ok: true, mustEnableTwoFactor: r.mustEnableTwoFactor };
          } catch {
            if (await openOfflineCopy()) return { ok: true };
            return { ok: false, error: "Connexion réussie mais chargement des données impossible. Réessayez." };
          }
        })();
      }
      const u = dbRef.current ? accountsOf(dbRef.current).find((x) => x.email.toLowerCase() === email.trim().toLowerCase()) : undefined;
      if (!u || u.demoPassword !== password) return { ok: false, error: "Identifiant ou mot de passe incorrect." };
      if (!u.active) return { ok: false, error: "Ce compte est désactivé." };
      saveSession({ userId: u.id, establishmentId: u.establishmentId, offline: false });
      return { ok: true };
    },
    [saveSession, applyServerState, replayQueue, openOfflineCopy],
  );

  /**
   * Déconnexion (mode connecté) : la copie locale et la file de CE compte
   * sont effacées de l'appareil. Si des actions attendent, la boîte de
   * dialogue propose d'abord de les envoyer (sendFirst=true).
   */
  const doLogout = useCallback(
    async (sendFirst: boolean) => {
      setLogoutAsk(false);
      if (apiMode) {
        const accountId = queueKeyRef.current;
        if (sendFirst && queueRef.current.length > 0) {
          await pumpQueue();
          if (queueRef.current.length > 0) {
            // Envoi incomplet (réseau retombé, session expirée…) : on NE
            // déconnecte PAS, la file serait perdue sinon.
            toast.show("warning", "Envoi incomplet — vous restez connecté. Réessayez ou choisissez « Se déconnecter sans envoyer ».");
            return;
          }
        }
        // La copie IndexedDB de ce compte est effacée : l'appareil ne pourra
        // plus rouvrir ses données sans connexion. Le jeton push et le cookie
        // sont révoqués, puis le jeton mémoire effacé.
        // La file d'envoi reste en IndexedDB, sous son compte : jamais perdue, elle partira à la
        // prochaine connexion de ce compte.
        if (accountId) {
          void clearOfflineData(accountId);
          void forgetLastAccount(accountId);
        }
        void detachPushDevice().finally(() => void apiLogout());
      } else clearAccessToken();
      forgetPinKey();
      clearSessionMark();
      broadcastLogout();
      // Brouillons de formulaires (cliva.draft.*) : poste potentiellement
      // partagé à l'accueil — tout ce qui était en cours de saisie part.
      try {
        for (const k of Object.keys(localStorage)) if (k.startsWith("cliva.draft.")) localStorage.removeItem(k);
      } catch {
        /* stockage indisponible */
      }
      queueRef.current = [];
      queueKeyRef.current = null;
      setPendingCount(0);
      setConflicts([]);
      offlineSentRef.current = false;
      saveSession(EMPTY_SESSION);
    },
    [pumpQueue, saveSession, toast],
  );

  const requestLogout = useCallback(() => {
    // Des actions en attente ? La boîte propose de les envoyer d'abord.
    if (apiMode && queueRef.current.length > 0) setLogoutAsk(true);
    else void doLogout(false);
  }, [doLogout]);

  /**
   * Déconnexion automatique (inactivité) : la session est fermée côté serveur ; la file d'envoi, la copie hors ligne
   * et le code PIN restent sur l'appareil (le PIN est reverrouillé) — rien n'est perdu.
   */
  const autoLogout = useCallback(async () => {
    broadcastLogout();
    const closing = apiLogout();
    expireSession("Vous avez été déconnecté après une période d'inactivité. Reconnectez-vous : vos actions en attente seront envoyées.");
    await closing;
  }, [expireSession]);

  // Mode connecté : suivi de l'activité (souris, clavier, toucher), battement « application ouverte »,
  // écoute des autres onglets, avertissement 1 minute avant la déconnexion pour inactivité.
  const [idleLeft, setIdleLeft] = useState<number | null>(null);
  const idleMin = clampIdleMin(db?.settings.sessionIdleMin);
  useEffect(() => {
    if (!apiMode || !session.userId) return;
    const stopActivity = startActivityTracking();
    const stopBeat = startHeartbeat();
    const stopSiblings = listenSiblings(getAccessToken, () => expireSession("Vous avez été déconnecté dans un autre onglet. Reconnectez-vous."));
    const limit = idleMin * 60_000;
    const tick = () => {
      const idle = idleFor();
      if (idle >= limit) {
        pauseActivity(false);
        setIdleLeft(null);
        void autoLogout();
      } else if (idle >= limit - 60_000) {
        pauseActivity(true); // seul « Rester connecté » prolonge, pas un simple mouvement de souris
        setIdleLeft(Math.ceil((limit - idle) / 1000));
      } else {
        pauseActivity(false);
        setIdleLeft(null);
      }
    };
    const timer = setInterval(tick, 1000);
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      stopActivity();
      stopBeat();
      stopSiblings();
      pauseActivity(false);
      setIdleLeft(null);
    };
  }, [session.userId, idleMin, autoLogout, expireSession]);

  // Réglages du DG (droits, libellés) appliqués avant tout rendu.
  applyRoleSettings(db?.settings.permissions, db?.settings.roleLabels, db?.settings.subRoles, db?.settings.hiddenPages, user?.roleId);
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
      apiMode,
      run,
      can: (m, a = "read") => canRole(user?.roleId, m, a),
      login,
      logout: requestLogout,
      switchUser: (userId) => {
        if (apiMode) {
          toast.show("info", "Changement de profil indisponible en mode connecté : déconnectez-vous puis reconnectez-vous avec un autre compte.");
          return;
        }
        const u = accountsOf(db).find((x) => x.id === userId && x.active);
        if (u) {
          saveSession({ ...session, userId: u.id, establishmentId: u.establishmentId });
          toast.show("info", `Profil de démonstration actif : ${u.name}.`);
        }
      },
      setEstablishment: (id) => saveSession({ ...session, establishmentId: id }),
      setOffline: (offline) => {
        if (apiMode) {
          toast.show("info", "Simulation hors ligne indisponible en mode connecté.");
          return;
        }
        saveSession({ ...session, offline });
        toast.show(offline ? "warning" : "info", offline ? "Mode hors ligne — Simulation activé." : "Connexion simulée rétablie. Pensez à synchroniser les opérations en attente.");
      },
      resetDemo: () => {
        if (apiMode) {
          toast.show("info", "Réinitialisation indisponible en mode connecté : les données vivent sur le serveur.");
          return;
        }
        const fresh = safeRefresh(createSeed(new Date()), nowIso().slice(0, 10));
        persist(fresh);
        toast.show("success", "Environnement de démonstration réinitialisé : données initiales restaurées.");
      },
      markNotificationsRead: () => {
        run(markNotificationsReadSvc, {}, { silent: true });
      },
      refresh: reloadState,
      bootNotice,
      offline: serverLost || session.offline,
      conflicts,
      resolveConflict,
    };
  }, [db, session, user, establishment, run, login, saveSession, persist, toast, reloadState, bootNotice, serverLost, conflicts, resolveConflict, requestLogout]);

  if (rescue) return <RescueScreen reason={rescue.reason} raw={rescue.raw} onReplace={() => { setRescue(null); persist(safeRefresh(createSeed(new Date()), nowIso().slice(0, 10))); setSession(loadSession()); }} />;
  if (!value) return <SplashScreen />;
  // Mode connecté : mot de passe initial à remplacer avant d'utiliser l'application.
  // L'écran est rendu DANS le Provider : il utilise ClivaLogo → useDemo().
  return (
    <DemoStoreContext.Provider value={value}>
      {apiMode && session.userId && (serverLost || pendingCount > 0 || sending || syncFlash) && (
        <div
          role="status"
          className={`fixed bottom-4 start-1/2 z-999999 -translate-x-1/2 rounded-full px-4 py-2 text-theme-xs font-medium text-white shadow-theme-lg rtl:translate-x-1/2 ${
            serverLost ? "bg-error-500" : sending || pendingCount > 0 ? "bg-warning-500" : "bg-success-500"
          }`}
        >
          {serverLost
            ? `Hors ligne${pendingCount > 0 ? ` · ${pendingCount} action${pendingCount > 1 ? "s" : ""} en attente` : " · vos actions sont gardées"}`
            : sending || pendingCount > 0
              ? "Synchronisation…"
              : "À jour"}
        </div>
      )}
      {apiMode && conflicts.length > 0 && conflictsDismissed && (
        <button
          type="button"
          onClick={() => setConflictsDismissed(false)}
          className="fixed bottom-4 end-4 z-999999 rounded-full bg-error-500 px-4 py-2 text-theme-xs font-medium text-white shadow-theme-lg"
        >
          {conflicts.length} action{conflicts.length > 1 ? "s" : ""} refusée{conflicts.length > 1 ? "s" : ""} — à trancher
        </button>
      )}
      {apiMode && conflicts.length > 0 && !conflictsDismissed && session.userId && (
        <ConflictsPanel
          items={conflicts}
          onResolve={(item, keepMine) => void resolveConflict(item, keepMine)}
          onLater={() => setConflictsDismissed(true)}
        />
      )}
      {apiMode && session.userId && idleLeft !== null && (
        <IdleWarning
          seconds={idleLeft}
          onStay={() => {
            pauseActivity(false);
            markActivity();
            setIdleLeft(null);
          }}
        />
      )}
      {apiMode && logoutAsk && (
        <div className="fixed inset-0 z-999999 flex items-center justify-center bg-gray-900/40 p-4" role="alertdialog" aria-modal="true">
          <div className="w-full max-w-sm rounded-2xl border border-gray-200 bg-white p-5 shadow-theme-xl dark:border-gray-800 dark:bg-gray-900">
            <h2 className="text-base font-semibold text-gray-900 dark:text-white">
              {pendingCount} action{pendingCount > 1 ? "s" : ""} en attente d&apos;envoi
            </h2>
            <p className="mt-1.5 text-sm text-gray-600 dark:text-gray-300">
              {serverLost
                ? "Pas de connexion : l'envoi est impossible pour l'instant. Si vous vous déconnectez, ces actions restent enregistrées sur cet appareil et partiront à votre prochaine connexion."
                : "Envoyez-les avant de vous déconnecter. Sinon elles restent enregistrées sur cet appareil et partiront à votre prochaine connexion (la copie locale des données est effacée)."}
            </p>
            <div className="mt-4 space-y-2">
              {!serverLost && (
                <button
                  type="button"
                  onClick={() => void doLogout(true)}
                  className="h-10 w-full rounded-lg bg-brand-500 text-sm font-medium text-white hover:bg-brand-600"
                >
                  Envoyer puis se déconnecter
                </button>
              )}
              <button
                type="button"
                onClick={() => void doLogout(false)}
                className="h-10 w-full rounded-lg border border-error-300 text-sm font-medium text-error-600 hover:bg-error-25 dark:border-error-800 dark:text-error-400"
              >
                Se déconnecter sans envoyer
              </button>
              <button
                type="button"
                onClick={() => setLogoutAsk(false)}
                className="h-10 w-full rounded-lg border border-gray-300 text-sm font-medium text-gray-700 dark:border-gray-700 dark:text-gray-300"
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}
      {apiMode && booting ? (
        // Démarrage en cours : les enfants ne montent jamais (sinon la garde
        // « !user → /signin » des pages déclencherait une navigation qui, hors
        // ligne, échoue et recharge la page en boucle).
        <SplashScreen />
      ) : apiMode && pinGate ? (
        <PinScreen gate={pinGate} onSubmit={submitPin} onCancel={cancelPinGate} />
      ) : apiMode && mustChange && user ? (
        <ChangePasswordScreen
          onDone={() => {
            // Recharge l'état serveur puis affiche l'application (sans reconnexion).
            void reloadState();
            setMustChange(false);
            toast.show("success", "Mot de passe enregistré.");
          }}
        />
      ) : (
        children
      )}
    </DemoStoreContext.Provider>
  );
}

/** Écran des conflits : action refusée, valeur serveur vs valeur saisie, choix. */
function ConflictsPanel({
  items,
  onResolve,
  onLater,
}: {
  items: ConflictItem[];
  onResolve: (item: ConflictItem, keepMine: boolean) => void;
  onLater: () => void;
}) {
  const show = (v: unknown): string => {
    if (v === undefined || v === null || v === "") return "—";
    if (typeof v === "object") return JSON.stringify(v);
    return String(v);
  };
  return (
    <div className="fixed inset-0 z-999999 flex items-center justify-center bg-gray-900/40 p-4" role="alertdialog" aria-modal="true">
      <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-gray-200 bg-white p-5 shadow-theme-xl dark:border-gray-800 dark:bg-gray-900">
        <h2 className="text-base font-semibold text-gray-900 dark:text-white">
          {items.length} action{items.length > 1 ? "s" : ""} refusée{items.length > 1 ? "s" : ""} par le serveur
        </h2>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
          Ces fiches ont été modifiées sur un autre poste pendant votre travail hors ligne. Comparez puis choisissez : renvoyer votre version ou abandonner.
        </p>
        <ul className="mt-4 space-y-3">
          {items.map((item) => (
            <li key={item.op.opKey} className="rounded-xl border border-warning-200 bg-warning-25 p-3 dark:border-warning-800 dark:bg-warning-500/5">
              <p className="text-sm font-medium text-gray-800 dark:text-white/90">{item.error}</p>
              <p className="mt-0.5 text-theme-xs text-gray-500">Opération : {item.op.name}</p>
              {item.fields && item.fields.length > 0 && (
                <table className="mt-2 w-full text-theme-xs">
                  <thead>
                    <tr className="text-start text-gray-500">
                      <th className="pb-1 text-start font-medium">Champ</th>
                      <th className="pb-1 text-start font-medium">Serveur</th>
                      <th className="pb-1 text-start font-medium">Votre valeur</th>
                    </tr>
                  </thead>
                  <tbody>
                    {item.fields.map((f) => (
                      <tr key={f.field} className="border-t border-warning-100 dark:border-warning-900">
                        <td className="py-1 pe-2 font-medium text-gray-700 dark:text-gray-300">{f.field}</td>
                        <td className="py-1 pe-2 text-gray-600 dark:text-gray-400">{show(f.server)}</td>
                        <td className="py-1 text-gray-900 dark:text-white">{show(f.mine)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {(!item.fields || item.fields.length === 0) && item.serverEntity != null && (
                <p className="mt-1 text-theme-xs text-gray-500">La fiche existe encore côté serveur.</p>
              )}
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  onClick={() => onResolve(item, true)}
                  className="h-9 flex-1 rounded-lg bg-brand-500 text-sm font-medium text-white hover:bg-brand-600"
                >
                  Garder ma version (renvoyer)
                </button>
                <button
                  type="button"
                  onClick={() => onResolve(item, false)}
                  className="h-9 flex-1 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 dark:border-gray-700 dark:text-gray-300"
                >
                  Abandonner
                </button>
              </div>
            </li>
          ))}
        </ul>
        <button type="button" onClick={onLater} className="mt-4 w-full text-theme-xs text-gray-500 underline">
          Trancher plus tard
        </button>
      </div>
    </div>
  );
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

/** Porte PIN : création à la première utilisation hors ligne, déverrouillage ensuite. */
function PinScreen({
  gate,
  onSubmit,
  onCancel,
}: {
  gate: { mode: "setup" | "unlock"; error?: string };
  onSubmit: (pin: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const submit = async () => {
    if (gate.mode === "setup" && pin !== pin2) {
      setLocalError("Les deux codes ne correspondent pas.");
      return;
    }
    setBusy(true);
    try {
      await onSubmit(pin);
    } finally {
      setBusy(false);
    }
  };
  const error = gate.error ?? localError;
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4 dark:bg-gray-900">
      <div className="w-full max-w-sm rounded-3xl border border-gray-200 bg-white p-6 shadow-cliva dark:border-gray-800 dark:bg-white/3">
        <LogoMark className="size-10" />
        <h1 className="mt-3 text-lg font-semibold text-gray-900 dark:text-white">
          {gate.mode === "setup" ? "Protégez votre travail hors ligne" : "Ouvrir sans connexion"}
        </h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
          {gate.mode === "setup"
            ? "Pas de réseau : une copie de vos données est sur cet appareil. Choisissez un code PIN qui la chiffrera et l'ouvrira la prochaine fois."
            : "Pas de réseau : saisissez votre code PIN pour ouvrir la copie locale de vos données."}
        </p>
        <div className="mt-4 space-y-3">
          <input
            type="password"
            inputMode="numeric"
            autoComplete="off"
            autoFocus
            placeholder={gate.mode === "setup" ? "Code PIN (4 chiffres ou plus)" : "Code PIN"}
            value={pin}
            onChange={(e) => { setPin(e.target.value.replace(/\D/g, "")); setLocalError(null); }}
            onKeyDown={(e) => { if (e.key === "Enter" && pin.length >= 4 && (gate.mode === "unlock" || pin2.length >= 4)) void submit(); }}
            className="h-11 w-full rounded-lg border border-gray-300 px-3 text-center text-lg tracking-[0.3em] dark:border-gray-700 dark:bg-transparent dark:text-white"
          />
          {gate.mode === "setup" && (
            <input
              type="password"
              inputMode="numeric"
              autoComplete="off"
              placeholder="Confirmez le code PIN"
              value={pin2}
              onChange={(e) => { setPin2(e.target.value.replace(/\D/g, "")); setLocalError(null); }}
              onKeyDown={(e) => { if (e.key === "Enter" && pin.length >= 4 && pin2.length >= 4) void submit(); }}
              className="h-11 w-full rounded-lg border border-gray-300 px-3 text-center text-lg tracking-[0.3em] dark:border-gray-700 dark:bg-transparent dark:text-white"
            />
          )}
          {error && <p role="alert" className="text-theme-sm text-error-500">{error}</p>}
          <button
            type="button"
            disabled={busy || pin.length < 4 || (gate.mode === "setup" && pin2.length < 4)}
            onClick={() => void submit()}
            className="h-11 w-full rounded-lg bg-brand-500 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
          >
            {busy ? "Ouverture…" : gate.mode === "setup" ? "Créer le code et ouvrir" : "Ouvrir"}
          </button>
          <button type="button" onClick={onCancel} className="w-full text-theme-xs text-gray-500 underline">
            Retour à la connexion
          </button>
        </div>
      </div>
    </div>
  );
}

export function SplashScreen({ label = apiMode ? "Chargement…" : "Chargement de l'environnement de démonstration…" }: { label?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-gray-50 dark:bg-gray-900">
      <LogoMark className="size-14 animate-pulse" />
      <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
    </div>
  );
}
