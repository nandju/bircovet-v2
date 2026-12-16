"use client";

import ComponentCard from "@/components/common/ComponentCard";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { TextAreaField, TextField } from "@/components/form/Field";
import { PrintFrame } from "@/components/print/PrintSheet";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useQueryParam } from "@/hooks/useQueryFlag";
import { Link } from "@/i18n/navigation";
import { clientName } from "@/lib/calc";
import { formatDate, formatDateTime } from "@/lib/format";
import { encodeLinkInfo, speciesLine } from "@/lib/preRegistration";
import { acceptPreRegAsClient, acceptPreRegAsProspect, importPreRegistrations, rejectPreReg, saveRegistrationSettings } from "@/lib/services/preRegistrationService";
import type { PreRegistration } from "@/lib/types";
import { cn } from "@/utils";
import QRCode from "qrcode";
import { useEffect, useMemo, useRef, useState } from "react";

const STATUS: Record<PreRegistration["status"], { label: string; cls: string }> = {
  a_traiter: { label: "À traiter", cls: "bg-warning-50 text-warning-700 dark:bg-warning-500/10 dark:text-warning-400" },
  client: { label: "Client enregistré", cls: "bg-success-50 text-success-700 dark:bg-success-500/10 dark:text-success-400" },
  prospect: { label: "En prospect", cls: "bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300" },
  refuse: { label: "Écartée", cls: "bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-400" },
};

/** Pré-inscriptions : le lien et le QR code à donner aux propriétaires, et les demandes reçues à valider. */
export default function PreRegistrationsPage() {
  const { db, run, establishment, can } = useDemo();
  const clinic = establishment?.name ?? db.settings.clinicName;
  const reg = db.settings.registration;
  const [wa, setWa] = useState(reg?.whatsapp ?? establishment?.phone ?? "");
  const [paste, setPaste] = useState("");
  const [filter, setFilter] = useState<"a_traiter" | "tous">("a_traiter");
  const [qr, setQr] = useState("");
  const [poster, setPoster] = useState(false);
  const code = useQueryParam("code");
  const done = useRef(false);
  const canEdit = can("clients", "create") || can("clients", "update");
  // Même site que Cliva, avec le préfixe de langue s'il y en a un (/fr/…).
  const origin = typeof location !== "undefined" ? `${location.origin}${/^\/(fr|en)(?=\/)/.exec(location.pathname)?.[0] ?? ""}` : "";
  const link = reg?.whatsapp ? `${origin}/inscription?c=${encodeLinkInfo({ clinic, whatsapp: reg.whatsapp, origin })}` : "";
  // Ouvert depuis le lien du message WhatsApp : la demande entre dans la liste toute seule.
  useEffect(() => {
    if (code && !done.current && canEdit) {
      done.current = true;
      run(importPreRegistrations, { text: code }, { auto: true });
    }
  }, [code, canEdit, run]);
  useEffect(() => {
    if (!link) return setQr("");
    let live = true;
    void QRCode.toDataURL(link, { margin: 1, width: 600, errorCorrectionLevel: "M", color: { dark: "#0E1822", light: "#FFFFFF" } }).then((u) => live && setQr(u), () => live && setQr(""));
    return () => {
      live = false;
    };
  }, [link]);
  const list = useMemo(() => (db.preRegistrations ?? []).filter((x) => filter === "tous" || x.status === "a_traiter"), [db.preRegistrations, filter]);
  const todo = (db.preRegistrations ?? []).filter((x) => x.status === "a_traiter").length;
  const invite = `Bonjour, pour gagner du temps à votre arrivée chez ${clinic}, enregistrez-vous (vos coordonnées, votre animal et le motif) ici : ${link}`;

  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb pageTitle="Pré-inscriptions" subtitle="Le propriétaire s'enregistre lui-même par un lien ou un QR code ; vous validez en client ou en prospect" />
      <div className="grid gap-4 xl:grid-cols-5 xl:gap-6">
        <ComponentCard title="Lien et QR code d'inscription" desc="À envoyer par WhatsApp, ou à afficher à l'accueil et sur les véhicules : le propriétaire scanne et remplit le formulaire." className="xl:col-span-3">
          {canEdit && (
            <div className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[1fr_auto]">
              <TextField label="Numéro WhatsApp de la clinique (reçoit les demandes)" value={wa} onChange={setWa} placeholder="+225 07 00 00 00 00" />
              <Button size="sm" onClick={() => run(saveRegistrationSettings, { whatsapp: wa })}>{reg ? "Mettre à jour" : "Créer le lien"}</Button>
            </div>
          )}
          {link ? (
            <div className="mt-4 grid gap-4 sm:grid-cols-[11rem_1fr]" data-testid="prereg-link">
              {/* eslint-disable-next-line @next/next/no-img-element -- QR code généré dans le navigateur */}
              {qr ? <img src={qr} alt="QR code d'inscription" className="size-44 rounded-xl border border-gray-200 bg-white p-1" data-testid="prereg-qr" /> : <div className="size-44 rounded-xl bg-gray-100" />}
              <div className="min-w-0 space-y-2 text-sm">
                <p className="break-all rounded-lg bg-gray-50 px-3 py-2 font-mono text-theme-xs text-gray-700 dark:bg-white/5 dark:text-gray-300">{link}</p>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => void navigator.clipboard?.writeText(link)}>Copier le lien</Button>
                  <a href={`https://wa.me/?text=${encodeURIComponent(invite)}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center rounded-lg bg-[#25D366] px-3 text-sm font-medium text-white">Envoyer à un client (WhatsApp)</a>
                  <Button size="sm" variant="outline" onClick={() => setPoster(true)} disabled={!qr}>Imprimer l&apos;affiche</Button>
                  {qr && <a href={qr} download="cliva-qr-inscription.png" className="inline-flex h-9 items-center rounded-lg border border-gray-300 px-3 text-sm font-medium dark:border-gray-700">Télécharger le QR code</a>}
                  <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center px-1 text-sm text-brand-600 hover:underline">Voir le formulaire</a>
                </div>
                <p className="text-theme-xs text-gray-500">Le lien ne contient que le nom de la clinique et son numéro WhatsApp. La demande arrive sur ce numéro avec un lien : ouvert sur un poste de la clinique, il la range ici.</p>
              </div>
            </div>
          ) : (
            <p className="mt-3 text-sm text-gray-500">Indiquez le numéro WhatsApp qui recevra les demandes pour créer le lien et le QR code.</p>
          )}
        </ComponentCard>
        <ComponentCard title="Coller une demande reçue" desc="Si le lien du message ne s'ouvre pas sur ce poste : copiez tout le message WhatsApp et collez-le ici." className="xl:col-span-2">
          <TextAreaField label="Message reçu" value={paste} onChange={setPaste} rows={5} />
          <div className="mt-2 flex justify-end">
            <Button size="sm" disabled={!paste.trim() || !canEdit} onClick={() => run(importPreRegistrations, { text: paste }).ok && setPaste("")}>Ajouter</Button>
          </div>
        </ComponentCard>
      </div>

      <ComponentCard
        title={`Demandes reçues${todo ? ` — ${todo} à traiter` : ""}`}
        actions={
          <div className="flex gap-1 rounded-full bg-gray-100 p-1 text-theme-xs dark:bg-white/5">
            {(["a_traiter", "tous"] as const).map((f) => (
              <button key={f} type="button" onClick={() => setFilter(f)} className={cn("rounded-full px-3 py-1", filter === f ? "bg-white font-medium shadow-sm dark:bg-gray-800" : "text-gray-600")}>{f === "a_traiter" ? "À traiter" : "Toutes"}</button>
            ))}
          </div>
        }
      >
        {!list.length ? (
          <p className="py-6 text-center text-sm text-gray-500">{filter === "a_traiter" ? "Aucune demande à traiter." : "Aucune demande reçue pour l'instant."}</p>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-800" data-testid="prereg-list">
            {list.map((x) => (
              <PreRegItem key={x.id} x={x} canEdit={canEdit} />
            ))}
          </ul>
        )}
      </ComponentCard>

      <PrintFrame open={poster} onClose={() => setPoster(false)} title="Affiche d'inscription">
        <div className="flex min-h-[240mm] flex-col items-center justify-center text-center">
          <p className="text-[28px] font-bold text-[#0E1822]">{clinic}</p>
          <p className="mt-2 text-[20px] text-gray-700">Gagnez du temps : inscrivez-vous avant votre passage</p>
          {/* eslint-disable-next-line @next/next/no-img-element -- QR code généré dans le navigateur */}
          {qr && <img src={qr} alt="QR code d'inscription" className="mt-8 h-[110mm] w-[110mm]" />}
          <p className="mt-8 text-[16px] text-gray-700">1. Scannez avec l&apos;appareil photo du téléphone · 2. Remplissez · 3. Envoyez par WhatsApp</p>
          <p className="mt-2 text-[14px] text-gray-500">Animaux de compagnie et élevages · {reg?.whatsapp}</p>
        </div>
      </PrintFrame>
    </div>
  );
}

function PreRegItem({ x, canEdit }: { x: PreRegistration; canEdit: boolean }) {
  const { db, run } = useDemo();
  const r = x.request;
  const known = x.knownClientId ? db.clients.find((c) => c.id === x.knownClientId) : undefined;
  return (
    <li className="py-3" data-testid="prereg-item">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-gray-800 dark:text-white/90">
            {r.owner.name}
            <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", STATUS[x.status].cls)}>{STATUS[x.status].label}</span>
            {r.urgent && <span className="rounded-full bg-error-50 px-2 py-0.5 text-[11px] font-semibold text-error-700 dark:bg-error-500/10 dark:text-error-400">Urgent</span>}
          </p>
          <p className="text-theme-xs text-gray-500">{r.owner.phone}{r.owner.city ? ` · ${r.owner.city}` : ""}{r.owner.email ? ` · ${r.owner.email}` : ""} · reçue le {formatDateTime(x.receivedAt)}</p>
          <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">{r.animals.map(speciesLine).join(" ; ")}</p>
          <p className="text-sm text-gray-600 dark:text-gray-400">Motif : {r.reason}{r.preferredDate ? ` · souhaite le ${formatDate(r.preferredDate)}` : ""}{r.atHome ? " · à domicile / à la ferme" : ""}</p>
          {known && x.status === "a_traiter" && <p className="mt-1 text-theme-xs text-warning-700 dark:text-warning-400">Ce numéro est déjà celui de {known.name} : les animaux seront ajoutés à sa fiche.</p>}
          {x.status === "client" && x.clientId && <NextSteps x={x} />}
          {x.status === "prospect" && <p className="mt-1 text-theme-xs"><Link href="/relation-client/suivi?onglet=prospects" className="font-medium text-brand-600 hover:underline">Voir dans les prospects</Link></p>}
        </div>
        {x.status === "a_traiter" && canEdit && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => run(acceptPreRegAsClient, { id: x.id })}>{known ? `Ajouter au dossier de ${known.name}` : "Créer le dossier"}</Button>
            <Button size="sm" variant="outline" onClick={() => run(acceptPreRegAsProspect, { id: x.id })}>En prospect</Button>
            <Button size="sm" variant="ghost" className="text-gray-500" onClick={() => run(rejectPreReg, { id: x.id })}>Écarter</Button>
          </div>
        )}
      </div>
    </li>
  );
}

/** Après validation : le dossier existe, on enchaîne la prise en charge sans rien ressaisir (motif repris). */
function NextSteps({ x }: { x: PreRegistration }) {
  const { db } = useDemo();
  const r = x.request;
  const motif = encodeURIComponent(r.reason);
  const date = r.preferredDate ? `&date=${r.preferredDate}` : "";
  const pets = (x.patientIds ?? []).map((id) => db.patients.find((p) => p.id === id)).filter(Boolean) as { id: string; name: string }[];
  const farm = x.farmId ? db.farms.find((f) => f.id === x.farmId) : undefined;
  const btn = "inline-flex h-8 items-center rounded-lg px-3 text-theme-xs font-medium";
  return (
    <div className="mt-2 space-y-2 rounded-xl bg-success-25 p-2.5 dark:bg-success-500/5" data-testid="prereg-next">
      <p className="text-theme-xs text-gray-600 dark:text-gray-400">
        Dossier créé : <Link href={`/clients/${x.clientId}`} className="font-medium text-brand-600 hover:underline">{clientName(db, x.clientId!)}</Link>
        {farm && <> · <Link href={`/exploitations/${farm.id}`} className="font-medium text-brand-600 hover:underline">{farm.name}</Link></>}. Le motif est repris ; le reste se complète pendant la prise en charge.
      </p>
      <div className="flex flex-wrap gap-2">
        {pets.map((p) => (
          <span key={p.id} className="flex flex-wrap gap-2">
            <Link href={`/consultations/nouvelle?patient=${p.id}&motif=${motif}`} className={cn(btn, "bg-brand-500 text-white hover:bg-brand-600")}>Consulter {p.name} maintenant</Link>
            <Link href={`/agenda?nouveau=1&client=${x.clientId}&patient=${p.id}&motif=${motif}${date}`} className={cn(btn, "border border-gray-300 dark:border-gray-700")}>Rendez-vous pour {p.name}</Link>
          </span>
        ))}
        {farm && (
          <>
            {r.urgent && <Link href={`/missions?nouveau=urgence&ferme=${farm.id}&objet=${motif}`} className={cn(btn, "bg-error-600 text-white hover:bg-error-700")}>Ouvrir l&apos;urgence</Link>}
            <Link href={`/missions?nouveau=visite&ferme=${farm.id}&objet=${motif}${date}`} className={cn(btn, r.urgent ? "border border-gray-300 dark:border-gray-700" : "bg-brand-500 text-white hover:bg-brand-600")}>Planifier la visite de ferme</Link>
          </>
        )}
      </div>
    </div>
  );
}
