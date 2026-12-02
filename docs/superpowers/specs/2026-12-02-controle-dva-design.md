# Contrôle DVA, pelle et sonde déclarés (conception)

Date : 2 décembre 2026. Lot : sprint 3, §8 du prompt de départ.

## Pourquoi
Avant de partir, la personne note, pour chaque participant, si le contrôle du DVA a été fait, et si la pelle et la sonde sont là. AlpiSafe n'a aucun moyen de le vérifier : c'est une **déclaration**, écrite comme telle partout. L'application ne conclut jamais « prêt », « sûr » ni « complet ».

## Objectifs
- Trois éléments par participant : DVA (contrôle effectué), pelle, sonde.
- Trois états par élément : non renseigné (défaut), déclaré, non fait.
- Reporté sur la fiche et dans la sortie enregistrée.

## Hors objectifs, et contre-objectifs
- Aucun test électronique, aucune détection d'appareil, aucune marque ni modèle.
- Aucun verdict global (« équipe équipée »). Aucune couleur verte, aucun message qui rassure ou qui alarme : « non fait » s'affiche comme tel.
- Pas de rappel ni de notification. Pas de conseil de sécurité écrit par AlpiSafe.

## Approches
1. **État sur les noms, dans `Details`** (choisie) : `Details.checks` associe un nom de participant à trois états. Même relecture nettoyante que les participants. Une seule sauvegarde, une seule fiche.
2. Section séparée « Sécurité avalanche » avec sa propre liste de personnes : double saisie des noms, risque de décalage avec « Ta sortie ». Écartée.
3. Cases ajoutées à la checklist : la checklist est la liste de la personne, par sortie, pas par participant. Écartée.

## Conception
- `src/domain/outing/party-check.ts` (pur) : `Piece = "dva" | "pelle" | "sonde"`, `State = "declare" | "non-fait"` (l'absence d'état vaut « non renseigné » ; rien n'est stocké pour cela), `setState(checks, name, piece, state)`, `readChecks(value, participants)` (écarte les noms inconnus, tout état abîmé devient `inconnu`), `describeChecks(...)` qui écrit chaque pièce sans jamais conclure. Retirer un participant retire ses états.
- `Details` gagne `checks`. `readDetails` le relit ; les anciennes sorties (sans `checks`) restent valides.
- `DetailsSection` : sous chaque participant, trois groupes de boutons radio (« DVA », « Pelle », « Sonde ») avec les états « Non renseigné / Contrôle déclaré / Non fait ». Texte fixe : « C'est ta déclaration : AlpiSafe ne contrôle ni ton DVA ni ton matériel. »
- `sheet.ts` : ligne par participant, « DVA : contrôle déclaré, pelle : non renseignée… ». Les états inconnus portent « à vérifier ». Note finale : « Déclaré par vous, non vérifié par AlpiSafe. »
- Tests d'abord : unitaires (domaine, relecture, fiche), parcours e2e (déclarer, recharger, retirer un participant), axe.

## Laissé au réalisateur
Libellés exacts, mise en page mobile des radios, clés i18n (`fr.party.*`).

## Réalisé le 2/12
Sur la fiche, sans prénoms repris, les déclarations restent sous « Personne 1 », « Personne 2 ». Section « Matériel d’avalanche déclaré » après la cotation, avant la checklist.
