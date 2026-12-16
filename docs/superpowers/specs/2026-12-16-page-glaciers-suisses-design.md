# Page « Recul des glaciers suisses » (16/12/2026)

## Pourquoi
Première ressource citable du sprint 7 (§13 du prompt maître : « comparaison sourcée d'un glacier »). Elle sert deux publics : la personne qui prépare une course sur glacier et veut savoir de combien la langue a reculé, et un acteur de la montagne (club, refuge, chercheur, média) qui a une raison de citer une page claire, datée et sourcée. Elle s'appuie sur les données déjà préparées pour la fiche, sans rien ajouter de nouveau.

## Ce que la personne voit
URL stable : `/fr/climat/glaciers-suisses`. Contenu lisible dans le HTML sans JavaScript (page rendue côté serveur, aucune carte chargée).

1. Titre, une phrase d'introduction, la date des données (fronts : release 2025, mesures jusqu'en 2024 ; surfaces : 1973 et 2023).
2. Tableau des 156 glaciers à série de fronts, trié par recul total (le plus fort en premier) : nom, recul total mesuré et période (« −3 059 m, 1878-2024 »), dernière variation et son intervalle, mention « série avec années sans mesure » quand c'est le cas, surfaces 1973 → 2023 et écart quand l'appariement est comparable, sinon « redécoupé depuis 1973, non comparable » ou « pas de contour ».
3. Méthode et limites : mesures au front faites par GLAMOS et ses observateurs ; contours simplifiés à 25 m, surfaces approximatives ; glaciers redécoupés non chiffrés ; total incomplet si années manquantes ; un recul ne dit rien du passage praticable aujourd'hui.
4. Sources et licences : inventaires GLAMOS 1973 et 2023 (CC BY 4.0), variations de longueur GLAMOS release 2025 avec sa licence contradictoire écrite telle quelle (« à confirmer avant ouverture publique »).
5. Liens : vers la carte (couches glaciers dans Explorer) et vers la page Sources. Lien depuis la page Sources et l'accueil ou le pied de page selon le maillage existant.

## Technique
- Calcul à la construction (page statique) à partir de `public/data/climat/suisse-*.geojson` et `suisse-fronts.json`, réutilisant `parseGlacierData`, `matchGlaciers`, le test de redécoupage et les formats de `glacier-changes.ts` : mêmes chiffres que la fiche.
- Métadonnées distinctes (titre, description, canonique), `BreadcrumbList` (Accueil → Climat → Glaciers suisses), entrée au sitemap. Pas de `Dataset` ni d'`Article` en JSON-LD tant qu'aucun auteur ni responsable éditorial n'est nommé.
- Tableau utilisable sur téléphone (défilement horizontal du seul tableau, en-tête de colonne lisible), sans débordement de la page.

## Approches écartées
- Une page par glacier : 156 pages minces, contraire au §12 (« pas de pages creuses »).
- Graphiques : reportés ; le tableau suffit à citer un chiffre.

## Hors champ
Auteur et relecture nommés (à décider), traduction, graphiques, glaciers hors de Suisse.
