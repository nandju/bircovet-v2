import type { DemoDB, Invoice, InvoiceLine, Quote } from "./types";

/** v133 : de quoi parle ce document, d'après ses lignes (quand personne n'a écrit d'intitulé). */
export function linesSubject(lines: Pick<InvoiceLine, "label">[]): string {
  const names = [...new Set(lines.map((l) => l.label.trim()).filter(Boolean))];
  return names.length > 2 ? `${names.slice(0, 2).join(", ")} et ${names.length - 2} autre(s)` : names.join(", ");
}

type Doc = Pick<Quote, "title" | "lines"> & Partial<Pick<Quote, "protocol" | "packageId">> & Partial<Pick<Invoice, "quoteId">>;
/** Intitulé écrit par l'équipe, sinon nom du protocole ou du forfait, sinon résumé des lignes. */
export function docSubject(db: Pick<DemoDB, "quotes" | "carePackages">, doc: Doc): { text: string; written: boolean } {
  if (doc.title?.trim()) return { text: doc.title.trim(), written: true };
  const q = doc.quoteId ? db.quotes.find((x) => x.id === doc.quoteId) : undefined;
  if (q?.title) return { text: q.title, written: true };
  const src = q ?? doc;
  return { text: src.protocol?.name ?? db.carePackages?.find((p) => p.id === src.packageId)?.name ?? linesSubject(doc.lines), written: false };
}
