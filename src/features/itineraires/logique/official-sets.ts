/** Ce qu'il faut citer pour chaque jeu de sentiers publics, et le sens de sa date. Tout se lit dans le numéro d'AlpiSafe. */

/** Le numéro d'AlpiSafe porte la source dans sa centaine de millions, et le parc dans son million. */
export const SPAN = 100_000_000;
export const PACA_PARK_NAMES = ["PNR Queyras", "PNR Verdon", "PNR Préalpes d'Azur", "PNR Baronnies provençales"];

const OUVERTE = { name: "Licence Ouverte 2.0", url: "https://www.etalab.gouv.fr/wp-content/uploads/2017/04/ETALAB-Licence-Ouverte-v2.0.pdf" };

export const SETS = [
  {
    key: "paca",
    label: "Chemins des Parcs",
    licence: OUVERTE,
    attribution: (id: number) => `Parcs naturels régionaux de Provence-Alpes-Côte d'Azur, Chemins des Parcs, ${PACA_PARK_NAMES[Math.floor((id % SPAN) / 1_000_000) - 1] ?? ""}`,
    dated: (date: string) => `Fiche datée du ${date}`,
    dateNote: "",
  },
  {
    key: "hg",
    label: "PDIPR de la Haute-Garonne",
    licence: OUVERTE,
    attribution: () => "Conseil départemental de la Haute-Garonne, Direction de la transition écologique",
    dated: (date: string) => `Jeu mis à jour le ${date}`,
    dateNote: "La date est celle de la dernière mise à jour du jeu entier par le Département, pas d’une révision de cet itinéraire.",
  },
  {
    key: "nav",
    label: "GR 11 en Navarre",
    licence: { name: "CC BY 4.0", url: "https://creativecommons.org/licenses/by/4.0/" },
    attribution: () => "Fuente de los datos: SITNA – Gobierno de Navarra. Información geográfica propiedad del Gobierno de Navarra. Información proporcionada por la Federación Navarra de Deportes de Montaña y Escalada",
    dated: (date: string) => `Couche datée du ${date}`,
    dateNote: "La date est la même pour toutes les étapes : c’est celle de la couche, pas d’une révision de cette étape.",
  },
] as const;

export const setOf = (id: number) => SETS[Math.floor(id / SPAN) - 1];

/** Un crédit par jeu (par parc pour Chemins des Parcs) présent dans une liste, avec sa licence. */
export function officialCredits(routes: Array<{ source: string; id: number }>): Array<{ text: string; licence: { name: string; url: string } }> {
  const found = new Map<string, { name: string; url: string }>();
  for (const { source, id } of routes) {
    const set = source === "off" ? setOf(id) : undefined;
    if (set) found.set(set.attribution(id), set.licence);
  }
  return [...found].map(([text, licence]) => ({ text, licence }));
}
