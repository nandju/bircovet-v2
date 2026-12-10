"use client";

import AppModal from "@/components/common/AppModal";
import { SelectField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useOptions } from "@/hooks/useOptions";
import { phoneKey } from "@/lib/clientActivity";
import { convertQuote } from "@/lib/services/invoicesService";
import type { Quote } from "@/lib/types";
import { useState } from "react";

/** Devis accepté d'une personne sans fiche : créer sa fiche (et celle de l'animal) ou choisir un client existant, puis facturer. */
export function ProspectConvertModal({ quote, onClose, onDone }: { quote: Quote; onClose: () => void; onDone: (invoiceId: string) => void }) {
  const { db, run } = useDemo();
  const opts = useOptions();
  const p = quote.prospect;
  const known = p?.phone ? db.clients.find((c) => !c.isWalkIn && phoneKey(c.phone) === phoneKey(p.phone!)) : undefined;
  const [mode, setMode] = useState<"nouveau" | "existant">(known ? "existant" : "nouveau");
  const [clientId, setClientId] = useState(known?.id ?? "");
  const [phone, setPhone] = useState(p?.phone ?? "");
  const go = () => {
    const r = run(convertQuote, mode === "existant" ? { id: quote.id, clientId } : { id: quote.id, phone });
    if (r.ok && r.data) {
      onClose();
      onDone(r.data as string);
    }
  };
  return (
    <AppModal isOpen onClose={onClose} title={`Facturer le devis ${quote.code}`} description={`${p?.name ?? ""} n'a pas encore de fiche client.`}
      footer={<><Button size="sm" variant="outline" onClick={onClose}>Annuler</Button><Button size="sm" onClick={go} disabled={mode === "existant" ? !clientId : phone.replace(/\D/g, "").length < 8}>Créer la facture</Button></>}>
      <div className="space-y-3">
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-1.5"><input type="radio" checked={mode === "nouveau"} onChange={() => setMode("nouveau")} /> Créer sa fiche</label>
          <label className="flex items-center gap-1.5"><input type="radio" checked={mode === "existant"} onChange={() => setMode("existant")} /> Client déjà enregistré</label>
        </div>
        {known && <p className="text-theme-xs text-warning-700">Ce numéro est déjà celui de {known.name}.</p>}
        {mode === "nouveau" ? (
          <>
            <TextField label="Téléphone" type="tel" required value={phone} onChange={setPhone} hint={`Fiche créée au nom de « ${p?.name ?? ""} »${p?.animal && p.species ? `, avec ${p.animal} (${p.species})` : ""}, à compléter ensuite.`} />
          </>
        ) : (
          <SelectField label="Client" required value={clientId} onChange={setClientId} options={opts.clients} />
        )}
      </div>
    </AppModal>
  );
}
