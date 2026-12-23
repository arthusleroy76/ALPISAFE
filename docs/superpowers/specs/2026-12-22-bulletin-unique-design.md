# Bulletin d'avalanche unique et résultats météo plus courts (22/12/2026)

Demande de la personne : « faut régler les trucs de prévisions d'avalanche et météo ». Trois reproches : trop de texte, ça ne charge pas, données fausses ou mal placées.

## Constats
- L'onglet Météo empilait trois blocs de bulletin (SLF, Euregio, Météo-France), chacun avec son titre, sa phrase de portée et son pied de page. Le massif Météo-France se choisit à la main.
- Le centre par défaut de la carte (46,0 ; 9,6, Lombardie) pose le point météo en Italie, où aucun bulletin n'est branché. L'écran ne le disait pas.
- Résultat météo : 492 mots visibles sans clic à 1440×900 (même méthode que le test des plafonds de `panneau.spec.ts`).

## Ce qui change
1. **Un seul bloc** `AvalancheBulletin.tsx`. La source se propose d'après le point par `coverageOf` (`src/domain/avalanche/coverage.ts`). Les contours (Suisse, Euregio, France, boîtes nommées pour la Lombardie, le Piémont, etc.) sont des esquisses dessinées pour AlpiSafe, aucune donnée recopiée : ils proposent une source, ils ne disent pas qu'un bulletin couvre le point. La réponse du service tranche (zones SLF, micro-régions Euregio), l'écran affiche « Aucun bulletin ... ne couvre ce point » tel quel. Un sélecteur « Source du bulletin » permet de prendre une autre source (repli discret, toujours là).
2. **Massif Météo-France** : non déduit. Il n'existe dans le projet aucun contour de massif sous licence vérifiée (la liste `/liste-massifs` du portail n'a pas été lue). Le choix reste manuel et l'écran le dit.
3. **Point non couvert** : « Aucun bulletin branché pour ce point (Lombardie). », phrase « Ce n'est pas une absence de danger », lien vers l'annuaire des services membres de l'EAWS (`https://www.avalanches.org/about/#members`, lu le 10/12/2026). État distinct de chargement, d'erreur, de bulletin absent et de bulletin expiré.
4. **Pictogramme du degré** : `DangerIcon.tsx`, dessiné par AlpiSafe (cinq barres, autant de pleines que le degré), monochrome, sans vert. Teinté à partir du degré 2 depuis le 23/12/2026 (`docs/safety-policy.md`, règle 4). Les pictogrammes EAWS ne sont pas repris : aucune licence trouvée (`docs/sources-et-licences.md`).
5. **États et reprise** : après un échec (SLF, Euregio, Météo-France), message d'erreur et bouton « Réessayer ». Les autres états gardent leurs messages propres.
6. **Textes plus courts** : titre et phrase de portée uniques ; ce qui part, la portée de chaque source et la présentation AlpiSafe passent dans un (i) tant qu'aucun bulletin n'est affiché. Côté prévision : la journée affichée n'est dite que si elle diffère de la sortie, « Pas de date de sortie : premier jour affiché. », altitude retenue plus courte, explications de la frise et échelle des rafales dans un (i), limites raccourcies. Toujours visibles sans geste : source et licence, date d'émission, validité, zone, altitudes, limites.

## Mesure (1440×900, centre par défaut, prévision affichée, trace non chargée)
Avant : 492 mots. Après : 294 (aucune source proposée) et 293 (France choisie), soit −40 %. Plafond posé dans `panneau.spec.ts` : 310.

## Limites connues
- Contours grossiers près des frontières : le point peut recevoir une source qui, après la demande, répond « ne couvre pas ce point ».
- Le choix manuel de source est perdu quand on change d'onglet du panneau.
- Pas d'essai avec les vraies clés ni sur un vrai téléphone.
