# Avis de l'expert montagne : horaire, retour et points de décision (29/12/2026)

Avis d'un agent, pas d'une personne formée. Lecture du code seulement.

## Bloque la publication
1. **Retour à la maison.** Ne le calculer que si la fin de la trace est à 500 m au plus du départ à vol d'oiseau et à 100 m d'altitude au plus. Une montée au refuge avec 50 m de descente donnait une heure de retour sans la redescente. Texte : « Retour à la maison non calculé : la trace ne finit pas près de son départ (distance ou altitude). » Jugement ; seuils de certitude moyenne.
2. **« Pars plus tôt, raccourcis, ou prévois de faire demi-tour avant ».** Dire le fait, sans conseil : « La durée la plus longue de l'horaire estimé atteint ou dépasse ta limite à ce point. » Partir plus tôt change la nuit, le regel et la neige. Vaut aussi sur la carte. Sources de contexte : [FFME, juillet 2021](https://www.ffme.fr/wp-content/uploads/2021/07/Juillet-2021-Securite-estivale.pdf) ; [CAS, Les Alpes 2020/03](https://www.sac-cas.ch/fr/les-alpes/en-alpinisme-savoir-faire-demi-tour-est-primordial-22151/).
3. **Limite « avant le départ ».** `checkTurnaround` la déclarait dès 12 h d'écart : un départ à 2 h avec une limite à 15 h perdait son alerte de dépassement. Ne la déclarer qu'au-delà de 18 h d'écart. Jugement ; seuil de certitude moyenne. Vaut aussi sur la carte.
4. **« Orage prévu et passage au point haut »** s'affichait aussi sans orage prévu ou sans donnée : « Orage et passage au point haut ».

## Améliorations
- Départ après la fin du crépuscule civil : « Départ noté après la fin du crépuscule civil ({heure}). » au lieu de comparer une arrivée du lendemain au soir de la veille. Lignes de soleil des deux jours gardées : « La durée la plus longue arrive un autre jour que le départ. Soleil ce jour-là : ».
- « Même la durée la plus longue est une estimation : tu peux mettre plus longtemps. L'heure limite reste la tienne. »
- « Retour à la maison estimé {quand}, avec la même durée de trajet qu'à l'aller. Ton temps réel peut être plus long. » [FFME, 12/2024](https://ffme.fr/wp-content/uploads/2024/12/Recommandations-de-securite-et-de-pratique-en-Ski-Alpinisme-Ski-de-randonnee.pdf) : informer un tiers avec un horaire estimé de retour.
- Dire la même limite près de « Arrivée estimée » quand la trace ne revient pas au départ.

Seuil de 500 m confirmé, avec l'altitude. Aucune règle FFCAM ou ENSA trouvée sur ces seuils.
