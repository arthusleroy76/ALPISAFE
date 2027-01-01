# La météo aux heures de passage dans « Préparer » (1/1/2027)

Étape Météo, sous les valeurs du point haut : pour chaque point de passage, l'heure estimée et la prévision sur la plage de
passage. Mêmes lignes dans Relire, hors ligne et sur papier. Aucune demande réseau de plus : la réponse des étages
d'altitude est relue. Règles et phrases : avis montagne du 1/1/2027 (avis d'un agent, pas d'une personne formée).

Sources lues le 1/1/2027 : https://open-meteo.com/en/docs/dwd-api et https://open-meteo.com/en/docs (pluie, neige et
rafales portent sur l'heure écoulée ; la température est ajustée à l'altitude demandée).

## Règles

Passage entre a (tôt) et b (tard), au pas de 5 minutes de l'horaire.

- Température et vent moyen : instants de l'heure pleine avant a à l'heure pleine après b.
- Précipitations, neige, rafales et code d'orage, donnés pour l'heure écoulée : de une heure après la première heure
  pleine jusqu'à la dernière, au moins une heure.
- Sur la plage : température du minimum au maximum ; vent et rafales les plus forts ; précipitations et neige, le plus
  fort cumul en une heure, jamais une somme ; orage dès qu'une heure porte un code 95, 96, 97 ou 99 (96 et 99 : grêle).
- Étage lu : le plus proche en altitude parmi les points bas, milieu et haut de la trace ; à égalité, le plus haut.
  Aucune interpolation ni correction. Point sans altitude : aucune valeur.
- Plage hors de la prévision, même en partie : aucune valeur. Heures sans valeur comptées à côté de chacune.
- Plusieurs jours : chaque jour part de son départ noté, durées comptées depuis le début de l'étape, règle par règle. Une
  nuit donne deux lignes. Départ non noté : aucune heure pour ce jour. Sans une nuit entre chaque jour : aucune heure.
- Les durées sont des durées écoulées : la nuit d'un changement d'heure, les heures affichées sautent avec la montre.
  « Passage estimé au point haut » ajoute les durées à l'heure notée et peut alors différer d'une heure pour un départ
  d'avant 2 h ou 3 h.

## Choix d'AlpiSafe, sans source

- Écart de plus de 300 m entre le point et l'étage lu : température non montrée, précipitations sans la neige. Vent,
  rafales et orage restent montrés.
- Distance à vol d'oiseau écrite dès 2 km.
- Au-delà de 78 h après la lecture, la phrase « lointain » (d'après l'interpolation aux trois heures d'ICON au-delà de
  cette échéance) : une fois au-dessus de la liste si toutes les lignes sont concernées, sinon sur chacune.
- 100 lignes au plus (les points de passage n'ont pas de limite à eux) ; l'arrivée reste montrée et le reste est compté.

## Gardé avec la sortie

`prep.top.passages`, facultatif : signature, fuseau, date, jours, lignes. La signature couvre la date, le nombre de jours,
les départs, l'horaire (allure, pause), l'activité, la place des points de passage et les nuits ; la trace, le lieu et le
jour sont déjà couverts par la copie du point haut. Un nom changé ne périme rien : le nom courant est affiché.

Signature différente : « à relire », aucune valeur. Copie d'avant ce lot : le bloc demande de relire la prévision. Une
ligne abîmée (valeur, trou ou étage absent) : rien n'est montré. À l'étape Météo, tant que la réponse est en mémoire, le
calcul suit la sortie et dit de relire pour garder les heures. La fusion entre deux fenêtres, l'export et la copie dans le
compte portent `prep.top` entier.

## Code

- `logique/parcours/passages-stored.ts` : signature, lecture de la copie, phrases. Chargé par la page hors ligne.
- `logique/parcours/weather-passages.ts` : calcul (horaire, trace, prévision). Chargé avec l'étape Météo seulement.
- `composants/relecture/Passages.tsx` : le bloc, placé dans `TopValues` avant les limites et la source.
- Poids : des textes que la page hors ligne n'affiche pas ont quitté `fr.ts` (`fr-routes-recherche.ts`,
  `fr-meteo-point.ts`, `fr-prepare-etapes.ts`), sans changer.

## Pas fait

- La fiche HTML téléchargeable ne porte pas ces lignes (elle ne porte pas non plus les valeurs du point haut).
- « Orage à 15 h » du bloc du point haut porte en fait sur 14 h à 15 h (`weather-top-values.ts`) : signalé, non changé.
