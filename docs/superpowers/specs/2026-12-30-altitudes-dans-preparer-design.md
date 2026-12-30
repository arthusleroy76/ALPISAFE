# Altitudes du relief dans Préparer (30/12/2026)

## Besoin
Une trace importée sans altitude restait sans profil ni horaire dans `/fr/preparer`. Comparer une trace au relief n'était possible que sur `/fr/carte/outils`, qui ne change pas.

## Écran
Étape Lieu et date, avec la trace : bouton « Comparer avec le relief » sous le profil, ou sous les chiffres quand la trace n'a pas d'altitude. Sur téléphone, il suit le profil sous la carte. Le bouton n'apparaît que si le relief est branché et que la trace a d'autres altitudes à lui opposer (les mêmes conditions que sur l'ancienne carte). Avant le clic, ni le code du bloc ni le relief ne sont demandés par la comparaison. Le bloc est celui de l'ancienne carte (`ReliefCompare`) ; son bouton est dans `TrackCompare`, chargé avec la trace.

Budget : `/fr/sorties` précharge le code de Préparer et se mesure à 300 Ko pour un plafond de 300 (299,7 avant ce lot). Tout ajout statique à `LieuStep` ou à `draft.ts` compte : le code de ce lot est chargé à part.

## Données
`withAltitudes` (`logique/parcours/altitudes.ts`, à part pour ne pas peser sur `/fr/sorties`) remplace le texte de la trace par le même tracé avec d'autres altitudes, seulement si la trace de la sortie est encore celle qui a été comparée. `trackStamp` ne change pas : ce qui était rangé sous l'ancienne empreinte est reporté.

- Reporté : points de décision de la trace, heures comparées après la sortie, zones des numéros de secours.
- Inchangé : points de passage, nuits, départs, variante, demi-tour, lieu, titre. Le rappel d'une sortie faite sur la même trace compare les tracés sans leurs altitudes du relief.
- À relire : repli (heures limites et points de décision), valeurs au point haut, terrain lu sous la trace et zones de bulletin, décision finale. Rien n'est effacé : revenir aux altitudes du fichier les rend. Une coche « Vérifié par toi » retirée n'est pas remise.

Pendant la relecture du nouveau texte, `useTrackRead` garde la lecture précédente : le bloc, le profil et la ligne sur la carte ne se démontent pas.
