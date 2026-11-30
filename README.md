# AlpiSafe

Préparer une sortie en montagne : carte des Alpes en 2D et 3D, trace GPX, profil, horaire estimé et plan B. Prototype en développement : il aide à préparer, il ne dit jamais qu'une course est sûre.

## Lancer
Node 26 (`.nvmrc`).
```bash
npm ci
npm run dev
```
Puis http://localhost:3000 (ajouter `-- --port 3123` si le port est pris). Aucune clé n'est nécessaire ; voir `.env.example`.

## Vérifier
```bash
npm run check   # lint, types, tests unitaires, build
npm run e2e     # parcours Playwright (npx playwright install chromium la première fois)
```

## Ce qui fonctionne (30/11/2026)
- `/fr/carte` : Topo Alpes ou Plan IGN (repli annoncé hors France ou en panne), 2D/3D sur modèle de terrain réel, couches (dont points d’eau, abris, crêtes, transports), recherche de lieux (IGN en France, OpenStreetMap par Photon dans l'arc alpin, envoi au lancement seulement), massifs, tracé à la main (lignes droites annoncées, repris ensuite), import GPX local, distance et dénivelé, profil relié à la carte (souris, doigt, clavier), thèmes clair et sombre. La carte fait la page ; le panneau (à gauche, en bas sur téléphone) est posé dessus.
- Onglet « Sortie » : activité, date, nombre de jours et participants ; horaire estimé (méthode affichée, vitesses réglables), points de passage et étapes, variante comparée (difficulté publiée, terrain et horaire séparés, statut de chaque valeur, ce qui n’est pas vérifié, aucun classement) et échange avec le plan principal, heure de demi-tour et plan B, cotation saisie par la personne dans une échelle publiée (CAS, FFME, FFRandonnée : source, date, degré expliqué, sans couleur), export GPX et fiche de préparation en fichier (téléchargement ou partage de l'appareil), sortie enregistrée sur l'appareil à la demande.
- `/fr` : accueil de nuit sur fond noir. Chaîne des Écrins en 3D (Three.js, chargé là seulement), fil rouge lumineux dont le point avance avec la molette d'une étape à l'autre, relief que l'on tourne et éclaire à la souris, titres animés. Replis sans JavaScript, sans WebGL et « réduire les animations ».
- `/fr/sources`, `/fr/securite`, `/fr/design` (directions visuelles, non indexée).

## Fictif ou absent
- La seule donnée fictive est la trace de démonstration, annoncée comme telle, et les maquettes de `/fr/design`.
- Pas encore : codes couleur des cotations, météo, avalanches, refuges, suivi GPS, marketplace, comptes.

## Organisation
`src/domain` (logique pure testée) · `src/providers` (fournisseurs) · `src/map` (style de carte) · `src/components` (interface) · `src/design` (tokens) · `src/seo` · `tests` · `docs`.

Reprendre le travail : [docs/reprise.md](docs/reprise.md).
