# Carte : blocs chargés à leur première ouverture (22/12/2026)

## But

`/fr/carte` approchait son plafond de JavaScript (609 Ko compressés mesurés pour 640). Retirer du premier affichage ce qui ne sert qu'après une action, sans changer l'apparence ni le comportement.

## Ce qui est différé

| Bloc | Chargé quand |
|---|---|
| Onglet « Préparer » (`OutingPanel` et ses étapes) | ouverture de l'onglet, ou d'avance dès qu'une trace est là |
| Onglet « Météo » (`WeatherPanel`) | ouverture de l'onglet, ou étape « Conditions » |
| Onglet « Explorer » (`explore-blocks.ts`) | ouverture de l'onglet |
| Recherche d'itinéraire (`RoutesSection`) | ligne « Chercher un itinéraire » ou « Changer » dépliée ; reste montée ensuite |

Restent au premier affichage : la carte, l'onglet « Trace » (import, profil, tracé à la main) et le suivi GPS, qui doivent marcher sans réseau une fois la page ouverte.

## Échec de chargement

`src/components/ui/deferred.tsx` montre « Chargement… », puis en cas d'échec « Ce bloc n'a pas pu se charger. » avec « Réessayer », sans recharger la page (la trace ouverte est gardée). `next/dynamic` garde l'échec en mémoire et ferait tomber la page, d'où ce petit chargeur.

## Limite

Si le réseau tombe avant la première ouverture d'« Explorer » ou de « Météo », l'onglet le dit et propose de réessayer. Ces deux onglets demandent le réseau pour leurs données ; les couches de relief de « Explorer » ne sont plus activables dans ce cas tant que le bloc n'est pas arrivé. La préparation est chargée d'avance avec la trace ; sans trace, les « Sorties enregistrées » demandent le bloc (la page `/fr/hors-ligne` reste le chemin hors réseau).

## Vérification

`tests/e2e/carte-blocs-differes.spec.ts` (échec dit puis « Réessayer » pour les trois onglets, préparation disponible après coupure) et le plafond de `tests/e2e/performance.spec.ts`, abaissé à 600 Ko.
