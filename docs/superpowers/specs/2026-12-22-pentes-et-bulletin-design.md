# Orientations et altitudes citées par le bulletin, sur la trace (22/12/2026)

Lot 12 du suivi du questionnaire : les pratiquants veulent voir où leur trace passe là où le bulletin parle. Rien n'est ajouté comme source.

## Ce que ça fait
- Dans l'onglet Trace, avec une trace ouverte, la ligne repliable « Orientations et altitudes citées par le bulletin » propose « Croiser la trace avec le bulletin ». Rien ne part avant le clic.
- Le clic demande les bulletins SLF et Euregio par les relais existants (sans la trace), charge à la demande le code de croisement, lit les tuiles de relief déjà utilisées par la carte, puis met en évidence sur la carte (halo neutre sous la trace) les portions dont l'orientation et l'altitude sont citées.
- Le texte dit : « Orientations et altitudes citées par le bulletin (publié le …, source …) », la liste des portions (distance depuis le départ) avec le nom du problème, et la limite : « La pente est calculée sur un modèle de terrain (maille d'environ N m), elle ne voit ni les petites ruptures ni la neige ; le bulletin décrit une région, pas ta pente. Relis le bulletin. »

## Règles
- Un point compte s'il a au moins 25° de pente, une orientation parmi celles d'un problème du bulletin valable de sa zone et une altitude dans les bornes de ce problème. Les secteurs sont ceux de 45° du relief : NO couvre 292,5° à 337,5° et le secteur N passe de 337,5° à 22,5°.
- Altitude : bornes numériques `elevationRange` ajoutées au type `Problem` (SLF et Euregio), à côté du texte publié. « treeline » : borne non évaluée (dit). Sans altitude : orientation seule (dit).
- Pas de bulletin valable sur la trace, ou aucune orientation citée, ou relief illisible : un message, rien n'est mis en évidence. Une trace sans portion n'est pas une trace sans danger, le texte le dit.
- Jamais de degré, de score, de couleur de danger ni de verdict. Le halo prend la couleur d'encre neutre.
- Bulletin français : non croisé au départ ; ajouté le 22/12 (massif choisi à la main), et croisé aussi à l'étape Conditions de « Préparer » avec l'altitude du degré le plus élevé.
- Aucune source ni adresse ajoutée, `csp.ts` inchangé.

## Source sans réponse (correctif du 23/12/2026)
- Trois états distincts par source : lue, coupée sur ce serveur (pas demandée), sans réponse.
- Toute source sans réponse (SLF, Euregio, Météo-France) est nommée, avec ce qui a été lu et un bouton « Réessayer » qui ne redemande pas un bulletin SLF ou Euregio déjà reçu.
- Tant qu'une source manque, la phrase « Aucun bulletin en cours ne couvre cette trace » n'apparaît pas. Les portions des sources lues restent affichées.

## Code
- `src/domain/avalanche/crossing.ts` (calcul pur), `common.ts` (`elevationRange`, `inElevationRange`), `src/lib/bulletin-crossing.ts` (tuiles, importé à la demande), `src/components/map/BulletinCrossing.tsx`, source `bulletin-match` dans `src/map/style.ts`.
- Tests : `tests/unit/bulletin-crossing.test.ts` (15), `tests/e2e/bulletin-pentes.spec.ts` (9, bulletin et relief interceptés).

## Limites
- Une seule source de bulletin par point (SLF d'abord) ; la maille du relief n'est pas comparée à un relevé ; rendu non vu sur mobile ni autre navigateur.
