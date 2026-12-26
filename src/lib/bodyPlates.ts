/**
 * v108 : planches d'état corporel de Cliva. Dessins originaux, calculés à partir de quelques points par espèce :
 * même trait, mêmes proportions de planche et mêmes cinq silhouettes pour toutes les espèces.
 * `f` va de -1 (très maigre) à +1 (très gras) ; 0 = état recherché.
 */
export type PlateSpecies = "chien" | "chat" | "cheval" | "bovin" | "porc" | "mouton" | "chevre" | "lapin";
/** x, y, déplacement si gras (dx, dy), déplacement si maigre (dx, dy). */
type P = [number, number, number?, number?, number?, number?];
type Limb = [number, number, number][];
interface Model {
  body: P[];
  head: P[];
  ears: P[][];
  earFar?: P[];
  legs: Limb[];
  farLegs: Limb[];
  tail: Limb;
  eye: [number, number];
  /** Côtes : x de départ, x de fin, y haut, y bas. */
  ribs: [number, number, number, number];
  /** Os de la hanche et pointe de la fesse. */
  hip: [number, number];
  horns?: Limb[];
  extras?: string[];
  wool?: boolean;
  /** Épaisseur supplémentaire des membres quand l'animal est gras. */
  legFat?: number;
}

const MODELS: Record<PlateSpecies, Model> = {
  chien: {
    body: [[41, 52, -4, -1, 2, 2], [52, 45, -2, -4, 0, 1], [74, 47, 0, -5, 0, 4], [96, 46, 0, -4, 0, 2], [116, 41, 0, -4, 0, 1], [131, 27, -4, -2, 2, 2], [146, 38, 5, 3, -3, 0], [145, 58, 5, 3, -3, -1], [130, 76, 2, 7, 0, -3], [104, 76, 0, 14, 0, -5], [80, 69, 0, 20, 0, -8], [64, 70, -2, 14, 0, -5], [44, 72, -5, 2, 4, 0]],
    head: [[133, 21, -1, 0], [143, 15], [152, 18], [157, 25], [170, 28], [173, 33], [168, 38], [154, 41, 0, 2], [142, 41, 0, 4], [133, 33, -2, 2]],
    ears: [[[137, 17], [131, 20], [127, 34], [131, 42], [138, 36], [142, 24]]],
    legs: [[[127, 66, 9], [129, 88, 5], [127, 112, 3.6], [131, 117, 3.8], [135, 118, 3]], [[54, 66, 14], [64, 85, 7], [52, 98, 4], [53, 113, 3.6], [57, 117, 3.8], [61, 118, 3]]],
    farLegs: [[[117, 68, 8], [116, 90, 4.6], [113, 112, 3.4], [117, 117, 3.6], [121, 118, 2.8]], [[62, 68, 11], [74, 86, 6], [65, 99, 3.8], [67, 113, 3.4], [71, 117, 3.6], [75, 118, 2.8]]],
    tail: [[44, 52, 4], [32, 46, 3.2], [23, 34, 2.4], [22, 24, 1.4]],
    eye: [150, 25], ribs: [92, 122, 52, 72], hip: [54, 50], legFat: 2,
  },
  chat: {
    body: [[44, 58, -5, -1, 2, 2], [55, 50, -3, -4, 0, 1], [78, 51, 0, -5, 0, 4], [100, 52, 0, -4, 0, 2], [118, 48, 0, -4, 0, 2], [131, 40, -3, -2, 2, 2], [143, 52, 5, 3, -3, 0], [139, 68, 5, 3, -3, -2], [124, 80, 2, 8, 0, -4], [100, 81, 0, 16, 0, -6], [78, 78, 0, 22, 0, -8], [62, 80, -2, 12, 0, -5], [45, 78, -7, 2, 4, 0]],
    head: [[131, 34, -2, 0], [138, 25], [150, 24], [160, 30], [165, 38], [161, 46, 1, 1], [150, 50, 0, 2], [137, 47, -2, 2]],
    ears: [[[137, 29], [137, 13], [148, 25]]], earFar: [[149, 25], [157, 13], [159, 30]],
    legs: [[[123, 72, 8], [124, 92, 5], [123, 112, 4], [127, 117, 4], [131, 118, 3]], [[57, 74, 14], [67, 92, 7], [55, 102, 4.4], [56, 113, 4], [61, 117, 4], [66, 118, 3]]],
    farLegs: [[[113, 74, 7], [111, 93, 4.6], [109, 112, 3.8], [113, 117, 3.8], [117, 118, 2.8]], [[66, 76, 11], [78, 93, 6], [69, 103, 4], [71, 113, 3.8], [76, 117, 3.8], [80, 118, 2.8]]],
    tail: [[47, 58, 4.4], [33, 62, 4], [22, 52, 3.8], [21, 36, 3.4], [28, 26, 2.8]],
    eye: [155, 36], ribs: [94, 122, 57, 76], hip: [57, 55], legFat: 2, extras: ["M163 41 L176 39", "M163 43 L176 45"],
  },
  cheval: {
    body: [[37, 44, -3, -1, 3, 4], [47, 36, 0, -4, 0, 2], [66, 38, 0, -4, 0, 4], [88, 41, 0, -5, 0, 3], [110, 35, 0, -3, 0, -1], [128, 22, -3, -7, 2, 5], [147, 6, 0, -2, 0, 1], [157, 14], [148, 32, 4, 3, -4, -2], [139, 50, 4, 3, -3, -1], [130, 64, 3, 4, -1, -2], [108, 70, 0, 8, 0, -4], [82, 69, 0, 12, 0, -7], [62, 62, -1, 10, 0, -4], [40, 62, -5, 2, 5, 0]],
    head: [[146, 4], [156, 5], [164, 15], [174, 30], [177, 37], [173, 42], [167, 41], [158, 30, -1, 2], [149, 24, -1, 2], [143, 14]],
    ears: [[[147, 7], [148, -4], [154, 5]]],
    legs: [[[127, 56, 10], [128, 78, 5], [127, 96, 3.2], [128, 110, 3.6], [131, 116, 4.4]], [[49, 54, 14], [57, 73, 7.4], [47, 86, 4], [49, 104, 3], [50, 111, 3.4], [53, 116, 4.4]]],
    farLegs: [[[118, 58, 8], [116, 80, 4.6], [114, 97, 3], [114, 110, 3.4], [117, 116, 4]], [[58, 56, 11], [69, 74, 6.4], [61, 87, 3.6], [64, 104, 2.8], [65, 111, 3.2], [68, 116, 4]]],
    tail: [[38, 44, 3.6], [29, 54, 5], [26, 74, 5], [30, 92, 2]],
    eye: [160, 16], ribs: [80, 116, 46, 65], hip: [50, 42], legFat: 1.6,
    extras: ["M150 3 C138 6 126 16 116 30 C122 30 128 28 132 25 C138 20 146 14 150 3Z#mane"],
  },
  bovin: {
    body: [[34, 40, -4, -2, 2, 3], [48, 33, 0, -3, 0, -2], [70, 36, 0, -5, 0, 4], [94, 36, 0, -5, 0, 2], [116, 32, 0, -4, 0, 1], [133, 26, 0, -3, 0, 2], [148, 22], [152, 40, 2, 4, -1, -1], [148, 58, 3, 8, -3, -2], [137, 72, 3, 8, -2, -3], [110, 80, 0, 7, 0, -4], [82, 82, 0, 8, 0, -7], [60, 74, -1, 8, 0, -6], [36, 68, -5, 1, 6, 0]],
    head: [[146, 16], [155, 14], [164, 20], [175, 36], [177, 43], [172, 48], [164, 47], [153, 39, 0, 2], [146, 30]],
    ears: [[[147, 20], [136, 18], [133, 24], [146, 27]]],
    horns: [[[152, 15, 2.6], [150, 7, 2], [156, 1, 1]]],
    legs: [[[133, 64, 10], [132, 84, 5.6], [131, 104, 4], [133, 113, 4.6], [136, 117, 4]], [[47, 58, 15], [55, 80, 8], [46, 92, 4.6], [48, 106, 4], [49, 113, 4.6], [52, 117, 4]]],
    farLegs: [[[122, 68, 8], [120, 86, 5.2], [118, 104, 3.8], [120, 113, 4.4], [123, 117, 3.8]], [[57, 62, 12], [68, 82, 7], [60, 93, 4.2], [63, 106, 3.8], [64, 113, 4.4], [67, 117, 3.8]]],
    tail: [[35, 41, 3], [28, 52, 2.2], [27, 76, 2], [28, 88, 4], [27, 96, 1.6]],
    eye: [161, 26], ribs: [80, 118, 42, 74], hip: [48, 39], legFat: 1.6,
    extras: ["M55 68 C52 90 76 95 80 70Z#udder"],
  },
  porc: {
    body: [[31, 58, -4, 0, 4, 3], [42, 47, -2, -5, 2, 3], [64, 42, 0, -7, 0, 6], [90, 41, 0, -7, 0, 6], [114, 44, 0, -6, 0, 4], [131, 48, 0, -5, 0, 2], [146, 54, 2, -2, 0, 0], [148, 74, 3, 6, -2, -2], [134, 87, 3, 8, -1, -5], [108, 91, 0, 12, 0, -7], [80, 91, 0, 12, 0, -9], [56, 88, -2, 9, 0, -6], [34, 80, -6, 2, 7, -1]],
    head: [[140, 48, -2, -3], [151, 47], [160, 55], [174, 62], [177, 60], [180, 71], [175, 73], [164, 78, 0, 3], [150, 82, 0, 6], [140, 74, -2, 4]],
    ears: [[[145, 51], [143, 37], [156, 40], [161, 54], [153, 56]]],
    legs: [[[128, 82, 9], [128, 100, 5], [128, 113, 4.4], [131, 117, 4]], [[46, 74, 15], [53, 94, 7], [47, 105, 4.6], [48, 113, 4.4], [51, 117, 4]]],
    farLegs: [[[117, 84, 8], [115, 101, 4.6], [115, 113, 4.2], [118, 117, 3.8]], [[57, 78, 12], [66, 95, 6.4], [61, 106, 4.4], [63, 113, 4.2], [66, 117, 3.8]]],
    tail: [[32, 57, 1.8], [23, 52, 1.6], [20, 58, 1.5], [26, 61, 1.4], [25, 53, 1.2]],
    eye: [158, 60], ribs: [82, 118, 50, 82], hip: [44, 53], legFat: 1.8, extras: ["M177 62 L180 71"],
  },
  mouton: {
    body: [[37, 52, -3, -1, 3, 2], [48, 42, -1, -4, 0, 3], [70, 40, 0, -5, 0, 5], [94, 40, 0, -5, 0, 4], [116, 39, 0, -4, 0, 2], [131, 31, 0, -3, 2, 3], [145, 34, 3, 1, -3, 1], [146, 54, 4, 4, -4, -1], [134, 73, 3, 6, -2, -4], [108, 80, 0, 9, 0, -7], [80, 80, 0, 10, 0, -9], [58, 76, -2, 8, 0, -6], [38, 70, -5, 1, 5, -1]],
    head: [[140, 24], [149, 20], [158, 26], [168, 40], [168, 47], [161, 49], [150, 44, 0, 2], [141, 36]],
    ears: [[[145, 27], [134, 27], [131, 33], [143, 35]]],
    legs: [[[128, 68, 8], [128, 88, 4.4], [127, 106, 3.2], [128, 113, 3.6], [131, 117, 3.4]], [[50, 62, 13], [58, 82, 6.6], [50, 94, 3.8], [52, 107, 3.2], [53, 113, 3.6], [56, 117, 3.4]]],
    farLegs: [[[118, 70, 7], [116, 89, 4], [115, 106, 3], [116, 113, 3.4], [119, 117, 3.2]], [[60, 66, 10], [70, 84, 6], [63, 95, 3.6], [66, 107, 3], [67, 113, 3.4], [70, 117, 3.2]]],
    tail: [[38, 52, 3.6], [32, 60, 3.8], [31, 70, 2.8]],
    eye: [155, 31], ribs: [84, 116, 47, 72], hip: [49, 47], legFat: 1.4, wool: true,
  },
  chevre: {
    body: [[39, 47, -3, -1, 2, 3], [49, 39, 0, -4, 0, 0], [70, 42, 0, -5, 0, 4], [94, 42, 0, -5, 0, 3], [115, 38, 0, -4, 0, 1], [131, 24, -3, -3, 2, 3], [143, 28, 3, 2, -3, 0], [143, 48, 4, 4, -4, -1], [132, 70, 3, 6, -2, -4], [108, 78, 0, 9, 0, -7], [82, 79, 0, 10, 0, -9], [60, 73, -2, 8, 0, -6], [40, 66, -5, 1, 5, 0]],
    head: [[138, 15], [147, 13], [156, 19], [167, 32], [168, 39], [162, 42], [150, 37, 0, 2], [139, 28]],
    ears: [[[142, 20], [131, 25], [128, 32], [134, 33], [143, 27]]],
    horns: [[[146, 14, 2.6], [140, 4, 2.2], [129, -1, 1]]],
    legs: [[[127, 64, 8], [127, 86, 4.2], [126, 105, 3], [127, 113, 3.4], [130, 117, 3.2]], [[51, 58, 13], [59, 79, 6.4], [50, 92, 3.6], [52, 106, 3], [53, 113, 3.4], [56, 117, 3.2]]],
    farLegs: [[[117, 67, 7], [115, 87, 3.8], [113, 105, 2.8], [114, 113, 3.2], [117, 117, 3]], [[61, 63, 10], [71, 81, 5.6], [64, 93, 3.4], [67, 106, 2.8], [68, 113, 3.2], [71, 117, 3]]],
    tail: [[41, 46, 3], [34, 38, 2.6], [33, 31, 1.4]],
    eye: [153, 24], ribs: [82, 115, 48, 71], hip: [50, 44], legFat: 1.4, extras: ["M160 42 C160 48 158 53 155 56 C154 51 154 46 154 41Z#beard"],
  },
  lapin: {
    body: [[38, 88, -6, -1, 4, 1], [44, 66, -5, -5, 3, 5], [64, 52, -1, -8, 1, 8], [88, 53, 0, -7, 0, 7], [110, 60, 0, -5, 0, 5], [128, 62, 0, -3, 0, 3], [138, 70, 4, 1, -3, 0], [139, 86, 7, 5, -4, -1], [128, 104, 3, 5, -1, -4], [104, 111, 0, 4, 0, -7], [74, 113, 0, 3, 0, -4], [46, 109, -7, 1, 5, -2]],
    head: [[128, 58, -1, -1], [138, 48], [150, 48], [161, 58], [164, 68], [158, 76, 1, 2], [144, 80, 0, 5], [131, 73, -1, 4]],
    ears: [[[136, 53], [124, 32], [118, 14], [124, 11], [134, 26], [144, 49]]], earFar: [[144, 50], [138, 28], [136, 9], [142, 9], [147, 28], [150, 50]],
    legs: [[[127, 94, 8], [128, 107, 4.6], [130, 116, 3.8], [138, 117, 3.2]], [[66, 92, 20], [72, 110, 8], [66, 116, 4], [88, 116, 3.8], [94, 117, 3]]],
    farLegs: [[[116, 98, 6], [116, 109, 4.2], [118, 116, 3.6], [125, 117, 3]]],
    tail: [[42, 92, 9], [34, 90, 8.5], [30, 89, 6]],
    eye: [149, 60], ribs: [92, 122, 66, 96], hip: [58, 62], legFat: 1.6,
  },
};

const n1 = (x: number) => Math.round(x * 10) / 10;
const at = (p: P, f: number): [number, number] => {
  const g = Math.max(f, 0), m = Math.max(-f, 0);
  return [p[0] + g * (p[2] ?? 0) + m * (p[4] ?? 0), p[1] + g * (p[3] ?? 0) + m * (p[5] ?? 0)];
};
/** Courbe fermée passant par les points (Catmull-Rom). */
export function closed(pts: [number, number][], k = 6) {
  const N = pts.length;
  let d = `M${n1(pts[0][0])} ${n1(pts[0][1])}`;
  for (let i = 0; i < N; i++) {
    const a = pts[(i - 1 + N) % N], b = pts[i], c = pts[(i + 1) % N], e = pts[(i + 2) % N];
    d += `C${n1(b[0] + (c[0] - a[0]) / k)} ${n1(b[1] + (c[1] - a[1]) / k)} ${n1(c[0] - (e[0] - b[0]) / k)} ${n1(c[1] - (e[1] - b[1]) / k)} ${n1(c[0])} ${n1(c[1])}`;
  }
  return d + "Z";
}
/** Membre, queue ou corne : une ligne dont l'épaisseur varie. */
function limb(l: Limb, extra = 0) {
  const left: [number, number][] = [], right: [number, number][] = [];
  l.forEach(([x, y, w0], i) => {
    const w = w0 + (i < 2 ? extra : extra * 0.3);
    const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    left.push([x - (dy / L) * w, y + (dx / L) * w]);
    right.unshift([x + (dy / L) * w, y - (dx / L) * w]);
  });
  return closed([...left, ...right], 7);
}
/** Toison : petites boucles le long du contour. */
function fleece(pts: [number, number][]) {
  const base: [number, number][] = [];
  pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; const L = Math.hypot(q[0] - p[0], q[1] - p[1]); const c = Math.max(1, Math.round(L / 9)); for (let j = 0; j < c; j++) base.push([p[0] + ((q[0] - p[0]) * j) / c, p[1] + ((q[1] - p[1]) * j) / c]); });
  return `M${n1(base[0][0])} ${n1(base[0][1])}` + base.map((_, i) => { const q = base[(i + 1) % base.length]; return `A5.4 5.4 0 0 1 ${n1(q[0])} ${n1(q[1])}`; }).join("") + "Z";
}

export interface PlateShape { d: string; kind: "far" | "body" | "ear" | "dark" | "line" | "bone" | "fat" }
export function plateShapes(species: PlateSpecies, f: number): PlateShape[] {
  const m = MODELS[species];
  const lf = f * (m.legFat ?? 0);
  const out: PlateShape[] = [];
  const pts = m.body.map((p) => at(p, f));
  if (m.earFar) out.push({ d: closed(m.earFar.map((p) => at(p, f)), 9), kind: "far" });
  for (const l of m.farLegs) out.push({ d: limb(l, lf), kind: "far" });
  for (const x of m.extras ?? []) if (x.endsWith("#udder")) out.push({ d: x.split("#")[0], kind: "far" });
  out.push({ d: limb(m.tail), kind: "body" });
  for (const l of m.legs) out.push({ d: limb(l, lf), kind: "body" });
  for (const h of m.horns ?? []) out.push({ d: limb(h), kind: "body" });
  out.push({ d: m.wool ? fleece(pts) : closed(pts), kind: "body" });
  out.push({ d: closed(m.head.map((p) => at(p, f))), kind: "body" });
  for (const x of m.extras ?? []) if (/#(mane|beard)$/.test(x)) out.push({ d: x.split("#")[0], kind: "dark" });
  for (const e of m.ears) out.push({ d: closed(e.map((p) => at(p, f)), 9), kind: "ear" });
  for (const x of m.extras ?? []) if (!x.includes("#")) out.push({ d: x, kind: "line" });
  const [x0, x1, y0, y1] = m.ribs, [hx, hy] = m.hip;
  if (f < -0.3) {
    const c = f < -0.8 ? 6 : 4;
    for (let i = 0; i < c; i++) { const x = x0 + ((x1 - x0) * i) / (c - 1); out.push({ d: `M${n1(x)} ${y0 + 4}q-5 ${n1((y1 - y0) * 0.42)} 1 ${n1((y1 - y0) * (f < -0.8 ? 0.78 : 0.6))}`, kind: "bone" }); }
    out.push({ d: `M${hx - 5} ${hy + 8}q5 -8 12 -3`, kind: "bone" });
    if (f < -0.8) out.push({ d: `M${hx + 15} ${hy + 5}q9 3 18 2`, kind: "bone" }, { d: `M${x1 + 4} ${y0 + 2}q5 8 1 18`, kind: "bone" });
  }
  if (f > 0.3) {
    out.push({ d: `M${hx - 4} ${hy + 10}q9 6 19 0`, kind: "fat" }, { d: `M${x0 - 6} ${n1(y1 + 6 * f)}q${n1((x1 - x0) / 2)} ${n1(8 * f)} ${x1 - x0 + 4} 0`, kind: "fat" });
    if (f > 0.8) out.push({ d: `M${x1 + 4} ${y0 + 2}q8 6 8 15`, kind: "fat" }, { d: `M${hx - 8} ${hy + 20}q10 8 22 1`, kind: "fat" });
  }
  return out;
}
export const plateEye = (s: PlateSpecies) => MODELS[s].eye;

/** Espèce de planche d'après l'espèce de l'animal (rien : pas de planche). */
export function plateFor(species: string): PlateSpecies | undefined {
  const s = species.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/^(chat|felin)/.test(s)) return "chat";
  if (/^(chien|canin|chiot)/.test(s)) return "chien";
  if (/^(cheval|chevaux|poney|equide|equin|jument)/.test(s)) return "cheval";
  if (/^(bovin|vache|veau|taureau|zebu|genisse)/.test(s)) return "bovin";
  if (/^(porc|truie|verrat|cochons?$)/.test(s)) return "porc";
  if (/^(mouton|ovin|brebis|belier|agneau)/.test(s)) return "mouton";
  if (/^(caprin|chevre|bouc|chevreau)/.test(s)) return "chevre";
  if (/^lapin/.test(s)) return "lapin";
  return undefined;
}
/** Chien, chat et lapin : ce qu'on voit et ce qu'on palpe sur les côtes. Repères généraux, à confirmer par le vétérinaire. */
export const PLATE_SIGNS = [
  ["Côtes, dos et hanches se voient de loin", "Aucune graisse sous la main"],
  ["Côtes faciles à voir ou à sentir", "Hanches marquées, peu de graisse"],
  ["Côtes senties sans appuyer, non visibles", "Contours réguliers"],
  ["Il faut appuyer pour sentir les côtes", "Taille moins nette, dos arrondi"],
  ["Côtes impossibles à sentir", "Plis ou dépôts de graisse, ventre plein"],
];
