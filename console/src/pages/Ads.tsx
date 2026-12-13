import { useState } from "react";
import { fitImage } from "../../../src/utils/image";
import { useConsole } from "../ctx";
import { adsCode, adsFor, adStats, can, removeAd, saveAd, today } from "../store";
import type { Ad } from "../types";
import { Badge, Btn, Card, Field, fcfa, fdate, inputCls, Modal, Table } from "../ui";

const PLACES: { key: Ad["placements"][number]; label: string }[] = [
  { key: "dashboard", label: "Tableau de bord" },
  { key: "connexion", label: "Page de connexion" },
  { key: "pharmacie", label: "Vente pharmacie" },
];
const EMPTY: Ad = { id: "", title: "", sponsor: "", text: "", placements: ["dashboard"], active: true, clinicIds: [], cities: [], createdAt: "" };

/** Publicités de l'éditeur : créées ici seulement, poussées dans les applications de toutes les cliniques ciblées. */
export default function Ads() {
  const { db, me, act, toast } = useConsole();
  const [edit, setEdit] = useState<Ad | null>(null);
  const [code, setCode] = useState<{ name: string; code: string } | null>(null);
  const ads = db.ads ?? [];
  const day = today();
  const live = (a: Ad) => a.active && (!a.from || a.from <= day) && (!a.to || a.to >= day);
  const cities = [...new Set(db.clinics.map((c) => c.city).filter(Boolean))].sort();
  const reach = (a: Ad) => db.clinics.filter((c) => c.status === "actif" || c.status === "interne").filter((c) => adsFor({ ...db, ads: [{ ...a, active: true, from: undefined, to: undefined }] }, c).length).length;
  const mayEdit = can(me, "publicites");
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Publicités</h1>
          <p className="text-sm text-gray-500">Les cliniques ne créent pas de publicités : celles-ci partent d&apos;ici et s&apos;affichent dans l&apos;application des cliniques ciblées (tableau de bord, connexion, vente pharmacie). Les vues et les clics reviennent avec les compteurs d&apos;usage, en nombres seulement.</p>
        </div>
        {mayEdit && <Btn onClick={() => setEdit({ ...EMPTY })}>Nouvelle publicité</Btn>}
      </div>
      <Card>
        <Table
          rows={ads}
          empty="Aucune publicité pour l'instant."
          cols={[
            { h: "Publicité", r: (a) => <span className="flex items-center gap-2">{a.image && <img src={a.image} alt="" className="h-9 w-16 rounded object-cover" />}<span><span className="block font-medium">{a.title || "(image seule)"}</span><span className="text-xs text-gray-500">{a.sponsor}</span></span></span> },
            { h: "Période", r: (a) => `${fdate(a.from)} → ${fdate(a.to)}` },
            { h: "Cliniques touchées", right: true, r: (a) => reach(a) },
            { h: "Vues", right: true, r: (a) => adStats(db, a.id).views.toLocaleString("fr-FR") },
            { h: "Clics", right: true, r: (a) => { const s = adStats(db, a.id); return `${s.clicks.toLocaleString("fr-FR")}${s.views ? ` (${((s.clicks / s.views) * 100).toFixed(1).replace(".", ",")} %)` : ""}`; } },
            { h: "Facturé", right: true, r: (a) => (a.price ? fcfa(a.price) : "—") },
            { h: "État", r: (a) => (live(a) ? <Badge tone="green">En diffusion</Badge> : a.active ? <Badge tone="amber">Programmée ou finie</Badge> : <Badge>Retirée</Badge>) },
            { h: "", r: (a) => mayEdit && <span className="flex gap-1.5"><Btn small kind="outline" onClick={() => setEdit(a)}>Modifier</Btn>{a.active && <Btn small kind="ghost" onClick={() => void act(() => removeAd(db, me, a.id))}>Retirer</Btn>}</span> },
          ]}
        />
      </Card>
      <Card title="Diffusion sans serveur (démonstration)">
        <p className="mb-2 text-sm text-gray-600">Avec le serveur, chaque application récupère ses publicités une fois par jour. Sans serveur, copiez le code d&apos;une clinique : elle le colle dans Cliva (Administration → Annonces) et reçoit tout de suite ses publicités.</p>
        <div className="flex flex-wrap gap-2">
          {db.clinics.filter((c) => c.status === "actif" || c.status === "interne").map((c) => <Btn key={c.id} small kind="outline" onClick={() => setCode({ name: c.name, code: adsCode(db, c) })}>{c.name}</Btn>)}
        </div>
      </Card>
      {code && (
        <Modal title={`Code de diffusion : ${code.name}`} onClose={() => setCode(null)} footer={<Btn onClick={() => void navigator.clipboard?.writeText(code.code).then(() => toast("Code copié."), () => toast("Copie impossible : sélectionnez le texte.", "err"))}>Copier</Btn>}>
          <textarea readOnly className={`${inputCls} h-auto py-2 font-mono text-[10px]`} rows={6} value={code.code} />
        </Modal>
      )}
      {edit && (
        <Modal wide title={edit.id ? "Modifier la publicité" : "Nouvelle publicité"} onClose={() => setEdit(null)} footer={<><Btn kind="outline" onClick={() => setEdit(null)}>Annuler</Btn><Btn onClick={() => void act(() => saveAd(db, me, edit)).then((ok) => ok && setEdit(null))}>Enregistrer</Btn></>}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Annonceur"><input className={inputCls} value={edit.sponsor} onChange={(e) => setEdit({ ...edit, sponsor: e.target.value })} placeholder="Laboratoire, distributeur…" /></Field>
            <Field label="Titre"><input className={inputCls} value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></Field>
            <Field label="Texte"><textarea className={`${inputCls} h-auto py-2`} rows={2} value={edit.text} onChange={(e) => setEdit({ ...edit, text: e.target.value })} /></Field>
            <Field label="Lien (https://, facultatif)"><input className={inputCls} value={edit.link ?? ""} onChange={(e) => setEdit({ ...edit, link: e.target.value || undefined })} /></Field>
            <Field label="Du"><input type="date" className={inputCls} value={edit.from ?? ""} onChange={(e) => setEdit({ ...edit, from: e.target.value || undefined })} /></Field>
            <Field label="Au"><input type="date" className={inputCls} value={edit.to ?? ""} onChange={(e) => setEdit({ ...edit, to: e.target.value || undefined })} /></Field>
            <Field label="Facturé à l'annonceur (F, facultatif)"><input type="number" min={0} className={inputCls} value={edit.price ?? ""} onChange={(e) => setEdit({ ...edit, price: Number(e.target.value) || undefined })} /></Field>
            <Field label="Image (1200 × 675 conseillé)">
              <input type="file" accept="image/*" className="text-sm" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { try { setEdit({ ...edit, image: await fitImage(f, 1200, 675, 0.8) }); } catch { toast("Image illisible.", "err"); } } }} />
              {edit.image && <img src={edit.image} alt="" className="mt-2 aspect-video w-48 rounded object-cover" />}
            </Field>
          </div>
          <div>
            <p className="mb-1 text-sm font-medium text-gray-700">Emplacements</p>
            <div className="flex flex-wrap gap-3 text-sm">{PLACES.map((p) => <label key={p.key} className="flex items-center gap-1.5"><input type="checkbox" checked={edit.placements.includes(p.key)} onChange={(e) => setEdit({ ...edit, placements: e.target.checked ? [...edit.placements, p.key] : edit.placements.filter((x) => x !== p.key) })} />{p.label}</label>)}</div>
          </div>
          <div>
            <p className="mb-1 text-sm font-medium text-gray-700">Ciblage (rien de coché : toutes les cliniques)</p>
            <p className="mb-1 text-xs text-gray-500">Villes</p>
            <div className="mb-2 flex flex-wrap gap-3 text-sm">{cities.map((c) => <label key={c} className="flex items-center gap-1.5"><input type="checkbox" checked={edit.cities.includes(c)} onChange={(e) => setEdit({ ...edit, cities: e.target.checked ? [...edit.cities, c] : edit.cities.filter((x) => x !== c) })} />{c}</label>)}</div>
            <p className="mb-1 text-xs text-gray-500">Cliniques</p>
            <div className="flex flex-wrap gap-3 text-sm">{db.clinics.filter((c) => c.status !== "resilie").map((c) => <label key={c.id} className="flex items-center gap-1.5"><input type="checkbox" checked={edit.clinicIds.includes(c.id)} onChange={(e) => setEdit({ ...edit, clinicIds: e.target.checked ? [...edit.clinicIds, c.id] : edit.clinicIds.filter((x) => x !== c.id) })} />{c.name}</label>)}</div>
          </div>
        </Modal>
      )}
    </>
  );
}
