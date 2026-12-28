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
| Jours, en liste | `Mo-Su`, `Fr-Su`, `Sa-Su`, `Sa,Su`, `Tu`, `PH`, `SH`, `PH -1 day` | tous les jours ; du vendredi au dimanche ; samedi et dimanche ; mardi ; jours fériés sur place ; vacances scolaires sur place ; veilles de jours fériés sur place |
| Heures, en liste | `09:00-17:30`, `10:00+`, `sunrise-sunset`, `24/7` | de 9 h à 17 h 30 ; de 10 h à 2 h le lendemain (fin qui n’est pas après le début) ; à partir de 10 h, heure de fin non précisée ; du lever au coucher du soleil ; à toute heure |
| Mot | `open` ; `off`, `closed` | rien, sauf « ouvert » ; fermé |
| Commentaire entre guillemets | `"nur im Sommer"` | précision de la source : « nur im Sommer », recopié dans sa langue ; vide, il est ignoré |

- Espaces en trop autour des tirets et « : » après les mois : acceptés.
- `00:00-24:00` à côté d'un mois seul ne s'écrit pas : selon la spécification, un mois sans heure est entier. Après des jours, il s'écrit « à toute heure » : entre d'autres règles, « samedi » seul se lisait comme une phrase inachevée. Seul, il s'écrit comme `24/7`.
- « Toute l'année » n'est dit que d'un `24/7` sans rien d'autre : avec un commentaire, seulement « à toute heure ».
- `PH` et `SH` dépendent du lieu : « sur place », pour qu'on ne les prenne pas pour les fériés de la personne qui lit. `Mo-Su` et `PH` dans la même liste : « tous les jours, jours fériés sur place compris ».
- « ouvert » n'est écrit que si la source écrit `open` sur une règle sans heures et que la valeur dit « fermé » ailleurs. Jamais ajouté à une règle sans mot.
- Les périodes déjà traduites avant ce lot gardent leur texte exact : une règle faite seulement de mois et de dates les énumère avec « ; ». Dès qu'elle a des jours, des heures, un mot ou un commentaire, ses listes se disent avec « et », et un intervalle de deux mois qui se suivent y devient deux mois (« janvier, février et avril », pas « de janvier à février et avril »).
- Un intervalle de deux jours qui se suivent (`Sa-Su`) s'écrit comme la liste (`Sa,Su`).
- Hors français : « Friday – Sunday », heures « 09:00–17:30 », parties d'une règle séparées par des virgules.

## Limite écrite sous la période

L'horaire ne dit pas ce qu'il vise : des valeurs de journée sont parfois des heures de bar ou de cuisine. Sous la période habituelle de la fiche (`limits.periodeHabituelle`, cinq langues) et sous « Ouverture déclarée » de Préparer : « La source ne dit pas si cela concerne les nuits, le gardien ou seulement le service en journée. »

## Ce qui reste tel quel

- Un commentaire seul, un texte libre, une valeur vide.
- Un repli `||`, une année, une semaine, Pâques, « deuxième samedi » (`Sa[2]`), `18:00+` après une heure de début, `May 01+`.
- Un jour à un seul bout (`May 15-Oct`), une date ou une heure impossible, `Jan-Jan`, `Jun 30-15`.
- Un « fermé » sans date ni jour à la suite d'une autre règle (`Jun 20-Sep 15; Off`) : la spécification lui fait tout fermer, ce que la personne ne voulait sans doute pas dire.

## Où

- `src/features/refuges/logique/opening-hours.ts` : lecture seule, sans langue. `opening.ts` garde le rapprochement des refuges.
- `src/shared/i18n/refuges/` : une seule écriture pour les cinq langues, avec les mots de chaque langue ; jours, mois et listes par `Intl`. Le bloc « Ouverture déclarée » de Préparer s'en sert aussi et montre toujours le texte d'origine dessous.
- Sur la fiche, une règle par ligne. En français, « 9 h 30 » et les guillemets ne se coupent pas en fin de ligne.
- `history.ts` compare les horaires lus : une écriture différente de la même chose n'est pas une valeur remplacée. Dans une règle, ni l'ordre d'une liste, ni `Mo-Su` à côté de dates, d'heures ou d'un « fermé », ni le mot `open` ne comptent ; `Mo-Su 00:00-24:00` vaut `24/7`. L'ordre des règles ne compte pas entre de simples périodes ; il compte dès qu'une règle a des jours, des heures, un « fermé » ou un commentaire.

Aucun changement de données : le catalogue publié garde le texte d'origine.

## Vérification

- Les 440 valeurs du catalogue relues une à une, texte d'origine et traduction côte à côte, par un relecteur qui n'a pas écrit le code.
- Budget de poids des pages inchangé.

Au 28/12/2026, sur les 625 fiches qui ont un horaire (444 valeurs différentes), 532 sont écrites en phrases (359 valeurs) et 93 restent telles quelles (85 valeurs).
