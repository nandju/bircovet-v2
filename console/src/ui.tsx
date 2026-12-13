import { useEffect, type ReactNode } from "react";

export const fcfa = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} F`;
export const fdate = (d?: string) => (d ? d.slice(0, 10).split("-").reverse().join("/") : "—");
export const cx = (...a: (string | false | undefined | null)[]) => a.filter(Boolean).join(" ");

export function Card({ title, actions, children, className }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("rounded-2xl border border-gray-200 bg-white p-4 shadow-sm md:p-5", className)}>
      {(title || actions) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="text-base font-semibold text-ink">{title}</h2>}
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Btn({ children, onClick, kind = "primary", disabled, type = "button", small }: { children: ReactNode; onClick?: () => void; kind?: "primary" | "outline" | "ghost" | "danger"; disabled?: boolean; type?: "button" | "submit"; small?: boolean }) {
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={cx("inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition disabled:cursor-not-allowed disabled:opacity-50", small ? "px-2.5 py-1 text-xs" : "px-3.5 py-2 text-sm", kind === "primary" && "bg-brand-600 text-white hover:bg-brand-700", kind === "outline" && "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50", kind === "ghost" && "text-gray-600 hover:bg-gray-100", kind === "danger" && "border border-red-200 bg-white text-red-700 hover:bg-red-50")}>
      {children}
    </button>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block space-y-1 text-sm">
      <span className="font-medium text-gray-700">{label}</span>
      {children}
      {hint && <span className="block text-xs text-gray-500">{hint}</span>}
    </label>
  );
}
export const inputCls = "h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100";

export function Badge({ tone = "gray", children }: { tone?: "gray" | "green" | "amber" | "red" | "blue"; children: ReactNode }) {
  const t = { gray: "bg-gray-100 text-gray-700", green: "bg-brand-50 text-brand-700", amber: "bg-amber-50 text-amber-800", red: "bg-red-50 text-red-700", blue: "bg-sky-50 text-sky-700" }[tone];
  return <span className={cx("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", t)}>{children}</span>;
}

export function Kpi({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: "red" | "amber" }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-medium text-gray-500">{label}</p>
      <p className={cx("mt-1 text-2xl font-semibold tabular-nums text-ink", tone === "red" && "text-red-700", tone === "amber" && "text-amber-700")}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-gray-500">{sub}</p>}
    </div>
  );
}

export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:p-8" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={cx("w-full rounded-2xl bg-white shadow-xl", wide ? "max-w-3xl" : "max-w-lg")}>
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3">
          <h3 className="font-semibold text-ink">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Fermer" className="rounded-full px-2 text-xl leading-none text-gray-400 hover:text-gray-700">×</button>
        </div>
        <div className="space-y-3 px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-gray-100 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

/** Histogramme simple (une série). */
export function Bars({ data, unit = "" }: { data: { label: string; value: number }[]; unit?: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex h-40 items-end gap-2" role="img" aria-label={data.map((d) => `${d.label} : ${d.value}${unit}`).join(", ")}>
      {data.map((d) => (
        <div key={d.label} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
          <span className="text-[11px] tabular-nums text-gray-600">{d.value.toLocaleString("fr-FR")}</span>
          <div className="w-full rounded-t-md bg-brand-500" style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value ? 2 : 0 }} />
          <span className="truncate text-[11px] text-gray-500">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

export function Table<T>({ rows, cols, empty = "Rien pour l'instant.", onRow }: { rows: T[]; cols: { h: string; r: (x: T) => ReactNode; right?: boolean }[]; empty?: string; onRow?: (x: T) => void }) {
  if (!rows.length) return <p className="py-4 text-sm text-gray-500">{empty}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-200 text-left text-xs uppercase tracking-wide text-gray-500">
            {cols.map((c) => <th key={c.h} className={cx("px-2 py-2 font-medium", c.right && "text-right")}>{c.h}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((x, i) => (
            <tr key={i} onClick={onRow ? () => onRow(x) : undefined} className={cx("border-b border-gray-100 last:border-0", onRow && "cursor-pointer hover:bg-gray-50")}>
              {cols.map((c) => <td key={c.h} className={cx("px-2 py-2.5 align-top", c.right && "text-right tabular-nums")}>{c.r(x)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const monthLabel = (m: string) => new Date(`${m}-15T00:00:00Z`).toLocaleDateString("fr-FR", { month: "short", year: "2-digit", timeZone: "UTC" });

/** Télécharger un fichier : par la capacité « downloads » quand la page est publiée sur claude.ai, sinon par un lien. */
export async function saveFile(blob: Blob, filename: string) {
  const host = (globalThis as { claude?: { use?: (n: string) => Promise<unknown> } }).claude;
  try {
    const d = host?.use ? ((await host.use("downloads")) as { save: (r: { filename: string; data: Blob }) => Promise<unknown> } | null) : null;
    if (d) return void (await d.save({ filename, data: blob }));
  } catch {
    /* refusé ou indisponible : lien classique */
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
}
