# Avalanches signalées aux services (Euregio, Carinthie)

Lot du 27/12/2026, avis de `mountain-expert` du même jour. Source et licence : `docs/sources-et-licences.md`, section « Avalanches signalées aux services ».

## Ce qu'on voit
- **Page Avalanche** : bloc replié « Avalanches signalées au service (<région>) » quand le point tombe dans une micro-région EAWS du Tyrol, du Haut-Adige, du Trentin ou de Carinthie. La demande part à l'ouverture du bloc. Événements à moins de 25 km, avec la distance ; 7 derniers jours devant, les autres sous « Plus anciennes », datées.
- **Carte** (`/fr/carte/outils`, panneau Couches, ligne « Avalanches signalées ») : couche « Avalanches signalées (Euregio, Carinthie) », éteinte par défaut, non gardée. Repère rond sans couleur de danger, bulle au toucher ou au clavier. Demande seulement couche allumée, zoom 7 ou plus et vue sur l'une des régions.
- Texte fixe : « Avalanches connues du service. La liste n’est pas complète : un versant sans point n’est pas un versant sans avalanche. »
- Jamais : degré déduit, « confirmé », couleur de danger, nom de personne, nombre de victimes.

## Données
- Relais `/api/avalanche/observations?region=` : quatre régions en liste blanche (400 sinon), saison en cours, événements depuis le 1er octobre et jamais avant le 1er/10/2026 (imports LAWIS), garde de 30 min par région, 1 min après un échec.
- `seasonYear` : année de début de saison.
- Lus : identifiant, date, précision de l'heure, lieu, position et précision, altitude et précision, orientation et précision, type, taille, déclenchement (`natural` : spontanée ; `person` : déclenchée), date de publication. Lien : `https://avalanche.report/incidents?incident=<id>` (paramètre lu par la page du service).
- Non lus : tout ce qui touche aux personnes, `dangerRating`, `reportStatus`, récits, photos, problèmes et analyse du manteau.
- Région du point : contours EAWS déjà copiés (`eaws-regions.json`), chargés seulement près des quatre régions. Les régions voisines à moins de 25 km (rectangles) sont aussi demandées, pour ne pas couper la liste à une limite administrative.

## Limites
- Haut-Adige et Trentin : liste vide de 2023 au 27/12/2026. L'écran dit que le service n'a rien publié dans cette source, pas qu'il n'y a pas d'avalanche.
- La saison d'avant n'est pas affichée : en octobre, la liste repart de zéro.
- La couche n'a pas d'attribution dans le bandeau de la carte : elle est dans le panneau Couches, dans chaque bulle et sur `/fr/sources`.

## Code
`avalanches/logique/incidents.ts`, `donnees/incidents-server.ts`, `donnees/incidents.ts`, `composants/{ObservedAvalanches,IncidentList,IncidentCredit,IncidentsLayer}.tsx`, `shared/i18n/fr-avalanches-observees.ts`. `MapApi` gagne `pin()` et la bulle est rendue par React : importer MapLibre dans le module chargé à la demande découpait la bibliothèque en deux, et sa classe `Popup`, inutilisée ailleurs, ajoutait 1,6 Ko à `/fr/carte` (budget dépassé). Variable `NEXT_PUBLIC_INCIDENTS_URL` (`off` coupe tout).
