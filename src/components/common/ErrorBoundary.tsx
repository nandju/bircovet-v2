"use client";

import { reportIncident } from "@/lib/incidents";
import React from "react";

interface Props {
  /** Module ou zone affichée (« Pharmacie et stock », « Menu »…). */
  scope: string;
  /** Change de valeur → l'écran est retenté (ex. changement de page). */
  resetKey?: string;
  /** page : grand encadré ; widget : petit encadré ; silent : rien (la zone disparaît). */
  variant?: "page" | "widget" | "silent";
  role?: string;
  onDisable?: () => void;
  children: React.ReactNode;
}

interface State {
  error: Error | null;
  incidentId?: string;
  key?: string;
}

/**
 * Cloison : si un écran ou un encadré plante, seule cette zone est remplacée par un message,
 * le reste de l'application (menu, autres modules, données) continue de fonctionner.
 */
export default class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null, key: this.props.resetKey };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    if (props.resetKey !== state.key) return { error: null, key: props.resetKey, incidentId: undefined };
    return null;
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    try {
      sessionStorage.removeItem("cliva.crashtest");
    } catch {
      /* rien */
    }
    const inc = reportIncident({ kind: "ecran", scope: this.props.scope, message: error.message, error, where: info.componentStack?.split("\n").find((l) => l.trim())?.trim(), role: this.props.role });
    this.setState({ incidentId: inc.id });
  }

  retry = () => this.setState({ error: null, incidentId: undefined });

  render() {
    if (!this.state.error) return this.props.children;
    const v = this.props.variant ?? "page";
    if (v === "silent") return null;
    if (v === "widget")
      return (
        <div role="alert" className="rounded-2xl border border-warning-200 bg-warning-50 p-3 text-theme-sm text-warning-800 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-300">
          Cet encadré n&apos;a pas pu s&apos;afficher.{" "}
          <button type="button" onClick={this.retry} className="font-medium underline">
            Réessayer
          </button>
        </div>
      );
    return (
      <div role="alert" className="mx-auto max-w-xl rounded-3xl border border-warning-200 bg-white p-6 text-center shadow-cliva dark:border-warning-500/30 dark:bg-white/3">
        <p className="text-3xl" aria-hidden>
          🛠️
        </p>
        <h2 className="mt-2 text-lg font-semibold text-gray-900 dark:text-white">« {this.props.scope} » rencontre un problème</h2>
        <p className="mt-1 text-theme-sm text-gray-600 dark:text-gray-400">
          Les autres modules fonctionnent normalement et vos données n&apos;ont pas été modifiées. L&apos;incident est noté pour le développeur
          {this.state.incidentId ? ` (réf. ${this.state.incidentId.slice(-6)})` : ""}.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <button type="button" onClick={this.retry} className="h-10 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white hover:bg-brand-600">
            Réessayer
          </button>
          <a href="#" onClick={(e) => { e.preventDefault(); try { sessionStorage.setItem("cliva.spa.path", "/"); } catch { /* rien */ } location.reload(); }} className="inline-flex h-10 items-center rounded-lg border border-gray-300 px-4 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300">
            Retour à l&apos;accueil
          </a>
          {this.props.onDisable && (
            <button type="button" onClick={this.props.onDisable} className="h-10 rounded-lg px-4 text-sm font-medium text-error-600 hover:bg-error-50">
              Couper ce module en attendant la correction
            </button>
          )}
        </div>
        <details className="mt-4 text-start text-[11px] text-gray-500">
          <summary className="cursor-pointer">Détail technique</summary>
          <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-gray-50 p-2 dark:bg-white/5">{this.state.error.message}</pre>
        </details>
      </div>
    );
  }
}
