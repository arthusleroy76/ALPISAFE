# Météo par étages d'altitude (conception du 21/12/2026)

Suite du questionnaire (`docs/analyse-questionnaire-2026-12.md`, B2 : 43 % citent la fiabilité de la météo en altitude comme difficulté ; réponses libres : isotherme, limite pluie-neige, orages, quantités). L'onglet Météo donnait une seule altitude par point. Cette vue montre, à la demande, trois étages d'altitude côte à côte.

## Ce qui a été lu et observé (21/12/2026)

- Doc Open-Meteo (`/en/docs`) : `elevation` = « l'altitude utilisée pour la correction statistique » (« statistical downscaling »), par défaut un relief à 90 m ; plusieurs coordonnées et plusieurs altitudes séparées par des virgules sont permises, la réponse devient une liste. `elevation=nan` coupe la correction. La doc ne dit **pas** quelles variables sont corrigées.
- Page tarifs (`/en/pricing`) : une demande = un appel, plus de 10 variables ou plus de 2 semaines = plusieurs appels ; **le décompte des demandes à plusieurs lieux n'est pas précisé**. Choix prudent : on compte 3 appels pour une demande à 3 lieux (6 variables, 7 jours).
- Demande réelle (point public de Chamonix, 21/12) enregistrée dans `tests/fixtures/network/open-meteo-etages-enregistre-2026-12-21.json`. Observé en refaisant la demande au même point avec trois altitudes (1035, 2500, 3800 m) : la température change avec l'altitude demandée (1,7 ; −7,6 ; −16,0 °C) ; **le service change de maille** entre 1035 et 2500 m (autre latitude et longitude renvoyées) ; entre 2500 et 3800 m, vent, précipitations, neige et isotherme sont **identiques** (même maille, aucune correction). L'isotherme 0 °C est donc propre à la maille choisie, pas commun aux étages (1260 m, 1960 m, 1960 m). La spec du lot supposait un isotherme commun : abandonné, il est affiché par étage, tel que rendu, avec cette explication.

## Choix

- **Avec trace** : étages tirés des points de la trace qui ont une altitude : point bas, point haut, et point d'altitude la plus proche de leur milieu (premier rencontré) si il est à au moins 50 m des deux. Écart bas-haut inférieur à 200 m : pas de vue par étages (« trace presque plate »). Aucune altitude : message.
- **Sans trace** : le point choisi à l'altitude du relief renvoyée par la prévision, puis +500 m et +1 000 m, mêmes coordonnées. Pas de trace = pas de relief propre à l'itinéraire, un pas fixe est simplement lisible.
- Une seule demande groupée : `latitude=a,b,c&longitude=…&elevation=e1,e2,e3`, 6 variables (température, vent, rafales, précipitations, neige, isotherme), modèle `dwd_icon_seamless` comme le reste de l'onglet, 7 jours. Coordonnées arrondies à 11 m comme ailleurs.
- **Envoi** : seulement au clic « Voir par étage d'altitude ». Avec trace, ce sont des points **de la trace** qui partent chez Open-Meteo, pas le point choisi : l'écran le dit avant le clic, avec les coordonnées arrondies.
- **Limite pluie-neige** : aucune variable du modèle dans cette demande ; AlpiSafe ne la déduit pas. L'écran montre la neige fraîche du modèle et l'isotherme, et dit que ce n'est pas une limite pluie-neige.
- **Limite dite à l'écran** : la correction d'altitude est statistique, la doc ne dit pas quelles variables elle touche, le service peut prendre une maille voisine, les valeurs ne sont pas celles d'une crête.
- **Fraîcheur** : heure de la demande affichée, prévision signalée à redemander après 3 h (même règle que l'onglet). L'heure des calculs est celle des modèles listés dans la prévision au-dessus (même assemblage ICON).
- **Écarts entre modèles au point haut** : au clic, `compareUrl` réutilisé avec l'altitude du point haut (4 modèles, ~2 appels). Par heure, écart = plus grand moins plus petit entre les modèles qui ont une valeur (au moins deux). Seuils d'affichage fixés par AlpiSafe, **pas des seuils météorologiques** : température 3 °C, rafales 20 km/h, précipitations 1 mm, neige 1 cm. Résultat : pour chaque grandeur, plus grand écart et nombre d'heures du jour au-dessus du seuil. Aucun modèle n'est désigné, rien n'est moyenné.
- **Réutilisation** : `src/domain/weather/levels.ts` exporte `traceLevels`, `groundLevels`, `levelsUrl`, `parseLevels`, `modelSpread`, sans dépendance à l'interface, pour la synthèse de la sortie.

## Coût en appels

Une vue par étages : 3 appels (décompte non publié, hypothèse prudente). Écarts entre modèles : ~2 appels. Au plus ~5 appels par point demandé, tous au clic.
