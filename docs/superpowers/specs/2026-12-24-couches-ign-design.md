# Couches IGN : photo aérienne, traces hivernales, relief LiDAR (24/12/2026)

Demande : le questionnaire cite Géoportail, cartes.gouv.fr et Iphigénie ; AlpiSafe n'en montrait que le Plan IGN et la carte des pentes.

## Ce qui est branché

| Couche | Place | Commande | Zoom | Coupure |
|---|---|---|---|---|
| Photo aérienne | Fond, au même rang que Topo Alpes et IGN topo | « Photo » dans « Fond de carte », ou case dans « Couches IGN (France) » | tous | `NEXT_PUBLIC_IGN_PHOTO_ENABLED` |
| Traces de randonnée hivernale | Au-dessus des chemins, sous les noms et la trace ouverte | Case | dès 11 (10 avant le 25/12/2026) | `NEXT_PUBLIC_IGN_TRACES_ENABLED` |
| Relief fin (LiDAR HD) | Ombrage transparent sous les courbes et les couleurs de pente | Case | dès 12 | `NEXT_PUBLIC_IGN_RELIEF_ENABLED` |

Tout est éteint par défaut : aucune image n'est demandée avant le choix. Licences et essais : `docs/sources-et-licences.md`.

## Ce que la carte dit

- Traces : clé sur la carte (pointillés = risque de glissade, pas des traces du jour) ; légende et limites dans « Couches » ; hors de France, avant le zoom 11 et en cas d'échec, un message et un nouvel essai.
- Photo : neige et glaciers datés de la prise de vue, lien vers les dates par département ; hors de France ou en panne, Topo Alpes reprend et la carte le dit. La santé de la photo est suivie à part : sa panne ne coupe pas le Plan IGN.
- Relief fin : la lumière est artificielle, rien sur la neige ni sur l'état du terrain.

La carte réduite (`/fr/carte`) ne montre pas la photo : elle sert à chercher un lieu.

## Écarté

Courbes de niveau IGN (déjà sur les deux fonds), ortho 20 cm en couche distincte (mêmes images), SCAN 25.
