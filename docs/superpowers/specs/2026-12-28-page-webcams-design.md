# Page des webcams dans Météo (28/12/2026)

## Problème

Dans « Aller à », « webcam » menait à `/fr/carte/outils?onglet=explorer`, la carte complète sortie du menu. La personne croyait tomber sur une ancienne version du site.

## Comportement

- `/fr/meteo/webcams`, quatrième catégorie de Météo. Le lieu est celui des autres catégories.
- Rien ne part avant le clic. Changer de lieu efface les résultats, et une réponse tardive de l'ancien lieu ne s'affiche pas.
- Pour un massif, les textes disent que la recherche part de son centre approximatif.
- « Aller à » mène à cette page, et « Lieux et couches » ne répond plus à « webcam ».
- Sans clé Windy (ou sans météo) : page introuvable, pas de catégorie, rien dans « Aller à » ni dans le sitemap. Les pages étant figées au build, poser la clé demande un nouveau déploiement.
- La carte complète ne change pas.

## Windy

Mêmes relais, mêmes limites et mêmes mentions que sur la carte. Les conditions notées dans `docs/sources-et-licences.md` ne limitent pas le nombre d'écrans. Le point déjà ouvert reste ouvert : faire confirmer avant l'ouverture publique que le relais n'est pas un « accès donné à des tiers ».
