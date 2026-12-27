/**
 * Mots français du bloc « Déclaré par le refuge ». Les champs et leurs valeurs sont ceux de l'espace gardien.
 * Rien que des données : la page serveur passe au navigateur la langue affichée, et seulement si le réseau gardiens est allumé.
 */
import type { DeclaredField, Role } from "@/features/refuges/logique/declarations";
import { declaredFields } from "@/shared/i18n/fr-refuges-declarations";

export const fr = {
  /** Pour l'accord des nombres. */
  tag: "fr-FR",
  title: "Déclaré par le refuge",
  loading: "Lecture des déclarations…",
  failed: "Les déclarations du refuge n’ont pas pu être lues. Cela ne veut pas dire qu’il n’a rien déclaré.",
  outdated: "Les déclarations du refuge n’ont pas pu être relues : ce qui est affiché n’est peut-être plus à jour.",
  reload: "Recharger la page",
  read: "Déclarations lues.",
  none: "Le refuge n’a rien déclaré ici. Cela ne dit pas qu’il est ouvert ou fermé.",
  upcoming: "À venir",
  roles: { gardien: "Déclaré par le gardien", gestionnaire: "Déclaré par le gestionnaire", contributeur: "Déclaré par un contributeur" } as Record<Role, string>,
  confirmed: "Dernière confirmation : {date}",
  reconfirm: "À reconfirmer après le {date}",
  stale: "À actualiser",
  lastKnown: "Dernière information :",
  announced: "Annoncé du {start} au {end}, déclaré le {declared}, pas reconfirmé depuis",
  announcedDay: "Annoncé le {start}, déclaré le {declared}, pas reconfirmé depuis",
  announcedSince: "Annoncé du {start} au {end}, déclaré le {declared}, pas reconfirmé depuis le {confirmed}",
  announcedDaySince: "Annoncé le {start}, déclaré le {declared}, pas reconfirmé depuis le {confirmed}",
  announcedFrom: "Annoncé à partir du {start}, déclaré le {declared}, pas reconfirmé depuis",
  announcedFromSince: "Annoncé à partir du {start}, déclaré le {declared}, pas reconfirmé depuis le {confirmed}",
  from: "À partir du {start}",
  on: "Le {start}",
  between: "Du {start} au {end}",
  contradiction: "Ne concorde pas avec le bloc «\u00a0{block}\u00a0» de cette fiche, qui indique «\u00a0{value}\u00a0» ({source}). AlpiSafe ne tranche pas.",
  asWritten: "Texte du déclarant, tel qu’écrit.",
  places: { one: "{count} place", other: "{count} places" },
  /** Ce qu'une valeur ne dit pas, par champ puis par valeur : les mêmes phrases que dans l'espace gardien. */
  limits: {
    eau: { oui: declaredFields.eau.help! },
    espaceHiver: { disponible: declaredFields.espaceHiver.help! },
  } as Partial<Record<DeclaredField, Record<string, string>>>,
  fields: declaredFields as Record<DeclaredField, { label: string; values: Record<string, string> }>,
};

export type DeclaredWords = typeof fr;
