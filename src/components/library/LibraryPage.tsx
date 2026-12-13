"use client";

import { greetName } from "@/lib/humanText";
import { waText } from "@/lib/humanText";
import { signed } from "@/lib/messageSignature";

/**
 * Bibliothèque de liens : le titre et le lien de chaque document (PDF de formation, fiches techniques…),
 * rangé sur Google Drive ou ailleurs. Interne à l'équipe, ou partageable : on copie le lien ou on l'envoie
 * au client par WhatsApp pour qu'il le télécharge depuis votre Drive partagé.
 */
import ComponentCard from "@/components/common/ComponentCard";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import EmptyState from "@/components/common/EmptyState";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { FormGrid, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { Modal } from "@/components/ui/modal";
import { useDemo } from "@/context/DemoStoreContext";
import { useToast } from "@/context/ToastContext";
import { useOptions } from "@/hooks/useOptions";
import { waNumber } from "@/lib/followup";
import { normalize } from "@/lib/format";
import { linkKind } from "@/lib/protocols";
import { deleteLibraryItem, saveLibraryItem, type LibraryInput } from "@/lib/services/libraryService";
import type { LibraryItem } from "@/lib/types";
import { cn } from "@/utils";
import { useMemo, useState } from "react";

const CATEGORIES = ["Formation interne", "Fiches techniques", "Protocoles", "Élevage", "Alimentation", "Conseils aux propriétaires", "Réglementation", "Divers"];
const EMPTY: LibraryInput = { title: "", url: "", category: "Fiches techniques", audience: "interne", description: "", tags: [] };

export default function LibraryPage() {
  const { db, run, can } = useDemo();
  const toast = useToast();
  const opts = useOptions();
  const items = useMemo(() => db.library ?? [], [db.library]);
  const [q, setQ] = useState("");
  const [aud, setAud] = useState<"" | LibraryItem["audience"]>("");
  const [cat, setCat] = useState("");
  const [edit, setEdit] = useState<LibraryInput | null>(null);
  const [del, setDel] = useState<LibraryItem | null>(null);
  const [send, setSend] = useState<LibraryItem | null>(null);
  const [to, setTo] = useState("");
  const canEdit = can("documents", "create") || can("documents", "update");
  const cats = [...new Set([...CATEGORIES, ...items.map((i) => i.category)])];
  const rows = useMemo(() => {
    const t = normalize(q);
    return items.filter((i) => (!aud || i.audience === aud) && (!cat || i.category === cat) && (!t || normalize(`${i.title} ${i.description ?? ""} ${(i.tags ?? []).join(" ")} ${i.category}`).includes(t)));
  }, [items, q, aud, cat]);
  const grouped = cats.map((c) => ({ c, list: rows.filter((r) => r.category === c) })).filter((g) => g.list.length);
  const copy = (i: LibraryItem) => {
    void navigator.clipboard?.writeText(i.url).then(() => toast.show("success", "Lien copié."), () => toast.show("error", "Copie impossible : sélectionnez le lien à la main."));
  };
  const client = db.clients.find((c) => c.id === to);
  const waLink = send && client ? `https://wa.me/${waNumber(client.phoneCode, client.phone)}?text=${waText(signed(db, `Bonjour ${greetName(client)}, voici le document « ${send.title} » : ${send.url}\nVous pouvez le télécharger depuis ce lien. — ${db.settings.clinicName}`))}` : "";

  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb pageTitle="Bibliothèque de liens" subtitle="Documents rangés sur votre Drive : formation interne et documents à partager aux clients" actions={canEdit && <Button size="sm" onClick={() => setEdit({ ...EMPTY })}>Ajouter un document</Button>} />
      <div className="flex flex-wrap items-end gap-2">
        <TextField label="Rechercher" value={q} onChange={setQ} placeholder="Titre, mot-clé…" className="min-w-56 flex-1" />
        <div role="tablist" className="flex gap-1 rounded-full bg-gray-100 p-1 dark:bg-white/5">
          {([["", "Tous"], ["interne", "Interne"], ["client", "À partager aux clients"]] as const).map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={aud === k} onClick={() => setAud(k)} className={cn("rounded-full px-3 py-1.5 text-theme-xs font-medium", aud === k ? "bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white" : "text-gray-500")}>{l}</button>
          ))}
        </div>
        <SelectField label="Catégorie" value={cat} onChange={setCat} options={cats.map((c) => ({ value: c, label: c }))} allowEmpty placeholder="Toutes" className="min-w-48" />
      </div>
      {rows.length === 0 ? (
        <EmptyState title="Aucun document" description={items.length ? "Aucun document ne correspond à la recherche." : "Ajoutez le titre et le lien d'un document rangé sur votre Drive (PDF de formation, fiche technique…)."} />
      ) : (
        grouped.map((g) => (
          <ComponentCard key={g.c} title={`${g.c} (${g.list.length})`} collapsible="open" foldKey={`biblio-${g.c}`}>
            <ul className="divide-y divide-gray-100 dark:divide-gray-800">
              {g.list.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <a href={i.url} target="_blank" rel="noreferrer" className="font-medium text-gray-900 hover:underline dark:text-white">{i.title}</a>
                    <span className={cn("ms-2 rounded-full px-2 py-0.5 text-[11px] font-medium", i.audience === "client" ? "bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300" : "bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300")}>{i.audience === "client" ? "Partageable" : "Interne"}</span>
                    <span className="block text-theme-xs text-gray-500">{linkKind(i.url).label}{i.description ? ` · ${i.description}` : ""}{i.tags?.length ? ` · ${i.tags.join(", ")}` : ""}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <a href={i.url} target="_blank" rel="noreferrer" className="rounded-lg border border-gray-200 px-3 py-1.5 text-theme-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5">Ouvrir</a>
                    <Button size="xs" variant="outline" onClick={() => copy(i)}>Copier le lien</Button>
                    {i.audience === "client" && <Button size="xs" variant="soft" onClick={() => { setSend(i); setTo(""); }}>Envoyer à un client</Button>}
                    {canEdit && <Button size="xs" variant="ghost" onClick={() => setEdit({ id: i.id, title: i.title, url: i.url, category: i.category, audience: i.audience, description: i.description, tags: i.tags })}>Modifier</Button>}
                    {canEdit && <Button size="xs" variant="ghost" onClick={() => setDel(i)}>Retirer</Button>}
                  </div>
                </li>
              ))}
            </ul>
          </ComponentCard>
        ))
      )}

      {edit && (
        <Modal isOpen onClose={() => setEdit(null)} className="max-w-lg p-6">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">{edit.id ? "Modifier le document" : "Ajouter un document"}</h3>
          <div className="mt-4 space-y-3">
            <TextField label="Titre" required value={edit.title} onChange={(title) => setEdit({ ...edit, title })} placeholder="Ex. Guide de la vaccination du chiot (PDF)" />
            <TextField label="Lien" required value={edit.url} onChange={(url) => setEdit({ ...edit, url })} placeholder="https://drive.google.com/…" hint="Sur Google Drive : Partager → « Tous les utilisateurs disposant du lien » pour qu'un client puisse l'ouvrir." />
            <FormGrid>
              <SelectField label="Catégorie" value={edit.category} onChange={(category) => setEdit({ ...edit, category })} options={cats.map((c) => ({ value: c, label: c }))} />
              <SelectField label="Pour qui" value={edit.audience} onChange={(a) => setEdit({ ...edit, audience: a as LibraryItem["audience"] })} options={[{ value: "interne", label: "Interne (équipe, formation)" }, { value: "client", label: "Partageable aux clients" }]} />
            </FormGrid>
            <TextAreaField label="Description (facultatif)" value={edit.description ?? ""} onChange={(description) => setEdit({ ...edit, description })} rows={2} />
            <TextField label="Mots-clés (séparés par des virgules)" value={(edit.tags ?? []).join(", ")} onChange={(x) => setEdit({ ...edit, tags: x.split(",") })} placeholder="chiot, vaccin, rage" />
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => setEdit(null)}>Annuler</Button>
            <Button size="sm" onClick={() => { if (run(saveLibraryItem, edit).ok) setEdit(null); }}>Enregistrer</Button>
          </div>
        </Modal>
      )}
      {send && (
        <Modal isOpen onClose={() => setSend(null)} className="max-w-md p-6">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">Envoyer « {send.title} »</h3>
          <p className="mt-1 text-sm text-gray-500">Le client reçoit le lien par WhatsApp et télécharge le document depuis votre Drive partagé.</p>
          <div className="mt-4">
            <SelectField label="Client" value={to} onChange={setTo} options={opts.clients} placeholder="Choisir le client" />
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => setSend(null)}>Fermer</Button>
            {waLink ? <a href={waLink} target="_blank" rel="noreferrer" onClick={() => setSend(null)} className="inline-flex items-center rounded-lg bg-[#25D366] px-4 py-2 text-sm font-medium text-white">Envoyer par WhatsApp</a> : <Button size="sm" disabled>Envoyer par WhatsApp</Button>}
          </div>
        </Modal>
      )}
      <ConfirmDialog isOpen={!!del} onClose={() => setDel(null)} tone="danger" title="Retirer ce lien ?" confirmLabel="Retirer" message={`« ${del?.title ?? ""} » sera retiré de la bibliothèque. Le fichier reste sur votre Drive.`} onConfirm={() => (del ? run(deleteLibraryItem, { id: del.id }).ok : false)} />
    </div>
  );
}
