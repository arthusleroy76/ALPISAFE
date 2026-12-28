# Synthèse de sortie : accès, routes, zones et sommaire (lot 30)

Date : 28 décembre 2026. Besoin de l'enquête : 84 % veulent les informations au même endroit, 71 % cherchent l'accès. Suite de `2026-12-21-synthese-de-la-sortie-design.md`.

## Ce qui est construit
- Trois rubriques repliées dans la synthèse : « Parkings et transports », « Routes et cols », « Zones protégées », avant « Débits et repère de gel », qui prend la même forme de titre dépliable.
- Elles montent les composants de l'onglet Sortie (`ParkingsSection`, `RoutesSection`, `ZonesSection`) avec les états gardés par la carte : une recherche faite d'un côté s'affiche de l'autre, sans nouvelle demande. Aucune source ajoutée, aucune demande avant le clic de chaque bloc, « Rassembler les infos » ne les lance pas.
- Résumé lisible sans ouvrir : « pas demandé », « demande en cours », « réponse le … à … », « réponse partielle le … », « échec », « aucune source lue pour ce secteur ». Jamais un nombre de résultats. Parkings et transports sont dits séparément. Calcul dans `logique/sortie/nearby.ts`.
- « Réponse le … » seulement si tout ce qui devait être lu l'a été. « Réponse partielle » dans ces cas : source en panne, liste de l'IGN coupée, fichier de Bison Futé de plus de 6 h, zone touchée mais non affichée, source du secteur coupée par configuration.
- Fichier de Bison Futé de 2 à 6 h : « …, fichier ancien ».
- Départ (routes) ou trace (zones) hors des territoires lus, ou à moins de 2 km d'un pays non lu : « réponse le …, France seulement ». Le territoire vient des limites administratives déjà dans le dépôt (Natural Earth, `zonesAt`), chargées après une première recherche, sur 30 points de la trace au plus. `isInIgnCoverage` a été écarté : son contour simplifié place Vielha en France et Gavarnie dehors. Tant que les limites ne sont pas lues : « réponse partielle ».
- Le compte « rubriques non chargées » reste celui des rubriques d'origine. Sans rubrique en attente, le titre replié dit « infos à rassembler : demandées », et ne parle pas des rubriques à la demande.
- Sommaire en tête du corps ouvert (`nav` « Sommaire de la synthèse ») : un bouton par rubrique, avec son état. Le choix ouvre la rubrique repliée, donne le focus à son titre et fait défiler le panneau.

## Choix
- **Forme du sommaire** : grille de colonnes de 5,5 rem au moins, libellé court et état dessous, 44 px par cible. Mesuré : 176 px de haut à 412 et 768 px, 132 px à 1280 px. Une liste en colonne aurait pris près de 500 px ; une rangée à défilement horizontal cacherait la moitié des rubriques ; un sommaire replié demanderait un geste de plus.
- **Sous la barre des étapes** : `scroll-margin-top` de 4,5 rem, 8 rem sur téléphone (poignée du panneau et barre).
- **Ouverture gardée par la carte** : la synthèse et ses trois rubriques restent ouvertes après un détour par un autre onglet (avant, la synthèse se refermait).
- **« Voir sur la carte »** : aux étapes Équipe et Fiche, la carte masquée revient à côté du panneau et y reste. Sur téléphone, le panneau se replie ; « Revenir à la préparation » le remet à la même hauteur. Cette hauteur est aussi retenue pour les autres actions qui amènent la carte (avant, elle pouvait être périmée).
- **Ce qu'AlpiSafe ne sait pas** : phrases relues par `mountain-expert` le 28/12/2026 (routes, accès en hiver, équipements obligatoires, décisions locales, zones hors des couches lues, transports, neige sur l'itinéraire). Règles d'équipement lues à cette date : service-public.gouv.fr (actualité A14389), oesterreich.gv.at (page Seite.063100), ch.ch ; Italie non vérifiée. Aucune date n'est écrite à l'écran.

## Limites
- Fiche imprimable : ni parkings, ni routes, ni zones, même après une recherche. Elle le dit sous la note de la synthèse, et reprend la liste « Ce qu'AlpiSafe ne sait pas ».
- Une trace qui passe une frontière entre deux des 30 points regardés peut ne pas être repérée.
- « Débits et repère de gel » n'a pas de résumé : ses réponses restent dans le bloc, et se perdent en changeant d'onglet, comme avant.
- Aucune vérification sur un téléphone réel ni avec un lecteur d'écran.
