/** Export CSV côté navigateur (séparateur « ; » compatible tableurs fr-FR, BOM UTF-8). */
export function exportCsv(filename: string, headers: string[], rows: (string | number | null | undefined)[][]) {
  const esc = (v: string | number | null | undefined) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = "\uFEFF" + [headers, ...rows].map((r) => r.map(esc).join(";")).join("\r\n");
  downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), filename.endsWith(".csv") ? filename : `${filename}.csv`);
}

type DownloadsApi = { save: (r: { filename: string; data: Blob }) => Promise<unknown> };
type ClaudeHost = { claude?: { use?: (name: string) => Promise<unknown> } };
/** Extensions que la page publiée sur claude.ai peut proposer au téléchargement. */
const HOST_EXT = /\.(csv|txt|json|md|pdf|xlsx|docx|zip|html|svg|png|jpe?g)$/i;

/**
 * Télécharge un fichier. Dans la page publiée sur claude.ai, passe par la capacité « downloads »
 * (le visiteur confirme) ; ailleurs, lien de téléchargement classique.
 */
export function downloadBlob(blob: Blob, filename: string) {
  const host = (window as unknown as ClaudeHost).claude;
  if (host?.use && HOST_EXT.test(filename)) {
    void host
      .use("downloads")
      .then((d) => (d ? (d as DownloadsApi).save({ filename, data: blob }) : directDownload(blob, filename)))
      .catch((e: { code?: string }) => {
        if (e?.code !== "declined") directDownload(blob, filename);
      });
    return;
  }
  directDownload(blob, filename);
}

function directDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadText(filename: string, text: string, mime = "text/plain") {
  downloadBlob(new Blob([text], { type: `${mime};charset=utf-8` }), filename);
}

/** Impression (le navigateur propose aussi « Enregistrer au format PDF »). */
export function printPage() {
  window.print();
}
