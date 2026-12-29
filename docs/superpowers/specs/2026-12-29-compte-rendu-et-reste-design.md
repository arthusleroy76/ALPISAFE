# Compte rendu d'une sortie faite et « Reste à voir » (lots 70 et 71, 29/12/2026)

Page `/fr/sorties`. Plan : `docs/audit/2026-12-28-audit-complet.md`.

## Lot 70 : compte rendu

**Données.** `done.report`, facultatif, `SAVED_VERSION` reste à 1 (`logique/sortie/report.ts`) : départ réel, heures au point haut, aux points de passage et au retour, neige, terrain, météo, incident, décision en route, ce que je retiens. La note reste au même endroit. `from` : la sortie faite dont une nouvelle préparation repart. Fusion entre deux écrans champ par champ et heure par heure.

**Écart à l'estimation** (`carnet/logique/compte-rendu.ts`). Les durées de l'horaire estimé sont comptées depuis le départ réel, avec les réglages actuels de la sortie. Rien n'est calculé sans départ réel, sans trace lisible, sans horaire, sur plusieurs jours, avec une nuit en refuge, ni pendant un changement d'heure. Une heure avant le départ n'est lue comme celle du lendemain que si la personne le coche. Le retour ne se compare que si la trace finit près de son départ. Aucun jugement ni conseil de vitesse.

**Rappel.** Sur « Relire » seulement, en tête : « ce que je retiens » (à défaut la note) des sorties faites dont on est reparti ou de même trace, daté, trois au plus, présenté comme le souvenir de la personne. Lu à chaque fois sur l'appareil, rien n'est recopié.

**Où part le compte rendu.**

| Sortie de données | Compte rendu |
|---|---|
| Fichier « Donner la préparation » | non |
| Lien de programme | non |
| Agenda | non |
| « Repartir de cette sortie » | non (seul `from`) |
| Copie de toutes les sorties (fichier personnel) | oui, et il revient à la reprise |
| Copie dans le compte (comptes fermés en ligne) | oui, comme la note : la sortie entière est envoyée moins le proche à prévenir. Non modifié ; à trancher avant d'ouvrir les comptes, pour l'incident surtout |

Aucune question de santé. Une phrase demande de ne pas nommer d'autres personnes. Rien n'est publié.

## Lot 71 : reste à voir

Sur la prochaine sortie (`carnet/logique/reste.ts`) : les étapes « à compléter », « à revoir » ou jamais ouvertes d'après `states.ts`, avec ses mots, chacune en lien ; l'heure de lecture et l'âge de la prévision, des valeurs au point haut et des bulletins gardés pour ce lieu (validité passée dite) ; la décision notée, sa date, et « avant ce changement » si la sortie a changé. Plus rien à voir : seulement ce qui a été lu, et que ce n'est pas une validation. Autres sorties à venir : une ligne de noms d'étapes. Aucun compte, pourcentage, couleur d'état ni appel réseau.

« Relire » n'est pas une étape à remplir et n'est jamais listée. Les liens Météo, Conditions et Relire déjà présents restent.

## Corrections après relecture et avis de l'expert montagne (29/12/2026)

Avis : `docs/audit/2026-12-29-avis-expert-groupe-compte-rendu.md`.

- Demi-tour ou sortie adaptée : ni estimation ni écart au point haut et au retour ; les points de passage restent comparés.
- En tête : les estimations valent pour la trace entière et les réglages actuels ; pauses notées ou non ; en alpinisme, escalade et via ferrata, ce que l'horaire ne compte pas.
- Sous l'incident : lien vers la base SERAC, rien n'est envoyé.
- « Reste à voir » liste aussi les bulletins de zones et dit ce qui ne vaut plus : validité passée, jour non couvert, autre trace ou autre jour, valeurs au point haut périmées.
- La carte garde `from` à l'enregistrement, et un changement de point de demi-tour y laisse l'heure avec l'ancien point. Une sortie jamais ouverte dans le parcours n'a pas où la ranger : l'heure reste à l'écran, comme avant.
- « Ce que tu avais retenu » ne s'imprime pas.
