"use client";

import { DEFAULT_PRICE_NOTES } from "@/lib/priceNotes";

import { legalLine, websiteOf } from "@/lib/docIdentity";
import { socialList } from "@/components/print/FollowUs";

import TaxSettingsCard from "./TaxSettingsCard";
import DriveFoldersCard from "./DriveFoldersCard";

import { ImageSpecHint } from "@/components/common/ImageSpecs";
import { fitImage } from "@/utils/image";
import ComponentCard from "@/components/common/ComponentCard";
import { apiMode } from "@/lib/api";
import DemoNotice from "@/components/common/DemoNotice";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { CheckField, FormGrid, NumberField, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { isPersonalEmail } from "@/lib/clinicContacts";
import { useDemo } from "@/context/DemoStoreContext";
import { useTheme } from "@/context/ThemeContext";
import WatermarkFields from "@/components/print/WatermarkFields";
import { DEFAULT_WATERMARK } from "@/components/print/Watermark";
import { CLASSIC_COLORS, contrastRatio, DEFAULT_BRANDING, FONT_OPTIONS, isValidHex } from "@/lib/branding";
import { formatXOF } from "@/lib/format";
import { labelOf } from "@/lib/labels";
import { readLogo } from "@/lib/logoFile";
import { cleanPrefix, footerText } from "@/lib/docText";
import { clivaMention, MENTION_TEXT } from "@/lib/docMention";
import { updateSettings } from "@/lib/services/adminService";
import type { Branding, Settings } from "@/lib/types";
import { useEffect, useRef, useState } from "react";

const withoutTax = (s: Settings): Partial<Settings> => {
  const { tax: _t, ...rest } = s;
  void _t;
  return rest;
};

export default function SettingsPage() {
  const { db, run, today } = useDemo();
  const mention = clivaMention(db.settings, today);
  const { themeMode, setThemeMode } = useTheme();
  const [v, setV] = useState<Settings>(db.settings);
  const [expCats, setExpCats] = useState(db.settings.expenseCategories.join("\n"));
  // Resynchroniser le formulaire quand les réglages CHANGENT VRAIMENT
  // (empreinte JSON) — pas à chaque rechargement d'état, sinon la saisie
  // en cours serait effacée par un simple nouvel objet identique.
  const settingsRef = useRef(db.settings);
  settingsRef.current = db.settings;
  const settingsJson = JSON.stringify(db.settings);
  useEffect(() => {
    const s = settingsRef.current;
    setV(s);
    setExpCats(s.expenseCategories.join("\n"));
  }, [settingsJson]);
  const set = <K extends keyof Settings>(k: K, x: Settings[K]) => setV((s) => ({ ...s, [k]: x }));
  const branding = v.branding ?? DEFAULT_BRANDING;
  const setBranding = (patch: Partial<Branding>) => set("branding", { ...branding, ...patch });
  const setColor = (k: keyof Branding["colors"], x: string) => setBranding({ colors: { ...branding.colors, [k]: x } });
  const [logoError, setLogoError] = useState("");
  const onLogoFile = async (file: File | undefined) => {
    const r = await readLogo(file);
    setLogoError(r.error ?? "");
    if (r.dataUrl) setBranding({ logoDataUrl: r.dataUrl });
  };
  const [promoError, setPromoError] = useState("");
  const setPromo = (patch: Partial<Settings["promo"]>) => set("promo", { ...v.promo, ...patch });
  const onPromoFile = (file: File | undefined) => {
    setPromoError("");
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) return setPromoError("Format non pris en charge : PNG, JPG ou WebP.");
    fitImage(file, 560, 400, 0.8)
      .then((imageDataUrl) => setPromo({ imageDataUrl }))
      .catch(() => setPromoError("Image illisible."));
  };
  // Le régime fiscal s'enregistre dans sa propre carte : ne pas l'écraser avec une copie ancienne.
  const save = () => run(updateSettings, { ...withoutTax(v), expenseCategories: expCats.split("\n").map((x) => x.trim()).filter(Boolean) });

  return (
    <div className="space-y-4 md:space-y-6">
      <PageBreadcrumb pageTitle="Paramètres généraux" trail={[{ label: "Administration", href: "/administration/utilisateurs" }]} actions={<Button size="sm" onClick={save}>Enregistrer les paramètres</Button>} />
      <DemoNotice>Les valeurs métier non précisées (délégations, seuils, horizons) sont des hypothèses de démonstration paramétrables ; elles ne constituent pas une règle réglementaire.</DemoNotice>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 xl:gap-6">
        <ComponentCard collapsible="open" foldKey="settingspage-identite-et-coordonnees-de-la-" title="Identité et coordonnées de la clinique">
          <FormGrid>
              <div className="sm:col-span-2" data-testid="clinic-logo">
                <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-400">Logo de la clinique</p>
                <div className="flex flex-wrap items-center gap-3">
                  {branding.logoDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- aperçu de logo (data URL local)
                    <img src={branding.logoDataUrl} alt="Logo" className="size-12 rounded-lg border border-gray-200 object-contain dark:border-gray-700" />
                  ) : (
                    <span className="text-theme-sm text-gray-400">Aucun logo : vos documents sortent sans logo</span>
                  )}
                  <label className="cursor-pointer rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5">
                    Importer…
                    <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden" onChange={(e) => onLogoFile(e.target.files?.[0])} />
                  </label>
                  {branding.logoDataUrl && <Button size="sm" variant="outline" onClick={() => setBranding({ logoDataUrl: "" })}>Supprimer</Button>}
                </div>
                {logoError ? <p className="mt-1 text-theme-xs text-error-500">{logoError}</p> : <p className="mt-1 text-theme-xs text-gray-400">Conseillé : 512 × 512 px (carré) ou 1000 × 300 px (horizontal), PNG à fond transparent ou SVG — 400 Ko max. Imprimé en tête de tous les documents et affiché dans Cliva.</p>}
              </div>
            <TextField label="Nom commercial" value={v.clinicName} onChange={(x) => set("clinicName", x)} />
            <TextField label={apiMode ? "Raison sociale" : "Raison sociale (fictive)"} value={v.legalName} onChange={(x) => set("legalName", x)} />
            <TextField label="Adresse" value={v.address} onChange={(x) => set("address", x)} className="sm:col-span-2" />
            <TextField label="Téléphone" value={v.phone} onChange={(x) => set("phone", x)} />
            <TextField label="E-mail du cabinet" value={v.email} onChange={(x) => set("email", x)} hint={isPersonalEmail(db, v.email) ? "C'est l'adresse de connexion d'un membre : elle ne sera pas imprimée. Mettez l'e-mail du cabinet (ex. contact@…)." : "Imprimé sur les factures, ordonnances et comptes rendus. Chaque annexe peut avoir le sien (Établissements)."} error={isPersonalEmail(db, v.email) ? " " : undefined} />
          </FormGrid>
        </ComponentCard>
        <ComponentCard collapsible="open" foldKey="settingspage-devise-formats-et-affichage" title="Devise, formats et affichage">
          <FormGrid>
            <TextField label="Devise" value={`${v.currency} — Franc CFA (ex. ${formatXOF(125000)})`} onChange={() => undefined} disabled />
            <SelectField label="Format de date" value={v.dateFormat} onChange={(x) => set("dateFormat", x as Settings["dateFormat"])} options={[{ value: "dd/MM/yyyy", label: "11/10/2026" }, { value: "dd MMM yyyy", label: "11 oct. 2026" }]} />
            <SelectField label="Thème" value={themeMode} onChange={(x) => setThemeMode(x as "light" | "dark" | "auto")} options={[{ value: "light", label: "Clair" }, { value: "dark", label: "Sombre" }, { value: "auto", label: "Automatique (système)" }]} />
            <div className="flex items-end"><CheckField label="Tableaux compacts" checked={v.compactTables} onChange={(x) => set("compactTables", x)} /></div>
          </FormGrid>
        </ComponentCard>
        <ComponentCard collapsible="open" foldKey="settingspage-seuils-et-delegations" title="Seuils et délégations">
          <FormGrid>
            <NumberField label="Horizon d'alerte de péremption" suffix="jours" value={v.expiryAlertDays} onChange={(x) => set("expiryAlertDays", x)} min={1} />
            <NumberField label="Délégation de remise" suffix="%" value={v.discountDelegationPct} onChange={(x) => set("discountDelegationPct", x)} min={0} max={100} hint="Au-delà : validation DG" />
            <NumberField label="Délégation de dépense" suffix="FCFA" value={v.expenseDelegationAmount} onChange={(x) => set("expenseDelegationAmount", x)} min={0} step={5000} hint="Au-delà : circuit de validation DG" />
          </FormGrid>
          <p className="text-theme-xs text-gray-500">Seuils d&apos;alerte de stock : définis article par article dans le catalogue.</p>
        </ComponentCard>
        <ComponentCard collapsible="open" foldKey="settingspage-securite-de-la-session" title="Sécurité de la session">
          <FormGrid>
            <NumberField label="Déconnexion après inactivité" suffix="min" value={v.sessionIdleMin ?? 15} onChange={(x) => set("sessionIdleMin", x)} min={5} max={60} hint="5 à 60 minutes sans souris, clavier ni toucher. Un avertissement apparaît 1 minute avant." />
          </FormGrid>
          <p className="text-theme-xs text-gray-500">À la fermeture de l&apos;application (onglet, fenêtre, navigateur), les identifiants sont toujours redemandés. Une session ne dure jamais plus de 12 heures, même active.</p>
        </ComponentCard>
        <ComponentCard collapsible="open" foldKey="settingspage-rappels-et-notifications" title="Rappels et notifications">
          <FormGrid>
            <NumberField label="Délai de rappel RDV par défaut" suffix="h" value={v.reminderDefaultHours} onChange={(x) => set("reminderDefaultHours", x)} min={1} />
            <SelectField label="Canal par défaut" value={v.reminderDefaultChannel} onChange={(x) => set("reminderDefaultChannel", x as Settings["reminderDefaultChannel"])} options={[{ value: "sms", label: "SMS" }, { value: "whatsapp", label: "WhatsApp" }, { value: "email", label: "E-mail" }, { value: "appel", label: "Appel" }]} />
            <TextAreaField label="Note sur les rappels vaccinaux" value={v.vaccineReminderNote} onChange={(x) => set("vaccineReminderNote", x)} rows={2} className="sm:col-span-2" />
          </FormGrid>
          <CheckField label="Notifier les stocks faibles" checked={v.notifyLowStock} onChange={(x) => set("notifyLowStock", x)} />
          <CheckField label="Notifier les péremptions proches" checked={v.notifyExpiry} onChange={(x) => set("notifyExpiry", x)} />
          <CheckField label="Notifier les factures en retard" checked={v.notifyOverdueInvoices} onChange={(x) => set("notifyOverdueInvoices", x)} />
          <CheckField label="Détailler les produits injectés sur la facture (sinon une ligne « Soins » ; le détail reste dans le dossier médical)" checked={!!v.careInvoiceDetail} onChange={(x) => set("careInvoiceDetail", x)} />
          <CheckField label="Notifier les tâches en retard" checked={v.notifyTasks} onChange={(x) => set("notifyTasks", x)} />
        </ComponentCard>
        <DriveFoldersCard />
        <ComponentCard collapsible="open" foldKey="settingspage-modeles-de-documents" title="Modèles de documents : en-tête et pied de page" desc="Imprimés sur toutes les factures, devis, ordonnances, comptes rendus et PDF, avec l'identité et les coordonnées ci-dessus (jamais un identifiant de connexion)" className="xl:col-span-2">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <FormGrid>
              <TextField label="RCCM" value={v.docTemplate?.rccm ?? ""} onChange={(x) => set("docTemplate", { ...v.docTemplate, rccm: x })} placeholder="CI-ABJ-…" />
              <TextField label="Compte contribuable (NCC)" value={v.docTemplate?.ncc ?? ""} onChange={(x) => set("docTemplate", { ...v.docTemplate, ncc: x })} />
              <TextField label="Inscription à l'Ordre / autorisation d'exercer" value={v.docTemplate?.ordre ?? ""} onChange={(x) => set("docTemplate", { ...v.docTemplate, ordre: x })} className="sm:col-span-2" />
              <TextField label="Autre mention légale (facultatif)" value={v.docTemplate?.extraLegal ?? ""} onChange={(x) => set("docTemplate", { ...v.docTemplate, extraLegal: x })} placeholder="Ex. agrément, capital social" className="sm:col-span-2" />
              <TextAreaField label="Moyens de paiement (factures et devis)" value={v.docTemplate?.paymentInfo ?? ""} onChange={(x) => set("docTemplate", { ...v.docTemplate, paymentInfo: x })} rows={2} className="sm:col-span-2" placeholder="Ex. Orange Money / Wave : 07 00 00 00 00 · Banque : …" />
              <TextField label="Horaires et urgences" value={v.docTemplate?.hours ?? ""} onChange={(x) => set("docTemplate", { ...v.docTemplate, hours: x })} placeholder="Ex. Lun-sam 8 h-19 h · urgences 24 h/24 : 07 …" className="sm:col-span-2" />
              <TextAreaField label="Mention de pied de document" value={footerText(v)} onChange={(x) => set("documentFooter", x)} rows={2} className="sm:col-span-2" hint={apiMode ? "Texte libre imprimé en bas de chaque document." : "La mention « DÉMONSTRATION — SANS VALEUR FISCALE » doit rester présente."} />
              <TextField label={apiMode ? "Préfixe des factures" : "Préfixe des factures (démo)"} value={cleanPrefix(v.invoicePrefix)} onChange={(x) => set("invoicePrefix", x)} />
              <TextField label={apiMode ? "Préfixe des devis" : "Préfixe des devis (démo)"} value={cleanPrefix(v.quotePrefix)} onChange={(x) => set("quotePrefix", x)} />
              <div className="sm:col-span-2">
                <CheckField label="Par défaut, deux documents de vente : consultation et actes d'un côté, pharmacie et produits de l'autre" checked={!!v.splitSales} onChange={(x) => set("splitSales", x)} />
                <CheckField label="Imprimer les identifiants (RCCM, NCC, Ordre) sous l'en-tête" checked={v.docTemplate?.showLegalInHeader !== false} onChange={(x) => set("docTemplate", { ...v.docTemplate, showLegalInHeader: x })} />
                <CheckField label="Indiquer qui a édité les documents internes (« Édité par … »)" checked={v.docTemplate?.showEditor !== false} onChange={(x) => set("docTemplate", { ...v.docTemplate, showEditor: x })} />
                {mention.canHide ? (
                  <CheckField label="Imprimer la mention « Document édité avec Cliva »" checked={clivaMention(v, today).show} onChange={(x) => set("docTemplate", { ...v.docTemplate, clivaMention: x })} />
                ) : (
                  <p className="text-theme-xs text-gray-500">Votre abonnement imprime la mention « Document édité avec Cliva ». L&apos;option « Documents à votre seule marque » permet de la retirer.</p>
                )}
              </div>
            </FormGrid>
            <div className="space-y-2 rounded-xl border border-gray-200 p-3 dark:border-gray-700" data-testid="price-notes-settings">
              <p className="text-sm font-medium text-gray-800 dark:text-white/90">Messages types sous les devis et estimations</p>
              <p className="text-theme-xs text-gray-500">Proposés en un clic sous les notes d&apos;un devis ou d&apos;une estimation de mission. Textes d&apos;exemple à adapter.</p>
              {(v.docTemplate?.priceNotes?.length ? v.docTemplate.priceNotes : DEFAULT_PRICE_NOTES).map((n, i, all) => {
                const put = (patch: Partial<typeof n>) => set("docTemplate", { ...v.docTemplate, priceNotes: all.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
                return (
                  <div key={n.id} className="space-y-1.5 border-t border-gray-100 pt-2 first:border-0 first:pt-0 dark:border-gray-800">
                    <TextField label="Titre du bouton" value={n.title} onChange={(title) => put({ title })} />
                    <TextAreaField label="Texte" value={n.text} onChange={(text) => put({ text })} rows={5} />
                  </div>
                );
              })}
              <button type="button" onClick={() => set("docTemplate", { ...v.docTemplate, priceNotes: [...(v.docTemplate?.priceNotes?.length ? v.docTemplate.priceNotes : DEFAULT_PRICE_NOTES), { id: `pn-${Date.now()}`, title: "Nouveau message", text: "" }] })} className="text-theme-sm font-medium text-brand-600 hover:underline">
                + Ajouter un message
              </button>
            </div>
            <DocPreview s={v} logo={branding.logoDataUrl} mention={clivaMention(v, today).show} />
          </div>
        </ComponentCard>
        <TaxSettingsCard />
        <ComponentCard collapsible="open" foldKey="settingspage-reseaux" title="Réseaux sociaux et pied des documents" desc="Imprimés au bas des ordonnances, factures et comptes rendus remis aux clients">
          <FormGrid>
            <TextField label="Page Facebook" value={v.social?.facebook ?? ""} onChange={(x) => set("social", { ...v.social, facebook: x })} placeholder="facebook.com/votre-page" />
            <TextField label="Instagram" value={v.social?.instagram ?? ""} onChange={(x) => set("social", { ...v.social, instagram: x })} placeholder="@votrecabinet" />
            <TextField label="TikTok" value={v.social?.tiktok ?? ""} onChange={(x) => set("social", { ...v.social, tiktok: x })} placeholder="@votrecabinet" />
            <TextField label="YouTube" value={v.social?.youtube ?? ""} onChange={(x) => set("social", { ...v.social, youtube: x })} />
            <TextField label="LinkedIn" value={v.social?.linkedin ?? ""} onChange={(x) => set("social", { ...v.social, linkedin: x })} />
            <TextField label="WhatsApp (numéro ou chaîne)" value={v.social?.whatsapp ?? ""} onChange={(x) => set("social", { ...v.social, whatsapp: x })} placeholder="+225 07 00 00 00 00" />
            <TextField label="Site internet" value={v.social?.website ?? ""} onChange={(x) => set("social", { ...v.social, website: x })} className="sm:col-span-2" />
            <TextField label="Phrase d'invitation" value={v.social?.invite ?? ""} onChange={(x) => set("social", { ...v.social, invite: x })} placeholder="Abonnez-vous à nos pages : conseils, campagnes de vaccination et actualités du cabinet" className="sm:col-span-2" />
          </FormGrid>
          <CheckField label="Imprimer l'invitation, les réseaux et nos contacts au bas des documents" checked={!!v.social?.onDocuments} onChange={(x) => set("social", { ...v.social, onDocuments: x })} />
        </ComponentCard>
        <ComponentCard collapsible="open" foldKey="settingspage-filigrane-des-documents-imprim" title="Filigrane des documents imprimés">
          <WatermarkFields value={v.watermark ?? DEFAULT_WATERMARK} onChange={(x) => set("watermark", x)} logo={branding.logoDataUrl} />
        </ComponentCard>
        <ComponentCard collapsible="open" foldKey="settingspage-personnalisation-de-la-platefo" title="Personnalisation de la plateforme (Cliva)" className="xl:col-span-2">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <FormGrid>
              <TextField label="Nom de la plateforme" value={branding.platformName} onChange={(x) => setBranding({ platformName: x })} />
              <SelectField label="Police de caractères" value={branding.font} onChange={(x) => setBranding({ font: x as Branding["font"] })} options={FONT_OPTIONS.map((f) => ({ value: f.value, label: f.label }))} />
              <TextField label="Signature / slogan" value={branding.slogan} onChange={(x) => setBranding({ slogan: x })} className="sm:col-span-2" />
            </FormGrid>
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-theme-sm">
                <span className="text-gray-600 dark:text-gray-400">Palettes prêtes :</span>
                <button type="button" onClick={() => setBranding({ colors: { ...DEFAULT_BRANDING.colors }, classic: false })} className="inline-flex items-center gap-2 rounded-full border border-gray-300 px-3 py-1 hover:bg-gray-50 dark:border-gray-700">
                  <span className="flex"><span className="size-3.5 rounded-full bg-[#0B1620]" /><span className="-ms-1 size-3.5 rounded-full bg-[#DDE066]" /><span className="-ms-1 size-3.5 rounded-full bg-[#8A4238]" /></span>Nuit &amp; lime (par défaut)
                </button>
                <button type="button" onClick={() => setBranding({ colors: { ...CLASSIC_COLORS }, classic: true })} className="inline-flex items-center gap-2 rounded-full border border-gray-300 px-3 py-1 hover:bg-gray-50 dark:border-gray-700">
                  <span className="flex"><span className="size-3.5 rounded-full bg-[#04A154]" /><span className="-ms-1 size-3.5 rounded-full bg-[#019CC8]" /></span>Vert Cliva (classique)
                </button>
              </div>
              <FormGrid>
                {([["primary", "Couleur principale"], ["secondary", "Secondaire"], ["tertiary", "Accentuation"]] as const).map(([k, lbl]) => (
                  <div key={k}>
                    <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-400">{lbl}</p>
                    <div className="flex items-center gap-2">
                      <input type="color" value={isValidHex(branding.colors[k]) && branding.colors[k].length === 7 ? branding.colors[k] : "#888888"} onChange={(e) => setColor(k, e.target.value)} className="h-9 w-11 cursor-pointer rounded border border-gray-300 bg-transparent p-0.5 dark:border-gray-700" />
                      <TextField label="" value={branding.colors[k]} onChange={(x) => setColor(k, x)} className="flex-1" />
                    </div>
                  </div>
                ))}
              </FormGrid>
              {isValidHex(branding.colors.primary) && contrastRatio(branding.colors.primary, "#FFFFFF") < 3 && (
                <p className="rounded-lg bg-warning-50 px-3 py-2 text-theme-xs text-warning-700 dark:bg-warning-500/10 dark:text-warning-400">
                  Attention : la couleur principale est très claire — les libellés blancs sur les boutons peuvent devenir illisibles.
                </p>
              )}
              {/* Aperçu temps réel */}
              <div className="rounded-xl border border-gray-200 p-4 dark:border-gray-700">
                <p className="mb-2 text-theme-xs font-medium uppercase tracking-wide text-gray-400">Aperçu</p>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-brand-500 px-3 py-1.5 text-sm font-medium text-white shadow-theme-xs">Bouton principal</span>
                  <span className="rounded-lg bg-secondary-500 px-3 py-1.5 text-sm font-medium text-white shadow-theme-xs">Secondaire</span>
                  <span className="rounded-lg bg-tertiary-500 px-3 py-1.5 text-sm font-medium text-white shadow-theme-xs">Accentuation</span>
                  <span className="rounded-lg bg-brand-50 px-3 py-1.5 text-sm font-medium text-brand-600 dark:bg-brand-500/10 dark:text-brand-400">Survol / fond</span>
                </div>
                <p className="mt-3 text-theme-xs text-gray-400">L&apos;aperçu reflète les couleurs actuellement enregistrées. Les changements s&apos;appliquent à l&apos;enregistrement.</p>
              </div>
              <Button size="sm" variant="outline" onClick={() => setBranding({ ...DEFAULT_BRANDING })}>Restaurer l&apos;identité Cliva par défaut</Button>
            </div>
          </div>
        </ComponentCard>
        <ComponentCard collapsible="open" foldKey="settingspage-encart-d-annonce-du-tableau-de" title="Encart d'annonce du tableau de bord" className="xl:col-span-2">
          <div className="mb-3 flex items-center gap-4">
            <CheckField label="Afficher l'encart sur le tableau de bord" checked={v.promo.active} onChange={(x) => setPromo({ active: x })} />
            <p className="text-theme-xs text-gray-400">Emplacement discret, optionnel — ne masque aucune information médicale.</p>
          </div>
          <FormGrid>
            <TextField label="Titre" value={v.promo.title} onChange={(x) => setPromo({ title: x })} placeholder="Ex. Offre vaccination des élevages" />
            <TextField label="Lien (route interne ou URL)" value={v.promo.link ?? ""} onChange={(x) => setPromo({ link: x })} placeholder="/stock/catalogue" />
            <TextAreaField label="Courte description" value={v.promo.text} onChange={(x) => setPromo({ text: x })} rows={2} className="sm:col-span-2" />
            <TextField label="Afficher à partir du" type="date" value={v.promo.from ?? ""} onChange={(x) => setPromo({ from: x })} />
            <TextField label="Jusqu'au" type="date" value={v.promo.to ?? ""} onChange={(x) => setPromo({ to: x })} />
            <div className="sm:col-span-2">
              <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-400">Image (optionnelle)</p>
              <div className="flex flex-wrap items-center gap-3">
                {v.promo.imageDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- aperçu d'image d'annonce (data URL local)
                  <img src={v.promo.imageDataUrl} alt="Annonce" className="h-14 rounded-lg border border-gray-200 object-contain dark:border-gray-700" />
                ) : (
                  <span className="text-theme-sm text-gray-400">Aucune image</span>
                )}
                <label className="cursor-pointer rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5">
                  Importer…
                  <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => onPromoFile(e.target.files?.[0])} />
                </label>
                {v.promo.imageDataUrl && <Button size="sm" variant="outline" onClick={() => setPromo({ imageDataUrl: "" })}>Supprimer</Button>}
              </div>
              {promoError ? <p className="mt-1 text-theme-xs text-error-500">{promoError}</p> : <ImageSpecHint spec="promo" />}
            </div>
          </FormGrid>
        </ComponentCard>
        <ComponentCard collapsible="open" foldKey="settingspage-categories" title="Catégories">
          <div>
            <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-400">Catégories de produits</p>
            <div className="flex flex-wrap gap-1.5">
              {v.productCategories.map((c) => <span key={c} className="rounded-full bg-gray-100 px-2.5 py-1 text-theme-xs dark:bg-white/5">{labelOf("category", c)}</span>)}
            </div>
          </div>
          <TextAreaField label="Catégories de dépenses (une par ligne)" value={expCats} onChange={setExpCats} rows={5} />
        </ComponentCard>
      </div>
      <div className="flex justify-end">
        <Button onClick={save}>Enregistrer les paramètres</Button>
      </div>
    </div>
  );
}

/** Aperçu de l'en-tête et du pied des documents, avec les valeurs en cours de saisie. */
function DocPreview({ s, logo, mention }: { s: Settings; logo?: string ; mention: boolean }) {
  const legal = legalLine(s);
  const site = websiteOf(s);
  const socials = socialList(s.social);
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 text-[11px] text-gray-900 shadow-theme-xs" data-testid="doc-preview">
      <p className="mb-2 text-theme-xs font-medium text-gray-500">Aperçu (A4, réduit)</p>
      <div className="flex items-start justify-between gap-3 border-b-2 border-gray-900 pb-2">
        <div className="flex items-start gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- logo local */}
          {logo && <img src={logo} alt="" className="h-10 w-auto max-w-[25mm] object-contain" />}
          <div>
            <p className="font-bold tracking-wide">{(s.clinicName || s.legalName || "Nom de la clinique").toUpperCase()}</p>
            {s.legalName && s.legalName !== s.clinicName && <p>{s.legalName}</p>}
            <p>{s.address || "Adresse"}</p>
            <p>{[s.phone, s.email, site].filter(Boolean).join(" · ") || "Téléphone · e-mail"}</p>
            {s.docTemplate?.showLegalInHeader !== false && legal && <p className="text-[10px] text-gray-600">{legal}</p>}
          </div>
        </div>
        <div className="text-end"><p className="text-sm font-bold">FACTURE</p><p className="text-gray-500">N° … · date</p></div>
      </div>
      <div className="my-3 h-16 rounded bg-gray-50 text-center text-[10px] leading-[4rem] text-gray-400">Contenu du document</div>
      <div className="space-y-1 text-center text-[10px] text-gray-600">
        {s.docTemplate?.paymentInfo?.trim() && <p className="rounded bg-gray-50 px-2 py-1 text-gray-800"><strong>Paiement :</strong> {s.docTemplate.paymentInfo.trim()}</p>}
        {s.social?.onDocuments && (s.social.invite?.trim() || socials.length > 0) && (
          <div className="rounded border border-gray-300 px-2 py-1">
            {s.social.invite?.trim() && <p className="font-semibold">{s.social.invite.trim()}</p>}
            {socials.length > 0 && <p>{socials.map((x) => `${x.label} : ${x.value}`).join(" · ")}</p>}
          </div>
        )}
        {s.docTemplate?.hours?.trim() && <p>{s.docTemplate.hours.trim()}</p>}
        <p>{[s.legalName || s.clinicName, s.address, s.phone, s.email, site].filter(Boolean).join(" · ")}</p>
        {legal && <p>{legal}</p>}
        {footerText(s) && <p className="text-gray-500">{footerText(s)}</p>}
        {mention && <p className="text-[9px] text-gray-500">{MENTION_TEXT}</p>}
      </div>
    </div>
  );
}
