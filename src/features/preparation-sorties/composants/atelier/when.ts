/** Date et heure courtes. À part, pour qu'un écran qui n'affiche qu'une date ne charge pas la liste des sorties. */
export const when = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" });
