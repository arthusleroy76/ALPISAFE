# Matériel possédé et poids du sac : conception

**État : abandonnée le 2/12, jamais réalisée.** Une autre session avait déjà construit ce lot (`5aa46df`, voir `2026-12-02-sac-et-poids-design.md`) : sac séparé de la checklist, pesé et estimé jamais additionnés. Cette note est gardée pour mémoire ; mon code (poids sur les lignes de la checklist) est sauvegardé hors du dépôt et n'a pas été committé.

## Intention
Cahier des charges §8 : « matériel possédé et poids total du sac », en distinguant « connu », « estimé » et « à vérifier ». Le poids vient de la personne, jamais d'AlpiSafe : aucun catalogue, aucun poids « typique ».

Hors du lot : seuil ou conseil du type « trop lourd », rapport au poids de la personne, quantités, catégories, partage du sac entre participants, contrôle DVA et fiche imprimable (lots suivants).

## Approches
- **A. Le poids sur les lignes de la checklist, et un placard d'objets gardé sur l'appareil** (choisie le 2/12). Un seul endroit, qui prolonge la checklist.
- B. Un placard à part, dont le sac est une sélection : plus complet, mais deux listes pour la même chose, lot plus gros. Écartée.
- C. Poids typiques d'un catalogue : chiffres inventés ou sans licence vérifiée. Écartée.

## Ce que la personne voit
La liste de la checklist est « ton sac ».

```
Checklist
[x] Casque           350 g · pesé (déclaré par toi)   Poids  Retirer
[ ] Frontale         sans poids : à vérifier           Poids  Retirer
[ ] Eau              1 500 g · estimé                  Poids  Retirer
  (« Poids » ouvre : [____] g  Origine [pesé | estimé]  [Valider] [Effacer le poids])
Ajouter : [______] [Ajouter]

Poids du sac : au moins 1,9 kg
2 lignes sur 3 ont un poids (350 g pesés, 1 500 g estimés). 1 ligne n'en a pas : le total est un minimum.

Mon matériel (sur cet appareil)
Casque, 350 g, pesé   [Ajouter à la checklist] [Retirer du matériel]
(« Garder dans mon matériel » sur chaque ligne)
```

## Règles
- Ligne : poids facultatif en grammes entiers, de 1 à 50 000, avec son origine : « pesé » (connu, déclaré par la personne : AlpiSafe ne peut pas le vérifier) ou « estimé ». Sans poids : « à vérifier ». Une saisie hors bornes est refusée avec son message, sans correction silencieuse.
- Total : somme des poids saisis, jamais un chiffre sans la part de lignes sans poids. Aucun poids saisi : « Aucun poids saisi, pas de total ». Affichage en g sous 1 000, sinon en kg à une décimale, virgule française. Détail séparé : pesé et estimé.
- Aucun seuil, aucune couleur d'alerte, aucune comparaison avec un poids de personne.
- Placard : objets (nom, poids et origine facultatifs), 100 au plus, un nom une fois (casse ignorée), gardé sur l'appareil seulement sur demande dans `localStorage` (`alpisafe.materiel`), supprimable. « Garder dans mon matériel » sur une ligne crée ou met à jour l'objet du même nom. « Ajouter à la checklist » ajoute la ligne décochée avec son poids et son origine, sans doublon.
- Modèles de checklist : gardent aussi les poids (lecture des modèles déjà gardés sans poids conservée).
- Sortie enregistrée : les poids suivent la ligne, relus avec bornes ; les sorties déjà gardées s'ouvrent.
- Fiche : chaque ligne avec son poids et son origine (« connu, pesé par toi », « estimé », « à vérifier »), puis le total et sa part de lignes sans poids. Le total ne dit jamais « sac complet » ni « léger ».
- Page Sécurité : dire que le matériel gardé reste sur l'appareil.

## Code
`checklist.ts` (poids, total, placard, relecture), `ChecklistSection.tsx` (poids par ligne, total) et un composant pour le placard, compléments à `saved.ts` et `sheet.ts`. Tests unitaires et parcours écrits d'abord, vus échouer. Le détail du formulaire de poids est laissé à la réalisation (mon choix : un bouton « Poids » par ligne qui ouvre la saisie, utilisable au clavier et au doigt).

## À valider
Cette note, et surtout le mot « pesé » : il signifie « déclaré par toi », jamais « vérifié par AlpiSafe ».
