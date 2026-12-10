/**
 * Mise en forme des conseils pour le client : un titre par groupe, puis une consigne par ligne, précédée d'un tiret.
 * Fonctionne avec un texte déjà en liste (« - nettoyer ») comme avec un paragraphe (découpé en phrases).
 * Une ligne qui finit par « : » ouvre un nouveau groupe (« Pour la plaie : »).
 */
export interface AdviceGroup {
  title?: string;
  items: string[];
}

const BULLET = /^\s*(?:[-–—•*·▪●]|\d+[.)])\s*/;

/** Phrases d'un paragraphe (sans couper « 2.5 », « Dr. », « etc. »). */
function sentences(p: string): string[] {
  return p
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+(?=[A-ZÀ-ÖØ-Ý«(])|\s*;\s*/)
    .map((x) => x.trim().replace(/\.$/, ""))
    .filter(Boolean);
}

const cap = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);

export function adviceGroups(title: string | undefined, body: string): AdviceGroup[] {
  const groups: AdviceGroup[] = [];
  let cur: AdviceGroup = { title: title?.trim() || undefined, items: [] };
  const flush = () => {
    if (cur.items.length || cur.title) groups.push(cur);
  };
  const open = (t: string) => {
    if (cur.items.length || cur.title) flush();
    cur = { title: cap(t.trim()), items: [] };
  };
  for (const raw of (body ?? "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (BULLET.test(line)) {
      cur.items.push(cap(line.replace(BULLET, "").trim().replace(/\.$/, "")));
      continue;
    }
    // Paragraphe : une phrase par consigne ; « Pour la plaie : … » ouvre un groupe.
    for (const sen of sentences(line)) {
      const head = sen.match(/^([^:.!?]{2,60}?)\s*:\s*(.*)$/);
      if (head) {
        open(head[1]!);
        if (head[2]) cur.items.push(...splitList(head[2]));
      } else cur.items.push(cap(sen));
    }
  }
  flush();
  // Un titre seul sans consigne suivi d'un groupe titré : on garde le titre général en tête.
  return groups.filter((g, i) => g.items.length || i === 0);
}

/** « nettoyer, laver et isoler » → trois consignes ; une phrase longue reste entière. */
function splitList(s: string): string[] {
  const t = s.trim();
  if (/[.!?]\s+[A-ZÀ-Ý]/.test(t)) return sentences(t).map(cap);
  const parts = t.split(/\s*[,;]\s*|\s+et\s+(?=\S+(?:er|ir|re)\b)/).map((x) => x.trim()).filter(Boolean);
  return (parts.length > 1 && parts.every((p) => p.length < 60) ? parts : [t]).map((x) => cap(x.replace(/\.$/, "")));
}

/** Texte pour WhatsApp ou e-mail : titres suivis de « - consigne », un groupe par paragraphe. */
export function adviceTextOf(list: { title?: string; body: string }[] | undefined): string {
  return (list ?? [])
    .flatMap((a) => adviceGroups(a.title, a.body))
    .map((g) => [g.title ? (g.items.length ? `${g.title} :` : g.title.toUpperCase()) : "", ...g.items.map((i) => `- ${i}`)].filter(Boolean).join("\n"))
    .join("\n\n");
}
