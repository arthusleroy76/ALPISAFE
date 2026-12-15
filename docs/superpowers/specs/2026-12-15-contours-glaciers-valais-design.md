# Contours de glaciers du Valais, avant/après (§7, premier prototype)

## But
Montrer sur la carte ce qui a changé depuis un topo ancien : le contour des glaciers valaisans en 1973 et en 2023, côte à côte, avec la source et ses limites. Premier prototype du §7 du prompt maître.

## Approche retenue (choisie par la personne le 15/12)
Contours préparés à l'avance pour le Valais seulement, rangés dans `public/data/climat/` et chargés au clic. Écartés : lecture à la demande par le serveur (zip de 31 Mo, service de plus) et simple lien vers le visualiseur de GLAMOS (ce n'est pas une fonction AlpiSafe).

## Données
- GLAMOS, Swiss Glacier Inventory 1973 (release 1976, doi.glamos.ch) et 2023 (release 2026, doi 10.18750/inventory.2023.r2026), CC BY 4.0. Citation : GLAMOS (2026), Swiss Glacier Inventory 2023.
- Découpe : rectangle 6,75 à 8,5 °E et 45,85 à 46,6 °N, passage de CH1903+ LV95 en WGS 84, simplification à 25 m, coordonnées à 4 décimales. Le résultat suit donc les glaciers de loin, pas au mètre : il n'est pas fait pour mesurer une surface.
- Le contour 1973 n'a pas de nom ; celui de 2023 porte nom, identifiant, année de prise de vue (2021 à 2024) et surface.
- Les glaciers côté italien du Mont-Rose ne sont pas dans l'inventaire suisse.

## Ce que voit la personne
Deux cases dans le panneau Couches : « Contours des glaciers en 1973 (Valais) » et « … en 2023 (Valais) ». Un seul contour par case, 1973 en vert tireté, 2023 en cyan : aucune des deux ne reprend les couleurs des pentes (jaune, orange, rouge, mauve), que 1973 en orange aurait imitées. Lisibles sur les deux fonds. Un texte sous les cases donne la source, la date de chaque contour, la limite de précision, et la phrase : un contour ne dit rien du passage praticable aujourd'hui. Le fichier n'est chargé qu'au premier clic.

## Hors périmètre
Éboulements PERMOS, tendances ou chiffres de recul, autres massifs, briefing « Ce qui a changé », photos d'archives.
