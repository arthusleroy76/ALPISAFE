# Météo en trois niveaux de lecture (18/12/2026)

Suite de la section « Météo : trois niveaux » de `docs/refonte/2026-12-18-preparation-carte-laterale-design.md`. Aucune source nouvelle : Open-Meteo, mêmes variables, mêmes licences, attribution gardée dans le niveau 1.

## Ce qui change à l'écran
- **À lire d'abord** (rien à ouvrir) : alertes en haut, jour affiché en toutes lettres avec le sélecteur « Jour », lieu, altitude retenue (et altitude du point haut de la trace à côté, sans correction), période, heure de la demande, source avec lien et licence, phénomènes écrits dans la prévision, extrêmes avec leur heure, limites, lien vers les bulletins d'avalanche.
- **À comparer** : frise du jour, une colonne par heure, chaque colonne un bouton radio natif dans un `fieldset`. Heures de la sortie et passages marqués par du texte et un trait, jamais par une couleur. L'heure choisie montre toutes ses valeurs et l'écart avec l'heure choisie juste avant, annoncé par `role="status"`.
- **À approfondir** : trois `<details>` fermés (tableau heure par heure, comparaison des modèles, modèles et mise à jour). Rien ne part avant le clic dans la comparaison.

## Règles
- Phénomène : code météo WMO à partir de 45 (précipitation, brouillard, orage), regroupé par plages d'heures contiguës de même code. Aucun seuil de vent, de froid ou de neige.
- Les extrêmes (température la plus basse, rafale la plus forte, isotherme 0 °C le plus bas et le plus haut) donnent leur heure ; les cumuls n'en ont pas. « non fourni » quand tout manque, le nombre d'heures sans donnée quand c'est partiel. Aucune couleur par valeur.
- Aucun phénomène : le dire pour ces heures, en précisant que ce n'est pas une absence de risque.
- Heures de la sortie : départ à arrivée estimés, seulement avec une date, une heure de départ valable, un seul jour et au moins un horaire (`outingWindow`). Sinon la journée entière est lue, et l'écran le dit.
- La date de la sortie choisit le jour. Hors de la prévision, aucune valeur n'est montrée jusqu'à ce que la personne choisisse un jour (option vide « Choisis un jour »). Le choix d'un jour ne vaut que pour la date avec laquelle il a été fait (`dayPick.date`).
- Une prévision d'un autre point, ou en cours de redemande, est repliée dans un `<details>` fermé nommé, jamais présentée comme la nouvelle.
- Valeur manquante : « n. f. » dans un cadre en pointillés, jamais un zéro ni une barre vide ; l'écart n'est pas calculé, et le texte dit pourquoi.

## Code
- `src/domain/weather/briefing.ts` : `phenomena`, `extremes`, `viewDay`, `outingWindow`, `outingHours`, `hourDeltas`, `weatherNotices`, `samePoint`.
- `weatherNotices({ step, shown, point, now, outingDate, passage }): { id, text }[]` : panne (`failed`), quota (`busy`), `stale`, `other-point`, `over`, `outside`, puis un `phenomenon-<heure>` par plage dans les heures de la sortie. Aucune alerte si rien n'a été demandé. Le niveau 1 affiche les alertes sans les `phenomenon-*`.
- `useWeather` garde le jour (`dayPick`) et l'heure (`hourPick`, avec l'heure précédente) : ils survivent à un changement d'onglet et sont communs à l'onglet Météo et à l'étape Conditions.
- Mise en page : requêtes de conteneur (`container: wx / inline-size`), faits et phénomènes côte à côte à partir de 40 rem de panneau.

## À faire relire par une personne qualifiée
Le résumé des phénomènes, les textes de limites, et la phrase « ce n'est pas une absence de risque ».
