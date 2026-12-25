# Couches swisstopo et trois défauts de la carte (25/12/2026)

Demande : le questionnaire cite la carte suisse ; chaque site cité doit servir pour ce qu'il apporte.

## Ce qui est branché

| Couche | Place | Commande en Suisse | Zoom | Coupure |
|---|---|---|---|---|
| Carte nationale | Fond | Le bouton « IGN topo » devient « swisstopo » | tous | `NEXT_PUBLIC_SWISSTOPO_MAP_ENABLED` |
| SWISSIMAGE | Fond | « Photo », ou la case du groupe « Couches swisstopo (Suisse) » | tous | `NEXT_PUBLIC_SWISSTOPO_PHOTO_ENABLED` |
| Itinéraires à ski et à raquettes (swisstopo, CAS) | Au-dessus des chemins, sous la trace ouverte | Une case pour les deux | dès 11 | `NEXT_PUBLIC_SWISSTOPO_ROUTES_ENABLED` |

Aucun bouton de plus : le choix gardé sur l'appareil reste « carte détaillée » ou « photo », et la source suit le pays du centre de la carte. France d'abord quand les deux contours se touchent. Le groupe du panneau « Couches » montre les couches IGN ou swisstopo selon le même centre. Une panne de swisstopo ne touche pas l'IGN, et inversement. Rien n'est demandé à swisstopo sans un choix.

Licences, adresses et couches écartées (pentes suisses, fond SWISSIMAGE avec images de tiers) : `docs/sources-et-licences.md`.

## Ce que la carte dit

- Itinéraires : clé sur la carte (bleu ski, vert raquettes, tirets « attention accrue », points « à pied », pas des traces du jour) ; légende, limites et date d'état dans « Couches » ; hors de Suisse, avant le zoom 11 et en cas d'échec, un message.
- Photo : neige et glaciers datés de la prise de vue ; blanc hors de Suisse.
- swisstopo en panne : Topo Alpes reprend, avec « Réessayer swisstopo ».

La carte simple (`/fr/carte`) et la préparation d'une sortie restent sans swisstopo.

## Défauts corrigés

- Traces hivernales IGN : zoom minimal 10 puis 11. Au zoom 10 elles couvraient la carte.
- Téléphone : « Rechercher dans cette zone » est en bas à droite, au-dessus des crédits, sur deux lignes à 320 px. L'échelle et le repère de centre ne bougent pas (les déplacer changeait le cadrage des traces).
- Corse : troisième zone de la recherche de lieux (départements 2A et 2B, emprise Photon 8,5 à 9,65 E, 41,3 à 43,1 N). L'emprise des webcams ne change pas.
