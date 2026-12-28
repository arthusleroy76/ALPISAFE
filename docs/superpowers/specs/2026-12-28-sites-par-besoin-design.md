# Sites par besoin et par pays (lot 23, 28/12/2026)

## But
Une seule liste des sites utiles à la préparation d'une sortie, lue par le bloc « Ailleurs pour ta sortie » et par la page publique `/fr/outils/sites-de-montagne`. Des liens seulement.

## Registre (`logique/sortie/elsewhere.ts`)
Chaque site : besoin, mode (`branche`, `recalcule`, `relie`), adresse, fonction `at` si le format avec point a été vu, zone ou zones. Les textes (nom, ce qu'on y trouve) sont dans `fr-elsewhere.ts`, écrits par AlpiSafe.

Choix de la zone : une seule règle, le point est dans la zone ou à moins de 2 km de sa limite (`logique/sortie/zones-at.ts`). Les limites des pays, départements, régions et Länder viennent de Natural Earth 1:10m (domaine public), réduites par `scripts/limites-administratives.mjs`. Le contour des massifs de Météo-France dit où proposer le bulletin français ; parcs, Mont-Blanc, Pyrénées, Alpes françaises et Val d’Aran sont des boîtes. Sur une crête ou un col, les sites des pays voisins sont proposés, et le bloc qui liste tous les besoins le dit.

Chargement : à l’ouverture du bloc (préparation, page météo, avalanches passées), à l’affichage pour les retours ; le point reste sur l’appareil. Pendant le chargement et en cas d’échec, seuls les sites valables partout sont là et l’écran le dit ; un bouton « Réessayer » relance la lecture. Le bloc des avalanches passées reste en place partout : sans relevé pour le lieu, il le dit.

## Écrans
- Bloc : replié ; chaque besoin est replié à son tour avec son nombre de sites ; lien « Voir tous les sites » (nouvel onglet, pour ne pas quitter la préparation).
- Page : rendue côté serveur, sommaire par besoin, mode expliqué en tête, zone et mode sur chaque ligne. Numéro d'urgence 112 en tête. Filtre par pays : `<select>` natif lu par CSS (`:has`), sans JavaScript côté client. Un navigateur sans `:has` montre tout. Un besoin sans site pour le pays le dit.

## Limites
- Adresses vérifiées à la main le 28/12/2026, sans contrôle automatique ensuite.
- Conditions sur les liens : recherche automatique, pas de lecture site par site.
- Les boîtes de parcs sont plus larges que les parcs : un lien vers un parc ne dit pas que la sortie est dans son cœur.
- Une page sert deux besoins (météo des montagnes de Météo-France et bulletin d'avalanche) : seul doublon d'adresse admis.
