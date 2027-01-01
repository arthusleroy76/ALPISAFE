# Portions citées par le bulletin sur la petite carte de « Préparer » (01/01/2027)

Lot 3 de la météo. « Terrain de ta trace » écrivait la liste des portions ; la petite carte de l'étape Conditions les montre aussi, avec la même bande que l'ancienne carte (`bulletin-match-halo`, encre du thème). Aucune source, adresse, demande réseau ni donnée gardée en plus.

## Aspect (corrigé le 01/01/2027, vaut aussi pour l'ancienne carte)
L'ancien halo (encre à 45 %, 12 à 24 px) se voyait à peine quand toute la trace est cadrée : la légende annonçait un trait qu'on ne trouvait pas. Bande à l'encre pleine, 18 à 30 px, sur un filet à la couleur du liseré (`bulletin-match-edge`, 22 à 34 px). Elle passe sous la variante, la trace, les chevrons et les repères de départ et d'arrivée. Bouts ronds : une portion de 20 m reste un rond visible. Jamais de couleur de danger.

## Quand
- Seulement si la lecture vaut encore : même empreinte de trace, même jour, statut `ok`. Changer la date ou la trace retire le trait et le texte.
- Seulement à l'étape Conditions. Cadrage et caméra inchangés.

## Des mètres aux lignes
- `measureTrack` (segments d'au moins deux points, pas tiré de la longueur) est partagé par la lecture du terrain et le dessin : mêmes mètres, coupures non comptées.
- Coupes interpolées entre deux points. Une ligne par segment touché.
- Une portion gardée déborde d'un demi-pas sur le segment voisin : ce bout n'est pas dessiné. À la jonction, un point isolé peut venir de l'un ou l'autre côté : les deux sont dessinés (un demi-pas chacun).
- Bornes abîmées : bornées à la trace ou écartées. Toutes illisibles alors que des portions sont comptées : aucune légende, et le bloc dit la liste coupée, jamais « aucune portion ».
- Liste coupée (200 gardées) : la légende dit combien de portions plus loin ne sont pas dessinées.
- Bornes cherchées par moitiés dans chaque segment.

## Textes (avis de l'expert montagne du 01/01/2027)
- Le croisement ne retient que les pentes d'environ 25° ou plus (`ASPECT_MIN_SLOPE`) : la légende, le bloc et « Relire » le disent.
- Sous la carte : ce que marque le trait (ou qu'aucune portion n'est élargie), la longueur non comparée, le moment de la comparaison, et un renvoi au bloc quand il a d'autres limites (bulletin français, limite de la forêt, altitude non publiée, source muette, bulletin d'un autre jour, liste coupée).
- Carte masquée ou sans WebGL : pas de légende. Carte agrandie : le renvoi est écrit sans lien (le bloc est inaccessible) les légendes gardent leur hauteur et la carte au moins la moitié de l'écran, les légendes défilant sur un écran bas (`options-carte.css`, ce qui vaut aussi pour la légende de la variante).

## Code
`logique/parcours/bulletin-halo.ts` (calcul), `composants/parcours/BulletinHalo.tsx`, `MiniMap.tsx`, `usePrepMap.ts`, `src/shared/i18n/fr-terrain-portions.ts`. Tests : `tests/bulletin-halo.test.ts`, `tests/e2e/portions-bulletin.spec.ts`.
