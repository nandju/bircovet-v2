"use client";

import AppModal from "@/components/common/AppModal";
import { FormGrid, NumberField, SelectField, TextAreaField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useOptions } from "@/hooks/useOptions";
import { PlusIcon, TrashBinIcon } from "@/icons";
import { lotBlockReason } from "@/lib/calc";
import { uid, formatExpiry } from "@/lib/format";
import { kitQty } from "@/lib/kits";
import { countKit, recordKitUse, refillSuggestion, requestRefill, returnFromKit, saveKit, serveRefill, supplyKit, type KitInput } from "@/lib/services/kitService";
import type { Kit, KitRefillRequest, KitUseLink } from "@/lib/types";
import { useEffect, useMemo, useState } from "react";

const productLabel = (name: string, unit: string) => `${name} (${unit.toLowerCase()})`;

/** Création / modification d'une trousse ou d'une caisse, avec son contenu type. */
export function KitModal({ kit, isOpen, onClose }: { kit?: Kit; isOpen: boolean; onClose: () => void }) {
  const { db, run } = useDemo();
  const opts = useOptions();
  const [v, setV] = useState<KitInput>({ name: "", kind: "trousse", holderId: "", standard: [] });
  useEffect(() => {
    if (isOpen) setV(kit ? { id: kit.id, name: kit.name, kind: kit.kind, holderId: kit.holderId ?? "", standard: kit.standard.map((s) => ({ ...s })), note: kit.note ?? "", status: kit.status } : { name: "", kind: "trousse", holderId: "", standard: [] });
  }, [isOpen, kit]);
  const products = db.products.filter((p) => p.status === "actif").map((p) => ({ value: p.id, label: productLabel(p.name, p.stockUnit) }));
  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={kit ? `Modifier ${kit.code}` : "Nouvelle trousse ou caisse"}
      description="Une trousse est confiée à une personne ; une caisse est une boîte (terrain, chirurgie, urgence). Le contenu type sert à proposer les réapprovisionnements."
      footer={
        <>
          <Button size="sm" variant="outline" onClick={onClose}>Annuler</Button>
          <Button size="sm" onClick={() => run(saveKit, v).ok && onClose()} disabled={!v.name.trim()}>Enregistrer</Button>
        </>
      }
    >
      <div className="space-y-4">
        <FormGrid cols={3}>
          <SelectField label="Type" value={v.kind} onChange={(x) => setV({ ...v, kind: x as Kit["kind"] })} options={[{ value: "trousse", label: "Trousse (confiée à une personne)" }, { value: "caisse", label: "Caisse (boîte de soins)" }]} />
          <TextField label="Nom" required value={v.name} onChange={(x) => setV({ ...v, name: x })} hint="Ex. Trousse terrain — Koffi, Caisse chirurgie" />
          <SelectField label="Titulaire" value={v.holderId ?? ""} onChange={(x) => setV({ ...v, holderId: x })} options={opts.users} allowEmpty={v.kind === "caisse"} placeholder={v.kind === "caisse" ? "Personne (caisse partagée)" : "Choisir"} />
        </FormGrid>
        <section className="space-y-2 rounded-2xl bg-gray-50 p-3 dark:bg-white/5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-gray-800 dark:text-white/90">Contenu type</p>
            <Button size="xs" variant="outline" startIcon={<PlusIcon />} onClick={() => setV({ ...v, standard: [...v.standard, { productId: "", qty: 1 }] })}>Produit</Button>
          </div>
          {v.standard.map((s, i) => (
            <div key={i} className="grid grid-cols-[1fr_6rem_auto] items-end gap-2">
              <SelectField label="Produit" value={s.productId} onChange={(x) => setV({ ...v, standard: v.standard.map((y, j) => (j === i ? { ...y, productId: x } : y)) })} options={products} />
              <NumberField label="Quantité" value={s.qty} onChange={(x) => setV({ ...v, standard: v.standard.map((y, j) => (j === i ? { ...y, qty: x } : y)) })} min={1} />
              <Button size="sm" variant="ghost" className="mb-1" title="Retirer" onClick={() => setV({ ...v, standard: v.standard.filter((_, j) => j !== i) })}><TrashBinIcon className="size-4" /></Button>
            </div>
          ))}
          {!v.standard.length && <p className="text-theme-xs text-gray-500">Facultatif : la liste de ce que la trousse doit toujours contenir.</p>}
        </section>
        <TextAreaField label="Note" value={v.note ?? ""} onChange={(x) => setV({ ...v, note: x })} rows={2} />
        {kit && <SelectField label="État" value={v.status ?? "active"} onChange={(x) => setV({ ...v, status: x as Kit["status"] })} options={[{ value: "active", label: "Active" }, { value: "fermee", label: "Fermée (vide)" }]} />}
      </div>
    </AppModal>
  );
}

/** Dotation depuis le stock : produit → lot (premier périmé proposé) → quantité. */
export function SupplyModal({ kit, isOpen, onClose }: { kit: Kit; isOpen: boolean; onClose: () => void }) {
  const { db, run, today } = useDemo();
  const [productId, setProductId] = useState("");
  const [lotId, setLotId] = useState("");
  const [qty, setQty] = useState(1);
  const [key, setKey] = useState("");
  useEffect(() => {
    if (isOpen) {
      setProductId("");
      setLotId("");
      setQty(1);
      setKey(uid("op"));
    }
  }, [isOpen]);
  const lots = db.lots.filter((l) => l.productId === productId && l.establishmentId === kit.establishmentId && l.qtyAvailable > 0 && !lotBlockReason(l, today)).sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
  const withStock = new Set(db.lots.filter((l) => l.establishmentId === kit.establishmentId && l.qtyAvailable > 0 && !lotBlockReason(l, today)).map((l) => l.productId));
  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      title={`Doter ${kit.name}`}
      description="Le produit sort du stock de la clinique (sortie clinique, pas une vente) et entre dans la trousse."
      footer={
        <>
          <Button size="sm" variant="outline" onClick={onClose}>Annuler</Button>
          <Button size="sm" disabled={!lotId || !(qty > 0)} onClick={() => run(supplyKit, { kitId: kit.id, lotId, qty, opKey: key }).ok && onClose()}>Placer dans la trousse</Button>
        </>
      }
    >
      <FormGrid>
        <SelectField label="Produit" value={productId} onChange={(x) => { setProductId(x); const first = db.lots.filter((l) => l.productId === x && l.establishmentId === kit.establishmentId && l.qtyAvailable > 0 && !lotBlockReason(l, today)).sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))[0]; setLotId(first?.id ?? ""); }} options={db.products.filter((p) => withStock.has(p.id)).map((p) => ({ value: p.id, label: productLabel(p.name, p.stockUnit) }))} />
        <SelectField label="Lot" value={lotId} onChange={setLotId} options={lots.map((l) => ({ value: l.id, label: `${l.ref} — périme le ${formatExpiry(l.expiryDate)} — ${l.qtyAvailable} dispo.` }))} disabled={!productId} hint="Le lot qui périme le plus tôt est proposé" />
        <NumberField label="Quantité" value={qty} onChange={setQty} min={1} max={lots.find((l) => l.id === lotId)?.qtyAvailable} />
      </FormGrid>
    </AppModal>
  );
}

const LINK_KINDS: { value: KitUseLink["kind"]; label: string }[] = [
  { value: "patient", label: "Un animal" },
  { value: "exploitation", label: "Une exploitation (ferme)" },
  { value: "client", label: "Un client" },
  { value: "mission", label: "Une mission ou visite" },
  { value: "autre", label: "Autre (préciser)" },
];

/** Déclarer une utilisation, reliée si possible à l'intervention. */
export function UseModal({ kit, productId, isOpen, onClose }: { kit: Kit; productId?: string; isOpen: boolean; onClose: () => void }) {
  const { db, run, today } = useDemo();
  const opts = useOptions();
  const [pid, setPid] = useState("");
  const [qty, setQty] = useState(1);
  const [kind, setKind] = useState<KitUseLink["kind"]>("patient");
  const [ref, setRef] = useState("");
  const [label, setLabel] = useState("");
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  useEffect(() => {
    if (isOpen) {
      setPid(productId ?? "");
      setQty(1);
      setKind("patient");
      setRef("");
      setLabel("");
      setDate(today);
      setNote("");
    }
  }, [isOpen, productId, today]);
  const inKit = [...new Set(kit.lines.map((l) => l.productId))];
  const targets = useMemo(() => {
    if (kind === "patient") return opts.patientsOf();
    if (kind === "client") return opts.clients;
    if (kind === "exploitation") return opts.farms;
    if (kind === "mission") return db.missions.filter((m) => m.status !== "annulee").slice(0, 60).map((m) => ({ value: m.id, label: `${m.code} — ${m.objective}` }));
    return [];
  }, [kind, opts, db.missions]);
  const link: KitUseLink | undefined = kind === "autre" ? (label.trim() ? { kind, label } : undefined) : ref ? { kind, id: ref, label: targets.find((t) => t.value === ref)?.label ?? "" } : undefined;
  const p = db.products.find((x) => x.id === pid);
  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      title="Déclarer une utilisation"
      description="Notez ce que vous avez utilisé et pour qui : cela relie les produits aux interventions et évite les écarts au comptage."
      footer={
        <>
          <Button size="sm" variant="outline" onClick={onClose}>Annuler</Button>
          <Button size="sm" disabled={!pid || !(qty > 0)} onClick={() => run(recordKitUse, { kitId: kit.id, productId: pid, qty, link, note, date }).ok && onClose()}>Enregistrer</Button>
        </>
      }
    >
      <FormGrid>
        <SelectField label="Produit" value={pid} onChange={setPid} options={inKit.map((id) => { const x = db.products.find((y) => y.id === id); return { value: id, label: `${x?.name ?? "?"} — reste ${kitQty(kit, id)}` }; })} />
        <NumberField label="Quantité utilisée" suffix={p?.stockUnit} value={qty} onChange={setQty} min={1} max={pid ? kitQty(kit, pid) : undefined} />
        <SelectField label="Pour" value={kind} onChange={(x) => { setKind(x as KitUseLink["kind"]); setRef(""); }} options={LINK_KINDS} />
        {kind === "autre" ? <TextField label="Précision" value={label} onChange={setLabel} hint="Ex. Visite à domicile, quartier Riviera" /> : <SelectField label="Lequel" value={ref} onChange={setRef} options={targets} allowEmpty placeholder="Choisir (facultatif)" />}
        <TextField label="Date" type="date" value={date} onChange={setDate} />
        <TextField label="Note" value={note} onChange={setNote} />
      </FormGrid>
    </AppModal>
  );
}

/** Retour au stock ou perte (DG, accueil). */
export function ReturnModal({ kit, productId, isOpen, onClose }: { kit: Kit; productId?: string; isOpen: boolean; onClose: () => void }) {
  const { db, run } = useDemo();
  const [mode, setMode] = useState<"retour" | "perte">("retour");
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const [key, setKey] = useState("");
  useEffect(() => {
    if (isOpen) {
      setMode("retour");
      setQty(1);
      setNote("");
      setKey(uid("op"));
    }
  }, [isOpen]);
  if (!productId) return null;
  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      title={`Sortir de la trousse — ${db.products.find((p) => p.id === productId)?.name}`}
      footer={
        <>
          <Button size="sm" variant="outline" onClick={onClose}>Annuler</Button>
          <Button size="sm" disabled={!(qty > 0)} onClick={() => run(returnFromKit, { kitId: kit.id, productId, qty, mode, note, opKey: key }).ok && onClose()}>Enregistrer</Button>
        </>
      }
    >
      <FormGrid>
        <SelectField label="Ce qui se passe" value={mode} onChange={(x) => setMode(x as typeof mode)} options={[{ value: "retour", label: "Retour au stock (produit intact)" }, { value: "perte", label: "Perte (cassé, périmé, perdu)" }]} />
        <NumberField label="Quantité" value={qty} onChange={setQty} min={1} max={kitQty(kit, productId)} />
        <TextField label={mode === "perte" ? "Raison (obligatoire)" : "Note"} value={note} onChange={setNote} className="sm:col-span-2" />
      </FormGrid>
    </AppModal>
  );
}

/** Comptage de la trousse : ce qui reste réellement. */
export function CountModal({ kit, isOpen, onClose }: { kit: Kit; isOpen: boolean; onClose: () => void }) {
  const { db, run } = useDemo();
  const ids = [...new Set(kit.lines.map((l) => l.productId))];
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [note, setNote] = useState("");
  useEffect(() => {
    if (isOpen) {
      setCounts(Object.fromEntries(ids.map((id) => [id, kitQty(kit, id)])));
      setNote("");
    }
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  const gap = ids.reduce((s, id) => s + Math.max(0, kitQty(kit, id) - (counts[id] ?? 0)), 0);
  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      title={`Compter ${kit.name}`}
      description="Saisissez ce qui reste réellement. Un manque sera noté « utilisé sans déclaration » : pensez d'abord à déclarer les utilisations oubliées."
      footer={
        <>
          <span className="me-auto text-theme-sm text-gray-600 dark:text-gray-400">{gap ? `${gap} unité(s) manquante(s)` : "Conforme"}</span>
          <Button size="sm" variant="outline" onClick={onClose}>Annuler</Button>
          <Button size="sm" onClick={() => run(countKit, { kitId: kit.id, counts: ids.map((id) => ({ productId: id, qty: counts[id] ?? 0 })), note }).ok && onClose()}>Enregistrer le comptage</Button>
        </>
      }
    >
      <div className="space-y-2">
        {ids.map((id) => {
          const p = db.products.find((x) => x.id === id);
          return (
            <div key={id} className="grid grid-cols-[1fr_7rem] items-end gap-3">
              <p className="pb-2 text-sm text-gray-800 dark:text-white/90">{p?.name}<span className="block text-theme-xs text-gray-500">attendu : {kitQty(kit, id)} {p?.stockUnit.toLowerCase()}</span></p>
              <NumberField label="Compté" value={counts[id] ?? 0} onChange={(x) => setCounts({ ...counts, [id]: Number.isFinite(x) ? x : 0 })} min={0} max={kitQty(kit, id)} />
            </div>
          );
        })}
        <TextField label="Note" value={note} onChange={setNote} />
      </div>
    </AppModal>
  );
}

/** Demande de réapprovisionnement (pré-remplie avec ce qui manque au contenu type). */
export function RequestModal({ kit, isOpen, onClose }: { kit: Kit; isOpen: boolean; onClose: () => void }) {
  const { db, run } = useDemo();
  const [lines, setLines] = useState<{ productId: string; qty: number }[]>([]);
  const [note, setNote] = useState("");
  useEffect(() => {
    if (isOpen) {
      const s = refillSuggestion(kit);
      setLines(s.length ? s : [{ productId: "", qty: 1 }]);
      setNote("");
    }
  }, [isOpen, kit]);
  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      title="Demander un réapprovisionnement"
      description="Le DG et l'accueil sont prévenus ; la trousse est remplie depuis le stock quand la demande est servie."
      footer={
        <>
          <Button size="sm" variant="outline" onClick={onClose}>Annuler</Button>
          <Button size="sm" onClick={() => run(requestRefill, { kitId: kit.id, lines, note }).ok && onClose()}>Envoyer la demande</Button>
        </>
      }
    >
      <div className="space-y-2">
        {lines.map((l, i) => (
          <div key={i} className="grid grid-cols-[1fr_6rem_auto] items-end gap-2">
            <SelectField label="Produit" value={l.productId} onChange={(x) => setLines(lines.map((y, j) => (j === i ? { ...y, productId: x } : y)))} options={db.products.filter((p) => p.status === "actif").map((p) => ({ value: p.id, label: productLabel(p.name, p.stockUnit) }))} />
            <NumberField label="Quantité" value={l.qty} onChange={(x) => setLines(lines.map((y, j) => (j === i ? { ...y, qty: x } : y)))} min={1} />
            <Button size="sm" variant="ghost" className="mb-1" title="Retirer" onClick={() => setLines(lines.filter((_, j) => j !== i))}><TrashBinIcon className="size-4" /></Button>
          </div>
        ))}
        <Button size="xs" variant="outline" startIcon={<PlusIcon />} onClick={() => setLines([...lines, { productId: "", qty: 1 }])}>Produit</Button>
        <TextAreaField label="Note" value={note} onChange={setNote} rows={2} placeholder="Ex. Campagne de vaccination à Songon jeudi" />
      </div>
    </AppModal>
  );
}

/** Servir une demande : quantités ajustables, prélevées dans le stock (premier périmé, premier sorti). */
export function ServeModal({ kit, request, isOpen, onClose }: { kit: Kit; request?: KitRefillRequest; isOpen: boolean; onClose: () => void }) {
  const { db, run, today } = useDemo();
  const [lines, setLines] = useState<{ productId: string; qty: number }[]>([]);
  useEffect(() => {
    if (isOpen && request) setLines(request.lines.map((l) => ({ ...l })));
  }, [isOpen, request]);
  if (!request) return null;
  const stockOf = (pid: string) => db.lots.filter((l) => l.productId === pid && l.establishmentId === kit.establishmentId && l.qtyAvailable > 0 && !lotBlockReason(l, today)).reduce((s, l) => s + l.qtyAvailable, 0);
  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      title={`Servir la demande ${request.code}`}
      description="Ajustez si besoin. Les produits sortent du stock comme sortie clinique."
      footer={
        <>
          <Button size="sm" variant="outline" onClick={onClose}>Annuler</Button>
          <Button size="sm" onClick={() => run(serveRefill, { kitId: kit.id, requestId: request.id, lines }).ok && onClose()}>Servir</Button>
        </>
      }
    >
      <div className="space-y-2">
        {lines.map((l, i) => {
          const p = db.products.find((x) => x.id === l.productId);
          const s = stockOf(l.productId);
          return (
            <div key={i} className="grid grid-cols-[1fr_7rem] items-end gap-3">
              <p className="pb-2 text-sm text-gray-800 dark:text-white/90">{p?.name}<span className={`block text-theme-xs ${s < l.qty ? "text-error-600" : "text-gray-500"}`}>demandé {request.lines[i]?.qty} · en stock {s}</span></p>
              <NumberField label="À donner" value={l.qty} onChange={(x) => setLines(lines.map((y, j) => (j === i ? { ...y, qty: Number.isFinite(x) ? x : 0 } : y)))} min={0} />
            </div>
          );
        })}
        {request.note && <p className="text-theme-sm text-gray-600 dark:text-gray-400">« {request.note} »</p>}
      </div>
    </AppModal>
  );
}
