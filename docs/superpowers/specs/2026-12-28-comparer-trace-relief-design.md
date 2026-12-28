# Comparer un tracé importé avec le relief (lot 43, 28/12/2026)

## Ce que la personne voit
Dans l’onglet Sortie d’une trace importée, dans « Raideur et altitudes » (le plafond de 120 mots lus sans clic de l’onglet ne laisse pas la place plus haut), « Comparer avec le relief » :
- dénivelé positif et négatif du fichier et relu sur le relief aux mêmes points, avec le même lissage (`stats.ts`, 5 m), écart en mètres et en pourcentage du chiffre du fichier ;
- plus grand écart d’altitude et son kilomètre, plus long intervalle sans point et son kilomètre ;
- les phrases de limites de l’avis montagne du 28/12/2026, la source et la date de lecture ;
- « Altitudes utilisées par la sortie » : celles du fichier ou celles du relief.

Aucun seuil, aucune couleur, aucun tracé « signalé » : aucune règle publiée trouvée.

## Cas particuliers
| Cas | Ce qui est dit | Choix proposé |
|---|---|---|
| Fichier sans altitude, ou toutes à zéro | Rien à comparer ; dénivelé du relief seul | Oui |
| Altitudes partielles | Les points sans altitude sont retirés des deux côtés (pas mis à vide, ce qui couperait le dénivelé) ; nombre de points comparés | Oui |
| Un point du relief non lu, hors ligne | Aucun chiffre de relief, « Réessayer » ; l’intervalle entre points reste donné | Non, sauf retour au fichier si le relief est déjà choisi |
| Plus de 24 tuiles | Tracé trop étendu | Non |

Trace en plusieurs segments : « Les coupures entre segments ne sont pas comptées » suit le plus long intervalle.

Le bouton n’apparaît pas sur un tracé à la main ni sur un itinéraire en ligne déjà lu sur le relief.

## Données enregistrées
La forme d’une sortie ne change pas, et le GPX gardé n’est jamais réécrit. Choisir le relief ajoute à la fin de son texte un seul commentaire XML (`src/shared/gpx/relief-block.ts`) :

`<!--alpisafe-relief 1 {nombre de points} {empreinte des positions} {altitudes en mètres entiers, en écarts}-->`

`parseGpx` l’applique : chaque point prend l’altitude du relief et garde celle du fichier. Choisir le fichier retire le commentaire, le texte redevient identique à l’octet près. Un bloc trop court, illisible, hors de −500 à 9 000 m, ou dont le nombre de points ou l’empreinte ne correspond pas est ignoré : les altitudes du fichier servent. Mètres et non décimètres : les altitudes lues sur le relief sont arrondies au mètre. Environ 2 à 3 octets par point.

Tout ce qui lit la trace passe par `parseGpx` pour les altitudes (profil, raideur, horaire, météo, synthèse, fiche, export). Les copies et le compte transportent le texte tel quel ; la lecture de la provenance par le programme partagé ne regarde pas les altitudes. L’export GPX écrit les altitudes choisies dans `<ele>`, sans le commentaire, avec une ligne de description qui les dit lues sur le relief : réimporté, il les tient pour celles de son fichier.

Le compte refuse une sortie de plus de 2 Mo : quand la sortie s’en approche (50 Ko gardés pour le reste), c’est dit avant le choix.

## Écarté
Altimétrie de l’IGN en second avis : France seulement, envoi des points du tracé à un service, lecture de sa documentation, découpage par lots et ouverture de la CSP. Ce n’est pas « peu de code ».
