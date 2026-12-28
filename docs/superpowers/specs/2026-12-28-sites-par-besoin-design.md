# Sites par besoin et par pays (lot 23, 28/12/2026)

## But
Une seule liste des sites utiles à la préparation d'une sortie, lue par le bloc « Ailleurs pour ta sortie » et par la page publique `/fr/outils/sites-de-montagne`. Des liens seulement.

## Registre (`logique/sortie/elsewhere.ts`)
Chaque site : besoin, mode (`branche`, `recalcule`, `relie`), adresse, fonction `at` si le format avec point a été vu, zone ou zones. Les textes (nom, ce qu'on y trouve) sont dans `fr-elsewhere.ts`, écrits par AlpiSafe.

Choix de la zone : l'Andorre (esquisse) passe d'abord, puis les contours déjà dans le dépôt (massifs du bulletin de Météo-France, micro-régions EAWS d'Italie, du Val d'Aran, du Tyrol, du Haut-Adige, du Trentin et de Carinthie), lus par `donnees/elsewhere-contour.ts` à l'ouverture, le point restant sur l'appareil. Là où les contours ne disent rien, des esquisses propres aux liens (registre) : pays, départements, Länder, régions italiennes dans les fonds de vallée. `coverage.ts` n'est pas changé : il sert au choix du bulletin. Si les contours ne chargent pas, l'écran le dit et ne garde que les sites valables partout. Un besoin sans site au point est nommé.

## Écrans
- Bloc : replié ; chaque besoin est replié à son tour avec son nombre de sites ; lien « Voir tous les sites » (nouvel onglet, pour ne pas quitter la préparation).
- Page : rendue côté serveur, sommaire par besoin, mode expliqué en tête, zone et mode sur chaque ligne. Numéro d'urgence 112 en tête. Filtre par pays : `<select>` natif lu par CSS (`:has`), sans JavaScript côté client. Un navigateur sans `:has` montre tout. Un besoin sans site pour le pays le dit.

## Limites
- Adresses vérifiées à la main le 28/12/2026, sans contrôle automatique ensuite.
- Conditions sur les liens : recherche automatique, pas de lecture site par site.
- Les boîtes de parcs sont plus larges que les parcs : un lien vers un parc ne dit pas que la sortie est dans son cœur.
- Une page sert deux besoins (météo des montagnes de Météo-France et bulletin d'avalanche) : seul doublon d'adresse admis.
