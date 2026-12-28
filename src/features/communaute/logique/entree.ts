/** Ce que les écrans d'entrée embarquent : le témoin du carnet et l'adresse du formulaire. Rien d'autre. */

/** Nombre d'observations, lu sans ouvrir la base ni charger le rappel. */
export const CARNET_WITNESS = "alpisafe:carnet";

/** Le point voyage dans le fragment : il n'atteint jamais le serveur. */
export const observationHref = (point?: { lat: number; lng: number } | null) =>
  point ? `/fr/observation#${point.lat.toFixed(3)},${point.lng.toFixed(3)}` : "/fr/observation";
