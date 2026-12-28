import { MASSIFS } from "@/features/massifs/massifs";
import { massifPagePath } from "@/features/massifs/page";
import { prepHref, type PrepStepId } from "@/features/preparation-sorties/logique/parcours/prep";
import { frAllerA } from "@/shared/i18n/fr-aller-a";
import { toolPages } from "@/ui/layout/outils";

export const GROUPS = ["pages", "outils", "massifs", "sorties"] as const;
export type GroupId = (typeof GROUPS)[number];
export type Destination = { group: GroupId; href: string; title: string; words: string[]; main?: boolean };
export type Enabled = { weather: boolean; catalogue: boolean; refuges: boolean; accounts: boolean; conditions: boolean; radar: boolean; webcams: boolean };

const t = frAllerA;

const page = (href: string, group: GroupId = "pages", main = false): Destination => ({ group, href, title: t.pages[href].title!, words: t.pages[href].words, main });

/** La couche radar se choisit là, quand elle est allumée. */
function explorer(radar: boolean): Destination {
  const entry = page("/fr/carte/outils?onglet=explorer", "outils");
  return radar ? { ...entry, words: [...entry.words, "radar"] } : entry;
}

/** Tout ce qui ne dépend pas de l'appareil. Une destination éteinte par configuration n'y entre pas. */
export function destinations(enabled: Enabled): Destination[] {
  const { weather, catalogue, accounts, webcams } = enabled;
  return [
    page("/fr/carte", "pages", true),
    page("/fr/preparer", "pages", true),
    ...(weather ? [page("/fr/meteo", "pages", true), page("/fr/meteo/avalanche", "pages", true), page("/fr/meteo/retours")] : []),
    ...(weather && webcams ? [page("/fr/meteo/webcams")] : []),
    ...(catalogue ? [page("/fr/refuges", "pages", true)] : []),
    page("/fr/sorties", "pages", true),
    page("/fr/outils", "pages", true),
    page("/fr/observation"),
    page("/fr/massifs"),
    page("/fr/climat/glaciers-suisses"),
    page("/fr/hors-ligne"),
    ...(accounts ? [page("/fr/suivi"), page("/fr/compte")] : []),
    page("/fr/marketplace"),
    page("/fr/sources"),
    page("/fr/securite"),
    page("/fr/mentions-legales"),
    ...toolPages(enabled).map(({ path, label }): Destination => ({ group: "outils", href: path, title: label, words: t.pages[path]?.words ?? [] })),
    page("/fr/carte/outils", "outils"),
    explorer(enabled.radar),
    ...MASSIFS.map((massif): Destination => ({ group: "massifs", href: massifPagePath(massif), title: massif.name, words: [...t.massifWords, massif.countries] })),
  ];
}

/** Les sorties gardées, avec la même adresse que leur nom dans le carnet : la relecture une fois faite. Le titre seul sert à la recherche. */
export function outingDestinations(outings: { id: string; title: string; status?: string; prep?: { step: PrepStepId } | null }[]): Destination[] {
  return outings.map(({ id, title, status, prep }) => ({ group: "sorties", href: prepHref(status === "faite" ? "relire" : (prep?.step ?? "lieu"), id), title, words: [] }));
}
