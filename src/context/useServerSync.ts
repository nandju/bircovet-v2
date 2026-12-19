"use client";

/**
 * Mode serveur : les données de la clinique vivent sur le serveur, partagées par tous les postes.
 *
 * - `base` : dernière copie confirmée par le serveur (gardée sur l'appareil pour travailler sans réseau) ;
 * - `pending` : opérations faites ici, pas encore confirmées (gardées aussi, elles partent au retour du réseau) ;
 * - ce qui s'affiche = base + opérations en attente rejouées par-dessus.
 * Le serveur rejoue chaque opération sur SA copie : s'il refuse (règle, droits, stock pris entre-temps par un
 * autre poste), l'opération disparaît de l'écran avec un message, et rien n'est faussé.
 */
import { withIdTape } from "@/lib/format";
import { idbGet, idbSet } from "@/lib/idb";
import { reportIncident } from "@/lib/incidents";
import { SCHEMA_VERSION } from "@/lib/seed";
import {
  applyChanges,
  cleanUrl,
  loadServerConf,
  newOpKey,
  saveServerConf,
  SERVER_BASE_KEY,
  SERVER_PENDING_KEY,
  ServerError,
  serverFetch,
  type OpReply,
  type PendingOp,
  type ServerConf,
  type StateReply,
} from "@/lib/serverClient";
import type { Service } from "@/lib/services/core";
import { guardOperation } from "@/lib/services/guard";
import { serviceByName, serviceName } from "@/lib/services/registry";
import type { ActionCtx, DemoDB, ServiceResult } from "@/lib/types";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export interface ServerStatus {
  url: string;
  clinicId: string;
  connected: boolean;
  online: boolean;
  pending: number;
  rev: number;
  lastSync?: string;
  error?: string;
}

interface StoredBase {
  clinicId: string;
  rev: number;
  json: string;
}

type Toast = { show: (kind: "success" | "error" | "warning" | "info", msg: string) => void };

export function useServerSync(opts: { toast: Toast; refresh: (db: DemoDB, day: string) => DemoDB; publish: (db: DemoDB) => void; now: () => string }) {
  const { toast, refresh, publish, now } = opts;
  const [conf, setConfState] = useState<ServerConf | null>(() => (typeof window === "undefined" ? null : loadServerConf()));
  const confRef = useRef(conf);
  const base = useRef<DemoDB | null>(null);
  const rev = useRef(0);
  const pending = useRef<PendingOp[]>([]);
  const flushing = useRef(false);
  const retry = useRef<ReturnType<typeof setTimeout> | null>(null);
  const backoff = useRef(3000);
  const warnedSchema = useRef(false);
  const [status, setStatus] = useState<{ online: boolean; pending: number; rev: number; lastSync?: string; error?: string }>({ online: true, pending: 0, rev: 0 });

  const setConf = useCallback((c: ServerConf | null) => {
    confRef.current = c;
    setConfState(c);
    saveServerConf(c);
  }, []);
  const bump = useCallback((x: Partial<typeof status> = {}) => setStatus((s) => ({ ...s, pending: pending.current.length, rev: rev.current, ...x })), []);

  const saveBase = useCallback(() => {
    const c = confRef.current;
    if (!base.current || !c) return;
    void idbSet(SERVER_BASE_KEY, { clinicId: c.clinicId, rev: rev.current, json: JSON.stringify(base.current) } satisfies StoredBase);
  }, []);
  const savePending = useCallback(() => void idbSet(SERVER_PENDING_KEY, pending.current), []);

  /** Ce qui s'affiche : la copie confirmée, plus les opérations en attente rejouées par-dessus. */
  const rebuild = useCallback(() => {
    const b = base.current;
    const c = confRef.current;
    if (!b) return;
    let d = b;
    const user = b.users.find((u) => u.id === c?.userId);
    if (user)
      for (const op of pending.current) {
        const svc = serviceByName(op.service);
        if (!svc) continue;
        try {
          const ctx: ActionCtx = { user, establishmentId: op.establishmentId, offline: false, now: op.at, opKey: op.opKey };
          const r = withIdTape("replay", op.ids, () => svc(d, ctx, op.input as never)).out as ServiceResult<unknown>;
          if (r.ok) d = r.db;
        } catch {
          /* le serveur tranchera */
        }
      }
    publish(refresh(d, now().slice(0, 10)));
  }, [publish, refresh, now]);

  const checkSchema = useCallback(
    (v: number) => {
      if (warnedSchema.current || v === SCHEMA_VERSION) return;
      warnedSchema.current = true;
      toast.show("warning", v > SCHEMA_VERSION ? "Le serveur a une version plus récente de Cliva : rechargez la page pour mettre l'application à jour." : "Le serveur n'est pas encore à jour avec cette version de l'application : prévenez la personne qui l'installe.");
    },
    [toast],
  );

  const sessionLost = useCallback(() => {
    const c = confRef.current;
    if (c) setConf({ ...c, token: undefined });
    toast.show("warning", "Session terminée : reconnectez-vous. Vos opérations en attente sont gardées et partiront après la connexion.");
  }, [setConf, toast]);

  const schedule = useCallback(
    (fn: () => void) => {
      if (retry.current) clearTimeout(retry.current);
      retry.current = setTimeout(fn, backoff.current);
      backoff.current = Math.min(backoff.current * 2, 60_000);
    },
    [],
  );

  /** Envoie les opérations en attente, une par une, dans l'ordre. */
  const flush = useCallback(async (): Promise<void> => {
    const c = confRef.current;
    if (flushing.current || !c?.token) return;
    flushing.current = true;
    try {
      while (pending.current.length) {
        const op = pending.current[0]!;
        let rep: OpReply;
        try {
          rep = await serverFetch<OpReply>(c, "/operation", { method: "POST", body: { ...op, depuis: rev.current } });
        } catch (e) {
          if (e instanceof ServerError && e.offline) {
            bump({ online: false, error: e.message });
            schedule(() => void flush());
            return;
          }
          if (e instanceof ServerError && e.status === 401) {
            sessionLost();
            return;
          }
          // Refus net (opération inconnue du serveur, données invalides) : on l'écarte pour ne pas bloquer la file.
          pending.current.shift();
          savePending();
          toast.show("error", `Opération non enregistrée sur le serveur : ${e instanceof Error ? e.message : String(e)}`);
          rebuild();
          continue;
        }
        backoff.current = 3000;
        base.current = applyChanges(base.current, { changes: rep.changes });
        rev.current = rep.rev;
        pending.current.shift();
        savePending();
        saveBase();
        if (!rep.ok) toast.show("error", `Le serveur a refusé « ${op.label ?? op.service} » : ${rep.error ?? "refus"}. L'écran a été remis à jour.`);
        rebuild();
        bump({ online: true, lastSync: new Date().toISOString(), error: undefined });
      }
    } finally {
      flushing.current = false;
    }
  }, [bump, rebuild, saveBase, savePending, schedule, sessionLost, toast]);

  /** Récupère ce que les autres postes ont changé. */
  const pull = useCallback(async () => {
    const c = confRef.current;
    if (!c?.token || flushing.current) return;
    if (pending.current.length) return void flush();
    try {
      const rep = await serverFetch<StateReply>(c, `/etat?depuis=${base.current ? rev.current : 0}`);
      checkSchema(rep.schemaVersion);
      const changed = rep.full || Object.keys(rep.data).length > 0;
      if (changed) {
        base.current = applyChanges(base.current, rep);
        rev.current = rep.rev;
        saveBase();
        if (!pending.current.length) rebuild();
      }
      backoff.current = 3000;
      bump({ online: true, lastSync: new Date().toISOString(), error: undefined });
    } catch (e) {
      if (e instanceof ServerError && e.status === 401) return sessionLost();
      bump({ online: false, error: e instanceof Error ? e.message : String(e) });
    }
  }, [bump, checkSchema, flush, rebuild, saveBase, sessionLost]);

  /** Au démarrage : copie gardée sur l'appareil (pour démarrer même sans réseau), puis mise à jour. */
  const init = useCallback(async (): Promise<boolean> => {
    const c = confRef.current;
    if (!c) return false;
    const stored = await idbGet<StoredBase>(SERVER_BASE_KEY);
    if (stored?.json && stored.clinicId === c.clinicId) {
      try {
        base.current = JSON.parse(stored.json) as DemoDB;
        rev.current = stored.rev;
      } catch {
        base.current = null;
      }
    }
    pending.current = (await idbGet<PendingOp[]>(SERVER_PENDING_KEY)) ?? [];
    bump();
    if (base.current) rebuild();
    if (c.token) await pull();
    return !!base.current;
  }, [bump, pull, rebuild]);

  // Toutes les 5 secondes, et dès que le réseau ou l'onglet revient.
  useEffect(() => {
    if (!conf?.token) return;
    const t = setInterval(() => void pull(), 5000);
    const wake = () => void pull();
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      clearInterval(t);
      window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [conf?.token, pull]);

  /** Une action de l'écran : exécutée ici tout de suite, puis envoyée au serveur. */
  const submit = useCallback(
    <I, T>(svc: Service<I, T>, current: DemoDB, ctx: ActionCtx, input: I): ServiceResult<T> => {
      const name = serviceName(svc);
      if (!name) {
        reportIncident({ kind: "action", scope: "Synchronisation", message: "Opération absente du registre", where: svc.name || "service" });
        return { ok: false, error: "Cette action n'est pas encore disponible en mode serveur. Incident noté pour le développeur." };
      }
      const refusal = guardOperation(ctx.user.roleId, name, current, ctx.user.id);
      if (refusal) return { ok: false, error: refusal };
      let snapshot: I;
      try {
        snapshot = JSON.parse(JSON.stringify(input ?? null)) as I;
      } catch {
        return { ok: false, error: "Saisie impossible à transmettre au serveur." };
      }
      const { out, ids } = withIdTape("record", [], () => svc(current, ctx, snapshot));
      // Opération sans effet (ex. vérification d'alertes sans nouveauté) : rien à envoyer.
      if (out.ok && JSON.stringify(out.db) === JSON.stringify(current)) return out;
      if (out.ok) {
        pending.current.push({ opKey: newOpKey(), service: name, input: snapshot, at: ctx.now, establishmentId: ctx.establishmentId, ids, label: out.message });
        savePending();
        bump();
        void flush();
      }
      return out;
    },
    [bump, flush, savePending],
  );

  const adopt = useCallback(
    async (c: ServerConf) => {
      const previous = (await idbGet<StoredBase>(SERVER_BASE_KEY))?.clinicId;
      if (previous !== c.clinicId) {
        base.current = null;
        rev.current = 0;
        pending.current = [];
        savePending();
      }
      setConf(c);
      await pull();
      return !!base.current;
    },
    [pull, savePending, setConf],
  );

  const login = useCallback(
    async (url: string, email: string, password: string) => {
      const u = cleanUrl(url);
      try {
        const r = await serverFetch<{ token: string; clinicId: string; user: { id: string; name: string; establishmentId?: string } }>({ url: u }, "/connexion", { method: "POST", body: { email: email.trim(), password } });
        const ok = await adopt({ url: u, clinicId: r.clinicId, token: r.token, userId: r.user.id, userName: r.user.name });
        return ok ? { ok: true as const, userId: r.user.id, establishmentId: r.user.establishmentId } : { ok: false as const, error: "Connexion réussie, mais les données de la clinique n'ont pas pu être chargées. Réessayez." };
      } catch (e) {
        return { ok: false as const, error: e instanceof Error ? e.message : String(e) };
      }
    },
    [adopt],
  );

  /** Installation par le DG : ses données actuelles deviennent la copie de référence du serveur. */
  const install = useCallback(
    async (p: { url: string; setupKey: string; clinicId: string; clinicName: string; password: string; db: DemoDB; userId: string }) => {
      const u = cleanUrl(p.url);
      try {
        const r = await serverFetch<{ token: string; clinicId: string; user: { id: string; name: string } }>({ url: u }, "/installer", { method: "POST", body: { setupKey: p.setupKey, clinicId: p.clinicId, clinicName: p.clinicName, password: p.password, db: p.db, userId: p.userId }, timeoutMs: 120_000 });
        const ok = await adopt({ url: u, clinicId: r.clinicId, token: r.token, userId: r.user.id, userName: r.user.name });
        return ok ? { ok: true as const } : { ok: false as const, error: "Données envoyées, mais leur relecture a échoué. Rechargez la page." };
      } catch (e) {
        return { ok: false as const, error: e instanceof Error ? e.message : String(e) };
      }
    },
    [adopt],
  );

  const logout = useCallback(() => {
    const c = confRef.current;
    if (c) setConf({ ...c, token: undefined });
  }, [setConf]);

  /** Revenir aux données de ce navigateur seul (les données du serveur ne sont pas touchées). */
  const leave = useCallback(async () => {
    base.current = null;
    pending.current = [];
    await idbSet(SERVER_PENDING_KEY, []);
    await idbSet(SERVER_BASE_KEY, null);
    setConf(null);
  }, [setConf]);

  /** Préparer la connexion à un serveur (adresse seulement) : l'écran de connexion du serveur s'affiche. */
  const target = useCallback((url: string) => setConf({ url: cleanUrl(url), clinicId: "" }), [setConf]);

  const api = useCallback(<T,>(path: string, init?: { method?: "GET" | "POST"; body?: unknown }) => {
    const c = confRef.current;
    if (!c?.token) return Promise.reject(new ServerError("Non connecté au serveur.", 401));
    return serverFetch<T>(c, path, init);
  }, []);

  const info: ServerStatus | null = useMemo(
    () => (conf ? { url: conf.url, clinicId: conf.clinicId, connected: !!conf.token, ...status } : null),
    [conf, status],
  );

  return { conf, info, init, submit, login, install, logout, leave, target, api, syncNow: pull };
}
