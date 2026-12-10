import { adviceGroups } from "@/lib/adviceFormat";
import { cn } from "@/utils";

/** Conseils lisibles : un titre par groupe, une consigne par ligne précédée d'un tiret (écran et impression). */
export default function AdviceBlocks({ list, className, print }: { list: { id?: string; title?: string; body: string }[]; className?: string; print?: boolean }) {
  const groups = list.flatMap((a, i) => adviceGroups(a.title, a.body).map((g, j) => ({ ...g, key: `${a.id ?? i}-${j}` })));
  if (!groups.length) return null;
  return (
    <div className={cn("space-y-2", className)}>
      {groups.map((g) => (
        <div key={g.key} className="break-inside-avoid">
          {g.title && <p className={cn("font-semibold", print ? "text-[12px]" : "text-sm text-gray-800 dark:text-white/90")}>{g.title}{g.items.length ? " :" : ""}</p>}
          <ul className={cn("mt-0.5 space-y-0.5", print ? "" : "text-sm text-gray-700 dark:text-gray-300")}>
            {g.items.map((it, k) => (
              <li key={k} className="flex gap-1.5">
                <span aria-hidden>-</span>
                <span>{it}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
