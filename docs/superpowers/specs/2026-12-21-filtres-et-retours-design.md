# Filtres d'itinéraires et retours récents (21/12/2026)

Lots 8 et 6 du suivi du questionnaire. Besoin : 45 % veulent des « itinéraires adaptés à mon niveau », 18 % peinent à en choisir un ; 71 % lisent les récits récents, 63 % l'état de l'itinéraire, et 45 % des réponses libres disent que l'état réel est ce qui manque le plus. Un répondant craint qu'un accès facilité pousse des inexpérimentés vers des sorties trop dures : d'où la règle de ce lot.

## Règle

Les filtres répètent ce que la source écrit. Aucun « adapté à ton niveau », aucune note déduite, aucun classement, aucun feu vert. Le tri reste la distance. Une phrase sous le titre des filtres rappelle qu'une cotation ne dit rien des conditions du jour.

## Lot 8 : filtres (`src/domain/routes/filters.ts`, `RoutesFilters.tsx`)

- Appliqués côté navigateur aux résultats déjà chargés : aucune nouvelle demande aux sources.
- Critères : activité de la source, échelle de cotation puis bornes « de » et « jusqu'à » dans cette échelle seulement, dénivelé positif (minimum, maximum), altitude maximale (minimum, maximum). Bornes incluses.
- Les choix viennent des résultats : seules les activités et les échelles présentes sont proposées, chaque cotation sous le nom de son échelle, ordonnées selon l'échelle (F à ABO avec − et +, chiffres romains, sinon ordre numérique). Les plages montrent les valeurs vues en indication. Jamais d'échelle comparée à une autre.
- Sans la valeur filtrée : jamais supposé. Pour chaque critère actif, les itinéraires sans la valeur sont comptés à part (« sans dénivelé dans la source : 4 », « sans cotation « T (CAS) » dans la source : 3 ») parmi ceux que les autres filtres laissent passer, et une case les montre ou non (cachés par défaut). Les sentiers OpenStreetMap n'ont ni cotation, ni dénivelé, ni altitude dans la liste : ils tombent dans ce compte.
- Longueur : la liste de camptocamp et celle d'Overpass ne la donnent pas (elle ne se calcule qu'une fois la géométrie lue, dans la fiche). Pas de filtre de longueur : ajouter un chiffre calculé par AlpiSafe dans un filtre serait mélanger source et calcul.
- État : dans `useRoutes` (comme l'activité), donc gardé quand on change d'onglet ; remis à zéro à chaque nouvelle recherche, car les choix viennent des résultats ; « Réinitialiser les filtres » en un geste. Le nombre affiché est dans la phrase de statut : « N affichés sur M après filtres », ou « Aucun des M itinéraires ne correspond à tes filtres ».
- Mobile : champs sur la grille `.fields` à deux colonnes, champs et cases à 46 px.

## Lot 6 : retours récents (bloc dans la fiche)

- Camptocamp : lien vers `https://www.camptocamp.org/outings?r=<id>` (sorties de cet itinéraire). Les sorties sont sous CC BY-NC-ND : lien seulement, rien recopié, rien lu. Ce lien existait déjà dans la liste des liens de la fiche ; il passe dans le bloc dédié et ne se répète plus.
- **Aucune date de dernier retour.** L'API de camptocamp expose les sorties et leurs dates, mais la lecture et l'affichage de données de sorties (NC-ND) ne sont pas permis tant que la lettre envoyée le 14/12/2026 (`demandes-autorisation.md`, section 3) n'a pas de réponse. Ni appel, ni date, ni « il y a 11 mois ». À reprendre à la réponse ; l'option « dernier retour connu : il y a N mois » du suivi (C5) en dépend.
- Phrase affichée pour toute fiche, car AlpiSafe ne lit aucun retour : « AlpiSafe ne lit pas les retours : regarde la date du dernier sur la source. »
- Skitour (cité 19 fois) : constat daté dans `docs/sources-et-licences.md`. Le moteur de recherche du site n'a pas d'adresse stable (formulaire POST ; `/recherche?q=` donne 404) : AlpiSafe n'invente aucune recherche. Pour un itinéraire de ski, un lien vers la page publique `https://skitour.fr/sorties`, nommée « page des sorties ». Autres sites cités : non examinés, aucun lien.
- Adresses : `outingsUrlOf` et `SKITOUR_OUTINGS_URL` dans `src/domain/routes/links.ts`.

## Tests

- `tests/unit/routes-filters.test.ts` : ordre des cotations, options tirées des résultats, bornes incluses, sans-valeur compté à part, cumul, jamais d'échelle croisée.
- `tests/e2e/itineraires.spec.ts` : filtres (échelle, case des sans-valeur, plage, réinitialisation, onglets, zéro résultat), bloc de retours (liens, phrase, aucune date, OpenStreetMap sans lien).

## Bloc replié (22/12/2026)

Le bloc « Filtrer les résultats » est un bouton repliable, fermé au départ, sur le modèle de la synthèse de la sortie (classes `.synthesis-*`). Le bouton garde sur une ligne le résumé « N affichés sur M », suivi de « · k filtres actifs » s’il y en a. Les filtres restent appliqués bloc fermé ; l’état ouvert ou fermé est gardé dans `useRoutes` comme les filtres. Le statut « N affichés sur M après filtres » et le message « Aucun des N… » restent hors du bloc. La mention des sources passe après la liste, et la liste se cale (`scrollIntoView` « nearest ») pour que le premier résultat apparaisse sans défiler, y compris dans la feuille du téléphone.
