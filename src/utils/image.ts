/** Réduit une photo (max 1280 px, JPEG 0,72) pour la stocker sans saturer le navigateur. */
export function compressImage(file: File, max = 1280, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) return reject(new Error("Fichier non image."));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Lecture impossible."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Image illisible."));
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        const ctx = c.getContext("2d");
        if (!ctx) return resolve(String(reader.result));
        ctx.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Photo de profil ou de produit : recadrée au centre en carré (400 px, JPEG 0,75 ≈ 20–40 Ko),
 * pour des miniatures nettes partout sans remplir le stockage.
 */
export function squarePhoto(file: File, size = 400, quality = 0.75): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) return reject(new Error("Choisissez une image (photo, JPG, PNG)."));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Image illisible."));
    };
    img.onload = () => {
      const side = Math.min(img.width, img.height);
      const c = document.createElement("canvas");
      c.width = c.height = Math.min(size, side);
      const ctx = c.getContext("2d");
      if (!ctx) return reject(new Error("Traitement de l'image impossible."));
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", quality));
    };
    img.src = url;
  });
}

/**
 * Recadre au centre et redimensionne exactement au format demandé (ex. 1200 × 675 pour une pub 16:9),
 * pour un affichage net et léger partout.
 */
export function fitImage(file: File, width: number, height: number, quality = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) return reject(new Error("Choisissez une image (JPG, PNG, WebP)."));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Image illisible."));
    };
    img.onload = () => {
      const target = width / height;
      const src = img.width / img.height;
      const sw = src > target ? img.height * target : img.width;
      const sh = src > target ? img.height : img.width / target;
      // Pas d'agrandissement : une petite image reste à sa taille (au même format).
      const scale = Math.min(1, sw / width);
      const c = document.createElement("canvas");
      c.width = Math.round(width * scale);
      c.height = Math.round(height * scale);
      const ctx = c.getContext("2d");
      if (!ctx) return reject(new Error("Traitement de l'image impossible."));
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", quality));
    };
    img.src = url;
  });
}
