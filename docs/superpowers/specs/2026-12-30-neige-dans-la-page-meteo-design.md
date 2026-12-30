# Hauteur de neige au sol sur la page Météo

Date : 30/12/2026. Branche `meteo/neige-dans-la-page`.

## Constat

La hauteur de neige au sol (mesures de stations et calcul de modèle) n'était visible que dans l'ancienne carte et dans l'étape Météo de Préparer, après « Voir par étage d'altitude ». La page `/fr/meteo` ne la donnait pas.

## Ce que montre le bloc

Un bloc replié « Hauteur de neige au sol », sous la section du jour et hors d'elle : une mesure n'est pas une donnée du jour choisi. Il apparaît une fois la prévision lue. Son code et ses textes se chargent à la première ouverture.

1. Une introduction : deux sources séparées, ni moyennées ni comparées ; la hauteur de neige ne permet pas de juger le danger d'avalanche ; lien vers `/fr/meteo/avalanche`.
2. **Mesure** : les stations et postes les plus proches du lieu (composant existant), au clic. Au-dessus des résultats : ce sont les dernières mesures, pas celles du jour choisi ; regarder altitude, distance et heure. Pour un massif, la recherche part de son centre et le texte le dit.
3. **Modèle** : au clic, la valeur au début et à la fin du jour choisi, avec l'altitude demandée, la position de la maille et sa distance au lieu, la date de la demande et la source (Open-Meteo, ICON du DWD, CC BY 4.0). Changer de jour ne redemande rien. Au-delà de trois heures, la réponse est signalée ancienne et peut être redemandée.

Une absence s'écrit (« n. f. », aucune station, source en panne, altitude inconnue). Un 0 du modèle s'écrit « 0 cm », avec le rappel qu'il ne dit pas qu'il n'y a pas de neige sur place.

## Une seule altitude

Le modèle n'est lu qu'à l'altitude du lieu, sans les deux étages au-dessus de l'ancienne carte. Trois colonnes feraient croire à un gradient de neige avec l'altitude, alors que la valeur est celle d'une maille de 2 à 13 km (avis de `mountain-expert`). L'altitude affichée est celle demandée pour le lieu, jamais présentée comme celle de la maille.

## Ce qui part, et quand

Rien ne part à l'ouverture du bloc. « Voir les mesures de stations proches » lit les relais `/api/neige/*` et le fichier de data.geo.admin.ch, comme ailleurs sur le site. « Voir la neige du modèle » envoie à Open-Meteo les coordonnées arrondies et l'altitude du lieu. Aucune nouvelle source, aucun changement de CSP. Changer de lieu vide les deux résultats.

## Ce qui n'est pas fait

- Pas de bloc tant que la prévision n'a pas été lue (elle donne l'altitude et le jour).
- Pas d'essai sur un vrai téléphone, Safari ou Firefox.
