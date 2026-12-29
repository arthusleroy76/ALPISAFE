# Pentes et orientations : étude (30/11/2026)

**État : la voie A est branchée** (accord du 30/11, « Oui, ajoute-la »). Licence, légende et observations : `sources-et-licences.md`. **Orientations : voie B branchée le 10/12** (voir plus bas). **Pentes hors de France : calculées le 11/12** (voir plus bas).

## Ce qui est en place
- Onglet « Couches », « Par-dessus la carte » : « Pentes de plus de 30° (IGN) », éteinte par défaut, mémorisée sur l'appareil. Aucune image n'est demandée tant qu'elle est éteinte.
- Superposée **aux deux fonds** (Topo Alpes et Plan IGN), à 55 % d'opacité, au-dessus des surfaces, du relief ombré et des courbes, sous les chemins, les noms et les traces ; drapée sur le relief en 3D.
- Légende écrite (degrés et nom de la couleur) dans l'onglet et en petit sur la carte, avec « une pente, pas un danger d'avalanche » ; limites dans l'onglet.
- La carte dit pourquoi rien ou pas tout ne s'affiche : hors de France, vue trop large (sous le zoom 10,5), images en échec (nouvel essai). Les échecs des pentes ne comptent pas dans la santé du fond IGN.
- Code : `src/features/carte/logique/slopes.ts`, `src/features/carte/style/style.ts`, `src/features/carte/composants/SlopesLegend.tsx`, `src/shared/providers/index.ts`.

Demande du cahier des charges (§4) : couches de pentes et d'orientation des versants, avec leurs limites. La suite est l'étude d'origine, avant le branchement.

## Ce qui a été vérifié
- La Géoplateforme publie une couche **« Carte des pentes »**, `GEOGRAPHICALGRIDSYSTEMS.SLOPES.MOUNTAIN`, dans le WMTS public sans clé (`GetCapabilities` lu le 30/11/2026). Description publiée : zones de pente supérieure à 30°, 35°, 40° et 45°, calculées à partir du MNT LiDAR HD 5 m lissé à 2 m. PNG, grille PM, zooms 0 à 16.
- Une tuile au zoom 15 près de La Grave a répondu (200, `max-age=1814400`).
- Aucune couche d'orientation des versants n'a été repérée en cherchant « slopes » et « pente » dans ce même fichier ; il n'a pas été parcouru pour d'autres noms.
- Le relief déjà branché (Mapterhorn) couvre l'arc alpin avec une finesse variable (voir `sources-et-licences.md`).

## Encore inconnu
Date des levés et de mise à jour, fiche propre à la couche (aucune trouvée), couverture exacte au-delà des échantillons relevés.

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

## Suite possible
Étudier les orientations et le reste des Alpes (voie B), en comparant à la couche IGN sur un secteur témoin. Non demandé à ce jour.

## Orientations branchées (10/12/2026, voie B)
- Case « Orientation des versants (calculée) » dans Explorer, « Par-dessus la carte », éteinte par défaut, mémorisée sur l'appareil ; tout l'arc alpin, sur les deux fonds, à partir du zoom 11.
- Calcul dans un worker (`src/features/carte/relief/terrain.worker.ts`) à partir de la tuile de relief Mapterhorn au même emplacement : pente et orientation par la méthode de Horn (`src/features/carte/relief/aspect.ts`), huit secteurs de 45°, couleur seulement à partir de 25° de pente. Environ 44 ms par tuile de 512 px sur un Mac : d'où le worker.
- Couleurs : bleus et verts d'eau, nord sombre, sud pâle ; aucun jaune, orange ni rouge (bulletin d'avalanche, pentes IGN). **Validées le 11/12**, seuil de 25° gardé le 14/12.
- Légende écrite (huit directions), clé sur la carte avec « une orientation, pas un danger d'avalanche », limites dans l'onglet.
- Non fait : comparaison avec la couche IGN sur un secteur témoin (pour juger la finesse du relief selon les pays) ; léger écart possible aux raccords de tuiles (les bords reprennent leurs voisins intérieurs).

## Pentes calculées pour tout l'arc alpin (11/12/2026, voie B)
- Case « Pentes de plus de 30° (calculées) », éteinte par défaut, mémorisée ; tout l'arc alpin, à partir du zoom 12 (en dessous, un pixel de relief dépasse 13 m et les pentes courtes s'adoucissent).
- Même worker que les orientations (`src/features/carte/relief/terrain.worker.ts`, protocole `slope://`), gradient de Horn partagé (`src/features/carte/relief/horn.ts`), classes dans `src/features/carte/relief/slope.ts`.
- Classes et couleurs de l'IGN (30, 35, 40, 45°) : une même couleur dit la même pente des deux côtés de la frontière. **Validé le 11/12**, zoom 12 minimum gardé le 14/12. Sous la couche IGN quand les deux sont allumées : en France, c'est la plus fine qui se voit.
- Clé sur la carte (« calculée par AlpiSafe sur le relief ; finesse variable selon la région », depuis le 29/12 : la comparaison « moins fine que l'IGN » n'est pas établie en Suisse), légende et limites dans l'onglet.
- Secteur témoin regardé à l'œil le 11/12 (Écrins, zoom 12,8, même cadrage) : les deux couches se recouvrent de près, mêmes barres et mêmes couloirs ; la couche calculée est un peu plus morcelée. Rendu aussi vu en Valais (zoom 12,4). Non fait : comparaison chiffrée, ni secteurs témoins en Italie, Autriche ou Slovénie, où le relief peut être moins fin.

## Croisement avec le bulletin d'avalanche (22/12/2026)
- Sur la trace seulement, à la demande (onglet Trace, « Orientations et altitudes citées par le bulletin »). Pour chaque point espacé d'au plus 100 m : altitude, pente (≥ 25°, même seuil que la couche d'orientations) et orientation lues sur les tuiles de relief déjà utilisées (`src/features/meteo-avalanches/avalanches/logique/crossing.ts`). Un point est mis en évidence quand son orientation figure parmi celles d'un problème du bulletin en vigueur de sa zone et que son altitude est dans les bornes de ce problème.
- Bornes lues telles que publiées (`elevationRange`) : « au-dessus de », « en dessous de », « entre ». La limite de la forêt ne se lit pas sur le relief : non évaluée, et dite. Sans altitude publiée, seule l'orientation est croisée, et c'est dit.
- Jamais un classement : aucune couleur de danger (halo neutre sous la trace), aucun score. Le résultat dit la date de publication, la source, la maille du relief, et que le bulletin décrit une région.
- Non fait : bulletin français, comparaison avec un relevé de terrain, couche de zone (hors trace).

## Carte des pentes de swisstopo (25/12/2026) : non branchée

`ch.swisstopo.hangneigung-ueber_30` (modèle à 10 m, classes du SLF) double les pentes calculées, qui couvrent déjà la Suisse avec les mêmes classes. Une seule couche suisse de plus à expliquer pour le même renseignement : écartée. À revoir si une comparaison sur des secteurs témoins montre un écart utile.
