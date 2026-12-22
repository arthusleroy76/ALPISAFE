# Journal de relecture de la refonte

Tenu par l'agent `refonte` (`.claude/agents/refonte.md`). Chaque passage part du dernier commit relu ci-dessous et relit ce qui est entré dans `main` depuis.

## Dernier commit de `main` relu

`290ad5d` (22/12/2026, parkings remis dans la refonte, #27).

## Passages

### 22/12/2026 (chef d'orchestre, avant la création de l'agent)

Écrans vus à 1440×900 et 375×812, avec les données factices des tests :

- `/fr/hors-ligne` (#12) : titre de la liste réduit par `.stack h2`, puces héritées, avertissement sur l'âge des données placé après les fiches. Corrigé (#23).
- Filtres d'itinéraires (#10) : formulaire ouvert d'office entre « Chercher » et la liste, premier résultat à 627 px sur téléphone. Bloc replié par défaut (#26).
- Parkings (#24) : lien coupé sur deux lignes, bouton décalé, pas de trait entre deux parkings, pas d'heure de demande. Corrigé (#27).
- Ouverture déclarée des refuges (#15), hauteur de neige (#11), synthèse de la sortie (#9, repliée en #20), météo par étages (#7) : conformes.

Non vérifiable ici : Safari, Firefox, vrais téléphones, vraie imprimante, vrai compte Supabase, testeurs, relecture qualifiée des textes météo, avalanche et neige.
