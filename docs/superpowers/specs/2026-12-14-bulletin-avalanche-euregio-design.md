# Bulletin d'avalanche de l'Euregio et de la Carinthie (conception, 14/12/2026)

Demande (14/12/2026) : « continuons la suite du prompt maître », §6 Avalanches : « Branche progressivement les bulletins officiels des pays alpins ».

## Source (lue le 14/12/2026)
- Page « Open Data » d'avalanche.report (`https://avalanche.report/more/open-data`) : bulletins des services de prévision du Tyrol, de la province de Bolzano, de la province de Trente et de la Carinthie sous **CC BY 4.0**, « including for commercial purposes ». Titulaire : le service de la région concernée.
- Obligations lues : bulletin reproduit **sans modification** quand il est présenté comme bulletin ; changements signalés ; original distinct de nos ajouts ; jamais présenté comme officiel ni comme soutenu par eux ; source citée avec lien. Attributions recommandées : « Avalanche Warning Service of the Province of Tyrol », « … of the Autonomous Province of Bolzano », « … of the Autonomous Province of Trento », « Avalanche Warning Service Carinthia, Office of the Carinthian Provincial Government ».
- Usage équitable : requêtes « identified by a unique User-Agent » ; vérifier la fraîcheur avant usage. **Donc un relais serveur**, comme pour le SLF.
- Fichier : `https://static.avalanche.report/bulletins/latest/EUREGIO_fr_CAAMLv6.json` (redirige vers `avalanche.report`), CAAML v6, en français. Le 14/12 : 10 bulletins, régions `AT-07-*`, `IT-32-BZ-*`, `IT-32-TN-*`, `AT-02-*`.
- Contours des micro-régions : `https://regions.avalanches.org/micro-regions/latest/<code>_micro-regions.geojson.json` pour `AT-07`, `AT-02`, `IT-32-BZ`, `IT-32-TN` (840 Ko bruts). Licence **CC0 1.0** (dépôt `gitlab.com/eaws/eaws-regions`, cité par la même page). Copiés dans le dépôt, simplifiés et arrondis par un script, avec la date de copie.
- Hors lot, licence non couverte par cette page : Bavière, autres Länder autrichiens, régions AINEVA, Slovénie (présents dans `static.avalanche.report/eaws_bulletins/`, « Avalanche bulletins of other EAWS members … We cannot grant any rights »).

## Ce que la personne voit
Dans l'onglet Météo, quand un point est choisi, une section **« Bulletin d'avalanche du Tyrol, du Haut-Adige, du Trentin et de la Carinthie »**, sur le modèle de la section du SLF :
- rien ne part avant « Voir le bulletin » ; seul le relais d'AlpiSafe est appelé, sans le point ; la zone du point est trouvée sur l'appareil ;
- point hors de ces régions : « Ce point n'est pas couvert par ce bulletin » ; jamais un niveau voisin ;
- sinon : service auteur, publication, validité (expiré dit comme tel, jamais comblé), niveaux de danger publiés de 1 à 5 avec leurs altitudes, problèmes avalancheux (type, orientations, altitudes), textes du bulletin tels que publiés, lien vers le bulletin officiel (avalanche.report) ;
- attribution du service de la région, « CC BY 4.0 », lien ; « Mise en page par AlpiSafe, texte du bulletin inchangé » ; « Le niveau est celui de la région, pas celui d'une pente ».

## Technique
- Domaine `src/domain/avalanche/caaml.ts` : lit le CAAML v6 en `Bulletin` (type du SLF, `src/domain/avalanche/slf.ts`) pour réutiliser `bulletinAt`, `bulletinState` et le rendu ; contours joints par `regionID`.
- Relais `src/app/api/avalanche/euregio`, source `createBulletinSource`-like dans `src/lib/avalanche-server.ts` (garde 10 min), User-Agent `AlpiSafe (+<adresse du site>)`.
- Coupure `NEXT_PUBLIC_EUREGIO_URL` ou équivalent (`off`).
- Les codes de problèmes CAAML (`wind_slab`, `persistent_weak_layers`, `new_snow`, `wet_snow`, `gliding_snow`, `favourable_situation`…) traduits avec les mots de l'EAWS déjà utilisés pour le SLF et Météo-France.

## Hors lot
Couche des niveaux sur la carte, autres langues, bulletin du lendemain, autres services EAWS.
