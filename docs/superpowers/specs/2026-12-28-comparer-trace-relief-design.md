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
| Altitudes partielles | Nombre de points laissés de côté des deux côtés | Oui |
| Un point du relief non lu, hors ligne | Aucun chiffre de relief, « Réessayer » ; l’intervalle entre points reste donné | Non, sauf retour au fichier si le relief est déjà choisi |
| Plus de 24 tuiles | Tracé trop étendu | Non |

Le bouton n’apparaît pas sur un tracé à la main ni sur un itinéraire en ligne déjà lu sur le relief.

## Données enregistrées
La forme d’une sortie ne change pas. Le choix vit dans son texte GPX : `<ele>` porte l’altitude utilisée, `<alpisafe:file ele="…"/>` celle du fichier quand elle diffère (sans attribut : le fichier n’en avait pas), et `<alpisafe:altitudes source="relief"/>` marque le fichier. Tout ce qui lit la trace (profil, raideur, horaire, météo, synthèse, fiche, export GPX, copies et compte) lit donc la même altitude. Les anciennes sorties se lisent telles quelles.

Limites : le premier choix réécrit le GPX gardé avec ce que l’application lit (les balises qu’elle ignore, comme la fréquence cardiaque, n’y sont plus, et le compte des points invalides disparaît) ; les repères `wpt` du fichier gardent leur altitude.

## Écarté
Altimétrie de l’IGN en second avis : France seulement, envoi des points du tracé à un service, lecture de sa documentation, découpage par lots et ouverture de la CSP. Ce n’est pas « peu de code ».
