"use client";

import { entryClosed, pilotOf } from "@/lib/opening";
import type { ReactNode } from "react";
import PilotStrip from "./PilotStrip";

/** Fonction à l'intérieur d'une page, que l'éditeur peut ouvrir, fermer ou mettre à l'essai (lib/opening.ts, ZONES). */
export default function Zone({ id, children }: { id: string; children: ReactNode }) {
  if (entryClosed(id)) return null;
  if (!pilotOf(id)) return <>{children}</>;
  return <div className="space-y-2"><PilotStrip id={id} />{children}</div>;
}
export const zoneOpen = (id: string) => !entryClosed(id);
