# Bulletins AINEVA et Val d'Aran dans le bulletin unique (27/12/2026)

Suite de `2026-12-27-sources-avalanche-europe.md` (sections 2.1 et 2.2) et de `2026-12-22-bulletin-unique-design.md`. Aucun nouvel écran : deux sources de plus dans le bloc « Bulletin d'avalanche ».

## Sources

- AINEVA : `https://bollettini.aineva.it/albina_files/latest/{region}_fr_CAAMLv6.json`, `{region}` ∈ IT-21, IT-23, IT-25, IT-34, IT-36, IT-57. Chemin `latest` essayé le 27/12/2026 (200 pour les six) : pas de repli par date.
- Val d'Aran : `https://static.lauegi.report/albina_files/latest/ES-CT-L_fr_CAAMLv6.json` (200 ; daté du 22/12 le 27/12).
- CC BY 4.0, pages « Open Data » lues le 27/12/2026. Même format que l'Euregio : lecture par `parseCaaml`.

## Fonctionnement

- Relais `/api/avalanche/it?region=…` (liste blanche, 400 sinon) et `/api/avalanche/aran`. Garde de 10 minutes par région, User-Agent propre, aucune coordonnée envoyée.
- Contours des micro-régions (CC0) : `eaws-regions-italie-aran.json`, écrit par `node scripts/eaws-regions.mjs italie-aran`.
- Administration citée : le CAAML lu ne la nomme pas ; table par région dans `avalanches/logique/aineva.ts`.
- Choix de la source : pas d'esquisse pour l'Italie ni Aran. `donnees/italy-aran-at.ts` charge les micro-régions côté appareil quand le point est dans leur boîte, et leur réponse passe devant les esquisses (CH, Euregio, France inchangées). Un point situé dans un massif de Météo-France reste français. Chargement en échec : la proposition des esquisses vaut, et l'écran le dit.
- Affiché : « Bulletin officiel de », publication, zone, validité, degrés par altitude, problèmes, textes, lien officiel, licence.
- Expiré : « Bulletin expiré depuis le … » avec le début de validité, aucun contenu. Panne ou vide : l'état, rien à la place.
- Non repris : accroche générale, météo, conseils de comportement (`travelAdvisory`), motifs de danger, taille et fréquence des avalanches, photos.
- Message d’erreur du producteur à la place d’un texte (« ⚠ Error », vu sur IT-25) : « Texte non disponible en français : lis le bulletin officiel. »

## Limites et suites

- Bulletin du soir : après la publication (vers 17 h), `latest` porte celui du lendemain, annoncé « pas encore en vigueur ».
- Non branchés à ces deux sources : extraits gardés avec la préparation, synthèse, croisement avec la trace, alertes locales.
- Un point hors de toute micro-région (fond de la Vallée d'Aoste autour d'Aoste, plaine) n'a pas de région proposée : la source se choisit à la main.
