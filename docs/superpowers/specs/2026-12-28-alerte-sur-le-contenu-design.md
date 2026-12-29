# Alerte de bulletin : sur le contenu, pas sur la date (28/12/2026)

Lot 35 du questionnaire. Jusqu'ici, toute republication d'un bulletin SLF ou Euregio déclenchait une alerte, et le bulletin français n'était suivi que par son degré.

## Ce qui est comparé

Degré par côté d'altitude et par moment, sous-degré suisse, problèmes et leur période, orientations, altitudes, évolution dans la journée, amendement français, bulletin apparu là où il n'y en avait pas. Jamais les textes. Aucune règle publiée ne dit ce qui mérite une alerte : c'est un choix d'AlpiSafe (avis montagne du 28/12), dit à l'écran avec sa limite.

L'instantané garde ces champs (`digests`) par source, dans la même clé `alpisafe.suivi.v1`. Un suivi déjà enregistré n'en a pas : au premier passage, si la date de publication diffère, il dit une dernière fois « nouvelle publication », puis il compare le contenu. Les alertes anciennes encore non lues gardent leur phrase.

## Règle d'une alerte par jour

Elle reste, sauf pour une hausse de degré ou de sous-degré (niveau du jour de la sortie, ou un moment et une tranche d'altitude du bulletin, depuis « aucun degré » compris), qui passe tout de suite et n'est jamais cachée par la baisse de l'autre. L'alerte du jour encore non lue est alors remplacée.

## Republication sans changement

Aucune notification. Sous la sortie suivie : « degré, problèmes, orientations et altitudes lus sont les mêmes que dans le précédent. Le texte peut avoir changé. »

## Limites

- La comparaison porte sur le dernier bulletin reçu, quel que soit le jour qu'il couvre.
- Un bulletin qui disparaît puis revient identique ne déclenche rien.
