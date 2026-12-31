"use client";

import AppModal from "@/components/common/AppModal";
import { FormGrid, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useRouter } from "@/i18n/navigation";
import { SpeciesPicker } from "@/components/common/SpeciesTags";
import { uid } from "@/lib/format";
import { PROTOCOL_CATS } from "@/lib/protocols";
import { saveProtocol, type ProtocolInput } from "@/lib/services/protocolsService";
import type { ProtocolCategory } from "@/lib/types";
import { useEffect, useState } from "react";

/** Saisie simple : une ligne = une étape (« ! » devant = étape critique), une ligne = un lien « Nom | adresse ». */
export default function ProtocolEditor({ value, onClose }: { value: ProtocolInput | null; onClose: () => void }) {
  const { run } = useDemo();
  const router = useRouter();
  const [v, setV] = useState<ProtocolInput | null>(null);
  const [steps, setSteps] = useState("");
  const [mats, setMats] = useState("");
  const [links, setLinks] = useState("");
  useEffect(() => {
    if (!value) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initialisation à l'ouverture
    setV(value);
    setSteps(value.steps.map((s) => `${s.critical ? "! " : ""}${s.text}`).join("\n"));
    setMats(value.materials.join("\n"));
    setLinks(value.links.map((l) => `${l.label} | ${l.url}`).join("\n"));
  }, [value]);
  if (!value || !v) return null;
  const save = () => {
    const input: ProtocolInput = {
      ...v,
      steps: steps.split("\n").map((s) => s.trim()).filter(Boolean).map((s) => ({ id: uid("st"), text: s.replace(/^!\s*/, ""), critical: s.startsWith("!") })),
      materials: mats.split("\n").map((s) => s.trim()).filter(Boolean),
      links: links.split("\n").map((s) => s.trim()).filter(Boolean).map((s) => { const [a, b] = s.includes("|") ? s.split("|") : [s, s]; return { label: a.trim(), url: (b ?? a).trim() }; }),
    };
    const r = run(saveProtocol, input);
    if (r.ok) {
      onClose();
      if (!v.id && r.data) router.push(`/protocoles/${r.data}`);
    }
  };
  return (
    <AppModal isOpen onClose={onClose} size="lg" title={v.id ? "Modifier la fiche" : "Nouvelle fiche"} description="Les modifications d'un assistant repassent la fiche en brouillon jusqu'à validation par un vétérinaire." footer={<><Button size="sm" variant="outline" onClick={onClose}>Annuler</Button><Button size="sm" onClick={save}>Enregistrer</Button></>}>
      <FormGrid>
        <TextField label="Titre" required value={v.title} onChange={(x) => setV({ ...v, title: x })} className="sm:col-span-2" />
        <SelectField label="Type de fiche" value={v.category} onChange={(x) => setV({ ...v, category: x as ProtocolCategory })} options={(Object.keys(PROTOCOL_CATS) as ProtocolCategory[]).map((k) => ({ value: k, label: PROTOCOL_CATS[k].label }))} />
        <TextField label="Pathologie / situation" value={v.subject} onChange={(x) => setV({ ...v, subject: x })} />
        <SpeciesPicker className="sm:col-span-2" value={v.species} onChange={(species) => setV({ ...v, species })} />
        <TextAreaField label="Résumé (à retenir)" value={v.summary} onChange={(x) => setV({ ...v, summary: x })} rows={2} className="sm:col-span-2" />
        <TextAreaField label="Étapes — une par ligne (« ! » au début = étape critique)" value={steps} onChange={setSteps} rows={8} className="sm:col-span-2" />
        <TextAreaField label="Matériel à prévoir — un par ligne" value={mats} onChange={setMats} rows={3} />
        <TextAreaField label="Points de vigilance" value={v.warnings} onChange={(x) => setV({ ...v, warnings: x })} rows={3} />
        <TextAreaField label="Liens (Google Docs, Drive, vidéo…) — « Nom | https://… » par ligne" value={links} onChange={setLinks} rows={2} className="sm:col-span-2" />
      </FormGrid>
    </AppModal>
  );
}
