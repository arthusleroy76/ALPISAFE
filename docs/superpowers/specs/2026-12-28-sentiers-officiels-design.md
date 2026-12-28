# Sentiers officiels (lot 33)

Sources, licences et métadonnées lues le 28/12/2026 : `docs/sources-et-licences.md`, section « Sentiers officiels ».

## Ce qui est branché

| Jeu | Lecture | Liste | Fiche |
|---|---|---|---|
| Chemins des Parcs (Région Sud) | relais `/api/itineraires/officiels` vers le WFS DataSud | rectangle de la recherche, pratique à pied, parcs Queyras, Verdon, Préalpes d'Azur et Baronnies, champ `source` vide | numéro et parc, avec `advice_fr` |
| PDIPR de la Haute-Garonne | même relais vers Opendatasoft | regroupement par `nom_itineraire` et `type_itineraire` (GR et PR seulement), sans position | tronçons GR et PR du nom, géométries répétées retirées |
| GR 11 en Navarre | fichier `public/data/sentiers-officiels/navarre-gr11.json`, préparé par `scripts/sentiers-officiels.mjs` | étapes dont un point est dans le rectangle | même fichier |

- Source d'AlpiSafe unique `off` ; la centaine de millions du numéro dit le jeu. Aucun jeu n'a de page par itinéraire : l'adresse est la page du jeu suivie de `#numéro`.
- L'attribution exigée voyage dans `licence.name`, donc dans le GPX, « Préparer », « Relire » et la fiche imprimable.
- Textes et lecture propres aux jeux chargés à la première recherche, rien au chargement de la page.
- Une source n'est demandée que si le rectangle touche son emprise, et seulement pour « Toutes » ou « Randonnée ».
- Relais : réponses gardées une heure, 30 demandes par minute et 4 simultanées par instance **et par source**, délai de 20 s ; côté navigateur 25 s. Une source en échec est nommée, les autres restent.
- Liste : les sources officielles ont une seconde après les autres. Ensuite la liste s'affiche, dit « réponse attendue », et ajoute leurs lignes à la fin sans déplacer les précédentes.
- Ordre des morceaux : raccordés et orientés par leurs extrémités à 10 m près (`logique/chain.ts`). Embranchement ou plusieurs groupes : aucun ordre forcé, et un avertissement suit la trace (fiche, « Préparer », « Relire », fiche imprimable, GPX). Des morceaux qui ne se touchent pas sont dits « à trous ».
- Sens : aucun des trois jeux ne dit que l’ordre des points est le sens de marche. La fiche, « Préparer », « Relire », l’horaire, la fiche imprimable, le GPX et le programme le disent ; pour un tracé en morceaux, leur avertissement le remplace. Les lignes arrivées en retard sont dites hors du classement par distance.
- Attribution, licence avec son lien et date avec son sens (fiche, jeu, couche) : liste, fiche, comparateur, GPX, « Préparer », fiche imprimable, programme partagé. Un ancien lien de programme, sans date, reste lisible.

## Limites

- Date : celle de la fiche (Chemins des Parcs), de la dernière mise à jour du jeu entier (Haute-Garonne) ou de la couche (Navarre). Jamais celle d'un relevé.
- Balisage et état du sentier inconnus. Aucune cotation hors le niveau « Facile », « Moyen »… des parcs.
- Haute-Garonne : pas de position dans la liste, donc pas de distance au centre ; deux noms différents sur le même tracé restent deux lignes.
- Emprises des parcs relevées sur une partie du jeu (468 tracés sur 542), élargies de 0,05°.

## Écarté

Vénétie : la demande sans zone n'avait reçu que 2,3 Mo en 300 s ; la couche n'est pas branchée et aucun lien vers elle n'est affiché. Autres jeux : voir `docs/sources-et-licences.md`.
