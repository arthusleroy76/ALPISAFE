# Fiche de sortie : « Ce qui a changé » et « À vérifier » (conception du 15/12/2026)

Approche choisie par la personne le 15/12 : deux sections dans la fiche de sortie imprimable existante (`src/domain/outing/sheet.ts`), pas de panneau à l'écran dans ce lot.

## Pourquoi

Le prompt maître (§7, ligne 148) demande dans le briefing « Ce qui a changé » et « À vérifier », et de ne pas inventer une ligne quand rien ne confirme le passage actuel. Aucun briefing n'existe : la fiche est la synthèse la plus proche, déjà testée, imprimable et lisible sur téléphone.

## Ce que le lot fait

**« Ce qui a changé »** : pour chaque glacier à 2 km ou moins du tracé (distance du point de la trace le plus proche au contour de 2023 ou de 1973), une ligne :
- même identifiant SGI dans 1973 et 2023 : « Nom : 1973 X,X km², 2023 Y,Y km² (−Z %) » ; surface de 1973 calculée depuis le contour simplifié, surface de 2023 lue dans le fichier ; surfaces arrondies à 0,1 km², écart arrondi au point de pourcentage ;
- présent en 1973 seulement : « identifiant SGI : contour de 1973 sans équivalent en 2023 (disparu, fusionné ou renommé : à vérifier) » ;
- présent en 2023 seulement : « Nom : pas de contour de 1973 avec cet identifiant (nouveau, séparé ou renommé : à vérifier) ».

Phrases fixes sous la liste : source (GLAMOS, inventaires suisses 1973 et 2023, CC BY 4.0, contours simplifiés à 25 m, surfaces approximatives), « Un contour ne dit rien du passage praticable aujourd'hui : cherche une observation récente (guide, gardien, rapport de course) avant de partir. » Aucune tendance, aucune cause.

Cas sans ligne, dits tels quels :
- trace hors du Valais ou hors du cadre des fichiers (6,75–8,5 °E, 45,85–46,6 °N) : « AlpiSafe ne lit que les contours des glaciers du Valais. Pour ce tracé, aucune donnée de changement n'est branchée. Cela ne veut pas dire que rien n'a changé. » ;
- trace dans le cadre mais aucun glacier à 2 km : « Aucun glacier du Valais à 2 km ou moins de ce tracé dans les inventaires de 1973 et 2023. Cela ne dit rien d'autres changements (éboulements, eau, accès). » ;
- fichiers non lus au moment de la fabrication : « Les contours n'ont pas pu être lus : ce point reste à vérifier. »

**« À vérifier »** : liste des manques que l'application connaît déjà, sans rien inventer, chacun en une ligne :
- cotation absente, ou saisie sans source, ou source ancienne (`describeRating`, seuil `OLD_AFTER_YEARS`), ou degré non reconnu ;
- altitude absente ou partielle dans la trace (avertissements GPX `no-elevation`, `partial-elevation`) ;
- itinéraire en ligne : date de la dernière modification de la fiche d'origine, ou ancienne (`isOld`) ;
- nombre de jours non précisé, date de départ non précisée, aucun point de demi-tour choisi ;
- ligne finale fixe : la fiche ne remplace ni bulletin, ni observation récente.

Les deux sections sont placées juste après « Parcours » (avant « Horaire estimé »), sont lisibles sans script et reprennent le style de la fiche.

## Hors de ce lot

Panneau « Briefing » à l'écran, éboulements PERMOS (bloqués : le portail n'offre ni fichier ni API), autres massifs, tendances, chiffres de recul par décennie.

## Approches considérées

1. Deux sections dans la fiche imprimable : choisie (existante, testée, texte sourcé).
2. Panneau « Briefing » à l'écran avec les mêmes sections : plus visible, environ deux fois plus de travail (composant, états, e2e, mobile) ; à faire après si la fiche convient.

## Décisions de construction (à confirmer à la relecture)

- Logique pure dans `src/domain/climat/glacier-changes.ts` (distance, surface, appariement), testée en unitaire ; `buildSheet` reçoit `glaciers: GlacierData | null` en entrée optionnelle.
- Les deux fichiers de `public/data/climat/` sont lus par `ExportSection` à son affichage, seulement si le cadre de la trace touche celui du Valais ; `sheetFile()` reste synchrone avec les données déjà lues (le partage mobile exige un geste de la personne sans attente).
- Rayon de 2 km : choix provisoire d'ingénierie, non validé par un guide.
- Identifiants appariés tels quels : les glaciers fusionnés ou séparés entre 1973 et 2023 apparaissent comme sans équivalent, jamais comme un recul.
