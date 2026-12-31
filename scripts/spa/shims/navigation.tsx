"use client";
import { createElement, forwardRef, useMemo, type AnchorHTMLAttributes } from "react";
import { back, navigate, normalize, pathOnly, useSpaPath } from "./router";

type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: unknown; prefetch?: boolean; replace?: boolean; scroll?: boolean; locale?: string };

export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link({ href, prefetch, replace, scroll, locale, onClick, ...rest }, ref) {
  void prefetch;
  void scroll;
  void locale;
  const to = normalize(href);
  const external = /^https?:|^mailto:|^tel:/.test(to);
  return createElement("a", {
    ...rest,
    ref,
    href: external ? to : `#${to}`,
    onClick: (e: React.MouseEvent<HTMLAnchorElement>) => {
      onClick?.(e);
      if (e.defaultPrevented || external || rest.target === "_blank" || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      navigate(to, !!replace);
    },
  });
});

export function useRouter() {
  return useMemo(
    () => ({
      push: (h: unknown) => navigate(h),
      replace: (h: unknown) => navigate(h, true),
      back,
      forward: () => undefined,
      refresh: () => undefined,
      prefetch: () => undefined,
    }),
    [],
  );
}
export const usePathname = () => pathOnly(useSpaPath());
export function useSearchParams() {
  const p = useSpaPath();
  return useMemo(() => new URLSearchParams(p.includes("?") ? p.split("?")[1]!.split("#")[0] : ""), [p]);
}
export const useParams = () => ({ locale: "fr" });
export const getPathname = ({ href }: { href: unknown }) => normalize(href);
export function redirect(h: unknown): never {
  navigate(h, true);
  throw new Error("redirect");
}
export const permanentRedirect = redirect;
export function notFound(): never {
  navigate("/__introuvable", true);
  throw new Error("notFound");
}
export default Link;
