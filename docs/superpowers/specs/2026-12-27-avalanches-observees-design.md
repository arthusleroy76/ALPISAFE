# Avalanches signalées aux services (Euregio, Carinthie)

Lot du 27/12/2026, avis de `mountain-expert` du même jour. Source et licence : `docs/sources-et-licences.md`, section « Avalanches signalées aux services ».

## Ce qu'on voit
- **Page Avalanche** : bloc replié « Avalanches signalées aux services autour de ce point » quand le point tombe dans une micro-région EAWS du Tyrol, du Haut-Adige, du Trentin ou de Carinthie. La demande part à l'ouverture du bloc. Événements à moins de 25 km, avec la distance ; 7 derniers jours devant (choix d'AlpiSafe, attribué à aucun service), les autres sous « Plus anciennes », datées. Quand plusieurs régions sont lues, chaque ligne dit la sienne.
- **Carte** (`/fr/carte/outils`, panneau Couches, ligne « Avalanches signalées ») : couche éteinte par défaut, non gardée. Repère rond sans couleur de danger (cible de 44 px), bulle au toucher ou au clavier ; sur téléphone le panneau se replie le temps de la bulle et ne se rouvre que si c’est elle qui l’a replié ; le déplier ferme la bulle. Demande seulement couche allumée, zoom 7 ou plus et vue sur l'une des régions ; sous le zoom 7, aucun repère.
- Limites écrites à l'écran : « Avalanches connues des services depuis le 1er octobre. La liste n’est pas complète : un versant sans avalanche signalée n’est pas un versant sans avalanche. » ; bulle : « Avalanche passée. Ce point n’est ni le bulletin d’avalanche ni une indication du danger. » La date vient du calcul de saison.
- Une région non lue : aucune phrase « rien » ou « aucune », ni pour 25 km, ni pour 7 jours, ni sur la carte.
- Jamais : degré déduit, « confirmé », couleur de danger, nom de personne, nombre de victimes. Le point n'est jamais présenté comme le départ : le sens exact de la position n'est pas établi.

## Données
- Relais `/api/avalanche/observations?region=` : quatre régions en liste blanche (400 sinon), saison en cours, événements depuis le 1er octobre et jamais avant le 1er/10/2026 (imports LAWIS), garde de 30 min par région, 1 min après un échec (dit à l'écran). Une réponse non vide dont aucun événement n'a identifiant, date et position est un échec.
- `seasonYear` : année de début de saison.
- Lus : identifiant, date, `timeAccuracy`, lieu, position et `locationAccuracy`, altitude et précision, orientation et précision, `avalancheType`, `avalancheSize`, `trigger`, `remoteTriggering`, `reportStatus`, date de publication. Lien : `https://avalanche.report/incidents?incident=<id>` (paramètre lu par la page du service).
- Non lus : tout ce qui touche aux personnes, `dangerRating`, récits, photos, problèmes et analyse du manteau.
- Région du point : contours EAWS déjà copiés (`eaws-regions.json`), chargés seulement près des quatre régions. Les régions voisines à moins de 25 km (rectangles) sont aussi demandées.

## Libellés (avis de `mountain-expert` du 27/12/2026, modèle ALBINA et définitions EAWS)
- Taille : 1 petite, 2 moyenne, 3 grande, 4 très grande, 5 d'ampleur exceptionnelle, et les intermédiaires.
- Type : plaque, neige sans cohésion, glissement, rupture de corniche, inconnu.
- Déclenchement : spontanée, par une personne, à l'explosif, par un engin, autre (texte libre non repris), inconnu ; avec `remoteTriggering: Yes`, « …, à distance », « déclenchement à distance, origine inconnue » si l'origine est inconnue, « autre déclenchement, à distance (voir la fiche) » ; rien pour un glissement. Les codes du relais sont ceux d'AlpiSafe.
  - `natural` avec `remoteTriggering: Yes` se contredit (glossaire EAWS, https://www.avalanches.org/glossary/ : départ spontané = sans surcharge artificielle ; déclenchement à distance = plaque déclenchée par une surcharge hors de sa zone de départ). Décision de l'expert montagne du 27/12/2026 : garder les deux champs sans trancher, « déclenchement noté spontané et à distance (voir la fiche) ». Jamais vu dans la source (0 sur 591 fiches du Tyrol en 2025).
- Statut : « fiche en cours de vérification » (`InReview`), « fiche incomplète » (`Incomplete`), rien sinon.
- **Position au-delà de 500 m** : pas de point sur la carte (il peut tomber sur un autre versant), l'événement reste dans la liste, la couche dit combien. Ce seuil est un jugement de l'expert, sans norme. Précision non dite : le point reste.

## Limites
- Haut-Adige et Trentin : liste vide de 2023 au 27/12/2026. L'écran dit que rien n'est publié dans cette source, pas qu'il n'y a pas eu d'avalanche.
- La saison d'avant n'est pas affichée : en octobre, la liste repart de zéro.
- La couche n'a pas d'attribution dans le bandeau de la carte : elle est dans le panneau Couches, dans chaque bulle et sur `/fr/sources`.

## Repères de la carte
Un `Marker` MapLibre par avalanche, cible de 44 px, disque de 18 px ; un appui ouvre le disque le plus proche. Des fiches à la même position exacte (7 sur 591 au Tyrol en 2025, jusqu'à trois au même point) partagent une bulle, la plus récente en premier ; chaque activation d'un repère rend le focus à la bulle et la remet en haut, et « Fermer » reste visible quand elle défile. Le repère passe au-dessus des libellés et des refuges : sa zone de 44 px peut capter un appui destiné à un refuge situé à moins de 22 px. Au-delà de quelques centaines de repères (591 au Tyrol en fin de saison 2025), une couche dessinée par la carte serait plus légère. Non codé ; fluidité non mesurée.

## Code
`avalanches/logique/incidents.ts`, `donnees/incidents-server.ts`, `donnees/incidents.ts`, `composants/{ObservedAvalanches,IncidentList,IncidentCredit,IncidentsLayer}.tsx`, `shared/i18n/fr-avalanches-observees.ts`. `MapApi` gagne `pin()` et la bulle est rendue par React : importer MapLibre dans le module chargé à la demande découpait la bibliothèque en deux, et sa classe `Popup`, inutilisée ailleurs, ajoutait 1,6 Ko à `/fr/carte` (budget dépassé). Variable `NEXT_PUBLIC_INCIDENTS_URL` (`off` coupe tout).
