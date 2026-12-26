"use client";
import { ProductFilter, productMatches } from "@/components/common/WorkTools";

import AppModal from "@/components/common/AppModal";
import EmptyState from "@/components/common/EmptyState";
import { TextField } from "@/components/form/Field";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Button from "@/components/ui/button/Button";
import Tabs from "@/components/ui/tabs/Tabs";
import { useMoney } from "@/components/common/Figures";
import { useDemo } from "@/context/DemoStoreContext";
import { PlusIcon } from "@/icons";
import { userName } from "@/lib/calc";
import { formatDate, formatExpiry } from "@/lib/format";
import { KIT_EVENT_LABEL, kitExpiring, kitInterventions, kitQty, kitStats, kitValue } from "@/lib/kits";
import { refuseRefill } from "@/lib/services/kitService";
import type { Kit, KitRefillRequest } from "@/lib/types";
import { cn } from "@/utils";
import { useState } from "react";
import { CountModal, KitModal, RequestModal, ReturnModal, ServeModal, SupplyModal, UseModal } from "./KitModals";
import { baseRole } from "@/lib/permissions";

const card = "rounded-3xl border border-gray-200/70 bg-white p-4 shadow-cliva sm:p-5 dark:border-gray-800 dark:bg-white/3";
const pctLabel = (x: number | null) => (x === null ? "—" : `${Math.round(x * 100)} %`);

function Stat({ label, value, sub, tone }: { label: string; value: React.ReactNode; sub?: string; tone?: "warn" | "ok" }) {
  return (
    <div className={cn("rounded-2xl px-3 py-2.5", tone === "warn" ? "bg-warning-50 dark:bg-warning-500/10" : tone === "ok" ? "bg-success-50 dark:bg-success-500/10" : "bg-gray-50 dark:bg-white/5")}>
      <p className="text-theme-xs text-gray-500">{label}</p>
      <p className="text-lg font-semibold tabular-nums text-gray-900 dark:text-white">{value}</p>
      {sub && <p className="text-[11px] text-gray-500">{sub}</p>}
    </div>
  );
}

/** Trousses et caisses : stock confié, utilisations, réapprovisionnements, rythme d'utilisation. */
export default function KitsPage() {
  const { db, user, today, run } = useDemo();
  const money = useMoney("stock");
  const manager = user?.roleId === "dg" || baseRole(user?.roleId) === "accueil";
  const isDg = user?.roleId === "dg";
  const kits = (db.kits ?? []).filter((k) => manager || k.holderId === user?.id).sort((a, b) => Number(b.status === "active") - Number(a.status === "active") || a.name.localeCompare(b.name));
  const [sel, setSel] = useState<string>("");
  const k = kits.find((x) => x.id === sel) ?? kits.find((x) => x.status === "active") ?? kits[0];
  const [tab, setTab] = useState("contenu");
  const [modal, setModal] = useState<{ type: "kit" | "supply" | "use" | "return" | "count" | "request" | "serve"; productId?: string; request?: KitRefillRequest; kit?: Kit } | null>(null);
  const [refuse, setRefuse] = useState<{ kit: Kit; r: KitRefillRequest; note: string } | null>(null);
  const pending = (db.kits ?? []).flatMap((x) => x.requests.filter((r) => r.status === "en_attente").map((r) => ({ kit: x, r })));
  const isHolder = !!k && k.holderId === user?.id;
  const canUse = !!k && (isHolder || manager);

  return (
    <div className="space-y-4">
      <PageBreadcrumb
        pageTitle="Trousses et caisses"
        subtitle="Produits confiés aux assistants et rangés dans les caisses : ce qui est utilisé, pour qui, et à quel rythme il faut réapprovisionner"
        trail={[{ label: "Pharmacie et stock", href: "/stock" }]}
        actions={isDg && <Button size="sm" startIcon={<PlusIcon />} onClick={() => setModal({ type: "kit" })}>Nouvelle trousse</Button>}
      />

      {manager && pending.length > 0 && (
        <section className="rounded-2xl border border-warning-200 bg-warning-50 p-3 dark:border-warning-500/30 dark:bg-warning-500/10">
          <p className="mb-2 text-sm font-semibold text-warning-800 dark:text-warning-200">{pending.length} demande(s) de réapprovisionnement en attente</p>
          <ul className="space-y-1.5">
            {pending.map(({ kit, r }) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>
                  <strong>{kit.name}</strong> · {formatDate(r.date)} · {r.lines.map((l) => `${db.products.find((p) => p.id === l.productId)?.name} × ${l.qty}`).join(", ")}
                </span>
                <span className="flex gap-1.5">
                  <Button size="xs" onClick={() => setModal({ type: "serve", kit, request: r })}>Servir</Button>
                  <Button size="xs" variant="ghost" onClick={() => setRefuse({ kit, r, note: "" })}>Refuser</Button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!kits.length ? (
        <section className={card}>
          <EmptyState title={manager ? "Aucune trousse pour l'instant" : "Aucune trousse ne vous est confiée"} description={manager ? "Créez une trousse par assistant (ou pour vous-même) et des caisses pour le terrain, puis dotez-les depuis le stock." : "Demandez au DG de vous en confier une."} action={isDg && <Button size="sm" onClick={() => setModal({ type: "kit" })}>Créer une trousse</Button>} />
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <nav className="space-y-2" aria-label="Trousses">
            {kits.map((x) => {
              const exp = kitExpiring(x, today).length;
              const wait = x.requests.some((r) => r.status === "en_attente");
              return (
                <button key={x.id} onClick={() => { setSel(x.id); setTab("contenu"); }} className={cn("w-full rounded-2xl border p-3 text-start transition", x.id === k?.id ? "border-brand-300 bg-brand-50 dark:border-brand-500/40 dark:bg-brand-500/10" : "border-gray-200 bg-white hover:border-gray-300 dark:border-gray-800 dark:bg-white/3", x.status !== "active" && "opacity-60")}>
                  <span className="block font-medium text-gray-800 dark:text-white/90">{x.name}</span>
                  <span className="block text-theme-xs text-gray-500">{x.kind === "trousse" ? `Trousse · ${userName(db, x.holderId)}` : "Caisse"}{x.status !== "active" ? " · fermée" : ""}</span>
                  <span className="mt-1.5 flex flex-wrap gap-1 text-[11px]">
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 dark:bg-white/10">{kitQty(x)} unité(s) · {money(Math.round(kitValue(x)))}</span>
                    {wait && <span className="rounded-full bg-warning-100 px-2 py-0.5 text-warning-700 dark:bg-warning-500/20 dark:text-warning-300">demande en attente</span>}
                    {exp > 0 && <span className="rounded-full bg-error-50 px-2 py-0.5 text-error-700 dark:bg-error-500/15 dark:text-error-300">{exp} lot(s) à surveiller</span>}
                  </span>
                </button>
              );
            })}
          </nav>

          {k && (
            <section className={card}>
              <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{k.name}</h2>
                  <p className="text-theme-sm text-gray-500">{k.code} · {k.kind === "trousse" ? `confiée à ${userName(db, k.holderId)}` : `caisse${k.holderId ? ` sous la responsabilité de ${userName(db, k.holderId)}` : ""}`}{k.note ? ` · ${k.note}` : ""}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {canUse && k.lines.length > 0 && <Button size="sm" onClick={() => setModal({ type: "use" })}>Déclarer une utilisation</Button>}
                  {canUse && <Button size="sm" variant="outline" onClick={() => setModal({ type: "request" })} disabled={k.requests.some((r) => r.status === "en_attente")}>Demander un réappro</Button>}
                  {canUse && k.lines.length > 0 && <Button size="sm" variant="outline" onClick={() => setModal({ type: "count" })}>Compter</Button>}
                  {manager && k.status === "active" && <Button size="sm" variant="outline" onClick={() => setModal({ type: "supply" })}>Doter depuis le stock</Button>}
                  {isDg && <Button size="sm" variant="ghost" onClick={() => setModal({ type: "kit", kit: k })}>Modifier</Button>}
                </div>
              </div>
              <Tabs
                active={tab}
                onChange={setTab}
                tabs={[
                  { key: "contenu", label: "Contenu", count: new Set(k.lines.map((l) => l.productId)).size },
                  { key: "stats", label: "Rythme et interventions" },
                  { key: "demandes", label: "Réapprovisionnements", count: k.requests.length },
                  { key: "historique", label: "Historique", count: k.events.length },
                ]}
              />
              <div className="mt-4">
                {tab === "contenu" && <KitContent kit={k} canUse={canUse} manager={manager} onUse={(productId) => setModal({ type: "use", productId })} onReturn={(productId) => setModal({ type: "return", productId })} />}
                {tab === "stats" && <KitStatsView kit={k} />}
                {tab === "demandes" && (
                  <ul className="divide-y divide-gray-100 text-sm dark:divide-gray-800">
                    {k.requests.map((r) => (
                      <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                        <span className="min-w-0">
                          <span className="font-medium text-gray-800 dark:text-white/90">{r.code} · {formatDate(r.date)}</span>
                          <span className="block text-theme-xs text-gray-500">{r.lines.map((l) => `${db.products.find((p) => p.id === l.productId)?.name} × ${l.qty}`).join(", ")} · par {userName(db, r.requestedBy)}{r.note ? ` · « ${r.note} »` : ""}</span>
                          {r.decisionNote && <span className="block text-theme-xs text-gray-500">{r.decisionNote}</span>}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", r.status === "servie" ? "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-300" : r.status === "refusee" ? "bg-gray-100 text-gray-600 dark:bg-white/10" : "bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300")}>
                            {r.status === "servie" ? `Servie le ${formatDate(r.decidedAt)}` : r.status === "refusee" ? "Refusée" : "En attente"}
                          </span>
                          {manager && r.status === "en_attente" && <Button size="xs" onClick={() => setModal({ type: "serve", request: r })}>Servir</Button>}
                        </span>
                      </li>
                    ))}
                    {!k.requests.length && <li className="py-6 text-center text-gray-500">Aucune demande pour l&apos;instant.</li>}
                  </ul>
                )}
                {tab === "historique" && (
                  <ul className="divide-y divide-gray-100 text-sm dark:divide-gray-800">
                    {k.events.map((e) => (
                      <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                        <span className="min-w-0">
                          <span className="font-medium text-gray-800 dark:text-white/90">{KIT_EVENT_LABEL[e.type]} · {db.products.find((p) => p.id === e.productId)?.name}</span>
                          <span className="block text-theme-xs text-gray-500">{formatDate(e.date)} · {userName(db, e.userId)}{e.link ? ` · pour ${e.link.label}` : ""}{e.note ? ` · ${e.note.replace(/\s*\[[^\]]+\]/, "")}` : ""}</span>
                        </span>
                        <span className={cn("tabular-nums font-medium", e.type === "dotation" ? "text-success-600" : e.type === "ecart" ? "text-warning-600" : "text-gray-700 dark:text-gray-300")}>{e.type === "dotation" ? "+" : "−"}{e.qty}</span>
                      </li>
                    ))}
                    {!k.events.length && <li className="py-6 text-center text-gray-500">Aucun mouvement.</li>}
                  </ul>
                )}
              </div>
            </section>
          )}
        </div>
      )}

      <KitModal isOpen={modal?.type === "kit"} kit={modal?.kit} onClose={() => setModal(null)} />
      {k && (
        <>
          <SupplyModal kit={k} isOpen={modal?.type === "supply"} onClose={() => setModal(null)} />
          <UseModal kit={k} productId={modal?.productId} isOpen={modal?.type === "use"} onClose={() => setModal(null)} />
          <ReturnModal kit={k} productId={modal?.productId} isOpen={modal?.type === "return"} onClose={() => setModal(null)} />
          <CountModal kit={k} isOpen={modal?.type === "count"} onClose={() => setModal(null)} />
          <RequestModal kit={k} isOpen={modal?.type === "request"} onClose={() => setModal(null)} />
        </>
      )}
      <AppModal
        isOpen={!!refuse}
        onClose={() => setRefuse(null)}
        title="Refuser la demande"
        footer={
          <>
            <Button size="sm" variant="outline" onClick={() => setRefuse(null)}>Annuler</Button>
            <Button size="sm" disabled={!refuse?.note.trim()} onClick={() => refuse && run(refuseRefill, { kitId: refuse.kit.id, requestId: refuse.r.id, note: refuse.note }).ok && setRefuse(null)}>Refuser</Button>
          </>
        }
      >
        <TextField label="Raison (vue par le demandeur)" value={refuse?.note ?? ""} onChange={(x) => refuse && setRefuse({ ...refuse, note: x })} />
      </AppModal>
      {modal?.type === "serve" && <ServeModal kit={modal.kit ?? k!} request={modal.request} isOpen onClose={() => setModal(null)} />}
    </div>
  );
}

function KitContent({ kit, canUse, manager, onUse, onReturn }: { kit: Kit; canUse: boolean; manager: boolean; onUse: (p: string) => void; onReturn: (p: string) => void }) {
  const { db, today } = useDemo();
  const [lookup,search]=useState("");
  const ids = [...new Set([...kit.lines.map((l) => l.productId), ...kit.standard.map((s) => s.productId)])];
  if (!ids.length) return <p className="py-6 text-center text-sm text-gray-500">Trousse vide. {manager ? "Dotez-la depuis le stock." : "Demandez un réapprovisionnement."}</p>;
  return (
    <ul className="divide-y divide-gray-100 dark:divide-gray-800">
      <li><ProductFilter value={lookup} change={search}/></li>
      {ids.map((id) => {
        const p = db.products.find((x) => x.id === id);
        if(!productMatches(p,lookup))return null;
        const lines = kit.lines.filter((l) => l.productId === id).sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
        const qty = kitQty(kit, id);
        const std = kit.standard.find((s) => s.productId === id)?.qty;
        const low = std !== undefined && qty < std;
        return (
          <li key={id} className="py-3"><details><summary className="cursor-pointer font-medium">{p?.name} · {qty} {p?.stockUnit}{low?" · À compléter":""}</summary><div className="flex flex-wrap items-center justify-between gap-3 py-3">
            <span className="min-w-0">
              <span className="font-medium text-gray-800 dark:text-white/90">{p?.name}</span>
              <span className="block text-theme-xs text-gray-500">
                {lines.map((l) => `lot ${l.lotRef} · périme le ${formatExpiry(l.expiryDate)}${l.expiryDate <= today ? " (périmé)" : ""}`).join(" ; ") || "aucun en trousse"}
              </span>
            </span>
            <span className="flex items-center gap-3">
              <span className="text-end">
                <span className={cn("text-lg font-semibold tabular-nums", low ? "text-warning-600" : "text-gray-900 dark:text-white")}>{qty}</span>
                <span className="text-theme-xs text-gray-500"> {p?.stockUnit.toLowerCase()}{std !== undefined ? ` / ${std} prévu(s)` : ""}</span>
              </span>
              {canUse && qty > 0 && <Button size="xs" variant="outline" onClick={() => onUse(id)}>Utiliser</Button>}
              {manager && qty > 0 && <Button size="xs" variant="ghost" onClick={() => onReturn(id)}>Retour / perte</Button>}
            </span>
          </div></details></li>
        );
      })}
    </ul>
  );
}

function KitStatsView({ kit }: { kit: Kit }) {
  const { db, today } = useDemo();
  const [period, setPeriod] = useState(90);
  const s = kitStats(db, kit, today, period);
  const inter = kitInterventions(kit);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-theme-sm">
        <span className="text-gray-500">Période :</span>
        {[30, 90, 180, 365].map((d) => (
          <button key={d} onClick={() => setPeriod(d)} className={cn("rounded-full px-3 py-1 font-medium", period === d ? "bg-brand-500 text-white" : "bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300")}>{d === 365 ? "1 an" : `${d} jours`}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <Stat label="Réapprovisionnements servis" value={s.served} sub={s.avgRefillDays !== null ? `un tous les ${s.avgRefillDays} jours en moyenne` : s.lastRefill ? `dernier le ${formatDate(s.lastRefill)}` : "aucun sur la période"} />
        <Stat label="Utilisations déclarées" value={s.used} sub={`${s.uses} déclaration(s)`} />
        <Stat label="Utilisé sans déclaration" value={s.undeclared} sub="constaté aux comptages" tone={s.undeclared > 0 ? "warn" : undefined} />
        <Stat label="Interventions liées" value={s.interventions} sub={`${pctLabel(s.linkedRate)} des utilisations reliées à un animal, client ou ferme`} tone={s.linkedRate !== null && s.linkedRate >= 0.8 ? "ok" : undefined} />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-gray-100 text-theme-xs text-gray-500 dark:border-gray-800">
              <th className="py-2 pe-3 text-start font-medium">Produit</th>
              <th className="py-2 pe-3 text-end font-medium">Confié</th>
              <th className="py-2 pe-3 text-end font-medium">Déclaré</th>
              <th className="py-2 pe-3 text-end font-medium">Non déclaré</th>
              <th className="py-2 pe-3 text-end font-medium">Part déclarée</th>
              <th className="py-2 pe-3 text-end font-medium">Rythme / 30 j</th>
              <th className="py-2 pe-3 text-end font-medium">Interventions</th>
              <th className="py-2 text-end font-medium">Reste</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
            {s.products.map((p) => (
              <tr key={p.productId}>
                <td className="py-2 pe-3 text-gray-800 dark:text-white/90">{db.products.find((x) => x.id === p.productId)?.name}</td>
                <td className="py-2 pe-3 text-end tabular-nums">{p.supplied}</td>
                <td className="py-2 pe-3 text-end tabular-nums">{p.used}</td>
                <td className={cn("py-2 pe-3 text-end tabular-nums", p.undeclared > 0 && "font-medium text-warning-600")}>{p.undeclared}</td>
                <td className="py-2 pe-3 text-end tabular-nums">{pctLabel(p.declaredRate)}</td>
                <td className="py-2 pe-3 text-end tabular-nums">{p.per30.toString().replace(".", ",")}</td>
                <td className="py-2 pe-3 text-end tabular-nums">{p.interventions}</td>
                <td className="py-2 text-end tabular-nums">{p.balance}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-theme-xs text-gray-500">« Non déclaré » : ce qui manquait au comptage sans avoir été déclaré. Ce n&apos;est pas forcément une faute (oubli, urgence) ; un taux élevé invite à en parler. Le rythme compte les utilisations déclarées et non déclarées.</p>
      <div>
        <h3 className="mb-2 text-sm font-semibold text-gray-800 dark:text-white/90">Interventions liées</h3>
        {inter.length ? (
          <ul className="divide-y divide-gray-100 text-sm dark:divide-gray-800">
            {inter.map((g, i) => (
              <li key={i} className="flex flex-wrap justify-between gap-2 py-2">
                <span>
                  <span className="font-medium text-gray-800 dark:text-white/90">{g.label}</span>
                  <span className="block text-theme-xs text-gray-500">{formatDate(g.date)}</span>
                </span>
                <span className="text-end text-theme-sm text-gray-600 dark:text-gray-400">{g.items.map((it) => `${db.products.find((p) => p.id === it.productId)?.name} × ${it.qty}`).join(", ")}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-theme-sm text-gray-500">Aucune utilisation reliée à une intervention pour l&apos;instant.</p>
        )}
      </div>
    </div>
  );
}
