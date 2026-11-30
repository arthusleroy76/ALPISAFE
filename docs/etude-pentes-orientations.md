# Pentes et orientations : étude (30/11/2026)

Demande du cahier des charges (§4) : couches de pentes et d'orientation des versants, avec leurs limites. **Rien n'est branché.**

## Ce qui a été vérifié
- La Géoplateforme publie une couche **« Carte des pentes »**, `GEOGRAPHICALGRIDSYSTEMS.SLOPES.MOUNTAIN`, dans le WMTS public sans clé (`GetCapabilities` lu le 30/11/2026). Description publiée : zones de pente supérieure à 30°, 35°, 40° et 45°, calculées à partir du MNT LiDAR HD 5 m lissé à 2 m. PNG, grille PM, zooms 0 à 16.
- Une tuile au zoom 15 près de La Grave a répondu (200, `max-age=1814400`).
- Aucune couche d'orientation des versants n'a été repérée en cherchant « slopes » et « pente » dans ce même fichier ; il n'a pas été parcouru pour d'autres noms.
- Le relief déjà branché (Mapterhorn) couvre l'arc alpin avec une finesse variable (voir `sources-et-licences.md`).

## À vérifier avant tout branchement
Licence et attribution sur la fiche de la couche, couverture réelle massif par massif, date des levés, couleurs de la légende publiée.

## Deux voies
| | A. Couche IGN des pentes | B. Calcul dans le navigateur sur Mapterhorn |
|---|---|---|
| Couvre | France | Tout l'arc alpin |
| Donne | Pentes par classes | Pentes et orientations |
| Effort | Faible : une couche et sa légende | Moyen à fort : calcul par tuile, performance sur téléphone, tests |
| Fiabilité | Produit publié par un institut | Dépend du modèle de chaque pays : un maillage grossier gomme les pentes courtes et raides ; à comparer à la couche IGN sur un secteur témoin |
| Couleurs | Imposées par la légende IGN | À choisir, hors confusion avec le bulletin d'avalanche |

## Limites à afficher dans les deux cas
Une pente calculée sur un modèle de terrain n'est ni un état de la neige ni un danger d'avalanche. Elle ignore les corniches, les accumulations et tout ce qui est plus petit que la maille. Une zone sans couleur n'est pas une zone sans risque. Les pentes au-dessus d'un itinéraire comptent autant que celles qu'il traverse.

## Proposition
Ajouter d'abord la couche IGN (France seulement, annoncée comme telle), éteinte par défaut, avec sa légende et ces limites ; étudier ensuite les orientations et le reste des Alpes. **Décision attendue** : ajouter la couche IGN ?
