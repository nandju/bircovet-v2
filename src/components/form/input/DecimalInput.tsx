"use client";

import { useState, type ChangeEvent, type InputHTMLAttributes, type KeyboardEvent, type Ref } from "react";
import { cleanDecimalDraft, formatDecimalInput, isDecimalDraft, normalizeDecimal, parseDecimal } from "@/lib/decimal";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "type"> & {
  value?: string | number | readonly string[] | null;
  type?: string;
  ref?: Ref<HTMLInputElement>;
};

/** Le texte tapé et la valeur gardée désignent-ils le même nombre ? (« 0, » et 0, « » et 0 ou vide…) */
function same(draft: string, value: Props["value"]): boolean {
  const a = parseDecimal(draft);
  const b = Array.isArray(value) ? NaN : parseDecimal(value as string | number | null | undefined);
  if (a === b) return true;
  if (Number.isNaN(a) && Number.isNaN(b)) return true;
  if (Number.isNaN(a) && b === 0) return true; // champ vidé, la fiche garde 0
  if (a === 0 && Number.isNaN(b)) return true; // « 0 » tapé, la fiche affiche vide pour 0
  return false;
}

/** Ré-émet l'événement avec la valeur normalisée (point décimal), pour les `Number(e.target.value)` existants. */
function withValue(e: ChangeEvent<HTMLInputElement> | KeyboardEvent<HTMLInputElement>, value: string): ChangeEvent<HTMLInputElement> {
  const node = e.currentTarget ?? e.target;
  const target = new Proxy(node, {
    get(t, p) {
      if (p === "value") return value;
      if (p === "valueAsNumber") return value === "" ? NaN : Number(value);
      const v = Reflect.get(t, p);
      return typeof v === "function" ? v.bind(t) : v;
    },
  });
  const ev = Object.create(e) as ChangeEvent<HTMLInputElement>;
  Object.defineProperty(ev, "target", { value: target });
  Object.defineProperty(ev, "currentTarget", { value: target });
  return ev;
}

/**
 * Champ de nombre qui accepte la virgule comme le point et garde ce qui est en cours de frappe
 * (« 0 », « 0, », « 20,5 »). Remplace <input type="number">, qui refuse la virgule selon le navigateur
 * et efface le zéro quand la valeur est convertie à chaque touche.
 */
export default function DecimalInput({ value, onChange, onBlur, onKeyDown, type: _type, min, max, step, inputMode, ...rest }: Props) {
  void _type;
  const allowNegative = min === undefined || min === "" || Number(min) < 0;
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft !== null && same(draft, value) ? draft : formatDecimalInput(Array.isArray(value) ? "" : (value as string | number | null | undefined));

  const emit = (e: ChangeEvent<HTMLInputElement> | KeyboardEvent<HTMLInputElement>, raw: string) => {
    setDraft(raw);
    onChange?.(withValue(e, normalizeDecimal(raw)));
  };

  return (
    <input
      {...rest}
      type="text"
      inputMode={inputMode ?? "decimal"}
      autoComplete="off"
      value={text}
      onChange={(e) => {
        const raw = e.target.value;
        if (isDecimalDraft(raw, allowNegative)) return emit(e, raw);
        const cleaned = cleanDecimalDraft(raw, allowNegative);
        if (cleaned !== text) emit(e, cleaned);
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.defaultPrevented || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
        e.preventDefault();
        const cur = parseDecimal(text);
        const st = Number(step) > 0 ? Number(step) : 1;
        let next = (Number.isFinite(cur) ? cur : 0) + (e.key === "ArrowUp" ? st : -st);
        next = Math.round(next * 1e6) / 1e6;
        if (min !== undefined && min !== "" && next < Number(min)) next = Number(min);
        if (max !== undefined && max !== "" && next > Number(max)) next = Number(max);
        emit(e, formatDecimalInput(next));
      }}
      onBlur={(e) => {
        // « 0, » → « 0 » en quittant le champ
        if (draft && /[.,]$/.test(draft)) setDraft(draft.slice(0, -1));
        onBlur?.(e);
      }}
    />
  );
}
