# Dessiner à la main dans « Préparer »

Date : 30/12/2026. Branche : `carte-trace/dessiner-dans-preparer`.

## Besoin

Le tracé à la main n'existait que dans l'ancienne carte (`/fr/carte/outils`). Il se fait aussi à l'étape Lieu et date de
`/fr/preparer`. L'ancienne carte ne change pas.

## Comportement

- « Dessiner un tracé » sous « Importer un GPX », et à côté de « Changer de lieu » quand le lieu est choisi sans trace.
- Pendant le dessin, le panneau du dessin remplace tout le contenu de l'étape. Un appui sur la carte pose un point ; le
  choix d'un lieu, la recherche dans la zone et le point du profil se taisent. Une croix marque le centre de la partie visible.
- Sous 768 px et sur la carte agrandie, une barre en bas de la carte porte le nombre de points, la distance, « Ajouter le
  centre », « Annuler le dernier » et « Terminer ». Les noms des points restent sous la carte.
- Terminer joint la trace. Un lieu choisi dans la recherche ou sur la carte est gardé ; sinon le premier point devient le lieu.
- La trace jointe est dite « tracé fait à la main, en lignes droites, pas un chemin vérifié », avec ou sans altitude ; la
  fiche le dit aussi.
- « Ajouter les altitudes du relief » et « Reprendre ce tracé » quand le tracé est encore repris point par point. La
  comparaison avec le relief ne s'affiche pas alors : elle ne lirait qu'aux points posés.
- Reprendre ou ajouter le relief renumérote les points. Une confirmation nomme ce qui part (points de passage ajoutés,
  nuits, départs, variante, point de demi-tour, points de décision) ; rien à perdre, pas de question.
- Le dessin en cours est tenu par le parcours, par sortie : il survit au changement d'étape, pas au rechargement.
- « Aller à » : « tracer » et « dessiner » mènent à « Préparer ».

## Limites

- Les pentes, l'orientation et l'horaire d'un tracé à la main se lisent le long des lignes droites, pas d'un chemin.
- Un lieu gardé peut être loin du tracé : météo et bulletins restent ceux du lieu.
- Aucune nouvelle source, aucune migration.

## Relecture et avis montagne (31/12/2026)

- La carte agrandie rend la page à la fin du dessin. Le reste de la page y est inerte : on n'abandonne qu'après « Réduire ».
- La question de remplacement cite tout ce qui part, et dit que les points de décision restent sans leur endroit.
- Ce qui serait perdu est revérifié après la lecture du relief ; s'il a changé, rien n'est appliqué et c'est dit.
- Sans son code (hors ligne), le dessin se quitte par « Abandonner » et l'étape reste là. Un appui donné avant
  l'arrivée du code attend ce chargement au lieu d'être perdu.
- Sans WebGL, ni « Dessiner un tracé » ni « Reprendre ce tracé ».
- « Terminer » et « Abandonner » sont au-dessus de la liste des points (ancienne carte inchangée).
- Repère d'un massif caché pendant le dessin ; autre repère gardé, sans son étiquette qui cacherait les points voisins :
  un appui dessus pose un point. Trace jointe cachée pendant sa reprise.
- Un tracé dessiné reste reconnu si un autre outil a changé la mise en forme de son fichier.
- Tracé dessiné : « lu sous des lignes droites » à Conditions, Relire et dans la synthèse ; avertissement de la route
  GPX non répété.
- Lieu qui n'est pas le premier point du tracé, sans seuil de distance : dit à Lieu et date, Météo et Conditions.
- Altitudes du relief jamais dites « du fichier » (synthèse, fiche, comparaison), itinéraires en ligne compris.
