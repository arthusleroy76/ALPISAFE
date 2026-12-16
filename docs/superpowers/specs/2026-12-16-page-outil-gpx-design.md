# Page « Lire une trace GPX en montagne » (16/12/2026)

## Pourquoi
Deuxième ressource du sprint 7. Elle répond à la première intention de `seo-strategy.md` (« importer GPX carte montagne », « carte 3D Alpes IGN ») avec une page lisible sans JavaScript, alors que `/fr/carte` est une application qui ne dit presque rien au moteur ni à la personne qui arrive. Elle explique ce que l'outil fait déjà ; elle n'annonce rien qui n'existe pas.

## Ce que la personne voit
URL stable : `/fr/outils/gpx`. Page de texte statique, même gabarit que `/fr/climat/glaciers-suisses`.

1. Titre et introduction : importer une trace GPX et la lire sur une carte des Alpes en 2D et 3D, sans compte ; bouton vers l'import (`/fr/carte`, onglet Trace).
2. Ce qu'on lit d'une trace : uniquement les fonctions présentes dans le code, chacune vérifiée (profil synchronisé, distance et dénivelés, pentes, horaire estimé et sa méthode, météo aux heures de passage, variantes, étapes Préparer et fiche imprimable, « Ce qui a changé » près des glaciers suisses, gros fichiers lus à part).
3. Ce qui reste sur l'appareil, ce qui part (repris des textes de l'application : tuiles de carte, prévisions, aucune trace envoyée).
4. Formats et limites : extensions et éléments GPX acceptés, taille, ce qui est ignoré, ce que l'outil ne sait pas (état du terrain, danger, conditions du jour).
5. Liens : carte, Sources, Sécurité, page des glaciers suisses.

## Technique
- Textes dans `fr.ts`. Chaque affirmation renvoie à une fonction ou un texte existant de l'application ; aucune promesse de précision.
- Métadonnées distinctes, canonique, `BreadcrumbList` (Accueil → la page), entrée au sitemap, lien depuis l'accueil ou le pied de page selon le maillage existant.
- Pas de capture d'écran au premier lot (poids et maintenance) ; pas de `HowTo` en JSON-LD.

## Approches écartées
- Enrichir `/fr/carte` de texte : la page est une application plein écran, le texte y gênerait.
- Une page par fonction : pages minces.

## Hors champ
Captures, vidéo, traductions.
