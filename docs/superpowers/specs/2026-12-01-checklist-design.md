# Checklist de sortie : conception

**État : approuvée le 1er/12 (« Oui, construis A »).**

## Intention
Cahier des charges §8 : une checklist modifiable par activité, saison et durée, dans « Préparer ma sortie ». Elle aide la personne à ne rien oublier de ce qu'**elle** a décidé de prendre. L'application ne dit jamais ce qu'il faut emporter, ni que le sac est complet.

Hors du lot : matériel possédé, poids du sac, contrôle DVA, annonces, fiche imprimable au-delà de l'ajout ci-dessous.

## Approches
- **A. Liste écrite par la personne, liens vers les listes publiées** (proposée). Rien d'inventé ni de recopié. Contre : page blanche la première fois.
- **B. Lignes reprises du CAS et de la FFRandonnée** (choisie le 1er/12, droit de reprise alors non vérifié). Vérifié depuis : les deux éditeurs l'interdisent sans autorisation préalable. Possible seulement après leur accord écrit.
- **C. Listes rédigées par l'application** : écartée, ce serait un conseil de sécurité inventé.

## Lu à la source le 1er/12/2026
- CAS, mentions du site (https://www.sac-cas.ch/fr/meta/impressum/impressum/) : copie admise avec la mention de www.sac-cas.ch, mais reproduction ou usage « à des fins commerciales ou de diffusion » interdits sans autorisation écrite.
- FFRandonnée, mentions légales (https://www.ffrandonnee.fr/mentions-legales) : toute reproduction ou exploitation, même partielle, exige une autorisation préalable ; les liens, même profonds, sont autorisés (retrait possible à sa demande).
- Fiche « Équipement de base, Courses à ski », CAS, mars 2021 : https://www.sac-cas.ch/fileadmin/Ausbildung_und_Sicherheit/Sicher_unterwegs/Sicher_unterwegs_Skitour/2021_Ausr%C3%BCstungsliste_Skitouren_FR.pdf
- Page « Préparer son sac à dos », FFRandonnée, publiée le 6 juin 2024 : https://www.ffrandonnee.fr/randonner/conseils/preparer-son-sac-a-dos
- Les anciennes fiches CAS de 2018 (alpinisme, randonnée) répondent 404. Aucune liste trouvée pour l'alpinisme, l'escalade ou la via ferrata (recherche partielle).

## Ce que la personne voit (A)
Section « Checklist » de l'onglet « Sortie », après « Cotation », comme le reste une fois une trace chargée.

```
Checklist
[x] Casque                          Retirer
[ ] Frontale                        Retirer
Ajouter : [______________] [Ajouter]
1 sur 2 cochée par toi. AlpiSafe ne sait pas ce qu'il te faut.

Mes modèles
[Alpinisme été (alpinisme, été, 1 jour) v] [Reprendre]
Nom [_______]  Saison [toute l'année v]  [Garder comme modèle]

Liste publiée ailleurs : CAS, courses à ski, mars 2021 ↗
```

## Règles
- Ligne : texte (80 caractères au plus) et case. 100 lignes au plus, pas de doublon.
- Modèle : nom, lignes sans les cases, activité et durée (un jour ou plusieurs) tirées de la sortie, saison choisie à la main (toute l'année, été, hiver) pour ne pas inventer de bornes de saison. Gardé sur l'appareil, seulement sur demande, supprimable.
- Les modèles de la même activité et de la même durée sont proposés en premier. Reprendre un modèle ajoute les lignes manquantes, décochées, sans rien retirer.
- La liste et ses cases suivent la sortie enregistrée (champ facultatif : les anciennes sorties s'ouvrent). Une nouvelle trace repart d'une liste vide.
- Fiche : section « Checklist » avec les cases, seulement si la liste n'est pas vide. Jamais « complet », « prêt » ni « sûr ».
- Liens : ski de randonnée vers la fiche CAS, randonnée vers la page FFRandonnée, avec éditeur et date. Autre activité : « pas de liste publiée relevée ». Sans activité : les deux. Ouverture dans un nouvel onglet ; registre ajouté à `sources-et-licences.md`.

## Code (au choix de la réalisation)
`src/domain/outing/checklist.ts` (lignes, modèles, relecture du stockage), `ChecklistSection.tsx`, stockage des modèles dans `src/lib`, compléments à `saved.ts`, `sheet.ts`, `useOuting.ts`. Tests unitaires et parcours écrits d'abord.

## Si les éditeurs donnent leur accord
Les listes deviennent des modèles fournis, chacun avec éditeur, date et lien, sans changer la structure. Demandes à envoyer par la personne.
