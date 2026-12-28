/** Deux refuges fictifs, servis à la place du catalogue : les parcours des déclarations ne touchent à aucun refuge réel. */
import type { Page } from "@playwright/test";
import { packPoints } from "../../src/features/refuges/logique/catalogue/points";
import type { Structure } from "../../src/features/refuges/logique/catalogue/structure";

/** Jour de la machine, décalé : « AAAA-MM-JJ ». */
export const dayFrom = (offset: number) => new Date(Date.now() + offset * 86_400_000).toLocaleDateString("sv-SE");

export const FIRST = { id: "r000000000001", name: "Refuge Fictif des Essais" };
export const SECOND = { id: "r000000000002", name: "Cabane Inventée du Parcours" };
/** Ancienne adresse de la première fiche. */
export const OLD_ID = "r000000000009";

const structure = (id: string, name: string, lat: number, claims: Structure["claims"] = []): Structure => ({
  id, name, otherNames: [], category: "refuge", lat, lng: 6.5, altitude: 2000, countries: ["FR"], region: null, massif: null,
  references: [], claims, missingSince: null,
});

/** La première fiche dit « ouvert », pour voir une déclaration qui la contredit. */
const structures = () => [
  structure(FIRST.id, FIRST.name, 45.5, [{
    field: "ouverture", value: "ouvert", source: "osm", sourceDate: dayFrom(-2), collectedOn: dayFrom(-1), confirmedOn: dayFrom(-2),
    author: null, level: "declare", validDays: null,
  }]),
  structure(SECOND.id, SECOND.name, 45.6),
];

export async function fakeCatalogue(page: Page) {
  await page.route("**/data/refuges/**", (route) => {
    const file = new URL(route.request().url()).pathname.split("/").pop();
    if (file === "points.json") return route.fulfill({ json: packPoints(structures()) });
    if (file === "index.json") return route.fulfill({ json: { cells: { N45E006: 2 }, dataDate: dayFrom(-4), moved: { [OLD_ID]: FIRST.id } } });
    return route.fulfill({ json: { structures: structures() } });
  });
}
