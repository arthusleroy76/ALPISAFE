# Météo au point haut et bulletins gardés partout (lot 66)

Constat (audit du 28/12/2026) : pour la Rosablanche (3 336 m), l'étape Météo montrait la prévision du modèle à 1 756 m, et un bulletin AINEVA ou du Val d'Aran n'était gardé nulle part. Seuils et phrases : avis montagne du 28/12/2026.

## Étape Météo
- Trace avec altitudes (au moins 200 m d'écart) : bloc « Au point haut de ta trace ». L'écart entre l'altitude de la prévision du lieu et le point haut y est écrit avant et après la lecture.
- « Lire la prévision » lance aussi la demande groupée des étages (`planLevels`, `levelsUrl`, `parseLevels`, sans second calcul). Les points de la trace qui partent sont écrits sous le bouton.
- Vue heure par heure : le composant `AltitudeLevels`, qui reçoit la réponse déjà lue.
- Trace sans altitude ou presque plate : rien de plus n'est demandé ; le bloc le dit avec l'altitude à laquelle vaut la prévision.

## Valeurs
Revues le 29/12/2026 d'après `docs/audit/2026-12-29-avis-expert-point-haut.md` (avis d'un agent, pas d'une personne formée).

**Jour montré** : celui du passage estimé au point haut ; les deux jours, datés et séparés, quand la fourchette est à cheval sur minuit ; le jour du départ sans passage estimé. La phrase au-dessus des valeurs dit lequel des trois cas s'applique. Un second jour hors de la prévision est montré avec ses 24 heures manquantes.

| Valeur | Règle |
|---|---|
| Indice de refroidissement éolien | Formule d'Environnement Canada, air à 0 °C au plus et vent moyen d'au moins 5 km/h, jamais les rafales. Sans unité. Le plus bas sur les 24 h, nuit comprise. Quand départ et retour sont estimés, aussi le plus bas au point haut entre les heures pleines qui les encadrent. Rien pour une sortie de plusieurs jours. Ni humidité ni soleil |
| Rafale, isotherme 0 °C, température | Extrêmes du jour, avec l'heure pour la rafale |
| Nuit d'avant | De 18 h la veille du passage à 6 h, au point haut, sans coupure à l'heure de départ ; arrêtée à la borne tardive du passage si elle tombe avant 6 h, et l'écran le dit. À cheval sur minuit : la nuit qui précède cette borne tardive. Sans passage estimé : 18 h à 6 h avant le jour du départ. Bornes 18 h et 6 h : un choix, sans source. Suivie de « Ce n'est pas une observation du regel. Vérifie la surface sur place. » |
| Orage | Codes 95, 96, 97, 99 sur les points lus le long de la trace ; CAPE le plus haut des points lus. Ni l'un ni l'autre n'est recalculé pour l'altitude de chaque point (essai du 29/12/2026, un seul, sans orage). Passage estimé au point haut à côté ; lien vers MeteoAlarm |

Les jours d'une sortie de plusieurs jours qui ne sont pas couverts sont nommés. Si l'horaire (vitesse, pause, départ, trace, activité) déplace le jour montré, la copie est périmée. S'il ne déplace que la nuit ou les heures de sortie, la copie reste montrée et le dit.

Une valeur absente s'écrit « non fourni » ; les heures manquantes sont comptées pour chaque valeur, à côté d'elle. « Hors du domaine » ne se dit que si température et vent sont connus à toutes les heures. Une copie de plus de trois heures est signalée à l'étape Météo, dans Relire (écran et papier) et parmi les points à revoir. Sans étage haut, rien n'est montré. Aucun seuil d'appréciation, aucune conclusion.

## Gardé avec la sortie
`Prep.top`, facultatif : heure de lecture, lieu, empreinte de la trace, jour, valeurs. Gardé tel quel à la relecture de la sortie, puis relu champ par champ là où il s’affiche (`readTop`, `logique/parcours/weather-top.ts`) : le lecteur ne pèse pas sur la carte, dont le budget est à 600 Ko. Calculs dans `weather-top-values.ts`. Périmé si le lieu, la trace, la date ou le jour du passage changent : plus montré, et « Relire » demande de relire. Une panne laisse la dernière copie avec son heure. `SAVED_VERSION` reste 1.

## Bulletins
`aineva` (Europe/Rome) et `aran` (Europe/Madrid) rejoignent `BULLETIN_SERVICES`. L'administration productrice est citée pour AINEVA. La synthèse de l'atelier lit les mêmes réponses que la section de bulletin, et ne demande AINEVA ou Aran que si le départ de la trace est dans leurs contours.

## Bulletin de chaque zone traversée (29/12/2026)
Point 5 de l'avis : `docs/audit/2026-12-29-avis-expert-point-haut.md`. Aucune source nouvelle.

**Lecture** : au clic sur « Lire le terrain de la trace », avec une date (`donnees/track-terrain.ts`, rangement dans `donnees/bulletin-zones.ts`). Rien de plus au chargement. Les points de la trace, tous les 250 m, plus le point haut, sont rangés sur l'appareil : massifs de Météo-France d'abord, puis micro-régions EAWS d'AINEVA et du Val d'Aran, puis de l'Euregio, enfin SLF (l'esquisse du site propose, les zones de sa réponse tranchent). AINEVA est demandé région par région traversée. Un service coupé ne fait pas de zone.

**Zone** : un massif pour Météo-France, un bulletin publié pour les autres ; sans bulletin reçu, la région ou le pays. Quand deux bulletins couvrent un même point, celui qui vaut à midi le jour de la sortie est pris, seul.

**Affiché** (Conditions, Relire, papier) : la zone du point haut d'abord, puis l'ordre de la trace ; longueur de trace dans la zone ; degré tel que publié et validité ; lien officiel ; longueur sans bulletin branché ; phrase du départ hors zone. « Aucun bulletin » (le service répond sans rien), « expiré » et « n'a pas répondu » sont trois phrases distinctes, différentes de « hors zone ». Aucun classement par degré, aucun degré de la sortie. La synthèse de l'atelier et les fiches de dangers citent chaque zone en une phrase. Au lieu choisi sans bulletin, l'étape dit ce que la trace traverse, ou qu'elle peut entrer dans une zone tant que le terrain n'est pas lu.

**Gardé** : `Prep.zones`, facultatif, une entrée par service et zone, à côté de `bulletins` inchangé ; `SAVED_VERSION` reste 1. Relu défensivement (`readZones`, `logique/parcours/zones.ts`), fusionné entrée par entrée. Une nouvelle lecture remplace l'ancienne ; un service en panne n'efface pas ce qui avait été lu chez lui pour la même trace et le même jour. Une autre trace ou une autre date : montrée et dite ancienne. La longueur hors zone est rangée avec le terrain (`relief.bulletin.area`). Sans trace, rien ne change.

**Limites** : limites de zone à environ 250 m près ; le croisement des orientations avec le bulletin ne connaît toujours ni AINEVA ni le Val d'Aran ; les contours des micro-régions ne couvrent pas les fonds de vallée partout.

**Essai réel du 29/12/2026** (trace fictive de 46,15 ; 9,87 à 46,35 ; 9,90) : le point 46,15 ; 9,87 n'est dans aucune micro-région. AINEVA répond pour IT-25, bulletin publié le 28/12 et valable le 29/12 : degré 1 sous 2200 m et 3 au-dessus sur la zone du point haut, neige soufflée et couches fragiles persistantes, 17,3 km de trace sur 22,4.

## Corrections après relecture et essai réel (Rosablanche à ski, 30/12/2026)

- La fiche « Avalanche de plaque » donne, pour chaque zone, les problèmes publiés avec leurs altitudes et orientations, tels quels. Les pentes les plus dangereuses de Météo-France, données pour le massif entier, sont dites à part. Rien n'est repris d'un bulletin expiré.
- Les fiches « plaque » et « corniche » donnent les rafales au point haut quand elles sont lues et encore valables. Sans aucune valeur là-haut, la prévision du lieu reste.
- « Relire », « À vérifier » : une seule ligne vers Conditions quand un bulletin lu ne couvre pas le jour, a expiré ou n'a pas répondu. Une zone lue pour une autre trace garde sa propre ligne.
- Sous 50 m, la longueur dans une zone s'écrit « au point haut seulement » (zone du point haut) ou « moins de 50 m », jamais « 0 m ».
- La décision « avant ce changement » tient compte des bulletins de zone et du terrain lu. Elle compare le contenu : une relecture identique, avec une autre heure de lecture, ne la marque pas.
- Synthèse : « Chargé » demande au moins un bulletin à jour. Zones expirées ou lues ailleurs : « Périmé ». Toutes en panne ou sans bulletin : aucune donnée.
- « Terrain de la trace » : une panne AINEVA ou Val d'Aran est dite « sans réponse ».
- Sortie de plusieurs jours : aucune heure de passage au point haut (l'horaire estimé ne découpe pas un séjour). La copie (`basis: "sejour"`) garde chaque jour que la prévision couvre, sans en désigner un ; les jours au-delà sont dits non couverts.
- Une zone sans bulletin ou en panne porte l'heure de sa lecture.
