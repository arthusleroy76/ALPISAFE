# Vent autour du point haut et neige fraîche des scénarios (28/12/2026)

Lot 41 du questionnaire : doute sur le vent au sommet, et neige annoncée sans fourchette.

## Vent en atmosphère libre

- Point haut : le plus haut point de la trace qui a une altitude ; sans trace ou sans altitude, l'altitude du point de la prévision. La page `/fr/meteo` n'a pas de trace.
- Trois niveaux demandés : 850, 700, 600 hPa jusqu'à un point haut de 3 600 m, 700, 600, 500 hPa au-delà. Rien sous 1 500 m.
- À chaque heure, le niveau juste sous le point haut et le niveau juste au-dessus, avec leur hauteur réelle arrondie à 10 m, sans interpolation. Un niveau plus bas que le relief de la maille est écarté (`elevation=nan` sur la demande du vent).
- Deux demandes (ciel, puis vent), chacune de dix variables au plus. Une seule pour MétéoSuisse, qui ne sert pas ces niveaux : la note du modèle le dit.
- Les coordonnées envoyées restent celles du point choisi ; la trace ne sert qu'à choisir les niveaux.

## Neige fraîche

- Ajoutée au bloc « Écart entre les scénarios », même clic. Rafales et précipitations restent celles d'ICON-EU.
- Jour par jour, le premier modèle qui donne la journée entière : ICON-CH1, ICON-CH2, ICON-D2, ICON-EU. Le suivant n'est demandé que s'il manque un jour.
- Chaque jour nomme le modèle, sa maille et l'altitude moyenne de la maille. Extrêmes, puis extrêmes sans un dixième des scénarios de chaque côté (à partir de dix). Quand aucun ne donne de neige, c'est écrit en toutes lettres. Aucun pourcentage. Phrases reprises de l'avis montagne du 28/12.
- « No data is available » : modèle hors zone, on passe au suivant. Autre refus ou coupure : la neige le dit, les rafales restent affichées.

Coût en appels et couverture observée : `docs/sources-et-licences.md`, section Open-Meteo.

## Non fait

Isotherme 0 °C des scénarios, IFS (ICON-EU couvre les Pyrénées à une maille plus fine), neige du jour de la sortie dans la synthèse, température aux niveaux de pression.
