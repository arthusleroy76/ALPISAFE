# Synthèse de sortie : accès, routes, zones et sommaire (lot 30)

Date : 28 décembre 2026. Besoin de l'enquête : 84 % veulent les informations au même endroit, 71 % cherchent l'accès. Suite de `2026-12-21-synthese-de-la-sortie-design.md`.

## Ce qui est construit
- Trois rubriques repliées dans la synthèse : « Parkings et transports », « Routes et cols », « Zones protégées », avant « Débits et repère de gel », qui prend la même forme de titre dépliable.
- Elles montent les composants de l'onglet Sortie (`ParkingsSection`, `RoutesSection`, `ZonesSection`) avec les états gardés par la carte : une recherche faite d'un côté s'affiche de l'autre, sans nouvelle demande. Aucune source ajoutée, aucune demande avant le clic de chaque bloc, « Rassembler les infos » ne les lance pas.
- Résumé lisible sans ouvrir : « pas demandé », « demande en cours », « réponse le … à … », « réponse partielle le … », « échec », « aucune source lue pour ce secteur ». Jamais un nombre de résultats. Parkings et transports sont dits séparément. Un fichier de Bison Futé de plus de 6 h, non affiché, compte comme une source sans réponse. Calcul dans `logique/sortie/nearby.ts`.
- Le compte « rubriques non chargées » reste celui des rubriques d'origine.
- Sommaire en tête du corps ouvert (`nav` « Sommaire de la synthèse ») : un bouton par rubrique, avec son état. Le choix ouvre la rubrique repliée, donne le focus à son titre et fait défiler le panneau.

## Choix
- **Forme du sommaire** : grille de colonnes de 5,5 rem au moins, libellé court et état dessous, 44 px par cible. Mesuré : 176 px de haut à 412 et 768 px, 132 px à 1280 px. Une liste en colonne aurait pris près de 500 px ; une rangée à défilement horizontal cacherait la moitié des rubriques ; un sommaire replié demanderait un geste de plus.
- **Sous la barre des étapes** : `scroll-margin-top` de 4,5 rem, 8 rem sur téléphone (poignée du panneau et barre).
- **Ouverture gardée par la carte** : la synthèse et ses trois rubriques restent ouvertes après un détour par un autre onglet (avant, la synthèse se refermait).
- **« Voir sur la carte »** : aux étapes Équipe et Fiche, la carte masquée revient à côté du panneau et y reste. Sur téléphone, le panneau se replie ; « Revenir à la préparation » le remet à la même hauteur. Cette hauteur est aussi retenue pour les autres actions qui amènent la carte (avant, elle pouvait être périmée).
- **Ce qu'AlpiSafe ne sait pas** : la ligne « L'accès et les routes : fermetures, parkings, navettes » est remplacée par trois lignes tirées des limites des trois blocs (routes non lues, arrêtés et sites d'escalade et chasse, horaires, navettes, places libres).

## Limites
- Fiche imprimable : ni parkings, ni routes, ni zones, même après une recherche. Elle reprend seulement la nouvelle liste « Ce qu'AlpiSafe ne sait pas ».
- « Débits et repère de gel » n'a pas de résumé : ses réponses restent dans le bloc, et se perdent en changeant d'onglet, comme avant.
- Aucune vérification sur un téléphone réel ni avec un lecteur d'écran.
