# Horaire par activité, jour et nuit (lot 36)

Valeurs, combinaisons et phrases : avis montagne du 28/12/2026. Pages lues ce jour-là.

## Règles
| Activité | Calcul | Affichage |
|---|---|---|
| Randonnée | Club alpin allemand (300 et 500 m/h, 4 km/h, plus long temps + moitié de l'autre) et swisstopo (400 et 800 m/h, 4 km/h, addition), par montée et par descente | « entre la plus courte et la plus longue » |
| Ski de randonnée | Montée : règle d'hiver du Club alpin allemand (300 à 400 m/h, 4 à 5 km/h). Descente : tiers du temps qu'il faudrait pour la remonter | fourchette |
| Alpinisme, escalade, via ferrata, activité non dite | Règle de marche seule | une valeur |
| Vitesses changées par la personne | Ses trois vitesses remplacent toute règle | une valeur |

- swisstopo n'est pas une borne haute : plus court que l'autre quand c'est raide, plus long quand c'est long et plat.
- Ski : « le temps qu'il faudrait pour la remonter » égale le tiers de la montée sur un aller-retour. Pour une traversée ou un départ en remontée, c'est une adaptation d'AlpiSafe, dite à l'écran.
- Raquettes et cascade de glace : pas d'activité de ce nom dans `ACTIVITIES`, donc rien.
- Pauses et manipulations : champ saisi, rien d'estimé.
- « Vitesses changées » : l'une des trois diffère des valeurs de départ (4, 300, 500). Les sorties enregistrées gardent le même format ; celles restées aux valeurs de départ suivent maintenant leur activité.

## Qui lit l'horaire
| Lecteur | Choix |
|---|---|
| Horaire (atelier) | Marche, montée, descente, pauses séparées ; arrivée entre deux heures |
| Points de passage, étapes, variante, fiche | Les deux durées |
| Heure limite de demi-tour | La plus longue ; rien n'est dit quand elle tombe avant. L'heure reste celle que la personne fixe |
| Parkings (marche d'approche) | Inchangé : règle de marche, à pied |
| Relire, synthèse, programme, briefing, suivi | Ne lisent aucune durée : inchangés |

## Relecture du 28/12/2026
- Durée d'une étape : chaque règle est cumulée puis soustraite à elle-même ; la plus courte et la plus longue ensuite. Deux cumuls pris dans des règles différentes pouvaient donner « entre 2 h et 1 h 40 ».
- Météo aux heures de passage : même horaire que la sortie, durée la plus longue.
- Trace à sens unique : « Aucune descente (ou montée) dans cette trace : le retour n'est pas compté. », près de l'arrivée.
- Sorties d'avant ce lot : pas reconnaissables sans changer le format (la date d'enregistrement change à chaque sauvegarde) ; le changement est daté dans « Méthode et vitesses ».

## Lever, coucher, crépuscule
Équations solaires de la NOAA (https://gml.noaa.gov/grad/solcalc/calcdetails.html), sur l'appareil, donc sans réseau. Centre du Soleil à 0,833° sous l'horizon pour le lever et le coucher, 6° pour la fin du crépuscule civil. Horizon plat, dit à l'écran.

- Contrôle : valeurs de l'US Naval Observatory (https://aa.usno.navy.mil/data/api) pour Chamonix les 28/12/2026, 21/06, 27/03, 28/03 et 31/10/2027, à deux minutes près (`outing-soleil.test.ts`). La recherche donnait 8 h 13 et 16 h 54 (Open-Meteo), l'observatoire 8 h 14 et 16 h 55.
- Point : l'arrivée de la journée. Raid : une ligne par jour ; sans les nuits choisies, aucune arrivée n'est comparée.
- Fuseau : `Europe/Paris` dans les emprises Alpes, Pyrénées, Corse, Massif central, Vosges et Jura (une seule heure légale), quel que soit le réglage du téléphone. Ailleurs, l'heure de l'appareil, et c'est écrit ; à plus de 3 h de la longitude, aucune heure. Les heures saisies sont celles du lieu.
- Arrivée avant le coucher : rien n'est ajouté.
- Affiché sous l'horaire et dans la fiche. Pas sur « Relire », qui n'a pas d'horaire.
