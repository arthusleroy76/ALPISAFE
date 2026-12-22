# Carte : blocs chargés à leur première ouverture (22/12/2026)

## But

`/fr/carte` approchait son plafond de JavaScript (609 Ko compressés mesurés pour 640). Retirer du premier affichage ce qui ne sert qu'après une action, sans changer l'apparence ni le comportement.

## Ce qui est différé

| Bloc | Affiché |
|---|---|
| Onglet « Préparer » (`OutingPanel` et ses étapes) | à l'ouverture de l'onglet |
| Onglet « Météo » (`WeatherPanel`) | à l'ouverture de l'onglet, ou à l'étape « Conditions » |
| Onglet « Explorer » (`explore-blocks.ts`) | à l'ouverture de l'onglet |
| Recherche d'itinéraire (`RoutesSection`) | quand la ligne « Chercher un itinéraire » ou « Changer » est dépliée ; reste montée ensuite |

Restent au premier affichage : la carte, l'onglet « Trace » (import, profil, tracé à la main) et le suivi GPS.

## Chargement d'avance

Les quatre blocs sont demandés ensemble :

- au premier geste sur la page (`pointerdown`, `keydown`, `wheel`, `touchstart`) ;
- sans attendre de geste quand une trace est ouverte ou qu'il existe des sorties enregistrées sur l'appareil.

Ainsi un réseau qui tombe en cours de page ne change rien à ce qui s'ouvre. Le poids annoncé est celui d'une arrivée sans geste, sans trace et sans sortie enregistrée ; les autres cas reçoivent les mêmes octets qu'avant, un peu plus tard.

## Échec de chargement

`src/components/ui/deferred.tsx` montre « Chargement… », puis en cas d'échec « Ce bloc n'a pas pu se charger. » avec « Réessayer », sans recharger la page (la trace ouverte est gardée). Après un nouvel essai réussi, le clavier est placé sur le bloc arrivé. Après un second échec, « Recharger la page » s'ajoute, en disant que la trace sera à réimporter. `next/dynamic` garde l'échec en mémoire et ferait tomber la page, d'où ce petit chargeur.

Le bandeau d'alerte météo posé sur la carte mène à l'alerte même si le panneau Météo arrive à ce moment-là.

## Limite

Si le réseau tombe avant tout geste, sans trace ni sortie enregistrée, les blocs ne sont pas là : ils disent leur échec et proposent de réessayer. Le cas « bandeau d'alerte avant le panneau Météo » n'a pas de parcours automatique : une alerte suppose une prévision demandée depuis ce panneau.

## Vérification

`tests/e2e/carte-blocs-differes.spec.ts` (échec dit, « Réessayer » et clavier pour les trois onglets ; coupure après un geste, avec une trace, avec une sortie enregistrée) et le plafond de `tests/e2e/performance.spec.ts`, abaissé à 600 Ko.
