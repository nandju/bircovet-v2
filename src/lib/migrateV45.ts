/**
 * Schéma v45 : rapports d'examens complémentaires, journées ajoutées par la clinique, publicités venues de l'éditeur.
 * Toutes les bases : les publicités créées auparavant par la clinique deviennent des publicités de l'éditeur
 * (elles seront remplacées à la prochaine réception) ; les actualités de la clinique restent les siennes.
 * Démonstration : un rapport d'échographie (image d'exemple) et une journée « Campagne de vaccination antirabique ».
 */
import type { DemoDB, ExamReport } from "./types";

const svg = (label: string) => {
  const s = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480"><rect width="640" height="480" fill="#111"/><path d="M320 40 L600 440 L40 440 Z" fill="#2a2a2a"/><ellipse cx="320" cy="300" rx="90" ry="60" fill="#555"/><text x="24" y="40" font-family="Arial" font-size="22" fill="#ddd">${label}</text></svg>`;
  return `data:image/svg+xml;base64,${typeof btoa === "function" ? btoa(unescape(encodeURIComponent(s))) : Buffer.from(s).toString("base64")}`;
};

export function migrateToV45(db: DemoDB, now: string, demo = false): DemoDB {
  // Différence avec le client : chez nous les annonces du cabinet restent les siennes
  // (pas de publicités « de l'éditeur ») — db.announcements n'est pas converti.
  const announcements = db.announcements ?? [];
  let examReports = db.examReports ?? [];
  let clinicDays = db.clinicDays ?? [];
  if (demo && !examReports.length) {
    const c = [...db.consultations].filter((x) => !x.legacy && x.status === "valide").sort((a, b) => b.date.localeCompare(a.date))[0];
    const p = c ? db.patients.find((x) => x.id === c.patientId) : undefined;
    const vet = c?.vetId ?? db.users.find((u) => u.roleId === "vet")?.id ?? "";
    if (c && p) {
      const r: ExamReport = {
        id: "rap-demo-1", code: "RAP-0001", patientId: p.id, clientId: p.ownerId, consultationId: c.id, kind: "echographie", title: "Échographie abdominale (exemple)",
        date: c.date.slice(0, 10), indication: c.reason, technique: "Sonde microconvexe, animal à jeun (exemple)",
        findings: "Texte d'exemple : décrivez ici les organes examinés et ce que vous observez.",
        images: [{ id: "img-demo-1", dataUrl: svg("Image d'exemple (démonstration)"), caption: "Coupe longitudinale (exemple)" }],
        conclusion: "Conclusion d'exemple, à remplacer par celle du vétérinaire.", advice: [], followUp: { text: "Contrôle conseillé (exemple)" },
        vetId: vet, status: "brouillon", authorId: vet, createdAt: now,
      };
      examReports = [r];
    }
  }
  if (demo && !clinicDays.length) {
    const author = db.users.find((u) => u.roleId === "dg")?.id ?? "";
    clinicDays = [{ id: "jour-demo-1", title: "Campagne de vaccination antirabique (exemple)", kind: "campagne", cat: "sante", recurrence: "annuelle", md: "09-28", days: 14, idea: "Annoncer la campagne deux semaines avant sur la page du cabinet.", remindDays: 21, createdById: author, createdAt: now }];
  }
  return { ...db, schemaVersion: 45, announcements, examReports, clinicDays, counters: { ...db.counters, examReport: Math.max(db.counters.examReport ?? 0, examReports.length) } };
}
