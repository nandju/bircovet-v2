import { createContext, useContext } from "react";
import type { ConsoleDB, Member } from "./types";

export interface Ctx {
  db: ConsoleDB;
  me: Member;
  /** Applique une action : [nouvelle base, message] ; une erreur affiche le refus. */
  act: (f: () => [ConsoleDB, string] | Promise<[ConsoleDB, string, ...unknown[]]>) => Promise<boolean>;
  go: (path: string) => void;
  toast: (msg: string, tone?: "ok" | "err") => void;
}
export const ConsoleCtx = createContext<Ctx | null>(null);
export const useConsole = () => {
  const c = useContext(ConsoleCtx);
  if (!c) throw new Error("Console non initialisée");
  return c;
};
