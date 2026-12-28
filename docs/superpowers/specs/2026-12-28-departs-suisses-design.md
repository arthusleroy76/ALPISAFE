# Fiches de ligne et départs suisses (28/12/2026)

Dans le bloc « Transports en commun » des parkings, sur la carte et dans la synthèse de sortie.

## Fiches de ligne
Pour chaque ligne qui dessert l'arrêt, l'adresse `url` de la relation OpenStreetMap, à défaut `website`. Écartées : un domaine seul, ce qui n'est pas en http(s), un fichier dont le nom porte une saison finie (après le 31 août de la seconde année). Une page partagée nomme toutes ses lignes ; deux pages d'une même ligne sont numérotées. Le filtre de saison vaut aussi pour le site déclaré par une relation. Au-delà de trois fiches, elles se replient.

## Départs suisses
- Bouton « Départs du jour » sous les seuls arrêts dans le contour de la Suisse (`swiss-outline.ts`) ou à moins de 2 km. Il ouvre le bloc ; rien ne part avant « Demander les départs ».
- Jour : celui de la sortie, sinon la journée en cours ; il suit la sortie tant que la personne ne l'a pas changé. Une date vide ou passée est refusée avec un message. Au-delà de 80 jours, aucun appel.
- Une réponse ne s'affiche que pour le jour demandé ; toute réponse nomme son jour.
- La journée en cours est celle de la Suisse : avant 04 h, c'est la veille. L'heure de la demande est aussi l'heure suisse.
- Appariement : pour chaque position réunie sous l'arrêt, les arrêts suisses avec identifiant à 50 m au plus et d'un type compatible (« cableway » compris pour les gares, à cause des funiculaires). Leur nom est affiché.
- Réponses gardées en mémoire ; celles du jour même expirent après 2 minutes.
- Journée de 04 h à 04 h. 100 lignes par page, trois pages au plus, puis « liste coupée », avec l'arrêt et l'heure.
- Arrivées : seulement celles dont la destination est l'arrêt, marquées « arrivée ».
- Ni premier ni dernier passage mis en tête : la liste entière, avec la destination.
- Suppressions marquées « supprimé » ; retard dit le jour même et au-dessus de 0.
- Textes des limites : avis montagne du 28/12/2026, dans `src/shared/i18n/fr-departs.ts`.
- Source, conditions et vie privée : `docs/sources-et-licences.md`.

## Non couvert
Courses à réserver, neige, route fermée, correspondances, autres pays.
