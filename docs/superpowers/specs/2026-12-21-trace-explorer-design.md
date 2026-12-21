# Trace et Explorer : une question par écran

Maquette approuvée le 21/12/2026. Aucune source, donnée ni requête nouvelle : le panneau est rangé autrement.

## Trace

- Sans trace : « D’où vient ta trace ? » et quatre entrées de même niveau (fichier GPX, itinéraire en ligne, tracé à la main, GPS). La trace fictive et « Ce qui part » suivent.
- Trace ouverte : nom et « Changer » (autre fichier, tracé à la main, itinéraires en ligne, retrait), distance, montée, descente, point haut, profil, notes de limite, « Préparer la sortie » et « Recentrer », puis « Raideur et altitudes » et « Suivi GPS » repliés.
- La note « raideur du chemin, pas la pente du terrain » reste sous le profil coloré ; sa légende détaillée et le tableau sont dans la ligne repliée.
- Un suivi en cours, en pause, arrêté mais non effacé, ou un stockage en échec : le bloc passe en tête et ne se replie pas. Un lien de partage ouvert reste affiché avec ses boutons d’arrêt.

## Explorer

- « Chercher » : recherche de lieux, puis « Autour du centre de la carte » (refuges, domaines skiables, webcams, massifs), une ligne chacun.
- « Couches · N » : N compte ce qui est posé sur le fond (météo, pentes, orientations, contours de glaciers, pistes de ski). Les détails du fond Topo Alpes, allumés par défaut, n’en font pas partie. Puis « Affichées maintenant » (avec « Retirer », les légendes des pentes et orientations, l’heure et la nature de la météo), « Ajouter » par groupes repliés, et la légende des traces.
- Téléphone : « Changer de couche » dans la barre de temps.

## État et adresses

- Le contenu replié reste monté ou gardé dans les états du composant principal : replier ne perd ni résultats ni choix.
- `?onglet=explorer&section=refuges` (ou `ski`, `webcams`, `massifs`, `meteo`, `pentes`, `glaciers`, `topo`) ouvre la ligne dans la bonne vue. `?onglet=couches` ouvre la vue « Couches ».
- Rien ne part sans geste de la personne : ouvrir une ligne ne lance aucune recherche.

## Approches écartées

`<details>` natifs (leur état se perd quand l’onglet est démonté) ; sous-onglets supplémentaires (une deuxième barre d’onglets sous la première).
