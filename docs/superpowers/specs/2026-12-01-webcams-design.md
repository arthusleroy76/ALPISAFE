# Webcams (Windy Webcams API, offre gratuite)

## Intention
§2 et §8 : voir des webcams près de la sortie pendant la préparation, avec leur date, sans en tirer de conclusion sur les conditions.

## Approches
- A, extrait daté des liens d'OpenStreetMap : gratuit, sans clé, aucune image.
- **B, images de Windy — choisie par la personne le 1er/12/2026.** Clé à créer par elle, relais serveur, publicité possible, mention imposée.
- C, reporter les webcams.

## Ce qui est fait
- Onglet « Lieux », section « Webcams », **présente seulement si le serveur a une clé** (`WINDY_WEBCAMS_API_KEY`, jamais `NEXT_PUBLIC_`).
- « Autour du centre de la carte » : 15 km, 20 au plus, au plus près d'abord. Arc alpin seulement.
- Relais `/api/webcams` : point arrondi au centième de degré (environ 1 km), réponse gardée 5 minutes (les adresses d'images de l'offre gratuite expirent après 10), 30 demandes au plus par minute vers Windy, échecs non retenus, clé jamais renvoyée.
- Affiché : image d'aperçu non agrandie, liée à la page Windy de la webcam, titre, commune, distance, date de l'image ; au-delà de 3 heures, « image ancienne ». Webcams actives seulement.
- Mention « Webcams provided by windy.com — add a webcam » avec les deux liens.
- Dit à l'écran : le point arrondi part chez Windy par notre serveur ; les images sont chargées directement chez Windy, qui voit l'adresse de connexion.
- Une image ne vaut ni observation du terrain ni feu vert. Liste vide ou panne : dit, rien à la place.

## Pas fait
Lecteur image par image (publicité de Windy), recherche le long d'une trace, couche sur la carte.

## À confirmer avant ouverture publique
Les conditions interdisent la redistribution et l'accès par des tiers : faire confirmer que le relais d'AlpiSafe est admis. Pas d'accès réservé aux payants. Publicité éventuelle.
