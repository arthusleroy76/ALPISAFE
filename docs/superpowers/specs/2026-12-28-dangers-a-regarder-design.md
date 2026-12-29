# Dangers à regarder (lot 64)

Contenu et règles : `docs/audit/2026-12-28-avis-expert-dangers.md`, seule source. Sources des éditeurs lues le 28/12/2026. Demande de la personne : pour chaque danger de sa sortie, nature, conditions, conséquences, prévention, protection, conduite à tenir, sans score ni verdict.

## Choix
- **Activité** : demandée à l'étape Lieu, dans le champ existant `rating.activity`. Préremplie depuis un itinéraire qui n'en désigne qu'une, jamais par-dessus un choix. Un référentiel retiré par un changement est nommé, la cotation écrite reste.
- **Quels dangers** (`logique/dangers/table.ts`) : activité et saison de la date (ou de la période). Sans l'une ou l'autre, tout ce qui peut concerner, et la page dit pourquoi. Ski : avalanche, corniche et crevasse toute l'année, parce qu'une sortie de novembre tombe en « été et automne ». Orage aussi dès qu'un code 95, 96, 97 ou 99 est dans la prévision gardée. Le découpage par saison est un choix éditorial, non sourcé.
- **Faits de la sortie** (`factsFor`) : seulement ce qui est déjà gardé (bulletin lu, altitudes de la trace, prévision encore valable pour le lieu et la date, heure de départ). Sinon ce qui manque, avec un lien. Aucune conclusion : pas de « bon regel », pas d'indice de vent (la copie ne garde que les rafales).
- **Glacier** : `crossesGlacier` facultatif, pour le lot 65. `true` : toute activité voit la crevasse. `false` : à passer seulement quand les contours lus couvrent toute la trace. Absent : la randonnée voit la crevasse, avec un renvoi à la carte.
- **Notes** : `prep.dangerNotes`, facultatif ; `SAVED_VERSION` reste à 1. Fusion note par note. Elles ne partent pas dans un fichier donné (liste permise de `donner.ts`) et ne comptent pas dans la coche « J'ai vérifié ».
- **Poids** : fiches et textes (`fr-dangers.ts`) chargés à la demande à l'étape Conditions ; « Relire » n'importe que les noms.

## Phrases de l'avis écartées
Règle : on retire un conseil non sourcé, on garde une limite. AlpiSafe peut ajouter une limite, jamais un conseil. Retirer une limite rend la phrase voisine plus affirmative que l'avis.

Retirés : la conduite après rupture d'une corniche ; « personnes au-dessus » (pierres) ; « immobilité, fatigue » (froid) ; « effort » (chaleur) ; la conduite à tenir en crue (reste « Alerte le 112 ») ; « avant la nuit » (fatigue). Gardés comme limites, même déduites par l'avis : un casque ne protège pas contre un gros bloc (pierres, sérac) ; le piolet arrête mieux que des bâtons à condition d'avoir appris.

## Faits incomplets
Chaque valeur de prévision dit les heures et créneaux qui lui manquent ; une somme partielle ne se dit pas « sur la journée ». La prévision ne vaut que pour la date, ou un jour de la période ; le bulletin est comparé aux deux bouts de la période. La liste de « Conditions » et celle de « Relire » sortent de la même fonction (`shownDangers`), et une fiche annotée reste.

## Activité reprise d'un itinéraire
`prep.activityFromRoute`, facultatif, garde ce qui a été repris. Tant que la sortie porte la même valeur, un nouvel itinéraire la met à jour et la page le dit. Un choix à l'étape Lieu retire la marque. Limite : dans l'atelier de la carte, rechoisir exactement la valeur reprise ne se distingue pas.

## Rappel matériel
`showsAvalanche` : alpinisme toute l'année, randonnée l'hiver et au printemps (avis, « À trancher », point 2).
