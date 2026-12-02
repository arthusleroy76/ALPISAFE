# Sac et poids : conception

**État : réalisée le 2/12 (demande du 1er/12 : « continue la base prompt », suite du sprint 3, cahier des charges §8).**

## Intention
« Matériel possédé et poids total du sac », en distinguant connu, estimé et à vérifier. La personne décrit son sac ; AlpiSafe additionne ce qu'elle a saisi. Aucun poids n'est estimé par l'application, aucun verdict (ni « trop lourd », ni « léger », ni « complet »).

## Ce que la personne voit
Section « Sac et poids » de l'onglet « Sortie », après « Checklist » :
- lignes : objet, quantité, poids de la ligne « pesé » ou « estimé » (ou « poids non renseigné »), boutons « Garder » et « Retirer » ;
- une phrase de total : `Pesé : 3,1 kg · estimé : 1,0 kg · 1 ligne sans poids, non comptée` ;
- ajout : objet, poids d'un objet en grammes (entier, 1 à 50 000, vide permis), « Ce poids est pesé / estimé », quantité (1 à 99) ;
- « Mon matériel » : objets gardés sur l'appareil, à la demande (bouton « Garder »), à ajouter au sac ou à oublier (avec confirmation).

## Règles
- Le pesé et l'estimé ne s'additionnent jamais en un seul total. Une ligne sans poids ne compte pour rien et se compte à part.
- Un poids refusé (décimal, unité, hors bornes) n'est pas corrigé : message et bouton désactivé.
- Le sac suit la sortie enregistrée (champ `pack`, facultatif : les anciennes sorties s'ouvrent) et figure dans la fiche (tableau, total, mise en garde).
- « Mon matériel » : `localStorage` `alpisafe.materiel`, 200 objets au plus, rien n'est écrit sans geste ; un refus du stockage est dit.
- Pas encore : poids de l'eau et de la nourriture par jour, répartition entre participants, lien avec les annonces de la marketplace.

## Code
`src/domain/outing/pack.ts` (lignes, totaux, relecture, matériel), `src/components/outing/PackSection.tsx`, compléments à `saved.ts`, `sheet.ts`, `useOuting.ts`, `OutingPanel.tsx`. Tests : `tests/unit/outing-pack.test.ts`, `tests/e2e/pack.spec.ts`, cas ajoutés à `outing-saved`, `outing-export` et `mobile.spec.ts`.
