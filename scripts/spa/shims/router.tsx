/* Routeur de la version « fichier unique » : le chemin courant vit en mémoire et dans sessionStorage. */
import { useSyncExternalStore } from "react";

const KEY = "cliva.spa.path";
const read = () => {
  try {
    return sessionStorage.getItem(KEY) || "/";
  } catch {
    return "/";
  }
};
let current = read();
const stack: string[] = [current];
const subs = new Set<() => void>();

export function normalize(href: unknown): string {
  let h = "/";
  if (typeof href === "string") h = href;
  else if (href && typeof href === "object") {
    const o = href as { pathname?: string; query?: Record<string, string> };
    h = o.pathname ?? current.split("?")[0]!;
    if (o.query) h += "?" + new URLSearchParams(o.query).toString();
  }
  if (/^https?:|^mailto:|^tel:/.test(h)) return h;
  if (h.startsWith("?")) h = current.split("?")[0] + h;
  h = h.replace(/^\/fr(?=\/|$)/, "") || "/";
  if (!h.startsWith("/")) h = "/" + h;
  return h;
}

export function navigate(href: unknown, replace = false) {
  const to = normalize(href);
  if (/^https?:|^mailto:|^tel:/.test(to)) {
    window.open(to, "_blank", "noopener");
    return;
  }
  if (to === current) return;
  current = to;
  if (replace) stack[stack.length - 1] = to;
  else stack.push(to);
  try {
    sessionStorage.setItem(KEY, to);
  } catch {
    /* sans effet */
  }
  subs.forEach((f) => f());
  if (!to.includes("#")) window.scrollTo(0, 0);
}

export function back() {
  if (stack.length > 1) {
    stack.pop();
    const to = stack[stack.length - 1]!;
    current = "";
    navigate(to, true);
  }
}

const subscribe = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};
export const useSpaPath = () => useSyncExternalStore(subscribe, () => current, () => current);
export const pathOnly = (p: string) => p.split(/[?#]/)[0] || "/";
