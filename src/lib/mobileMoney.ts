import type { MobileOperator, Payment } from "./types";
import { labelOf } from "./labels";

export const MOBILE_OPERATORS: { value: MobileOperator; label: string; color: string; text: string }[] = [
  { value: "orange", label: "Orange Money", color: "#FF7900", text: "#FFFFFF" },
  { value: "mtn", label: "MTN MoMo", color: "#FFCC00", text: "#1A1A1A" },
  { value: "moov", label: "Moov Money", color: "#0066B3", text: "#FFFFFF" },
  { value: "wave", label: "Wave", color: "#1DC8FF", text: "#0B1620" },
];

export const operatorLabel = (o?: MobileOperator) => MOBILE_OPERATORS.find((x) => x.value === o)?.label;

/** « Orange Money », « Espèces », « Mobile Money » (opérateur non précisé, anciens paiements). */
export const paymentMethodLabel = (p: Pick<Payment, "method" | "operator">) => (p.method === "mobile_money" && p.operator ? operatorLabel(p.operator)! : labelOf("paymentMethod", p.method));
