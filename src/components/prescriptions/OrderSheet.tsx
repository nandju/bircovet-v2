"use client";

import { foodAnimal, waitText } from "@/lib/waiting";
import { purposeLabel } from "@/lib/pharma/purpose";
import { rxDrugName } from "@/lib/services/prescriptionsService";
import { PrintFrame, PrintHeader } from "@/components/print/PrintSheet";
import { useDemo } from "@/context/DemoStoreContext";
import { userName } from "@/lib/calc";
import { formatDate } from "@/lib/format";
import type { Prescription } from "@/lib/types";
import AdviceBlocks from "@/components/advice/AdviceBlocks";

const SEX: Record<string, string> = { male: "mâle", femelle: "femelle", male_castre: "mâle castré", femelle_sterilisee: "femelle stérilisée" };

/** Ordonnance imprimable (A4 portrait) : tous les médicaments, consignes, signature. */
export type OrderStranger = { owner?: string; phone?: string; pet?: string; species?: string; ref?: string };
export function OrderSheet({ lines, stranger }: { lines: Prescription[]; /** Animal pas encore enregistré : ce qui est noté sur la vente. */ stranger?: OrderStranger }) {
  const { db } = useDemo();
  const first = lines[0];
  if (!first) return null;
  const pt = db.patients.find((p) => p.id === first.patientId);
  const owner = db.clients.find((c) => c.id === (pt?.ownerId ?? first.clientId));
  const kg = pt ? [...pt.vitals].sort((a, b) => b.date.localeCompare(a.date))[0]?.weightKg : undefined;
  const human = lines.some((l) => db.products.find((p) => p.id === l.productId)?.humanUse);
  return (
    <div className="text-[11.5px] leading-snug">
      <PrintHeader forClient title={`Ordonnance ${first.orderCode ?? first.code}`} sub={<p>du {formatDate(first.date)}</p>} />
      <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1">
        <p><strong>{first.rural?"Groupe":"Animal"} :</strong> {first.rural?[first.rural.species+" × "+first.rural.count,first.rural.mark].filter(Boolean).join(" · "):pt ? `${pt.name} · ${pt.species}${pt.breed ? ` ${pt.breed}` : ""}${SEX[pt.sex] ? ` · ${SEX[pt.sex]}` : ""}` : [stranger?.pet, stranger?.species].filter(Boolean).join(" · ") || "—"}{kg ? ` · ${kg} kg` : ""}</p>
        <p><strong>Propriétaire :</strong> {owner ? `${owner.name}${owner.phone ? ` · ${owner.phone}` : ""}` : [stranger?.owner, stranger?.phone].filter(Boolean).join(" · ") || "—"}</p>
        <p><strong>Vétérinaire :</strong> {userName(db, first.vetId)}</p>
        <p><strong>Identification :</strong> {first.rural?.target??(first.rural?"À rattacher":pt?.code) ?? (stranger?.ref ? `fiche papier n° ${stranger.ref}` : "—")}</p>
      </div>
      <ol className="mt-4 space-y-3">
        {lines.map((l, i) => {
          const p = db.products.find((x) => x.id === l.productId);
          const sp = first.rural?.species ?? pt?.species ?? stranger?.species, wait = waitText(p, sp) ?? (!p && foodAnimal(sp) ? "voir la notice" : undefined), wd = wait ? `Délai d'attente : ${wait}` : "";
          return (
            <li key={l.id} className="break-inside-avoid border-b border-gray-300 pb-2">
              <p className="text-[12.5px] font-bold">{i + 1}. {rxDrugName(db, l)}{l.form ? ` — ${l.form}` : ""}{l.external ? <span className="ms-2 rounded border border-gray-500 px-1 text-[10px] font-semibold">À acheter en pharmacie</span> : null}</p>
              <p>{l.purpose ? `${purposeLabel(l.purpose)} : ` : ""}<strong>{l.dose}</strong>{l.route ? ` · voie ${l.route}` : ""}{l.frequency ? ` · ${l.frequency}` : ""}{l.duration ? ` · pendant ${l.duration}` : ""}</p>
              <p>Quantité : {l.quantity}{p && !l.genericOnly && /^\d/.test(p.saleUnit ?? "") ? " ×" : ""} {p && !l.genericOnly ? p.saleUnit?.toLowerCase() ?? "" : l.quantity > 1 ? "boîtes ou flacons" : "boîte ou flacon"}</p>
              {l.instructions && <p className="whitespace-pre-line text-gray-700">{l.instructions}</p>}
              {wd && <p className="font-semibold">{wd}</p>}
            </li>
          );
        })}
      </ol>
      {first.orderNote && <p className="mt-3 whitespace-pre-line"><strong>Consignes :</strong> {first.orderNote}</p>}
      {(first.orderAdvice ?? []).length > 0 && (
        <div className="mt-4 break-inside-avoid">
          <p className="text-[12.5px] font-bold">Conseils</p>
          <AdviceBlocks list={first.orderAdvice!} print className="mt-1.5" />
        </div>
      )}
      {human && <p className="mt-2 text-[10.5px]">Spécialité à usage humain prescrite hors AMM vétérinaire, sous la responsabilité du vétérinaire prescripteur.</p>}
      <div className="mt-10 flex justify-end">
        <div className="w-64 border-t border-gray-500 pt-1 text-center text-[10.5px]">Signature et cachet du vétérinaire</div>
      </div>
    </div>
  );
}

export function OrderPrint({ lines, onClose, toolbar, stranger }: { stranger?: OrderStranger; lines: Prescription[] | null; onClose: () => void; toolbar?: React.ReactNode }) {
  return (
    <PrintFrame open={!!lines?.length} onClose={onClose} title="Ordonnance" toolbar={toolbar}>
      {lines && <OrderSheet lines={lines} stranger={stranger} />}
    </PrintFrame>
  );
}
