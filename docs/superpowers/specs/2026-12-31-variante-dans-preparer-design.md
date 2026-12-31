# La variante dans « Préparer »

Date : 31/12/2026. Branche : `sortie/variante-dans-preparer`.

## Besoin

Une variante ne se posait, ne se comparait et ne s'échangeait que dans l'ancienne carte (`/fr/carte/outils`). Tout se fait
aussi dans `/fr/preparer`. L'ancienne carte ne change pas.

## Comportement

- Étape Organisation : bloc replié « Variante », seulement avec une trace jointe. Son résumé dit « aucune » ou le nom.
- Ajout par fichier GPX, mêmes limites et erreurs que l'import. Une variante illisible est dite et peut être retirée.
- Étape Lieu et date, trace déjà jointe : « Un itinéraire choisi » remplace la trace ou devient la variante. Sans tracé,
  rien n'est posé. Trace ou sortie changée pendant la lecture : rien n'est posé.
- Trait mixte sur les cartes de Préparer, avec une légende. Le cadrage reste celui de la trace principale. Elle se cache
  pendant un dessin à la main.
- Tableau de comparaison de l'ancienne carte, sans classement. Heures de passage sur un jour seulement.
- « En faire le plan principal » : lieu, date, groupe, notes et note du plan B ne bougent pas. Chaque trace garde sa
  cotation, ses points de passage, son demi-tour et ses points de décision (rangés sous l'empreinte de la trace).
- Changer ou retirer une variante demande avant quand elle porte un point ajouté, un demi-tour ou une cotation.

## Ce qui ne suit pas l'échange

- **Nuits** : elles désignent des points de passage de la trace principale, et une variante n'a pas de place où les garder.
  L'échange les nomme, attend l'accord, puis les retire. Les points de passage restent. L'ancienne carte les laisse en
  place : elles peuvent y désigner un point de l'autre trace qui porte le même identifiant.
- **Heures de départ par jour** : elles valent pour les jours de la sortie, pas pour une trace ; elles restent.
- **Sortie faite ou compte rendu noté** : l'échange n'est pas proposé. Les heures « haut » et « retour » du compte rendu
  ne désignent aucune trace.

## Ce qui est à relire après un échange

- Repli : « La trace a changé » quand une heure limite ou un point de décision est noté (raison existante).
- Terrain lu sous la trace, zones de bulletin, valeurs au point haut : dites d'une autre trace par leurs blocs et par
  « Relire » (empreinte existante). La décision notée à « Relire » devient à revoir.
- La coche « Validée » de Conditions ne tombe pas : son empreinte ne contient pas la trace.
- La prévision du lieu ne dépend pas de la trace.

## Données

Aucun champ ni source nouveaux. `variant.prep` n'est pas gardé quand le fichier seul le redonne : l'aller-retour rend la
sortie de départ (hors nuits).
