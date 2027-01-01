# Les 14 derniers jours, d'après le modèle (lot 37)

28/12/2026. Phrases et refus repris de l'avis montagne du même jour.

## Ce qui s'affiche

- Bloc replié dans « À approfondir » de la météo, seulement quand la trace chargée donne des étages d'altitude. Rien ne part avant le clic.
- 14 jours, le jour en cours compris jusqu'à l'heure de la demande, aux bornes de jour du fuseau rendu par le service.
- Une altitude à la fois, choisie dans une liste. Une ligne de texte par jour : à 412 px, un tableau de 14 lignes et 7 colonnes demanderait un défilement horizontal.
- Par jour : neige, pluie (pluie et averses), mini, maxi, rafale la plus forte et sa direction, plus basse et plus haute isotherme 0 °C du jour.
- Au-dessus : dernière chute (jours consécutifs d'au moins 1 cm, seuil choisi par AlpiSafe), rafale pendant et depuis, nuits avec un minimum sous 0 °C du coucher au lever (calcul de `sortie/soleil.ts`).

## Données manquantes

- Une heure sans valeur est comptée et dite, jamais remplacée par zéro. Un jour sans aucune valeur d'un type l'écrit « non fournie ».
- Les heures attendues d'un jour sont celles de la date au lieu (23 ou 25 aux changements d'heure). Open-Meteo applique un seul décalage à toute la série : seules les 14 dernières dates sont gardées, et une date incomplète est dite comme les autres heures manquantes.
- Neige absente sur toute la série : la dernière chute n'est pas établie. Heures de neige absentes pendant la chute ou après : total dit partiel, « au moins ». Aucun jour de neige mais des heures absentes : constat dit partiel.
- Chute qui touche le premier jour lu, ou précédée d'un jour aux heures manquantes : « peut-être commencée avant ». Chute qui inclut aujourd'hui : « en cours ou partielle », avec l'heure de la demande.
- La ligne du jour porte l'heure de la demande ; quand la date a changé, le bloc propose de relire.
- Une nuit incomplète n'entre dans le compte que si une heure connue est déjà sous 0 °C ; sinon elle est dite non comptée. La nuit en cours est dite non comptée.

## Refusé

« Dégel », « regel », « qualité », tout seuil ou couleur sur le vent, toute conclusion sur la stabilité ou la neige au sol.

## Coût

3 appels Open-Meteo par demande au plus (voir `docs/sources-et-licences.md`).

## Dans « Préparer » (01/01/2027)

- Même bloc et mêmes phrases à l'étape Météo, en repli après « Heure par heure », dès que la trace donne des étages, même sans prévision lue.
- Rien n'est gardé avec la sortie, rien dans « Relire » ni hors ligne. Changer de jour ou lire la prévision garde le résultat ; une autre trace ou d'autres altitudes le retirent.
- Titre de la liste en `h3` dans « Préparer » (`h4` sur l'ancienne carte).
