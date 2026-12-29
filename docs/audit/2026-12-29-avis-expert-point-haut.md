# Avis de l'expert montagne : heures et nuits au point haut (29/12/2026)

Complète `2026-12-28-avis-expert-dangers.md`. Avis d'un agent, pas d'une personne formée.

## 1. Jour montré (à corriger avant publication)
- Règle : le jour du passage estimé au point haut. Fourchette à cheval sur minuit : les deux jours, chacun daté, sans les fusionner. Sans passage estimé : le jour du départ. Le seuil de 18 h ne choisit plus le jour.
- Raison : avec un départ à 18 h et un passage à 20 h, l'orage, le vent et l'isotherme du soir manquent.
- Pas de source, jugement. Certitude forte.
- Textes : « Valeurs du {jour}, jour de ton passage estimé au point haut. » ; « Ton passage estimé tombe autour de minuit : voici le {J}, puis le {J+1}. » ; « Passage au point haut non estimé : valeurs du {jour de départ}. »
- Le jour dépend alors des vitesses, des pauses et de la trace : une copie gardée est signalée ancienne s'il change.

## 2. Nuit montrée (à corriger)
- Règle : de 18 h la veille du passage à 6 h le jour du passage, sans couper à l'heure de départ. Si la borne tardive du passage est avant 6 h, arrêt à cette borne. Sans passage estimé : 18 h à 6 h avant le jour du départ.
- Raison : un départ à 1 h ne montre aujourd'hui que 18 h à 1 h, sans un radoux ni des nuages arrivés avant le passage.
- Source : SLF, [neige mouillée](https://www.slf.ch/en/avalanche-bulletin-and-snow-situation/about-the-avalanche-bulletin/typical-avalanche-problems/wet-snow-avalanches/), page sans date. Les bornes 18 h et 6 h sont un choix, sans source.
- Textes : « De 18 h à {heure}, heure du lieu. » ; si coupée : « Arrêtée à ton passage estimé. »

## 3. Indice de refroidissement éolien (amélioration)
- Règle : garder le minimum sur 24 h et ajouter, si départ et retour sont estimés, le minimum pendant la sortie. Limité à la sortie, il cacherait le froid d'un retard.
- Pas de source, jugement. Certitude moyenne.
- Textes : « Le plus bas sur les 24 h, nuit comprise. » ; « Pendant ta sortie estimée ({h1} à {h2}) : {valeur} à {heure}. »

## 4. Orage et CAPE (textes à corriger)
- Règle : garder la réunion des heures et le CAPE le plus haut, en disant « points lus », jamais « trois altitudes ».
- Raison : un essai du 29/12/2026 (`dwd_icon_seamless`, mêmes coordonnées à 2000 et 5000 m, 96 h) donne les mêmes `weather_code` et `cape` ; seule la température change. Un seul essai, sans orage dedans.
- Sources : [Open-Meteo](https://open-meteo.com/en/docs), sans date ; [Météo-France](https://meteofrance.com/comprendre-la-meteo/orages/pourquoi-les-orages-sont-difficiles-prevoir), modifiée le 29/07/2026.
- Textes : « Le modèle prévoit un orage à {heures}, sur au moins un des points lus le long de ta trace. » ; « CAPE le plus haut des points lus : {valeur} à {heure}. » ; « L'orage et le CAPE ne sont pas recalculés pour l'altitude de chaque point. »

## 5. Trace partant hors zone de bulletin (à corriger vite)
- Règle : proposer le bulletin de chaque zone traversée, celle du point haut en premier, sans choisir selon le degré, et dire quelle partie n'est pas couverte.
- Source : SLF, [guide d'interprétation](https://www.slf.ch/files/user_upload/SLF/Lawinenbulletin_Schneesituation/Wissen_zum_Lawinenbulletin/Interpretationshilfe/Interpretationshilfe_EN.pdf), novembre 2025. Guide suisse, étendu à l'AINEVA par jugement.
- Texte : « Le départ de ta trace est hors des zones de bulletin. Plus haut, elle traverse : {zones}. Lis le bulletin de chacune. »
- Dans le code : `ConditionsStep.tsx` lit le bulletin au lieu choisi seulement ; `crossDay` (`donnees/track-terrain.ts`) n'interroge ni AINEVA ni Aran ; `bulletin.ts` garde un seul extrait par service.

Non vérifié : comportement d'AINEVA aux limites de zone, cas de Valteline refait.
