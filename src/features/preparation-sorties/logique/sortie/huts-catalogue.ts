/** Ce qu'un lieu du catalogue laisse dans la sortie. À part de `huts.ts`, que beaucoup de pages chargent. */
import { factOf } from "@/features/refuges/logique/catalogue/sheet";
import type { Structure } from "@/features/refuges/logique/catalogue/structure";
import { refugeLabels } from "@/shared/i18n/fr-refuges-catalogue";
import type { NewHut } from "./huts";

const digits = (value: string | null | undefined) => (value && /^\d+$/.test(value) ? Number(value) : null);

export function catalogueHut(structure: Structure, today: string): NewHut {
  const { id, name, category, altitude, references } = structure;
  const refugesInfo = digits(references.find((reference) => reference.source === "refuges.info")?.ref);
  return {
    id,
    name: name ?? refugeLabels.unnamed(category),
    kind: refugeLabels.categories[category],
    altitude: altitude === null ? null : Math.round(altitude),
    places: digits(factOf(structure, "capacite", today).value),
    state: null,
    link: null,
    ...(refugesInfo !== null && { refugesInfo }),
  };
}
