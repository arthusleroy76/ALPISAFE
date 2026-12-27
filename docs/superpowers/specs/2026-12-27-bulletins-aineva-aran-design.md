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
- Choix de la source : esquisses dans `coverage-italie-aran.ts` (contours EAWS simplifiés, Vallée d'Aoste à la main). La liste « Source du bulletin » propose chaque région AINEVA et le Val d'Aran. Le contour français est resserré sur la frontière italienne et contourne le Val d'Aran, d'après le bord des massifs de Météo-France.
- Affiché : « Bulletin officiel de », publication, zone, validité, degrés par altitude, problèmes, textes, lien officiel, licence.
- Expiré : « Bulletin expiré depuis le … » avec le début de validité, aucun contenu. Panne ou vide : l'état, rien à la place.
- Non repris : accroche générale, météo, `travelAdvisory`, motifs de danger, taille et fréquence, photos.

## Limites et suites

- Bulletin du soir : après la publication (vers 17 h), `latest` porte celui du lendemain, annoncé « pas encore en vigueur ».
- Non branchés à ces deux sources : extraits gardés avec la préparation, synthèse, croisement avec la trace, alertes locales.
- Aux frontières, l'esquisse peut proposer la région voisine : l'écran dit alors qu'aucun bulletin ne couvre le point.
