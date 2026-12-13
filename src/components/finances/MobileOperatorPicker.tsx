"use client";

import { MOBILE_OPERATORS } from "@/lib/mobileMoney";
import type { MobileOperator } from "@/lib/types";

/** Choix de l'opérateur Mobile Money (Orange, MTN, Moov, Wave). */
export default function MobileOperatorPicker({ value, onChange }: { value?: MobileOperator; onChange: (v: MobileOperator) => void }) {
  return (
    <div className="sm:col-span-2">
      <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-400">
        Opérateur <span className="text-error-500">*</span>
      </p>
      <div role="radiogroup" aria-label="Opérateur Mobile Money" className="flex flex-wrap gap-2">
        {MOBILE_OPERATORS.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            onClick={() => onChange(o.value)}
            style={value === o.value ? { background: o.color, color: o.text, borderColor: o.color } : undefined}
            className="inline-flex items-center gap-2 rounded-full border border-gray-300 px-3.5 py-1.5 text-sm font-medium text-gray-700 transition dark:border-gray-700 dark:text-gray-300"
          >
            <span aria-hidden className="size-2.5 rounded-full" style={{ background: o.color }} />
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
