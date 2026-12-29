# Le groupe face à la course (lot 68, 29/12/2026)

Spécification : section 3 de `docs/audit/2026-12-28-avis-expert-dangers.md` (10 règles, critères, liste « à ne pas demander »). Page du CAS « Safety when mountaineering » relue le 29/12/2026 : elle dit toujours « The ideal size is 2 to 6 people ».

## Où

Étape Organisation, sous « Le groupe » : un bloc replié, chargé à la première ouverture (`composants/groupe/`, `logique/groupe/`, `src/shared/i18n/fr-groupe.ts`).

## Données

`prep.group`, une entrée par prénom : plus grand dénivelé des 3 derniers mois, altitude atteinte, cotation (avec son référentiel), terrain exposé, piolet et crampons, encordement, secours en crevasse, entraînement DVA, rôles (trace, corde, alerte). Tout est facultatif, absent veut dire « non renseigné ». Lecteur défensif, `SAVED_VERSION` reste à 1. Aucune donnée de santé ni de fatigue : la question se pose de vive voix.

Retirer un prénom efface ses réponses. Un prénom ajouté ensuite, même identique, part de zéro. « Refaire la sortie » ne les reprend pas.

## Mise en regard

Des faits de la course et des manques en nombres (« 2 sur 3 sans rien de noté »), puis ce qui est noté, dans l'ordre du groupe. Ni moyenne, ni score, ni tri, ni phrase positive.

- Encordement et entraînement au secours en crevasse : quand un glacier est croisé (`glacierCrossing`). Lecture incomplète : dit, avec le lien vers l'étape.
- DVA : à ski sans condition de terrain ni de trace (SLF et partenaires, *Caution Avalanches!*) ; ailleurs, avec les passages à 30° lus sous la trace.
- Piolet et crampons : passages à 30° ou plus, hors escalade et via ferrata, sans filtre de neige ni de saison (choix éditorial).
- Terrain exposé : escalade, via ferrata, alpinisme, et randonnée T4 à T6 de l'échelle CAS (saisie ou lue sur camptocamp).
- Cotations : celles de la fiche camptocamp sont montrées avec le nom de leur échelle, « à vérifier ». Aucune échelle n'est convertie ; une réponse n'est dite « non comparée » que face à une cotation saisie dans un autre référentiel.
- Rôles : la trace et l'alerte sont dites quand personne n'est noté. « Apporter la corde » ne manque qu'en alpinisme, escalade, via ferrata, sur un glacier croisé, et à ski ou sans activité quand le glacier n'est pas connu.
- Effectif : nombre de prénoms, « compte-toi en plus » ; jamais « tu pars seul ». La phrase du CAS n'est citée qu'en alpinisme et en randonnée.

« Relire » : tant qu'aucune réponse n'est notée, une phrase dans « Pas évalué ». Ensuite une ligne dans « À vérifier », en nombres, sans prénom.

Corrections du 29/12 d'après `docs/audit/2026-12-29-avis-expert-groupe-compte-rendu.md` (avis d'un agent, pas d'une personne formée).

## Confidentialité

`logique/sortie/on-device.ts` est la seule porte, partagée avec le proche à prévenir : `withoutPrivate` pour tout ce qui sort (copie des sorties, préparation donnée, compte), `keepPrivate` pour tout ce qui revient (fichier, compte). Le lien du programme, l'agenda, le GPX et la fiche sont construits champ par champ et ne lisent pas `prep.group` ; des tests le vérifient.

## Limites

- Les réponses ne sont pas dans la copie des sorties : changer d'appareil les perd.
- La feuille « Relire » imprimée porte les nombres ; dans un groupe d'une personne, ils la désignent.

## Côté matériel (29/12/2026)

**Qui porte quoi.** `Item.holders`, facultatif : absent, la ligne est à « personne de noté ». Un prénom retiré est enlevé des lignes (`withGroup`, et `keepHolders` sur l'ancienne carte). Les modèles et « Refaire la sortie » ne reprennent pas les porteurs. Deux fenêtres : la case et chaque porteur sont fusionnés séparément.

Ce qui sort de l'appareil suit la règle des prénoms du groupe :

| Sortie | Porteurs |
|---|---|
| Copie des sorties, compte | partent, avec les prénoms |
| Préparation donnée, lien du programme | non : lignes seules |
| Fiche | prénoms sur demande, sinon « Personne 1 » |

**Rappel.** Lignes de la section 5 de `docs/audit/2026-12-28-avis-expert-dangers.md`, puis corrections de `docs/audit/2026-12-29-avis-expert-materiel.md` (avis d'un agent). DVA, pelle et sonde ont des identifiants neufs. Aucune portée quand la source n'en dit rien (boussole, altimètre, sifflet, couteau, corde de glacier).

| Glacier sous la trace | Rappel (alpinisme, ski, randonnée, raquettes, sans activité) |
|---|---|
| lu | lignes de glacier et de crevasse, « matériel de cordée pour le reste » à la place de la corde du groupe, lien vers le mémento de La Chamoniarde |
| lecture complète, rien croisé | lignes non ajoutées : les contours datent et ne disent rien de la neige |
| pas lu ou incomplet (toujours ainsi sur l'ancienne carte) | lignes non ajoutées : cela ne veut pas dire qu'il n'y en a pas |

**Cases du rappel.** Une seule clé, `alpisafe.rappel-checklist` : `{ outing, ticked }`. Une autre sortie part de cases vides ; cocher dans une autre remplace les cases de la précédente. Sur l'ancienne carte, une sortie pas encore enregistrée est nommée par l'empreinte de sa trace. L'ancien format (liste seule) ne coche rien.

**Matériel daté.** `Gear.since` et `Gear.checked`, sur l'appareil. Date et ancienneté seulement, aucune durée de vie, renvoi à la notice.

**Relire.** Lignes non cochées, lignes sans porteur si un porteur est noté, DVA non déclaré à ski ou avec des passages à 30°. Aucun prénom. « Pas évalué » dit en permanence « AlpiSafe ne le vérifie pas » : la ligne « À vérifier » qui disparaît ne doit pas se lire comme une validation.
