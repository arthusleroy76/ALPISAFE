# La variante dans « Préparer »

Date : 31/12/2026. Branche : `sortie/variante-dans-preparer`.

## Besoin

Une variante ne se posait, ne se comparait et ne s'échangeait que dans l'ancienne carte (`/fr/carte/outils`). Tout se fait
aussi dans `/fr/preparer`. L'ancienne carte ne change pas.

## Comportement

- Étape Organisation : bloc replié « Variante », seulement avec une trace jointe. Son résumé dit « aucune » ou le nom.
- Ajout par fichier GPX, mêmes limites et erreurs que l'import. Une variante illisible est dite et peut être retirée.
- Étape Lieu et date, trace déjà jointe : « Choisir un itinéraire en ligne » remplace la trace ou s'ajoute en variante.
  Sans tracé, rien n'est posé. La trace et la sortie sont celles du clic : si elles changent pendant la lecture, rien n'est
  posé (des altitudes ajoutées ne comptent pas). Une demande dépassée par une autre ne touche plus à rien.
- Trait mixte sur les cartes de Préparer, avec une légende. À la pose, la carte de l'étape montre une fois les deux
  traces ; ensuite le cadrage reste celui de la trace principale. Une carte masquée à l'étape Organisation se rouvre alors,
  comme pour « Voir les pistes ». La variante se cache pendant un dessin à la main.
- La carte recadre quand la trace change, même sous le même nom de fichier.
- Tableau de comparaison de l'ancienne carte, sans classement. Heures de passage sur un jour seulement. Il dit que deux
  parcours différents ne se comparent pas, et, trace par trace, qu'une montée ou une descente absente laisse le retour non
  compté (règle existante de l'horaire). Ces phrases valent aussi pour l'ancienne carte et la fiche.
- « En faire ma trace principale » (l'ancienne carte garde « En faire le plan principal ») : lieu, date, groupe, notes et note du plan B ne bougent pas. Chaque trace garde sa
  cotation, ses points de passage, son demi-tour et ses points de décision (rangés sous l'empreinte de la trace).
- Changer ou retirer une variante demande avant quand quelque chose part avec elle, et le nomme : tracé dessiné à la
  main, points ajoutés, demi-tour, cotation, endroit des points de décision rangés sous cette trace.
- L'échange n'est annoncé que s'il a eu lieu. Deux fichiers choisis vite : le dernier l'emporte ; étape quittée pendant la
  lecture : rien n'est posé ni demandé.

## Ce qui ne suit pas l'échange

- **Nuits** : elles désignent des points de passage de la trace principale, et une variante n'a pas de place où les garder.
  L'échange les nomme, attend l'accord, puis les retire. Les points de passage restent. L'ancienne carte les laisse en
  place : elles peuvent y désigner un point de l'autre trace qui porte le même identifiant.
- **Heures de départ par jour** : elles valent pour les jours de la sortie, pas pour une trace ; elles restent.
- **Sortie faite ou compte rendu noté** : l'échange n'est pas proposé. Les heures « haut » et « retour » du compte rendu
  ne désignent aucune trace.

## Ce qui est à relire après un échange

- Repli : « La trace a changé depuis que tu as préparé le repli. », dès que l'empreinte de la base diffère, y compris
  quand seuls des déclencheurs ou une note sont écrits. Elle disparaît au retour à la première trace.
- Terrain lu sous la trace, zones de bulletin, valeurs au point haut : dites d'une autre trace par leurs blocs et par
  « Relire » (empreinte existante). La décision notée à « Relire » devient à revoir.
- Les coches « Validée » de Conditions, Organisation et Repli tombent : elles valaient pour l'autre trace.
- La prévision du lieu ne dépend pas de la trace.

## Données

Aucun champ ni source nouveaux. `variant.prep` n'est pas gardé quand le fichier seul le redonne : l'aller-retour rend la
sortie de départ, sauf les nuits et les coches.

## Deux fenêtres

Quand une fenêtre échange les traces et que l'autre saisit une cotation ou une heure limite pour l'ancienne principale,
la saisie suit cette trace, devenue variante (`merge.ts`, `keptForVariant`). Comme pour tout changement de trace, un point
de passage ajouté dans l'autre fenêtre sans demi-tour ne survit pas à la fusion.
