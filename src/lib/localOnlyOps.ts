/**
 * Ops exécutées localement en mode connecté mais JAMAIS envoyées au serveur.
 * Ce sont des dérivations/compteurs automatiques : si elles avançaient la
 * version partagée, chaque poste forcerait tous les autres à recharger en
 * boucle (mesuré : 332 ops/heure pour le seul scan d'alertes).
 * Choix pour la version de test : pas d'envoi du tout — le scan d'alertes
 * est redérivé localement par chaque poste, le suivi d'annonces et le
 * marquage « lu » sont cosmétiques. Pour réactiver une op côté serveur,
 * retirer son nom de la liste (la persistance dédiée viendra avec le backend).
 *
 * Périmètre fonctionnel : en mode connecté comme en démo, seuls les droits du
 * rôle (matrice + réglages du DG) décident des modules visibles — il n'existe
 * plus de filtrage « MVP ». La console éditeur reste fermée aux cliniques
 * (cloison du module « plateforme » dans permissions.ts).
 */
export const LOCAL_ONLY_API_OPS = new Set<string>([
  "alertes.scanner",
  "annonces.suivi",
  "notifications.lire",
]);
