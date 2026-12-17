"use client";
import { DriveFolderLink, DriveNameHint } from "@/components/common/DriveLink";
import { driveFileName } from "@/lib/driveFolders";

import AppModal from "@/components/common/AppModal";
import ComponentCard from "@/components/common/ComponentCard";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { SelectField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { CONSENT_TEMPLATES } from "@/lib/consentTemplates";
import { formatDate } from "@/lib/format";
import { addSignedConsent, removeSignedConsent } from "@/lib/services/consentService";
import { compressImage } from "@/utils/image";
import { useRef, useState } from "react";

/**
 * Consentements signés sur papier : on photographie le papier (ou on colle le lien du scan sur Drive),
 * pour retrouver d'un coup d'œil ce que le propriétaire a accepté.
 */
export default function SignedConsentsCard({ patientId, consultationId, readOnly }: { patientId: string; consultationId?: string; readOnly?: boolean }) {
  const { db, run, today } = useDemo();
  const p = db.patients.find((x) => x.id === patientId);
  const owner = db.clients.find((c) => c.id === p?.ownerId);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<string | null>(null);
  const [del, setDel] = useState<string | null>(null);
  const [type, setType] = useState(CONSENT_TEMPLATES[0]?.id ?? "autre");
  const [other, setOther] = useState("");
  const [date, setDate] = useState(today);
  const [signedBy, setSignedBy] = useState("");
  const [url, setUrl] = useState("");
  const [photo, setPhoto] = useState<string | undefined>();
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  if (!p) return null;
  const list = (p.signedConsents ?? []).filter((c) => !consultationId || c.consultationId === consultationId || !c.consultationId);
  const reset = () => { setType(CONSENT_TEMPLATES[0]?.id ?? "autre"); setOther(""); setDate(today); setSignedBy(owner?.name ?? ""); setUrl(""); setPhoto(undefined); setNote(""); setErr(""); };
  const pick = async (f?: File) => {
    setErr("");
    if (!f) return;
    try {
      setPhoto(await compressImage(f, 1280, 0.72));
    } catch {
      setErr("Image illisible.");
    }
  };
  const title = type === "autre" ? other : CONSENT_TEMPLATES.find((t) => t.id === type)?.title ?? other;
  return (
    <ComponentCard
      title="Consentements signés"
      desc="Le papier signé, photographié ou scanné : on voit tout de suite ce que le propriétaire a accepté."
      actions={!readOnly && <Button size="sm" variant="outline" onClick={() => { reset(); setOpen(true); }}>+ Consentement signé</Button>}
    >
      {list.length === 0 ? (
        <p className="text-theme-sm text-gray-500">Aucun consentement signé enregistré.</p>
      ) : (
        <ul className="divide-y divide-gray-100 dark:divide-gray-800" data-testid="signed-consents">
          {list.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 py-2">
              {c.photo ? (
                <button type="button" onClick={() => setView(c.photo!)} className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700" aria-label={`Voir le papier signé : ${c.title}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={c.photo} alt="" className="h-full w-full object-cover" />
                </button>
              ) : (
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-theme-xs text-gray-500 dark:bg-white/5">PDF</span>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-gray-800 dark:text-white/90">{c.title}</p>
                <p className="text-theme-xs text-gray-500">Signé le {formatDate(c.date)} par {c.signedBy}{c.note ? ` · ${c.note}` : ""}</p>
              </div>
              {c.url && <a href={c.url} target="_blank" rel="noopener noreferrer" className="text-theme-sm text-brand-600 hover:underline">Ouvrir le scan ↗</a>}
              {!readOnly && <Button size="xs" variant="ghost" onClick={() => setDel(c.id)}>Retirer</Button>}
            </li>
          ))}
        </ul>
      )}
      {open && (
        <AppModal isOpen onClose={() => setOpen(false)} title="Consentement signé" description="Photographiez le papier signé, ou collez le lien du scan (Google Drive partagé avec la clinique)."
          footer={<><Button size="sm" variant="outline" onClick={() => setOpen(false)}>Annuler</Button><Button size="sm" onClick={() => { const r = run(addSignedConsent, { patientId, consent: { type, title, date, signedBy, consultationId, url, photo, note } }); if (r.ok) setOpen(false); }}>Enregistrer</Button></>}>
          <div className="space-y-3">
            <SelectField label="Type de consentement" value={type} onChange={setType} options={[...CONSENT_TEMPLATES.map((t) => ({ value: t.id, label: t.title })), { value: "autre", label: "Autre" }]} />
            {type === "autre" && <TextField label="Intitulé" value={other} onChange={setOther} placeholder="Ex. Consentement : césarienne" />}
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Date de signature
                <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} className="mt-1 h-11 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700" />
              </label>
              <TextField label="Signé par" value={signedBy} onChange={setSignedBy} placeholder="Nom du propriétaire" />
            </div>
            <TextField label="Lien du scan (Google Drive…) — recommandé" value={url} onChange={setUrl} placeholder="https://drive.google.com/…" />
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <DriveFolderLink folder="consentements" />
              <DriveNameHint name={driveFileName({ date, code: p?.code, name: p?.name, type: `consentement-${type === "autre" ? other || "autre" : type}` })} />
            </div>
            <TextField label="Note (facultatif)" value={note} onChange={setNote} placeholder="Ex. coût estimé accepté : 45 000 F" />
            <div>
              <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-400">Ou photo du papier signé</p>
              <div className="flex flex-wrap items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {photo && <img src={photo} alt="Papier signé" className="h-20 rounded-lg border border-gray-200 dark:border-gray-700" />}
                <Button size="sm" variant="outline" onClick={() => camera.current?.click()}>Prendre une photo</Button>
                <Button size="sm" variant="ghost" onClick={() => gallery.current?.click()}>Choisir une image</Button>
                {photo && <Button size="sm" variant="ghost" onClick={() => setPhoto(undefined)}>Retirer</Button>}
              </div>
              <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => void pick(e.target.files?.[0])} />
              <input ref={gallery} type="file" accept="image/*" hidden onChange={(e) => void pick(e.target.files?.[0])} />
              {err && <p className="mt-1 text-theme-xs text-error-600">{err}</p>}
            </div>
          </div>
        </AppModal>
      )}
      {view && (
        <AppModal isOpen onClose={() => setView(null)} size="lg" title="Papier signé">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={view} alt="Papier signé" className="mx-auto max-h-[75vh]" />
        </AppModal>
      )}
      <ConfirmDialog isOpen={!!del} onClose={() => setDel(null)} title="Retirer le consentement" tone="danger" message="Le consentement sera retiré de la fiche (l'action reste au journal)." reasonLabel="Motif" onConfirm={(reason) => run(removeSignedConsent, { patientId, id: del!, reason }).ok} />
    </ComponentCard>
  );
}
