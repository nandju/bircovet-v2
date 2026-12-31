import { docSubject } from "@/lib/docSubject";
import type { DemoDB, Invoice, Quote } from "@/lib/types";

/** Intitulé sous le numéro, dans les listes : foncé s'il est écrit, gris s'il est déduit des lignes. */
export function SubjectLine({ db, doc }: { db: DemoDB; doc: Quote | Invoice }) {
  const s = docSubject(db, doc);
  if (!s.text) return null;
  return <span title={doc.comment ? `${s.text}\n${doc.comment}` : s.text} className={`line-clamp-2 max-w-64 whitespace-normal text-theme-xs ${s.written ? "font-medium text-gray-800 dark:text-gray-200" : "text-gray-500"}`}>{s.text}</span>;
}
