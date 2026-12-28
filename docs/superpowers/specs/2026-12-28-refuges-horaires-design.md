# Refuges & Abris : horaires écrits en phrases

Date : 28/12/2026. Branche `itineraires-refuges/horaires-lisibles`.

## Constat

625 fiches ont un `opening_hours` venu d'OpenStreetMap. Seules les périodes de mois et de dates sont écrites en phrases : 440 valeurs (389 différentes) s'affichent dans le code d'OpenStreetMap, par exemple « Mo-Th off; Fr-Su, PH 07:00-18:00 ». Une soixantaine sont de simples phrases du contributeur, déjà lisibles.

## Principe

On traduit l'écriture, règle par règle et dans l'ordre. On n'interprète pas : ni état du jour, ni règles réunies, ni exception déduite. Une valeur est traduite en entier ou montrée telle quelle : une traduction partielle cacherait ce qui n'a pas été compris. La référence est la [spécification d'opening_hours](https://wiki.openstreetmap.org/wiki/Key:opening_hours/specification).

L'état « Ouverture » de la fiche reste « Inconnue » : un horaire habituel, même « fermé », ne dit pas ce qu'il en est aujourd'hui.

## Ce qui est lu

Une valeur est une suite de règles, séparées par « ; ». Une virgule commence aussi une règle quand la précédente a déjà des heures ou un mot « open », « off », « closed », et que la suite n'est pas une heure. Une règle a, dans cet ordre, chaque partie étant facultative mais pas toutes :

| Partie | Écritures lues | Français |
|---|---|---|
| Mois et dates, en liste | `Jun-Sep`, `Aug`, `Jun 15-Sep 15`, `Jun 15-30`, `Aug 10` | de juin à septembre ; août ; du 15 juin au 15 septembre ; du 15 au 30 juin ; 10 août |
| Jours, en liste | `Mo-Su`, `Fr-Su`, `Sa-Su`, `Sa,Su`, `Tu`, `PH`, `SH`, `PH -1 day` | tous les jours ; du vendredi au dimanche ; samedi et dimanche ; mardi ; jours fériés ; vacances scolaires ; veilles de jours fériés |
| Heures, en liste | `09:00-17:30`, `10:00+`, `sunrise-sunset`, `24/7` | de 9 h à 17 h 30 ; à partir de 10 h, heure de fin non précisée ; du lever au coucher du soleil ; à toute heure |
| Mot | `open` ; `off`, `closed` | rien ; fermé |
| Commentaire entre guillemets | `"nur im Sommer"` | recopié entre guillemets, dans sa langue |

- Espaces en trop autour des tirets et « : » après les mois : acceptés.
- `00:00-24:00` à côté d'un mois ou d'un jour ne s'écrit pas : selon la spécification, un jour sans heure est un jour entier. Seul, il s'écrit comme `24/7`.
- Les périodes déjà traduites avant ce lot gardent leur texte exact : une règle faite seulement de mois et de dates les énumère avec « ; ». Dès qu'elle a des jours, des heures, un « fermé » ou un commentaire, ses listes se disent avec « et ».
- Un intervalle de deux jours qui se suivent (`Sa-Su`) s'écrit comme la liste (`Sa,Su`).
- Hors français : « Friday – Sunday », heures « 09:00–17:30 », parties d'une règle séparées par des virgules.

## Ce qui reste tel quel

- Un commentaire seul, un texte libre, une valeur vide.
- Un repli `||`, une année, une semaine, Pâques, « deuxième samedi » (`Sa[2]`), `18:00+` après une heure de début, `May 01+`.
- Un jour à un seul bout (`May 15-Oct`), une date ou une heure impossible, `Jan-Jan`, `Jun 30-15`.
- Un « fermé » sans date ni jour à la suite d'une autre règle (`Jun 20-Sep 15; Off`) : la spécification lui fait tout fermer, ce que la personne ne voulait sans doute pas dire.

## Où

- `src/features/refuges/logique/opening-hours.ts` : lecture seule, sans langue. `opening.ts` garde le rapprochement des refuges.
- `src/shared/i18n/refuges/` : une seule écriture pour les cinq langues, avec les mots de chaque langue ; jours, mois et listes par `Intl`. Le bloc « Ouverture déclarée » de Préparer s'en sert aussi et montre toujours le texte d'origine dessous.
- `history.ts` compare les horaires lus : une écriture différente de la même chose n'est pas une valeur remplacée. L'ordre ne compte pas entre de simples périodes ; il compte dès qu'une règle a des jours, des heures, un « fermé » ou un commentaire.

Aucun changement de données : le catalogue publié garde le texte d'origine.

## Vérification

- Les 440 valeurs du catalogue relues une à une, texte d'origine et traduction côte à côte, par un relecteur qui n'a pas écrit le code.
- Budget de poids des pages inchangé.

Au 28/12/2026, sur les 625 fiches qui ont un horaire (444 valeurs différentes), 532 sont écrites en phrases (359 valeurs) et 93 restent telles quelles (85 valeurs).
