import { Fragment, useState } from "react";
import { featureForPath } from "../../../src/lib/licence";
import { NEW_ENTRIES, OPENABLE_PAGES, ZONES, type ExtraPage, type OpenRule, type OpenState } from "../../../src/lib/opening";
import { useConsole } from "../ctx";
import { entryLabel, groupLabel, itemLabel } from "../labels";
import { can, liveClinics, policyFor, publishOpenings, removeExtraPage, ruleOf, saveExtraPage, saveRules, staleClinics, STATE_LABEL } from "../store";
import type { Clinic } from "../types";
import { Badge, Btn, Card, cx, Field, fdate, inputCls, Modal } from "../ui";

type Tab = "pages" | "zones" | "ajoutees" | "cliniques";
const TABS: [Tab, string][] = [["pages", "Menus et pages"], ["zones", "Fonctions dans les pages"], ["ajoutees", "Pages ajoutées"], ["cliniques", "Par clinique"]];
const TONE: Record<OpenState, "green" | "blue" | "amber" | "gray"> = { ouvert: "green", formules: "blue", pilote: "amber", ferme: "gray" };
const GROUPS = [...new Set(OPENABLE_PAGES.map((p) => p.group))];
interface Edit { ids: string[]; title: string; rule: OpenRule }

/** Tableau « Ouvert ou fermé » : chaque menu, page et fonction, pour tous, par formule ou par clinique. */
export default function Openings() {
  const { db, me, act, toast } = useConsole();
  const [tab, setTab] = useState<Tab>("pages");
  const [q, setQ] = useState("");
  const [only, setOnly] = useState<OpenState | "">("");
  const [edit, setEdit] = useState<Edit | null>(null);
  const [page, setPage] = useState<ExtraPage | null>(null);
  const [codes, setCodes] = useState(false);
  const write = can(me, "ouverture");
  const stale = staleClinics(db);
  const plan = (id: string) => db.plans.find((p) => p.id === id)?.name ?? id;
  const clinic = (id: string) => db.clinics.find((c) => c.id === id)?.name ?? id;
  const clean = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const shown = (id: string, text: string) => (!only || ruleOf(db, id).state === only) && clean(text).includes(clean(q));
  const detail = (r: OpenRule) => [r.state === "formules" && r.plans?.map(plan).join(", "), r.clinics?.length && `${r.state === "pilote" ? "" : "et "}${r.clinics.map(clinic).join(", ")}`, r.except?.length && `sauf ${r.except.map(clinic).join(", ")}`].filter(Boolean).join(" ");
  const send = async () => { if (await act(() => publishOpenings(db, me, stale.map((c) => c.id)))) setCodes(true); };
  const Row = ({ id, label, locked, sub }: { id: string; label: string; locked?: boolean; sub?: string }) => {
    const r = ruleOf(db, id);
    return (
      <li className="flex items-center gap-x-3 py-2.5" data-testid={`open-${id}`}>
        <div className="min-w-0 flex-1 basis-36"><p className="text-sm font-medium text-ink">{label} {NEW_ENTRIES.includes(id) && <Badge tone="amber">Nouveau</Badge>}</p>{(sub || detail(r)) && <p className="text-xs text-gray-500">{detail(r) || sub}</p>}</div>
        {locked ? <span className="text-xs text-gray-500">Toujours ouvert</span> : <span className="flex shrink-0 items-center gap-2"><Badge tone={TONE[r.state]}>{STATE_LABEL[r.state]}</Badge>{write && <Btn small kind="outline" onClick={() => setEdit({ ids: [id], title: label, rule: r })}>Régler</Btn>}</span>}
      </li>
    );
  };
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Ouvert ou fermé</h1>
          <p className="max-w-3xl text-sm text-gray-500">Choisissez ce que chaque clinique voit dans Cliva. Fermer cache la page ou la fonction ; aucune donnée n&apos;est effacée.</p>
        </div>
      </div>
      {stale.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900" role="status" data-testid="stale">
          <p><strong>{stale.length} clinique(s)</strong> n&apos;ont pas encore ce réglage : {stale.map((c) => c.name).join(", ")}.</p>
          {write && <Btn onClick={() => void send()}>Envoyer aux cliniques</Btn>}
        </div>
      ) : !!db.openings?.length && <p className="rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-700">Toutes les cliniques ont le dernier réglage. <button type="button" className="font-medium underline" onClick={() => setCodes(true)}>Voir les codes</button></p>}
      <div className="flex flex-wrap gap-1 rounded-xl bg-gray-100 p-1" role="tablist">
        {TABS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cx("rounded-lg px-3 py-1.5 text-sm", tab === k ? "bg-white font-medium text-ink shadow-sm" : "text-gray-600")}>{l}</button>)}
      </div>
      {(tab === "pages" || tab === "zones") && (
        <div className="flex flex-wrap gap-2">
          <input aria-label="Chercher" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher une page ou une fonction" className={cx(inputCls, "max-w-xs")} />
          <select aria-label="État" value={only} onChange={(e) => setOnly(e.target.value as OpenState | "")} className={inputCls} style={{ width: "auto" }}><option value="">Tous les états</option>{(Object.keys(STATE_LABEL) as OpenState[]).map((k) => <option key={k} value={k}>{STATE_LABEL[k]}</option>)}</select>
        </div>
      )}
      {tab === "pages" && GROUPS.map((g) => {
        const rows = OPENABLE_PAGES.filter((p) => p.group === g && shown(p.id, `${itemLabel(p.key)} ${p.parent ? itemLabel(p.parent) : ""} ${groupLabel(g)}`));
        if (!rows.length) return null;
        const parents = [...new Set(rows.map((r) => r.parent ?? r.key))];
        const all = rows.filter((r) => !r.locked).map((r) => r.id);
        return (
          <Card key={g} title={groupLabel(g)} actions={write && !q && !only && all.length > 1 && <Btn small kind="ghost" onClick={() => setEdit({ ids: all, title: `toute la rubrique ${groupLabel(g)}`, rule: { state: "ouvert" } })}>Régler toute la rubrique</Btn>}>
            <ul className="divide-y divide-gray-100">
              {parents.map((k) => {
                const kids = rows.filter((r) => (r.parent ?? r.key) === k), free = kids.filter((r) => !r.locked).map((r) => r.id);
                return (
                  <Fragment key={k}>
                    {kids[0]!.parent && <li className="flex flex-wrap items-center justify-between gap-2 pt-4 pb-1.5"><p className="text-sm font-semibold text-gray-700">Menu {itemLabel(k)}</p>{write && !q && !only && free.length > 1 && <button type="button" className="text-xs text-brand-700 underline" onClick={() => setEdit({ ids: free, title: `tout le menu ${itemLabel(k)}`, rule: { state: "ouvert" } })}>Régler tout le menu</button>}</li>}
                    {kids.map((r) => <Row key={r.id} id={r.id} label={itemLabel(r.key)} locked={r.locked} sub={featureForPath(r.id) ? `Compris dans la fonction « ${featureForPath(r.id)!.label} » des formules` : undefined} />)}
                  </Fragment>
                );
              })}
            </ul>
          </Card>
        );
      })}
      {tab === "zones" && [...new Set(ZONES.map((z) => z.where))].map((w) => {
        const rows = ZONES.filter((z) => z.where === w && shown(z.id, `${z.label} ${w}`));
        return rows.length > 0 && <Card key={w} title={w}><ul className="divide-y divide-gray-100">{rows.map((z) => <Row key={z.id} id={z.id} label={z.label} />)}</ul></Card>;
      })}
      {tab === "ajoutees" && (
        <Card title="Pages ajoutées" actions={write && <Btn onClick={() => setPage({ id: "", label: "", group: "pilotage", text: "", active: true })}>Ajouter une page</Btn>}>
          <p className="mb-3 max-w-3xl text-sm text-gray-500">Une page d&apos;information avec un texte et un lien : consignes, tarifs, formulaire, vidéo. Elle s&apos;ajoute au menu sans programmer. Une vraie fonction (calcul, dossier, facture) se développe dans le code, puis s&apos;ouvre ici.</p>
          {db.extraPages?.length ? <ul className="divide-y divide-gray-100">{db.extraPages.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 py-2.5">
              <div className="min-w-40 flex-1"><p className="text-sm font-medium text-ink">{p.label}</p><p className="text-xs text-gray-500">{p.group.startsWith("+") ? `Nouvelle rubrique ${p.group.slice(1)}` : groupLabel(p.group)} · {!p.plans?.length && !p.clinics?.length ? "toutes les cliniques" : [...(p.plans ?? []).map(plan), ...(p.clinics ?? []).map(clinic)].join(", ")}</p></div>
              <Badge tone={p.active ? "green" : "gray"}>{p.active ? "Affichée" : "Cachée"}</Badge>
              {write && <><Btn small kind="outline" onClick={() => setPage(p)}>Modifier</Btn><Btn small kind="ghost" onClick={() => void act(() => removeExtraPage(db, me, p.id))}>Retirer</Btn></>}
            </li>
          ))}</ul> : <p className="text-sm text-gray-500">Aucune page ajoutée.</p>}
        </Card>
      )}
      {tab === "cliniques" && liveClinics(db).map((c) => <ClinicCard key={c.id} c={c} stale={stale.some((x) => x.id === c.id)} />)}
      {edit && <RuleModal edit={edit} onClose={() => setEdit(null)} />}
      {page && <PageModal page={page} onClose={() => setPage(null)} />}
      {codes && (
        <Modal wide title="Codes de réglage" onClose={() => setCodes(false)} footer={<Btn onClick={() => setCodes(false)}>Terminé</Btn>}>
          <p className="text-sm text-gray-600">Avec le serveur, chaque clinique reçoit son réglage toute seule. Sans serveur, envoyez-lui son code : le directeur le colle dans Cliva, Administration, « Licence et abonnement ». Un code ne marche que pour sa clinique.</p>
          <ul className="divide-y divide-gray-100">{(db.openings ?? []).map((o) => {
            const c = db.clinics.find((x) => x.id === o.clinicId);
            return c && (
              <li key={o.clinicId} className="flex flex-wrap items-center gap-2 py-2.5 text-sm">
                <span className="min-w-40 flex-1"><span className="block font-medium">{c.name}</span><span className="text-xs text-gray-500">Préparé le {fdate(o.issuedAt)}</span></span>
                <Btn small kind="outline" onClick={() => void navigator.clipboard?.writeText(o.key).then(() => toast("Code copié."), () => toast("Copie impossible.", "err"))}>Copier le code</Btn>
                <a className="inline-flex h-8 items-center rounded-lg bg-[#25D366] px-3 text-xs font-medium text-ink" target="_blank" rel="noopener noreferrer" href={wa(c, `Bonjour, voici le nouveau réglage de Cliva. Collez ce code dans Administration, Licence et abonnement :\n\n${o.key}`)}>WhatsApp</a>
              </li>
            );
          })}</ul>
        </Modal>
      )}
    </>
  );
}
export const wa = (c: Clinic, m: string) => `https://wa.me/${c.phone.replace(/\D/g, "").replace(/^0/, "2250")}?text=${encodeURIComponent(m)}`;

function Checks({ title, list, value, onChange }: { title: string; list: { id: string; name: string }[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <fieldset className="space-y-1.5"><legend className="text-sm font-medium text-gray-700">{title}</legend>
      <div className="grid gap-1.5 sm:grid-cols-2">{list.map((x) => <label key={x.id} className="flex items-center gap-2 rounded-lg border border-gray-100 px-2.5 py-2 text-sm"><input type="checkbox" checked={value.includes(x.id)} onChange={(e) => onChange(e.target.checked ? [...value, x.id] : value.filter((v) => v !== x.id))} />{x.name}</label>)}</div>
    </fieldset>
  );
}

const HELP: Record<OpenState, string> = { ouvert: "Toutes les cliniques, si leur formule la comprend.", formules: "Seulement les formules cochées.", pilote: "Seulement les cliniques choisies. Elles voient « à l'essai » et vous envoient leur avis.", ferme: "Personne ne la voit." };
function RuleModal({ edit, onClose }: { edit: Edit; onClose: () => void }) {
  const { db, me, act } = useConsole();
  const [r, setR] = useState<OpenRule>(edit.rule);
  const clinics = liveClinics(db);
  return (
    <Modal wide title={`Régler : ${edit.title}`} onClose={onClose} footer={<><Btn kind="outline" onClick={onClose}>Annuler</Btn><Btn onClick={() => void act(() => saveRules(db, me, edit.ids, r, edit.title)).then((ok) => ok && onClose())}>Enregistrer</Btn></>}>
      {edit.ids.length > 1 && <p className="text-sm text-amber-800">Ce choix remplace le réglage de {edit.ids.length} pages.</p>}
      <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="État">
        {(Object.keys(STATE_LABEL) as OpenState[]).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={r.state === k} onClick={() => setR({ ...r, state: k })} className={cx("rounded-xl border p-3 text-start", r.state === k ? "border-brand-500 bg-brand-50" : "border-gray-200")}>
            <span className="block text-sm font-semibold text-ink">{STATE_LABEL[k]}</span><span className="text-xs text-gray-600">{HELP[k]}</span>
          </button>
        ))}
      </div>
      {r.state === "formules" && <Checks title="Formules" list={db.plans} value={r.plans ?? []} onChange={(plans) => setR({ ...r, plans })} />}
      {r.state === "pilote" && <><Checks title="Cliniques pilotes" list={clinics} value={r.clinics ?? []} onChange={(v) => setR({ ...r, clinics: v })} /><Field label="Ce que vous leur demandez de vérifier (facultatif)"><textarea className={cx(inputCls, "h-20 py-2")} maxLength={500} value={r.note ?? ""} onChange={(e) => setR({ ...r, note: e.target.value })} /></Field></>}
      {r.state === "formules" && <Checks title="Ouvrir aussi à ces cliniques" list={clinics} value={r.clinics ?? []} onChange={(v) => setR({ ...r, clinics: v })} />}
      {(r.state === "ouvert" || r.state === "formules") && <Checks title="Fermer quand même à ces cliniques" list={clinics} value={r.except ?? []} onChange={(v) => setR({ ...r, except: v })} />}
      {(r.state !== "ouvert" || !!r.except?.length) && edit.ids.some((x) => x.startsWith("/")) && <label className="flex items-start gap-2 text-sm text-gray-700"><input type="checkbox" className="mt-1" checked={!r.strict} onChange={(e) => setR({ ...r, strict: !e.target.checked })} /><span>Là où c&apos;est fermé, laisser consulter ce que la clinique a déjà saisi (conseillé)</span></label>}
    </Modal>
  );
}

function PageModal({ page, onClose }: { page: ExtraPage; onClose: () => void }) {
  const { db, me, act } = useConsole();
  const [p, setP] = useState(page);
  const custom = p.group.startsWith("+");
  return (
    <Modal wide title={page.id ? `Modifier : ${page.label}` : "Ajouter une page"} onClose={onClose} footer={<><Btn kind="outline" onClick={onClose}>Annuler</Btn><Btn onClick={() => void act(() => saveExtraPage(db, me, p)).then((ok) => ok && onClose())}>Enregistrer</Btn></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nom dans le menu"><input className={inputCls} maxLength={60} value={p.label} onChange={(e) => setP({ ...p, label: e.target.value })} /></Field>
        <Field label="Rubrique"><select className={inputCls} value={custom ? "+" : p.group} onChange={(e) => setP({ ...p, group: e.target.value })}>{GROUPS.map((g) => <option key={g} value={g}>{groupLabel(g)}</option>)}<option value="+">Nouvelle rubrique…</option></select></Field>
        {custom && <Field label="Nom de la nouvelle rubrique"><input className={inputCls} maxLength={40} value={p.group.slice(1)} onChange={(e) => setP({ ...p, group: `+${e.target.value}` })} /></Field>}
      </div>
      <Field label="Texte de la page" hint="Laissez une ligne vide entre deux paragraphes."><textarea className={cx(inputCls, "h-40 py-2")} maxLength={6000} value={p.text} onChange={(e) => setP({ ...p, text: e.target.value })} /></Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Lien (facultatif)"><input className={inputCls} placeholder="https://" value={p.link ?? ""} onChange={(e) => setP({ ...p, link: e.target.value })} /></Field>
        <Field label="Texte du bouton"><input className={inputCls} placeholder="Ouvrir le lien" maxLength={60} value={p.linkLabel ?? ""} onChange={(e) => setP({ ...p, linkLabel: e.target.value })} /></Field>
      </div>
      <Checks title="Formules (rien de coché : toutes les cliniques)" list={db.plans} value={p.plans ?? []} onChange={(plans) => setP({ ...p, plans })} />
      <Checks title="Ou seulement ces cliniques" list={liveClinics(db)} value={p.clinics ?? []} onChange={(clinics) => setP({ ...p, clinics })} />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.active} onChange={(e) => setP({ ...p, active: e.target.checked })} />Afficher la page</label>
    </Modal>
  );
}

export function ClinicCard({ c, stale }: { c: Clinic; stale: boolean }) {
  const { db } = useConsole();
  const p = policyFor(db, c), sent = db.openings?.find((o) => o.clinicId === c.id);
  const list = (t: string, ids: string[]) => <div><p className="text-xs text-gray-500">{t}</p><p className="text-sm">{ids.length ? ids.map(entryLabel).join(", ") : "Rien"}</p></div>;
  return (
    <Card title={<a href={`#/cliniques/${c.id}`} className="hover:underline">{c.name}</a>} actions={<Badge tone={stale ? "amber" : "green"}>{stale ? "Réglage à envoyer" : sent ? `À jour, ${fdate(sent.issuedAt)}` : "Tout ouvert"}</Badge>}>
      <div className="grid gap-3 md:grid-cols-3">{list("À l'essai", p.pilots.map((x) => x.id))}{list("Fermé", p.closed)}<div><p className="text-xs text-gray-500">Pages ajoutées</p><p className="text-sm">{p.pages.map((x) => x.label).join(", ") || "Rien"}</p></div></div>
    </Card>
  );
}
