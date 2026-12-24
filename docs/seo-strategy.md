# Stratégie SEO

Objectif : visibilité utile et mesurable, sans promesse de position ni pages creuses.

| Intention | Requêtes à étudier (volumes à vérifier) | Page | Valeur propre | État |
|---|---|---|---|---|
| Outil | aucune recherche relevée | `/fr/outils` | Page de regroupement des quatre pages outils (GPX, météo, refuges, sac et checklist), titre et accroche de chacune, fil d'Ariane des quatre pages passant par elle | Faite le 17/12, hors index tant que l'indexation est fermée |
| Outil | « carte 3D Alpes IGN », « importer GPX carte montagne » | `/fr/outils/gpx` | Page statique qui explique l'import GPX (profil synchronisé, horaire, formats et limites), outil sans compte, GPX local | Faite le 16/12, hors index tant que l'indexation est fermée |
| Outil | aucune recherche relevée | `/fr/outils/meteo-montagne` | Page statique sur l'onglet Météo (prévision d'un point, comparaison de quatre modèles, heures de passage, cartes animées), ce qu'une prévision ne dit pas, sources ; 404 si la météo est éteinte | Faite le 17/12, hors index tant que l'indexation est fermée |
| Outil | aucune recherche relevée | `/fr/outils/refuges` | Page statique sur la recherche de refuges (« Lieux et couches » des outils de la carte) et refuges.info (recherche autour d'un point ou d'une trace, fiche de chaque refuge, refuges notés dans la sortie), ce que refuges.info ne dit pas, sources ; 404 si les refuges sont éteints | Faite le 17/12, hors index tant que l'indexation est fermée |
| Outil | aucune recherche relevée | `/fr/outils/sac-et-checklist` | Page statique sur le sac et la checklist : bouton vers `/fr/preparer` (liste du matériel sans trace) ; avec une trace, étape Équipe des outils de la carte (sac et son poids, checklist et ses modèles, déclaration DVA, pelle et sonde par participant) ; listes publiées en liens, ce qu'AlpiSafe ne fait pas, sources | Faite le 17/12, hors index tant que l'indexation est fermée |
| Informationnelle, ressource citable | « recul glaciers suisses », « recul glacier Morteratsch » | `/fr/climat/glaciers-suisses` | Tableau sourcé des 156 glaciers suivis par GLAMOS (fronts et surfaces), méthode et limites, page statique | Faite le 16/12, hors index tant que l'indexation est fermée |
| Informationnelle | « lire bulletin avalanche » | `/fr/guides/lire-bulletin-avalanche` | Guide visuel sourcé et relu | À écrire |
| Locale | « refuge Vanoise accès » | `/fr/refuges/[slug]` | Accès daté et sourcé | Quand les données existent |
| Préparation | « bulletin avalanche Écrins » | `/fr/massifs/ecrins` | Liens officiels, changements datés | Quand le contenu est réel |
| Transaction | « skis de randonnée occasion » | `/fr/marketplace/[categorie]` | Offre réelle et autorisée | Après ouverture |

## En place
URL sous `/fr` (racine redirigée en 308), titres et descriptions distincts, canoniques, Open Graph, JSON-LD `WebSite` et `BreadcrumbList`, sitemap, robots, 404, contenu lisible sans JavaScript, carte chargée après coup. **Indexation fermée** tant que `NEXT_PUBLIC_ALLOW_INDEXING` ne vaut pas `true`. `/fr/design` en `noindex`. Contrôles automatisés dans `tests/e2e/pages.spec.ts`.

## Avant d'ouvrir
Domaine et `NEXT_PUBLIC_SITE_URL`, pages À propos, Contact, mentions, confidentialité et conditions relues (aucune identité juridique inventée), auteur et dates sur les contenus sensibles, budget de performance mobile mesuré (cible : LCP < 2,5 s, INP < 200 ms, CLS < 0,1 ; mesures de laboratoire distinctes des données d'usage), Search Console avec accord. `hreflang` seulement avec de vraies traductions.

## Maillage et mesure
Accueil → carte, guides, massifs ; chaque guide renvoie à l'outil concerné et à ses sources. Suivre pages indexées, impressions, clics, parcours « carte → GPX ». Aucun lien de partage GPS ni donnée privée dans les outils.
