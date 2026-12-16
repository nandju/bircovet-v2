/** Accueil personnalisé : chaque personne range, masque et dimensionne ses blocs, et épingle ses graphiques. */
import type { DashboardPrefs, DashboardSpan } from "../types";
import { fail, produce, type Service } from "./core";

type View = "clinique" | "rural" | "gestion";
const SPANS: DashboardSpan[] = [4, 6, 8, 12];

export const saveDashboardPrefs: Service<{ view?: View; blocks?: { id: string; span: DashboardSpan; hidden?: boolean }[]; charts?: string[]; reset?: boolean; reportHidden?: string[] }> = (db, ctx, input) =>
  produce(db, (d) => {
    d.dashboardPrefs ??= [];
    let p = d.dashboardPrefs.find((x) => x.userId === ctx.user.id);
    if (!p) {
      p = { userId: ctx.user.id, views: {}, charts: [], updatedAt: ctx.now } satisfies DashboardPrefs;
      d.dashboardPrefs.push(p);
    }
    if (input.view && input.reset) delete p.views[input.view];
    else if (input.view && input.blocks) {
      const seen = new Set<string>();
      const blocks = input.blocks.filter((b) => b.id && !seen.has(b.id) && seen.add(b.id));
      if (blocks.some((b) => !SPANS.includes(b.span))) fail("Largeur de bloc invalide.");
      if (blocks.length > 60) fail("Trop de blocs.");
      p.views[input.view] = blocks.map((b) => ({ id: b.id, span: b.span, hidden: b.hidden || undefined }));
    }
    if (input.reportHidden) p.reportHidden = [...new Set(input.reportHidden.filter((x) => /^[a-z0-9-]{1,40}$/.test(x)))].slice(0, 60);
    if (input.charts) {
      if (input.charts.length > 20) fail("Vingt graphiques épinglés au plus.");
      p.charts = [...new Set(input.charts)];
    }
    p.updatedAt = ctx.now;
    return { message: input.reset ? "Accueil remis comme à l'origine." : input.charts && !input.blocks ? "Graphiques de l'accueil mis à jour." : "Disposition de l'accueil enregistrée." };
  });
