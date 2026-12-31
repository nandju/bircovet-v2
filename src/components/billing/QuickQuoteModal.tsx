"use client";

import { bySpecies, fitsSpecies, speciesText } from "@/lib/speciesTag";
import AppModal from "@/components/common/AppModal";
import { FormGrid, NumberField, SelectField, TextField } from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import { useDemo } from "@/context/DemoStoreContext";
import { useOptions } from "@/hooks/useOptions";
import { useRouter } from "@/i18n/navigation";
import { lineTotal } from "@/lib/calc";
import { formatXOF } from "@/lib/format";
import { PROPHY_SPECIES } from "@/lib/prophylaxis";
import { createQuote } from "@/lib/services/invoicesService";
import {
  applyNegotiated,
  packageLines,
  patientProfile,
  PHASES,
  quoteTotals,
} from "@/lib/tariffs";
import type { CarePackage } from "@/lib/types";
import { useEffect, useMemo, useState } from "react";
import { SubjectFields } from "./DocSubject";
import { protocolText } from "@/lib/stagedProtocol";
import ProtocolTable from "./ProtocolTable";
import { negoTone } from "./TariffModals";

/**
 * Devis rapide depuis un forfait : un client appelle (« combien pour une castration ? »),
 * on choisit l'animal (ou son espèce et son poids), on coche les options, on voit le prix, le plancher
 * et, si le client négocie, ce qu'on peut accorder sans le DG.
 */
export default function QuickQuoteModal({
  pkg,
  isOpen,
  onClose,
}: {
  pkg?: CarePackage;
  isOpen: boolean;
  onClose: () => void;
}) {
  const { db, run, user } = useDemo();
  const opts = useOptions();
  const router = useRouter();
  const [pkgId, setPkgId] = useState("");
  const [clientId, setClientId] = useState("");
  const [guest, setGuest] = useState("");
  const [patientId, setPatientId] = useState("");
  const [species, setSpecies] = useState("");
  const [weight, setWeight] = useState(Number.NaN);
  const [optional, setOptional] = useState<string[]>([]);
  const [target, setTarget] = useState(Number.NaN);
  const [copied, setCopied] = useState(false);
  const [title, setTitle] = useState("");
  const [comment, setComment] = useState("");
  const [start, setStart] = useState("");
  useEffect(() => {
    if (!isOpen) return;
    setPkgId(pkg?.id ?? "");
    setClientId("");
    setPatientId("");
    setSpecies("");
    setWeight(Number.NaN);
    setOptional([]);
    setTarget(Number.NaN);
    setCopied(false);
    setStart("");
    setTitle("");
    setComment("");
  }, [isOpen, pkg]);

  const p = (db.carePackages ?? []).find((x) => x.id === pkgId);
  const patient = db.patients.find((x) => x.id === patientId);
  const fromPatient = patientProfile(db, patient);
  const profile = {
    species: species || fromPatient.species,
    weightKg: Number.isFinite(weight) ? weight : fromPatient.weightKg,
  };
  const base = useMemo(
    () => (p ? packageLines(db, p, profile, optional) : []),
    [db, p, profile.species, profile.weightKg, optional],
  ); // eslint-disable-line react-hooks/exhaustive-deps
  const t = quoteTotals(base);
  const nego =
    Number.isFinite(target) && target > 0
      ? applyNegotiated(base, target)
      : undefined;
  const lines = nego?.lines ?? base;
  const isDg = user?.roleId === "dg";
  const blocked = !!nego?.belowFloor && !isDg;
  const unknownWeight =
    !!p &&
    profile.weightKg === undefined &&
    p.lines.some(
      (l) =>
        l.kind === "acte" &&
        (db.tariffs ?? [])
          .find((x) => x.id === l.refId)
          ?.variants.some((v) => v.maxKg !== undefined),
    );

  const text = () => {
    if (p?.steps?.length) return [protocolText(`${p.name}${patient ? ` — ${patient.name}` : ""}`, p.steps, lines, start || undefined), p.clientNote ? `\n${p.clientNote}` : "", `Devis indicatif, valable ${p.validDays} jours, sous réserve de l'examen de l'animal.`].filter(Boolean).join("\n");
    const out = [
      `${p?.name}${patient ? ` — ${patient.name}` : profile.species ? ` — ${profile.species}${profile.weightKg ? ` ${profile.weightKg} kg` : ""}` : ""}`,
    ];
    for (const ph of PHASES) {
      const ls = lines.filter((l) => l.phase === ph.value);
      if (!ls.length) continue;
      out.push(`\n${ph.long} :`);
      for (const l of ls)
        out.push(
          `• ${l.label}${l.qty > 1 ? ` × ${l.qty}` : ""} : ${formatXOF(lineTotal(l))}`,
        );
    }
    out.push(`\nTotal : ${formatXOF(nego?.total ?? t.total)}`);
    if (p?.clientNote) out.push(`\n${p.clientNote}`);
    out.push(
      `Devis indicatif, valable ${p?.validDays ?? 30} jours, sous réserve de l'examen de l'animal.`,
    );
    return out.join("\n");
  };
  const save = () => {
    if (!p) return;
    const r = run(createQuote, {
      clientId,
      patientId: patientId || undefined,
      prospect: clientId ? undefined : { name: guest.trim() },
      lines,
      validDays: p.validDays,
      notes: [
        p.clientNote,
        nego
          ? `Prix négocié : ${formatXOF(nego.total)} au lieu de ${formatXOF(t.total)}.`
          : "",
      ]
        .filter(Boolean)
        .join("\n"),
      title,
      comment,
      packageId: p.id,
      protocol: p.steps?.length ? { name: p.name, startDate: start || undefined, steps: p.steps } : undefined,
    });
    if (r.ok && r.data) {
      onClose();
      router.push(`/facturation/devis/${r.data}`);
    }
  };

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      title={p ? `Devis rapide — ${p.name}` : "Devis rapide"}
      footer={
        <>
          <Button
            size="sm"
            variant="outline"
            disabled={!p}
            onClick={() => {
              void navigator.clipboard?.writeText(text());
              setCopied(true);
            }}
          >
            {copied ? "Copié" : "Copier pour WhatsApp"}
          </Button>
          <Button size="sm" variant="outline" onClick={onClose}>
            Fermer
          </Button>
          <Button
            size="sm"
            onClick={save}
            disabled={!p || blocked}
          >
            Créer le devis
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FormGrid cols={3}>
          <SelectField
            label="Forfait ou protocole"
            value={pkgId}
            onChange={(x) => {
              setPkgId(x);
              setOptional([]);
              setTarget(Number.NaN);
            }}
            options={bySpecies((db.carePackages ?? []).filter((x) => x.status === "actif" && (x.id === pkgId || fitsSpecies(x.species, profile.species))), (x) => x.species, profile.species ?? "").map((x) => ({ value: x.id, label: x.species?.length ? `${x.name} · ${speciesText(x.species)}` : x.name }))}
            hint={profile.species ? `Choix pour l'espèce ${profile.species}` : undefined}
          />
          <SelectField
            label="Client"
            value={clientId}
            onChange={(x) => {
              setClientId(x);
              setPatientId("");
            }}
            options={opts.clients}
            allowEmpty
            placeholder="Sans fiche (client de passage)"
            hint="Facultatif : sans client, le devis est enregistré au nom indiqué ou « Client de passage »"
          />
          {!clientId && <TextField label="Nom du client (facultatif)" placeholder="Client de passage" value={guest} onChange={setGuest} />}
          <SelectField
            label="Animal"
            value={patientId}
            onChange={setPatientId}
            options={opts.patientsOf(clientId)}
            allowEmpty
            placeholder={clientId ? "Choisir" : "—"}
            disabled={!clientId}
          />
          <SelectField
            label="Espèce"
            value={species}
            onChange={setSpecies}
            options={PROPHY_SPECIES.map((s) => ({ value: s, label: s }))}
            allowEmpty
            placeholder={fromPatient.species ?? "Choisir"}
          />
          <NumberField
            label="Poids"
            suffix="kg"
            value={weight}
            onChange={setWeight}
            min={0}
            step={0.5}
            hint={
              fromPatient.weightKg
                ? `Dernière pesée : ${fromPatient.weightKg} kg`
                : "Annoncé par le client, à confirmer"
            }
          />
          {!!p?.steps?.length && <TextField label="Jour 0 (facultatif)" type="date" value={start} onChange={setStart} hint="Avec une date, le devis montre le jour de chaque étape" />}
        </FormGrid>
        {unknownWeight && (
          <p className="rounded-xl bg-warning-50 px-3 py-2 text-theme-sm text-warning-700 dark:bg-warning-500/10 dark:text-warning-300">
            Indiquez l&apos;espèce et le poids : le prix de certains actes en
            dépend. Sans eux, c&apos;est le prix de base qui s&apos;affiche.
          </p>
        )}
        {p && (
          <div className="space-y-3">
            <SubjectFields title={title} comment={comment} onTitle={setTitle} onComment={setComment} placeholder={p.name} />
            {!!p.steps?.length && <ProtocolTable steps={p.steps} lines={lines} start={start || undefined} />}
            {!p.steps?.length && PHASES.map((ph) => {
              const pl = p.lines.filter((l) => l.phase === ph.value);
              if (!pl.length) return null;
              return (
                <section key={ph.value}>
                  <p className="mb-1 text-theme-xs font-semibold tracking-wide text-gray-500 uppercase">
                    {ph.long}
                  </p>
                  <ul className="divide-y divide-gray-100 rounded-xl border border-gray-100 dark:divide-gray-800 dark:border-gray-800">
                    {pl.map((src) => {
                      const ref =
                        src.kind === "acte"
                          ? (db.tariffs ?? []).find((x) => x.id === src.refId)
                              ?.name
                          : db.products.find((x) => x.id === src.refId)?.name;
                      const l = lines.find(
                        (x) =>
                          x.phase === ph.value &&
                          (src.kind === "acte"
                            ? x.tariffId === src.refId
                            : x.productId === src.refId) &&
                          x.qty === src.qty,
                      );
                      const on = !src.optional || optional.includes(src.id);
                      return (
                        <li
                          key={src.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
                        >
                          <span className="min-w-0">
                            {src.optional && (
                              <input
                                type="checkbox"
                                className="me-2 size-4 align-middle accent-brand-500"
                                checked={on}
                                onChange={(e) =>
                                  setOptional(
                                    e.target.checked
                                      ? [...optional, src.id]
                                      : optional.filter((x) => x !== src.id),
                                  )
                                }
                                aria-label={`Inclure ${ref}`}
                              />
                            )}
                            <span
                              className={
                                on
                                  ? "text-gray-800 dark:text-white/90"
                                  : "text-gray-400 line-through"
                              }
                            >
                              {l?.label ?? ref ?? "Élément retiré du catalogue"}
                              {src.qty > 1 ? ` × ${src.qty}` : ""}
                            </span>
                            {(src.note || src.optional) && (
                              <span className="block text-theme-xs text-gray-500">
                                {[src.optional ? "Au choix" : "", src.note]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </span>
                            )}
                          </span>
                          {on && l && (
                            <span className="text-end tabular-nums">
                              {formatXOF(lineTotal(l))}
                              {l.floorUnit !== undefined ? (
                                <span className="block text-[11px] text-gray-500">
                                  plancher {formatXOF(l.floorUnit * l.qty)}
                                </span>
                              ) : (
                                <span className="block text-[11px] text-gray-500">
                                  produit, prix fixe
                                </span>
                              )}
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
            <div className="grid gap-3 rounded-2xl bg-gray-50 p-3 sm:grid-cols-3 dark:bg-white/5">
              <div>
                <p className="text-theme-xs text-gray-500">Prix affiché</p>
                <p className="text-lg font-semibold text-gray-900 tabular-nums dark:text-white">
                  {formatXOF(t.total)}
                </p>
              </div>
              <div>
                <p className="text-theme-xs text-gray-500">
                  Prix plancher (limite sans le DG)
                </p>
                <p className="text-lg font-semibold text-gray-900 tabular-nums dark:text-white">
                  {formatXOF(t.floor)}
                </p>
                <p className="text-[11px] text-gray-500">
                  Marge de négociation : {formatXOF(t.total - t.floor)}
                </p>
              </div>
              <NumberField
                label="Prix accordé si le client négocie"
                suffix="FCFA"
                value={target}
                onChange={setTarget}
                min={0}
                step={1000}
              />
            </div>
            {nego && (
              <p className={negoTone(!nego.belowFloor)}>
                {nego.belowFloor
                  ? isDg
                    ? `Sous le plancher de ${formatXOF(t.floor - nego.total)} : vous êtes DG, vous pouvez l'accorder.`
                    : `Impossible sans le DG : le minimum est ${formatXOF(t.floor)}. Proposez ce prix ou demandez l'accord du DG.`
                  : `Accordé : ${formatXOF(nego.total)}, soit ${String(nego.pct).replace(".", ",")} % de remise sur les actes (les produits restent au prix). Reste ${formatXOF(nego.total - t.floor)} au-dessus du plancher.`}
              </p>
            )}
            {p.clientNote && (
              <p className="rounded-xl border border-dashed border-gray-200 px-3 py-2 text-theme-sm text-gray-600 dark:border-gray-700 dark:text-gray-400">
                {p.clientNote}
              </p>
            )}
          </div>
        )}
      </div>
    </AppModal>
  );
}
