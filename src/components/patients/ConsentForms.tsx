"use client";

import AppModal from "@/components/common/AppModal";
import { SelectField, TextAreaField, TextField } from "@/components/form/Field";
import { PrintFrame, PrintHeader } from "@/components/print/PrintSheet";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { CONSENT_TEMPLATES } from "@/lib/consentTemplates";
import { formatDate } from "@/lib/format";
import { useState } from "react";

/** Bouton « Consentement » : choisir un modèle, préciser l'acte et le coût, relire le texte, imprimer pour signature. */
export default function ConsentButton({ patientId, act = "", label = "Consentement", onClosed }: { patientId: string; act?: string; label?: string; /** Ouvert depuis un menu : pas de bouton, prévient à la fermeture. */ onClosed?: () => void }) {
  const { db, today } = useDemo();
  const [open, setOpen] = useState(!!onClosed);
  const [print, setPrint] = useState(false);
  const [tplId, setTplId] = useState("chirurgie");
  const [acte, setActe] = useState(act);
  const [cout, setCout] = useState("");
  const [devenir, setDevenir] = useState("");
  const [body, setBody] = useState("");
  const tpl = CONSENT_TEMPLATES.find((t) => t.id === tplId)!;
  const fill = (t = tpl) => t.body.replaceAll("{acte}", acte.trim() || "……………………………………").replaceAll("{cout}", cout.trim() || "……………… FCFA").replaceAll("{devenir}", devenir.trim() || "incinération / restitution / autre : ………………");
  const pt = db.patients.find((p) => p.id === patientId);
  const owner = db.clients.find((c) => c.id === pt?.ownerId);
  return (
    <>
      {!onClosed && <Button size="sm" variant="outline" onClick={() => { setOpen(true); setBody(""); }}>{label}</Button>}
      {open && (
        <AppModal isOpen onClose={() => { setOpen(false); onClosed?.(); }} size="lg" title="Formulaire de consentement" description="Modèle générique : relisez-le et adaptez-le à votre pratique avant de le faire signer."
          footer={<><Button size="sm" variant="outline" onClick={() => { setOpen(false); onClosed?.(); }}>Fermer</Button><Button size="sm" onClick={() => { if (!body) setBody(fill()); setPrint(true); }}>Imprimer pour signature</Button></>}>
          <div className="space-y-3">
            <SelectField label="Modèle" value={tplId} onChange={(x) => { setTplId(x); setBody(""); }} options={CONSENT_TEMPLATES.map((t) => ({ value: t.id, label: t.title }))} />
            {tpl.needsAct ? (
              <>
                <TextField label="Acte ou soins prévus" value={acte} onChange={(x) => { setActe(x); setBody(""); }} placeholder="Ex. ovariectomie, détartrage sous anesthésie" />
                <TextField label="Coût estimé" value={cout} onChange={(x) => { setCout(x); setBody(""); }} placeholder="Ex. 45 000 à 60 000 FCFA" />
                {tpl.body.includes("{devenir}") && <TextField label="Devenir du corps" value={devenir} onChange={(x) => { setDevenir(x); setBody(""); }} placeholder="Ex. incinération" />}
              </>
            ) : (
              <TextField label="Devenir du corps" value={devenir} onChange={(x) => { setDevenir(x); setBody(""); }} placeholder="Ex. restitution au propriétaire" />
            )}
            <TextAreaField label="Texte imprimé (modifiable)" rows={10} value={body || fill()} onChange={setBody} />
          </div>
        </AppModal>
      )}
      <PrintFrame open={print} onClose={() => { setPrint(false); onClosed?.(); }} title={tpl.title}>
        <article className="mx-auto w-[190mm] bg-white p-[10mm] text-[11.5px] leading-relaxed text-gray-900">
          <PrintHeader forClient title={tpl.title} />
          <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1">
            <p><strong>Animal :</strong> {pt ? `${pt.name} · ${pt.species}${pt.breed ? ` ${pt.breed}` : ""}` : "—"}</p>
            <p><strong>Identification :</strong> {pt?.chip || pt?.code || "—"}</p>
            <p><strong>Propriétaire :</strong> {owner?.name ?? "—"}</p>
            <p><strong>Téléphone :</strong> {owner?.phone || "—"}</p>
          </div>
          <div className="mt-4 whitespace-pre-line">{body || fill()}</div>
          <p className="mt-4">Fait à …………………………, le {formatDate(today)}.</p>
          <div className="mt-8 grid grid-cols-2 gap-10">
            <div className="border-t border-gray-500 pt-1 text-center text-[10.5px]">Signature du propriétaire<br />précédée de « Lu et approuvé »</div>
            <div className="border-t border-gray-500 pt-1 text-center text-[10.5px]">Signature et cachet du vétérinaire</div>
          </div>
        </article>
      </PrintFrame>
    </>
  );
}
