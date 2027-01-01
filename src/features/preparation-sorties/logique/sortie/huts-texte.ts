/** Ce qui sert à montrer les lieux notés : lignes, liens, sources et licences. */
import { fr } from "@/shared/i18n/fr";
import { notedPlaceTexts } from "@/shared/i18n/fr-lieux-notes";
import { providers } from "@/shared/providers";
import { formatElevation } from "@/shared/trace/format";
import type { KeptHut } from "./huts";

export const HUTS_LICENCE = "https://creativecommons.org/licenses/by-sa/2.0/deed.fr";
export const HUTS_ODBL = "https://opendatacommons.org/licenses/odbl/1-0/";

const keptDay = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export const keptOnText = (hut: KeptHut) => fr.refuges.keptDay(keptDay.format(new Date(`${hut.keptOn}T00:00:00Z`)));

/** Les faits, sans jamais dire « ouvert » : un état absent reste inconnu. Le catalogue ne donne pas la situation du jour. */
export function describeHut(hut: KeptHut): string {
  const facts = [hut.kind, hut.altitude === null ? fr.refuges.noAltitude : formatElevation(hut.altitude), fr.refuges.places(hut.places)];
  if (typeof hut.id === "number") facts.push(hut.state ? fr.refuges.state(hut.state) : fr.refuges.noState);
  return facts.join(" · ");
}

/** La fiche d'un lieu : son adresse se construit d'après l'identifiant. Catalogue coupé, la page répond 404. */
export function hutLink(hut: KeptHut): { href: string; label: string } | null {
  if (typeof hut.id === "string") return providers.catalogue.enabled ? { href: `/fr/refuges?fiche=${hut.id}`, label: notedPlaceTexts.sheetLink } : null;
  return hut.link ? { href: hut.link, label: fr.refuges.link } : null;
}

/** Les sources présentes dans la liste : chacune n'est créditée que si elle y est. */
export const hutSources = (list: KeptHut[]) => ({
  refuges: list.some((hut) => typeof hut.id === "number"),
  catalogue: list.some((hut) => typeof hut.id === "string"),
});
