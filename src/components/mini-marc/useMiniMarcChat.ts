"use client";

import { useDemo } from "@/context/DemoStoreContext";
import { apiAssistantChat, ApiHttpError, apiMode } from "@/lib/api";
import { resultText, routeQuestion, runTool, toolAllowed, toolDef, type ToolArgs, type ToolKey, type ToolResult } from "@/lib/assistant/tools";
import { matchIntents, type IntentAction } from "@/lib/miniMarc";
import { can as canRole } from "@/lib/permissions";
import { useState } from "react";

export interface ChatMessage {
  role: "user" | "assistant";
  text: string;
  actions?: IntentAction[];
  /** Message d'erreur : propose une nouvelle tentative. */
  error?: boolean;
  /** local : calculé par Cliva sans IA ; ia : réponse de l'IA ; ia-donnees : l'IA a reçu le résultat d'un outil. */
  source?: "local" | "ia" | "ia-donnees";
  /** Outil utilisé (pour la mention sous la réponse). */
  toolLabel?: string;
}

export const WELCOME: ChatMessage = {
  role: "assistant",
  text: "Bonjour, je suis Mini Marc. Posez-moi vos questions sur l'activité : « point du jour », « RDV de demain ? », « qui est hospitalisé ? », « stock d'ivermectine ? », « recettes de la semaine ? », « fiche de Rex »… Je peux aussi reformuler ou résumer un texte, transcrire votre voix (onglet « Dictée ») et vous guider vers les pages.",
};

/** Questions d'exemple sur l'activité, avec l'outil qui y répond (filtrées selon les droits). */
export const DATA_SUGGESTIONS: { q: string; tool: ToolKey }[] = [
  { q: "Point du jour", tool: "point_du_jour" },
  { q: "RDV de demain ?", tool: "rendez_vous" },
  { q: "Qui est hospitalisé ?", tool: "hospitalises" },
  { q: "Alertes de stock", tool: "stock_alertes" },
  { q: "Rappels de vaccins à faire", tool: "rappels_vaccins" },
  { q: "Traitements à surveiller", tool: "traitements" },
  { q: "Mes tâches", tool: "mes_taches" },
  { q: "Recettes de la semaine", tool: "recettes" },
  { q: "Impayés", tool: "impayes" },
  { q: "Charges fixes à payer", tool: "charges_fixes" },
];

type ServerReply = {
  reply?: { type: string; text: string };
  action?: { key: string; label: string; path: string } | null;
  tool?: { key: ToolKey; args: ToolArgs } | null;
  error?: { code: string; message: string };
};

/**
 * Conversation de Mini Marc, partagée par la bulle et la page « Assistant IA ».
 * 1. Question reconnue (« stock de… », « RDV de demain »…) : Cliva répond seul, rien ne part à l'IA.
 * 2. Sinon, l'IA (via le serveur) répond ; si elle demande un outil, Cliva l'exécute avec les droits
 *    de l'utilisateur et lui transmet seulement ce résultat pour formuler la réponse.
 * 3. Sans IA configurée : repli sur la navigation locale.
 */
export function useMiniMarcChat() {
  const { can, db, user, today, establishment } = useDemo();
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME]);
  const [loading, setLoading] = useState(false);
  const [localMode, setLocalMode] = useState(false);
  const [lastQuery, setLastQuery] = useState("");

  const role = user?.roleId;
  const ctx = { db, today, role, userId: user?.id, establishmentId: establishment?.id };

  const linkOf = (r: ToolResult, key: ToolKey): IntentAction[] | undefined => (r.link && canRole(role, toolDef(key).module, "read") ? [{ label: r.link.label, path: r.link.path }] : undefined);

  const suggestions = DATA_SUGGESTIONS.filter((s) => toolAllowed(role, s.tool));

  /** Réponse du moteur de navigation local (repli sans IA). */
  const navAnswer = (query: string): ChatMessage => {
    const intents = matchIntents(query);
    if (intents.length === 0) {
      return { role: "assistant", text: `Je n'ai pas compris cette demande sans l'IA (non configurée). Je réponds seul aux questions sur l'activité, par exemple : ${suggestions.slice(0, 4).map((s) => `« ${s.q} »`).join(", ")}. Je peux aussi ouvrir une page : « ouvrir la pharmacie », « nouveau patient »…` };
    }
    const actions = intents
      .flatMap((i) => i.actions)
      .filter((a) => !a.module || can(a.module, "read"))
      .filter((a, i, arr) => arr.findIndex((x) => x.path === a.path) === i);
    if (actions.length === 0) return { role: "assistant", text: "Cette fonction existe, mais votre profil n'y a pas accès. Demandez à votre administrateur de vérifier les permissions." };
    return { role: "assistant", text: intents.map((i) => i.response).join(" "), actions };
  };

  /** Historique transmis à l'IA : les réponses calculées localement n'y figurent pas (elles restent dans Cliva). */
  const historyForAi = (list: ChatMessage[]) =>
    list
      .filter((m) => !m.error && m !== WELCOME)
      .slice(-10)
      .map((m) => ({ role: m.role, text: m.source === "local" ? "(Réponse donnée par Cliva à partir de ses données, sans IA.)" : m.text }));

  /**
   * Appel au service IA : l'API NestJS en mode connecté (contexte construit côté serveur selon les droits du rôle,
   * clé du modèle jamais dans le navigateur), la route Next du déploiement de démonstration sinon.
   */
  const post = async (history: { role: string; text: string }[]): Promise<{ res: { ok: boolean }; data: ServerReply | null }> => {
    const msgs = history.map((m) => ({ role: m.role === "user" ? ("user" as const) : ("assistant" as const), text: m.text }));
    if (apiMode) {
      try {
        const data = await apiAssistantChat(msgs);
        return { res: { ok: true }, data: data as ServerReply };
      } catch (e) {
        if (e instanceof ApiHttpError) return { res: { ok: false }, data: { error: { code: e.body?.error?.code ?? `http_${e.status}`, message: e.body?.error?.message ?? e.message } } };
        throw e;
      }
    }
    const res = await fetch("/api/assistant/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: msgs, roleId: role }) });
    const data = (await res.json().catch(() => null)) as ServerReply | null;
    return { res, data };
  };

  const send = async (query: string) => {
    const q = query.trim();
    if (!q || loading) return;
    setLastQuery(q);
    const userMsg: ChatMessage = { role: "user", text: q };
    const base = [...messages, userMsg];
    setMessages(base);

    // 1. Question de données reconnue : réponse locale, immédiate.
    const routed = routeQuestion(q, db, today);
    if (routed) {
      const r = runTool(ctx, routed.key, routed.args);
      const msg: ChatMessage = r.ok
        ? { role: "assistant", text: resultText(r.result), actions: linkOf(r.result, routed.key), source: "local", toolLabel: toolDef(routed.key).label }
        : { role: "assistant", text: r.reason, source: "local" };
      setMessages([...base, msg]);
      return;
    }

    // 2. IA.
    setLoading(true);
    try {
      const history = historyForAi(base);
      const first = await post(history);
      if (!first.res.ok || !first.data?.reply) {
        const code = first.data?.error?.code;
        const message = first.data?.error?.message ?? "L'IA n'est pas disponible ici (service non configuré).";
        // Pas de réponse lisible du service (démonstration sans serveur) : même repli que sans clé.
        if (!code || code === "not_configured" || code === "model_unavailable") {
          setLocalMode(true);
          setMessages([...base, { role: "assistant", text: message, error: true }, navAnswer(q)]);
        } else setMessages([...base, { role: "assistant", text: message, error: true }]);
        return;
      }
      setLocalMode(false);
      const d = first.data;
      if (d.tool && d.reply?.type === "donnees") {
        const run = runTool(ctx, d.tool.key, d.tool.args);
        if (!run.ok) {
          setMessages([...base, { role: "assistant", text: run.reason, source: "local" }]);
          return;
        }
        const label = toolDef(d.tool.key).label;
        const data = `[DONNÉES CLIVA — ${label}]\n${resultText(run.result)}`;
        const second = await post([...history, { role: "user", text: data }]);
        const text = second.res.ok && second.data?.reply?.type !== "donnees" ? second.data?.reply?.text : undefined;
        setMessages([
          ...base,
          text
            ? { role: "assistant", text, actions: linkOf(run.result, d.tool.key), source: "ia-donnees", toolLabel: label }
            : { role: "assistant", text: resultText(run.result), actions: linkOf(run.result, d.tool.key), source: "local", toolLabel: label },
        ]);
        return;
      }
      setMessages([...base, { role: "assistant", text: d.reply!.text, actions: d.action ? [{ label: d.action.label, path: d.action.path }] : undefined, source: "ia" }]);
    } catch {
      setMessages([...base, { role: "assistant", text: "Impossible de joindre le serveur. Vérifiez votre connexion. Les questions sur l'activité et la navigation restent disponibles sans IA.", error: true }, navAnswer(q)]);
    } finally {
      setLoading(false);
    }
  };

  const reset = () => setMessages([WELCOME]);

  return { messages, send, loading, localMode, lastQuery, reset, suggestions };
}

/** Mention sous une réponse : d'où viennent les chiffres. */
export function sourceNote(m: ChatMessage): string | null {
  if (m.role !== "assistant" || m.error) return null;
  if (m.source === "local" && m.toolLabel) return `Calculé par Cliva (${m.toolLabel.toLowerCase()}), sans IA`;
  if (m.source === "ia-donnees" && m.toolLabel) return `Réponse de l'IA à partir des données de Cliva (${m.toolLabel.toLowerCase()})`;
  return null;
}
