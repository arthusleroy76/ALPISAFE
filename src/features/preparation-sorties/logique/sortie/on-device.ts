/**
 * Ce qu'une sortie garde sur l'appareil seulement, parce que cela concerne des tiers : le proche à prévenir et les
 * réponses notées sur le groupe. Toute copie qui sort passe par `withoutPrivate`, toute version qui revient d'un
 * fichier ou du compte par `keepPrivate`. La liste des champs est `PREP_EXPORT`, dans `logique/secours/contact.ts`.
 */
import { withGroup } from "@/features/preparation-sorties/logique/groupe/group";
import { keepContact, withoutContact } from "@/features/preparation-sorties/logique/secours/contact";
import type { SavedOuting } from "./saved";

/** La sortie telle qu'elle peut quitter l'appareil. */
export const withoutPrivate = (outing: SavedOuting): SavedOuting => withoutContact(outing);

/** La version qui revient ne porte pas ces données : celles de l'appareil restent, pour les prénoms qu'elle garde. */
export function keepPrivate(incoming: SavedOuting, kept: SavedOuting | null | undefined): SavedOuting {
  const next = keepContact(incoming, kept);
  const here = kept?.prep?.group;
  return here ? withGroup(next, { ...incoming.prep?.group, ...here }) : next;
}
