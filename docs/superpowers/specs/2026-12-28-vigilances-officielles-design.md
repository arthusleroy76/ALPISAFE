# Vigilances officielles (lot 40, fiche B-1)

Conception du 28/12/2026. Sources et conditions : `docs/sources-et-licences.md`, « Vigilances officielles ».

## Ce que fait le lot

- Un bloc « Vigilances », à part du bulletin d'avalanche : sur `/fr/meteo/avalanche` et dans l'onglet météo de la carte (replié), et dans la synthèse de sortie.
- Rien ne part avant un clic. Le département du point, ou de 40 points répartis sur la trace, se calcule sur l'appareil ; seuls les numéros de département vont au relais (huit au plus). Les départements à moins de 2 km d'une limite sont lus aussi.
- Le relais lit le flux Atom publié puis les avis CAP des départements demandés. Flux gardé deux minutes, avis publiés gardés par adresse, tailles bornées, adresses hors de `feeds.meteoalarm.org` ignorées.
- Niveau lu dans `awareness_level` (2 à 4), jamais dans le titre. Écartés : vert, expiré, annulé, levé (`AllClear`).
- Dans la synthèse, « Rassembler » demande aussi les vigilances. Orange ou rouge le jour de la sortie : le bloc monte en tête ; sinon il suit la ligne du bulletin d'avalanche.

## Trois réponses distinctes

« Aucune vigilance lue », « Vigilances non lues » et « pas encore jusqu'à ce jour » (au-delà du lendemain).

« Aucune vigilance » ne s'écrit que si chaque avis des départements demandés a été lu et compris, pour les jours écrits dans la phrase. Le moindre doute donne « Vigilances non lues » : entrée sans expiration, sans zone ou d'une zone inconnue, adresse d'avis inattendue (jamais appelée), avis illisible, sans bloc français ou d'un niveau inconnu, flux vide, plus de huit départements. Un avis n'est gardé qu'après lecture. Un avis remplacé ou annulé (`references`) ne s'affiche plus.

Tous les jours de la sortie sont regardés, et le premier jour hors de portée est dit. Une sortie passée ou sans date vaut aujourd'hui et demain. Quand la sortie est demain, un avis en cours aujourd'hui est signalé à part.

Un flux sans mise à jour depuis 18 heures est dit ancien et ne permet pas d'écrire « Aucune vigilance ». Une réponse est retirée de l'écran sept minutes après la lecture du flux, cache compris.

## Limites

- France métropolitaine seulement. Les autres pays ont un lien vers MeteoAlarm.
- Le `description` français est la définition générale de la couleur : il est présenté comme tel.
- Contours simplifiés à environ 500 m.
- Le bloc n'est pas sur la page « Relire » ni sur la fiche imprimée.
