# Page des cartes météo (29/12/2026)

## Problème

Le radar, le satellite et les prévisions animées n'existaient que dans `/fr/carte/outils`, sorti du menu. Personne n'y arrivait plus depuis Météo. Page dédiée validée par la personne.

## Comportement

- `/fr/meteo/cartes`, catégorie « Cartes » de Météo. Le lieu est celui des autres catégories ; sans lieu, vue des Alpes. Changer de lieu recentre la carte et garde la couche ; revenir sur la page garde le cadrage.
- Choix dans une liste : « Observé (passé) » (radar, nuages, neige) ou « Prévu (24 h à venir) » (pluie, neige en cumul, vent, température), une couche à la fois.
- Aucune image météo avant le choix. La page nomme les fournisseurs et dit ce qu'ils voient. Le fond de carte (OpenFreeMap) s'affiche dès l'arrivée, sans relief.
- La barre de temps est sous la carte : heure, nature (observation, prévision, satellite), légende, limites, crédit. Jamais de lecture automatique.
- Sans WebGL : pas de choix, aucune image demandée, la page renvoie à la prévision en tableau.
- Une couche coupée par configuration n'est pas proposée. Tout coupé, ou météo coupée : page introuvable, absente des catégories et du sitemap.

## Code

`logique/layer-state.ts` (heures et adresses d'une couche) et `composants/useWeatherLayers.ts` (état) servent la carte complète et la page. `WeatherTimeBar` accepte de ne pas avoir de bouton « changer de couche » et un autre texte pour les nuages. MapLibre est chargé à part, sur cette page seulement.

## Non fait

« Aller à » (autre lot). Essai sur de vrais appareils.
