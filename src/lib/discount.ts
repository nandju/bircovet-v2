/** v104 : remise en montant ↔ remise en % : 20 000 vendu 15 000 = 25 %. */
export const pctFromNet = (unit: number, net: number) => (unit > 0 && Number.isFinite(net) ? Math.max(0, Math.min(100, Math.round((1 - net / unit) * 1e6) / 1e4)) : 0);
export const netFromPct = (unit: number, pct: number) => Math.round(unit * (1 - (pct || 0) / 100));
