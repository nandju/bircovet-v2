/**
 * Pré-inscription par lien : la clinique envoie un lien au propriétaire (animal de compagnie ou élevage) ;
 * il saisit ses coordonnées, ses animaux et le motif ; la demande revient à la clinique (WhatsApp, ou serveur
 * quand il est en ligne) ; la clinique la valide en client, en prospect, ou la refuse.
 * Le lien ne contient que le nom de la clinique et son numéro WhatsApp : aucune donnée de la clinique.
 */
import { fromB64url, toB64url } from "./licence";

export interface PreRegAnimal {
  species: string;
  name?: string;
  /** Nombre d'animaux (élevage, lot) ; 1 pour un animal de compagnie. */
  count?: number;
  age?: string;
  sex?: "male" | "femelle" | "inconnu";
  breed?: string;
}

export interface PreRegRequest {
  v: 1;
  id: string;
  owner: { name: string; phone: string; whatsapp?: string; city?: string; email?: string };
  animals: PreRegAnimal[];
  reason: string;
  urgent: boolean;
  /** Date souhaitée pour le rendez-vous ou la visite (AAAA-MM-JJ). */
  preferredDate?: string;
  /** À domicile ou à la ferme plutôt qu'au cabinet. */
  atHome?: boolean;
  consent: boolean;
  createdAt: string;
}

/** Ce que porte le lien envoyé au propriétaire. */
export interface PreRegLinkInfo {
  clinic: string;
  whatsapp: string;
  /** Adresse de la clinique où ouvrir la demande reçue (même site que Cliva). */
  origin?: string;
}

export const PREREG_SPECIES = ["Chien", "Chat", "Lapin", "Oiseau", "Volaille", "Bovin", "Ovin", "Caprin", "Porcin", "Équidé", "Poisson", "Autre"];
export const HERD_LIKE = new Set(["Volaille", "Bovin", "Ovin", "Caprin", "Porcin", "Poisson"]);

const txt = (x: unknown, n: number) => (typeof x === "string" ? x.replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n) : "");

export function cleanPreReg(r: Partial<PreRegRequest>, now: string): PreRegRequest | string {
  const o = (r.owner ?? {}) as Partial<PreRegRequest["owner"]>;
  const name = txt(o.name, 80);
  const phone = txt(o.phone, 30);
  if (name.length < 2) return "Indiquez votre nom.";
  if (phone.replace(/\D/g, "").length < 8) return "Indiquez un numéro de téléphone joignable.";
  const email = txt(o.email, 120);
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return "Adresse e-mail invalide.";
  const animals = (Array.isArray(r.animals) ? r.animals : [])
    .slice(0, 10)
    .map((a) => ({
      species: PREREG_SPECIES.includes(a?.species ?? "") ? a.species : txt(a?.species, 30) || "Autre",
      name: txt(a?.name, 40) || undefined,
      count: Number.isFinite(a?.count) && (a!.count as number) >= 1 ? Math.min(100000, Math.round(a!.count as number)) : 1,
      age: txt(a?.age, 30) || undefined,
      sex: a?.sex === "male" || a?.sex === "femelle" ? a.sex : undefined,
      breed: txt(a?.breed, 40) || undefined,
    }));
  if (!animals.length) return "Ajoutez au moins un animal.";
  const reason = txt(r.reason, 600);
  if (reason.length < 3) return "Indiquez le motif (ce qui ne va pas, ou ce que vous souhaitez).";
  if (!r.consent) return "Merci d'accepter que la clinique enregistre ces informations pour vous recontacter.";
  const day = typeof r.preferredDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.preferredDate) ? r.preferredDate : undefined;
  return {
    v: 1,
    id: txt(r.id, 40) || `pre-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    owner: { name, phone, whatsapp: txt(o.whatsapp, 30) || undefined, city: txt(o.city, 80) || undefined, email: email || undefined },
    animals,
    reason,
    urgent: !!r.urgent,
    preferredDate: day,
    atHome: !!r.atHome,
    consent: true,
    createdAt: txt(r.createdAt, 30) || now,
  };
}

export const PREREG_PREFIX = "CLIVA-INSCRIPTION.";
export const preRegCode = (r: PreRegRequest) => `${PREREG_PREFIX}${toB64url(JSON.stringify(r))}`;

/** Trouve et lit toutes les demandes dans un texte collé (message WhatsApp, e-mail). */
export function readPreRegCodes(text: string, now: string): { ok: PreRegRequest[]; errors: string[] } {
  const codes = text.match(/CLIVA-INSCRIPTION\.[A-Za-z0-9_-]+/g) ?? [];
  const ok: PreRegRequest[] = [];
  const errors: string[] = [];
  for (const c of codes) {
    try {
      const r = cleanPreReg(JSON.parse(fromB64url(c.slice(PREREG_PREFIX.length))) as PreRegRequest, now);
      if (typeof r === "string") errors.push(r);
      else ok.push(r);
    } catch {
      errors.push("Code de demande illisible (message incomplet ?).");
    }
  }
  return { ok, errors };
}

export const encodeLinkInfo = (i: PreRegLinkInfo) => toB64url(JSON.stringify({ c: i.clinic.slice(0, 80), w: i.whatsapp.replace(/[^\d+]/g, "").slice(0, 20), o: i.origin?.slice(0, 120) }));
export function decodeLinkInfo(s: string | null): PreRegLinkInfo | null {
  if (!s) return null;
  try {
    const o = JSON.parse(fromB64url(s)) as { c?: string; w?: string; o?: string };
    const clinic = txt(o.c, 80);
    const whatsapp = (o.w ?? "").replace(/[^\d+]/g, "");
    if (!clinic || whatsapp.replace(/\D/g, "").length < 8) return null;
    return { clinic, whatsapp, origin: typeof o.o === "string" && /^https?:\/\//.test(o.o) ? o.o : undefined };
  } catch {
    return null;
  }
}

/** Numéro international pour wa.me (Côte d'Ivoire par défaut si le numéro est local). */
export const waNumber = (n: string) => {
  const d = n.replace(/\D/g, "");
  return n.trim().startsWith("+") || d.startsWith("225") || d.length > 10 ? d : `225${d}`;
};

export function speciesLine(a: PreRegAnimal) {
  return `${a.count && a.count > 1 ? `${a.count} × ` : ""}${a.species}${a.name ? ` « ${a.name} »` : ""}${a.breed ? `, ${a.breed}` : ""}${a.age ? `, ${a.age}` : ""}${a.sex ? `, ${a.sex}` : ""}`;
}

/** Message envoyé par le propriétaire à la clinique : lisible, avec le lien qui range la demande dans Cliva. */
export function preRegMessage(r: PreRegRequest, info: PreRegLinkInfo) {
  const code = preRegCode(r);
  const open = info.origin ? `${info.origin.replace(/\/$/, "")}/clients/inscriptions?code=${encodeURIComponent(code)}` : "";
  return [
    `Bonjour ${info.clinic}, je souhaite m'enregistrer.`,
    `Nom : ${r.owner.name} · ${r.owner.phone}${r.owner.city ? ` · ${r.owner.city}` : ""}`,
    `Animal(aux) : ${r.animals.map(speciesLine).join(" ; ")}`,
    `Motif : ${r.reason}${r.urgent ? " (URGENT)" : ""}`,
    r.preferredDate ? `Date souhaitée : ${r.preferredDate.split("-").reverse().join("/")}${r.atHome ? " (à domicile / à la ferme)" : ""}` : r.atHome ? "À domicile / à la ferme" : "",
    "",
    open ? `Pour la clinique (ouvre la fiche dans Cliva) : ${open}` : `Code pour Cliva : ${code}`,
  ]
    .filter((x) => x !== "")
    .join("\n");
}
