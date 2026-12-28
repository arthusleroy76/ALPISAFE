# Vigilances officielles (lot 40, fiche B-1)

Conception du 28/12/2026. Sources et conditions : `docs/sources-et-licences.md`, « Vigilances officielles ».

## Ce que fait le lot

- Un bloc « Vigilances », à part du bulletin d'avalanche : sur `/fr/meteo/avalanche` et dans l'onglet météo de la carte (replié), et dans la synthèse de sortie.
- Rien ne part avant un clic. Le département du point, ou de 40 points répartis sur la trace, se calcule sur l'appareil ; seuls les numéros de département vont au relais (huit au plus). Les départements à moins de 2 km d'une limite sont lus aussi.
- Le relais lit le flux Atom publié puis les avis CAP des départements demandés. Flux gardé deux minutes, avis publiés gardés par adresse, tailles bornées, adresses hors de `feeds.meteoalarm.org` ignorées.
- Niveau lu dans `awareness_level` (2 à 4), jamais dans le titre. Écartés : vert, expiré, annulé, levé (`AllClear`).
- Dans la synthèse, « Rassembler » demande aussi les vigilances. Orange ou rouge le jour de la sortie : le bloc monte en tête ; sinon il suit la ligne du bulletin d'avalanche.

## Trois réponses distinctes

« Aucune vigilance lue », « Vigilances non lues » (panne, avis illisible, réponse trop grosse) et « pas encore jusqu'à ce jour » (au-delà du lendemain). Un flux sans mise à jour depuis 18 heures est dit ancien ; une réponse affichée depuis plus de dix minutes est retirée.

## Limites

- France métropolitaine seulement. Les autres pays ont un lien vers MeteoAlarm.
- Le `description` français est la définition générale de la couleur : il est présenté comme tel.
- Contours simplifiés à environ 500 m.
- Le bloc n'est pas sur la page « Relire » ni sur la fiche imprimée.
