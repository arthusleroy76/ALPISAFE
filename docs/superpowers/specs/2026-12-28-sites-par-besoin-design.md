# Sites par besoin et par pays (lot 23, 28/12/2026)

## But
Une seule liste des sites utiles à la préparation d'une sortie, lue par le bloc « Ailleurs pour ta sortie » et par la page publique `/fr/outils/sites-de-montagne`. Des liens seulement.

## Registre (`logique/sortie/elsewhere.ts`)
Chaque site : besoin, mode (`branche`, `recalcule`, `relie`), adresse, fonction `at` si le format avec point a été vu, zone ou zones. Les textes (nom, ce qu'on y trouve) sont dans `fr-elsewhere.ts`, écrits par AlpiSafe.

Zones : une table porte le libellé, les pays de la page et, pour une zone plus petite qu'un pays, une boîte grossière cherchée dans la zone parente (départements, parcs, régions italiennes, Tyrol, Catalogne, Aragon, Andorre). La France, la Suisse et les massifs viennent de `coverageOf` ; l'Italie, l'Autriche et le versant sud des Pyrénées d'esquisses écrites pour ce lot. Elles choisissent des liens, rien d'autre : près d'une frontière, les deux voisins peuvent apparaître.

## Écrans
- Bloc : replié ; chaque besoin est replié à son tour avec son nombre de sites ; lien « Voir tous les sites » (nouvel onglet, pour ne pas quitter la préparation).
- Page : rendue côté serveur, sommaire par besoin, mode expliqué en tête, zone et mode sur chaque ligne. Filtre par pays : `<select>` natif lu par CSS (`:has`), sans JavaScript côté client. Un navigateur sans `:has` montre tout. Un besoin sans site pour le pays le dit.

## Limites
- Adresses vérifiées à la main le 28/12/2026, sans contrôle automatique ensuite.
- Conditions sur les liens : recherche automatique, pas de lecture site par site.
- Les boîtes de parcs sont plus larges que les parcs : un lien vers un parc ne dit pas que la sortie est dans son cœur.
- Une page sert deux besoins (météo des montagnes de Météo-France et bulletin d'avalanche) : seul doublon d'adresse admis.
