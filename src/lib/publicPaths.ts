/**
 * Routes publiques : s'ouvrent sans session, sans appel à l'API, sans
 * chargement de l'état de la clinique et sans porte PIN hors ligne.
 * /inscription est le formulaire de pré-inscription (lien ou QR code) ;
 * le préfixe de locale (fr/, en/…) est toléré bien que masqué.
 */
export const PUBLIC_PATHS = /^\/(?:[a-z]{2}\/)?inscription(?:\/|$)/;

export const isPublicPath = (pathname: string): boolean => PUBLIC_PATHS.test(pathname);
